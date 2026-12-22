import { FACTORS } from '../lib/bucket';
import type { Weights } from '../lib/types';
import type { Dict } from '../i18n';

export function WeightRows({ weights, t }: { weights: Weights; t: Dict }) {
  return (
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
  );
}
