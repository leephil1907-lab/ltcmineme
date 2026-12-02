import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { motion } from 'framer-motion';

/** Core surface. `glass` is reserved for elevated/overlay panels only. */
export function Panel({ title, sub, action, glass = false, className = '', children, bodyClass = '' }: {
  title?: ReactNode; sub?: ReactNode; action?: ReactNode; glass?: boolean; className?: string; children: ReactNode; bodyClass?: string;
}) {
  return (
    <section className={`panel ${glass ? 'glass' : ''} ${className}`}>
      {(title || action) && (
        <header className="panel-head">
          <div>
            {title && <h3 className="panel-title">{title}</h3>}
            {sub && <p className="panel-sub">{sub}</p>}
          </div>
          {action && <div className="panel-action">{action}</div>}
        </header>
      )}
      <div className={`panel-body ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, detail, icon, trend, tone }: {
  label: string; value: ReactNode; detail?: ReactNode; icon?: ReactNode; trend?: string; tone?: 'good' | 'warn' | 'bad';
}) {
  return (
    <motion.div className="stat-card" whileHover={{ y: -2 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon">{icon}</span>}
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-bottom">
        {detail && <span className="stat-detail">{detail}</span>}
        {trend && <span className={`trend ${tone ?? ''}`}>{trend}</span>}
      </div>
    </motion.div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Button({ children, variant = 'primary', className = '', ...rest }: {
  children: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <motion.button className={`btn ${variant} ${className}`} whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} transition={{ duration: 0.13 }} {...(rest as object)}>
      {children}
    </motion.button>
  );
}

/** Animated pill tabs (UILora-style indicator). */
export function Tabs<T extends string>({ items, value, onChange, className = '' }: {
  items: { id: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={`tabs ${className}`} role="tablist">
      {items.map(it => (
        <button key={it.id} role="tab" aria-selected={value === it.id} className={`tab ${value === it.id ? 'active' : ''}`} onClick={() => onChange(it.id)}>
          {value === it.id && <motion.span layoutId={`tab-pill-${items.map(x => x.id).join('')}`} className="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span className="tab-label">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format, hint }: {
  label: string; value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void; format?: (v: number) => string; hint?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="slider-row">
      <span className="slider-top">
        <span className="slider-label">{label}</span>
        <span className="slider-value">{format ? format(value) : value}</span>
      </span>
      <input
        className="rng" type="range" min={min} max={max} step={step} value={value}
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        onChange={e => onChange(Number(e.target.value))}
      />
      {hint && <span className="slider-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 34 }} />
    </button>
  );
}

export function KeyValue({ k, v }: { k: ReactNode; v: ReactNode }) {
  return <div className="kv-row"><span className="kv-key">{k}</span><span className="kv-val">{v}</span></div>;
}

/** Integrity label distinguishing modelled projections from actual payouts. */
export function PreviewTag({ children = 'Model estimate' }: { children?: ReactNode }) {
  return <span className="preview-tag"><i aria-hidden="true" />{children}</span>;
}

export function SectionHead({ eyebrow, title, desc, action }: { eyebrow?: string; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2 className="section-title">{title}</h2>
        {desc && <p className="section-desc">{desc}</p>}
      </div>
      {action && <div className="section-action">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, desc, action }: { title: string; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {desc && <p>{desc}</p>}
      {action}
    </div>
  );
}

/** Shimmer skeleton. Never used to fake a real data connection. */
export function SkeletonBlock({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`skel ${className}`} style={style} aria-hidden="true" />;
}