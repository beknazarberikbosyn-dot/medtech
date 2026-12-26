import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../state/store';
import { today } from '../lib/persist';
import { buildReport, outcomes } from '../lib/report';
import { makeReportPdf } from '../lib/pdf';
import { NEED_DAYS, NEED_EPISODES, validate } from '../lib/validate';
import { dateFmt, fmt } from '../i18n';
import { toast } from '../components/Toast';

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);

export default function Report() {
  const { t, lang, space, episodes, warnings, measured, profile } = useStore();
  const r = useMemo(() => buildReport(episodes, warnings, space), [episodes, warnings, space]);
  // Measured time is stored by local date. Use the same calendar days for both totals.
  const start = new Date(r.to);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 29);
  const minutes = Object.entries(measured).reduce((n, [key, m]) =>
    key >= today(start.getTime()) && key <= today(r.to.getTime()) ? n + m : n, 0);
  const logged = episodes.filter(e => {
    const at = new Date(e.start);
    return at >= start && at <= r.to && measured[today(at.getTime())] > 0;
  }).length;
  const v = useMemo(() => validate(episodes, warnings, measured), [episodes, warnings, measured]);
  const [hideName, setHideName] = useState(false);
  const [busy, setBusy] = useState(false);
  const maxW = Math.max(1, ...r.weeks.map((w) => w.n));
  const maxT = Math.max(1, ...r.topTriggers.map((x) => x.n));
  const maxH = Math.max(1, ...r.helped.map((x) => x.n));

  const download = async () => {
    setBusy(true);
    try {
      const blob = await makeReportPdf(r, t, lang, profile, hideName);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tynysh-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      toast(t.common.loadError);
    } finally {
      setBusy(false);
    }
  };

  const d = (x: Date) => dateFmt(lang, x, { day: 'numeric', month: 'long' });

  return (
    <div className="page report">
      <div className="page__head">
        <div>
          <h1 className="page-h">{t.report.title}</h1>
          <p className="muted num">
            {t.report.period}: {d(r.from)} — {d(r.to)}
            {profile.name && ` · ${profile.name}`}
          </p>
        </div>
        <div className="report__dl">
          <button className="btn btn--primary" onClick={download} disabled={busy}>
            <Download aria-hidden="true" />
            {busy ? t.report.preparing : t.report.download}
          </button>
          <label className="check small">
            <input type="checkbox" checked={hideName} onChange={(e) => setHideName(e.target.checked)} />
            {t.x.report.hideName}
          </label>
        </div>
      </div>
      <p className={`origin origin--${r.origin}`}>{t.x.report.origin[r.origin]}</p>
      {space === 'real' && <p className="small muted">
        {{ru:'30 календарных дней · часы наблюдения',kk:'30 күн · бақылау сағаты',en:'30 calendar days · observed hours'}[lang]}: {(minutes/60).toFixed(1)}
        {' · ' }{{ru:'Записи в дни наблюдения на 10 ч',kk:'Бақылау күндеріндегі жазбалар / 10 сағ',en:'Entries on monitored days per 10 h'}[lang]}: {minutes >= 600 ? (600*logged/minutes).toFixed(1) : '—'}
      </p>}
      {!r.episodes.length && !r.warnings && <p className="muted">{t.x.report.empty}</p>}

      <dl className="metrics">
        <div className="metric">
          <dt>{t.report.episodes}</dt>
          <dd className="num">{r.episodes.length}</dd>
          <p className="small muted">{fmt(t.report.prev, { n: r.prevCount })}</p>
        </div>
        <div className="metric">
          <dt>{t.report.avgDuration}</dt>
          <dd className="num">
            {Math.round(r.avgDuration)}
            <small> {t.common.min}</small>
          </dd>
          <p className="small muted">{fmt(t.report.prev, { n: `${Math.round(r.prevAvgDuration)} ${t.common.min}` })}</p>
        </div>
        <div className="metric">
          <dt>{t.report.warnings}</dt>
          <dd className="num">{r.warnings}</dd>
        </div>
        <div className="metric">
          <dt>{t.x.report.noEpisode}</dt>
          <dd className="num">{r.noEpisodeAfter}</dd>
          <p className="small muted">{t.x.report.noEpisodeHint}</p>
        </div>
        <div className="metric">
          <dt>{t.x.report.acted}</dt>
          <dd className="num">{r.acted}</dd>
        </div>
        <div className="metric">
          <dt>{t.x.report.useful}</dt>
          <dd className="num">{r.useful}</dd>
        </div>
        <div className="metric">
          <dt>{t.x.report.falseAlarms}</dt>
          <dd className="num">{r.falseAlarms}</dd>
          <p className="small muted">{t.x.report.falseHint}</p>
        </div>
      </dl>
      <p className="small muted">{t.x.report.caution}</p>

      <div className="report__grid">
        <section className="plate panel" aria-labelledby="wk-h">
          <h2 id="wk-h" className="panel__h">
            {t.report.byWeek}
          </h2>
          <div className="weeks" role="img" aria-label={r.weeks.map((w) => `${fmt(t.report.week, { n: w.label })}: ${w.n}`).join(', ')}>
            {r.weeks.map((w) => (
              <div key={w.label} className={`weeks__col ${w.current ? 'is-cur' : ''}`}>
                <span className="weeks__n num">{w.n}</span>
                <span className="weeks__bar" style={{ height: `${(w.n / maxW) * 100}%` }} />
                <span className="weeks__l">{fmt(t.report.week, { n: w.label })}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="plate panel" aria-labelledby="tr-h">
          <h2 id="tr-h" className="panel__h">
            {t.report.topTriggers}
          </h2>
          <ul className="hbars">
            {r.topTriggers.slice(0, 6).map((x) => (
              <li key={x.id}>
                <span>{t.trigger[x.id]}</span>
                <span className="hbars__track">
                  <span className="hbars__fill hbars__fill--warn" style={{ transform: `scaleX(${x.n / maxT})` }} />
                </span>
                <span className="num">{x.n}</span>
              </li>
            ))}
          </ul>
          <h2 className="panel__h panel__h--sub">{t.report.helped}</h2>
          <ul className="hbars">
            {r.helped.slice(0, 6).map((x) => (
              <li key={x.id}>
                <span>{t.helpedOpt[x.id]}</span>
                <span className="hbars__track">
                  <span className="hbars__fill hbars__fill--calm" style={{ transform: `scaleX(${x.n / maxH})` }} />
                </span>
                <span className="num">{x.n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {outcomes(r.episodes).length > 0 && (
        <section className="plate panel">
          <h2 className="panel__h">{{ru:'Помогло / оценено за 30 дней',kk:'Көмектесті / бағаланды · 30 күн',en:'Helpful / rated over 30 days'}[lang]}</h2>
          <p className="small muted">{{ru:'По отметкам в журнале. Пропуски исключены. Совпадение не доказывает эффект.',kk:'Күнделік бойынша. Бос жауаптар есептелмейді. Бұл әсердің дәлелі емес.',en:'Journal observations only. Unrated actions excluded. This does not establish effectiveness.'}[lang]}</p>
          {outcomes(r.episodes).map(row => (
            <p className="quality__row" key={row.id}><span>{t.helpedOpt[row.id]}</span>
              <strong>{row.helpful}/{row.tried}</strong></p>
          ))}
        </section>
      )}
      <section className="plate panel" aria-labelledby="val-h">
        <h2 id="val-h" className="panel__h">
          {t.x.report.check}
        </h2>
        <p className="small">{fmt(t.x.report.checkLead, { ne: NEED_EPISODES, nd: NEED_DAYS })}</p>
        {space === 'demo' ? (
          <p className="small muted">{t.x.report.checkDemo}</p>
        ) : v.enough ? (
          <dl className="quality">
            {(
              [
                [{ru:'Первое предупреждение за час до эпизода · 15–30 мин', kk:'Эпизод алдындағы бір сағаттағы алғашқы ескерту · 15–30 мин', en:'First warning in the preceding hour · 15–30 min'}[lang],
                  `${v.timing.target}/${v.episodes} (${pct(v.timing.target / v.episodes)})`],
                [{ru:'Менее 15 мин', kk:'15 минуттан аз', en:'Under 15 min'}[lang], String(v.timing.late)],
                [{ru:'Более 30 мин, до 60 мин', kk:'30 минуттан артық, 60 минутқа дейін', en:'Over 30 min, up to 60 min'}[lang], String(v.timing.early)],
                [{ru:'Без предупреждения за час, включая пропуски данных', kk:'Бір сағатта ескерту болмады, дерек жоқ кезеңдер де кіреді', en:'No warning in the hour, including data gaps'}[lang], String(v.timing.absent)],
                [t.x.report.recall, pct(v.recall)],
                [t.x.report.precision, pct(v.precision)],
                [t.x.report.falsePerDay, v.falsePerDay === null ? '—' : v.falsePerDay.toFixed(1)],
                [t.x.report.lead, v.leadTime === null ? '—' : String(Math.round(v.leadTime))],
                [t.x.report.coverage, pct(v.coverage)],
              ] as const
            ).map(([k, val]) => (
              <div key={k} className="quality__row">
                <dt>{k}</dt>
                <dd className="num">{val}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="small muted num">{fmt(t.x.report.checkNow, { e: v.episodes, d: v.days })}</p>
        )}
      </section>

      <section className="plate panel" aria-labelledby="log-h">
        <h2 id="log-h" className="panel__h">
          {t.report.log}
        </h2>
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.report.colDate}</th>
                <th scope="col">{t.report.colDur}</th>
                <th scope="col">{t.report.colTriggers}</th>
                <th scope="col">{t.report.colHelped}</th>
                <th scope="col">{t.report.colWarn}</th>
              </tr>
            </thead>
            <tbody>
              {[...r.episodes].reverse().map((e) => (
                <tr key={e.id}>
                  <td className="num">{dateFmt(lang, new Date(e.start), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="num">
                    {e.durationMin} {t.common.min}
                  </td>
                  <td>{e.triggers.map((x) => t.trigger[x]).join(', ')}</td>
                  <td>{e.helped.map((x) => t.helpedOpt[x]).join(', ')}</td>
                  <td>{e.warned ? t.report.yes : t.report.no}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted report__disc">{t.report.disclaimer}</p>
      </section>
    </div>
  );
}
