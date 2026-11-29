import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, FileText, Map as MapIcon } from 'lucide-react';
import { useStore } from '../state/store';
import { loadSyntheticDay } from '../lib/data';
import type { Sample } from '../lib/types';
import { Logo } from '../components/Logo';
import { LangSwitch } from '../components/LangSwitch';
import { Vessel } from '../components/Vessel';
import { computeSeries, DEFAULT_WEIGHTS, explain, facts, fmtTime, isWarning, stateOf, FACTORS } from '../lib/bucket';
import { reasonText } from '../lib/explainText';
import { negativeWindows, positivesFrom, retrain } from '../lib/model';
import { fmt } from '../i18n';

const FROM = 15 * 60;
const TO = 16 * 60 + 5;

function usePrefersReducedMotion() {
  const [r, setR] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
}

export default function Landing() {
  const { t, profile, weights, episodes } = useStore();
  const reduced = usePrefersReducedMotion();

  // the hero plays the same algorithm as the app, on the same synthetic day
  const [samples, setSamples] = useState<Sample[]>([]);
  useEffect(() => {
    loadSyntheticDay().then(setSamples).catch(() => setSamples([]));
  }, []);
  const series = useMemo(() => (samples.length ? computeSeries(samples, profile, weights) : []), [samples, profile, weights]);
  const range = useMemo(() => {
    const a = series.findIndex((b) => b.t === FROM);
    const b = series.findIndex((b2) => b2.t === TO);
    return a >= 0 && b > a ? [a, b] : null;
  }, [series]);

  const warnIdx = useMemo(() => {
    if (!range) return -1;
    for (let i = range[0]; i <= range[1]; i++) if (isWarning(series, i, profile, weights)) return i;
    return -1;
  }, [range, series, profile, weights]);

  const [i, setI] = useState<number | null>(null);
  useEffect(() => {
    if (!range) return;
    if (reduced) {
      setI(warnIdx >= 0 ? warnIdx + 4 : range[0]);
      return;
    }
    let cur = range[0];
    setI(cur);
    let id = 0;
    const tick = () => {
      const pauseHere = cur === warnIdx + 4;
      cur = cur >= range[1] ? range[0] : cur + 1;
      setI(cur);
      id = window.setTimeout(tick, pauseHere ? 3200 : cur === range[0] ? 1400 : 170);
    };
    id = window.setTimeout(tick, 900);
    return () => window.clearTimeout(id);
  }, [range, warnIdx, reduced]);

  const idx = i ?? -1;
  const point = idx >= 0 ? series[idx] : null;
  const warning = idx >= 0 && isWarning(series, idx, profile, weights);
  const reasons = idx >= 0 ? explain(series, idx).slice(0, 3) : [];
  const f = idx >= 0 ? facts(series, idx, profile) : null;
  const state = stateOf(point?.level ?? 0);

  // personal-model example computed from the (synthetic) journal
  const model = useMemo(() => {
    if (!series.length) return null;
    return retrain(DEFAULT_WEIGHTS, positivesFrom(episodes), negativeWindows(series, profile));
  }, [series, weights, episodes, profile]);

  return (
    <div className="landing">
      <a className="skip" href="#main">
        {t.common.skip}
      </a>
      <header className="cloth on-cloth landing__top">
        <div className="wrap landing__bar">
          <Logo sub={t.brand.meaning} />
          <div className="landing__bar-end">
            <LangSwitch compact />
            <Link to="/app" className="btn btn--light btn--sm">
              {t.landing.ctaDemo}
            </Link>
          </div>
        </div>

        <section className="wrap hero" id="main" aria-labelledby="hero-h">
          <div className="hero__copy">
            <h1 id="hero-h" className="hero__h">
              {t.landing.title}
            </h1>
            <p className="hero__lead">{t.landing.lead}</p>
            <div className="hero__cta">
              <Link to="/app" className="btn btn--light">
                {t.landing.ctaDemo}
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link to="/sos" className="btn btn--outline-light">
                <span className="sos-dot" aria-hidden="true" />
                {t.landing.ctaSos}
              </Link>
            </div>
          </div>

          <figure className="hero__demo" aria-live="off">
            <div className={`hero__stage hero__stage--${state}`}>
              {point ? (
                <>
                  <Vessel
                    level={point.level}
                    state={state}
                    released={point.released}
                    label={fmt(t.bucket.aria, { n: Math.round(point.level), state: t.bucket[state] })}
                  />
                  <div className="hero__readout">
                    <div className="hero__clock num">
                      {fmtTime(point.t)} · {t.place[point.sample.place]}
                    </div>
                    <div className="hero__num num">{Math.round(point.level)}</div>
                    <div className="hero__state">
                      <span className={`state-dot state-dot--${state}`} aria-hidden="true" />
                      {warning ? t.bucket.warning : t.bucket[state]}
                    </div>
                  </div>
                </>
              ) : (
                <div className="hero__placeholder" aria-hidden="true" />
              )}
            </div>
            <div className={`hero__xai ${warning ? 'is-on' : ''}`} aria-hidden={!warning}>
              <div className="hero__xai-h">{t.today.why}</div>
              <ol>
                {f &&
                  reasons.map((r) => (
                    <li key={r.factor}>
                      {reasonText(t, r.factor, f)}
                      <span className="num"> · {Math.round(r.share * 100)}%</span>
                    </li>
                  ))}
              </ol>
            </div>
            <figcaption className="hero__cap">
              <span className="tag tag--synthetic">{t.common.synthetic}</span> {t.landing.demoCaption}
            </figcaption>
          </figure>
        </section>
      </header>

      <main className="landing__body">
        <section className="wrap order" aria-labelledby="order-h">
          <div className="order__intro">
            <h2 id="order-h" className="sec-h">
              {t.landing.orderTitle}
            </h2>
            <p className="sec-lead">{t.landing.orderLead}</p>
          </div>
          <ol className="order__steps">
            {t.landing.steps.map((s, n) => (
              <li key={s.t} className="order__step">
                <span className="order__n num" aria-hidden="true">
                  {n + 1}
                </span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap tools" aria-labelledby="tools-h">
          <h2 id="tools-h" className="sec-h">
            {t.landing.toolsTitle}
          </h2>
          <div className="tools__grid">
            <Link to="/sos" className="tools__sos" aria-label={t.landing.sosT}>
              <div className="sos-mini" aria-hidden="true">
                <div className="sos-mini__band">SOS</div>
                <p className="sos-mini__l">{t.sos.lines[0]}</p>
                <p className="sos-mini__s">{t.sos.lines[1]}</p>
                <p className="sos-mini__s">{t.sos.lines[2]}</p>
                <div className="sos-mini__qr" />
              </div>
              <div className="tools__sos-copy">
                <h3>{t.landing.sosT}</h3>
                <p>{t.landing.sosD}</p>
                <span className="tools__open">
                  {t.landing.open} <ArrowRight aria-hidden="true" />
                </span>
              </div>
            </Link>
            <ul className="tools__list">
              <li>
                <Link to="/app/map" className="tool-row">
                  <MapIcon aria-hidden="true" strokeWidth={1.6} />
                  <div>
                    <h3>{t.landing.mapT}</h3>
                    <p>{t.landing.mapD}</p>
                  </div>
                  <ArrowRight aria-hidden="true" className="tool-row__go" />
                </Link>
              </li>
              <li>
                <Link to="/app/report" className="tool-row">
                  <FileText aria-hidden="true" strokeWidth={1.6} />
                  <div>
                    <h3>{t.landing.reportT}</h3>
                    <p>{t.landing.reportD}</p>
                  </div>
                  <ArrowRight aria-hidden="true" className="tool-row__go" />
                </Link>
              </li>
              <li>
                <Link to="/app/budget" className="tool-row">
                  <CalendarClock aria-hidden="true" strokeWidth={1.6} />
                  <div>
                    <h3>{t.landing.budgetT}</h3>
                    <p>{t.landing.budgetD}</p>
                  </div>
                  <ArrowRight aria-hidden="true" className="tool-row__go" />
                </Link>
              </li>
            </ul>
          </div>
        </section>

        <section className="model-band" aria-labelledby="model-h">
          <div className="wrap model">
            <div>
              <h2 id="model-h" className="sec-h">
                {t.landing.modelTitle}
              </h2>
              <p className="sec-lead">{t.landing.modelD}</p>
            </div>
            {model && (
              <figure className="weights plate">
                <ul>
                  {FACTORS.map((k) => (
                    <li key={k} className="weights__row">
                      <span>{t.factor[k]}</span>
                      <span className="weights__track" aria-hidden="true">
                        <span className="weights__mid" />
                        <span
                          className={`weights__bar ${model.weights[k] >= 1 ? 'is-up' : 'is-down'}`}
                          style={{
                            left: model.weights[k] >= 1 ? '50%' : `${50 - (1 - model.weights[k]) * 50}%`,
                            width: `${Math.abs(model.weights[k] - 1) * 50}%`,
                          }}
                        />
                      </span>
                      <span className="num weights__v">{model.weights[k].toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
                <figcaption className="small muted">
                  <span className="tag tag--synthetic">{t.common.synthetic}</span>{' '}
                  {fmt(t.journal.retrained, { n: model.samples })}
                </figcaption>
              </figure>
            )}
          </div>
        </section>

        <section className="wrap honest" aria-labelledby="honest-h">
          <h2 id="honest-h" className="sec-h">
            {t.landing.honestTitle}
          </h2>
          <ul className="honest__list">
            {t.landing.honest.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="cloth on-cloth landing__foot">
        <div className="wrap landing__foot-in">
          <Logo />
          <p>{t.landing.footer}</p>
          <LangSwitch compact />
        </div>
      </footer>
    </div>
  );
}
