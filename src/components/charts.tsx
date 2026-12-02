import { useMemo, useRef, useState } from 'react';

/* ------------------------------------------------------------------ */
/* Area chart with hover crosshair + tooltip                          */
/* ------------------------------------------------------------------ */
export function AreaChart({ data, labels, height = 190, color = '#A3E635', valueFormat, xFormat }: {
  data: number[]; labels?: string[]; height?: number; color?: string;
  valueFormat?: (v: number) => string; xFormat?: (i: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const W = 600, H = 200, PAD = 8;

  const { min, max, pts } = useMemo(() => {
    const mn = Math.min(...data), mx = Math.max(...data);
    const span = mx - mn || 1;
    const points = data.map((v, i) => {
      const x = PAD + (i / Math.max(1, data.length - 1)) * (W - PAD * 2);
      const y = H - PAD - ((v - mn) / span) * (H - PAD * 2.4);
      return { x, y, v };
    });
    return { min: mn, max: mx, pts: points };
  }, [data]);

  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1].x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`;
  const gid = useMemo(() => `ag-${Math.random().toString(36).slice(2, 8)}`, []);

  const onMove = (e: React.MouseEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = (e.clientX - rect.left) / rect.width;
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1))));
    setHover(idx);
  };

  const hv = hover !== null ? pts[hover] : null;
  return (
    <div className="area-wrap" ref={wrapRef} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height, width: '100%', display: 'block' }} role="img" aria-label="Chart">
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map(f => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="chart-grid" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        {hv && (
          <>
            <line x1={hv.x} x2={hv.x} y1="0" y2={H} stroke={color} strokeOpacity="0.4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <circle cx={hv.x} cy={hv.y} r="4" fill={color} stroke="#0B0F14" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      {hv && (
        <div className="chart-tip" style={{ left: `${(hv.x / W) * 100}%`, top: `${(hv.y / H) * 100}%` }}>
          <b>{valueFormat ? valueFormat(hv.v) : hv.v.toLocaleString('en-US', { maximumFractionDigits: 4 })}</b>
          <span>{labels?.[hover ?? 0] ?? (xFormat ? xFormat(hover ?? 0) : `#${(hover ?? 0) + 1}`)}</span>
        </div>
      )}
      <div className="chart-scale">
        <span>{labels?.[0] ?? ''}</span>
        <span>{valueFormat ? valueFormat(min) : min.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
        <span>{valueFormat ? valueFormat(max) : max.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Bars({ data, color = '#3ddc97', height = 150, format }: {
  data: { label: string; value: number }[]; color?: string; height?: number; format?: (v: number) => string;
}) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="bars" style={{ height }}>
      {data.map((d, i) => (
        <div className="bar-col" key={`${d.label}-${i}`} title={`${d.label}: ${format ? format(d.value) : d.value}`}>
          <div className="bar-track">
            <div className="bar-fill" style={{ height: `${(d.value / max) * 100}%`, background: color, transitionDelay: `${i * 24}ms` }} />
          </div>
          <span className="bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Donut({ slices, size = 168, thickness = 15, centerTitle, centerValue }: {
  slices: { label: string; value: number; color: string }[];
  size?: number; thickness?: number; centerTitle?: string; centerValue?: string;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Allocation">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#233040" strokeWidth={thickness} />
        {slices.map(s => {
          const frac = s.value / total;
          const dash = `${frac * circ} ${circ}`;
          const offset = -acc * circ;
          acc += frac;
          return (
            <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color}
              strokeWidth={thickness} strokeDasharray={dash} strokeDashoffset={offset}
              strokeLinecap="butt" transform={`rotate(-90 ${size / 2} ${size / 2})`} opacity="0.92" />
          );
        })}
      </svg>
      <div className="donut-center">
        {centerValue && <b>{centerValue}</b>}
        {centerTitle && <span>{centerTitle}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Sparkline({ data, color = '#A3E635', width = 130, height = 38 }: {
  data: number[]; color?: string; width?: number; height?: number;
}) {
  const mn = Math.min(...data), mx = Math.max(...data), span = mx - mn || 1;
  const pts = data.map((v, i) => `${(i / Math.max(1, data.length - 1)) * width},${height - 3 - ((v - mn) / span) * (height - 6)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
export function ProgressRing({ pct, size = 92, stroke = 8, label, sub }: {
  pct: number; size?: number; stroke?: number; label?: string; sub?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="ring-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? 'Progress'}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#233040" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#A3E635" strokeWidth={stroke}
          strokeDasharray={`${(clamped / 100) * circ} ${circ}`} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dasharray .6s cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div className="ring-center">
        <b>{Math.round(clamped)}{label ?? '%'}</b>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function HeatStrip({ values, thresholds = [85, 95, 97.5], cellSize = 9 }: {
  values: number[]; thresholds?: number[]; cellSize?: number;
}) {
  const tone = (v: number) => v >= thresholds[2] ? '#3ddc97' : v >= thresholds[1] ? '#A3E635' : v >= thresholds[0] ? '#F59E0B' : '#EF4444';
  return (
    <div className="heat-strip" style={{ gap: 2 }}>
      {values.map((v, i) => (
        <span key={i} className="heat-cell" title={`Day ${i + 1}: ${v.toFixed(1)}%`}
          style={{ width: cellSize, height: cellSize, background: tone(v), opacity: 0.35 + (v / 100) * 0.65 }} />
      ))}
    </div>
  );
}