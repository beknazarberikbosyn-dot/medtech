export type Lang = 'kk' | 'ru' | 'en';

/** One minute (or one live tick) of input signals. */
export interface Sample {
  /** minutes since midnight */
  t: number;
  hr: number;
  rmssd: number;
  noiseDb: number;
  place: PlaceKind;
  context: ContextTag[];
}

export type PlaceKind =
  | 'home'
  | 'home_tv'
  | 'bus'
  | 'school'
  | 'school_break'
  | 'street'
  | 'mall'
  | 'quiet_room'
  | 'clinic'
  | 'live';

export type ContextTag = 'crowd' | 'bright';

export type FactorId = 'hr' | 'hrv' | 'noise' | 'context' | 'sleep' | 'schedule';

export type Weights = Record<FactorId, number>;

export interface ChildProfile {
  name: string;
  age: number;
  /** personal resting heart-rate norm, bpm */
  hrNorm: number;
  /** personal RMSSD norm, ms */
  rmssdNorm: number;
  /** usual sleep, hours */
  sleepNorm: number;
  /** last night's sleep, hours */
  sleepLastNight: number;
  /** whether today's schedule differs from the usual */
  unusualSchedule: boolean;
  parentName: string;
  parentPhone: string;
  parentRole: 'mom' | 'dad' | 'parent';
}

export interface Contribution {
  factor: FactorId;
  /** bucket points added by this factor in this step */
  value: number;
}

export interface BucketPoint {
  t: number;
  level: number;
  contributions: Record<FactorId, number>;
  /** points released by decay in this step (the "double roof" gap) */
  released: number;
  sample: Sample;
}

export interface Episode {
  id: string;
  /** ISO date-time of the start */
  start: string;
  durationMin: number;
  triggers: TriggerId[];
  helped: HelpId[];
  /** bucket level at the start, if known */
  bucketAtStart?: number;
  /** was there a warning at least 10 min before? */
  warned: boolean;
  /** feature vector averaged over 30 min before onset (for retraining) */
  features?: Record<FactorId, number>;
  note?: string;
  synthetic?: boolean;
}

export type TriggerId = 'noise' | 'crowd' | 'light' | 'sleep' | 'schedule' | 'hunger' | 'touch' | 'transition';
export type HelpId = 'quiet' | 'headphones' | 'pressure' | 'water' | 'favorite' | 'leave' | 'breathing';

export interface WarningRecord {
  id: string;
  at: string;
  level: number;
  /** null = unknown yet, true = parent marked an episode within 60 min */
  followedByEpisode: boolean | null;
  falseAlarm?: boolean;
  synthetic?: boolean;
}

export interface QuietPlace {
  id: string;
  name: Record<Lang, string>;
  lat: number;
  lng: number;
  kind: 'mall' | 'park' | 'museum' | 'library' | 'clinic' | 'transport' | 'cafe' | 'other';
  avgDb: number;
  measurements: number;
  quietRoom: boolean;
  liftWorks: boolean;
  bright: boolean;
  crowd: boolean;
  note?: Record<Lang, string>;
  userAdded?: boolean;
  synthetic?: boolean;
}
