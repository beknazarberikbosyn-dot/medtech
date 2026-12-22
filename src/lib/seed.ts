/**
 * SYNTHETIC history for the demo: 60 days of episodes and warnings for a
 * fictional child. Labelled `synthetic: true` everywhere it is shown.
 * It only fills the demo journal: it proves nothing about the effect of
 * warnings, and it never trains the weights of a real child.
 */
import type { Episode, HelpId, TriggerId, WarningRecord } from './types';

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Spec {
  daysAgo: number;
  hour: number;
  dur: number;
  triggers: TriggerId[];
  helped: HelpId[];
  warned: boolean;
}

const BEFORE: Spec[] = [
  { daysAgo: 58, hour: 16.2, dur: 34, triggers: ['noise', 'crowd'], helped: ['leave'], warned: false },
  { daysAgo: 56, hour: 8.1, dur: 18, triggers: ['transition', 'sleep'], helped: ['pressure'], warned: false },
  { daysAgo: 54, hour: 17.5, dur: 41, triggers: ['noise', 'light', 'crowd'], helped: ['leave', 'headphones'], warned: false },
  { daysAgo: 51, hour: 10.3, dur: 22, triggers: ['noise'], helped: ['quiet'], warned: false },
  { daysAgo: 49, hour: 18.6, dur: 27, triggers: ['sleep', 'hunger'], helped: ['water', 'favorite'], warned: false },
  { daysAgo: 47, hour: 15.8, dur: 38, triggers: ['crowd', 'light'], helped: ['leave'], warned: false },
  { daysAgo: 45, hour: 12.9, dur: 15, triggers: ['transition'], helped: ['breathing'], warned: false },
  { daysAgo: 43, hour: 16.4, dur: 45, triggers: ['noise', 'crowd', 'sleep'], helped: ['leave', 'pressure'], warned: false },
  { daysAgo: 40, hour: 9.2, dur: 20, triggers: ['touch'], helped: ['quiet'], warned: false },
  { daysAgo: 38, hour: 17.1, dur: 31, triggers: ['noise', 'schedule'], helped: ['headphones'], warned: false },
  { daysAgo: 36, hour: 14.4, dur: 26, triggers: ['light', 'crowd'], helped: ['quiet'], warned: false },
  { daysAgo: 34, hour: 19.0, dur: 19, triggers: ['sleep'], helped: ['favorite'], warned: false },
  { daysAgo: 32, hour: 16.0, dur: 36, triggers: ['noise', 'crowd'], helped: ['leave'], warned: false },
];

const AFTER: Spec[] = [
  { daysAgo: 29, hour: 16.3, dur: 24, triggers: ['noise', 'crowd'], helped: ['quiet', 'headphones'], warned: true },
  { daysAgo: 26, hour: 8.0, dur: 14, triggers: ['transition', 'sleep'], helped: ['pressure'], warned: false },
  { daysAgo: 22, hour: 17.4, dur: 21, triggers: ['noise', 'light'], helped: ['quiet'], warned: true },
  { daysAgo: 18, hour: 10.2, dur: 12, triggers: ['noise'], helped: ['headphones'], warned: true },
  { daysAgo: 15, hour: 18.8, dur: 17, triggers: ['sleep', 'hunger'], helped: ['water'], warned: false },
  { daysAgo: 11, hour: 15.6, dur: 19, triggers: ['crowd', 'light'], helped: ['quiet'], warned: true },
  { daysAgo: 7, hour: 12.8, dur: 11, triggers: ['schedule'], helped: ['breathing'], warned: false },
  { daysAgo: 3, hour: 16.1, dur: 16, triggers: ['noise', 'crowd'], helped: ['quiet', 'headphones'], warned: true },
];

function dateAt(now: Date, daysAgo: number, hour: number): Date {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0);
  return d;
}

function featuresFor(triggers: TriggerId[], rnd: () => number) {
  const has = (t: TriggerId) => triggers.includes(t);
  const j = () => 0.85 + rnd() * 0.3;
  return {
    hr: 0.18 * j(),
    hrv: 0.32 * j(),
    noise: (has('noise') ? 1.1 : 0.2) * j(),
    context: (has('crowd') || has('light') ? 0.8 : 0.1) * j(),
    sleep: (has('sleep') ? 0.28 : 0.08) * j(),
    schedule: has('schedule') || has('transition') ? 1 : 0,
  };
}

export function seedHistory(now = new Date()): { episodes: Episode[]; warnings: WarningRecord[] } {
  const rnd = mulberry32(906);
  const episodes: Episode[] = [...BEFORE, ...AFTER].map((s, i) => ({
    id: `seed-ep-${i}`,
    start: dateAt(now, s.daysAgo, s.hour).toISOString(),
    durationMin: s.dur,
    triggers: s.triggers,
    helped: s.helped,
    bucketAtStart: Math.round(84 + rnd() * 12),
    warned: s.warned,
    features: featuresFor(s.triggers, rnd),
    synthetic: true,
  }));

  const warnings: WarningRecord[] = [];
  // warnings that preceded an episode
  AFTER.filter((s) => s.warned).forEach((s, i) => {
    warnings.push({
      id: `seed-w-ep-${i}`,
      at: dateAt(now, s.daysAgo, s.hour - 0.4).toISOString(),
      level: 72 + Math.round(rnd() * 8),
      acted: i % 2 === 0,
      synthetic: true,
    });
  });
  // warnings with no recorded episode within an hour
  [28, 27, 24, 21, 19, 16, 13, 12, 9, 6, 4, 2].forEach((d, i) => {
    warnings.push({
      id: `seed-w-ok-${i}`,
      at: dateAt(now, d, 15 + rnd() * 3).toISOString(),
      level: 70 + Math.round(rnd() * 9),
      acted: i % 3 !== 2,
      useful: i % 2 === 0,
      synthetic: true,
    });
  });
  // one false alarm
  warnings.push({
    id: 'seed-w-false',
    at: dateAt(now, 8, 11.2).toISOString(),
    level: 71,
    falseAlarm: true,
    synthetic: true,
  });
  warnings.sort((a, b) => a.at.localeCompare(b.at));
  return { episodes, warnings };
}
