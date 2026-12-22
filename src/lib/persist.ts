/**
 * What is stored on the device, and in which box.
 *   tynysh:v2    settings, the demo child, map points, the SOS contact (readable without a PIN)
 *   tynysh:real  the real child; encrypted when a PIN is set
 * Raw sensor series and sound are never stored: only episodes, warnings and
 * averaged half-hour features.
 */
import { DEFAULT_WEIGHTS } from './bucket';
import { DEFAULT_PROFILE, EMPTY_PROFILE } from './data';
import { seedHistory } from './seed';
import type { ChildProfile, Episode, Lang, QuietPlace, Space, SpaceId, WarningRecord } from './types';

export const KEY = 'tynysh:v2';
export const KEY_REAL = 'tynysh:real';
export const KEY_V1 = 'tynysh:v1';

/** The SOS card must open without a PIN, so its three fields are kept apart. */
export type SosInfo = Pick<ChildProfile, 'name' | 'parentName' | 'parentPhone' | 'parentRole'>;

export interface Settings {
  lang: Lang;
  space: SpaceId;
  demo: Space;
  userPlaces: QuietPlace[];
  sos: SosInfo;
  /** delete real records older than this many days; 0 = keep until deleted by hand */
  keepDays: number;
}

export function emptySpace(): Space {
  return { profile: { ...EMPTY_PROFILE }, weights: { ...DEFAULT_WEIGHTS }, versions: [], episodes: [], warnings: [], calm: [], measured: {} };
}

/** The demo child: synthetic profile, journal and weights. */
export function demoSpace(): Space {
  return { ...emptySpace(), profile: { ...DEFAULT_PROFILE }, ...seedHistory() };
}

export const sosOf = (p: ChildProfile): SosInfo => ({ name: p.name, parentName: p.parentName, parentPhone: p.parentPhone, parentRole: p.parentRole });

export function defaults(lang: Lang = 'kk'): Settings {
  return { lang, space: 'demo', demo: demoSpace(), userPlaces: [], sos: sosOf(EMPTY_PROFILE), keepDays: 0 };
}

/** Fills missing fields of a stored space. */
export function fixSpace(s: Partial<Space> | null | undefined): Space {
  const base = emptySpace();
  return { ...base, ...s, profile: { ...base.profile, ...s?.profile }, weights: { ...base.weights, ...s?.weights } };
}

/**
 * Version 1 mixed the demo child with the parent's own records. The parent's
 * records go to the real space, synthetic ones are dropped (the demo has its
 * own). Old features and weights are dropped too: they came from the synthetic day.
 */
export function migrateV1(old: Record<string, unknown>): { settings: Settings; real: Space } {
  const settings = defaults((old.lang as Lang) ?? 'kk');
  const real = emptySpace();
  settings.userPlaces = (old.userPlaces as QuietPlace[]) ?? [];
  const own = <T extends { synthetic?: boolean }>(x: unknown) => ((x as T[]) ?? []).filter((e) => !e.synthetic);
  real.episodes = own<Episode>(old.episodes).map(({ features: _f, bucketAtStart: _b, ...e }) => e);
  real.warnings = own<WarningRecord>(old.warnings).map(({ id, at, level, falseAlarm }) => ({ id, at, level, ...(falseAlarm ? { falseAlarm } : {}) }));
  const p = (old.profile ?? {}) as Partial<ChildProfile>;
  for (const k of Object.keys(EMPTY_PROFILE) as (keyof ChildProfile)[]) {
    // a value equal to the demo child's was never entered by the parent
    if (p[k] !== undefined && p[k] !== DEFAULT_PROFILE[k]) (real.profile as unknown as Record<string, unknown>)[k] = p[k];
  }
  real.profile.sleepLastNight = 0;
  real.profile.unusualSchedule = false;
  if (real.episodes.length || real.profile.name) settings.space = 'real';
  settings.sos = sosOf(real.profile);
  return { settings, real };
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = (now = Date.now()) => dayKey(new Date(now));

/** Deletes records older than `days` (0 = keep all). */
export function prune(s: Space, days: number, now = Date.now()): Space {
  if (!days) return s;
  const edge = now - days * 86_400_000;
  const young = (iso: string) => new Date(iso).getTime() >= edge;
  const next = {
    ...s,
    episodes: s.episodes.filter((e) => young(e.start)),
    warnings: s.warnings.filter((w) => young(w.at)),
    calm: s.calm.filter((c) => young(c.at)),
    measured: Object.fromEntries(Object.entries(s.measured).filter(([d]) => young(`${d}T23:59:59`))),
  };
  return next.episodes.length + next.warnings.length + next.calm.length === s.episodes.length + s.warnings.length + s.calm.length ? s : next;
}

/** Sleep and routine describe one day. Tomorrow they are unknown again. */
export function profileToday(s: Space, id: SpaceId, now = Date.now()): ChildProfile {
  if (id === 'demo' || (s.dayFactsAt && dayKey(new Date(s.dayFactsAt)) === today(now))) return s.profile;
  return { ...s.profile, sleepLastNight: 0, unusualSchedule: false };
}

export interface ExportChoice {
  episodes: boolean;
  warnings: boolean;
  norms: boolean;
  /** name, parent, phone, free-text notes: off unless the parent asks for them */
  personal: boolean;
}

/** Only what the parent ticked. Every file says where its data came from. */
export function exportData(s: Space, id: SpaceId, pick: ExportChoice, now = new Date()) {
  const { hrNorm, rmssdNorm, sleepNorm, age } = s.profile;
  return {
    origin: id === 'demo' ? 'SYNTHETIC demo data, not a real child' : 'entered by a parent and measured by household devices',
    exportedAt: now.toISOString(),
    ...(pick.norms ? { norms: { age, hrNorm, rmssdNorm, sleepNorm }, weights: s.weights } : {}),
    ...(pick.personal ? { person: sosOf(s.profile) } : {}),
    ...(pick.episodes ? { episodes: s.episodes.map(({ note, ...e }) => (pick.personal && note ? { ...e, note } : e)) } : {}),
    ...(pick.warnings ? { warnings: s.warnings } : {}),
  };
}
