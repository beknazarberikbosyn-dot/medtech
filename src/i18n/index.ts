import { DICTS, type Dict as Base } from './dict';
import { EXTRA, type Extra } from './extra';
import type { Lang } from '../lib/types';

export type Dict = Base & { x: Extra };
const FULL = Object.fromEntries((Object.keys(DICTS) as Lang[]).map((l) => [l, { ...DICTS[l], x: EXTRA[l] }])) as Record<Lang, Dict>;
export const LANGS: Lang[] = ['kk', 'ru', 'en'];

export function getDict(lang: Lang): Dict {
  return FULL[lang];
}

/** Replaces {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function numberFmt(lang: Lang, n: number, digits = 0): string {
  const loc = lang === 'kk' ? 'kk-KZ' : lang === 'ru' ? 'ru-RU' : 'en-GB';
  return new Intl.NumberFormat(loc, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Browsers ship thin Kazakh CLDR data (Chromium prints "М11" for November),
 * so Kazakh dates are formatted by hand; ru/en use Intl.
 */
export function dateFmt(lang: Lang, d: Date, opts: Intl.DateTimeFormatOptions): string {
  if (lang === 'kk') {
    const time = opts.hour ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}` : '';
    if (!opts.month) return time;
    let date: string;
    if (opts.month === '2-digit' || opts.month === 'numeric') date = `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
    else {
      const m = KK_MONTHS[d.getMonth()];
      date = `${d.getDate()} ${opts.month === 'short' ? m.slice(0, 3) : m}`;
    }
    if (opts.year) date = `${d.getFullYear()} ж. ${date}`;
    return time ? `${date}, ${time}` : date;
  }
  const loc = lang === 'ru' ? 'ru-RU' : 'en-GB';
  return new Intl.DateTimeFormat(loc, opts).format(d);
}
