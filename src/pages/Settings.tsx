import { useStore } from '../state/store';
import { DEFAULT_WEIGHTS, FACTORS } from '../lib/bucket';
import { LangSwitch } from '../components/LangSwitch';
import { toast } from '../components/Toast';
import type { ChildProfile } from '../lib/types';

export default function Settings() {
  const s = useStore();
  const { t, profile, setProfile } = s;

  const num = (k: keyof ChildProfile, min: number, max: number, step = 1) => (
    <input
      className="input num"
      type="number"
      min={min}
      max={max}
      step={step}
      value={profile[k] as number}
      onChange={(e) => {
        const v = Number(e.target.value);
        if (!Number.isNaN(v)) setProfile({ [k]: Math.max(min, Math.min(max, v)) } as Partial<ChildProfile>);
      }}
    />
  );

  const exportJson = () => {
    const data = {
      profile: s.profile,
      weights: s.weights,
      episodes: s.episodes,
      warnings: s.warnings,
      userPlaces: s.userPlaces,
      exportedAt: new Date().toISOString(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tynysh-data.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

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
          <input type="checkbox" checked={profile.unusualSchedule} onChange={(e) => setProfile({ unusualSchedule: e.target.checked })} />
          {t.settings.unusual}
        </label>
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
        <ul className="weights">
          {FACTORS.map((k) => (
            <li key={k} className="weights__row">
              <span>{t.factor[k]}</span>
              <span className="weights__track" aria-hidden="true">
                <span className="weights__mid" />
                <span
                  className={`weights__bar ${s.weights[k] >= 1 ? 'is-up' : 'is-down'}`}
                  style={{
                    left: s.weights[k] >= 1 ? '50%' : `${50 - (1 - s.weights[k]) * 50}%`,
                    width: `${Math.abs(s.weights[k] - 1) * 50}%`,
                  }}
                />
              </span>
              <span className="num weights__v">{s.weights[k].toFixed(2)}</span>
            </li>
          ))}
        </ul>
        <button
          className="btn btn--sm"
          onClick={() => {
            s.setWeights(DEFAULT_WEIGHTS, true);
            toast(t.common.saved);
          }}
        >
          {t.settings.resetWeights}
        </button>
      </section>

      <section className="plate panel" aria-labelledby="s-data">
        <h2 id="s-data" className="panel__h">
          {t.settings.data}
        </h2>
        <p className="small muted">{t.settings.dataLead}</p>
        <div className="field">
          <span className="field-label">{t.lang.label}</span>
          <LangSwitch />
        </div>
        <div className="row-actions">
          <button className="btn" onClick={exportJson}>
            {t.settings.export}
          </button>
          <button
            className="btn btn--ghost"
            onClick={() => {
              if (window.confirm(t.settings.confirmReset)) {
                s.reset();
                toast(t.common.saved);
              }
            }}
          >
            {t.settings.reset}
          </button>
        </div>
      </section>
    </div>
  );
}
