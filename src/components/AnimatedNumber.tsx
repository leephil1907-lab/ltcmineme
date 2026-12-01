import { useEffect, useRef, useState } from 'react';

/** Count-up/down animated number. Respects prefers-reduced-motion. */
export function AnimatedNumber({ value, decimals = 0, prefix = '', suffix = '', duration = 900, className = '' }: {
  value: number; decimals?: number; prefix?: string; suffix?: string; duration?: number; className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const from = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = from.current;
    const b = value;
    if (reduce || duration <= 0) { setDisplay(b); from.current = b; return; }
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = a + (b - a) * eased;
      setDisplay(v);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else from.current = b;
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);

  return (
    <span className={`animated-number ${className}`}>
      {prefix}
      {display.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}