import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../state/store';
import { useDay } from '../state/day';
import { FACTORS } from '../lib/bucket';
import { featureVector, negativeWindows, positivesFrom, retrain, type Features } from '../lib/model';
import type { Episode, HelpId, TriggerId } from '../lib/types';
import { dateFmt, fmt } from '../i18n';
import { toast } from '../components/Toast';

const TRIGGERS: TriggerId[] = ['noise', 'crowd', 'light', 'sleep', 'schedule', 'hunger', 'touch', 'transition'];
const HELPS: HelpId[] = ['quiet', 'headphones', 'pressure', 'water', 'favorite', 'leave', 'breathing'];

function localInputValue(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

/** When no sensor window exists, approximate the pre-onset features from the parent's tags. */
function featuresFromTriggers(tr: TriggerId[]): Features {
  const has = (x: TriggerId) => tr.includes(x);
  return {
    hr: 0.18,
    hrv: 0.3,
    noise: has('noise') ? 1.1 : 0.2,
    context: has('crowd') || has('light') ? 0.8 : 0.1,
    sleep: has('sleep') ? 0.28 : 0.08,
    schedule: has('schedule') || has('transition') ? 1 : 0,
  };
}

export default function Journal() {
  const { t, lang, episodes, addEpisode, removeEpisode, weights, setWeights, profile, warnings, updateWarning } = useStore();
  const day = useDay();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.get('new') === '1');

  const [start, setStart] = useState(() => localInputValue(new Date()));
  const [duration, setDuration] = useState(20);
  const [triggers, setTriggers] = useState<TriggerId[]>([]);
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
        if (day.facts.sleepHours < day.facts.sleepNorm - 1) pre.push('sleep');
        setTriggers(pre);
      }
      setWarned(day.warning);
    }
    // run once per ?new=1 visit
  }, [params]);

  const sorted = useMemo(() => [...episodes].sort((a, b) => b.start.localeCompare(a.start)), [episodes]);

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const save = () => {
    const fromSensors = day.mode === 'demo' && day.series.length && day.cursor > 30;
    const features = fromSensors ? featureVector(day.series, day.cursor, profile) : featuresFromTriggers(triggers);
    const ep: Episode = {
      id: `ep-${Date.now()}`,
      start: new Date(start).toISOString(),
      durationMin: duration,
      triggers,
      helped,
      warned,
      bucketAtStart: day.current ? Math.round(day.current.level) : undefined,
      features,
      note: note.trim() || undefined,
    };
    addEpisode(ep);

    // the most recent open warning within 60 min is now known to be followed by an episode
    const startMs = new Date(start).getTime();
    const w = [...warnings]
      .reverse()
      .find((x) => x.followedByEpisode === null && startMs - new Date(x.at).getTime() < 60 * 60000 && startMs >= new Date(x.at).getTime() - 5 * 60000);
    if (w) updateWarning(w.id, { followedByEpisode: true });

    // retrain the personal model
    if (day.series.length) {
      const res = retrain(weights, positivesFrom([...episodes, ep]), negativeWindows(day.series, profile));
      setWeights(res.weights);
      toast(fmt(t.journal.retrained, { n: res.samples }));
    } else {
      toast(t.common.saved);
    }
    setOpen(false);
    setParams({});
    setTriggers([]);
    setHelped([]);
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
                    <button type="button" key={x} className="chip" aria-pressed={helped.includes(x)} onClick={() => setHelped(toggle(helped, x))}>
                      {t.helpedOpt[x]}
                    </button>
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
        </div>

        <aside className="plate panel journal__model" aria-labelledby="model-h">
          <h2 id="model-h" className="panel__h">
            {t.journal.model}
          </h2>
          <p className="small muted">{t.journal.modelLead}</p>
          <ul className="weights">
            {FACTORS.map((k) => (
              <li key={k} className="weights__row">
                <span>{t.factor[k]}</span>
                <span className="weights__track" aria-hidden="true">
                  <span className="weights__mid" />
                  <span
                    className={`weights__bar ${weights[k] >= 1 ? 'is-up' : 'is-down'}`}
                    style={{
                      left: weights[k] >= 1 ? '50%' : `${50 - (1 - weights[k]) * 50}%`,
                      width: `${Math.abs(weights[k] - 1) * 50}%`,
                    }}
                  />
                </span>
                <span className="num weights__v">{weights[k].toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
