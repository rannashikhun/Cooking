/**
 * Numbers on the menu, like notifications: how much work waits in a section (payments to check, new drafts,
 * unread messages, open comment reports). Kept cheap for the free Firebase plan: counts use count queries
 * (about 1 read each), drafts read the database only when GitHub's list changed, and the report inbox (the
 * heaviest) is counted at most every 30 minutes, or when the admin leaves that page.
 */
import { useEffect, useState } from 'react';
import { countUnreadThreads } from '../lib/data/messageData';
import { pendingOrders } from '../lib/data/dashboardData';
import { countNewDrafts } from '../lib/data/draftData';
import { countPostDrafts } from '../lib/data/postDraftData';
import { listReports } from '../lib/data/commentData';

export type BadgeKey = 'orders' | 'messages' | 'drafts' | 'postDrafts' | 'reports';

const counts: Partial<Record<BadgeKey, number>> = {};
const listeners = new Set<() => void>();
const at: Partial<Record<BadgeKey, number>> = {};
let isAdmin = false;

const SLOW: Partial<Record<BadgeKey, number>> = { reports: 30 * 60 * 1000 };
const ADMIN_ONLY: BadgeKey[] = ['orders', 'messages', 'reports'];

const getters: Record<BadgeKey, (force: boolean) => Promise<number>> = {
  orders: async () => {
    const n = await pendingOrders();
    if (n.value === null) throw new Error(n.error || 'count');
    return n.value;
  },
  messages: () => countUnreadThreads(),
  drafts: (force) => countNewDrafts(force),
  postDrafts: (force) => countPostDrafts(isAdmin, force),
  reports: async () => (await listReports()).items.filter((r) => !r.done).length,
};

function set(k: BadgeKey, n: number) {
  if (counts[k] === n) return;
  counts[k] = n;
  listeners.forEach((l) => l());
}

/** Counts again. With a key, only that one and always (for example after the admin worked on that page). */
export async function refreshBadges(only?: BadgeKey): Promise<void> {
  const now = Date.now();
  const keys = (only ? [only] : (Object.keys(getters) as BadgeKey[])).filter((k) => isAdmin || !ADMIN_ONLY.includes(k));
  await Promise.all(
    keys.map(async (k) => {
      if (!only && SLOW[k] && at[k] && now - (at[k] || 0) < (SLOW[k] || 0)) return;
      try {
        set(k, await getters[k](!!only));
        at[k] = Date.now();
      } catch {
        /* keep the last number; the page itself shows any problem */
      }
    })
  );
}

/** Starts counting for this admin session (on open and every 10 minutes while the app is open). */
export function startBadges(admin: boolean): () => void {
  isAdmin = admin;
  void refreshBadges();
  const t = setInterval(() => void refreshBadges(), 10 * 60 * 1000);
  return () => clearInterval(t);
}

export function useBadges(): Partial<Record<BadgeKey, number>> {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return counts;
}
