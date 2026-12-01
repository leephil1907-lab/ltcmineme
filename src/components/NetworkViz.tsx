import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

/** Deterministic PRNG for decorative node layout only — never used for data. */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Node { x: number; y: number; r: number; pulse: number; }
interface Particle { edge: number; t: number; speed: number; size: number; }

/**
 * Custom animated mining-network visualization (canvas).
 * Illustrative abstraction: facility nodes + hashrate flow. Not a real
 * network map; decorative only. Static frame under prefers-reduced-motion.
 */
export function NetworkViz({ density = 26, className = '', seed = 'silverhash-net' }: {
  density?: number; className?: string; seed?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = 0, h = 0;
    let nodes: Node[] = [];
    let edges: [number, number][] = [];
    let particles: Particle[] = [];

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(320, rect.width); h = Math.max(200, rect.height);
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let s = 0;
      for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
      const rnd = mulberry32(s);

      nodes = Array.from({ length: density }, () => ({
        x: rnd() * w, y: rnd() * h, r: 1.6 + rnd() * 3.2, pulse: rnd() * Math.PI * 2,
      }));
      edges = [];
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
          if (Math.hypot(dx, dy) < Math.min(w, h) * 0.3) edges.push([i, j]);
        }
      }
      particles = Array.from({ length: Math.min(48, edges.length) }, () => ({
        edge: Math.floor(rnd() * edges.length), t: rnd(), speed: 0.0016 + rnd() * 0.0042, size: 0.8 + rnd() * 1.6,
      }));
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      // edges
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const na = nodes[a], nb = nodes[b];
        const grad = ctx.createLinearGradient(na.x, na.y, nb.x, nb.y);
        grad.addColorStop(0, 'rgba(198,242,78,0.05)');
        grad.addColorStop(0.5, 'rgba(61,220,151,0.12)');
        grad.addColorStop(1, 'rgba(198,242,78,0.05)');
        ctx.strokeStyle = grad;
        ctx.beginPath(); ctx.moveTo(na.x, na.y); ctx.lineTo(nb.x, nb.y); ctx.stroke();
      }
      // particles
      for (const p of particles) {
        const [a, b] = edges[p.edge] ?? [0, 0];
        const na = nodes[a], nb = nodes[b];
        if (!na || !nb) continue;
        const x = na.x + (nb.x - na.x) * p.t;
        const y = na.y + (nb.y - na.y) * p.t;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(198,242,78,0.85)';
        ctx.shadowColor = 'rgba(198,242,78,0.6)';
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
        if (!reduce) {
          p.t += p.speed;
          if (p.t > 1) { p.t = 0; p.edge = Math.floor(Math.random() * edges.length); }
        }
      }
      // nodes
      for (const n of nodes) {
        const pulse = reduce ? 0.6 : 0.45 + 0.35 * Math.sin(time / 900 + n.pulse);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + 3.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(61,220,151,${0.06 * pulse + 0.03})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(214,246,140,${0.5 + pulse * 0.4})`;
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    build();
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(() => { build(); if (reduce) draw(0); });
    ro.observe(canvas);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [density, seed, reduce]);

  return <canvas ref={canvasRef} className={`network-viz ${className}`} aria-hidden="true" />;
}