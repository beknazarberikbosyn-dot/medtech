import type { Episode, HelpId, TriggerId, WarningRecord } from './types';

const DAY = 24 * 60 * 60 * 1000;

export interface ReportData {
  from: Date;
  to: Date;
  episodes: Episode[];
  prevCount: number;
  avgDuration: number;
  prevAvgDuration: number;
  warnings: number;
  prevented: number;
  falseAlarms: number;
  topTriggers: { id: TriggerId; n: number }[];
  helped: { id: HelpId; n: number }[];
  weeks: { label: number; n: number; current: boolean }[];
  anySynthetic: boolean;
}

export function buildReport(episodes: Episode[], warnings: WarningRecord[], now = new Date()): ReportData {
  const to = now;
  const from = new Date(now.getTime() - 30 * DAY);
  const prevFrom = new Date(now.getTime() - 60 * DAY);
  const inRange = (d: string, a: Date, b: Date) => {
    const x = new Date(d).getTime();
    return x >= a.getTime() && x <= b.getTime();
  };
  const cur = episodes.filter((e) => inRange(e.start, from, to)).sort((a, b) => a.start.localeCompare(b.start));
  const prev = episodes.filter((e) => inRange(e.start, prevFrom, from));
  const avg = (arr: Episode[]) => (arr.length ? arr.reduce((a, e) => a + e.durationMin, 0) / arr.length : 0);

  const ws = warnings.filter((w) => inRange(w.at, from, to));
  const count = <K extends string>(list: K[]) => {
    const m = new Map<K, number>();
    list.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return [...m.entries()].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n);
  };

  const weeks: ReportData['weeks'] = [];
  for (let w = 7; w >= 0; w--) {
    const a = new Date(now.getTime() - (w + 1) * 7 * DAY);
    const b = new Date(now.getTime() - w * 7 * DAY);
    weeks.push({ label: 8 - w, n: episodes.filter((e) => inRange(e.start, a, b)).length, current: w < 4 });
  }

  return {
    from,
    to,
    episodes: cur,
    prevCount: prev.length,
    avgDuration: avg(cur),
    prevAvgDuration: avg(prev),
    warnings: ws.length,
    prevented: ws.filter((w) => w.followedByEpisode === false && !w.falseAlarm).length,
    falseAlarms: ws.filter((w) => w.falseAlarm).length,
    topTriggers: count(cur.flatMap((e) => e.triggers)),
    helped: count(cur.flatMap((e) => e.helped)),
    weeks,
    anySynthetic: cur.some((e) => e.synthetic) || ws.some((w) => w.synthetic),
  };
}
