import { useEffect, useRef } from 'react';

interface BlobNode {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  color: string;
  phase: number;
  speed: number;
  pull: number;
}

/**
 * Retro-warm Interactive Mesh Gradient canvas.
 * Analog Kodak/Bauhaus palette on warm paper cream with subtle film grain & fine blueprint grid.
 */
export function InteractiveMeshBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    // Warm analog/retro palette echoing Yuvraj (cerulean) + Hunny (burnt orange) + ochre/teal
    const nodes: BlobNode[] = [
      { x: 0.16, y: 0.22, baseX: 0.16, baseY: 0.22, radius: 0.56, color: 'rgba(43, 108, 176, 0.40)', phase: 0, speed: 0.0004, pull: 0.18 },
      { x: 0.84, y: 0.78, baseX: 0.84, baseY: 0.78, radius: 0.58, color: 'rgba(221, 107, 32, 0.38)', phase: 1.9, speed: 0.00036, pull: 0.17 },
      { x: 0.78, y: 0.18, baseX: 0.78, baseY: 0.18, radius: 0.5, color: 'rgba(214, 158, 46, 0.32)', phase: 3.4, speed: 0.00044, pull: 0.2 },
      { x: 0.22, y: 0.82, baseX: 0.22, baseY: 0.82, radius: 0.48, color: 'rgba(49, 151, 149, 0.28)', phase: 4.8, speed: 0.00032, pull: 0.15 },
      { x: 0.5, y: 0.48, baseX: 0.5, baseY: 0.48, radius: 0.42, color: 'rgba(224, 122, 95, 0.26)', phase: 2.5, speed: 0.00048, pull: 0.24 },
    ];

    const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, active: false };

    const resize = () => {
      const scale = 0.5;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX / Math.max(1, window.innerWidth);
      pointer.targetY = e.clientY / Math.max(1, window.innerHeight);
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const drawFrame = (time: number) => {
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      // Warm vintage cream paper base
      ctx.fillStyle = '#f5efe1';
      ctx.fillRect(0, 0, width, height);

      const minDim = Math.max(width, height);

      for (const n of nodes) {
        const driftX = prefersReduced ? 0 : Math.sin(time * n.speed + n.phase) * 0.11;
        const driftY = prefersReduced ? 0 : Math.cos(time * n.speed * 0.85 + n.phase) * 0.1;

        const targetX =
          n.baseX + driftX + (pointer.active ? (pointer.x - 0.5) * n.pull : 0);
        const targetY =
          n.baseY + driftY + (pointer.active ? (pointer.y - 0.5) * n.pull : 0);

        n.x += (targetX - n.x) * 0.04;
        n.y += (targetY - n.y) * 0.04;

        const cx = n.x * width;
        const cy = n.y * height;
        const r = n.radius * minDim;

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, n.color);
        grad.addColorStop(1, 'rgba(245, 239, 225, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm sunlit cursor glow
      if (pointer.active) {
        const px = pointer.x * width;
        const py = pointer.y * height;
        const pr = minDim * 0.28;
        const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pGrad.addColorStop(0, 'rgba(255, 251, 235, 0.55)');
        pGrad.addColorStop(0.5, 'rgba(234, 179, 8, 0.12)');
        pGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    if (prefersReduced) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#f5efe1]">
      <canvas
        ref={canvasRef}
        className="h-full w-full scale-110 blur-[58px] saturate-115"
      />

      {/* Vintage atlas / drafting graph grid */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(28, 25, 23, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(28, 25, 23, 0.06) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Subtle analog film-grain overlay (inline SVG fractal noise, zero external files) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.09] mix-blend-multiply"
        aria-hidden="true"
      >
        <filter id="retro-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#retro-grain)" />
      </svg>

      {/* Soft warm vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(28, 25, 23, 0.14) 100%)',
        }}
      />
    </div>
  );
}
