import { useEffect, useRef, useState } from 'react';

interface SnowflakeParticle {
  id: number;
  baseXFrac: number;
  y: number;
  speedY: number;
  sizePx: number;
  swayAmpPx: number;
  swayFreq: number;
  gustAmpPx: number;
  gustFreq: number;
  phase: number;
  rotDeg: number;
  rotVel: number;
  rollPhase: number;
  rollSpeed: number;
  opacity: number;
  variant: 0 | 1 | 2;
  ageSec: number;
}

const SPAWN_INTERVAL_MS = 5000;

function SnowflakeCrystalSvg({ variant }: { variant: 0 | 1 | 2 }) {
  return (
    <svg
      viewBox="-24 -24 48 48"
      className="w-full h-full overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      {/* Inner hexagonal ice core */}
      <polygon
        points="0,-5 4.33,-2.5 4.33,2.5 0,5 -4.33,2.5 -4.33,-2.5"
        stroke="#FFFFFF"
        strokeWidth="1.25"
        fill="rgba(224,242,254,0.42)"
      />
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          {/* Primary crystal rib */}
          <line
            x1="0"
            y1="-4.5"
            x2="0"
            y2="-21"
            stroke="#FFFFFF"
            strokeWidth={variant === 1 ? '1.55' : '1.35'}
            strokeLinecap="round"
          />
          {/* Outer V-barb chevron */}
          <polyline
            points="-5.2,-12 0,-16.8 5.2,-12"
            stroke="#E0F2FE"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Inner mid-rib chevron */}
          <polyline
            points="-3.4,-7.4 0,-10.5 3.4,-7.4"
            stroke="#BAE6FD"
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {variant !== 2 && (
            <>
              <line
                x1="0"
                y1="-19"
                x2="-2.2"
                y2="-21.4"
                stroke="#FFFFFF"
                strokeWidth="1.05"
                strokeLinecap="round"
              />
              <line
                x1="0"
                y1="-19"
                x2="2.2"
                y2="-21.4"
                stroke="#FFFFFF"
                strokeWidth="1.05"
                strokeLinecap="round"
              />
            </>
          )}
          {variant === 1 && (
            <circle cx="0" cy="-21.5" r="1.2" fill="#FFFFFF" />
          )}
        </g>
      ))}
    </svg>
  );
}

export function ChristmasSnowOverlay({ active }: { active: boolean }) {
  const [flakes, setFlakes] = useState<SnowflakeParticle[]>([]);
  const particlesRef = useRef<SnowflakeParticle[]>([]);
  const nodeMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const nextIdRef = useRef(1);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      particlesRef.current = [];
      setFlakes([]);
      return;
    }

    const spawnFlake = () => {
      const id = nextIdRef.current++;
      const depth = 0.65 + Math.random() * 0.65;
      const particle: SnowflakeParticle = {
        id,
        baseXFrac: 0.05 + Math.random() * 0.9,
        y: -36,
        speedY: (36 + Math.random() * 20) * (0.8 + depth * 0.3),
        sizePx: Math.round(18 + depth * 12),
        swayAmpPx: 14 + Math.random() * 18,
        swayFreq: 0.65 + Math.random() * 0.55,
        gustAmpPx: 8 + Math.random() * 14,
        gustFreq: 0.22 + Math.random() * 0.18,
        phase: Math.random() * Math.PI * 2,
        rotDeg: Math.random() * 360,
        rotVel: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 22),
        rollPhase: Math.random() * Math.PI * 2,
        rollSpeed: 0.8 + Math.random() * 0.9,
        opacity: 0.72 + Math.random() * 0.26,
        variant: (id % 3) as 0 | 1 | 2,
        ageSec: 0,
      };
      particlesRef.current = [...particlesRef.current, particle];
      setFlakes(particlesRef.current);
    };

    // Immediate first flake on turn-on, then 1 snowflake every 5 seconds
    spawnFlake();
    const spawnTimer = window.setInterval(spawnFlake, SPAWN_INTERVAL_MS);

    let rafId = 0;
    let lastMs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - lastMs) * 0.001));
      lastMs = now;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let removedAny = false;

      const alive: SnowflakeParticle[] = [];
      for (const f of particlesRef.current) {
        f.ageSec += dt;
        // Realistic light air-resistance fall with gentle breeze updraft modulation
        const driftScale = 0.88 + 0.16 * Math.cos(f.ageSec * 1.1 + f.phase);
        f.y += f.speedY * driftScale * dt;
        f.rotDeg = (f.rotDeg + f.rotVel * dt) % 360;
        f.rollPhase += f.rollSpeed * dt;

        if (f.y > vh + 56) {
          removedAny = true;
          continue;
        }
        alive.push(f);

        const el = nodeMapRef.current.get(f.id);
        if (el) {
          const x =
            f.baseXFrac * vw +
            Math.sin(f.ageSec * f.swayFreq + f.phase) * f.swayAmpPx +
            Math.sin(f.ageSec * f.gustFreq + f.phase * 0.7) * f.gustAmpPx;
          // Gentle aerodynamic tumble foreshortening as the ice crystal catches air currents
          const tumbleScaleX = 0.62 + 0.38 * Math.cos(f.rollPhase);
          const fadeIn = Math.min(1, Math.max(0, (f.y + 32) / 48));
          const fadeOut = f.y > vh - 70 ? Math.max(0, (vh + 56 - f.y) / 126) : 1;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${f.y.toFixed(1)}px, 0) scaleX(${tumbleScaleX.toFixed(3)}) rotate(${f.rotDeg.toFixed(1)}deg)`;
          el.style.opacity = (f.opacity * fadeIn * fadeOut).toFixed(3);
        }
      }

      if (removedAny) {
        particlesRef.current = alive;
        setFlakes(alive);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.clearInterval(spawnTimer);
      window.cancelAnimationFrame(rafId);
      particlesRef.current = [];
    };
  }, [active]);

  if (!active || flakes.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="christmas-snow-overlay"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
    >
      {flakes.map((flake) => (
        <div
          key={flake.id}
          ref={(el) => {
            if (el) nodeMapRef.current.set(flake.id, el);
            else nodeMapRef.current.delete(flake.id);
          }}
          style={{
            width: `${flake.sizePx}px`,
            height: `${flake.sizePx}px`,
            opacity: 0,
            filter: 'drop-shadow(0 0 5px rgba(186, 230, 253, 0.85))',
            willChange: 'transform, opacity',
          }}
          className="absolute top-0 left-0 -ml-3"
        >
          <SnowflakeCrystalSvg variant={flake.variant} />
        </div>
      ))}
    </div>
  );
}
