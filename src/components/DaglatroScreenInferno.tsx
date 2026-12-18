import React, { useEffect, useRef } from 'react';

interface DaglatroScreenInfernoProps {
  active: boolean;
  ratio: number;
}

interface ScreenEmber {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  width: number;
  life: number;
  maxLife: number;
  palette: 'blue' | 'gold' | 'crimson' | 'violet';
  phase: number;
}

interface EdgeFlameSpec {
  side: 'bottom' | 'left' | 'right';
  t: number; // 0..1 position along edge
  widthFrac: number;
  speed: number;
  phase: number;
  heightBias: number;
  palette: 'blue' | 'crimson' | 'violet' | 'gold';
}

const MAX_SCREEN_EMBERS = 96;

const EDGE_FLAMES: readonly EdgeFlameSpec[] = [
  // Bottom roaring curtain: blue plasma on left -> violet collision center -> crimson/gold right
  { side: 'bottom', t: 0.03, widthFrac: 0.11, speed: 3.9, phase: 0.2, heightBias: 1.05, palette: 'blue' },
  { side: 'bottom', t: 0.12, widthFrac: 0.12, speed: 4.5, phase: 1.4, heightBias: 0.92, palette: 'blue' },
  { side: 'bottom', t: 0.22, widthFrac: 0.11, speed: 4.1, phase: 2.7, heightBias: 0.85, palette: 'blue' },
  { side: 'bottom', t: 0.33, widthFrac: 0.12, speed: 4.8, phase: 0.8, heightBias: 0.94, palette: 'violet' },
  { side: 'bottom', t: 0.44, widthFrac: 0.13, speed: 5.2, phase: 2.1, heightBias: 1.02, palette: 'violet' },
  { side: 'bottom', t: 0.56, widthFrac: 0.13, speed: 4.9, phase: 3.4, heightBias: 1.0, palette: 'violet' },
  { side: 'bottom', t: 0.67, widthFrac: 0.12, speed: 4.6, phase: 1.1, heightBias: 0.92, palette: 'gold' },
  { side: 'bottom', t: 0.78, widthFrac: 0.11, speed: 4.3, phase: 2.9, heightBias: 0.88, palette: 'crimson' },
  { side: 'bottom', t: 0.88, widthFrac: 0.12, speed: 4.7, phase: 0.6, heightBias: 0.95, palette: 'crimson' },
  { side: 'bottom', t: 0.97, widthFrac: 0.11, speed: 4.0, phase: 3.8, heightBias: 1.08, palette: 'crimson' },
  // Left edge climbing plasma wall
  { side: 'left', t: 0.14, widthFrac: 0.16, speed: 4.3, phase: 0.5, heightBias: 0.82, palette: 'blue' },
  { side: 'left', t: 0.36, widthFrac: 0.18, speed: 4.8, phase: 1.9, heightBias: 0.95, palette: 'blue' },
  { side: 'left', t: 0.60, widthFrac: 0.20, speed: 5.1, phase: 3.1, heightBias: 1.05, palette: 'blue' },
  { side: 'left', t: 0.82, widthFrac: 0.22, speed: 4.6, phase: 0.9, heightBias: 1.12, palette: 'violet' },
  // Right edge climbing solar crimson wall
  { side: 'right', t: 0.14, widthFrac: 0.16, speed: 4.4, phase: 1.2, heightBias: 0.84, palette: 'crimson' },
  { side: 'right', t: 0.36, widthFrac: 0.18, speed: 4.9, phase: 2.5, heightBias: 0.96, palette: 'gold' },
  { side: 'right', t: 0.60, widthFrac: 0.20, speed: 5.3, phase: 0.3, heightBias: 1.06, palette: 'crimson' },
  { side: 'right', t: 0.82, widthFrac: 0.22, speed: 4.7, phase: 3.5, heightBias: 1.14, palette: 'gold' },
];

function paletteColors(palette: EdgeFlameSpec['palette'], alphaScale: number): [string, string, string] {
  if (palette === 'blue') {
    return [
      `rgba(186, 230, 253, ${0.52 * alphaScale})`,
      `rgba(14, 165, 233, ${0.42 * alphaScale})`,
      'rgba(0, 119, 204, 0)',
    ];
  }
  if (palette === 'violet') {
    return [
      `rgba(245, 208, 254, ${0.48 * alphaScale})`,
      `rgba(168, 85, 247, ${0.40 * alphaScale})`,
      'rgba(109, 40, 217, 0)',
    ];
  }
  if (palette === 'gold') {
    return [
      `rgba(254, 249, 195, ${0.52 * alphaScale})`,
      `rgba(249, 115, 22, ${0.44 * alphaScale})`,
      'rgba(234, 88, 12, 0)',
    ];
  }
  return [
    `rgba(254, 215, 170, ${0.5 * alphaScale})`,
    `rgba(220, 38, 38, ${0.44 * alphaScale})`,
    'rgba(153, 27, 27, 0)',
  ];
}

export const DaglatroScreenInferno: React.FC<DaglatroScreenInfernoProps> = ({ active, ratio }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ratioRef = useRef(ratio);
  const activeRef = useRef(active);
  ratioRef.current = ratio;
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active || typeof window === 'undefined') return;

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
    let entryBlend = 0;

    const embers: ScreenEmber[] = Array.from({ length: MAX_SCREEN_EMBERS }, () => ({
      alive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      len: 10,
      width: 2,
      life: 0,
      maxLife: 1,
      palette: 'gold',
      phase: 0,
    }));

    const spawnEmber = (boost: number) => {
      for (let i = 0; i < MAX_SCREEN_EMBERS; i++) {
        const e = embers[i];
        if (!e.alive) {
          const edgePick = Math.random();
          e.alive = true;
          if (edgePick < 0.72) {
            e.x = Math.random() * width;
            e.y = height + 8;
            e.vx = (Math.random() - 0.5) * 90;
            e.vy = -(160 + Math.random() * (240 + boost * 130));
          } else if (edgePick < 0.86) {
            e.x = -8;
            e.y = height * (0.25 + Math.random() * 0.75);
            e.vx = 85 + Math.random() * 140;
            e.vy = -(120 + Math.random() * 200);
          } else {
            e.x = width + 8;
            e.y = height * (0.25 + Math.random() * 0.75);
            e.vx = -(85 + Math.random() * 140);
            e.vy = -(120 + Math.random() * 200);
          }
          e.palette =
            e.x < width * 0.34
              ? Math.random() < 0.72
                ? 'blue'
                : 'violet'
              : e.x > width * 0.66
              ? Math.random() < 0.5
                ? 'crimson'
                : 'gold'
              : Math.random() < 0.55
              ? 'violet'
              : 'gold';
          e.len = 10 + Math.random() * (18 + boost * 10);
          e.width = 1.4 + Math.random() * 2.2;
          e.life = 0;
          e.maxLife = 0.65 + Math.random() * 0.85;
          e.phase = Math.random() * Math.PI * 2;
          return;
        }
      }
    };

    const resize = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      width = Math.max(320, window.innerWidth);
      height = Math.max(400, window.innerHeight);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFrame = (now: number) => {
      if (document.hidden || !activeRef.current) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;
      entryBlend = Math.min(1, entryBlend + dt * 3.8);

      const t = now * 0.001;
      const ratioBoost = Math.min(1, Math.max(0, Math.log10(Math.max(20, ratioRef.current) / 20) * 0.85));
      const alphaScale = (0.72 + ratioBoost * 0.28) * entryBlend;
      const pulse = 0.92 + 0.08 * Math.sin(t * 7.5);
      const isCompact = width < 640;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Atmospheric perimeter heat glow (leaves center cards completely crisp & legible)
      ctx.globalCompositeOperation = 'lighter';
      const bottomBandH = height * (isCompact ? 0.22 : 0.27) * (1 + ratioBoost * 0.16) * pulse;
      const bottomGrad = ctx.createLinearGradient(0, height - bottomBandH, 0, height);
      bottomGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      bottomGrad.addColorStop(0.55, `rgba(217, 70, 239, ${0.14 * alphaScale})`);
      bottomGrad.addColorStop(0.82, `rgba(249, 115, 22, ${0.26 * alphaScale})`);
      bottomGrad.addColorStop(1, `rgba(254, 240, 138, ${0.32 * alphaScale})`);
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, height - bottomBandH, width, bottomBandH);

      const sideW = width * (isCompact ? 0.15 : 0.13) * (1 + ratioBoost * 0.2) * pulse;
      const leftGrad = ctx.createLinearGradient(0, 0, sideW, 0);
      leftGrad.addColorStop(0, `rgba(56, 189, 248, ${0.34 * alphaScale})`);
      leftGrad.addColorStop(0.5, `rgba(14, 165, 233, ${0.16 * alphaScale})`);
      leftGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = leftGrad;
      ctx.fillRect(0, 0, sideW, height);

      const rightGrad = ctx.createLinearGradient(width, 0, width - sideW, 0);
      rightGrad.addColorStop(0, `rgba(239, 68, 68, ${0.36 * alphaScale})`);
      rightGrad.addColorStop(0.5, `rgba(249, 115, 22, ${0.17 * alphaScale})`);
      rightGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = rightGrad;
      ctx.fillRect(width - sideW, 0, sideW, height);

      // 2. Corner thermal flare blooms
      const cornerR = Math.min(width, height) * (0.28 + ratioBoost * 0.08) * pulse;
      const drawCornerBloom = (cx: number, cy: number, c0: string, c1: string) => {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cornerR);
        g.addColorStop(0, c0);
        g.addColorStop(0.45, c1);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - cornerR, cy - cornerR, cornerR * 2, cornerR * 2);
      };
      drawCornerBloom(0, height, `rgba(186,230,253,${0.48 * alphaScale})`, `rgba(14,165,233,${0.26 * alphaScale})`);
      drawCornerBloom(width, height, `rgba(254,240,138,${0.48 * alphaScale})`, `rgba(239,68,68,${0.28 * alphaScale})`);
      drawCornerBloom(0, 0, `rgba(125,211,252,${0.26 * alphaScale})`, `rgba(168,85,247,${0.14 * alphaScale})`);
      drawCornerBloom(width, 0, `rgba(251,146,60,${0.28 * alphaScale})`, `rgba(220,38,38,${0.16 * alphaScale})`);

      // 3. Sculpted roaring flame tongues wrapping the bottom, left & right edges
      for (let i = 0; i < EDGE_FLAMES.length; i++) {
        const fl = EDGE_FLAMES[i];
        const waveA = Math.sin(t * fl.speed + fl.phase);
        const waveB = Math.cos(t * fl.speed * 1.47 + fl.phase * 1.8);
        const [cCore, cMid, cTip] = paletteColors(fl.palette, alphaScale);

        if (fl.side === 'bottom') {
          const cx = fl.t * width + waveA * 18;
          const halfW = fl.widthFrac * width * (0.72 + 0.16 * waveB);
          const tongueH =
            height * (isCompact ? 0.16 : 0.21) * fl.heightBias * (0.85 + 0.2 * waveA) * (1 + ratioBoost * 0.22);
          const tipX = cx + waveB * 26;
          const tipY = height - tongueH;
          const grad = ctx.createLinearGradient(cx, height + 10, tipX, tipY);
          grad.addColorStop(0, cCore);
          grad.addColorStop(0.5, cMid);
          grad.addColorStop(1, cTip);
          ctx.beginPath();
          ctx.moveTo(cx - halfW, height + 10);
          ctx.bezierCurveTo(cx - halfW * 0.9, height - tongueH * 0.4, tipX - halfW * 0.3, tipY + tongueH * 0.25, tipX, tipY);
          ctx.bezierCurveTo(tipX + halfW * 0.3, tipY + tongueH * 0.25, cx + halfW * 0.9, height - tongueH * 0.4, cx + halfW, height + 10);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
        } else {
          const isLeft = fl.side === 'left';
          const baseX = isLeft ? -10 : width + 10;
          const dir = isLeft ? 1 : -1;
          const cy = fl.t * height + waveA * 14;
          const halfH = fl.widthFrac * height * 0.56;
          const reach =
            width * (isCompact ? 0.14 : 0.12) * fl.heightBias * (0.84 + 0.2 * waveA) * (1 + ratioBoost * 0.25);
          const tipX = baseX + dir * reach;
          const tipY = cy - reach * 0.35 + waveB * 18;
          const grad = ctx.createLinearGradient(baseX, cy, tipX, tipY);
          grad.addColorStop(0, cCore);
          grad.addColorStop(0.48, cMid);
          grad.addColorStop(1, cTip);
          ctx.beginPath();
          ctx.moveTo(baseX, cy - halfH);
          ctx.bezierCurveTo(baseX + dir * reach * 0.45, cy - halfH * 0.55, tipX - dir * reach * 0.2, tipY - halfH * 0.2, tipX, tipY);
          ctx.bezierCurveTo(tipX - dir * reach * 0.2, tipY + halfH * 0.25, baseX + dir * reach * 0.45, cy + halfH * 0.55, baseX, cy + halfH);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
        }
      }

      // 4. Cross-screen spark & ember storm streaks
      const spawnExpected = (36 + ratioBoost * 34) * dt;
      const toSpawn = Math.floor(spawnExpected) + (Math.random() < spawnExpected % 1 ? 1 : 0);
      for (let s = 0; s < toSpawn; s++) spawnEmber(ratioBoost);

      ctx.lineCap = 'round';
      for (let i = 0; i < MAX_SCREEN_EMBERS; i++) {
        const e = embers[i];
        if (!e.alive) continue;
        e.life += dt;
        if (e.life >= e.maxLife || e.y < -40 || e.x < -60 || e.x > width + 60) {
          e.alive = false;
          continue;
        }
        e.x += (e.vx + Math.sin(t * 6 + e.phase) * 42) * dt;
        e.y += e.vy * dt;
        const lifeT = e.life / e.maxLife;
        const alpha = Math.sin(Math.min(1, lifeT) * Math.PI) * 0.92 * entryBlend;
        const speed = Math.hypot(e.vx, e.vy) || 1;
        const tx = (e.vx / speed) * e.len;
        const ty = (e.vy / speed) * e.len;
        ctx.strokeStyle =
          e.palette === 'blue'
            ? `rgba(125, 211, 252, ${alpha})`
            : e.palette === 'violet'
            ? `rgba(216, 180, 254, ${alpha})`
            : e.palette === 'gold'
            ? `rgba(254, 240, 138, ${alpha})`
            : `rgba(252, 165, 165, ${alpha})`;
        ctx.lineWidth = e.width * (1 - lifeT * 0.45);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - tx, e.y - ty);
        ctx.stroke();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId && activeRef.current) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      data-testid="daglatro-screen-inferno"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35] overflow-hidden"
    >
      {/* Crisp pulsing perimeter frame so the entire screen feels engulfed in plasma heat */}
      <div className="animate-daglatro-inferno-vignette absolute inset-0" />
      {/* Static fallback for reduced-motion / software render mode */}
      <div className="hidden [@media(prefers-reduced-motion:reduce)]:block sw-fire-fallback-show absolute inset-0 border-[6px] border-[#F97316]/70 shadow-[inset_0_0_90px_rgba(239,68,68,0.45),inset_0_0_160px_rgba(14,165,233,0.3)]" />
      <canvas
        ref={canvasRef}
        className="w-full h-full block [@media(prefers-reduced-motion:reduce)]:hidden"
      />
    </div>
  );
};
