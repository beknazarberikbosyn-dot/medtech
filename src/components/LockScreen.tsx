import { useState } from 'react';
import { useStore } from '../state/store';

export function LockScreen() {
  const { t, unlock, deleteReal } = useStore();
  const [pin, setPin] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'wrong'>('idle');
  return (
    <div className="page page--narrow">
      <form
        className="plate panel lockscreen"
        onSubmit={async (e) => {
          e.preventDefault();
          setState('busy');
          if (!(await unlock(pin))) {
            setState('wrong');
            setPin('');
          }
        }}
      >
        <h1 className="page-h">{t.x.lock.title}</h1>
        <p className="muted">{t.x.lock.lead}</p>
        <label className="field">
          <span>{t.x.lock.pin}</span>
          <input className="input" type="password" autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} required aria-describedby="lock-s" />
        </label>
        <p id="lock-s" className="small" role="alert">
          {state === 'wrong' ? t.x.lock.wrong : ''}
        </p>
        <button className="btn btn--primary" disabled={state === 'busy'}>
          {state === 'busy' ? t.x.lock.busy : t.x.lock.open}
        </button>
        <p className="small muted">{t.x.lock.forgot}</p>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            if (window.confirm(t.x.settings.confirmDelete)) deleteReal();
          }}
        >
          {t.x.settings.deleteAll}
        </button>
      </form>
    </div>
  );
}
