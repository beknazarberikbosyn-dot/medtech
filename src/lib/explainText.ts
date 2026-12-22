import { fmt, type Dict } from '../i18n';
import type { Facts } from './bucket';
import type { FactorId } from './types';

/** Turns a factor into a plain-language reason with the child's own numbers. */
export function reasonText(t: Dict, factor: FactorId, f: Facts): string {
  switch (factor) {
    case 'noise':
      return f.loudMinutes > 0 ? fmt(t.reasons.noise, { min: f.loudMinutes, db: f.avgLoudDb }) : t.factor.noise;
    case 'hr':
      return fmt(t.reasons.hr, { pct: Math.max(0, f.hrPct ?? 0) });
    case 'hrv':
      return fmt(t.reasons.hrv, { pct: Math.max(0, f.hrvPct ?? 0) });
    case 'sleep':
      return fmt(t.reasons.sleep, { h: f.sleepHours, n: f.sleepNorm });
    case 'context':
      if (f.crowd && f.bright) return t.reasons.crowdBright;
      if (f.crowd) return t.reasons.crowd;
      if (f.bright) return t.reasons.bright;
      return t.reasons.context;
    case 'schedule':
      return t.reasons.schedule;
  }
}
