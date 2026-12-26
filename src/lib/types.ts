export type Lang = 'kk' | 'ru' | 'en';

/**
 * One minute (or one live tick) of input signals.
 * `null` = the sensor gave nothing. It is never replaced by a "normal" value:
 * an unknown signal adds no load, and the UI says it is unknown.
 */
export interface Sample {
  /** minutes since midnight (keeps growing past 24 h in a long live session) */
  t: number;
  hr: number | null;
  rmssd: number | null;
  noiseDb: number | null;
  /** the pulse was typed in, not measured: fine for the bucket, not for training */
  manualHr?: boolean;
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

/** In the numeric fields 0 means "not set yet" (the real profile starts empty). */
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
  /** minutes this point covers: 1 in the demo, the real elapsed time in live mode */
  dt: number;
  level: number;
  /** nothing was measured during this interval (hidden tab, sensors off) */
  gap?: boolean;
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
  ineffective?: HelpId[];
  /** bucket level at the start, if known */
  bucketAtStart?: number;
  /** was there a warning at least 10 min before? */
  warned: boolean;
  /** averaged over 30 min before onset; only when sensors really measured it (for retraining) */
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
  /** the parent confirmed there was no reason for the warning */
  falseAlarm?: boolean;
  /** the parent did something after it (left, gave headphones…) */
  acted?: boolean;
  /** the parent found it useful */
  useful?: boolean;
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

/** A calm half hour measured by sensors: the "no episode" examples for training. */
export interface CalmWindow {
  at: string;
  features: Record<FactorId, number>;
}

/** One saved version of the personal weights. */
export interface WeightVersion {
  at: string;
  weights: Weights;
  episodes: number;
  calm: number;
  /** ranking quality on episodes the model did not see (0.5 = coin flip) */
  heldOut: number;
}

/** Everything about one child. The demo child and the real one never share a journal or weights. */
export interface Space {
  profile: ChildProfile;
  weights: Weights;
  versions: WeightVersion[];
  episodes: Episode[];
  warnings: WarningRecord[];
  calm: CalmWindow[];
  /** minutes with at least one working sensor, by local date */
  measured: Record<string, number>;
  /** when "last night's sleep" and "unusual routine" were entered: they are valid for that day only */
  dayFactsAt?: string;
}

export type SpaceId = 'demo' | 'real';
