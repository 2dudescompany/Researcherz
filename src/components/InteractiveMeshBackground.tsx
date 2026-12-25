import { useEffect, useRef } from 'react';

interface BlobNode {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  phase: number;
  speed: number;
  pull: number; // cursor responsiveness
}

/**
 * Lightweight Stripe/Linear-style Interactive Mesh Gradient canvas.
 * Color nodes drift organically and respond smoothly to cursor movement with inertia.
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

    // Normalized mesh nodes matched to Researcherz palette (Yuvraj blue + Hunny orange + sky/slate)
    const nodes: BlobNode[] = [
      { x: 0.18, y: 0.22, baseX: 0.18, baseY: 0.22, vx: 0, vy: 0, radius: 0.56, color: 'rgba(37, 99, 235, 0.42)', phase: 0, speed: 0.00042, pull: 0.18 },
      { x: 0.82, y: 0.78, baseX: 0.82, baseY: 0.78, vx: 0, vy: 0, radius: 0.58, color: 'rgba(249, 115, 22, 0.36)', phase: 1.9, speed: 0.00038, pull: 0.16 },
      { x: 0.76, y: 0.18, baseX: 0.76, baseY: 0.18, vx: 0, vy: 0, radius: 0.48, color: 'rgba(56, 189, 248, 0.34)', phase: 3.4, speed: 0.00045, pull: 0.2 },
      { x: 0.24, y: 0.82, baseX: 0.24, baseY: 0.82, vx: 0, vy: 0, radius: 0.46, color: 'rgba(99, 102, 241, 0.24)', phase: 4.8, speed: 0.00034, pull: 0.14 },
      { x: 0.52, y: 0.48, baseX: 0.52, baseY: 0.48, vx: 0, vy: 0, radius: 0.44, color: 'rgba(251, 191, 36, 0.22)', phase: 2.6, speed: 0.0005, pull: 0.24 },
    ];

    // Smoothly interpolated pointer position (normalized 0..1)
    const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, active: false };

    const resize = () => {
      // Lower internal canvas scale keeps blur buttery smooth & super fast on any GPU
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
      // Ease pointer smoothly
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      // Soft alabaster base
      ctx.fillStyle = '#f8fafc';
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
        grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dedicated velvet cursor highlight bloom
      if (pointer.active) {
        const px = pointer.x * width;
        const py = pointer.y * height;
        const pr = minDim * 0.28;
        const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
        pGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
        pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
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
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-slate-50">
      <canvas
        ref={canvasRef}
        className="h-full w-full scale-110 blur-[60px] saturate-125"
      />
      {/* Whisper-faint cartographic dot grid overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.065) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
}
