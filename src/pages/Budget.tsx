import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { useDay } from '../state/day';
import { bestSlot, forecastTrip, type DayKind, type TimeKind, type TripPlace } from '../lib/budget';
import { WARN_LEVEL } from '../lib/bucket';
import { fmt } from '../i18n';

const PLACES: TripPlace[] = ['clinic', 'mall', 'school_event', 'grocery', 'transport', 'park'];

export default function Budget() {
  const { t, profile, weights } = useStore();
  const day = useDay();
  const [place, setPlace] = useState<TripPlace>('clinic');
  const [dayKind, setDayKind] = useState<DayKind>('weekday');
  const [time, setTime] = useState<TimeKind>('afternoon');
  const [minutes, setMinutes] = useState(60);
  const [start, setStart] = useState(() => Math.round(Math.min(40, day.current?.level ?? 15)));

  const f = useMemo(
    () => forecastTrip(place, dayKind, time, minutes, start, profile, weights),
    [place, dayKind, time, minutes, start, profile, weights],
  );
  const best = useMemo(() => bestSlot(place, minutes, start, profile, weights), [place, minutes, start, profile, weights]);
  const verdict = f.peak < 60 ? 'ok' : f.peak < WARN_LEVEL ? 'tight' : 'over';
  const verdictTag = verdict === 'ok' ? 'tag--calm' : verdict === 'tight' ? 'tag--rising' : 'tag--warning';

  // chart
  const W = 640;
  const H = 220;
  const len = Math.max(f.curve.length, f.curveWithPause?.length ?? 0);
  const x = (i: number) => (i / Math.max(1, len - 1)) * W;
  const y = (v: number) => H - (v / 100) * H;
  const line = (c: number[]) => c.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  return (
    <div className="page budget">
      <div className="page__head">
        <div>
          <h1 className="page-h">{t.budget.title}</h1>
          <p className="muted">{t.budget.lead}</p>
        </div>
      </div>

      <div className="budget__grid">
        <form className="plate panel budget__form" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="epform__set">
            <legend className="field-label">{t.budget.where}</legend>
            <div className="chips">
              {PLACES.map((p) => (
                <button key={p} type="button" className="chip" aria-pressed={place === p} onClick={() => setPlace(p)}>
                  {t.budget.places[p]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="epform__set">
            <legend className="field-label">{t.budget.day}</legend>
            <div className="seg">
              {(['weekday', 'weekend'] as DayKind[]).map((d) => (
                <button key={d} type="button" aria-pressed={dayKind === d} onClick={() => setDayKind(d)}>
                  {t.budget[d]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="epform__set">
            <legend className="field-label">{t.budget.when}</legend>
            <div className="seg">
              {(['morning', 'afternoon', 'evening'] as TimeKind[]).map((d) => (
                <button key={d} type="button" aria-pressed={time === d} onClick={() => setTime(d)}>
                  {t.budget[d]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span className="num">{fmt(t.budget.duration, { m: minutes })}</span>
            <input type="range" min={15} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label>
          <label className="field">
            <span className="num">{fmt(t.budget.startLevel, { n: start })}</span>
            <input type="range" min={0} max={60} value={start} onChange={(e) => setStart(Number(e.target.value))} />
          </label>
        </form>

        <section className="plate panel budget__out" aria-live="polite" aria-labelledby="bud-h">
          <div className="budget__verdict">
            <div>
              <h2 id="bud-h" className="field-label">
                {t.budget.peak}
              </h2>
              <div className={`budget__peak num budget__peak--${verdict}`}>{Math.round(f.peak)}</div>
            </div>
            <span className={`tag ${verdictTag}`}>{t.budget[verdict]}</span>
          </div>

          <svg className="budget__chart" viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label={`${t.budget.peak}: ${Math.round(f.peak)}`}>
            <path className="bc__warn" d={`M0 ${y(WARN_LEVEL)} H${W}`} />
            <text className="bc__label" x={W - 4} y={y(WARN_LEVEL) - 6} textAnchor="end">
              70
            </text>
            {f.curveWithPause &&
              f.pauses.map((m) => <rect key={m} className="bc__pause" x={x(m)} y="0" width={x(m + 10) - x(m)} height={H} />)}
            <path className="bc__line" d={line(f.curve)} />
            {f.curveWithPause && <path className="bc__line bc__line--pause" d={line(f.curveWithPause)} />}
            {[0, Math.round(len / 2), len - 1].map((i) => (
              <text key={i} className="bc__label" x={x(i)} y={H + 18} textAnchor={i === 0 ? 'start' : i === len - 1 ? 'end' : 'middle'}>
                {fmt(t.budget.minute, { m: i + 1 })}
              </text>
            ))}
          </svg>
          <div className="budget__legend small">
            <span>
              <i className="lg lg--base" /> {t.budget.withoutPause}
            </span>
            {f.curveWithPause && (
              <span>
                <i className="lg lg--pause" /> {t.budget.withPause}
              </span>
            )}
          </div>

          <ul className="budget__recs">
            <li>
              {fmt(t.budget.best, {
                when: `${t.budget[best.day]}, ${t.budget[best.time].toLowerCase()}`,
                n: Math.round(best.peak),
              })}
            </li>
            <li>
              {f.pauses.length && f.peakWithPause !== null
                ? fmt(f.pauses.length > 1 ? t.budget.pauses : t.budget.pause, {
                    m: f.pauses.map((m) => m + 1).join(', '),
                    n: Math.round(f.peakWithPause),
                  })
                : t.budget.noPause}
            </li>
          </ul>
          <p className="small muted">
            <span className="tag tag--synthetic">{t.common.synthetic}</span> {t.budget.note}
          </p>
        </section>
      </div>
    </div>
  );
}
