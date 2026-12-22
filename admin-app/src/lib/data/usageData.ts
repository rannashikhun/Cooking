/**
 * Firestore's daily read/write/delete counts, from Google Cloud Monitoring.
 *
 * On the free (Spark) plan the limits are 50,000 reads, 20,000 writes and 20,000 deletes a day. The day is
 * counted in US Pacific time, so it starts at 1 or 2 PM in Bangladesh. Monitoring's numbers lag a few minutes,
 * which is why the screen calls them close, not exact.
 */
import { fb } from '../firebase';
import { googleFetch } from '../googleAccess';

export const SPARK_LIMITS = { reads: 50_000, writes: 20_000, deletes: 20_000 } as const;
export type UsageKind = keyof typeof SPARK_LIMITS;

const METRIC: Record<UsageKind, string> = {
  reads: 'firestore.googleapis.com/document/read_count',
  writes: 'firestore.googleapis.com/document/write_count',
  deletes: 'firestore.googleapis.com/document/delete_count',
};

/** Hours Pacific time is behind UTC on that moment (7 in summer time, 8 otherwise). */
function pacificOffset(d: Date): number {
  const y = d.getUTCFullYear();
  const nthSunday = (month: number, n: number) => {
    const first = new Date(Date.UTC(y, month, 1));
    return 1 + ((7 - first.getUTCDay()) % 7) + (n - 1) * 7;
  };
  // Summer time: 2nd Sunday of March 2:00 PST (10:00 UTC) to 1st Sunday of November 2:00 PDT (09:00 UTC).
  const start = Date.UTC(y, 2, nthSunday(2, 2), 10);
  const end = Date.UTC(y, 10, nthSunday(10, 1), 9);
  const t = d.getTime();
  return t >= start && t < end ? 7 : 8;
}

/** When the current Firestore day started and when it ends (UTC Date objects). */
export function quotaDay(now = new Date()): { start: Date; end: Date } {
  const off = pacificOffset(now);
  const local = new Date(now.getTime() - off * 3600_000);
  const startLocalMidnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const start = new Date(startLocalMidnight + off * 3600_000);
  const next = new Date(startLocalMidnight + 24 * 3600_000);
  const end = new Date(next.getTime() + pacificOffset(next) * 3600_000);
  return { start, end };
}

interface TimeSeriesResponse {
  timeSeries?: { points?: { interval: { startTime?: string; endTime: string }; value: { int64Value?: string; doubleValue?: number } }[] }[];
}

async function sumSince(kind: UsageKind, start: Date, end: Date, periodSec: number): Promise<{ end: string; value: number }[]> {
  const { conn } = fb();
  const q = new URLSearchParams({
    filter: `metric.type="${METRIC[kind]}"`,
    'interval.startTime': start.toISOString(),
    'interval.endTime': end.toISOString(),
    'aggregation.alignmentPeriod': `${Math.max(60, Math.ceil(periodSec))}s`,
    'aggregation.perSeriesAligner': 'ALIGN_SUM',
    'aggregation.crossSeriesReducer': 'REDUCE_SUM',
  });
  const url = `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(conn.firebase.projectId)}/timeSeries?${q.toString()}`;
  const res = await googleFetch(url);
  const j = (await res.json()) as TimeSeriesResponse;
  const pts = j.timeSeries?.[0]?.points ?? [];
  return pts.map((p) => ({ end: p.interval.endTime, value: Number(p.value.int64Value ?? p.value.doubleValue ?? 0) }));
}

export interface UsageToday {
  reads: number;
  writes: number;
  deletes: number;
  dayStart: Date;
  dayEnd: Date;
  readAt: Date;
}

export async function usageToday(): Promise<UsageToday> {
  const now = new Date();
  const { start, end } = quotaDay(now);
  const span = (now.getTime() - start.getTime()) / 1000;
  const one = async (k: UsageKind) => (await sumSince(k, start, now, span)).reduce((a, p) => a + p.value, 0);
  const [reads, writes, deletes] = await Promise.all([one('reads'), one('writes'), one('deletes')]);
  return { reads, writes, deletes, dayStart: start, dayEnd: end, readAt: now };
}

export interface UsageDay {
  /** The Firestore day's start. */
  day: Date;
  reads: number;
  writes: number;
}

/** The last 7 finished Firestore days. */
export async function usageLastDays(days = 7): Promise<UsageDay[]> {
  const { start: todayStart } = quotaDay();
  const out: UsageDay[] = [];
  for (let i = days; i >= 1; i--) {
    const { start } = quotaDay(new Date(todayStart.getTime() - (i - 0.5) * 24 * 3600_000));
    out.push({ day: start, reads: 0, writes: 0 });
  }
  const first = out[0].day;
  const [r, w] = await Promise.all([
    sumSince('reads', first, todayStart, 86_400),
    sumSince('writes', first, todayStart, 86_400),
  ]);
  // Each point covers the 24 hours before its end time; give it to the day it ends in.
  const put = (pts: { end: string; value: number }[], key: 'reads' | 'writes') => {
    for (const p of pts) {
      const t = new Date(p.end).getTime() - 1;
      const slot = [...out].reverse().find((d) => t >= d.day.getTime());
      if (slot) slot[key] += p.value;
    }
  };
  put(r, 'reads');
  put(w, 'writes');
  return out;
}
