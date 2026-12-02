// SilverHash symbol branding.
// The mark is a geometric Ł (Litecoin) monogram struck through by a diagonal
// bar, sitting on a faint hash grid — the two ideas the product is built on:
// the coin, and the hashrate that earns it. Drawn as SVG so it stays crisp at
// every size and inherits the accent tokens.
import { useId } from 'react';

export type MarkVariant = 'solid' | 'outline' | 'mono';

export function BrandMark({ size = 34, variant = 'solid', className = '' }: {
  size?: number;
  variant?: MarkVariant;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const edge = `edge-${uid}`;
  const face = `face-${uid}`;
  const ltc = `ltc-${uid}`;
  const mono = variant === 'mono';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="SilverHash"
      focusable="false"
    >
      <defs>
        <linearGradient id={edge} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mono ? 'currentColor' : '#E9F6FB'} stopOpacity={mono ? 1 : 0.95} />
          <stop offset="45%" stopColor={mono ? 'currentColor' : '#22D3EE'} />
          <stop offset="100%" stopColor={mono ? 'currentColor' : '#0B7E92'} stopOpacity={mono ? 1 : 0.9} />
        </linearGradient>
        <linearGradient id={face} x1="0" y1="0" x2="0.55" y2="1">
          <stop offset="0%" stopColor={mono ? 'transparent' : '#141E28'} />
          <stop offset="100%" stopColor={mono ? 'transparent' : '#070B10'} />
        </linearGradient>
        <linearGradient id={ltc} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mono ? 'currentColor' : '#FFFFFF'} />
          <stop offset="100%" stopColor={mono ? 'currentColor' : '#A9C0D0'} />
        </linearGradient>
      </defs>

      <rect
        x="1.6" y="1.6" width="44.8" height="44.8" rx="12"
        fill={variant === 'outline' || mono ? 'none' : `url(#${face})`}
        stroke={`url(#${edge})`}
        strokeWidth={mono ? 2.4 : 1.7}
      />

      {!mono && (
        <g stroke="#22D3EE" strokeOpacity={variant === 'outline' ? 0.22 : 0.14} strokeWidth="0.9">
          <line x1="11" y1="18.5" x2="37" y2="18.5" />
          <line x1="11" y1="24" x2="37" y2="24" />
          <line x1="11" y1="29.5" x2="37" y2="29.5" />
          <line x1="18.5" y1="11" x2="18.5" y2="37" />
          <line x1="24" y1="11" x2="24" y2="37" />
          <line x1="29.5" y1="11" x2="29.5" y2="37" />
        </g>
      )}

      {/* Ł stem + foot */}
      <path
        d="M20.6 11.5 V34.2 H32.4"
        fill="none"
        stroke={`url(#${ltc})`}
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* diagonal strike */}
      <path
        d="M13.6 27.4 L26.4 20.2"
        fill="none"
        stroke="#22D3EE"
        strokeWidth="3.1"
        strokeLinecap="round"
      />

      {!mono && <circle cx="20.6" cy="23.8" r="1.9" fill="#A3E635" />}
    </svg>
  );
}

export function BrandWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="sh-wordmark">
      <b>
        SILVER<span>HASH</span>
      </b>
      {!compact && <small>Hosted Litecoin mining</small>}
    </span>
  );
}

export function BrandLockup({ href = '/', size = 34, compact = false }: { href?: string; size?: number; compact?: boolean }) {
  return (
    <a href={href} className="sh-lockup" aria-label="SilverHash — home">
      <BrandMark size={size} />
      <BrandWordmark compact={compact} />
    </a>
  );
}

/** Inline favicon as a data URI so the tab icon matches the mark exactly. */
export const FAVICON_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E" +
  "%3Crect width='48' height='48' rx='12' fill='%230B0F14'/%3E" +
  "%3Cg stroke='%2322D3EE' stroke-opacity='0.16'%3E" +
  "%3Cline x1='11' y1='18' x2='37' y2='18'/%3E%3Cline x1='11' y1='24' x2='37' y2='24'/%3E" +
  "%3Cline x1='11' y1='30' x2='37' y2='30'/%3E%3Cline x1='18' y1='11' x2='18' y2='37'/%3E" +
  "%3Cline x1='24' y1='11' x2='24' y2='37'/%3E%3Cline x1='30' y1='11' x2='30' y2='37'/%3E%3C/g%3E" +
  "%3Cpath d='M20.6 11.5V34.2H32.4' fill='none' stroke='%23E9F6FB' stroke-width='3.3' stroke-linecap='round' stroke-linejoin='round'/%3E" +
  "%3Cpath d='M13.6 27.4L26.4 20.2' stroke='%2322D3EE' stroke-width='3.1' stroke-linecap='round'/%3E" +
  "%3C/svg%3E";
