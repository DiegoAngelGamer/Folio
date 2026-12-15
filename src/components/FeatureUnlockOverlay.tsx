import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { TacticalButton } from './TacticalUI';

export interface FeatureUnlockDisplayInfo {
  id: string;
  label: string;
}

interface FeatureUnlockOverlayProps {
  feature: FeatureUnlockDisplayInfo | null;
  onDistortionChange?: (active: boolean) => void;
  onAccept: (featureId: string) => void;
}

type UnlockPhase = 'darkening' | 'snapping' | 'celebrating';

const BUILDUP_DURATION_MS = 2450;
const DISTORTION_DURATION_MS = 920;
const CELEBRATE_DELAY_MS = 320;
const GRAY_RGB: [number, number, number] = [142, 150, 164];

export const FEATURE_UNLOCK_WAVE_FILTER_ID = 'feature-unlock-wave-filter';

export function FeatureUnlockOverlay({
  feature,
  onDistortionChange,
  onAccept,
}: FeatureUnlockOverlayProps) {
  const [phase, setPhase] = useState<UnlockPhase>('darkening');
  const [darkenProgress, setDarkenProgress] = useState(0);
  const [wavePulseKey, setWavePulseKey] = useState(0);
  const [isUnlockedIcon, setIsUnlockedIcon] = useState(false);

  const turbRef = useRef<SVGFETurbulenceElement | null>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement | null>(null);
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);
  const buildupRafRef = useRef(0);
  const waveRafRef = useRef(0);
  const celebrateTimerRef = useRef(0);
  const stopBuildupAudioRef = useRef<(() => void) | null>(null);
  const acceptedRef = useRef(false);

  const handleConfirm = useCallback(() => {
    if (!feature || phase !== 'celebrating' || acceptedRef.current) return;
    acceptedRef.current = true;
    soundEngine.playUiSwitch('confirm');
    onDistortionChange?.(false);
    onAccept(feature.id);
  }, [feature, phase, onDistortionChange, onAccept]);

  useEffect(() => {
    acceptedRef.current = false;
    if (!feature) {
      onDistortionChange?.(false);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    setPhase('darkening');
    setDarkenProgress(0);
    setWavePulseKey(0);
    setIsUnlockedIcon(false);
    onDistortionChange?.(false);

    if (prefersReducedMotion) {
      setDarkenProgress(1);
      setIsUnlockedIcon(true);
      setPhase('celebrating');
      soundEngine.playUnlockAsmrSnap();
      return () => {
        onDistortionChange?.(false);
      };
    }

    stopBuildupAudioRef.current = soundEngine.playUnlockReverseBuildup(BUILDUP_DURATION_MS);

    const startTime = performance.now();
    let snapped = false;

    const triggerWaveDistortion = () => {
      onDistortionChange?.(true);
      setWavePulseKey((k) => k + 1);
      const waveStart = performance.now();

      const stepWave = (now: number) => {
        const t = Math.min(1, (now - waveStart) / DISTORTION_DURATION_MS);
        // Double-crest decaying sinusoidal wave displacement
        const envelope = Math.pow(1 - t, 1.55);
        const rippleOsc = Math.sin(t * Math.PI * 3.5) * 0.35 + 0.65;
        const scale = Math.max(0, 38 * envelope * rippleOsc);
        const freq = 0.012 + t * 0.026;
        if (turbRef.current) {
          turbRef.current.setAttribute('baseFrequency', `${freq.toFixed(4)} ${(freq * 0.85).toFixed(4)}`);
        }
        if (dispRef.current) {
          dispRef.current.setAttribute('scale', scale.toFixed(2));
        }

        if (t < 1) {
          waveRafRef.current = requestAnimationFrame(stepWave);
        } else {
          if (dispRef.current) dispRef.current.setAttribute('scale', '0');
          onDistortionChange?.(false);
        }
      };

      waveRafRef.current = requestAnimationFrame(stepWave);
    };

    const tickBuildup = (now: number) => {
      const linear = Math.min(1, (now - startTime) / BUILDUP_DURATION_MS);
      // Accelerating tension curve into pure black
      const eased = linear < 0.5
        ? 2 * linear * linear
        : 1 - Math.pow(-2 * linear + 2, 2) / 2;
      setDarkenProgress(eased);

      if (linear < 1) {
        buildupRafRef.current = requestAnimationFrame(tickBuildup);
      } else if (!snapped) {
        snapped = true;
        setDarkenProgress(1);
        setIsUnlockedIcon(true);
        setPhase('snapping');
        soundEngine.playUnlockAsmrSnap();
        triggerWaveDistortion();

        celebrateTimerRef.current = window.setTimeout(() => {
          setPhase('celebrating');
        }, CELEBRATE_DELAY_MS);
      }
    };

    buildupRafRef.current = requestAnimationFrame(tickBuildup);

    return () => {
      cancelAnimationFrame(buildupRafRef.current);
      cancelAnimationFrame(waveRafRef.current);
      clearTimeout(celebrateTimerRef.current);
      stopBuildupAudioRef.current?.();
      stopBuildupAudioRef.current = null;
      soundEngine.stopUnlockReverseBuildup();
      onDistortionChange?.(false);
    };
  }, [feature, onDistortionChange]);

  useEffect(() => {
    if (phase !== 'celebrating' || !feature) return;
    acceptBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, feature, handleConfirm]);

  if (!feature) return null;

  const r = Math.round(GRAY_RGB[0] * (1 - darkenProgress));
  const g = Math.round(GRAY_RGB[1] * (1 - darkenProgress));
  const b = Math.round(GRAY_RGB[2] * (1 - darkenProgress));
  const inkColor = `rgb(${r}, ${g}, ${b})`;

  // Subtle mounting micro-tremor during final 22% of darkening
  const tension = phase === 'darkening' && darkenProgress > 0.78
    ? ((darkenProgress - 0.78) / 0.22)
    : 0;
  const jitterX = tension > 0 ? Math.sin(darkenProgress * 95) * tension * 1.8 : 0;
  const jitterY = tension > 0 ? Math.cos(darkenProgress * 112) * tension * 1.2 : 0;
  const scaleLift =
    phase === 'darkening'
      ? 1 + darkenProgress * 0.035
      : phase === 'snapping'
      ? 1.07
      : 1.02;

  return (
    <>
      {/* Hidden SVG optical displacement filter applied to underlying app layer during shockwave */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed w-0 h-0 overflow-hidden"
        width="0"
        height="0"
      >
        <defs>
          <filter
            id={FEATURE_UNLOCK_WAVE_FILTER_ID}
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              ref={turbRef}
              type="fractalNoise"
              baseFrequency="0.015 0.015"
              numOctaves="2"
              seed="7"
              result="waveNoise"
            />
            <feDisplacementMap
              ref={dispRef}
              in="SourceGraphic"
              in2="waveNoise"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feature-unlock-title"
        data-testid="feature-unlock-overlay"
        data-unlock-phase={phase}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/38 backdrop-blur-[1.5px] px-4 py-6 overflow-hidden select-none"
      >
        {/* Concentric visual shockwave rings radiating across viewport on unlock */}
        {wavePulseKey > 0 && (
          <div
            key={wavePulseKey}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 overflow-hidden"
          >
            <div
              className="animate-unlock-shockwave absolute left-1/2 top-1/2 w-56 h-56 rounded-full border-[#111316]/65 shadow-[0_0_28px_rgba(255,255,255,0.45)]"
            />
            <div
              className="animate-unlock-shockwave absolute left-1/2 top-1/2 w-48 h-48 rounded-full border-white/75"
              style={{ animationDelay: '0.09s', animationDuration: '1.05s' }}
            />
            <div
              className="animate-unlock-shockwave absolute left-1/2 top-1/2 w-64 h-64 rounded-full border-[#FFE600]/60"
              style={{ animationDelay: '0.16s', animationDuration: '1.1s' }}
            />
          </div>
        )}

        {/* Central Feature Unlock Stage */}
        <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full">
          <div
            className="chamfer-md bg-[#EEF1F5]/95 border border-[#111316]/20 shadow-[0_24px_64px_rgba(0,0,0,0.3)] px-8 sm:px-12 py-7 sm:py-8 transition-transform duration-150"
            style={{
              transform: `translate3d(${jitterX.toFixed(2)}px, ${jitterY.toFixed(2)}px, 0) scale(${scaleLift.toFixed(4)})`,
            }}
          >
            {/* Padlock on the left + Feature Name on the right */}
            <div
              className="flex items-center justify-center gap-4 sm:gap-5"
              style={{ color: inkColor }}
            >
              <svg
                viewBox="0 0 48 54"
                className="w-11 h-12 sm:w-14 sm:h-16 shrink-0 overflow-visible"
                aria-hidden="true"
              >
                {/* Animated padlock shackle (pivots/lifts when unlocked) */}
                <g
                  style={{
                    transformOrigin: '34px 23px',
                    transform: isUnlockedIcon
                      ? 'translate3d(0px, -6px, 0) rotate(22deg)'
                      : 'translate3d(0px, 0px, 0) rotate(0deg)',
                    transition: 'transform 0.34s cubic-bezier(0.22, 1.4, 0.36, 1)',
                  }}
                >
                  <path
                    d="M14 23 V15 C14 9.2 18.4 4.5 24 4.5 C29.6 4.5 34 9.2 34 15 V23"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                  />
                </g>

                {/* Padlock body */}
                <rect
                  x="8"
                  y="22"
                  width="32"
                  height="26"
                  rx="4"
                  fill="currentColor"
                />

                {/* Keyhole cutout */}
                <circle cx="24" cy="33" r="3.2" fill="#EEF1F5" />
                <path d="M22.4 34.5 L25.6 34.5 L26.3 41.5 L21.7 41.5 Z" fill="#EEF1F5" />
              </svg>

              <h2
                id="feature-unlock-title"
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none whitespace-nowrap"
              >
                {feature.label}
              </h2>
            </div>
          </div>

          {/* Celebratory message & Accept CTA below */}
          {phase === 'celebrating' && (
            <div
              data-testid="feature-unlock-celebration"
              className="animate-unlock-celebrate-in mt-6 chamfer-sm bg-[#111316]/95 border border-white/15 shadow-[0_18px_42px_rgba(0,0,0,0.45)] px-6 py-5 sm:px-8 sm:py-6 flex flex-col items-center gap-4 max-w-md w-full"
            >
              <p className="font-display text-lg sm:text-xl font-bold text-white tracking-tight text-balance">
                Has desbloqueado la función{' '}
                <span className="text-[#FFE600]">{feature.label}</span>
              </p>

              <TacticalButton
                ref={acceptBtnRef}
                type="button"
                variant="hazard"
                size="md"
                onClick={handleConfirm}
                data-testid="feature-unlock-accept-btn"
              >
                Aceptar
              </TacticalButton>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
