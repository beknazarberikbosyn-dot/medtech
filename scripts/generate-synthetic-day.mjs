// Generates public/data/synthetic-day.csv — one synthetic school day, one row per minute.
// All values are SYNTHETIC (no real child). Deterministic: same seed, same file.
import { writeFileSync } from 'node:fs';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261129);
const noise = (amp) => (rnd() - 0.5) * 2 * amp;

// [start "HH:MM", end, place, hr target, rmssd target, dB target, context tags (';'-separated)]
const plan = [
  ['07:00', '07:50', 'home', 84, 52, 44, ''],
  ['07:50', '08:20', 'bus', 94, 44, 72, 'crowd'],
  ['08:20', '10:00', 'school', 90, 47, 60, ''],
  ['10:00', '10:20', 'school_break', 99, 41, 78, 'crowd'],
  ['10:20', '12:40', 'school', 91, 46, 61, ''],
  ['12:40', '13:10', 'bus', 95, 43, 71, 'crowd'],
  ['13:10', '14:50', 'home', 84, 52, 42, ''],
  ['14:50', '15:05', 'street', 92, 46, 68, ''],
  ['15:05', '15:50', 'mall', 112, 31, 82, 'crowd;bright'],
  ['15:50', '16:15', 'quiet_room', 96, 41, 46, ''],
  ['16:15', '16:45', 'street', 92, 45, 63, ''],
  ['16:45', '18:20', 'home', 86, 50, 45, ''],
  ['18:20', '18:45', 'home_tv', 93, 45, 71, ''],
  ['18:45', '21:00', 'home', 83, 53, 40, ''],
];
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const pad = (n) => String(n).padStart(2, '0');

const rows = ['time,hr,rmssd,noise_db,place,context'];
let hr = 84, rmssd = 52, db = 44;
for (const [s, e, place, hrT, rmT, dbT, ctx] of plan) {
  for (let t = toMin(s); t < toMin(e); t++) {
    // Mall: pulse climbs gradually instead of jumping (overload builds over time)
    let hrTarget = hrT;
    if (place === 'mall') hrTarget = 98 + (t - toMin(s)) * 0.55;
    hr += (hrTarget - hr) * 0.18 + noise(2.2);
    rmssd += (rmT - rmssd) * 0.15 + noise(1.6);
    db += (dbT - db) * 0.35 + noise(3);
    rows.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)},${hr.toFixed(0)},${rmssd.toFixed(0)},${db.toFixed(0)},${place},${ctx}`);
  }
}
writeFileSync(new URL('../public/data/synthetic-day.csv', import.meta.url), rows.join('\n') + '\n');
console.log(`wrote ${rows.length - 1} rows`);
