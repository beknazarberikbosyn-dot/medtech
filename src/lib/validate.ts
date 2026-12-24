/**
 * What would have to be measured before anyone may claim that Tynysh warns in
 * time. Computed from the family's own records; shown only with enough of them,
 * never on synthetic data.
 */
import type { Episode, WarningRecord } from './types';

export const NEED_EPISODES = 10;
export const NEED_DAYS = 14;
/** An episode counts as announced when a warning came within this many minutes before it. */
export const HORIZON_MIN = 60;
/** Waking hours, for the share of the day that was measured at all. */
const AWAKE_MIN = 14 * 60;

export interface Validation {
  days: number;
  episodes: number;
  enough: boolean;
  /** share of recorded episodes that had a warning within an hour before */
  recall: number | null;
  /** share of closed warnings followed by an episode within an hour (acting on a warning lowers it) */
  precision: number | null;
  falsePerDay: number | null;
  /** median minutes from the warning to the episode */
  leadTime: number | null;
  timing: { early: number; target: number; late: number; absent: number };
  /** share of waking time with working sensors on the days used */
  coverage: number | null;
}

const ms = (iso: string) => new Date(iso).getTime();

export function warningBefore(e: Episode, warnings: WarningRecord[]): WarningRecord | undefined {
  const start = ms(e.start);
  return warnings
    .filter((w) => ms(w.at) <= start && start - ms(w.at) <= HORIZON_MIN * 60_000)
    .sort((a, b) => ms(a.at) - ms(b.at))[0];
}

export function episodeAfter(w: WarningRecord, episodes: Episode[]): Episode | undefined {
  const at = ms(w.at);
  return episodes.find((e) => ms(e.start) >= at && ms(e.start) - at <= HORIZON_MIN * 60_000);
}

export function validate(allEpisodes: Episode[], allWarnings: WarningRecord[], measured: Record<string, number>, now = Date.now()): Validation {
  const episodes = allEpisodes.filter((e) => !e.synthetic);
  const warnings = allWarnings.filter((w) => !w.synthetic);
  const days = Object.values(measured).filter((m) => m >= 30).length;
  const closed = warnings.filter((w) => now - ms(w.at) > HORIZON_MIN * 60_000);
  const leads = episodes
    .map((e) => [e, warningBefore(e, warnings)] as const)
    .filter(([, w]) => w)
    .map(([e, w]) => (ms(e.start) - ms(w!.at)) / 60_000)
    .sort((a, b) => a - b);
  const total = Object.values(measured).reduce((a, b) => a + b, 0);
  return {
    days,
    episodes: episodes.length,
    enough: episodes.length >= NEED_EPISODES && days >= NEED_DAYS,
    recall: episodes.length ? leads.length / episodes.length : null,
    precision: closed.length ? closed.filter((w) => episodeAfter(w, episodes)).length / closed.length : null,
    falsePerDay: days ? warnings.filter((w) => w.falseAlarm).length / days : null,
    leadTime: leads.length
      ? (leads[Math.floor((leads.length - 1) / 2)] + leads[Math.floor(leads.length / 2)]) / 2
      : null,
    timing: {
      early: leads.filter(minutes => minutes > 30).length,
      target: leads.filter(minutes => minutes >= 15 && minutes <= 30).length,
      late: leads.filter(minutes => minutes < 15).length,
      absent: episodes.length - leads.length,
    },
    coverage: days ? Math.min(1, total / (Object.keys(measured).length * AWAKE_MIN)) : null,
  };
}
