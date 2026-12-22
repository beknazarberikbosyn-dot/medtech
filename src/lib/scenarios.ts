/**
 * Three short demo scenarios. All numbers are SYNTHETIC.
 *  calm   — an ordinary low-load afternoon;
 *  noisy  — load builds up in a loud mall (part of the synthetic day);
 *  change — the same start, then the family leaves: the forecast changes with the conditions.
 */
import { computeSeries, DEFAULT_WEIGHTS } from './bucket';
import { DEFAULT_PROFILE } from './data';
import { calmWindows, type Features } from './model';
import type { ChildProfile, ContextTag, PlaceKind, Sample } from './types';

export type ScenarioId = 'day' | 'calm' | 'noisy' | 'change';

/** Small repeatable wobble instead of randomness. */
const wave = (i: number, k: number) => Math.sin(i * 0.9 + k) * 0.6 + Math.sin(i * 0.37 + k * 2) * 0.4;

function stretch(from: number, minutes: number, place: PlaceKind, hr: number, hrv: number, db: number, context: ContextTag[], ramp = 1): Sample[] {
  return Array.from({ length: minutes }, (_, i) => {
    const k = Math.min(1, (i + 1) / ramp);
    return {
      t: from + i,
      hr: Math.round(DEFAULT_PROFILE.hrNorm * (1 + hr * k) + wave(i, 1) * 2),
      rmssd: Math.round(DEFAULT_PROFILE.rmssdNorm * (1 - hrv * k) + wave(i, 2) * 2),
      noiseDb: Math.round(db + wave(i, 3) * 3),
      place,
      context,
    };
  });
}

export function scenarioSamples(id: ScenarioId, day: Sample[]): { samples: Sample[]; start: number } {
  const at = (t: number, list: Sample[]) => Math.max(0, list.findIndex((s) => s.t >= t));
  if (id === 'calm') {
    const s = [
      ...stretch(13 * 60, 50, 'home', 0.02, 0.05, 46, []),
      ...stretch(13 * 60 + 50, 25, 'street', 0.05, 0.08, 58, []),
      ...stretch(14 * 60 + 15, 75, 'home', 0.01, 0.04, 44, []),
    ];
    return { samples: s, start: 20 };
  }
  if (id === 'noisy') {
    const s = day.filter((x) => x.t >= 14 * 60 + 20 && x.t < 15 * 60 + 50);
    return { samples: s, start: at(15 * 60 + 5, s) };
  }
  if (id === 'change') {
    const s = [
      ...stretch(14 * 60 + 40, 25, 'street', 0.03, 0.06, 56, []),
      ...stretch(15 * 60 + 5, 32, 'mall', 0.24, 0.36, 81, ['crowd', 'bright'], 18),
      ...stretch(15 * 60 + 37, 8, 'street', 0.1, 0.2, 60, []),
      ...stretch(15 * 60 + 45, 45, 'quiet_room', 0.03, 0.08, 42, []),
    ];
    return { samples: s, start: at(15 * 60 + 28, s) };
  }
  return { samples: day, start: at(15 * 60 + 38, day) };
}

/** Calm half hours of the synthetic child: the synthetic day plus the calm scenario. Demo training only. */
export function demoCalm(day: Sample[], p: ChildProfile): Features[] {
  const calm = scenarioSamples('calm', day).samples;
  const evening = calm.map((x) => ({ ...x, t: x.t + 24 * 60 }));
  return [day, calm, evening].flatMap((s) => calmWindows(computeSeries(s, p, DEFAULT_WEIGHTS), p));
}
