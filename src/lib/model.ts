/**
 * Personal model: after every logged episode the trigger weights are retrained
 * with a small logistic regression.
 *
 *   P(episode | x) = σ(b + Σ βᵢ xᵢ)
 *
 * x = factor signals averaged over the 30 minutes before onset (positives) and
 * over calm windows of the same days (negatives). Positive βᵢ means this child
 * reacts to factor i more than average, so its bucket weight grows (bounded
 * 0.5–2.0 and blended with the previous weight so one episode cannot swing it).
 */
import { FACTORS, signals } from './bucket';
import type { BucketPoint, ChildProfile, Episode, FactorId, Weights } from './types';

export type Features = Record<FactorId, number>;

export function featureVector(series: BucketPoint[], idx: number, p: ChildProfile, window = 30): Features {
  const from = Math.max(0, idx - window + 1);
  const acc: Features = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  let n = 0;
  for (let i = from; i <= idx; i++) {
    const s = signals(series[i].sample, p);
    acc.hr += s.hr;
    acc.hrv += s.hrv;
    acc.noise += s.noise;
    acc.context += s.context;
    acc.schedule += s.schedule;
    acc.sleep += s.sleepDebt;
    n++;
  }
  for (const f of FACTORS) acc[f] = n ? acc[f] / n : 0;
  return acc;
}

/** Calm windows of a day, used as negative examples. */
export function negativeWindows(series: BucketPoint[], p: ChildProfile): Features[] {
  const out: Features[] = [];
  for (let i = 30; i < series.length; i += 30) {
    if (series[i].level < 40) out.push(featureVector(series, i, p));
  }
  return out;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export interface TrainResult {
  weights: Weights;
  beta: Record<FactorId, number>;
  samples: number;
}

export function retrain(prior: Weights, positives: Features[], negatives: Features[]): TrainResult {
  const X = [...positives, ...negatives];
  const y = [...positives.map(() => 1), ...negatives.map(() => 0)];
  const beta: Record<FactorId, number> = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  if (!positives.length || !negatives.length) return { weights: { ...prior }, beta, samples: X.length };

  // standardise each feature so β are comparable
  const mean: Features = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  const sd: Features = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
  for (const f of FACTORS) {
    mean[f] = X.reduce((a, x) => a + x[f], 0) / X.length;
    sd[f] = Math.sqrt(X.reduce((a, x) => a + (x[f] - mean[f]) ** 2, 0) / X.length) || 1;
  }
  let b = 0;
  const lr = 0.3;
  const l2 = 0.05;
  for (let it = 0; it < 400; it++) {
    const g: Features = { hr: 0, hrv: 0, noise: 0, context: 0, sleep: 0, schedule: 0 };
    let gb = 0;
    for (let i = 0; i < X.length; i++) {
      let z = b;
      for (const f of FACTORS) z += beta[f] * ((X[i][f] - mean[f]) / sd[f]);
      const err = sigmoid(z) - y[i];
      gb += err;
      for (const f of FACTORS) g[f] += err * ((X[i][f] - mean[f]) / sd[f]);
    }
    b -= (lr * gb) / X.length;
    for (const f of FACTORS) beta[f] -= lr * (g[f] / X.length + l2 * beta[f]);
  }
  const maxAbs = Math.max(...FACTORS.map((f) => Math.abs(beta[f])), 1e-6);
  const weights = { ...prior };
  for (const f of FACTORS) {
    const target = prior[f] * Math.exp((0.45 * beta[f]) / maxAbs);
    weights[f] = Math.min(2, Math.max(0.5, 0.6 * prior[f] + 0.4 * target));
  }
  return { weights, beta, samples: X.length };
}

export function positivesFrom(episodes: Episode[]): Features[] {
  return episodes.filter((e) => e.features).map((e) => e.features as Features);
}
