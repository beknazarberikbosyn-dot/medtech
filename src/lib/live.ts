/**
 * Live mode without React: sensor readings on one side, the model clock on the
 * other. Sensors only write their last value with its time. A separate timer
 * calls advance(), which uses the time that REALLY passed since the last point.
 * So the result does not depend on how often the microphone or the watch report.
 */
import { step } from './bucket';
import type { BucketPoint, ChildProfile, ContextTag, FactorId, Sample, Weights } from './types';

/** A value and when it was measured (ms). */
export interface Reading {
  value: number;
  at: number;
}

export interface Sensors {
  hr: Reading | null;
  hrv: Reading | null;
  noise: Reading | null;
  /** pulse typed in by the parent */
  manualHr: Reading | null;
  /** what the parent said about the place */
  context: { tags: ContextTag[]; at: number } | null;
}

/** After this a reading is stale and is not used. */
export const STALE_MS = {
  hr: 20_000,
  hrv: 120_000,
  noise: 10_000,
  manualHr: 10 * 60_000,
  context: 30 * 60_000,
} as const;

export const TICK_MS = 5_000;
/** Longer pauses (hidden tab, sleeping phone) are a gap: nobody knows what happened there. */
export const MAX_STEP_MIN = 2;
/** Six hours are kept in memory; nothing of the raw series is written to disk. */
const KEEP_MIN = 6 * 60;
const START_LEVEL = 10;

export type SignalStatus = 'ok' | 'manual' | 'stale' | 'missing' | 'no_norm';

export interface Quality {
  hr: SignalStatus;
  hrv: SignalStatus;
  noise: SignalStatus;
  context: SignalStatus;
  /** good = everything is measured; limited = something is missing; none = no pulse and no noise */
  level: 'good' | 'limited' | 'none';
}

const fresh = (r: { at: number } | null, now: number, limit: number) => Boolean(r && now - r.at <= limit);
const status = (r: { at: number } | null, now: number, limit: number): SignalStatus => (!r ? 'missing' : fresh(r, now, limit) ? 'ok' : 'stale');

export function quality(s: Sensors, now: number, p: ChildProfile): Quality {
  let hr = status(s.hr, now, STALE_MS.hr);
  if (hr !== 'ok' && fresh(s.manualHr, now, STALE_MS.manualHr)) hr = 'manual';
  if ((hr === 'ok' || hr === 'manual') && p.hrNorm <= 0) hr = 'no_norm';
  let hrv = status(s.hrv, now, STALE_MS.hrv);
  if (hrv === 'ok' && p.rmssdNorm <= 0) hrv = 'no_norm';
  const noise = status(s.noise, now, STALE_MS.noise);
  const context = status(s.context, now, STALE_MS.context);
  const pulse = hr === 'ok' || hr === 'manual';
  const level = !pulse && noise !== 'ok' ? 'none' : hr === 'ok' && hrv === 'ok' && noise === 'ok' && context === 'ok' ? 'good' : 'limited';
  return { hr, hrv, noise, context, level };
}

/** Only fresh readings. What is missing stays null. */
export function sampleAt(s: Sensors, now: number, t: number): Sample {
  const measured = fresh(s.hr, now, STALE_MS.hr);
  const manual = !measured && fresh(s.manualHr, now, STALE_MS.manualHr);
  return {
    t,
    hr: measured ? s.hr!.value : manual ? s.manualHr!.value : null,
    ...(manual ? { manualHr: true } : {}),
    rmssd: fresh(s.hrv, now, STALE_MS.hrv) ? s.hrv!.value : null,
    noiseDb: fresh(s.noise, now, STALE_MS.noise) ? s.noise!.value : null,
    place: 'live',
    context: fresh(s.context, now, STALE_MS.context) ? s.context!.tags : [],
  };
}

export interface LiveState {
  series: BucketPoint[];
  /** ms of the last model step; null before the first */
  at: number | null;
}

export const EMPTY_LIVE: LiveState = { series: [], at: null };

const NOTHING: Record<FactorId, number> = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };

/** Minutes since local midnight. */
export function minuteOfDay(ms: number): number {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

/** One model step for the time that has really passed. Calling it twice at the same moment changes nothing. */
export function advance(state: LiveState, s: Sensors, now: number, p: ChildProfile, w: Weights): LiveState {
  const last = state.series[state.series.length - 1];
  const measuring = quality(s, now, p).level !== 'none';
  if (!last || state.at === null) {
    if (!measuring) return state;
    const t = minuteOfDay(now);
    return { at: now, series: [{ t, dt: 0, level: START_LEVEL, contributions: { ...NOTHING }, released: 0, sample: sampleAt(s, now, t) }] };
  }
  const dt = (now - state.at) / 60_000;
  if (dt <= 0) return state;
  const t = last.t + dt;
  const sample = sampleAt(s, now, t);
  let point: BucketPoint;
  if (dt > MAX_STEP_MIN || !measuring) {
    // No data for this stretch: no load is invented, old load fades slowly.
    const level = last.level * Math.pow(2, -dt / 25);
    point = { t, dt, gap: true, level, contributions: { ...NOTHING }, released: last.level - level, sample };
  } else {
    const r = step(last.level, sample, p, w, dt);
    point = { t, dt, level: r.level, contributions: r.contributions, released: r.released, sample };
  }
  const series = [...state.series, point];
  const from = series.findIndex((b) => b.t > t - KEEP_MIN);
  return { at: now, series: from > 0 ? series.slice(from) : series };
}
