import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Bluetooth,
  FastForward,
  Mic,
  Navigation,
  NotebookPen,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import { useDay } from '../state/day';
import { useStore } from '../state/store';
import { Vessel } from '../components/Vessel';
import { DayCurve } from '../components/DayCurve';
import { ContributionBars } from '../components/ContributionBars';
import { Feedback } from '../components/Feedback';
import { Limits } from '../components/Limits';
import { fmt } from '../i18n';
import { fmtTime, LOUD_DB, WARN_LEVEL } from '../lib/bucket';
import { reasonText } from '../lib/explainText';
import { DEMO_POSITION, nearestQuiet, SEED_PLACES } from '../lib/places';
import type { ScenarioId } from '../lib/scenarios';
import type { ContextTag, PlaceKind } from '../lib/types';

const SCENARIOS: ScenarioId[] = ['calm', 'noisy', 'change', 'day'];

export default function Today() {
  const { t, lang, profile, userPlaces, warnings } = useStore();
  const day = useDay();
  const nav = useNavigate();
  const [offset, setOffset] = useState(0);
  const [notifyPerm, setNotifyPerm] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  // The seeded places are synthetic: a real child is only sent to places the family measured.
  const demo = day.mode === 'demo';
  const quiet = useMemo(() => nearestQuiet(demo ? [...SEED_PLACES, ...userPlaces] : userPlaces, DEMO_POSITION), [userPlaces, demo]);
  const quietLabel = quiet
    ? `${quiet.place.name[lang]}${quiet.place.note ? ` (${quiet.place.note[lang]})` : ''}`
    : '—';

  const events = useMemo(() => buildEvents(day.series, day.cursor, day.crossings, day.mode), [day.series, day.cursor, day.crossings, day.mode]);

  if (day.error) {
    return (
      <div className="page page--narrow">
        <p className="muted">{t.common.loadError}</p>
        <button className="btn" onClick={day.retry}>
          {t.common.retry}
        </button>
      </div>
    );
  }
  if (!day.ready || (demo && !day.current)) return <p className="page-loading">{t.common.loading}</p>;

  const cur = day.current;
  const lvl = Math.round(cur?.level ?? 0);
  // too little measured: no state, no reasons and no advice
  const noData = !demo && (!cur || Boolean(cur.gap) || day.forecast.kind === 'nodata');
  // the forecast can raise a warning before the level reaches 70: show it as a warning everywhere
  const shown = day.warning && day.state !== 'overload' ? 'warning' : day.state;
  const stateLabel = t.bucket[shown];
  const scriptKey = day.warning ? 'warning' : day.state === 'rising' ? 'rising' : 'calm';
  const steps = t.script[scriptKey];
  const reasons = day.reasons.slice(0, 3);

  const requestNotify = async () => {
    if (typeof Notification === 'undefined') return;
    const p = await Notification.requestPermission();
    setNotifyPerm(p);
  };

  // marks belong to the latest warning of the last three hours
  const lastWarning = [...warnings].reverse().find((w) => Date.now() - new Date(w.at).getTime() < 3 * 3600_000);
  const forecastText =
    day.forecast.kind === 'minutes' ? fmt(t.bucket.forecast, { m: day.forecast.m }) : day.forecast.kind === 'none' ? t.bucket.noForecast : t.x.live.nodata;

  const perMinute = cur && cur.dt ? cur.released / cur.dt : 0;
  const placeName = (p: PlaceKind) => t.place[p];

  return (
    <div className={`today today--${shown}`}>
      {/* 1 · NOW — the cloth */}
      <section className="cloth on-cloth today__cloth" aria-labelledby="now-h">
        <div className="today__now">
          <div className="today__vessel">
            <Vessel
              level={cur?.level ?? 0}
              state={shown}
              released={cur?.released ?? 0}
              label={cur ? fmt(t.bucket.aria, { n: lvl, state: stateLabel }) : t.x.live.idleTitle}
            />
          </div>

          <div className="today__read">
            <div className="today__meta">
              {profile.name && (
                <>
                  <span>{profile.age ? fmt(t.today.child, { name: profile.name, age: profile.age }) : profile.name}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {cur && <span className="num">{fmtTime(cur.t)}</span>}
              {cur && <span aria-hidden="true">·</span>}
              {cur && <span>{placeName(cur.sample.place)}</span>}
              {demo && <span className="tag tag--synthetic">{t.common.synthetic}</span>}
            </div>

            <h1 id="now-h" className="today__h">
              <span className="visually-hidden">{t.bucket.name}: </span>
              <span className="today__num num" aria-hidden="true">
                {cur ? lvl : '—'}
              </span>
              <span className="today__state">
                {!noData && <span className={`state-dot state-dot--${shown}`} aria-hidden="true" />}
                {!cur ? t.x.live.idleTitle : cur.gap ? t.x.quality.level.none : noData ? t.x.live.few : stateLabel}
              </span>
            </h1>
            <p className="today__forecast">{!cur ? t.x.live.idle : cur.gap ? fmt(t.x.live.gap, { n: lvl }) : forecastText}</p>
            {!demo && day.quality && (
              <p className="today__quality">
                {t.x.quality.title}: <strong>{t.x.quality.level[day.quality.level]}</strong>
              </p>
            )}
          </div>

          {/* 2 · WHY */}
          <div className="today__why">
              <h2 className="today__label">{t.today.why}</h2>
              {reasons.length && lvl >= 25 && !noData && day.facts ? (
                <ol className="reasons">
                  {reasons.map((r) => (
                    <li key={r.factor}>
                      <span className="reasons__text">{reasonText(t, r.factor, day.facts!)}</span>
                      <span className="reasons__share num">{fmt(t.today.share, { pct: Math.round(r.share * 100) })}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="today__calm">{noData ? t.x.live.nodata : t.today.whyCalm}</p>
              )}
          </div>
        </div>

        {day.mode === 'demo' ? (
          <div className="player">
            <div className="player__controls">
              <button
                type="button"
                className="btn btn--light btn--sm player__play"
                onClick={() => day.setPlaying(!day.playing)}
                aria-pressed={day.playing}
              >
                {day.playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                {day.playing ? t.playback.pause : t.playback.play}
              </button>
              <button
                type="button"
                className="btn btn--outline-light btn--sm"
                aria-pressed={day.fast}
                onClick={() => day.setFast(!day.fast)}
                title={t.playback.speed}
              >
                <FastForward aria-hidden="true" />
                {day.fast ? '×5' : '×1'}
              </button>
              {day.crossings.length > 0 && (
                <button
                  type="button"
                  className="btn btn--outline-light btn--sm"
                  onClick={() => {
                    day.setPlaying(false);
                    day.setCursor(day.crossings[0]);
                  }}
                >
                  <SkipForward aria-hidden="true" />
                  {t.playback.jumpWarning}
                </button>
              )}
              <span className="player__note">{t.common.demoData}</span>
            </div>
            <div className="scenario">
              <div className="scenario__pick" role="group" aria-label={t.x.scenario.label}>
                {SCENARIOS.map((id) => (
                  <button key={id} type="button" className="btn btn--outline-light btn--sm" aria-pressed={day.scenario === id} onClick={() => day.setScenario(id)}>
                    {t.x.scenario.names[id]}
                  </button>
                ))}
              </div>
              <p className="scenario__note">{t.x.scenario.notes[day.scenario]}</p>
            </div>
            <DayCurve
              series={day.series}
              cursor={day.cursor}
              crossings={day.crossings}
              onScrub={(i) => {
                day.setPlaying(false);
                day.setCursor(i);
              }}
              label={t.playback.scrub}
              onCloth
            />
          </div>
        ) : (
          <div className="player">
            <DayCurve series={day.series} cursor={day.series.length - 1} crossings={[]} label={t.playback.scrub} onCloth height={80} />
          </div>
        )}
      </section>
      <Limits />

      <div className="today__ground">
        <div className="today__col today__col--a">
        {/* 3 · WHAT TO DO */}
        <section className={`do plate do--${day.warning ? 'warning' : day.state}`} aria-labelledby="do-h">
          <div className="do__head">
            <h2 id="do-h" className="h-sec">
              {t.today.do}
            </h2>
            {day.warning && <span className="tag tag--warning">{t.bucket.warning}</span>}
          </div>
          {noData && !day.warning ? <p>{t.x.live.fewDo}</p> : (
          <ol className="script">
            {steps.map((s, i) => (
              <li key={i}>{s.includes('{place}') && !quiet ? t.x.live.noPlace : fmt(s, { place: quietLabel })}</li>
            ))}
          </ol>
          )}
          <div className="do__actions">
            {day.warning ? (
              <>
                <button className="btn btn--primary" onClick={() => nav(`/app/map?focus=${quiet?.place.id ?? ''}`)}>
                  <Navigation aria-hidden="true" />
                  {t.today.goQuiet}
                  {demo && quiet && quiet.m > 30 && <span className="num">· {Math.round(quiet.m)} {t.units.m}</span>}
                </button>
                <Link className="btn btn--sos" to="/sos">
                  <span className="sos-dot" aria-hidden="true" />
                  {t.today.openSos}
                </Link>
                <Link className="btn" to="/app/journal?new=1">
                  <NotebookPen aria-hidden="true" />
                  {t.today.logEpisode}
                </Link>
              </>
            ) : (
              <>
                <Link className="btn btn--primary" to="/app/budget">
                  {t.nav.budget}
                </Link>
                <Link className="btn" to="/app/journal?new=1">
                  <NotebookPen aria-hidden="true" />
                  {t.today.logEpisode}
                </Link>
              </>
            )}
          </div>
          {lastWarning && (
            <div className="feedback">
              <p className="field-label">{t.x.feedback.title}</p>
              <Feedback w={lastWarning} />
            </div>
          )}
        </section>

        {day.quality && <QualityPanel />}
        {!demo && day.series.length > 1 && <details className="plate panel">
          <summary>{{ru:'История сеанса',kk:'Сеанс тарихы',en:'Session history'}[lang]}</summary>
          <input type="range" min={0} max={day.series.length-1} style={{width:'100%'}}
            aria-label={{ru:'Время',kk:'Уақыт',en:'Time'}[lang]}
            value={Math.max(0, day.series.length-1-offset)}
            onChange={e=>setOffset(day.series.length-1-Number(e.target.value))}/>
          {day.series.slice(Math.max(0,day.series.length-1-offset)).slice(0,1).map(b=>
            <output key={b.t}>{fmtTime(b.t)} · {b.gap ? t.x.quality.level.none :
              [Math.round(b.level)+'/100', (b.sample.hr ?? '—')+' bpm', (b.sample.noiseDb ?? '—')+' dB'].join(' · ')}</output>)}
        </details>}

        {/* sources */}
        <section className="plate panel sources" aria-labelledby="src-h">
          <h2 id="src-h" className="panel__h">
            {t.source.title}
          </h2>
          <div className="seg" role="group" aria-label={t.source.title}>
            <button type="button" aria-pressed={day.mode === 'demo'} onClick={() => day.setMode('demo')}>
              {t.source.demo}
            </button>
            <button
              type="button"
              aria-pressed={day.mode === 'live'}
              onClick={() => {
                day.setPlaying(false);
                day.setMode('live');
              }}
            >
              {t.source.live}
            </button>
          </div>

          {day.mode === 'live' && (
            <div className="sources__live">
              <div className="source-row">
                <Mic aria-hidden="true" />
                <div>
                  <div className="source-row__name">{t.source.mic}</div>
                  <div className="small muted num">
                    {day.mic.status === 'on' && day.mic.db !== null
                      ? `${day.mic.db} ${t.units.db}${day.mic.db >= LOUD_DB ? ' · ' + t.map.legendLoud : ''}`
                      : day.mic.status === 'denied'
                        ? t.source.denied
                        : day.mic.status === 'unsupported'
                          ? t.source.unsupported
                          : t.source.noSignal}
                  </div>
                </div>
                {day.mic.status === 'on' ? (
                  <button className="btn btn--sm" onClick={day.mic.stop}>
                    {t.source.disconnect}
                  </button>
                ) : (
                  <button className="btn btn--sm btn--primary" onClick={day.mic.start} disabled={day.mic.status === 'unsupported'}>
                    {t.source.connect}
                  </button>
                )}
              </div>
              <div className="source-row">
                <Bluetooth aria-hidden="true" />
                <div>
                  <div className="source-row__name">{t.source.bt}</div>
                  <div className="small muted num">
                    {day.heart.status === 'on' && day.heart.hr
                      ? `${day.heart.hr} ${t.units.bpm}${day.heart.hrv ? ` · RMSSD ${day.heart.hrv}` : ''} · ${day.heart.device}`
                      : day.heart.status === 'unsupported'
                        ? t.source.unsupported
                        : day.heart.status === 'denied'
                          ? t.source.denied
                          : t.source.noSignal}
                  </div>
                </div>
                {day.heart.status === 'on' ? (
                  <button className="btn btn--sm" onClick={day.heart.disconnect}>
                    {t.source.disconnect}
                  </button>
                ) : (
                  <button
                    className="btn btn--sm btn--primary"
                    onClick={day.heart.connect}
                    disabled={day.heart.status === 'unsupported' || day.heart.status === 'connecting'}
                  >
                    {t.source.connect}
                  </button>
                )}
              </div>
              {day.heart.status !== 'on' && (
                <label className="field">
                  <span className="num">{fmt(t.x.manual.ask, { n: day.manualHr ?? t.x.manual.none })}</span>
                  <input type="range" min={60} max={150} value={day.manualHr ?? 90} onChange={(e) => day.setManualHr(Number(e.target.value))} />
                  <span className="small muted">{t.x.manual.note}</span>
                </label>
              )}
              <div className="field">
                <span className="field-label">{t.x.context.ask}</span>
                <div className="chips">
                  {(['crowd', 'bright'] as ContextTag[]).map((k) => {
                    const on = Boolean(day.context?.includes(k));
                    return (
                      <button
                        key={k}
                        type="button"
                        className="chip"
                        aria-pressed={on}
                        onClick={() => day.setContext(on ? (day.context ?? []).filter((x) => x !== k) : [...(day.context ?? []), k])}
                      >
                        {t.x.context[k]}
                      </button>
                    );
                  })}
                  <button type="button" className="chip" aria-pressed={day.context?.length === 0} onClick={() => day.setContext([])}>
                    {t.x.context.plain}
                  </button>
                </div>
              </div>
              <p className="small muted">
                {t.source.liveNote} {t.x.live.noise} {t.x.live.background}
              </p>
            </div>
          )}

          {notifyPerm !== 'unsupported' && (
            <button className="btn btn--ghost sources__notify" onClick={requestNotify} disabled={notifyPerm === 'granted'}>
              {notifyPerm === 'granted' ? <BellRing aria-hidden="true" /> : <Bell aria-hidden="true" />}
              {notifyPerm === 'granted' ? t.today.notifyOn : t.today.notify}
            </button>
          )}
        </section>
        </div>
        <div className="today__col today__col--b">
        {/* why, in numbers */}
        <section className="plate panel" aria-labelledby="contrib-h">
          <h2 id="contrib-h" className="panel__h">
            {t.today.contrib}
          </h2>
          {day.reasons.length ? <ContributionBars items={day.reasons} t={t} /> : <p className="muted">{t.today.whyCalm}</p>}
          <p className="panel__foot small muted num">
            {fmt(t.bucket.released, { n: perMinute.toFixed(1).replace('.', lang === 'en' ? '.' : ',') })}
          </p>
        </section>

        {/* 4 · THE REST OF THE DAY */}
        <section className="plate panel events" aria-labelledby="events-h">
          <h2 id="events-h" className="panel__h">
            {t.today.events}
          </h2>
          {events.length ? (
            <ol className="feed">
              {events.map((e, i) => (
                <li key={i} className={`feed__item feed__item--${e.kind}`}>
                  <span className="feed__time num">{fmtTime(e.t)}</span>
                  <span className="feed__text">
                    {e.kind === 'place' && fmt(t.today.entered, { place: placeName(e.place!), db: e.db! })}
                    {e.kind === 'warning' && fmt(t.today.warningSent, { lvl: e.level! })}
                    {e.kind === 'peak' && fmt(t.today.peak, { lvl: e.level! })}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">{t.today.noEvents}</p>
          )}
        </section>

        </div>
      </div>
    </div>
  );
}

interface DayEvent {
  t: number;
  kind: 'place' | 'warning' | 'peak';
  place?: PlaceKind;
  db?: number;
  level?: number;
}

function buildEvents(
  series: ReturnType<typeof useDay>['series'],
  cursor: number,
  crossings: number[],
  mode: 'demo' | 'live',
): DayEvent[] {
  if (mode === 'live' || !series.length) return [];
  const out: DayEvent[] = [];
  let peak = { i: -1, level: 0 };
  for (let i = 0; i <= cursor; i++) {
    const s = series[i].sample;
    if (i === 0 || series[i - 1].sample.place !== s.place) {
      // average noise over the next 10 minutes describes the place better than one reading
      const win = series.slice(i, Math.min(series.length, i + 10));
      const db = Math.round(win.reduce((a, b) => a + (b.sample.noiseDb ?? 0), 0) / win.length);
      out.push({ t: s.t, kind: 'place', place: s.place, db });
    }
    if (series[i].level > peak.level) peak = { i, level: series[i].level };
  }
  for (const c of crossings) if (c <= cursor) out.push({ t: series[c].t, kind: 'warning', level: Math.round(series[c].level) });
  // only report the peak once it is behind us
  if (peak.i >= 0 && peak.level >= WARN_LEVEL && cursor - peak.i > 3)
    out.push({ t: series[peak.i].t, kind: 'peak', level: Math.round(peak.level) });
  return out.sort((a, b) => b.t - a.t);
}

/** Which signals the estimate is built on. Missing ones are named, never filled in. */
function QualityPanel() {
  const { t, profile, lang } = useStore();
  const { quality: q } = useDay();
  if (!q) return null;
  const x = t.x.quality;
  return (
    <section className="plate panel" aria-labelledby="q-h">
      <h2 id="q-h" className="panel__h">
        {x.title}: {x.level[q.level]}
      </h2>
      <dl className="quality">
        {(['hr', 'hrv', 'noise', 'context'] as const).map((k) => (
          <div key={k} className={`quality__row quality__row--${q[k] === 'ok' ? 'ok' : q[k] === 'manual' ? 'part' : 'off'}`}>
            <dt>{x[k]}</dt>
            <dd>{(k === 'context' && x.contextStatus[q[k]]) || x.status[q[k]]}</dd>
          </div>
        ))}
      </dl>
      {q.level !== 'good' && (
        <p className="small">{{ru:'Проверь подключение датчика и доступ к микрофону. Пропуск сигнала не означает снижение нагрузки.',kk:'Датчик байланысы мен микрофон рұқсатын тексеріңіз. Сигнал жоғалса, жүктеме азайды деген сөз емес.',en:'Check sensor connection and microphone permissions. Missing signals do not imply recovery.'}[lang]}</p>
      )}
      {(!profile.hrNorm || !profile.rmssdNorm) && (
        <p className="small muted">
          <Link to="/app/settings">{t.x.live.setNorms}</Link>
        </p>
      )}
    </section>
  );
}
