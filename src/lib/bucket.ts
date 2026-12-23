/**
 * The sensory bucket — an accumulating index 0–100 with decay.
 *
 *   level(t+dt) = level(t) · 2^(−dt / halfLife)  +  dt · sleepMultiplier · Σ wᵢ · Kᵢ · fᵢ(t)
 *
 * fᵢ are normalised factor signals (pulse above the child's norm, HRV drop,
 * sustained noise above 70 dB, crowd/bright light, unusual schedule).
 * Sleep debt does not add load by itself: it multiplies every gain, the way
 * a tired nervous system fills faster. Decay is the "double roof": load
 * leaves faster in quiet places (half-life 10 min) than in loud ones (25 min).
 *
 * All time windows are measured in minutes by the timestamps of the points,
 * never by the number of points: the demo has one point a minute, live mode one
 * every few seconds, and both must give the same answer.
 *
 * This is a hand-made model of load, not a validated predictor of episodes.
 *
 * Every point keeps per-factor contributions so the UI can explain the number.
 */
import type { BucketPoint, ChildProfile, FactorId, Sample, Weights } from './types';

export const FACTORS: FactorId[] = ['hr', 'hrv', 'noise', 'context', 'sleep', 'schedule'];

export const DEFAULT_WEIGHTS: Weights = {
  hr: 1,
  hrv: 1,
  noise: 1,
  context: 1,
  sleep: 1,
  schedule: 1,
};

/** Bucket points per minute at weight 1 and signal 1. */
export const K: Record<Exclude<FactorId, 'sleep'>, number> = {
  hr: 3,
  hrv: 1,
  noise: 0.8,
  context: 0.4,
  schedule: 0.3,
};

export const WARN_LEVEL = 70;
export const OVERLOAD_LEVEL = 85;
export const QUIET_DB = 55;
export const LOUD_DB = 70;

export interface Signals {
  hr: number;
  hrv: number;
  noise: number;
  context: number;
  schedule: number;
  sleepDebt: number;
}

/** Signals of one sample. A missing sensor (null) or an unset norm (0) gives 0: no guess in either direction. */
export function signals(s: Sample, p: ChildProfile): Signals {
  return {
    hr: s.hr !== null && p.hrNorm > 0 ? Math.max(0, s.hr / p.hrNorm - 1) : 0,
    hrv: s.rmssd !== null && p.rmssdNorm > 0 ? Math.max(0, 1 - s.rmssd / p.rmssdNorm) : 0,
    noise: s.noiseDb !== null ? Math.max(0, s.noiseDb - LOUD_DB) / 10 : 0,
    context: (s.context.includes('crowd') ? 0.5 : 0) + (s.context.includes('bright') ? 0.5 : 0),
    schedule: p.unusualSchedule ? 1 : 0,
    sleepDebt: p.sleepNorm > 0 && p.sleepLastNight > 0 ? Math.max(0, (p.sleepNorm - p.sleepLastNight) / p.sleepNorm) : 0,
  };
}

/** Fast recovery only when quiet was actually measured. */
export function halfLife(s: Sample): number {
  return s.noiseDb !== null && s.noiseDb < QUIET_DB ? 10 : 25;
}

export function step(
  level: number,
  s: Sample,
  p: ChildProfile,
  w: Weights,
  dt = 1,
): { level: number; contributions: Record<FactorId, number>; released: number } {
  const sig = signals(s, p);
  const mult = 1 + w.sleep * sig.sleepDebt;
  const base: Record<Exclude<FactorId, 'sleep'>, number> = {
    hr: w.hr * K.hr * sig.hr,
    hrv: w.hrv * K.hrv * sig.hrv,
    noise: w.noise * K.noise * sig.noise,
    context: w.context * K.context * sig.context,
    schedule: w.schedule * K.schedule * sig.schedule,
  };
  const baseSum = base.hr + base.hrv + base.noise + base.context + base.schedule;
  const contributions: Record<FactorId, number> = {
    hr: base.hr * dt,
    hrv: base.hrv * dt,
    noise: base.noise * dt,
    context: base.context * dt,
    schedule: base.schedule * dt,
    // the extra load caused by sleep debt is attributed to sleep
    sleep: baseSum * (mult - 1) * dt,
  };
  const decayed = level * Math.pow(2, -dt / halfLife(s));
  const gained = baseSum * mult * dt;
  const next = Math.min(100, Math.max(0, decayed + gained));
  return { level: next, contributions, released: level - decayed };
}

export function computeSeries(
  samples: Sample[],
  p: ChildProfile,
  w: Weights,
  initial = 8,
): BucketPoint[] {
  const out: BucketPoint[] = [];
  let level = initial;
  for (const s of samples) {
    const r = step(level, s, p, w, 1);
    level = r.level;
    out.push({ t: s.t, dt: 1, level, contributions: r.contributions, released: r.released, sample: s });
  }
  return out;
}

export type BucketState = 'calm' | 'rising' | 'warning' | 'overload';

export function stateOf(level: number): BucketState {
  if (level >= OVERLOAD_LEVEL) return 'overload';
  if (level >= WARN_LEVEL) return 'warning';
  if (level >= 40) return 'rising';
  return 'calm';
}

export interface Explanation {
  factor: FactorId;
  share: number;
  points: number;
}

/** Index of the first point inside the last `minutes` minutes. */
export function windowStart(series: BucketPoint[], idx: number, minutes: number): number {
  const edge = series[idx].t - minutes + 1e-6;
  let i = idx;
  while (i > 0 && series[i - 1].t > edge) i--;
  return i;
}

/** Ranks factors by their share of the load gained over the last `minutes` minutes. */
export function explain(series: BucketPoint[], idx: number, minutes = 40): Explanation[] {
  const sums: Record<FactorId, number> = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  for (let i = windowStart(series, idx, minutes); i <= idx; i++) {
    for (const f of FACTORS) sums[f] += series[i].contributions[f];
  }
  const total = FACTORS.reduce((a, f) => a + sums[f], 0) || 1;
  return FACTORS.map((f) => ({ factor: f, share: sums[f] / total, points: sums[f] }))
    .filter((e) => e.points > 0.05)
    .sort((a, b) => b.points - a.points);
}

/** Time-weighted mean of a signal over the points that have it; null when none do. */
function mean(points: BucketPoint[], get: (s: Sample) => number | null): number | null {
  let sum = 0;
  let time = 0;
  for (const b of points) {
    const v = b.gap ? null : get(b.sample);
    if (v === null) continue;
    sum += v * b.dt;
    time += b.dt;
  }
  return time ? sum / time : null;
}

/** Facts used in the human-readable explanation. */
export interface Facts {
  loudMinutes: number;
  avgLoudDb: number;
  /** null = not measured or the norm is not set */
  hrPct: number | null;
  hrvPct: number | null;
  sleepHours: number;
  sleepNorm: number;
  crowd: boolean;
  bright: boolean;
  place: Sample['place'];
}

export function facts(series: BucketPoint[], idx: number, p: ChildProfile, minutes = 60): Facts {
  let loud = 0;
  let loudSum = 0;
  for (let i = windowStart(series, idx, minutes); i <= idx; i++) {
    const db = series[i].sample.noiseDb;
    if (db !== null && db >= LOUD_DB) {
      loud += series[i].dt;
      loudSum += db * series[i].dt;
    }
  }
  let start = windowStart(series, idx, FORECAST_WINDOW);
  for (let i = idx; i >= start; i--) if (series[i].gap) { start = i + 1; break; }
  const recent = series.slice(start, idx + 1);
  const hr = mean(recent, (s) => s.hr);
  const rm = mean(recent, (s) => s.rmssd);
  const cur = series[idx].sample;
  return {
    loudMinutes: Math.round(loud),
    avgLoudDb: loud ? Math.round(loudSum / loud) : 0,
    hrPct: hr !== null && p.hrNorm > 0 ? Math.round((hr / p.hrNorm - 1) * 100) : null,
    hrvPct: rm !== null && p.rmssdNorm > 0 ? Math.round((1 - rm / p.rmssdNorm) * 100) : null,
    sleepHours: p.sleepLastNight,
    sleepNorm: p.sleepNorm,
    crowd: cur.context.includes('crowd'),
    bright: cur.context.includes('bright'),
    place: cur.place,
  };
}

/** Conditions of the last 10 minutes are what the forecast continues. */
export const FORECAST_WINDOW = 10;
/** …and at least this many of them must have been measured. */
export const FORECAST_MIN = 3;

/** Minutes with data inside the forecast window. */
export function measuredMinutes(series: BucketPoint[], idx: number): number {
  let m = 0;
  for (let i = windowStart(series, idx, FORECAST_WINDOW); i <= idx; i++) m = series[i].gap ? 0 : m + series[i].dt;
  return m;
}

export type Forecast = { kind: 'nodata' } | { kind: 'none' } | { kind: 'minutes'; m: number };

/**
 * When the model would reach OVERLOAD_LEVEL if the conditions of the last ten
 * minutes stayed the same. A "what if nothing changes" calculation, not a
 * prediction of an episode.
 */
export function forecast(series: BucketPoint[], idx: number, p: ChildProfile, w: Weights, horizon = 90): Forecast {
  if (idx < 0 || !series[idx]) return { kind: 'nodata' };
  if (measuredMinutes(series, idx) < FORECAST_MIN - 1e-6) return { kind: 'nodata' };
  if (series[idx].level >= OVERLOAD_LEVEL) return { kind: 'minutes', m: 0 };
  const recent = series.slice(windowStart(series, idx, FORECAST_WINDOW), idx + 1);
  const last = series[idx].sample;
  const avg: Sample = {
    t: last.t,
    hr: mean(recent, (s) => s.hr),
    rmssd: mean(recent, (s) => s.rmssd),
    noiseDb: mean(recent, (s) => s.noiseDb),
    place: last.place,
    context: last.context,
  };
  let level = series[idx].level;
  for (let m = 1; m <= horizon; m++) {
    level = step(level, avg, p, w, 1).level;
    if (level >= OVERLOAD_LEVEL) return { kind: 'minutes', m };
  }
  return { kind: 'none' };
}

/** Same, as a number; null when the threshold is not reached or there is too little data. */
export function minutesToOverload(series: BucketPoint[], idx: number, p: ChildProfile, w: Weights, horizon = 90): number | null {
  const f = forecast(series, idx, p, w, horizon);
  return f.kind === 'minutes' ? f.m : null;
}

/** The warning fires when the bucket is at WARN_LEVEL, or when it is at least
 * 50 and the forecast reaches overload within 30 minutes. */
export function isWarning(series: BucketPoint[], idx: number, p: ChildProfile, w: Weights): boolean {
  if (!series[idx] || measuredMinutes(series, idx) < FORECAST_MIN - 1e-6) return false;
  const level = series[idx].level;
  if (level >= WARN_LEVEL) return true;
  if (level < 50) return false;
  const m = minutesToOverload(series, idx, p, w, 30);
  return m !== null;
}

/** Indices where a new warning starts (rising edge, at most one per 45 min). */
export function warningCrossings(series: BucketPoint[], p: ChildProfile, w: Weights): number[] {
  const out: number[] = [];
  let prev = false;
  for (let i = 0; i < series.length; i++) {
    const on = isWarning(series, i, p, w);
    if (on && !prev && (!out.length || series[i].t - series[out[out.length - 1]].t > 45)) out.push(i);
    prev = on;
  }
  return out;
}

export function fmtTime(t: number): string {
  const h = Math.floor(t / 60) % 24;
  const m = Math.floor(t % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
