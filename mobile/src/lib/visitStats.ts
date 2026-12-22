/**
 * Visitor numbers for the admin app's "ভিজিটর" page, kept within Firebase's free plan.
 *
 * One document per day (Bangladesh time): appStats/d-YYYY-MM-DD. Each visit (the app opened, or brought back
 * after 30 minutes or more away) makes ONE write that adds to that day's counters:
 *   opens       +1                 visits
 *   users       +1 first visit of the day on this phone
 *   newUsers    +1 first visit ever on this phone
 *   signedIn    +1 first visit of the day while logged in
 *   h.hN        +1                 visits started in hour N (0–23, Bangladesh time)
 *   live.bN     +1                 visits started in 5-minute slot N of the day (0–287), for "এখন অ্যাপে"
 *   minutes     +m, hm.hN +m       how long the PREVIOUS visit lasted, in minutes, under the hour it started
 *   views       +v                 recipes opened during the previous visit
 * The previous visit's length and recipe count are sent with the next visit's write, so there is no
 * second write when someone leaves. Nothing personal is stored: no user id, no recipe ids.
 */
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { doc, increment, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { localStore } from './localStore';

const GAP_MS = 30 * 60 * 1000;
const TICK_MS = 60 * 1000;
const MAX_MINUTES = 180;
const MAX_VIEWS = 200;

const K = {
  last: 'stats:lastActive',
  start: 'stats:visitStart',
  startHour: 'stats:visitHour',
  views: 'stats:visitViews',
  day: 'stats:countedDay',
  signedDay: 'stats:signedDay',
  installed: 'stats:installed',
};

function dhaka(now: number) {
  const d = new Date(now + 6 * 3600 * 1000);
  const day = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const hour = d.getUTCHours();
  const slot = Math.floor((hour * 60 + d.getUTCMinutes()) / 5);
  return { day, hour, slot };
}

const num = (k: string) => {
  const n = Number(localStore.getItem(k) || 0);
  return Number.isFinite(n) ? n : 0;
};

let sending = false;

async function startVisit(now: number) {
  if (sending) return;
  sending = true;
  try {
    const { day, hour, slot } = dhaka(now);
    const prevStart = num(K.start);
    const prevLast = num(K.last);
    const prevMinutes = prevStart && prevLast > prevStart ? Math.min(MAX_MINUTES, Math.round((prevLast - prevStart) / 60000)) : 0;
    const prevHour = localStore.getItem(K.startHour);
    const prevViews = Math.min(MAX_VIEWS, num(K.views));
    const firstToday = localStore.getItem(K.day) !== day;
    const firstEver = !localStore.getItem(K.installed);
    const signed = !!auth.currentUser && localStore.getItem(K.signedDay) !== day;

    const data: Record<string, unknown> = {
      day,
      opens: increment(1),
      h: { [`h${hour}`]: increment(1) },
      live: { [`b${slot}`]: increment(1) },
    };
    if (firstToday) data.users = increment(1);
    if (firstEver) data.newUsers = increment(1);
    if (signed) data.signedIn = increment(1);
    if (prevMinutes > 0) {
      data.minutes = increment(prevMinutes);
      if (prevHour !== null && /^\d{1,2}$/.test(prevHour)) data.hm = { [`h${prevHour}`]: increment(prevMinutes) };
    }
    if (prevViews > 0) data.views = increment(prevViews);

    // The new visit starts now whether or not the write gets through, so a failed write is not repeated.
    localStore.setItem(K.start, String(now));
    localStore.setItem(K.last, String(now));
    localStore.setItem(K.startHour, String(hour));
    localStore.setItem(K.views, '0');
    await setDoc(doc(db, 'appStats', `d-${day}`), data, { merge: true });
    if (firstToday) localStore.setItem(K.day, day);
    if (firstEver) localStore.setItem(K.installed, String(now));
    if (signed) localStore.setItem(K.signedDay, day);
  } catch {
    // Counting must never get in the way of the app (no internet, rules not published yet …).
  } finally {
    sending = false;
  }
}

/** Call when a recipe is opened. Counted locally and sent with the next visit. */
export function noteRecipeView() {
  localStore.setItem(K.views, String(num(K.views) + 1));
}

let started = false;

/** Start counting. Safe to call more than once. */
export function startVisitStats() {
  // Only the Android app counts; the web preview would add test visits.
  if (started || Platform.OS === 'web') return;
  started = true;
  let timer: ReturnType<typeof setInterval> | null = null;
  const active = () => {
    const now = Date.now();
    if (now - num(K.last) >= GAP_MS || !num(K.start)) void startVisit(now);
    else localStore.setItem(K.last, String(now));
    if (!timer) timer = setInterval(() => localStore.setItem(K.last, String(Date.now())), TICK_MS);
  };
  const away = () => {
    localStore.setItem(K.last, String(Date.now()));
    if (timer) clearInterval(timer);
    timer = null;
  };
  if (AppState.currentState === 'active' || AppState.currentState == null) active();
  AppState.addEventListener('change', (s: AppStateStatus) => {
    if (s === 'active') active();
    else away();
  });
}
