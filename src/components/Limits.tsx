import { useStore } from '../state/store';

/** What the number means and what it does not. Shown wherever the level is shown. */
export function Limits() {
  const { t } = useStore();
  return (
    <p className="limits small muted">
      {t.x.method} {t.x.limits}
    </p>
  );
}
