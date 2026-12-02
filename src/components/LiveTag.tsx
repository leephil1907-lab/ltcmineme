import { RefreshCw } from 'lucide-react';
import { formatAge } from '../engine/live';
import type { FeedState } from '../engine/live';

/**
 * Real-data provenance badge. Shows feed status, source, age of the last
 * successful fetch, and a retry control when the feed is down. Cached values
 * are explicitly marked so a stale-but-real number is never mistaken for a
 * fresh one.
 */
export function LiveTag({ feed, source, compact = false }: { feed: FeedState<unknown>; source?: string; compact?: boolean }) {
  const color = feed.status === 'live'
    ? (feed.fromCache ? '#F59E0B' : '#A3E635')
    : feed.status === 'connecting'
      ? 'var(--muted)'
      : '#EF4444';
  const label = feed.status === 'live'
    ? (feed.fromCache ? 'cached' : 'live')
    : feed.status === 'connecting'
      ? 'connecting…'
      : 'feed error';
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        fontSize: 10.5, letterSpacing: '.08em', textTransform: 'uppercase',
        color: 'var(--muted)', fontFamily: 'var(--font-mono, "DM Mono", monospace)',
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: 7, height: 7, borderRadius: 99, background: color, display: 'inline-block', flexShrink: 0,
          boxShadow: feed.status === 'live' && !feed.fromCache ? `0 0 8px ${color}` : 'none',
        }}
      />
      <span style={{ color }}>{label}</span>
      {!compact && source ? <span>· {source}</span> : null}
      {feed.updatedAt != null ? <span>· {formatAge(feed.updatedAt)}</span> : null}
      {feed.status === 'error' && (
        <button
          onClick={feed.reload}
          title="Retry feed"
          style={{ display: 'inline-flex', alignItems: 'center', background: 'none', border: 0, color: 'var(--muted)', cursor: 'pointer', padding: 2 }}
        >
          <RefreshCw size={11} />
        </button>
      )}
    </span>
  );
}