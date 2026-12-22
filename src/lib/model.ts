/**
 * Personal weights: a small logistic regression over sensor windows.
 *
 *   P(episode | x) = σ(b + Σ βᵢ xᵢ)
 *
 * x = factor signals averaged over the 30 minutes before an episode (positive)
 * or over a calm half hour (negative). Guards, because a family has few episodes:
 *   - nothing is personalised below MIN_EPISODES and MIN_CALM examples;
 *   - only windows measured by sensors count, not the parent's tags;
 *   - outliers are clipped, so one unusual episode cannot swing the result;
 *   - the shift shrinks with little data and is limited per update (MAX_MOVE);
 *   - the newest examples are held out: new weights are kept only if they rank
 *     them no worse than the weights in use;
 *   - earlier versions are kept and can be restored (state/store.tsx).
 * Synthetic history trains only the demo child.
 */
import { DEFAULT_WEIGHTS, FACTORS, K, signals, windowStart } from './bucket';
import type { BucketPoint, CalmWindow, ChildProfile, Episode, FactorId, Weights } from './types';

export type Features = Record<FactorId, number>;

export const MIN_EPISODES = 8;
export const MIN_CALM = 20;
/** From here on the shift is no longer reduced much for lack of data. */
export const FULL_EPISODES = 24;
/** A weight moves at most this much in one training. */
export const MAX_MOVE = 0.15;
const CLIP = 2.5;
const HOLD_OUT = 0.25;

const zero = (): Features => ({ hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 });

export function featureVector(series: BucketPoint[], idx: number, p: ChildProfile, minutes = 30): Features {
  const acc = zero();
  let time = 0;
  for (let i = windowStart(series, idx, minutes); i <= idx; i++) {
    const b = series[i];
    if (b.gap || !b.dt) continue;
    const s = signals(b.sample, p);
    acc.hr += s.hr * b.dt;
    acc.hrv += s.hrv * b.dt;
    acc.noise += s.noise * b.dt;
    acc.context += s.context * b.dt;
    acc.schedule += s.schedule * b.dt;
    acc.sleep += s.sleepDebt * b.dt;
    time += b.dt;
  }
  for (const f of FACTORS) acc[f] = time ? acc[f] / time : 0;
  return acc;
}

/** Measured minutes inside a window: a half hour with holes is not an example. */
export function coveredMinutes(series: BucketPoint[], idx: number, minutes = 30): number {
  let time = 0;
  for (let i = windowStart(series, idx, minutes); i <= idx; i++) {
    const b = series[i];
    if (!b.gap && b.sample.hr !== null && !b.sample.manualHr && b.sample.noiseDb !== null) time += b.dt;
  }
  return time;
}

/**
 * Sensor features before an episode, or undefined when they were not really
 * measured (at least 20 of 30 minutes with both pulse and noise).
 */
export function featuresBefore(series: BucketPoint[], t: number, p: ChildProfile): Features | undefined {
  let idx = -1;
  for (let i = 0; i < series.length && series[i].t <= t + 0.5; i++) idx = i;
  if (idx < 0 || t - series[idx].t > 5 || coveredMinutes(series, idx) < 20) return undefined;
  return featureVector(series, idx, p);
}

/** Calm half hours of a day, used as negative examples. */
export function calmWindows(series: BucketPoint[], p: ChildProfile): Features[] {
  const out: Features[] = [];
  if (!series.length) return out;
  let next = series[0].t + 30;
  for (let i = 0; i < series.length; i++) {
    if (series[i].t < next) continue;
    next = series[i].t + 30;
    if (series[i].level < 40 && coveredMinutes(series, i) >= 20) out.push(featureVector(series, i, p));
  }
  return out;
}

/** Calm windows that are not next to an episode the parent marked later. */
export function cleanCalm(calm: CalmWindow[], episodes: Episode[]): CalmWindow[] {
  const starts = episodes.map((e) => new Date(e.start).getTime());
  return calm.filter((c) => {
    const at = new Date(c.at).getTime();
    return !starts.some((s) => s > at - 30 * 60_000 && s < at + 60 * 60_000);
  });
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

function regress(pos: Features[], neg: Features[]): Features {
  const X = [...pos, ...neg];
  const y = [...pos.map(() => 1), ...neg.map(() => 0)];
  // both classes weigh the same, however many examples each has
  const cw = [...pos.map(() => 0.5 / pos.length), ...neg.map(() => 0.5 / neg.length)];
  const mean = zero();
  const sd = zero();
  for (const f of FACTORS) {
    mean[f] = X.reduce((a, x) => a + x[f], 0) / X.length;
    sd[f] = Math.sqrt(X.reduce((a, x) => a + (x[f] - mean[f]) ** 2, 0) / X.length) || 1;
  }
  const Z = X.map((x) => {
    const z = zero();
    for (const f of FACTORS) z[f] = Math.max(-CLIP, Math.min(CLIP, (x[f] - mean[f]) / sd[f]));
    return z;
  });
  const beta = zero();
  let b = 0;
  const lr = 0.3;
  const l2 = 0.05;
  for (let it = 0; it < 400; it++) {
    const g = zero();
    let gb = 0;
    for (let i = 0; i < Z.length; i++) {
      let z = b;
      for (const f of FACTORS) z += beta[f] * Z[i][f];
      const err = (sigmoid(z) - y[i]) * cw[i];
      gb += err;
      for (const f of FACTORS) g[f] += err * Z[i][f];
    }
    b -= lr * gb;
    for (const f of FACTORS) beta[f] -= lr * (g[f] + l2 * beta[f]);
  }
  return beta;
}

/** Load per minute the bucket model gives to a window with these weights. */
function gain(x: Features, w: Weights): number {
  let sum = 0;
  for (const f of ['hr', 'hrv', 'noise', 'context', 'schedule'] as const) sum += w[f] * K[f] * x[f];
  return sum * (1 + w.sleep * x.sleep);
}

/** Share of (episode, calm) pairs ranked correctly: 1 = always, 0.5 = by chance. */
export function ranking(w: Weights, pos: Features[], neg: Features[]): number {
  if (!pos.length || !neg.length) return 0.5;
  let ok = 0;
  for (const a of pos)
    for (const b of neg) {
      const d = gain(a, w) - gain(b, w);
      ok += d > 1e-9 ? 1 : d > -1e-9 ? 0.5 : 0;
    }
  return ok / (pos.length * neg.length);
}

export type TrainStatus =
  | 'collecting' // too few examples: the weights stay as they are
  | 'kept' // trained, but no better on unseen examples: the old weights stay
  | 'updated';

export interface TrainResult {
  status: TrainStatus;
  weights: Weights;
  episodes: number;
  calm: number;
  heldOutBefore: number;
  heldOutAfter: number;
}

/** `positives` and `negatives` must be in time order: the newest are held out. */
export function retrain(current: Weights, positives: Features[], negatives: Features[]): TrainResult {
  const n = positives.length;
  const c = negatives.length;
  if (n < MIN_EPISODES || c < MIN_CALM) {
    return { status: 'collecting', weights: { ...current }, episodes: n, calm: c, heldOutBefore: 0.5, heldOutAfter: 0.5 };
  }
  const cutP = n - Math.max(2, Math.round(n * HOLD_OUT));
  const cutN = c - Math.max(5, Math.round(c * HOLD_OUT));
  const beta = regress(positives.slice(0, cutP), negatives.slice(0, cutN));
  const trust = Math.min(1, cutP / FULL_EPISODES);
  const weights = { ...current };
  for (const f of FACTORS) {
    // The size of β matters: weak evidence gives a weak shift, whatever the other factors do.
    const target = DEFAULT_WEIGHTS[f] * Math.exp(0.7 * Math.tanh(beta[f]) * trust);
    const move = Math.max(-MAX_MOVE, Math.min(MAX_MOVE, target - current[f]));
    weights[f] = Math.round(Math.min(2, Math.max(0.5, current[f] + move)) * 1000) / 1000;
  }
  const testP = positives.slice(cutP);
  const testN = negatives.slice(cutN);
  const before = ranking(current, testP, testN);
  const after = ranking(weights, testP, testN);
  const better = after >= before && after > 0.5;
  return { status: better ? 'updated' : 'kept', weights: better ? weights : { ...current }, episodes: n, calm: c, heldOutBefore: before, heldOutAfter: after };
}

export function positivesFrom(episodes: Episode[]): Features[] {
  return [...episodes]
    .sort((a, b) => a.start.localeCompare(b.start))
    .filter((e) => e.features)
    .map((e) => e.features as Features);
}

export type Stage = 'none' | 'early' | 'steady';

/** How far personalisation has got, for the UI. */
export function trainingStage(episodes: number, calm: number): Stage {
  if (episodes < MIN_EPISODES || calm < MIN_CALM) return 'none';
  return episodes < FULL_EPISODES ? 'early' : 'steady';
}
