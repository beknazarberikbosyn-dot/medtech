import { useStore } from '../state/store';
import { WeightRows } from '../components/Weights';
import { PrivacyPanel } from '../components/PrivacyPanel';
import { LangSwitch } from '../components/LangSwitch';
import { toast } from '../components/Toast';
import { useEffect, useState } from 'react';

export default function Settings() {
  const s = useStore();
  const { t, profile, setProfile } = s;

  const now = s.profileNow;
  const num = (k: 'age' | 'hrNorm' | 'rmssdNorm' | 'sleepNorm' | 'sleepLastNight', min: number, max: number, step = 1) => (
    <NumField value={k === 'sleepLastNight' ? now[k] : profile[k]} min={min} max={max} step={step} empty={t.x.settings.notSet} onChange={(v) => setProfile({ [k]: v })} />
  );

  return (
    <div className="page page--narrow settings">
      <h1 className="page-h">{t.settings.title}</h1>

      <section className="plate panel" aria-labelledby="s-child">
        <h2 id="s-child" className="panel__h">
          {t.settings.child}
        </h2>
        <div className="form-grid">
          <label className="field">
            <span>{t.settings.name}</span>
            <input className="input" value={profile.name} onChange={(e) => setProfile({ name: e.target.value })} />
          </label>
          <label className="field">
            <span>{t.settings.age}</span>
            {num('age', 3, 18)}
          </label>
          <label className="field">
            <span>{t.settings.hrNorm}</span>
            {num('hrNorm', 50, 140)}
          </label>
          <label className="field">
            <span>{t.settings.rmssdNorm}</span>
            {num('rmssdNorm', 10, 150)}
          </label>
          <label className="field">
            <span>{t.settings.sleepNorm}</span>
            {num('sleepNorm', 6, 13, 0.5)}
          </label>
          <label className="field">
            <span>{t.settings.sleepLast}</span>
            {num('sleepLastNight', 0, 14, 0.1)}
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={now.unusualSchedule} onChange={(e) => setProfile({ unusualSchedule: e.target.checked })} />
          {t.settings.unusual}
        </label>
        {s.space === 'real' && (
          <p className="small muted">
            {t.x.settings.dayFacts} {t.x.settings.normsHint}
          </p>
        )}
      </section>

      <section className="plate panel" aria-labelledby="s-parent">
        <h2 id="s-parent" className="panel__h">
          {t.settings.parent}
        </h2>
        <div className="form-grid">
          <label className="field">
            <span>{t.settings.parentName}</span>
            <input className="input" value={profile.parentName} onChange={(e) => setProfile({ parentName: e.target.value })} />
          </label>
          <label className="field">
            <span>{t.settings.parentPhone}</span>
            <input
              className="input num"
              type="tel"
              inputMode="tel"
              value={profile.parentPhone}
              onChange={(e) => setProfile({ parentPhone: e.target.value })}
            />
          </label>
        </div>
        <fieldset className="epform__set">
          <legend className="field-label">{t.settings.parentRole}</legend>
          <div className="seg">
            {(['mom', 'dad', 'parent'] as const).map((r) => (
              <button key={r} type="button" aria-pressed={profile.parentRole === r} onClick={() => setProfile({ parentRole: r })}>
                {t.settings.roles[r]}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="plate panel" aria-labelledby="s-w">
        <h2 id="s-w" className="panel__h">
          {t.settings.weights}
        </h2>
        <WeightRows weights={s.weights} t={t} />
        <button
          className="btn btn--sm"
          onClick={() => {
            s.restoreWeights(null);
            toast(t.common.saved);
          }}
        >
          {t.x.journal.base}: {t.x.journal.restore}
        </button>
      </section>

      <section className="plate panel" aria-labelledby="s-data">
        <h2 id="s-data" className="panel__h">
          {t.settings.data}
        </h2>
        <div className="field">
          <span className="field-label">{t.lang.label}</span>
          <LangSwitch />
        </div>
        {s.space === 'demo' && (
          <div className="row-actions">
            <button
              className="btn btn--ghost"
              onClick={() => {
                s.resetDemo();
                toast(t.common.saved);
              }}
            >
              {t.x.settings.resetDemo}
            </button>
          </div>
        )}
      </section>

      <PrivacyPanel />
    </div>
  );
}

/** Keeps what is being typed and saves only a whole valid number. Empty = "not set" (0). */
function NumField(p: { value: number; min: number; max: number; step: number; empty: string; onChange: (v: number) => void }) {
  const [text, setText] = useState(p.value ? String(p.value) : '');
  useEffect(() => setText(p.value ? String(p.value) : ''), [p.value]);
  return (
    <input
      className="input num"
      type="number"
      min={p.min}
      max={p.max}
      step={p.step}
      value={text}
      placeholder={p.empty}
      onChange={(e) => {
        setText(e.target.value);
        const v = Number(e.target.value);
        if (e.target.value === '') p.onChange(0);
        else if (v >= p.min && v <= p.max) p.onChange(v);
      }}
      onBlur={() => setText(p.value ? String(p.value) : '')}
    />
  );
}
