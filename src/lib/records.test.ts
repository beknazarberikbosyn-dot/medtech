import { describe, expect, it } from 'vitest';
import { demoSpace, emptySpace, exportData, migrateV1, profileToday, prune } from './persist';
import { buildReport } from './report';
import type { Episode, WarningRecord } from './types';
import { validate } from './validate';
import { isSealed, makeKey, open, seal } from './vault';

const now = new Date('2026-11-29T12:00:00Z');
const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
const ep = (id: string, min: number, extra: Partial<Episode> = {}): Episode => ({ id, start: ago(min), durationMin: 10, triggers: [], helped: [], warned: false, ...extra });
const wr = (id: string, min: number, extra: Partial<WarningRecord> = {}): WarningRecord => ({ id, at: ago(min), level: 72, ...extra });

describe('report', () => {
  it('counts each boundary once, including now', () => {
    const data = buildReport([ep('a', 30*1440), ep('b', 7*1440), ep('c', 0)], [], 'real', now);
    expect(data.prevCount).toBe(0);
    expect(data.episodes).toHaveLength(3);
    expect(data.weeks.reduce((n, w) => n + w.n, 0)).toBe(3);
  });
  const warnings = [
    wr('followed', 1000),
    wr('quiet', 2000, { acted: true, useful: true }),
    wr('false', 3000, { falseAlarm: true }),
    wr('fresh', 20),
  ];
  const r = buildReport([ep('e', 970)], warnings, 'real', now);
  it('counts facts separately and never calls them prevented', () => {
    expect(r).toMatchObject({ warnings: 4, noEpisodeAfter: 1, acted: 1, useful: 1, falseAlarms: 1, origin: 'real' });
    expect(JSON.stringify(r)).not.toMatch(/prevent/i);
  });
});

describe('validation metrics', () => {
  it('uses real records only', () => {
    const v = validate([ep('s', 100, { synthetic: true })], [wr('s', 130, { synthetic: true })], {}, now.getTime());
    expect(v).toMatchObject({ episodes: 0, recall: null, precision: null, enough: false });
  });
  it('recall, precision, false alarms, lead time, coverage', () => {
    const v = validate(
      [ep('a', 1000), ep('b', 5000)],
      [wr('w1', 1020), wr('w2', 9000, { falseAlarm: true })],
      { '2026-11-28': 420, '2026-11-29': 420 },
      now.getTime(),
    );
    expect(v).toMatchObject({ recall: 0.5, precision: 0.5, falsePerDay: 0.5, leadTime: 20, coverage: 0.5, days: 2, enough: false });
  });
});

describe('the demo child and the real one are separate', () => {
  it('a new real space has no name, no journal and no synthetic records', () => {
    const s = emptySpace();
    expect(s.profile.name).toBe('');
    expect(s.episodes.length + s.warnings.length + s.calm.length).toBe(0);
    expect(demoSpace().episodes.every((e) => e.synthetic)).toBe(true);
    expect(demoSpace().warnings.every((w) => w.synthetic)).toBe(true);
  });
  it('version 1: own records move to the real child, synthetic ones do not', () => {
    const { settings, real } = migrateV1({
      lang: 'ru',
      profile: { name: 'Test', hrNorm: 95, sleepLastNight: 5, parentPhone: '+7 000' },
      weights: { noise: 2 },
      episodes: [ep('own', 50, { features: { hr: 1, hrv: 1, noise: 1, context: 1, sleep: 1, schedule: 1 } }), ep('seed', 90, { synthetic: true })],
      warnings: [wr('own', 60), wr('seed', 70, { synthetic: true })],
    });
    expect(settings).toMatchObject({ lang: 'ru', space: 'real', sos: { name: 'Test', parentPhone: '+7 000' } });
    expect(real.episodes.map((e) => e.id)).toEqual(['own']);
    expect(real.episodes[0].features).toBeUndefined();
    expect(real.warnings.map((w) => w.id)).toEqual(['own']);
    expect(real.weights.noise).toBe(1);
    expect(real.profile).toMatchObject({ name: 'Test', hrNorm: 95, sleepLastNight: 0 });
  });
});

describe('privacy', () => {
  it('sleep entered yesterday is unknown today', () => {
    const s = { ...emptySpace(), dayFactsAt: ago(3 * 24 * 60) };
    s.profile = { ...s.profile, sleepLastNight: 5, unusualSchedule: true };
    expect(profileToday(s, 'real', now.getTime())).toMatchObject({ sleepLastNight: 0, unusualSchedule: false });
    expect(profileToday({ ...s, dayFactsAt: ago(0) }, 'real', now.getTime()).sleepLastNight).toBe(5);
  });
  it('old records are deleted when a term is set', () => {
    const s = { ...emptySpace(), episodes: [ep('old', 100 * 24 * 60), ep('new', 60)] };
    expect(prune(s, 0, now.getTime()).episodes).toHaveLength(2);
    expect(prune(s, 90, now.getTime()).episodes.map((e) => e.id)).toEqual(['new']);
  });
  it('the export has no name, phone or notes unless asked', () => {
    const s = { ...emptySpace(), episodes: [ep('e', 60, { note: 'school 5' })] };
    s.profile = { ...s.profile, name: 'Secret', parentPhone: '777' };
    const pick = { episodes: true, warnings: true, norms: true, personal: false };
    const text = JSON.stringify(exportData(s, 'real', pick));
    expect(text).not.toMatch(/Secret|777|school 5/);
    expect(JSON.stringify(exportData(s, 'real', { ...pick, personal: true }))).toMatch(/Secret/);
    expect(JSON.stringify(exportData(demoSpace(), 'demo', pick))).toMatch(/SYNTHETIC/);
  });
  it('the PIN box opens only with the right PIN', async () => {
    const k = await makeKey('123456');
    const box = await seal({ name: 'Secret' }, k);
    expect(isSealed(box)).toBe(true);
    expect(JSON.stringify(box)).not.toMatch(/Secret/);
    expect(await open(box, await makeKey('123456', box.salt))).toEqual({ name: 'Secret' });
    await expect(open(box, await makeKey('654321', box.salt))).rejects.toThrow();
  });
});

it('counts each real episode once by its earliest warning within an hour', () => {
  const v = validate(
    [ep('a', 100), ep('b', 200), ep('c', 300), ep('d', 400), ep('e', 500), ep('demo', 600, { synthetic: true })],
    [wr('a', 115), wr('b', 230), wr('c', 301), wr('d', 460), wr('duplicate', 420), wr('e', 561), wr('demo', 515, { synthetic: true })],
    {}, now.getTime(),
  );
  expect(v.timing).toEqual({ early: 1, target: 2, late: 1, absent: 1 });
  expect(v.leadTime).toBe(22.5);
  expect(v.enough).toBe(false);
});

import { outcomes } from './report';
it('counts explicit outcomes only', () => {
  expect(outcomes([{helped:['quiet']},{helped:[]},{helped:[],ineffective:['quiet']}]))
    .toEqual([{id:'quiet',helpful:1,tried:2}]);
});
