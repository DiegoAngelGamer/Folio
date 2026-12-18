import React, { useEffect, useRef } from 'react';

export interface ScoreFireZoneBounds {
  leftFrac: number;
  rightFrac: number;
}

interface BalatroScoreFireProps {
  active: boolean;
  /** Intensity scales from ~0.48 (edge lethal) up to ~2.25 (mega overkill inferno) */
  intensity: number;
  /** Relative horizontal bounds [0..1] of the Blue Chips box inside scoreboard */
  chipsZone?: ScoreFireZoneBounds;
  /** Relative horizontal bounds [0..1] of the Red Mult box inside scoreboard */
  multZone?: ScoreFireZoneBounds;
  /** Vertical pixel offset from top of scoreboard container to top rim of Chips/Mult boxes */
  boxesTopPx?: number;
  /** Activates explosive >10x scoreboard rupture visuals (jets, cracks, radial sparks, shockwaves) */
  explosionMode?: boolean;
  className?: string;
}

type FlameZone = 'blue' | 'red' | 'bridge';

interface EmberParticle {
  alive: boolean;
  zone: FlameZone;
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
  zone: FlameZone;
  localT: number; // 0..1 across its target zone
  width: number;
  speed: number;
  phase: number;
  heightBias: number;
  sway: number;
}

const DEFAULT_CHIPS_ZONE: ScoreFireZoneBounds = { leftFrac: 0.03, rightFrac: 0.435 };
const DEFAULT_MULT_ZONE: ScoreFireZoneBounds = { leftFrac: 0.565, rightFrac: 0.97 };
const MAX_EMBERS = 84;

const FLAME_RIBBONS: readonly FlameRibbon[] = [
  // Blue Chips Box Flames
  { zone: 'blue', localT: 0.12, width: 22, speed: 4.5, phase: 0.2, heightBias: 0.78, sway: 4.8 },
  { zone: 'blue', localT: 0.32, width: 26, speed: 5.2, phase: 1.4, heightBias: 0.96, sway: 6.2 },
  { zone: 'blue', localT: 0.52, width: 28, speed: 4.9, phase: 2.3, heightBias: 1.06, sway: 6.8 },
  { zone: 'blue', localT: 0.72, width: 26, speed: 5.5, phase: 0.9, heightBias: 0.95, sway: 6.0 },
  { zone: 'blue', localT: 0.90, width: 22, speed: 4.6, phase: 3.1, heightBias: 0.80, sway: 5.0 },
  // Red Mult Box Flames
  { zone: 'red', localT: 0.10, width: 22, speed: 4.7, phase: 1.1, heightBias: 0.80, sway: 5.0 },
  { zone: 'red', localT: 0.30, width: 26, speed: 5.4, phase: 2.7, heightBias: 0.97, sway: 6.4 },
  { zone: 'red', localT: 0.50, width: 28, speed: 5.0, phase: 0.5, heightBias: 1.08, sway: 7.0 },
  { zone: 'red', localT: 0.70, width: 26, speed: 5.3, phase: 3.8, heightBias: 0.95, sway: 6.1 },
  { zone: 'red', localT: 0.88, width: 22, speed: 4.4, phase: 2.1, heightBias: 0.78, sway: 4.9 },
  // Transitional Purple/Violet Bridge + Overkill Full-Zone Flames
  { zone: 'bridge', localT: 0.16, width: 26, speed: 5.1, phase: 1.7, heightBias: 0.92, sway: 6.5 },
  { zone: 'bridge', localT: 0.40, width: 32, speed: 5.8, phase: 0.4, heightBias: 1.12, sway: 8.0 },
  { zone: 'bridge', localT: 0.62, width: 32, speed: 5.5, phase: 2.9, heightBias: 1.10, sway: 7.8 },
  { zone: 'bridge', localT: 0.85, width: 26, speed: 5.0, phase: 4.2, heightBias: 0.90, sway: 6.4 },
];

export const BalatroScoreFire: React.FC<BalatroScoreFireProps> = ({
  active,
  intensity,
  chipsZone = DEFAULT_CHIPS_ZONE,
  multZone = DEFAULT_MULT_ZONE,
  boxesTopPx = 40,
  explosionMode = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef(intensity);
  const activeRef = useRef(active);
  const chipsZoneRef = useRef(chipsZone);
  const multZoneRef = useRef(multZone);
  const explosionRef = useRef(explosionMode);

  intensityRef.current = intensity;
  activeRef.current = active;
  chipsZoneRef.current = chipsZone;
  multZoneRef.current = multZone;
  explosionRef.current = explosionMode;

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
    let lastTs = performance.now();
    let smoothIntensity = activeRef.current ? intensityRef.current : 0;

    // Pre-allocated ember pool to avoid per-frame GC allocations
    const embers: EmberParticle[] = Array.from({ length: MAX_EMBERS }, () => ({
      alive: false,
      zone: 'blue',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 1.5,
      life: 0,
      maxLife: 0.6,
      hueShift: 0,
    }));

    const spawnEmber = (zone: FlameZone, x: number, y: number, norm: number) => {
      for (let i = 0; i < MAX_EMBERS; i++) {
        const e = embers[i];
        if (!e.alive) {
          e.alive = true;
          e.zone = zone;
          e.x = x;
          e.y = y;
          e.vx = (Math.random() - 0.5) * (20 + norm * 34);
          e.vy = -(34 + Math.random() * (48 + norm * 64));
          e.size = 1.2 + Math.random() * (1.7 + norm * 1.25);
          e.life = 0;
          e.maxLife = 0.42 + Math.random() * 0.62;
          e.hueShift = Math.random();
          return;
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(120, Math.round(rect.width));
      height = Math.max(64, Math.round(rect.height));
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const drawFrame = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      const targetInt = activeRef.current ? Math.max(0.42, intensityRef.current) : 0;
      smoothIntensity += (targetInt - smoothIntensity) * Math.min(1, dt * 8.5);

      const cz = chipsZoneRef.current;
      const mz = multZoneRef.current;
      const cLeft = cz.leftFrac * width;
      const cRight = cz.rightFrac * width;
      const mLeft = mz.leftFrac * width;
      const mRight = mz.rightFrac * width;
      const bridgeLeft = Math.max(0, cRight - width * 0.08);
      const bridgeRight = Math.min(width, mLeft + width * 0.08);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const t = now * 0.001;
      // Canvas bottom sits 8px inside the top edge of the Blue & Red boxes;
      // anchoring baseLineY at height - 6 puts flame roots directly on the box rim.
      const baseLineY = height - 6;
      const norm = Math.min(1, Math.max(0, (smoothIntensity - 0.4) / 1.85));
      const isExploding = explosionRef.current;
      // When overkill is high (intensity >= 1.18), flames bridge across center & engulf full zone
      const infernoBlend = isExploding
        ? 1
        : Math.min(1, Math.max(0, (smoothIntensity - 1.18) / 0.55));
      const hearthH = Math.min(height - 4, 42 + smoothIntensity * 24 + (isExploding ? 24 : 0));

      ctx.globalCompositeOperation = 'lighter';

      // 1A. Blue Hearth Glow anchored over Blue Chips box
      const blueHearth = ctx.createLinearGradient(0, baseLineY - hearthH, 0, height);
      blueHearth.addColorStop(0, 'rgba(14, 165, 233, 0)');
      blueHearth.addColorStop(0.5, `rgba(0, 119, 204, ${0.24 + norm * 0.26})`);
      blueHearth.addColorStop(0.84, `rgba(56, 189, 248, ${0.34 + norm * 0.28})`);
      blueHearth.addColorStop(1, `rgba(186, 230, 253, ${0.3 + norm * 0.32})`);
      ctx.fillStyle = blueHearth;
      const blueSpanExpand = infernoBlend * width * 0.06;
      ctx.fillRect(
        Math.max(2, cLeft - blueSpanExpand),
        baseLineY - hearthH,
        Math.max(24, cRight - cLeft + blueSpanExpand * 1.5),
        hearthH + 6
      );

      // 1B. Red Hearth Glow anchored over Red Mult box
      const redHearth = ctx.createLinearGradient(0, baseLineY - hearthH, 0, height);
      redHearth.addColorStop(0, 'rgba(239, 68, 68, 0)');
      redHearth.addColorStop(0.5, `rgba(217, 56, 41, ${0.24 + norm * 0.26})`);
      redHearth.addColorStop(0.84, `rgba(249, 115, 22, ${0.34 + norm * 0.28})`);
      redHearth.addColorStop(1, `rgba(254, 240, 138, ${0.28 + norm * 0.3})`);
      ctx.fillStyle = redHearth;
      const redSpanExpand = infernoBlend * width * 0.06;
      ctx.fillRect(
        Math.max(2, mLeft - redSpanExpand * 0.5),
        baseLineY - hearthH,
        Math.max(24, mRight - mLeft + redSpanExpand * 1.5),
        hearthH + 6
      );

      // 1C. Full-Zone Purple Transitional Bridge Hearth when overkill engulfs the calculation zone
      if (infernoBlend > 0.03) {
        const purpleHearth = ctx.createLinearGradient(0, baseLineY - hearthH * 1.15, 0, height);
        purpleHearth.addColorStop(0, 'rgba(139, 92, 246, 0)');
        purpleHearth.addColorStop(0.45, `rgba(168, 85, 247, ${0.34 * infernoBlend})`);
        purpleHearth.addColorStop(0.82, `rgba(217, 70, 239, ${0.36 * infernoBlend})`);
        purpleHearth.addColorStop(1, `rgba(245, 208, 254, ${0.34 * infernoBlend})`);
        ctx.fillStyle = purpleHearth;
        ctx.fillRect(4, baseLineY - hearthH * 1.15, width - 8, hearthH * 1.15 + 6);
      }

      // 2. Layered Flame Tongues (Blue Chips, Red Mult, + Purple Overkill Bridge)
      for (let i = 0; i < FLAME_RIBBONS.length; i++) {
        const rb = FLAME_RIBBONS[i];
        if (rb.zone === 'bridge' && infernoBlend <= 0.04) continue;

        let zoneStart = cLeft;
        let zoneEnd = cRight;
        if (rb.zone === 'red') {
          zoneStart = mLeft;
          zoneEnd = mRight;
        } else if (rb.zone === 'bridge') {
          zoneStart = bridgeLeft * (1 - infernoBlend * 0.65) + 8 * (infernoBlend * 0.65);
          zoneEnd = bridgeRight * (1 - infernoBlend * 0.65) + (width - 8) * (infernoBlend * 0.65);
        }

        const speedMult = 1 + norm * 0.68;
        const waveA = Math.sin(t * rb.speed * speedMult + rb.phase);
        const waveB = Math.cos(t * (rb.speed * 1.43) * speedMult + rb.phase * 1.7);
        const cx =
          zoneStart +
          rb.localT * Math.max(20, zoneEnd - zoneStart) +
          waveA * (rb.sway * (0.6 + norm * 0.55));

        const zoneScale = rb.zone === 'bridge' ? infernoBlend : 1;
        const tongueW =
          rb.width *
          (0.76 + norm * 0.52 + infernoBlend * 0.16) *
          (width / 290) *
          (rb.zone === 'bridge' ? 0.65 + 0.45 * infernoBlend : 1);

        const rawH =
          (24 + smoothIntensity * 31) *
          rb.heightBias *
          (0.86 + 0.16 * waveA + 0.08 * waveB) *
          (rb.zone === 'bridge' ? 0.55 + 0.58 * infernoBlend : 1);
        const tongueH = Math.min(height - 8, Math.max(12, rawH));
        const tipX = cx + waveB * (rb.sway * 1.1);
        const tipY = baseLineY - tongueH;

        const outerGrad = ctx.createLinearGradient(cx, baseLineY + 4, tipX, tipY);
        const coreGrad = ctx.createLinearGradient(cx, baseLineY + 2, tipX, tipY + tongueH * 0.36);

        if (rb.zone === 'blue') {
          outerGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.58 + norm * 0.28) * zoneScale})`);
          outerGrad.addColorStop(0.5, `rgba(0, 119, 204, ${(0.52 + norm * 0.24) * zoneScale})`);
          outerGrad.addColorStop(
            0.84,
            infernoBlend > 0.35
              ? `rgba(139, 92, 246, ${0.3 * infernoBlend})`
              : 'rgba(14, 165, 233, 0.18)'
          );
          outerGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

          coreGrad.addColorStop(0, `rgba(236, 254, 255, ${0.62 + norm * 0.25})`);
          coreGrad.addColorStop(0.55, `rgba(125, 211, 252, ${0.48 + norm * 0.24})`);
          coreGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else if (rb.zone === 'red') {
          outerGrad.addColorStop(0, `rgba(249, 115, 22, ${(0.58 + norm * 0.28) * zoneScale})`);
          outerGrad.addColorStop(0.48, `rgba(217, 56, 41, ${(0.54 + norm * 0.26) * zoneScale})`);
          outerGrad.addColorStop(
            0.84,
            infernoBlend > 0.35
              ? `rgba(217, 70, 239, ${0.28 * infernoBlend})`
              : 'rgba(220, 38, 38, 0.18)'
          );
          outerGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');

          coreGrad.addColorStop(0, `rgba(254, 249, 195, ${0.6 + norm * 0.26})`);
          coreGrad.addColorStop(0.55, `rgba(251, 146, 60, ${0.48 + norm * 0.24})`);
          coreGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        } else {
          // Purple / Violet transitional bridge flames connecting Blue Chips & Red Mult
          outerGrad.addColorStop(0, `rgba(192, 132, 252, ${0.64 * infernoBlend})`);
          outerGrad.addColorStop(0.48, `rgba(139, 92, 246, ${0.56 * infernoBlend})`);
          outerGrad.addColorStop(0.84, `rgba(217, 70, 239, ${0.34 * infernoBlend})`);
          outerGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');

          coreGrad.addColorStop(0, `rgba(253, 244, 255, ${0.68 * infernoBlend})`);
          coreGrad.addColorStop(0.52, `rgba(216, 180, 254, ${0.52 * infernoBlend})`);
          coreGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
        }

        // Outer Flame Tongue
        ctx.beginPath();
        ctx.moveTo(cx - tongueW * 0.75, baseLineY + 5);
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
          baseLineY + 5
        );
        ctx.closePath();
        ctx.fillStyle = outerGrad;
        ctx.fill();

        // Inner Core Tongue
        const coreH = tongueH * (0.56 + norm * 0.14);
        const coreW = tongueW * 0.46;
        const coreTipY = baseLineY - coreH;
        ctx.beginPath();
        ctx.moveTo(cx - coreW * 0.72, baseLineY + 3);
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
          baseLineY + 3
        );
        ctx.closePath();
        ctx.fillStyle = coreGrad;
        ctx.fill();
      }

      // 3. Pooled Embers (Blue over Chips, Red over Mult, Purple/Gold over Bridge/Full Zone)
      if (activeRef.current) {
        const spawnRate = (12 + norm * 34) * (isExploding ? 1.85 : 1);
        const expected = spawnRate * dt;
        const whole =
          Math.floor(expected) + (Math.random() < expected - Math.floor(expected) ? 1 : 0);
        for (let s = 0; s < whole; s++) {
          const roll = Math.random();
          if (infernoBlend > 0.14 && roll < 0.26 * infernoBlend + 0.12) {
            const x =
              infernoBlend > 0.55
                ? 8 + Math.random() * Math.max(20, width - 16)
                : bridgeLeft + Math.random() * Math.max(16, bridgeRight - bridgeLeft);
            spawnEmber('bridge', x, baseLineY - Math.random() * 10, isExploding ? Math.min(1.8, norm + 0.65) : norm);
          } else if (roll < 0.52) {
            const x = cLeft + Math.random() * Math.max(16, cRight - cLeft);
            spawnEmber('blue', x, baseLineY - Math.random() * 10, isExploding ? Math.min(1.8, norm + 0.65) : norm);
          } else {
            const x = mLeft + Math.random() * Math.max(16, mRight - mLeft);
            spawnEmber('red', x, baseLineY - Math.random() * 10, isExploding ? Math.min(1.8, norm + 0.65) : norm);
          }
        }
      }

      let anyAlive = false;
      for (let i = 0; i < MAX_EMBERS; i++) {
        const e = embers[i];
        if (!e.alive) continue;
        e.life += dt;
        if (e.life >= e.maxLife || e.y < 2) {
          e.alive = false;
          continue;
        }
        anyAlive = true;
        e.x += e.vx * dt + Math.sin(t * 7 + e.hueShift * 10) * 14 * dt;
        e.y += e.vy * dt;
        const alpha = Math.max(0, 1 - e.life / e.maxLife);
        const radius = e.size * (0.4 + alpha * 0.65);

        ctx.beginPath();
        ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
        if (e.zone === 'blue') {
          ctx.fillStyle =
            e.hueShift > 0.6
              ? `rgba(186, 230, 253, ${alpha * 0.94})`
              : `rgba(56, 189, 248, ${alpha * 0.9})`;
        } else if (e.zone === 'red') {
          ctx.fillStyle =
            e.hueShift > 0.65
              ? `rgba(254, 240, 138, ${alpha * 0.94})`
              : `rgba(239, 68, 68, ${alpha * 0.92})`;
        } else {
          ctx.fillStyle =
            e.hueShift > 0.55
              ? `rgba(233, 213, 255, ${alpha * 0.95})`
              : `rgba(168, 85, 247, ${alpha * 0.92})`;
        }
        ctx.fill();
      }

      ctx.restore();
      if (activeRef.current || anyAlive) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const startLoopIfNeeded = () => {
      if (!rafId && !document.hidden && activeRef.current) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoopIfNeeded();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoopIfNeeded();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [active]);

  if (!active) return null;

  const isInferno = intensity >= 1.25;
  const flameRisePx = Math.round(
    (explosionMode ? 94 : 58) + Math.min(1.5, Math.max(0, intensity - 0.45)) * (explosionMode ? 40 : 28)
  );
  const rootEmbedPx = 8;
  const canvasHeightPx = flameRisePx + rootEmbedPx;
  const canvasTopPx = Math.round(boxesTopPx - flameRisePx);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-visible z-0 ${className}`}
      aria-hidden="true"
    >
      {/* Dual-zone or merged full-zone perimeter heat glow anchored around boxes */}
      <div
        className="absolute inset-x-0.5 bottom-0 rounded-xl transition-all duration-300"
        style={{
          top: `${Math.max(-6, Math.round(boxesTopPx - 10))}px`,
          boxShadow: explosionMode
            ? '0 -20px 44px rgba(250,204,21,0.62), 0 0 38px rgba(239,68,68,0.62), -24px 0 32px rgba(56,189,248,0.52), 24px 0 32px rgba(249,115,22,0.58)'
            : isInferno
            ? '0 -12px 28px rgba(168,85,247,0.48), -16px 0 22px rgba(14,165,233,0.36), 16px 0 22px rgba(239,68,68,0.38)'
            : 'inset 20px 0 22px -18px rgba(56,189,248,0.42), inset -20px 0 22px -18px rgba(239,68,68,0.44)',
        }}
      />

      {/* >10x Explosive Fracture Overlay + Shockwave Blast Rings + Radial Shards */}
      {explosionMode && (
        <div
          data-testid="daglatro-scoreboard-explosion"
          className="pointer-events-none absolute -inset-3 overflow-visible z-20"
        >
          {/* Expanding plasma shockwave rings bursting out of the scoreboard */}
          <div className="animate-daglatro-explosion-ring absolute left-1/2 top-1/2 w-28 h-28 rounded-full border-2 border-[#FEF08A]" />
          <div
            className="animate-daglatro-explosion-ring absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-2 border-[#F97316]"
            style={{ animationDelay: '0.28s' }}
          />
          <div
            className="animate-daglatro-explosion-ring absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-2 border-[#38BDF8]"
            style={{ animationDelay: '0.56s' }}
          />

          {/* Glowing molten fracture cracks tearing across scoreboard rim */}
          <svg
            viewBox="0 0 280 120"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-90 drop-shadow-[0_0_6px_rgba(254,240,138,0.95)]"
          >
            <path d="M22 4 L38 22 L28 38 L44 50" stroke="#FEF08A" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M256 6 L236 26 L248 44 L224 58" stroke="#FDE047" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M18 116 L40 94 L32 82 L54 74" stroke="#38BDF8" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M262 114 L240 92 L248 76 L228 66" stroke="#FB923C" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M138 2 L144 18 L136 28" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M142 118 L135 102 L146 92" stroke="#F472B6" strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>

          {/* Radial spark shrapnel blasting outward */}
          {[
            { x: -64, y: -58, c: '#7DD3FC', d: 0 },
            { x: -34, y: -86, c: '#FEF08A', d: 0.12 },
            { x: 18, y: -92, c: '#FFFFFF', d: 0.24 },
            { x: 58, y: -66, c: '#FB923C', d: 0.08 },
            { x: 86, y: -22, c: '#EF4444', d: 0.36 },
            { x: -84, y: -12, c: '#38BDF8', d: 0.42 },
            { x: 74, y: 42, c: '#FACC15', d: 0.2 },
            { x: -72, y: 48, c: '#C084FC', d: 0.5 },
            { x: 0, y: 66, c: '#F97316', d: 0.32 },
            { x: 40, y: 64, c: '#FEF08A', d: 0.62 },
          ].map((sp, idx) => (
            <span
              key={idx}
              className="animate-daglatro-explosion-spark absolute left-1/2 top-1/2 w-2.5 h-2.5"
              style={
                {
                  backgroundColor: sp.c,
                  boxShadow: `0 0 8px ${sp.c}`,
                  '--exp-x': `${sp.x}px`,
                  '--exp-y': `${sp.y}px`,
                  animationDelay: `${sp.d}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Static reduced-motion / SW-mode fallback flames */}
      <div
        className="hidden [@media(prefers-reduced-motion:reduce)]:block sw-fire-fallback-show absolute inset-x-2 rounded-t-xl opacity-80"
        style={{
          top: `${Math.max(-14, Math.round(boxesTopPx - 26))}px`,
          height: '30px',
          background: explosionMode
            ? 'linear-gradient(90deg, rgba(56,189,248,0.85) 0%, rgba(254,240,138,0.92) 50%, rgba(239,68,68,0.9) 100%)'
            : isInferno
            ? 'linear-gradient(90deg, rgba(14,165,233,0.68) 0%, rgba(168,85,247,0.72) 50%, rgba(239,68,68,0.72) 100%)'
            : 'linear-gradient(90deg, rgba(14,165,233,0.6) 0%, rgba(14,165,233,0.5) 42%, transparent 48%, transparent 52%, rgba(239,68,68,0.5) 58%, rgba(239,68,68,0.65) 100%)',
        }}
      />
      <canvas
        ref={canvasRef}
        className={`absolute left-0 right-0 w-full block [@media(prefers-reduced-motion:reduce)]:hidden ${
          explosionMode ? '-mx-3 w-[calc(100%+24px)]' : ''
        }`}
        style={{ top: `${canvasTopPx}px`, height: `${canvasHeightPx}px` }}
      />
    </div>
  );
};
