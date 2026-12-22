import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeSeries, DEFAULT_WEIGHTS as W, FACTORS, forecast, stateOf, warningCrossings } from './bucket';
import { DEFAULT_PROFILE as P, parseDayCsv } from './data';
import { cleanCalm, featuresBefore, MAX_MOVE, MIN_CALM, MIN_EPISODES, positivesFrom, retrain, type Features } from './model';
import { demoCalm, scenarioSamples } from './scenarios';
import { seedHistory } from './seed';
import type { Weights } from './types';

const day = parseDayCsv(readFileSync('public/data/synthetic-day.csv', 'utf8'));
const f = (noise: number, hr = 0.05): Features => ({ hr, hrv: 0.1, noise, context: 0.1, sleep: 0.1, schedule: 0 });
const many = (n: number, make: (i: number) => Features) => Array.from({ length: n }, (_, i) => make(i));
const loud = (n: number) => many(n, (i) => f(1.4 + (i % 5) * 0.1, 0.1 + (i % 3) * 0.02));
const calm = (n: number) => many(n, (i) => f(0.1 + (i % 4) * 0.05, 0.02 + (i % 3) * 0.02));

describe('personal weights', () => {
  it('one episode, or too few, changes nothing', () => {
    for (const [e, c] of [[1, 1], [MIN_EPISODES - 1, 200], [200, MIN_CALM - 1]]) {
      const r = retrain(W, loud(e), calm(c));
      expect(r.status).toBe('collecting');
      expect(r.weights).toEqual(W);
    }
  });
  it('with enough data noise sensitivity grows, but one training moves a weight by a limited step', () => {
    const r = retrain(W, loud(24), calm(60));
    expect(r.status).toBe('updated');
    expect(r.weights.noise).toBeGreaterThan(1);
    for (const k of FACTORS) expect(Math.abs(r.weights[k] - W[k])).toBeLessThanOrEqual(MAX_MOVE + 1e-9);
    expect(r.heldOutAfter).toBeGreaterThanOrEqual(r.heldOutBefore);
  });
  it('repeated training stays inside the bounds', () => {
    let w: Weights = W;
    for (let i = 0; i < 40; i++) w = retrain(w, loud(40), calm(80)).weights;
    for (const k of FACTORS) {
      expect(w[k]).toBeGreaterThanOrEqual(0.5);
      expect(w[k]).toBeLessThanOrEqual(2);
    }
  });
  it('one extreme episode hardly moves the result', () => {
    const base = retrain(W, loud(16), calm(40)).weights;
    const odd = loud(16);
    odd[3] = f(40, 9);
    const moved = retrain(W, odd, calm(40)).weights;
    for (const k of FACTORS) expect(Math.abs(moved[k] - base[k])).toBeLessThan(0.1);
  });
  it('weights that do worse on the newest episodes are rejected', () => {
    // Older episodes come with noise. In the newest data calm hours are the noisy ones,
    // and pulse barely separates them, so a higher noise weight ranks them worse.
    const pos = [...many(12, (i) => f(1.4 + (i % 5) * 0.1, 0.02 + (i % 3) * 0.02)), ...many(4, () => f(0.1, 0.3))];
    const neg = [...calm(30), ...many(10, () => f(1.18, 0.0))];
    const r = retrain(W, pos, neg);
    expect(r.heldOutAfter).toBeLessThan(r.heldOutBefore);
    expect(r.status).toBe('kept');
    expect(r.weights).toEqual(W);
  });
  it('typed-in pulse and unmeasured windows give no training example', () => {
    const measured = computeSeries(day, P, W);
    expect(featuresBefore(measured, 15 * 60 + 40, P)).toBeDefined();
    const typed = measured.map((b) => ({ ...b, sample: { ...b.sample, manualHr: true } }));
    expect(featuresBefore(typed, 15 * 60 + 40, P)).toBeUndefined();
    const gaps = measured.map((b) => ({ ...b, gap: true }));
    expect(featuresBefore(gaps, 15 * 60 + 40, P)).toBeUndefined();
  });
  it('calm windows next to an episode are not calm examples', () => {
    const at = '2026-11-02T10:00:00.000Z';
    const w = [{ at, features: f(0.1) }];
    const ep = (start: string) => [{ id: 'e', start, durationMin: 5, triggers: [], helped: [], warned: false }];
    expect(cleanCalm(w, ep('2026-11-02T10:30:00.000Z'))).toHaveLength(0);
    expect(cleanCalm(w, ep('2026-11-02T13:00:00.000Z'))).toHaveLength(1);
  });
  it('the demo child has enough synthetic examples to show how it works', () => {
    const r = retrain(W, positivesFrom(seedHistory(new Date('2026-11-29T12:00:00Z')).episodes), demoCalm(day, P));
    expect(r.status).toBe('updated');
    expect(r.weights.noise).toBeGreaterThan(1);
  });
});

describe('demo scenarios', () => {
  const run = (id: 'calm' | 'noisy' | 'change') => computeSeries(scenarioSamples(id, day).samples, P, W);
  it('calm day: no warnings, threshold not reached', () => {
    const s = run('calm');
    expect(warningCrossings(s, P, W)).toHaveLength(0);
    expect(s.every((b) => stateOf(b.level) === 'calm')).toBe(true);
  });
  it('noisy place: the load reaches a warning', () => {
    expect(warningCrossings(run('noisy'), P, W).length).toBeGreaterThan(0);
  });
  it('conditions change: the forecast disappears after leaving', () => {
    const s = run('change');
    const at = (t: number) => s.findIndex((b) => b.t === t);
    expect(forecast(s, at(15 * 60 + 36), P, W).kind).toBe('minutes');
    expect(forecast(s, at(16 * 60), P, W).kind).toBe('none');
    expect(warningCrossings(s, P, W).length).toBeGreaterThan(0);
  });
});
