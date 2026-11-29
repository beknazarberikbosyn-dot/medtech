import type { QuietPlace } from './types';

/**
 * Quiet map seed for Astana. Coordinates are approximate; noise levels and tags
 * are SYNTHETIC demo measurements, not surveys of these venues.
 */
const P = (
  id: string,
  kk: string,
  ru: string,
  en: string,
  lat: number,
  lng: number,
  kind: QuietPlace['kind'],
  avgDb: number,
  measurements: number,
  quietRoom: boolean,
  liftWorks: boolean,
  bright: boolean,
  crowd: boolean,
  note?: [string, string, string],
): QuietPlace => ({
  id,
  name: { kk, ru, en },
  lat,
  lng,
  kind,
  avgDb,
  measurements,
  quietRoom,
  liftWorks,
  bright,
  crowd,
  note: note ? { kk: note[0], ru: note[1], en: note[2] } : undefined,
  synthetic: true,
});

export const SEED_PLACES: QuietPlace[] = [
  P('khan-shatyr', 'Хан Шатыр', 'Хан Шатыр', 'Khan Shatyr', 51.1326, 71.4036, 'mall', 79, 41, true, true, true, true,
    ['2-қабат, балалар бөлмесінің жанында тыныш бөлме', '2 этаж, тихая комната возле детской зоны', 'Floor 2, quiet room next to the kids area']),
  P('mega-silk-way', 'Mega Silk Way', 'Mega Silk Way', 'Mega Silk Way', 51.0893, 71.4085, 'mall', 82, 37, false, true, true, true),
  P('keruen', 'Керуен', 'Керуен', 'Keruen', 51.1268, 71.4254, 'mall', 76, 22, false, true, true, true),
  P('abu-dhabi-plaza', 'Абу-Даби Плаза', 'Абу-Даби Плаза', 'Abu Dhabi Plaza', 51.1227, 71.4318, 'mall', 74, 15, true, true, true, false,
    ['Таңертең 10:00–12:00 тыныш', 'Утром 10:00–12:00 тихо', 'Quiet in the morning, 10:00–12:00']),
  P('botanical', 'Ботаникалық бақ', 'Ботанический сад', 'Botanical Garden', 51.1060, 71.4155, 'park', 46, 28, false, true, false, false),
  P('central-park', 'Орталық саябақ', 'Центральный парк', 'Central Park', 51.1525, 71.4330, 'park', 55, 19, false, true, false, false),
  P('presidential-park', 'Президент саябағы', 'Президентский парк', 'Presidential Park', 51.1178, 71.4590, 'park', 44, 24, false, true, false, false),
  P('lovers-park', 'Ғашықтар саябағы', 'Парк влюблённых', 'Lovers’ Park', 51.1250, 71.4120, 'park', 49, 12, false, true, false, false),
  P('national-library', 'Ұлттық академиялық кітапхана', 'Национальная академическая библиотека', 'National Academic Library', 51.1218, 71.4290, 'library', 38, 17, true, true, false, false,
    ['Оқу залы — ең тыныш орындардың бірі', 'Читальный зал — одно из самых тихих мест', 'Reading hall is one of the quietest spots']),
  P('national-museum', 'Қазақстанның Ұлттық музейі', 'Национальный музей РК', 'National Museum', 51.1180, 71.4694, 'museum', 52, 14, true, true, true, false),
  P('baiterek', 'Бәйтерек', 'Байтерек', 'Baiterek', 51.1283, 71.4305, 'other', 68, 30, false, false, true, true,
    ['Лифт кезегі ұзақ, адам көп', 'Длинная очередь к лифту, людно', 'Long lift queue, crowded']),
  P('expo', 'EXPO аумағы', 'Территория EXPO', 'EXPO area', 51.0890, 71.4160, 'other', 61, 11, false, true, false, false),
  P('nurly-zhol', 'Нұрлы жол вокзалы', 'Вокзал Нурлы жол', 'Nurly Zhol station', 51.1140, 71.5330, 'transport', 77, 26, false, true, true, true),
  P('old-station', 'Астана-1 вокзалы', 'Вокзал Астана-1', 'Astana-1 station', 51.1958, 71.4095, 'transport', 74, 13, false, false, true, true),
  P('airport', 'Нұрсұлтан Назарбаев әуежайы', 'Аэропорт Нурсултан Назарбаев', 'Nursultan Nazarbayev Airport', 51.0222, 71.4669, 'transport', 72, 18, true, true, true, true,
    ['Ерекше қажеттіліктері бар жолаушыларға арналған бөлме бар', 'Есть комната для пассажиров с особыми потребностями', 'Room for passengers with special needs']),
  P('clinic-left', 'Балалар емханасы (сол жағалау)', 'Детская поликлиника (левый берег)', 'Children’s clinic (left bank)', 51.1135, 71.4220, 'clinic', 66, 21, false, false, true, true,
    ['Сейсенбі таңертең кезек аз', 'Во вторник утром очередь меньше', 'Shorter queue on Tuesday mornings']),
  P('clinic-right', 'Балалар емханасы (оң жағалау)', 'Детская поликлиника (правый берег)', 'Children’s clinic (right bank)', 51.1640, 71.4460, 'clinic', 63, 16, true, true, true, false),
  P('rehab-center', 'Оңалту орталығы', 'Реабилитационный центр', 'Rehabilitation centre', 51.1460, 71.4010, 'clinic', 45, 9, true, true, false, false),
  P('coffee-esil', 'Есіл жағасындағы кофехана', 'Кофейня на набережной Есиля', 'Coffee shop on the Esil embankment', 51.1310, 71.4400, 'cafe', 57, 8, false, true, false, false),
  P('cafe-quiet-hour', '«Тыныш сағат» кафесі', 'Кафе «Тихий час»', '“Quiet hour” café', 51.1590, 71.4180, 'cafe', 48, 6, true, true, false, false,
    ['Сенсорлық достық сағат: сенбі 10:00', 'Сенсорно-дружелюбный час: суббота 10:00', 'Sensory-friendly hour: Saturday 10:00']),
  P('atameken', 'Атамекен этнопаркі', 'Этнопарк Атамекен', 'Atameken ethno-park', 51.1385, 71.4185, 'park', 50, 7, false, true, false, false),
  P('triathlon-park', 'Триатлон саябағы', 'Триатлон парк', 'Triathlon Park', 51.1420, 71.4700, 'park', 47, 10, false, true, false, false),
  P('khazret-sultan', 'Әзірет Сұлтан мешіті маңы', 'Территория у мечети Хазрет Султан', 'Hazrat Sultan mosque grounds', 51.1255, 71.4730, 'other', 51, 9, false, true, false, false),
  P('saryarka-velo', 'Сарыарқа велотрегі', 'Велотрек Сарыарка', 'Saryarka velodrome', 51.1105, 71.4020, 'other', 70, 8, false, true, true, true),
  P('library-children', 'Балалар кітапханасы', 'Детская библиотека', 'Children’s library', 51.1700, 71.4300, 'library', 41, 11, true, false, false, false,
    ['Лифт жұмыс істемейді — 2-қабатқа баспалдақпен', 'Лифт не работает — на 2 этаж по лестнице', 'Lift out of order — stairs to floor 2']),
];

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Where the synthetic demo child is during the mall episode. */
export const DEMO_POSITION = { lat: 51.1326, lng: 71.4036 };

export function nearestQuiet(places: QuietPlace[], from: { lat: number; lng: number }): { place: QuietPlace; m: number } | null {
  const quiet = places
    .filter((p) => p.quietRoom || p.avgDb < 50)
    .map((p) => ({ place: p, m: distanceM(from, p) }))
    .sort((a, b) => a.m - b.m);
  return quiet[0] ?? null;
}
