/**
 * Visitor numbers that the cooking app writes (appStats/d-YYYY-MM-DD, one write per visit; see
 * mobile/src/lib/visitStats.ts on the mobile-app branch). Finished months are added up once by this app into
 * appStats/m-YYYY-MM, so a year report costs about 12 reads instead of 365.
 */
import { collection, doc, documentId, getDoc, getDocs, query, setDoc, serverTimestamp, where } from 'firebase/firestore';
import { fb } from '../firebase';

export interface DayStats {
  day: string;
  opens: number;
  users: number;
  newUsers: number;
  signedIn: number;
  minutes: number;
  views: number;
  /** Visits started in each hour, index 0–23 (Bangladesh time). */
  hours: number[];
  /** Minutes spent, by the hour the visit started. */
  hourMinutes: number[];
  /** Visits started in each 5-minute slot of the day, index 0–287. */
  live: number[];
}

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function arr(m: unknown, size: number, prefix: string): number[] {
  const out = new Array<number>(size).fill(0);
  if (m && typeof m === 'object') {
    for (const [k, v] of Object.entries(m as Record<string, unknown>)) {
      const i = Number(k.startsWith(prefix) ? k.slice(prefix.length) : NaN);
      if (Number.isInteger(i) && i >= 0 && i < size) out[i] += n(v);
    }
  }
  return out;
}

function toDay(day: string, r: Record<string, unknown> | undefined): DayStats {
  const d = r || {};
  return {
    day,
    opens: n(d.opens),
    users: n(d.users),
    newUsers: n(d.newUsers),
    signedIn: n(d.signedIn),
    minutes: n(d.minutes),
    views: n(d.views),
    hours: arr(d.h, 24, 'h'),
    hourMinutes: arr(d.hm, 24, 'h'),
    live: arr(d.live, 288, 'b'),
  };
}

export const emptyDay = (day: string) => toDay(day, undefined);

/** "YYYY-MM-DD" in Bangladesh time, `back` days ago. */
export function dhakaDayStr(back = 0, now = Date.now()): string {
  const d = new Date(now + 6 * 3600 * 1000 - back * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Minutes since midnight, Bangladesh time. */
export function dhakaMinuteOfDay(now = Date.now()): number {
  const d = new Date(now + 6 * 3600 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export async function readDay(day: string): Promise<DayStats> {
  const { db } = fb();
  const snap = await getDoc(doc(db, 'appStats', `d-${day}`));
  return toDay(day, snap.exists() ? (snap.data() as Record<string, unknown>) : undefined);
}

/** Days from `from` to `to` (inclusive, "YYYY-MM-DD"), one read per day that has visits. */
export async function readDays(from: string, to: string): Promise<DayStats[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, 'appStats'), where(documentId(), '>=', `d-${from}`), where(documentId(), '<=', `d-${to}`)));
  const got = new Map(snap.docs.map((d) => [d.id.slice(2), d.data() as Record<string, unknown>]));
  const out: DayStats[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    out.push(toDay(day, got.get(day)));
  }
  return out;
}

export function sumDays(days: DayStats[], label = ''): DayStats {
  const s = emptyDay(label);
  for (const d of days) {
    s.opens += d.opens;
    s.users += d.users;
    s.newUsers += d.newUsers;
    s.signedIn += d.signedIn;
    s.minutes += d.minutes;
    s.views += d.views;
    d.hours.forEach((v, i) => (s.hours[i] += v));
    d.hourMinutes.forEach((v, i) => (s.hourMinutes[i] += v));
  }
  return s;
}

function fromSummary(month: string, r: Record<string, unknown>): DayStats {
  const s = emptyDay(month);
  s.opens = n(r.opens);
  s.users = n(r.users);
  s.newUsers = n(r.newUsers);
  s.signedIn = n(r.signedIn);
  s.minutes = n(r.minutes);
  s.views = n(r.views);
  if (Array.isArray(r.hours)) r.hours.forEach((v, i) => i < 24 && (s.hours[i] = n(v)));
  if (Array.isArray(r.hourMinutes)) r.hourMinutes.forEach((v, i) => i < 24 && (s.hourMinutes[i] = n(v)));
  return s;
}

const monthEnd = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

/**
 * One month's total. A finished month is read from its saved total, or added up from its days once and saved
 * (admins only), so later year reports cost one read for it. The current month is always added up from its days.
 * "users" for a month is the sum of daily visitors (a phone that came on 5 days counts 5 times).
 */
export async function readMonth(ym: string, finished: boolean): Promise<DayStats> {
  const { db } = fb();
  if (finished) {
    const snap = await getDoc(doc(db, 'appStats', `m-${ym}`));
    if (snap.exists()) return fromSummary(ym, snap.data() as Record<string, unknown>);
  }
  const days = await readDays(`${ym}-01`, monthEnd(ym));
  const total = sumDays(days, ym);
  if (finished && total.opens > 0) {
    await setDoc(doc(db, 'appStats', `m-${ym}`), {
      opens: total.opens,
      users: total.users,
      newUsers: total.newUsers,
      signedIn: total.signedIn,
      minutes: total.minutes,
      views: total.views,
      hours: total.hours,
      hourMinutes: total.hourMinutes,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }
  return total;
}

/** Visits that started in the last `minutes` minutes (today's 5-minute slots, plus yesterday's near midnight). */
export function recentOpens(today: DayStats, yesterday: DayStats | null, minutes: number, now = Date.now()): number {
  const slotNow = Math.floor(dhakaMinuteOfDay(now) / 5);
  const slots = Math.ceil(minutes / 5);
  let sum = 0;
  for (let i = 0; i < slots; i++) {
    const k = slotNow - i;
    sum += k >= 0 ? today.live[k] : yesterday ? yesterday.live[288 + k] : 0;
  }
  return sum;
}
