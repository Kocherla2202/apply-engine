"use client";

import { useEffect, useRef } from "react";

// Hero VFX: a field of drifting "opportunities". Your cursor is the lens:
// inside it, dots magnify, brighten, and get wired together, the way
// AdmitLense connects scattered facts about a student into money.

type P = { x: number; y: number; vx: number; vy: number; r: number; hue: number; label?: string };

const LABELS = [
  "County foundation", "Rotary club", "Parent's union", "Telugu association", "Credit union",
  "Tribal education office", "Parent's employer", "Hospital auxiliary", "Temple trust", "State grant",
  "Diaspora network", "First-gen fund", "Women in STEM", "Local business award", "Alumni club",
  "Youth orchestra guild", "Church scholarship", "Hometown district", "Military family fund", "DACA-friendly",
];

export default function LensField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, t = 0;
    let pts: P[] = [];
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(170, (w * h) / 7000));
      pts = Array.from({ length: n }, (_, i) => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.6,
        hue: [262, 190, 158, 45][i % 4],
        label: i < LABELS.length ? LABELS[i] : undefined,
      }));
      if (!mouse.active) { mouse.x = mouse.tx = w * 0.72; mouse.y = mouse.ty = h * 0.45; }
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - rect.left; mouse.ty = e.clientY - rect.top; mouse.active = true;
    };

    const draw = () => {
      t += 1;
      if (!mouse.active) {
        // Idle: the lens wanders on its own.
        mouse.tx = w * (0.62 + 0.18 * Math.cos(t / 260));
        mouse.ty = h * (0.45 + 0.2 * Math.sin(t / 190));
      }
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;
      const R = Math.min(220, Math.max(140, w * 0.16));

      ctx.clearRect(0, 0, w, h);
      const inside: { x: number; y: number; p: P; k: number }[] = [];

      for (const p of pts) {
        if (!reduce) { p.x += p.vx; p.y += p.vy; }
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        let x = p.x, y = p.y, r = p.r, a = 0.35;
        if (d < R) {
          // Barrel magnification inside the lens.
          const k = 1 - d / R;
          const m = 1 + k * 0.55;
          x = mouse.x + dx * m; y = mouse.y + dy * m;
          r = p.r * (1 + k * 2.4); a = 0.5 + k * 0.5;
          inside.push({ x, y, p, k });
        }
        ctx.beginPath();
        ctx.fillStyle = `hsla(${p.hue}, 90%, 70%, ${a})`;
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Connect the dots inside the lens.
      ctx.lineWidth = 1;
      for (let i = 0; i < inside.length; i++) {
        for (let j = i + 1; j < inside.length; j++) {
          const A = inside[i], B = inside[j];
          const d = Math.hypot(A.x - B.x, A.y - B.y);
          if (d < 120) {
            const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y);
            const alpha = (1 - d / 120) * Math.min(A.k, B.k) * 1.4;
            g.addColorStop(0, `hsla(${A.p.hue}, 90%, 70%, ${alpha})`);
            g.addColorStop(1, `hsla(${B.p.hue}, 90%, 70%, ${alpha})`);
            ctx.strokeStyle = g;
            ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
          }
        }
      }

      // Labels for the dots nearest the lens center.
      ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
      for (const q of inside) {
        if (!q.p.label || q.k < 0.35) continue;
        ctx.fillStyle = `rgba(238, 240, 255, ${Math.min(1, (q.k - 0.35) * 2.2)})`;
        ctx.fillText(q.p.label, q.x + 9, q.y - 7);
      }

      // The lens itself: glass ring with chromatic rim and a sweep.
      const ring = ctx.createRadialGradient(mouse.x, mouse.y, R * 0.82, mouse.x, mouse.y, R);
      ring.addColorStop(0, "rgba(139, 92, 246, 0)");
      ring.addColorStop(0.7, "rgba(34, 211, 238, 0.08)");
      ring.addColorStop(1, "rgba(139, 92, 246, 0.28)");
      ctx.fillStyle = ring;
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(34, 211, 238, 0.45)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(251, 113, 133, 0.25)";
      ctx.beginPath(); ctx.arc(mouse.x + 1.5, mouse.y, R + 1, 0, Math.PI * 2); ctx.stroke();
      const sweep = (t / 50) % (Math.PI * 2);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.7)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R, sweep, sweep + 0.6); ctx.stroke();

      raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
