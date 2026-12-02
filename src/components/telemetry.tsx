// Instrument-panel primitives.
//
// The marketing surface reads like monitoring software rather than a brochure:
// figures are monospaced and tabular so they don't jitter as values change,
// labels are micro-caps, and separation comes from hairlines instead of
// shadows. Every value here is passed in from a real feed — these components
// format, they never invent.

import type { ReactNode } from 'react';

export type TickerTone = 'default' | 'cyan' | 'up' | 'down' | 'dim';

export interface TickerItem {
  label: string;
  value: string;
  tone?: TickerTone;
  title?: string;
}

/**
 * A single row of live readouts, scrollable rather than wrapping so the strip
 * keeps one baseline. `caption` names the source, which is not optional
 * decoration here — it is the provenance.
 */
export function Ticker({ items, caption }: { items: TickerItem[]; caption?: ReactNode }) {
  return (
    <div className="sh-ticker-shell">
      {caption && <div className="sh-ticker-cap">{caption}</div>}
      <div className="sh-ticker" role="list" aria-label="Live network readouts">
        {items.map((item) => (
          <div className="sh-ticker-item" role="listitem" key={item.label} title={item.title}>
            <span className="sh-ticker-k">{item.label}</span>
            <span className={`sh-ticker-v ${item.tone ?? 'default'}`}>{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One labelled measurement. Value is the loud element, label is the annotation. */
export function Readout({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: TickerTone;
}) {
  return (
    <div className="sh-readout">
      <span className="sh-readout-k">{label}</span>
      <b className={`sh-readout-v ${tone}`}>{value}</b>
      {hint && <span className="sh-readout-h">{hint}</span>}
    </div>
  );
}

/**
 * Panel frame for grouped instruments. `status` sits opposite the title, the
 * way a device header would show its state.
 */
export function InstrumentPanel({
  title,
  status,
  children,
  footer,
}: {
  title: string;
  status?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="sh-instrument">
      <div className="sh-instrument-head">
        <span className="sh-instrument-title">
          <i className="sh-instrument-led" aria-hidden="true" />
          {title}
        </span>
        {status && <span className="sh-instrument-status">{status}</span>}
      </div>
      <div className="sh-instrument-body">{children}</div>
      {footer && <div className="sh-instrument-foot">{footer}</div>}
    </div>
  );
}
