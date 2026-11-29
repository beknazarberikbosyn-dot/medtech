import type { BucketState } from '../lib/bucket';

interface Props {
  level: number;
  state: BucketState;
  /** points per minute released by decay — drives the rising heat lines */
  released: number;
  label: string;
  className?: string;
}

const TOP = 78;
const BOTTOM = 228;
const H = BOTTOM - TOP;
const yAt = (lvl: number) => BOTTOM - (lvl / 100) * H;

/**
 * The bucket as a vessel under a double roof (after Kéré's Gando school):
 * load fills the vessel; what decay releases rises through the gap under the
 * lifted roof. More release = more, faster heat lines.
 */
export function Vessel({ level, state, released, label, className }: Props) {
  const lines = released > 2 ? 5 : released > 0.8 ? 4 : released > 0.25 ? 3 : released > 0.05 ? 2 : 0;
  const dur = released > 2 ? 1.6 : released > 0.8 ? 2.2 : 3;
  const shift = (1 - Math.min(100, Math.max(0, level)) / 100) * H;
  return (
    <svg
      className={`vessel vessel--${state} ${className ?? ''}`}
      viewBox="0 0 220 244"
      role="img"
      aria-label={label}
      style={{ ['--heat-dur' as string]: `${dur}s` }}
    >
      <defs>
        <clipPath id="vessel-body">
          <path d="M34 78 H186 L170 216 Q168 228 156 228 H64 Q52 228 50 216 Z" />
        </clipPath>
      </defs>

      {/* lifted roof */}
      <path className="vessel__roof" d="M14 44 Q110 22 206 44" />
      <path className="vessel__roof-post" d="M44 39 V70 M176 39 V70" />

      {/* heat leaving through the gap */}
      <g className="vessel__heat" aria-hidden="true">
        {Array.from({ length: lines }).map((_, i) => (
          <path
            key={i}
            d={`M${70 + i * 20} 66 q -4 -6 0 -12 q 4 -6 0 -12`}
            style={{ animationDelay: `${(i * dur) / lines}s` }}
          />
        ))}
      </g>

      {/* contents */}
      <g clipPath="url(#vessel-body)">
        <rect className="vessel__well" x="0" y={TOP} width="220" height={H} />
        <g className="vessel__fill" style={{ transform: `translateY(${shift}px)` }}>
          <rect x="0" y={TOP} width="220" height={H + 4} />
          <path className="vessel__surface" d={`M0 ${TOP} H220`} />
        </g>
      </g>

      {/* thresholds */}
      <g className="vessel__marks" aria-hidden="true">
        <path d={`M188 ${yAt(70)} h14`} />
        <text x="206" y={yAt(70) + 4}>70</text>
        <path d={`M188 ${yAt(85)} h14`} className="vessel__mark--over" />
        <text x="206" y={yAt(85) + 4}>85</text>
      </g>

      <path className="vessel__body" d="M34 78 H186 L170 216 Q168 228 156 228 H64 Q52 228 50 216 Z" />
      <path className="vessel__rim" d="M26 78 H194" />
    </svg>
  );
}
