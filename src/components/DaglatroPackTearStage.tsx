import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import {
  BOOSTER_PACK_MAP,
  type BoosterPackId,
  type BoosterPackKind,
} from '../data/daglatroCatalog';
import {
  computePackTearingPhase,
  computeTearKinematics,
  getPackBurstProfile,
  type PackBurstPhase,
} from '../utils/packPhysics';
import { soundEngine } from '../utils/soundEngine';

interface DaglatroPackTearStageProps {
  packId: BoosterPackId;
  onTearComplete: () => void;
}

interface TearParticle {
  id: number;
  angleRad: number;
  distancePx: number;
  sizePx: number;
  color: string;
}

function getPackThemePalette(kind: BoosterPackKind): {
  primary: string;
  secondary: string;
  badgeText: string;
  labelEs: string;
} {
  switch (kind) {
    case 'umamusume':
      return {
        primary: '#10B981',
        secondary: '#FBBF24',
        badgeText: 'TRACEN FOLIO',
        labelEs: 'Sobre Umamusume',
      };
    case 'warframe':
      return {
        primary: '#F59E0B',
        secondary: '#22D3EE',
        badgeText: 'WARFRAME FOLIO',
        labelEs: 'Sobre Warframe',
      };
    case 'spectral':
      return {
        primary: '#8B5CF6',
        secondary: '#67E8F9',
        badgeText: 'SPECTRAL',
        labelEs: 'Sobre Espectral',
      };
    case 'arcana':
      return {
        primary: '#A855F7',
        secondary: '#FDE047',
        badgeText: 'ARCANA',
        labelEs: 'Sobre Arcano',
      };
    case 'celestial':
      return {
        primary: '#0EA5E9',
        secondary: '#BAE6FD',
        badgeText: 'CELESTIAL',
        labelEs: 'Sobre Celestial',
      };
    case 'buffoon':
      return {
        primary: '#F59E0B',
        secondary: '#F87171',
        badgeText: 'BUFFOON',
        labelEs: 'Sobre de Comodines',
      };
    case 'standard':
    default:
      return {
        primary: '#38BDF8',
        secondary: '#E2E8F0',
        badgeText: 'STANDARD',
        labelEs: 'Sobre Estándar',
      };
  }
}

export function DaglatroPackTearStage({
  packId,
  onTearComplete,
}: DaglatroPackTearStageProps) {
  const pack = BOOSTER_PACK_MAP[packId];
  const palette = useMemo(() => getPackThemePalette(pack.kind), [pack.kind]);

  const [tearProgress, setTearProgress] = useState(0);
  const [tearDirection, setTearDirection] = useState<1 | -1>(1);
  const [lightLeakIntensity, setLightLeakIntensity] = useState(0);
  const [tremorIntensity, setTremorIntensity] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isTearingBurst, setIsTearingBurst] = useState(false);
  const [burstPhase, setBurstPhase] = useState<PackBurstPhase | null>(null);

  const stripRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    lastX: number;
    lastTime: number;
    lastCrinkleX: number;
    progress: number;
    direction: 1 | -1 | null;
    buildupPlayed: boolean;
  } | null>(null);
  const burstRafRef = useRef<number | null>(null);
  const springRafRef = useRef<number | null>(null);
  const autoTearRafRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const burstProfile = useMemo(
    () =>
      getPackBurstProfile(
        pack.kind === 'umamusume' || pack.kind === 'warframe' || pack.kind === 'spectral'
          ? 'Mítica'
          : 'Ultra Rara',
        pack.kind === 'umamusume' || pack.kind === 'warframe'
      ),
    [pack.kind]
  );

  const particles = useMemo<TearParticle[]>(() => {
    const count = 28;
    const colors = [palette.primary, palette.secondary, '#FFFFFF', '#FFE600'];
    return Array.from({ length: count }, (_, idx) => {
      const angleRad = ((idx / count) * Math.PI * 2) + ((idx % 3) * 0.14);
      const distancePx = 95 + ((idx * 37) % 135);
      const sizePx = 5 + (idx % 4) * 2.5;
      return {
        id: idx,
        angleRad,
        distancePx,
        sizePx,
        color: colors[idx % colors.length],
      };
    });
  }, [palette.primary, palette.secondary]);

  useEffect(() => {
    soundEngine.preloadPackExplosionSounds();
    return () => {
      soundEngine.stopPackExplosionBuildup();
      if (burstRafRef.current !== null) cancelAnimationFrame(burstRafRef.current);
      if (springRafRef.current !== null) cancelAnimationFrame(springRafRef.current);
      if (autoTearRafRef.current !== null) cancelAnimationFrame(autoTearRafRef.current);
    };
  }, []);

  const launchBurstTimeline = useCallback(
    (buildupAlreadyStarted: boolean, finalDir: 1 | -1) => {
      if (completedRef.current) return;
      if (springRafRef.current !== null) {
        cancelAnimationFrame(springRafRef.current);
        springRafRef.current = null;
      }
      if (autoTearRafRef.current !== null) {
        cancelAnimationFrame(autoTearRafRef.current);
        autoTearRafRef.current = null;
      }

      setTearDirection(finalDir);
      setTearProgress(100);
      setLightLeakIntensity(1);
      setTremorIntensity(0);
      setIsDragging(false);
      setIsTearingBurst(true);

      if (!buildupAlreadyStarted) {
        soundEngine.playPackExplosionBuildup();
      }
      soundEngine.playFoilTear();

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        soundEngine.playPackExplosionRelease();
        completedRef.current = true;
        onTearComplete();
        return;
      }

      const startedAt = performance.now();
      let releasePlayed = false;

      const step = (now: number) => {
        const elapsed = now - startedAt;
        const nextPhase = computePackTearingPhase(
          elapsed,
          burstProfile,
          pack.kind === 'umamusume' || pack.kind === 'warframe'
        );
        setBurstPhase(nextPhase);

        if (!releasePlayed && !nextPhase.hitstopActive) {
          releasePlayed = true;
          soundEngine.playPackExplosionRelease();
        }

        if (nextPhase.isComplete) {
          if (!completedRef.current) {
            completedRef.current = true;
            onTearComplete();
          }
          return;
        }
        burstRafRef.current = requestAnimationFrame(step);
      };

      burstRafRef.current = requestAnimationFrame(step);
    },
    [burstProfile, onTearComplete, pack.kind]
  );

  const handleInstantTear = useCallback(() => {
    if (isTearingBurst || completedRef.current) return;
    soundEngine.playFoilCrinkle(0.72);
    soundEngine.playPackExplosionBuildup();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      launchBurstTimeline(true, 1);
      return;
    }

    const start = performance.now();
    const duration = 260;
    const animateTear = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const pct = t * 100;
      setTearProgress(pct);
      setLightLeakIntensity(Math.min(1, pct / 75));
      setTremorIntensity(0.45);
      if (t >= 1) {
        launchBurstTimeline(true, 1);
        return;
      }
      autoTearRafRef.current = requestAnimationFrame(animateTear);
    };
    autoTearRafRef.current = requestAnimationFrame(animateTear);
  }, [isTearingBurst, launchBurstTimeline]);

  const handleStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isTearingBurst || completedRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (springRafRef.current !== null) {
      cancelAnimationFrame(springRafRef.current);
      springRafRef.current = null;
    }
    setIsDragging(true);
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: performance.now(),
      lastCrinkleX: e.clientX,
      progress: tearProgress,
      direction: null,
      buildupPlayed: false,
    };
    soundEngine.playFoilCrinkle(0.65);
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId || isTearingBurst) return;

    const now = performance.now();
    const dt = Math.max(8, now - origin.lastTime);
    const velX = (e.clientX - origin.lastX) / dt;
    const rawDelta = e.clientX - origin.startX;

    if (origin.direction === null && Math.abs(rawDelta) > 4) {
      origin.direction = rawDelta < 0 ? -1 : 1;
    }

    const stripWidth = stripRef.current?.getBoundingClientRect().width ?? 230;
    const kin = computeTearKinematics({
      deltaX: rawDelta,
      stripWidth,
      velocityX: velX,
      prevProgress: origin.progress,
      isHeavyPull: pack.kind === 'umamusume' || pack.kind === 'warframe' || pack.kind === 'spectral',
      tearDirection: origin.direction ?? 1,
    });

    origin.lastX = e.clientX;
    origin.lastTime = now;
    origin.progress = kin.progress;

    if (Math.abs(e.clientX - origin.lastCrinkleX) > 16) {
      origin.lastCrinkleX = e.clientX;
      soundEngine.playFoilCrinkle(kin.progress / 100);
    }

    if (kin.progress >= 18 && !origin.buildupPlayed) {
      origin.buildupPlayed = true;
      soundEngine.playPackExplosionBuildup();
    }

    setTearDirection(kin.direction);
    setTearProgress(kin.progress);
    setLightLeakIntensity(kin.lightLeakIntensity);
    setTremorIntensity(kin.tremorIntensity);

    if (kin.shouldSnapOpen) {
      dragOriginRef.current = null;
      launchBurstTimeline(origin.buildupPlayed, kin.direction);
    }
  };

  const handleStripPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragOriginRef.current = null;
    setIsDragging(false);

    if (isTearingBurst) return;

    if (origin.progress >= 72) {
      launchBurstTimeline(origin.buildupPlayed, origin.direction ?? 1);
      return;
    }

    soundEngine.stopPackExplosionBuildup();
    const startProg = origin.progress;
    const startTs = performance.now();
    const springDuration = 220;

    const springBack = (now: number) => {
      const t = Math.min(1, (now - startTs) / springDuration);
      const ease = 1 - Math.pow(1 - t, 3);
      const next = startProg * (1 - ease);
      setTearProgress(next);
      setLightLeakIntensity(Math.max(0, (next - 10) / 70));
      setTremorIntensity(0);
      if (t < 1) {
        springRafRef.current = requestAnimationFrame(springBack);
      } else {
        setTearProgress(0);
        setLightLeakIntensity(0);
      }
    };
    springRafRef.current = requestAnimationFrame(springBack);
  };

  const capFlyT = burstPhase?.capFlyT ?? 0;
  const wrapperDropT = burstPhase?.wrapperDropT ?? 0;
  const slitFlashT = burstPhase?.slitFlashT ?? 0;
  const burstPower = slitFlashT > 0 ? Math.sin(Math.min(1, slitFlashT) * Math.PI) : 0;

  const capPeelDeg = (tearProgress / 100) * 16 * tearDirection + capFlyT * 28 * tearDirection;
  const capOffsetX = (tearProgress / 100) * 18 * tearDirection + capFlyT * 110 * tearDirection;
  const capOffsetY = -((tearProgress / 100) * 8 + capFlyT * 96);
  const pouchDropY = wrapperDropT * 85;
  const pouchOpacity = Math.max(0, 1 - wrapperDropT * 1.15);

  const tremorX = tremorIntensity > 0 ? Math.sin(tearProgress * 1.9) * tremorIntensity * 4 : 0;
  const tremorY = tremorIntensity > 0 ? Math.cos(tearProgress * 2.3) * tremorIntensity * 2.5 : 0;

  return (
    <div
      data-testid="daglatro-pack-tear-stage"
      className="relative flex flex-col items-center justify-center rounded-xl border border-amber-400/30 bg-[#0A0E17]/95 px-4 py-8 overflow-hidden select-none min-h-[430px]"
      onPointerMove={(e) => {
        if (isDragging || isTearingBurst) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        setTilt({ rx: -ny * 8, ry: nx * 10 });
      }}
      onPointerLeave={() => {
        if (!isDragging) setTilt({ rx: 0, ry: 0 });
      }}
    >
      {/* Dynamic radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${palette.primary}${
            isTearingBurst ? '55' : lightLeakIntensity > 0.15 ? '38' : '22'
          } 0%, ${palette.secondary}18 35%, transparent 72%)`,
        }}
      />

      {/* Burst shockwave & radial particles (NO cards fan out!) */}
      {isTearingBurst && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div
            className="absolute rounded-full border-2"
            style={{
              width: `${90 + slitFlashT * 320}px`,
              height: `${90 + slitFlashT * 320}px`,
              borderColor: palette.secondary,
              opacity: Math.max(0, 1 - slitFlashT),
              boxShadow: `0 0 36px ${palette.primary}`,
            }}
          />
          {particles.map((pt) => {
            const pT = Math.min(1, slitFlashT * 1.18);
            const tx = Math.cos(pt.angleRad) * pt.distancePx * pT;
            const ty = Math.sin(pt.angleRad) * pt.distancePx * pT;
            return (
              <span
                key={pt.id}
                className="absolute rounded-full"
                style={{
                  width: `${pt.sizePx}px`,
                  height: `${pt.sizePx}px`,
                  backgroundColor: pt.color,
                  boxShadow: `0 0 10px ${pt.color}`,
                  transform: `translate3d(${tx}px, ${ty}px, 0) scale(${1 - pT * 0.5})`,
                  opacity: Math.max(0, 1 - pT),
                }}
              />
            );
          })}
        </div>
      )}

      {/* Pack header info */}
      <div className="relative z-10 mb-5 flex flex-col items-center text-center gap-1">
        <span
          className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border"
          style={{
            backgroundColor: `${palette.primary}22`,
            borderColor: `${palette.primary}66`,
            color: palette.secondary,
          }}
        >
          {palette.badgeText}
        </span>
        <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-wide text-white">
          {pack.name}
        </h3>
        <p className="text-[11px] text-slate-300 max-w-md">{pack.descriptionEs}</p>
      </div>

      {/* 3D Interactive Sealed Booster Pouch using pack's exact artwork */}
      <div
        className="relative z-10 flex items-center justify-center"
        style={{ perspective: '950px' }}
      >
        <div
          className="relative w-[210px] sm:w-[230px] aspect-[240/340] transition-transform duration-100"
          style={{
            transform: `translate3d(${tremorX}px, ${tremorY + pouchDropY}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
              isTearingBurst ? 1.05 - wrapperDropT * 0.14 : isDragging ? 1.03 : 1
            })`,
            opacity: pouchOpacity,
          }}
        >
          {/* Lower Foil Pouch Body (bottom 84% of pack image) */}
          <div
            className="absolute inset-0 rounded-xl overflow-hidden border-2 shadow-[0_24px_55px_rgba(0,0,0,0.85)] bg-[#0E1420]"
            style={{
              clipPath: 'polygon(0 16%, 100% 16%, 100% 100%, 0 100%)',
              borderColor: `${palette.secondary}88`,
            }}
          >
            <img
              src={pack.imageUrl}
              alt={pack.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none select-none"
            />
            {/* Dynamic holographic sheen across pouch */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-screen opacity-55"
              style={{
                background: `linear-gradient(${115 + tilt.ry * 2}deg, transparent 22%, ${palette.primary}44 48%, rgba(255,255,255,0.42) 52%, transparent 74%)`,
              }}
            />
          </div>

          {/* Glowing Light Seam along the tear line (y = 16%) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-[15%] h-3 -translate-y-1/2 z-20"
            style={{
              opacity: Math.max(lightLeakIntensity, burstPower),
              width: isTearingBurst ? '100%' : `${Math.max(12, tearProgress)}%`,
              marginLeft: tearDirection === -1 ? 'auto' : '0',
              marginRight: tearDirection === -1 ? '0' : 'auto',
              background: `linear-gradient(90deg, ${palette.primary}, #FFFFFF, ${palette.secondary})`,
              boxShadow: `0 0 ${16 + burstPower * 28}px ${4 + burstPower * 10}px #FFFFFF, 0 0 36px ${palette.primary}`,
              borderRadius: '9999px',
            }}
          />

          {/* Top Tear Strip Cap (top 16.5% of pack image — peels away as player tears) */}
          <div
            className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none z-20"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 100% 16.5%, 0 16.5%)',
              transformOrigin: tearDirection === 1 ? 'right 16%' : 'left 16%',
              transform: `translate3d(${capOffsetX}px, ${capOffsetY}px, 14px) rotate(${capPeelDeg}deg)`,
              opacity: Math.max(0, 1 - capFlyT * 1.1),
            }}
          >
            <img
              src={pack.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 border-t-2 border-x-2 rounded-t-xl"
              style={{ borderColor: `${palette.secondary}99` }}
            />
          </div>

          {/* Perforated Interactive Drag Handle */}
          {!isTearingBurst && (
            <div
              ref={stripRef}
              data-testid="daglatro-pack-tear-strip"
              onPointerDown={handleStripPointerDown}
              onPointerMove={handleStripPointerMove}
              onPointerUp={handleStripPointerUp}
              onPointerCancel={handleStripPointerUp}
              className={`absolute left-0 right-0 top-[4%] h-[24%] z-30 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none ${
                isDragging ? 'scale-[1.02]' : ''
              }`}
            >
              <div
                className="mx-2 w-full py-1 px-2.5 rounded-full border border-dashed backdrop-blur-sm flex items-center justify-between text-[10px] font-black uppercase tracking-wider shadow-lg transition-all"
                style={{
                  backgroundColor: isDragging
                    ? 'rgba(15, 23, 42, 0.92)'
                    : 'rgba(10, 14, 24, 0.78)',
                  borderColor: palette.secondary,
                  color: '#FFFFFF',
                }}
              >
                <Scissors className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {tearProgress > 8
                    ? `Rasgando ${Math.round(tearProgress)}%`
                    : 'Desliza para abrir'}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tactile instant-open button */}
      <div className="relative z-10 mt-6 flex flex-col items-center gap-2">
        <button
          type="button"
          data-testid="daglatro-tear-pack-btn"
          disabled={isTearingBurst}
          onClick={handleInstantTear}
          className="px-5 py-2.5 rounded-lg border-2 font-display text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-lg disabled:opacity-50 cursor-pointer flex items-center gap-2"
          style={{
            backgroundColor: palette.primary,
            borderColor: palette.secondary,
            color: '#081018',
          }}
        >
          <Scissors className="w-4 h-4" />
          {isTearingBurst ? 'Abriendo sobre...' : 'Rasgar sobre'}
        </button>
        <p className="text-[11px] font-mono-num text-slate-400">
          Arrastra la banda superior de lado a lado o pulsa Rasgar sobre
        </p>
      </div>
    </div>
  );
}
