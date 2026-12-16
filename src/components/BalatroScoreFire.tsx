import React, { useEffect, useRef } from 'react';

interface BalatroScoreFireProps {
  active: boolean;
  /** Intensity scales from ~0.48 (edge lethal) up to ~2.25 (mega overkill plasma) */
  intensity: number;
  /** Optional tone bias ('chips' | 'mult' | 'overkill') */
  mode?: 'balatro' | 'plasma';
  className?: string;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hueShift: number;
}

interface FlameRibbon {
  xFrac: number;
  width: number;
  speed: number;
  phase: number;
  heightBias: number;
  sway: number;
}

const FLAME_RIBBONS: readonly FlameRibbon[] = [
  { xFrac: 0.06, width: 22, speed: 4.3, phase: 0.2, heightBias: 0.65, sway: 5.5 },
  { xFrac: 0.14, width: 28, speed: 5.1, phase: 1.4, heightBias: 0.85, sway: 7.2 },
  { xFrac: 0.23, width: 26, speed: 4.7, phase: 2.3, heightBias: 0.92, sway: 6.4 },
  { xFrac: 0.33, width: 32, speed: 5.6, phase: 0.9, heightBias: 1.05, sway: 8.1 },
  { xFrac: 0.43, width: 30, speed: 4.9, phase: 3.1, heightBias: 0.98, sway: 7.0 },
  { xFrac: 0.54, width: 34, speed: 5.4, phase: 1.9, heightBias: 1.08, sway: 8.4 },
  { xFrac: 0.64, width: 28, speed: 4.6, phase: 4.0, heightBias: 0.94, sway: 6.8 },
  { xFrac: 0.74, width: 30, speed: 5.2, phase: 2.7, heightBias: 1.0, sway: 7.5 },
  { xFrac: 0.84, width: 26, speed: 4.8, phase: 0.7, heightBias: 0.84, sway: 6.2 },
  { xFrac: 0.93, width: 21, speed: 4.2, phase: 3.6, heightBias: 0.64, sway: 5.0 },
];

export const BalatroScoreFire: React.FC<BalatroScoreFireProps> = ({
  active,
  intensity,
  mode = 'balatro',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef(intensity);
  const activeRef = useRef(active);
  intensityRef.current = intensity;
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('sw-render-mode');

    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const embers: EmberParticle[] = [];
    let lastTs = performance.now();
    let smoothIntensity = activeRef.current ? intensityRef.current : 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(120, Math.round(rect.width));
      height = Math.max(80, Math.round(rect.height));
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      const targetInt = activeRef.current ? Math.max(0.42, intensityRef.current) : 0;
      smoothIntensity += (targetInt - smoothIntensity) * Math.min(1, dt * 8.5);

      if (smoothIntensity < 0.02 && embers.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (activeRef.current) {
          rafId = window.requestAnimationFrame(drawFrame);
        }
        return;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const t = now * 0.001;
      const baseLineY = height - 6;
      const norm = Math.min(1, Math.max(0, (smoothIntensity - 0.4) / 1.85));
      const isPlasma = mode === 'plasma' || smoothIntensity >= 1.38;
      const plasmaBlend = isPlasma ? Math.min(1, (smoothIntensity - 1.25) / 0.75) : 0;

      // 1. Base Thermal Hearth Glow along the scoreboard rim
      ctx.globalCompositeOperation = 'lighter';
      const hearthGrad = ctx.createLinearGradient(0, baseLineY - 54 * smoothIntensity, 0, height);
      if (plasmaBlend > 0.35) {
        hearthGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        hearthGrad.addColorStop(0.45, `rgba(249, 115, 22, ${0.22 + norm * 0.25})`);
        hearthGrad.addColorStop(0.82, `rgba(56, 189, 248, ${0.24 * plasmaBlend})`);
        hearthGrad.addColorStop(1, `rgba(254, 240, 138, ${0.35 + norm * 0.3})`);
      } else {
        hearthGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        hearthGrad.addColorStop(0.5, `rgba(239, 68, 68, ${0.18 + norm * 0.24})`);
        hearthGrad.addColorStop(0.86, `rgba(251, 146, 60, ${0.32 + norm * 0.3})`);
        hearthGrad.addColorStop(1, `rgba(254, 240, 138, ${0.28 + norm * 0.34})`);
      }
      ctx.fillStyle = hearthGrad;
      ctx.fillRect(4, baseLineY - 58 * smoothIntensity, width - 8, 62 * smoothIntensity);

      // 2. Layered Organic Flame Tongues (Outer Red/Orange + Inner Gold/Cyan Core)
      const ribbonCount = FLAME_RIBBONS.length;
      for (let i = 0; i < ribbonCount; i++) {
        const rb = FLAME_RIBBONS[i];
        const speedMult = 1 + norm * 0.68;
        const waveA = Math.sin(t * rb.speed * speedMult + rb.phase);
        const waveB = Math.cos(t * (rb.speed * 1.43) * speedMult + rb.phase * 1.7);
        const cx = rb.xFrac * width + waveA * (rb.sway * (0.65 + norm * 0.6));
        const tongueW = rb.width * (0.85 + norm * 0.55) * (width / 290);
        const rawH =
          (26 + smoothIntensity * 34) *
          rb.heightBias *
          (0.86 + 0.16 * waveA + 0.08 * waveB);
        const tongueH = Math.min(height - 8, Math.max(14, rawH));
        const tipX = cx + waveB * (rb.sway * 1.15);
        const tipY = baseLineY - tongueH;

        // Outer Flame Body
        const outerGrad = ctx.createLinearGradient(cx, baseLineY + 4, tipX, tipY);
        if (plasmaBlend > 0.2) {
          outerGrad.addColorStop(0, `rgba(251, 146, 60, ${0.52 + norm * 0.28})`);
          outerGrad.addColorStop(0.45, `rgba(239, 68, 68, ${0.44 + norm * 0.24})`);
          outerGrad.addColorStop(0.78, `rgba(56, 189, 248, ${0.28 * plasmaBlend})`);
          outerGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        } else {
          outerGrad.addColorStop(0, `rgba(251, 146, 60, ${0.54 + norm * 0.28})`);
          outerGrad.addColorStop(0.52, `rgba(239, 68, 68, ${0.45 + norm * 0.25})`);
          outerGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        }

        ctx.beginPath();
        ctx.moveTo(cx - tongueW * 0.75, baseLineY + 4);
        ctx.bezierCurveTo(
          cx - tongueW * 0.9,
          baseLineY - tongueH * 0.38,
          tipX - tongueW * 0.34,
          tipY + tongueH * 0.22,
          tipX,
          tipY
        );
        ctx.bezierCurveTo(
          tipX + tongueW * 0.32,
          tipY + tongueH * 0.26,
          cx + tongueW * 0.88,
          baseLineY - tongueH * 0.36,
          cx + tongueW * 0.75,
          baseLineY + 4
        );
        ctx.closePath();
        ctx.fillStyle = outerGrad;
        ctx.fill();

        // Hot Inner Core Tongue
        const coreH = tongueH * (0.58 + norm * 0.14);
        const coreW = tongueW * 0.48;
        const coreTipY = baseLineY - coreH;
        const coreGrad = ctx.createLinearGradient(cx, baseLineY + 2, tipX, coreTipY);
        if (plasmaBlend > 0.25) {
          coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.52 + plasmaBlend * 0.3})`);
          coreGrad.addColorStop(0.45, `rgba(125, 211, 252, ${0.48 * plasmaBlend + 0.15})`);
          coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        } else {
          coreGrad.addColorStop(0, `rgba(254, 249, 195, ${0.55 + norm * 0.28})`);
          coreGrad.addColorStop(0.55, `rgba(251, 191, 36, ${0.45 + norm * 0.22})`);
          coreGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        }

        ctx.beginPath();
        ctx.moveTo(cx - coreW * 0.72, baseLineY + 2);
        ctx.bezierCurveTo(
          cx - coreW * 0.65,
          baseLineY - coreH * 0.38,
          tipX - coreW * 0.2,
          coreTipY + coreH * 0.22,
          tipX,
          coreTipY
        );
        ctx.bezierCurveTo(
          tipX + coreW * 0.22,
          coreTipY + coreH * 0.24,
          cx + coreW * 0.65,
          baseLineY - coreH * 0.36,
          cx + coreW * 0.72,
          baseLineY + 2
        );
        ctx.closePath();
        ctx.fillStyle = coreGrad;
        ctx.fill();
      }

      // 3. Spawn & Update Rising Sparks / Embers proportional to overkill intensity
      if (activeRef.current) {
        const spawnRate = 10 + norm * 32;
        const expected = spawnRate * dt;
        const whole = Math.floor(expected) + (Math.random() < expected - Math.floor(expected) ? 1 : 0);
        for (let s = 0; s < whole && embers.length < 75; s++) {
          embers.push({
            x: 16 + Math.random() * (width - 32),
            y: baseLineY - Math.random() * 14,
            vx: (Math.random() - 0.5) * (24 + norm * 36),
            vy: -(36 + Math.random() * (52 + norm * 65)),
            size: 1.2 + Math.random() * (1.8 + norm * 1.3),
            life: 0,
            maxLife: 0.45 + Math.random() * 0.65,
            hueShift: Math.random(),
          });
        }
      }

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife || e.y < 2) {
          embers.splice(i, 1);
          continue;
        }
        e.x += e.vx * dt + Math.sin(t * 7 + e.hueShift * 10) * 14 * dt;
        e.y += e.vy * dt;
        const alpha = Math.max(0, 1 - e.life / e.maxLife);
        const radius = e.size * (0.4 + alpha * 0.65);

        ctx.beginPath();
        ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
        if (plasmaBlend > 0.35 && e.hueShift > 0.52) {
          ctx.fillStyle = `rgba(125, 211, 252, ${alpha * 0.9})`;
        } else if (e.hueShift > 0.65) {
          ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.95})`;
        } else {
          ctx.fillStyle = `rgba(251, 146, 60, ${alpha * 0.9})`;
        }
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    if (active || embers.length > 0) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [active, mode]);

  if (!active) return null;

  const isPlasma = mode === 'plasma' || intensity >= 1.38;
  const heightPx = Math.round(74 + Math.min(1.5, Math.max(0, intensity - 0.45)) * 28);

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 -top-11 bottom-0 overflow-visible z-0 ${className}`}
      aria-hidden="true"
    >
      {/* Ambient soft perimeter heat glow */}
      <div
        className="absolute inset-x-1 -top-3 bottom-0 rounded-2xl transition-all duration-300"
        style={{
          boxShadow: isPlasma
            ? '0 -10px 26px rgba(56,189,248,0.28), 0 0 28px rgba(249,115,22,0.34)'
            : `0 -8px 24px rgba(249,115,22,${Math.min(0.45, 0.2 + intensity * 0.14)}), 0 0 22px rgba(239,68,68,0.28)`,
        }}
      />
      {/* Static reduced-motion / SW-mode fallback flames */}
      <div
        className="hidden [@media(prefers-reduced-motion:reduce)]:block sw-fire-fallback-show absolute inset-x-2 -top-4 h-10 rounded-t-2xl opacity-75"
        style={{
          background: isPlasma
            ? 'linear-gradient(180deg, rgba(56,189,248,0) 0%, rgba(251,146,60,0.45) 55%, rgba(254,240,138,0.65) 100%)'
            : 'linear-gradient(180deg, rgba(239,68,68,0) 0%, rgba(249,115,22,0.5) 55%, rgba(253,224,71,0.58) 100%)',
        }}
      />
      <canvas
        ref={canvasRef}
        className="w-full block [@media(prefers-reduced-motion:reduce)]:hidden"
        style={{ height: `${heightPx}px`, transform: 'translateY(-14px)' }}
      />
    </div>
  );
};
