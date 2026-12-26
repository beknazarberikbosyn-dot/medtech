import { describe, expect, it } from 'vitest';
import { DEFAULT_WEIGHTS as W, explain, facts, forecast, signals, stateOf } from './bucket';
import { DEFAULT_PROFILE as P, EMPTY_PROFILE } from './data';
import { advance, EMPTY_LIVE, quality, sampleAt, type LiveState, type Sensors } from './live';

const T0 = new Date(2026, 10, 2, 15, 0, 0).getTime();
const EMPTY: Sensors = { hr: null, hrv: null, noise: null, manualHr: null, context: null };

interface Rates {
  /** seconds between pulse readings */
  hr: number;
  /** seconds between microphone readings */
  noise: number;
  /** seconds between model steps */
  tick: number;
}

/** The same loud half hour, reported by sensors at different rates. */
function run({ hr, noise, tick }: Rates, minutes = 30): LiveState {
  const s: Sensors = { ...EMPTY, context: { tags: ['crowd'], at: T0 } };
  let state = EMPTY_LIVE;
  for (let ms = 0; ms <= minutes * 60_000; ms += 250) {
    const now = T0 + ms;
    if (ms % (hr * 1000) === 0) s.hr = { value: 110, at: now };
    if (ms % 30_000 === 0) s.hrv = { value: 36, at: now };
    if (ms % (noise * 1000) === 0) s.noise = { value: 80, at: now };
    if (ms % 600_000 === 0) s.context = { tags: ['crowd'], at: now };
    if (ms % (tick * 1000) === 0) state = advance(state, s, now, P, W);
  }
  return state;
}
const last = (s: LiveState) => s.series[s.series.length - 1];

describe('sensor frequency does not change the load', () => {
  const slow = run({ hr: 10, noise: 5, tick: 5 });
  it('the same period with 20 times more readings gives the same level', () => {
    const fast = run({ hr: 0.5, noise: 0.25, tick: 5 });
    expect(last(slow).level).toBeGreaterThan(20);
    expect(last(fast).level).toBeCloseTo(last(slow).level, 6);
    expect(fast.series.length).toBe(slow.series.length);
  });
  it('extra, slower or uneven model steps hardly change it', () => {
    for (const tick of [1, 15, 60]) {
      expect(Math.abs(last(run({ hr: 1, noise: 1, tick })).level - last(slow).level)).toBeLessThan(1.5);
    }
  });
  it('calling the step again at the same moment adds nothing', () => {
    const s: Sensors = { ...EMPTY, noise: { value: 90, at: T0 } };
    let state = advance(EMPTY_LIVE, s, T0, P, W);
    for (let i = 0; i < 50; i++) state = advance(state, s, T0, P, W);
    expect(state.series).toHaveLength(1);
    expect(last(state).level).toBe(10);
  });
  it('forecast and explanation windows are the same length in minutes', () => {
    const dense = run({ hr: 1, noise: 1, tick: 1 });
    const a = forecast(slow.series, slow.series.length - 1, P, W);
    const b = forecast(dense.series, dense.series.length - 1, P, W);
    expect(a.kind).toBe('minutes');
    expect(b.kind).toBe('minutes');
    if (a.kind === 'minutes' && b.kind === 'minutes') expect(Math.abs(a.m - b.m)).toBeLessThanOrEqual(1);
    const fa = facts(slow.series, slow.series.length - 1, P);
    const fb = facts(dense.series, dense.series.length - 1, P);
    expect(Math.abs(fa.loudMinutes - fb.loudMinutes)).toBeLessThanOrEqual(1);
    expect(fa.loudMinutes).toBeGreaterThanOrEqual(29);
    const share = (s: LiveState) => explain(s.series, s.series.length - 1).find((e) => e.factor === 'noise')!.share;
    expect(share(dense)).toBeCloseTo(share(slow), 1);
  });
});

describe('missing data', () => {
  it('no sensors: no level at all', () => {
    expect(advance(EMPTY_LIVE, EMPTY, T0, P, W).series).toHaveLength(0);
    expect(quality(EMPTY, T0, P).level).toBe('none');
  });
  it('missing values stay empty and are named', () => {
    const s: Sensors = { ...EMPTY, noise: { value: 80, at: T0 } };
    expect(sampleAt(s, T0, 0)).toMatchObject({ hr: null, rmssd: null, noiseDb: 80 });
    const q = quality(s, T0, P);
    expect(q).toMatchObject({ hr: 'missing', hrv: 'missing', noise: 'ok', context: 'missing', level: 'limited' });
    expect(signals(sampleAt(s, T0, 0), P)).toMatchObject({ hr: 0, hrv: 0 });
  });
  it('old readings become stale and are not used', () => {
    const s: Sensors = { ...EMPTY, hr: { value: 130, at: T0 }, noise: { value: 80, at: T0 } };
    const later = T0 + 5 * 60_000;
    expect(sampleAt(s, later, 0)).toMatchObject({ hr: null, noiseDb: null });
    expect(quality(s, later, P)).toMatchObject({ hr: 'stale', noise: 'stale', level: 'none' });
  });
  it('without the norm a pulse is not counted and the reason is given', () => {
    const s: Sensors = { ...EMPTY, hr: { value: 130, at: T0 } };
    expect(quality(s, T0, EMPTY_PROFILE).hr).toBe('no_norm');
    expect(quality(s, T0, EMPTY_PROFILE).level).toBe('none');
    expect(signals(sampleAt(s, T0, 0), EMPTY_PROFILE).hr).toBe(0);
  });
  it('a manual pulse is marked and expires', () => {
    const s: Sensors = { ...EMPTY, manualHr: { value: 120, at: T0 } };
    expect(sampleAt(s, T0, 0)).toMatchObject({ hr: 120, manualHr: true });
    expect(sampleAt(s, T0 + 11 * 60_000, 0).hr).toBeNull();
  });
  it('a hidden tab is a gap: hold last estimate, nothing is invented', () => {
    const before = run({ hr: 1, noise: 1, tick: 5 }, 20);
    const now = T0 + 50 * 60_000;
    const s: Sensors = { ...EMPTY, noise: { value: 95, at: now }, hr: { value: 140, at: now } };
    const after = advance(before, s, now, P, W);
    expect(last(after).gap).toBe(true);
    expect(last(after).level).toBe(last(before).level);
    const resumed = advance(after, s, now + 5000, P, W);
    expect(forecast(resumed.series, resumed.series.length - 1, P, W).kind).toBe('nodata');
    expect(last(after).contributions.noise).toBe(0);
    expect(forecast(after.series, after.series.length - 1, P, W).kind).toBe('nodata');
  });
  it('the forecast needs at least three measured minutes', () => {
    expect(forecast(run({ hr: 1, noise: 1, tick: 5 }, 2).series, 24, P, W).kind).toBe('nodata');
    const three = run({ hr: 1, noise: 1, tick: 5 }, 4);
    expect(forecast(three.series, three.series.length - 1, P, W).kind).not.toBe('nodata');
  });
  it('time keeps growing past midnight', () => {
    const night = new Date(2026, 10, 2, 23, 59, 30).getTime();
    let st = advance(EMPTY_LIVE, { ...EMPTY, noise: { value: 50, at: night } }, night, P, W);
    st = advance(st, { ...EMPTY, noise: { value: 50, at: night + 60_000 } }, night + 60_000, P, W);
    expect(last(st).t).toBeGreaterThan(24 * 60);
    expect(stateOf(last(st).level)).toBe('calm');
  });
});

it('excludes invalid and future readings from both display and model', () => {
  const s = { ...EMPTY, hr: { value: NaN, at: T0 }, noise: { value: 70, at: T0+1000 }, hrv: { value: -2, at: T0 } };
  expect(quality(s,T0,P).level).toBe('none');
  expect(sampleAt(s,T0,1)).toMatchObject({hr:null,noiseDb:null,rmssd:null});
});
