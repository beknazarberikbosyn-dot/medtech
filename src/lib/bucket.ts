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

export function signals(s: Sample, p: ChildProfile): Signals {
  return {
    hr: Math.max(0, s.hr / p.hrNorm - 1),
    hrv: Math.max(0, 1 - s.rmssd / p.rmssdNorm),
    noise: Math.max(0, s.noiseDb - LOUD_DB) / 10,
    context: (s.context.includes('crowd') ? 0.5 : 0) + (s.context.includes('bright') ? 0.5 : 0),
    schedule: p.unusualSchedule ? 1 : 0,
    sleepDebt: Math.max(0, (p.sleepNorm - p.sleepLastNight) / p.sleepNorm),
  };
}

export function halfLife(s: Sample): number {
  return s.noiseDb < QUIET_DB ? 10 : 25;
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
    out.push({ t: s.t, level, contributions: r.contributions, released: r.released, sample: s });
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

/** Ranks factors by their share of the load gained over the last `window` minutes. */
export function explain(series: BucketPoint[], idx: number, window = 40): Explanation[] {
  const from = Math.max(0, idx - window + 1);
  const sums: Record<FactorId, number> = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  for (let i = from; i <= idx; i++) {
    for (const f of FACTORS) sums[f] += series[i].contributions[f];
  }
  const total = FACTORS.reduce((a, f) => a + sums[f], 0) || 1;
  return FACTORS.map((f) => ({ factor: f, share: sums[f] / total, points: sums[f] }))
    .filter((e) => e.points > 0.05)
    .sort((a, b) => b.points - a.points);
}

/** Facts used in the human-readable explanation. */
export interface Facts {
  loudMinutes: number;
  avgLoudDb: number;
  hrPct: number;
  hrvPct: number;
  sleepHours: number;
  sleepNorm: number;
  crowd: boolean;
  bright: boolean;
  place: Sample['place'];
}

export function facts(series: BucketPoint[], idx: number, p: ChildProfile, window = 60): Facts {
  const from = Math.max(0, idx - window + 1);
  let loud = 0;
  let loudSum = 0;
  for (let i = from; i <= idx; i++) {
    const db = series[i].sample.noiseDb;
    if (db >= LOUD_DB) {
      loud++;
      loudSum += db;
    }
  }
  const recent = series.slice(Math.max(0, idx - 9), idx + 1);
  const hr = recent.reduce((a, b) => a + b.sample.hr, 0) / recent.length;
  const rm = recent.reduce((a, b) => a + b.sample.rmssd, 0) / recent.length;
  const cur = series[idx].sample;
  return {
    loudMinutes: loud,
    avgLoudDb: loud ? Math.round(loudSum / loud) : 0,
    hrPct: Math.round((hr / p.hrNorm - 1) * 100),
    hrvPct: Math.round((1 - rm / p.rmssdNorm) * 100),
    sleepHours: p.sleepLastNight,
    sleepNorm: p.sleepNorm,
    crowd: cur.context.includes('crowd'),
    bright: cur.context.includes('bright'),
    place: cur.place,
  };
}

/**
 * Minutes until the bucket reaches OVERLOAD_LEVEL if the last 10 minutes of
 * conditions continue. Returns null when it would not get there within `horizon`.
 */
export function minutesToOverload(
  series: BucketPoint[],
  idx: number,
  p: ChildProfile,
  w: Weights,
  horizon = 90,
): number | null {
  const recent = series.slice(Math.max(0, idx - 9), idx + 1).map((b) => b.sample);
  if (!recent.length) return null;
  const avg: Sample = {
    t: recent[recent.length - 1].t,
    hr: recent.reduce((a, s) => a + s.hr, 0) / recent.length,
    rmssd: recent.reduce((a, s) => a + s.rmssd, 0) / recent.length,
    noiseDb: recent.reduce((a, s) => a + s.noiseDb, 0) / recent.length,
    place: recent[recent.length - 1].place,
    context: recent[recent.length - 1].context,
  };
  let level = series[idx].level;
  if (level >= OVERLOAD_LEVEL) return 0;
  for (let m = 1; m <= horizon; m++) {
    level = step(level, avg, p, w, 1).level;
    if (level >= OVERLOAD_LEVEL) return m;
  }
  return null;
}

/** Early warning fires when the bucket is at WARN_LEVEL, or when it is at least
 * 50 and the forecast reaches overload within 30 minutes. */
export function isWarning(series: BucketPoint[], idx: number, p: ChildProfile, w: Weights): boolean {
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
