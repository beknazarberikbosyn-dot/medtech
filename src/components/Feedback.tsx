import { useStore } from '../state/store';
import type { WarningRecord } from '../lib/types';

/** Three independent marks. They say what happened, not what was "prevented". */
export function Feedback({ w }: { w: WarningRecord }) {
  const { t, updateWarning } = useStore();
  const f = t.x.feedback;
  return (
    <div className="chips" role="group" aria-label={f.title}>
      <button type="button" className="chip" aria-pressed={Boolean(w.acted)} onClick={() => updateWarning(w.id, { acted: !w.acted })}>
        {f.acted}
      </button>
      <button type="button" className="chip" aria-pressed={Boolean(w.useful)} onClick={() => updateWarning(w.id, { useful: !w.useful, ...(w.useful ? {} : { falseAlarm: false }) })}>
        {f.useful}
      </button>
      <button type="button" className="chip" aria-pressed={Boolean(w.falseAlarm)} onClick={() => updateWarning(w.id, { falseAlarm: !w.falseAlarm, ...(w.falseAlarm ? {} : { useful: false }) })}>
        {f.falseAlarm}
      </button>
    </div>
  );
}
