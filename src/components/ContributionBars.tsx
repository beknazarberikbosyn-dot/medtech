import type { Explanation } from '../lib/bucket';
import type { Dict } from '../i18n';

export function ContributionBars({ items, t }: { items: Explanation[]; t: Dict }) {
  if (!items.length) return null;
  return (
    <ul className="bars">
      {items.map((e) => (
        <li key={e.factor} className="bars__row">
          <span className="bars__name">{t.factor[e.factor]}</span>
          <span className="bars__track" aria-hidden="true">
            <span className={`bars__fill bars__fill--${e.factor}`} style={{ transform: `scaleX(${Math.max(0.02, e.share)})` }} />
          </span>
          <span className="bars__val num">{Math.round(e.share * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}
