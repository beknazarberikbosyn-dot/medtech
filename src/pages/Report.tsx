import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../state/store';
import { buildReport } from '../lib/report';
import { makeReportPdf } from '../lib/pdf';
import { dateFmt, fmt } from '../i18n';
import { toast } from '../components/Toast';

export default function Report() {
  const { t, lang, episodes, warnings, profile } = useStore();
  const r = useMemo(() => buildReport(episodes, warnings), [episodes, warnings]);
  const [busy, setBusy] = useState(false);
  const maxW = Math.max(1, ...r.weeks.map((w) => w.n));
  const maxT = Math.max(1, ...r.topTriggers.map((x) => x.n));
  const maxH = Math.max(1, ...r.helped.map((x) => x.n));

  const download = async () => {
    setBusy(true);
    try {
      const blob = await makeReportPdf(r, t, lang, profile);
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
            {t.report.period}: {d(r.from)} — {d(r.to)} · {profile.name}
            {r.anySynthetic && (
              <>
                {' '}
                <span className="tag tag--synthetic">{t.common.synthetic}</span>
              </>
            )}
          </p>
        </div>
        <button className="btn btn--primary" onClick={download} disabled={busy}>
          <Download aria-hidden="true" />
          {busy ? t.report.preparing : t.report.download}
        </button>
      </div>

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
        <div className="metric metric--calm">
          <dt>{t.report.prevented}</dt>
          <dd className="num">{r.prevented}</dd>
          <p className="small muted">{t.report.preventedHint}</p>
        </div>
      </dl>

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
