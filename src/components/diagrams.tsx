// Responsive diagrams built from real layout primitives rather than one fixed
// SVG canvas, so they reflow on a phone instead of scrolling sideways.
// Every stage carries an explicit tone: nothing is drawn as live unless it is.
import type { ReactNode } from 'react';
import { ArrowRight, CircleSlash2, Radio } from 'lucide-react';
import type { PricePoint } from '../engine/live';

export type StageTone = 'live' | 'pending' | 'designed';

export interface Stage {
  icon: ReactNode;
  title: string;
  sub: string;
  tone: StageTone;
  tag?: string;
}

const TONE_LABEL: Record<StageTone, string> = {
  live: 'Live today',
  pending: 'Pending',
  designed: 'Designed',
};

/** Horizontal on desktop, vertical on mobile. Connectors animate only when live. */
export function FlowRail({ stages, caption, label }: { stages: Stage[]; caption?: ReactNode; label: string }) {
  return (
    <figure className="sh-rail-figure">
      <ol className="sh-rail" aria-label={label}>
        {stages.map((s, i) => (
          <li className="sh-rail-item" data-tone={s.tone} key={s.title}>
            <div className="sh-rail-card">
              <span className="sh-rail-icon" aria-hidden="true">{s.icon}</span>
              <b>{s.title}</b>
              <p>{s.sub}</p>
              <span className={`sh-rail-tag ${s.tone}`}>
                {s.tone === 'live' && <Radio size={10} aria-hidden="true" />}
                {s.tone === 'pending' && <CircleSlash2 size={10} aria-hidden="true" />}
                {s.tag ?? TONE_LABEL[s.tone]}
              </span>
            </div>
            {i < stages.length - 1 && (
              <span className="sh-rail-link" data-tone={s.tone} aria-hidden="true">
                <ArrowRight size={14} className="sh-rail-arrow" />
              </span>
            )}
          </li>
        ))}
      </ol>
      {caption && <figcaption className="sh-figure-cap">{caption}</figcaption>}
    </figure>
  );
}

export interface ProvenanceRow {
  source: string;
  feeds: string;
  cadence: string;
  icon: ReactNode;
}

/** "Where every number comes from" — three columns of real, attributable sources. */
export function ProvenanceDiagram({ rows, out }: { rows: ProvenanceRow[]; out: string }) {
  return (
    <div className="sh-prov">
      <div className="sh-prov-sources">
        {rows.map(r => (
          <div className="sh-prov-src" key={r.source}>
            <span className="sh-prov-icon" aria-hidden="true">{r.icon}</span>
            <div>
              <b>{r.source}</b>
              <p>{r.feeds}</p>
              <span className="sh-prov-meta">{r.cadence}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="sh-prov-bridge" aria-hidden="true">
        <span className="sh-prov-line" />
        <span className="sh-prov-pulse" />
        <span className="sh-prov-label">user's browser · no server rewrite</span>
      </div>
      <div className="sh-prov-out">
        <span className="sh-prov-out-tag">Rendered surface</span>
        <b>{out}</b>
        <p>
          Values are shown with their source and fetch time. A failed feed renders an error
          state with retry — never a substituted number.
        </p>
      </div>
    </div>
  );
}

export interface Layer {
  name: string;
  detail: string;
  items: string[];
  tone?: StageTone;
}

/** Stack diagram: feed layer → domain layer → persistence → surfaces. */
export function StackDiagram({ layers }: { layers: Layer[] }) {
  return (
    <ol className="sh-stack" aria-label="Platform layers">
      {layers.map((l, i) => (
        <li className="sh-stack-row" data-tone={l.tone ?? 'live'} key={l.name}>
          <div className="sh-stack-head">
            <span className="sh-stack-index">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <b>{l.name}</b>
              <p>{l.detail}</p>
            </div>
            <span className={`sh-rail-tag ${l.tone ?? 'live'}`}>{TONE_LABEL[l.tone ?? 'live']}</span>
          </div>
          <ul className="sh-stack-items">
            {l.items.map(it => (
              <li key={it}>{it}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Live LTC price sparkline from the real history feed. */
export function Sparkline({ points, height = 96, colour = '#22D3EE', label }: {
  points: PricePoint[];
  height?: number;
  colour?: string;
  label: string;
}) {
  if (points.length < 2) return null;
  const values = points.map(p => p.usd);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 600;
  const H = 100;
  const step = W / (points.length - 1);
  const coords = values.map((v, i) => {
    const x = i * step;
    const y = H - ((v - min) / span) * (H - 6) - 3;
    return [x, y] as const;
  });
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  const last = coords[coords.length - 1];
  const gid = `spark-${colour.replace('#', '')}`;

  return (
    <div className="sh-spark" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colour} stopOpacity="0.28" />
            <stop offset="100%" stopColor={colour} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={colour} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r="3" fill={colour} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** Trust-boundary band used on the security page. */
export function BoundaryDiagram({ zones }: { zones: { title: string; tone: StageTone; lines: string[] }[] }) {
  return (
    <div className="sh-bounds">
      {zones.map((z, i) => (
        <div className="sh-bound" data-tone={z.tone} key={z.title}>
          <span className="sh-bound-tag">{TONE_LABEL[z.tone]}</span>
          <b>{z.title}</b>
          <ul>
            {z.lines.map(l => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {i < zones.length - 1 && <span className="sh-bound-arrow" aria-hidden="true"><ArrowRight size={14} /></span>}
        </div>
      ))}
    </div>
  );
}
