import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../state/store';
import { useDay } from '../state/day';
import { cleanCalm, MAX_MOVE, MIN_CALM, MIN_EPISODES, positivesFrom, trainingStage } from '../lib/model';
import type { Episode, HelpId, TriggerId } from '../lib/types';
import { dateFmt, fmt } from '../i18n';
import { Feedback } from '../components/Feedback';
import { toast } from '../components/Toast';
import { WeightRows } from '../components/Weights';

const TRIGGERS: TriggerId[] = ['noise', 'crowd', 'light', 'sleep', 'schedule', 'hunger', 'touch', 'transition'];
const HELPS: HelpId[] = ['quiet', 'headphones', 'pressure', 'water', 'favorite', 'leave', 'breathing'];

function localInputValue(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

export default function Journal() {
  const { t, lang, space, episodes, addEpisode, removeEpisode, weights, versions, warnings, calm, train, restoreWeights } = useStore();
  const day = useDay();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.get('new') === '1');

  const [start, setStart] = useState(() => localInputValue(new Date()));
  const [duration, setDuration] = useState(20);
  const [triggers, setTriggers] = useState<TriggerId[]>([]);
  const [ineffective, setIneffective] = useState<HelpId[]>([]);
  const [helped, setHelped] = useState<HelpId[]>([]);
  const [warned, setWarned] = useState(day.warning);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (params.get('new') === '1') {
      setOpen(true);
      // pre-fill from the live state of the bucket
      if (day.facts) {
        const pre: TriggerId[] = [];
        if (day.facts.loudMinutes > 10) pre.push('noise');
        if (day.facts.crowd) pre.push('crowd');
        if (day.facts.bright) pre.push('light');
        if (day.facts.sleepHours > 0 && day.facts.sleepHours < day.facts.sleepNorm - 1) pre.push('sleep');
        setTriggers(pre);
      }
      setWarned(day.warning);
    }
    // run once per ?new=1 visit
  }, [params]);

  const sorted = useMemo(() => [...episodes].sort((a, b) => b.start.localeCompare(a.start)), [episodes]);

  const recentWarnings = useMemo(() => [...warnings].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12), [warnings]);
  const nEp = positivesFrom(episodes).length;
  const nCalm = cleanCalm(calm, episodes).length;
  const stamp = (iso: string) => dateFmt(lang, new Date(iso), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const save = () => {
    const startMs = new Date(start).getTime();
    // Only what the sensors measured counts for training. The parent's tags describe
    // the episode, but turning them into sensor values would be inventing data.
    const features = day.featuresAt(startMs);
    const near = Math.abs(Date.now() - startMs) < 10 * 60_000;
    const ep: Episode = {
      id: `ep-${Date.now()}`,
      start: new Date(start).toISOString(),
      durationMin: duration,
      triggers,
      helped,
      ineffective,
      warned,
      bucketAtStart: near && day.current && !day.current.gap ? Math.round(day.current.level) : undefined,
      features,
      note: note.trim() || undefined,
      ...(space === 'demo' ? { synthetic: true } : {}),
    };
    addEpisode(ep);

    if (space === 'demo') toast(t.common.saved);
    else if (!features) toast(t.x.journal.noSensors);
    else {
      const res = train([...episodes, ep]);
      const vars = { e: res.episodes, c: res.calm, me: MIN_EPISODES, mc: MIN_CALM };
      toast(fmt(t.x.journal[res.status], vars));
    }
    setOpen(false);
    setParams({});
    setTriggers([]);
    setHelped([]);
    setIneffective([]);
    setNote('');
  };

  return (
    <div className="page journal">
      <div className="page__head">
        <div>
          <h1 className="page-h">{t.journal.title}</h1>
          <p className="muted">{t.journal.lead}</p>
        </div>
        {!open && (
          <button className="btn btn--primary" onClick={() => setOpen(true)}>
            <Plus aria-hidden="true" />
            {t.journal.new}
          </button>
        )}
      </div>

      <div className="journal__grid">
        <div className="journal__main">
          {open && (
            <form
              className="plate epform"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              aria-labelledby="epform-h"
            >
              <h2 id="epform-h" className="panel__h">
                {t.journal.new}
              </h2>
              <div className="epform__row">
                <label className="field">
                  <span>{t.journal.start}</span>
                  <input className="input num" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
                </label>
                <label className="field">
                  <span>{t.journal.duration}</span>
                  <input
                    className="input num"
                    type="number"
                    min={1}
                    max={240}
                    value={duration}
                    onChange={(e) => setDuration(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
                  />
                </label>
              </div>
              <fieldset className="epform__set">
                <legend className="field-label">{t.journal.triggers}</legend>
                <div className="chips">
                  {TRIGGERS.map((x) => (
                    <button type="button" key={x} className="chip" aria-pressed={triggers.includes(x)} onClick={() => setTriggers(toggle(triggers, x))}>
                      {t.trigger[x]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="epform__set">
                <legend className="field-label">{t.journal.helped}</legend>
                <div className="chips">
                  {HELPS.map((x) => (
                    <button type="button" key={x} className="chip" aria-pressed={helped.includes(x)} onClick={() => {
                      setIneffective(ineffective.filter(id => id !== x));
                      setHelped(toggle(helped, x));
                    }}>
                      {t.helpedOpt[x]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="epform__set">
                <legend className="field-label">{{ru:'Пробовали, но эффекта не заметили',kk:'Қолдандық, әсерін байқамадық',en:'Tried without noticeable benefit'}[lang]}</legend>
                <div className="chips">
                  {HELPS.map(x => (
                    <button type="button" key={x} className="chip" aria-pressed={ineffective.includes(x)}
                      onClick={() => {
                        setHelped(helped.filter(id => id !== x));
                        setIneffective(toggle(ineffective, x));
                      }}>{t.helpedOpt[x]}</button>
                  ))}
                </div>
              </fieldset>
              <label className="check">
                <input type="checkbox" checked={warned} onChange={(e) => setWarned(e.target.checked)} />
                {t.journal.warned}
              </label>
              <label className="field">
                <span>{t.journal.note}</span>
                <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.journal.notePh} />
              </label>
              <div className="epform__actions">
                <button type="submit" className="btn btn--primary">
                  {t.common.save}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setOpen(false);
                    setParams({});
                  }}
                >
                  {t.common.cancel}
                </button>
              </div>
            </form>
          )}

          {sorted.length ? (
            <ol className="eplist">
              {sorted.map((e) => {
                const d = new Date(e.start);
                return (
                  <li key={e.id} className="eprow">
                    <div className="eprow__when">
                      <span className="eprow__date">{dateFmt(lang, d, { day: 'numeric', month: 'short' })}</span>
                      <span className="eprow__time num">{dateFmt(lang, d, { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="eprow__body">
                      <div className="eprow__line">
                        <span className="num eprow__dur">
                          {e.durationMin} {t.common.min}
                        </span>
                        {e.triggers.map((x) => (
                          <span key={x} className="tag">
                            {t.trigger[x]}
                          </span>
                        ))}
                      </div>
                      <div className="eprow__line small muted">
                        {e.helped.map((h) => t.helpedOpt[h]).join(' · ')}
                        {e.bucketAtStart !== undefined && <span className="num"> · {fmt(t.journal.bucketAt, { n: e.bucketAtStart })}</span>}
                      </div>
                      {e.note && <p className="eprow__note">{e.note}</p>}
                    </div>
                    <div className="eprow__end">
                      {e.warned && <span className="tag tag--calm">{t.journal.warnedTag}</span>}
                      {e.synthetic && <span className="tag tag--synthetic">{t.common.synthetic}</span>}
                      <button
                        className="iconbtn"
                        aria-label={t.common.delete}
                        onClick={() => {
                          if (window.confirm(t.journal.confirmDelete)) removeEpisode(e.id);
                        }}
                      >
                        <Trash2 strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="muted empty">{t.journal.empty}</p>
          )}

          {recentWarnings.length > 0 && (
            <section className="warnlog" aria-labelledby="wl-h">
              <h2 id="wl-h" className="panel__h">
                {t.x.journal.warnings}
              </h2>
              <p className="small muted">{t.x.journal.warningsLead}</p>
              <ul>
                {recentWarnings.map((w) => (
                  <li key={w.id}>
                    <p className="small num">
                      {stamp(w.at)} · {fmt(t.x.journal.level, { n: w.level })}
                    </p>
                    <Feedback w={w} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="plate panel journal__model" aria-labelledby="model-h">
          <h2 id="model-h" className="panel__h">
            {t.journal.model}
          </h2>
          <p className="small muted">{t.journal.modelLead}</p>
          {space === 'demo' ? (
            <p className="small">{t.x.journal.demoModel}</p>
          ) : (
            <>
              <p className="small">
                <strong>{t.x.journal.stage[trainingStage(nEp, nCalm)]}</strong>
              </p>
              <p className="small muted num">{fmt(t.x.journal.progress, { e: nEp, me: MIN_EPISODES, c: nCalm, mc: MIN_CALM })}</p>
            </>
          )}
          <WeightRows weights={weights} t={t} />
          <p className="small muted">{fmt(t.x.journal.guard, { m: MAX_MOVE })}</p>
          {versions.length > 0 && (
            <>
              <h3 className="panel__h panel__h--sub">{t.x.journal.versions}</h3>
              <ul className="versions">
                {[...versions].reverse().map((v, i) => (
                  <li key={v.at}>
                    <span className="small num">{fmt(t.x.journal.version, { date: stamp(v.at), e: v.episodes, q: Math.round(v.heldOut * 100) })}</span>
                    {i === 0 ? (
                      <span className="tag">{t.x.journal.now}</span>
                    ) : (
                      <button type="button" className="btn btn--sm" onClick={() => restoreWeights(v)}>
                        {t.x.journal.restore}
                      </button>
                    )}
                  </li>
                ))}
                <li>
                  <span className="small">{t.x.journal.base}</span>
                  <button type="button" className="btn btn--sm" onClick={() => restoreWeights(null)}>
                    {t.x.journal.restore}
                  </button>
                </li>
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
