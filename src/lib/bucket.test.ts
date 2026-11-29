import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeSeries, DEFAULT_WEIGHTS, explain, fmtTime, minutesToOverload, step, warningCrossings } from './bucket';
import { DEFAULT_PROFILE, parseDayCsv } from './data';
import { negativeWindows, positivesFrom, retrain } from './model';
import { seedHistory } from './seed';
import { parseHeartRate, rmssd } from '../hooks/useHeartRate';
import { forecastTrip } from './budget';

const day = parseDayCsv(readFileSync('public/data/synthetic-day.csv', 'utf8'));
const series = computeSeries(day, DEFAULT_PROFILE, DEFAULT_WEIGHTS);

describe('sensory bucket', () => {
  it('stays within 0–100', () => {
    for (const b of series) {
      expect(b.level).toBeGreaterThanOrEqual(0);
      expect(b.level).toBeLessThanOrEqual(100);
    }
  });

  it('decays faster in quiet places (double roof)', () => {
    const quiet = step(60, { t: 0, hr: 88, rmssd: 52, noiseDb: 40, place: 'quiet_room', context: [] }, DEFAULT_PROFILE, DEFAULT_WEIGHTS);
    const loud = step(60, { t: 0, hr: 88, rmssd: 52, noiseDb: 65, place: 'street', context: [] }, DEFAULT_PROFILE, DEFAULT_WEIGHTS);
    expect(quiet.level).toBeLessThan(loud.level);
  });

  it('warns in the mall 15–30 minutes before projected overload', () => {
    const w = warningCrossings(series, DEFAULT_PROFILE, DEFAULT_WEIGHTS);
    expect(w).toHaveLength(1);
    expect(series[w[0]].sample.place).toBe('mall');
    const m = minutesToOverload(series, w[0], DEFAULT_PROFILE, DEFAULT_WEIGHTS);
    expect(m).not.toBeNull();
    expect(m!).toBeGreaterThanOrEqual(15);
    expect(m!).toBeLessThanOrEqual(30);
    expect(fmtTime(series[w[0]].t) >= '15:20').toBe(true);
  });

  it('explains the warning with noise and pulse among the top 3', () => {
    const w = warningCrossings(series, DEFAULT_PROFILE, DEFAULT_WEIGHTS)[0];
    const top = explain(series, w).slice(0, 3).map((e) => e.factor);
    expect(top).toContain('noise');
    expect(top).toContain('hr');
    const shares = explain(series, w).reduce((a, e) => a + e.share, 0);
    expect(shares).toBeCloseTo(1, 5);
  });
});

describe('personal model', () => {
  it('raises noise sensitivity for a noise-triggered history', () => {
    const { episodes } = seedHistory(new Date('2026-11-29T12:00:00Z'));
    const res = retrain(DEFAULT_WEIGHTS, positivesFrom(episodes), negativeWindows(series, DEFAULT_PROFILE));
    expect(res.weights.noise).toBeGreaterThan(1);
    for (const v of Object.values(res.weights)) {
      expect(v).toBeGreaterThanOrEqual(0.5);
      expect(v).toBeLessThanOrEqual(2);
    }
  });
});

describe('heart-rate parsing', () => {
  it('reads 8-bit bpm with RR intervals', () => {
    const buf = new DataView(new Uint8Array([0x10, 72, 0x00, 0x04, 0x10, 0x04]).buffer);
    const r = parseHeartRate(buf);
    expect(r.bpm).toBe(72);
    expect(r.rr).toHaveLength(2);
    expect(rmssd([800, 820, 790, 810])).toBeGreaterThan(0);
  });
});

describe('sensory budget', () => {
  it('a pause lowers the peak of a mall trip', () => {
    const f = forecastTrip('mall', 'weekend', 'afternoon', 90, 20, DEFAULT_PROFILE, DEFAULT_WEIGHTS);
    expect(f.peak).toBeGreaterThan(60);
    expect(f.peakWithPause!).toBeLessThan(f.peak);
  });
});
