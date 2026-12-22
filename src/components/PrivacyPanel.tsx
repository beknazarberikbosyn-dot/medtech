import { useState } from 'react';
import { useStore } from '../state/store';
import { fmt } from '../i18n';
import { exportData, type ExportChoice } from '../lib/persist';
import { canSeal, MIN_PIN } from '../lib/vault';
import { toast } from './Toast';

/** PIN, retention, export and deletion of the real child's data. */
export function PrivacyPanel() {
  const s = useStore();
  const { t } = s;
  const x = t.x.settings;
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<ExportChoice>({ episodes: true, warnings: true, norms: false, personal: false });
  const problem = pin && pin.length < MIN_PIN ? x.pinShort : again && again !== pin ? x.pinDiffer : '';

  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportData(s, s.space, pick), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `tynysh-${s.space === 'demo' ? 'demo-synthetic' : 'data'}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <section className="plate panel privacy" aria-labelledby="s-priv">
      <h2 id="s-priv" className="panel__h">
        {x.privacy}
      </h2>
      <p className="small muted">{x.stores}</p>

      {s.space === 'real' && (
        <>
          <h3 className="panel__h panel__h--sub">{x.pin}</h3>
          <p className="small muted">{x.pinLead}</p>
          {s.lock === 'open' ? (
            <>
              <p className="small">{x.pinOn}</p>
              <div className="row-actions">
                <button className="btn" onClick={s.lockNow}>
                  {x.lockNow}
                </button>
                <button className="btn btn--ghost" onClick={s.removePin}>
                  {x.pinOff}
                </button>
              </div>
            </>
          ) : canSeal() ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (pin.length < MIN_PIN || pin !== again) return;
                setBusy(true);
                await s.setPin(pin);
                setBusy(false);
                setPin('');
                setAgain('');
                toast(t.common.saved);
              }}
            >
              <div className="form-grid">
                <label className="field">
                  <span>{fmt(x.pinNew, { n: MIN_PIN })}</span>
                  <input className="input" type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} />
                </label>
                <label className="field">
                  <span>{x.pinRepeat}</span>
                  <input className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
                </label>
              </div>
              <p className="small" role="alert">
                {problem}
              </p>
              <button className="btn" disabled={busy || pin.length < MIN_PIN || pin !== again}>
                {x.pinSet}
              </button>
            </form>
          ) : (
            <p className="small">{x.pinNone}</p>
          )}
          <p className="small muted">{x.sos}</p>

          <label className="field">
            <span>{x.keep}</span>
            <select className="input" value={s.keepDays} onChange={(e) => s.setKeepDays(Number(e.target.value))}>
              <option value={0}>{x.keepAll}</option>
              {[90, 180, 365].map((n) => (
                <option key={n} value={n}>
                  {fmt(x.keepN, { n })}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      <h3 className="panel__h panel__h--sub">{x.exportTitle}</h3>
      <p className="small muted">{x.exportLead}</p>
      <div className="privacy__pick">
        {(['episodes', 'warnings', 'norms', 'personal'] as const).map((k) => (
          <label key={k} className="check">
            <input type="checkbox" checked={pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.checked })} />
            {x.ex[k]}
          </label>
        ))}
      </div>
      <div className="row-actions">
        <button className="btn" onClick={save} disabled={!Object.values(pick).some(Boolean)}>
          {x.exportTitle}
        </button>
        {s.space === 'real' && (
          <button
            className="btn btn--ghost"
            onClick={() => {
              if (!window.confirm(x.confirmDelete)) return;
              s.deleteReal();
              toast(x.deleted);
            }}
          >
            {x.deleteAll}
          </button>
        )}
      </div>
    </section>
  );
}
