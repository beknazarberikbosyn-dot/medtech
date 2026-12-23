import { useMemo } from 'react';
import { fmtTime, WARN_LEVEL } from '../lib/bucket';
import type { BucketPoint } from '../lib/types';

interface Props {
  series: BucketPoint[];
  cursor: number;
  crossings: number[];
  onScrub?: (i: number) => void;
  label: string;
  /** render on the indigo cloth */
  onCloth?: boolean;
  height?: number;
}

const W = 1000;

/** The day's bucket curve with the warning line; doubles as the playback scrubber. */
export function DayCurve({ series, cursor, crossings, onScrub, label, onCloth, height = 120 }: Props) {
  const H = height;
  const pad = 6;
  // x follows the clock, not the number of points: live points are not evenly spaced
  const t0 = series[0]?.t ?? 0;
  const span = Math.max(1e-6, (series[series.length - 1]?.t ?? 1) - t0);
  const xAt = (i: number) => (((series[i]?.t ?? t0) - t0) / span) * W;
  const path = useMemo(() => {
    if (series.length < 2) return { area: '', line: '' };
    const pts = series.map((b) => [((b.t - t0) / span) * W, pad + (1 - b.level / 100) * (H - pad * 2)] as const);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    return { line, area: `${line} L${W} ${H} L0 ${H} Z` };
  }, [series, H, t0, span]);

  if (series.length < 2) return null;
  const cx = xAt(cursor);
  const wy = pad + (1 - WARN_LEVEL / 100) * (H - pad * 2);
  const hours = [];
  for (let h = Math.ceil(series[0].t / 60); h * 60 <= series[series.length - 1].t; h += 2) hours.push(h);

  return (
    <div className={`curve ${onCloth ? 'curve--cloth' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H + 22}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id={`past-${onCloth ? 'c' : 'g'}`}>
            <rect x="0" y="0" width={cx} height={H} />
          </clipPath>
        </defs>
        <path className="curve__area curve__area--future" d={path.area} />
        <path className="curve__area" d={path.area} clipPath={`url(#past-${onCloth ? 'c' : 'g'})`} />
        <g className="curve__trace">
          <path className="curve__line" d={path.line} clipPath={`url(#past-${onCloth ? 'c' : 'g'})`} vectorEffect="non-scaling-stroke" />
        </g>
        <path className="curve__warn" d={`M0 ${wy} H${W}`} vectorEffect="non-scaling-stroke" />
        {crossings.map((i) => (
          <circle key={i} className="curve__dot" cx={xAt(i)} cy={wy} r="5" vectorEffect="non-scaling-stroke" />
        ))}
        <path className="curve__cursor" d={`M${cx} 0 V${H}`} vectorEffect="non-scaling-stroke" />
        {series[cursor] && (
          <circle className="curve__sample" cx={cx} r="4"
            cy={pad + (1 - series[cursor].level / 100) * (H - pad * 2)}
            vectorEffect="non-scaling-stroke" />
        )}
        {hours.map((h) => {
          const i = series.findIndex((b) => b.t >= h * 60);
          return (
            <text key={h} className="curve__hour" x={xAt(i)} y={H + 17} textAnchor="middle">
              {String(h % 24).padStart(2, '0')}
            </text>
          );
        })}
      </svg>
      {onScrub && (
        <input
          type="range"
          className="curve__range"
          min={0}
          max={series.length - 1}
          value={cursor}
          onChange={(e) => onScrub(Number(e.target.value))}
          aria-label={label}
          aria-valuetext={`${fmtTime(series[cursor]?.t ?? 0)} · ${Math.round(series[cursor]?.level ?? 0)}/100`}
        />
      )}
    </div>
  );
}
