import React, { useEffect, useRef } from "react";

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  orange: boolean;
}

const TRAIL_LIFETIME_MS = 280;

export const CursorStarTrail: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const points: TrailPoint[] = [];
    const sparks: Spark[] = [];
    let rafId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let hasLast = false;

    const draw = () => {
      const now = performance.now();
      while (points.length > 0 && now - points[0]!.t > TRAIL_LIFETIME_MS) {
        points.shift();
      }

      ctx.clearRect(0, 0, width, height);

      // Draw tapered shooting-star ribbon along recent cursor points
      if (points.length >= 2) {
        for (let i = 1; i < points.length; i++) {
          const p0 = points[i - 1]!;
          const p1 = points[i]!;
          const age = (now - p1.t) / TRAIL_LIFETIME_MS;
          const alpha = Math.max(0, 1 - age);
          const progress = i / (points.length - 1);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineCap = "round";
          ctx.lineWidth = Math.max(0.6, progress * 2.2);

          if (progress > 0.68) {
            ctx.strokeStyle = `rgba(249, 115, 22, ${(alpha * 0.9).toFixed(3)})`;
          } else if (progress > 0.35) {
            ctx.strokeStyle = `rgba(251, 146, 60, ${(alpha * 0.65).toFixed(3)})`;
          } else {
            ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.45).toFixed(3)})`;
          }
          ctx.stroke();
        }

        // Crisp head glint at the cursor tip
        const tip = points[points.length - 1]!;
        const tipAlpha = Math.max(0, 1 - (now - tip.t) / TRAIL_LIFETIME_MS);
        if (tipAlpha > 0.05) {
          ctx.fillStyle = `rgba(251, 146, 60, ${(tipAlpha * 0.95).toFixed(3)})`;
          ctx.fillRect(tip.x - 1.25, tip.y - 1.25, 2.5, 2.5);
        }
      }

      // Update & draw micro star motes
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]!;
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 1;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const a = s.life / s.maxLife;
        ctx.fillStyle = s.orange
          ? `rgba(251, 146, 60, ${(a * 0.85).toFixed(3)})`
          : `rgba(255, 255, 255, ${(a * 0.75).toFixed(3)})`;
        ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }

      if (points.length > 0 || sparks.length > 0) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;
      points.push({ x, y, t: now });
      if (points.length > 28) points.shift();

      if (hasLast) {
        const dx = x - lastX;
        const dy = y - lastY;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && sparks.length < 28) {
          sparks.push({
            x: x + (Math.random() - 0.5) * 6,
            y: y + (Math.random() - 0.5) * 6,
            vx: -dx * 0.04 + (Math.random() - 0.5) * 0.4,
            vy: -dy * 0.04 + (Math.random() - 0.5) * 0.4,
            life: 16,
            maxLife: 16,
            size: Math.random() > 0.45 ? 1.8 : 1.2,
            orange: Math.random() > 0.4,
          });
        }
      }
      lastX = x;
      lastY = y;
      hasLast = true;
      schedule();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
      }}
    />
  );
};
