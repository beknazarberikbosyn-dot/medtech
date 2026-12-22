import type { ChildProfile, ContextTag, PlaceKind, Sample } from './types';

/** Synthetic demo child. Not a real person. */
export const DEFAULT_PROFILE: ChildProfile = {
  name: 'Дамир',
  age: 9,
  hrNorm: 88,
  rmssdNorm: 52,
  sleepNorm: 9.5,
  sleepLastNight: 7.1,
  unusualSchedule: false,
  parentName: 'Айгерім',
  parentPhone: '+7 701 000 00 00',
  parentRole: 'mom',
};

/** The real profile starts empty: no demo name, no demo norms. */
export const EMPTY_PROFILE: ChildProfile = {
  name: '',
  age: 0,
  hrNorm: 0,
  rmssdNorm: 0,
  sleepNorm: 0,
  sleepLastNight: 0,
  unusualSchedule: false,
  parentName: '',
  parentPhone: '',
  parentRole: 'parent',
};

export function parseDayCsv(text: string): Sample[] {
  const lines = text.trim().split(/\r?\n/);
  const out: Sample[] = [];
  for (const line of lines.slice(1)) {
    const [time, hr, rmssd, db, place, ctx] = line.split(',');
    if (!time) continue;
    const [h, m] = time.split(':').map(Number);
    out.push({
      t: h * 60 + m,
      hr: Number(hr),
      rmssd: Number(rmssd),
      noiseDb: Number(db),
      place: place as PlaceKind,
      context: (ctx ? ctx.split(';') : []) as ContextTag[],
    });
  }
  return out;
}

let cache: Promise<Sample[]> | null = null;
export function loadSyntheticDay(): Promise<Sample[]> {
  if (!cache) {
    cache = fetch(import.meta.env.BASE_URL + 'data/synthetic-day.csv')
      .then((r) => {
        if (!r.ok) throw new Error(`synthetic-day.csv: HTTP ${r.status}`);
        return r.text();
      })
      .then(parseDayCsv)
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}
