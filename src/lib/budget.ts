/**
 * Sensory budget: forecasts the bucket through a planned outing with the same
 * step() as the live index, using a SYNTHETIC profile of the place and a crowd
 * factor for the day and time. The same idea as a cash-gap forecast, with the
 * nervous system's capacity instead of money.
 */
import { step } from './bucket';
import type { ChildProfile, ContextTag, Sample, Weights } from './types';

export type TripPlace = 'clinic' | 'mall' | 'school_event' | 'grocery' | 'transport' | 'park';
export type DayKind = 'weekday' | 'weekend';
export type TimeKind = 'morning' | 'afternoon' | 'evening';

interface Profile {
  db: number;
  hr: number;
  rmssd: number;
  ctx: ContextTag[];
}

const PLACES: Record<TripPlace, Profile> = {
  clinic: { db: 67, hr: 0.16, rmssd: 0.3, ctx: ['crowd', 'bright'] },
  mall: { db: 80, hr: 0.22, rmssd: 0.38, ctx: ['crowd', 'bright'] },
  school_event: { db: 84, hr: 0.2, rmssd: 0.34, ctx: ['crowd'] },
  grocery: { db: 72, hr: 0.12, rmssd: 0.24, ctx: ['crowd', 'bright'] },
  transport: { db: 74, hr: 0.12, rmssd: 0.22, ctx: ['crowd'] },
  park: { db: 50, hr: 0.03, rmssd: 0.05, ctx: [] },
};

const CROWD: Record<DayKind, Record<TimeKind, number>> = {
  weekday: { morning: 0.55, afternoon: 0.85, evening: 1 },
  weekend: { morning: 0.8, afternoon: 1.15, evening: 1.05 },
};

export interface Forecast {
  curve: number[];
  peak: number;
  /** minutes (from the start) when a 10-minute quiet pause begins */
  pauses: number[];
  curveWithPause: number[] | null;
  peakWithPause: number | null;
}

function simulate(
  place: TripPlace,
  crowd: number,
  minutes: number,
  start: number,
  p: ChildProfile,
  w: Weights,
  withPauses: boolean,
): { curve: number[]; pauses: number[] } {
  const pr = PLACES[place];
  // Only deviations from the norm matter here, so an unset norm may be any number.
  p = { ...p, hrNorm: p.hrNorm || 90, rmssdNorm: p.rmssdNorm || 50 };
  const curve: number[] = [];
  const pauses: number[] = [];
  let level = start;
  let inPlace = 0;
  let pauseLeft = 0;
  let sinceLast = Infinity;
  // a pause adds 10 quiet minutes to the outing; the time in the place stays `minutes`
  while (inPlace < minutes) {
    if (withPauses && pauseLeft === 0 && level >= 55 && sinceLast >= 15 && inPlace < minutes - 5) {
      pauses.push(curve.length);
      pauseLeft = 10;
    }
    let s: Sample;
    if (pauseLeft > 0) {
      s = { t: curve.length, hr: p.hrNorm * 1.03, rmssd: p.rmssdNorm * 0.9, noiseDb: 45, place: 'quiet_room', context: [] };
      pauseLeft--;
      if (pauseLeft === 0) sinceLast = 0;
    } else {
      const ramp = Math.min(1, (Math.min(inPlace, sinceLast) + 1) / 20);
      s = {
        t: curve.length,
        hr: p.hrNorm * (1 + pr.hr * crowd * ramp),
        rmssd: p.rmssdNorm * (1 - pr.rmssd * crowd * ramp),
        noiseDb: pr.db + (crowd - 1) * 8,
        place: 'live',
        context: crowd >= 0.75 ? pr.ctx : pr.ctx.filter((c) => c !== 'crowd'),
      };
      inPlace++;
      sinceLast++;
    }
    level = step(level, s, p, w, 1).level;
    curve.push(level);
  }
  return { curve, pauses };
}

export function forecastTrip(
  place: TripPlace,
  day: DayKind,
  time: TimeKind,
  minutes: number,
  start: number,
  p: ChildProfile,
  w: Weights,
): Forecast {
  const crowd = CROWD[day][time];
  const { curve } = simulate(place, crowd, minutes, start, p, w, false);
  const peak = Math.max(...curve);
  const withP = peak >= 60 ? simulate(place, crowd, minutes, start, p, w, true) : null;
  return {
    curve,
    peak,
    pauses: withP?.pauses ?? [],
    curveWithPause: withP && withP.pauses.length ? withP.curve : null,
    peakWithPause: withP && withP.pauses.length ? Math.max(...withP.curve) : null,
  };
}

export function bestSlot(place: TripPlace, minutes: number, start: number, p: ChildProfile, w: Weights) {
  let best: { day: DayKind; time: TimeKind; peak: number } | null = null;
  for (const day of ['weekday', 'weekend'] as DayKind[]) {
    for (const time of ['morning', 'afternoon', 'evening'] as TimeKind[]) {
      const peak = Math.max(...simulate(place, CROWD[day][time], minutes, start, p, w, false).curve);
      if (!best || peak < best.peak) best = { day, time, peak };
    }
  }
  return best!;
}
