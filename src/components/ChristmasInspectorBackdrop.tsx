import type { CSSProperties } from 'react';
import type { FinishId } from '../types/cards';
import { computeBoundedTiltParallax } from '../utils/mobileTouchPhysics';

interface ChristmasInspectorBackdropProps {
  finishId: FinishId;
  isFestivoEspecial?: boolean;
  lightsOff?: boolean;
  isSoftwareMode?: boolean;
  rotX: number;
  rotY: number;
  zoom: number;
  pointerX: number;
  pointerY: number;
}

interface StageTheme {
  baseBg: string;
  haloBg: string;
  ribbonGradient: string;
  accentPrimary: string;
  accentSecondary: string;
  accentGlow: string;
  snowTint: string;
  bulbColors: [string, string, string, string];
  pineFill: string;
  pineHighlight: string;
  frostCorners: boolean;
  showFireworks: boolean;
  flakeCount: number;
}

function getChristmasStageTheme(finishId: FinishId, isFestivoEspecial: boolean): StageTheme {
  if (finishId === 'bajo-cero') {
    return {
      baseBg:
        'radial-gradient(ellipse 70% 56% at 22% 16%, rgba(56,189,248,0.22) 0%, transparent 56%), radial-gradient(ellipse 64% 52% at 80% 24%, rgba(186,230,253,0.16) 0%, transparent 52%), radial-gradient(ellipse 70% 50% at 50% 94%, rgba(14,165,233,0.18) 0%, transparent 60%), linear-gradient(162deg, #03111E 0%, #062138 48%, #071929 82%, #030C16 100%)',
      haloBg:
        'radial-gradient(circle at 50% 48%, rgba(125,211,252,0.34) 0%, rgba(56,189,248,0.14) 38%, transparent 70%)',
      ribbonGradient:
        'linear-gradient(125deg, #0EA5E9 0%, #BAE6FD 32%, #FFFFFF 52%, #38BDF8 76%, #0284C7 100%)',
      accentPrimary: '#7DD3FC',
      accentSecondary: '#E0F2FE',
      accentGlow: 'rgba(125,211,252,0.75)',
      snowTint: '#E0F2FE',
      bulbColors: ['#E0F2FE', '#7DD3FC', '#FFFFFF', '#38BDF8'],
      pineFill: '#041A2C',
      pineHighlight: 'rgba(186,230,253,0.48)',
      frostCorners: true,
      showFireworks: false,
      flakeCount: 22,
    };
  }
  if (finishId === 'nevada') {
    return {
      baseBg:
        'radial-gradient(ellipse 68% 58% at 20% 18%, rgba(251,207,232,0.19) 0%, transparent 56%), radial-gradient(ellipse 64% 54% at 80% 20%, rgba(186,230,253,0.22) 0%, transparent 54%), radial-gradient(ellipse 72% 48% at 50% 94%, rgba(224,242,254,0.16) 0%, transparent 58%), linear-gradient(162deg, #0C1424 0%, #162238 46%, #1C1B30 78%, #0E1524 100%)',
      haloBg:
        'radial-gradient(circle at 50% 48%, rgba(224,242,254,0.32) 0%, rgba(251,207,232,0.16) 42%, transparent 72%)',
      ribbonGradient:
        'linear-gradient(125deg, #BAE6FD 0%, #FCE7F3 34%, #FFFFFF 54%, #E0F2FE 76%, #F9A8D4 100%)',
      accentPrimary: '#E0F2FE',
      accentSecondary: '#FBCFE8',
      accentGlow: 'rgba(224,242,254,0.8)',
      snowTint: '#FFFFFF',
      bulbColors: ['#FFFFFF', '#FBCFE8', '#BAE6FD', '#FEF3C7'],
      pineFill: '#111B2E',
      pineHighlight: 'rgba(248,250,252,0.52)',
      frostCorners: true,
      showFireworks: false,
      flakeCount: 28,
    };
  }
  if (finishId === 'fuegos-artificiales') {
    return {
      baseBg:
        'radial-gradient(ellipse 64% 52% at 24% 18%, rgba(245,158,11,0.20) 0%, transparent 54%), radial-gradient(ellipse 62% 52% at 78% 20%, rgba(244,63,94,0.18) 0%, transparent 52%), radial-gradient(ellipse 70% 50% at 50% 92%, rgba(16,185,129,0.14) 0%, transparent 58%), linear-gradient(160deg, #070917 0%, #10112A 46%, #180E1E 78%, #070812 100%)',
      haloBg:
        'radial-gradient(circle at 50% 48%, rgba(251,191,36,0.28) 0%, rgba(244,63,94,0.14) 40%, transparent 70%)',
      ribbonGradient:
        'linear-gradient(125deg, #F59E0B 0%, #FEF08A 28%, #FB7185 56%, #34D399 80%, #F59E0B 100%)',
      accentPrimary: '#FBBF24',
      accentSecondary: '#FB7185',
      accentGlow: 'rgba(251,191,36,0.75)',
      snowTint: '#FEF3C7',
      bulbColors: ['#FEF08A', '#FB7185', '#34D399', '#38BDF8'],
      pineFill: '#080B18',
      pineHighlight: 'rgba(253,224,71,0.34)',
      frostCorners: false,
      showFireworks: true,
      flakeCount: 16,
    };
  }
  if (finishId === 'tallado-madera') {
    return {
      baseBg:
        'radial-gradient(ellipse 68% 54% at 24% 20%, rgba(217,119,6,0.24) 0%, transparent 56%), radial-gradient(ellipse 60% 50% at 78% 18%, rgba(16,185,129,0.16) 0%, transparent 52%), radial-gradient(ellipse 72% 48% at 50% 92%, rgba(180,83,9,0.22) 0%, transparent 58%), linear-gradient(160deg, #120B06 0%, #1F140B 44%, #0E1F16 78%, #0A0D0A 100%)',
      haloBg:
        'radial-gradient(circle at 50% 48%, rgba(245,158,11,0.28) 0%, rgba(139,90,43,0.16) 42%, transparent 72%)',
      ribbonGradient:
        'linear-gradient(125deg, #92400E 0%, #FDE68A 34%, #D97706 58%, #34D399 82%, #78350F 100%)',
      accentPrimary: '#FBBF24',
      accentSecondary: '#34D399',
      accentGlow: 'rgba(245,158,11,0.7)',
      snowTint: '#FEF3C7',
      bulbColors: ['#FEF08A', '#F59E0B', '#34D399', '#FB7185'],
      pineFill: '#0A160E',
      pineHighlight: 'rgba(253,230,138,0.34)',
      frostCorners: false,
      showFireworks: false,
      flakeCount: 16,
    };
  }
  if (isFestivoEspecial) {
    return {
      baseBg:
        'radial-gradient(ellipse 68% 54% at 18% 18%, rgba(225,29,72,0.28) 0%, transparent 55%), radial-gradient(ellipse 66% 54% at 82% 20%, rgba(16,185,129,0.28) 0%, transparent 54%), radial-gradient(ellipse 72% 48% at 50% 94%, rgba(250,204,21,0.16) 0%, transparent 58%), linear-gradient(158deg, #16060C 0%, #062118 48%, #0D1419 78%, #1C070E 100%)',
      haloBg:
        'conic-gradient(from 40deg at 50% 50%, rgba(225,29,72,0.28), rgba(253,224,71,0.20), rgba(16,185,129,0.28), rgba(255,255,255,0.18), rgba(225,29,72,0.28))',
      ribbonGradient:
        'linear-gradient(125deg, #BE123C 0%, #FDE047 26%, #FFFFFF 46%, #10B981 70%, #E11D48 100%)',
      accentPrimary: '#FDE047',
      accentSecondary: '#34D399',
      accentGlow: 'rgba(253,224,71,0.78)',
      snowTint: '#FFFFFF',
      bulbColors: ['#FB7185', '#34D399', '#FEF08A', '#FFFFFF'],
      pineFill: '#031711',
      pineHighlight: 'rgba(253,224,71,0.42)',
      frostCorners: false,
      showFireworks: false,
      flakeCount: 24,
    };
  }
  return {
    baseBg:
      'radial-gradient(ellipse 68% 56% at 22% 18%, rgba(16,185,129,0.24) 0%, transparent 54%), radial-gradient(ellipse 64% 52% at 80% 18%, rgba(225,29,72,0.24) 0%, transparent 52%), radial-gradient(ellipse 72% 48% at 50% 94%, rgba(245,158,11,0.18) 0%, transparent 58%), linear-gradient(160deg, #031510 0%, #07261D 44%, #101720 76%, #1D0911 100%)',
    haloBg:
      'radial-gradient(circle at 50% 48%, rgba(250,204,21,0.26) 0%, rgba(225,29,72,0.16) 40%, transparent 72%)',
    ribbonGradient:
      'linear-gradient(125deg, #E11D48 0%, #FDE047 32%, #10B981 66%, #FFFFFF 86%, #E11D48 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#FB7185',
    accentGlow: 'rgba(253,224,71,0.75)',
    snowTint: '#FFFFFF',
    bulbColors: ['#FEF08A', '#FB7185', '#34D399', '#FFFFFF'],
    pineFill: '#031812',
    pineHighlight: 'rgba(224,242,254,0.38)',
    frostCorners: false,
    showFireworks: false,
    flakeCount: 22,
  };
}

export function getChristmasInspectorRibbon(finishId: FinishId, isFestivoEspecial: boolean): string {
  return getChristmasStageTheme(finishId, isFestivoEspecial).ribbonGradient;
}

export function getChristmasInspectorBg(finishId: FinishId, isFestivoEspecial: boolean): string {
  return getChristmasStageTheme(finishId, isFestivoEspecial).baseBg;
}

const SNOW_SEEDS: Array<{
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  opacity: number;
  crystal?: boolean;
  blur?: boolean;
}> = [
  { left: 4, size: 5, delay: -1.2, duration: 9.8, drift: 20, opacity: 0.8 },
  { left: 10, size: 3, delay: -5.4, duration: 13.6, drift: -16, opacity: 0.45, blur: true },
  { left: 16, size: 11, delay: -2.6, duration: 12.2, drift: 24, opacity: 0.72, crystal: true },
  { left: 22, size: 4, delay: -7.1, duration: 11.4, drift: -18, opacity: 0.65 },
  { left: 28, size: 3, delay: -3.5, duration: 14.8, drift: 14, opacity: 0.42, blur: true },
  { left: 34, size: 6, delay: -8.9, duration: 10.6, drift: -22, opacity: 0.78 },
  { left: 40, size: 10, delay: -4.1, duration: 13.2, drift: 18, opacity: 0.62, crystal: true },
  { left: 46, size: 4, delay: -6.3, duration: 12.4, drift: -12, opacity: 0.56 },
  { left: 52, size: 5, delay: -0.9, duration: 10.9, drift: 22, opacity: 0.74 },
  { left: 58, size: 3, delay: -9.5, duration: 15.2, drift: -14, opacity: 0.44, blur: true },
  { left: 64, size: 12, delay: -3.2, duration: 11.8, drift: -20, opacity: 0.76, crystal: true },
  { left: 70, size: 4, delay: -7.8, duration: 13.0, drift: 16, opacity: 0.64 },
  { left: 76, size: 5, delay: -2.1, duration: 10.2, drift: -24, opacity: 0.8 },
  { left: 82, size: 3, delay: -5.9, duration: 14.4, drift: 15, opacity: 0.46, blur: true },
  { left: 88, size: 10, delay: -8.2, duration: 12.6, drift: -18, opacity: 0.68, crystal: true },
  { left: 94, size: 5, delay: -1.7, duration: 11.1, drift: 19, opacity: 0.72 },
  { left: 7, size: 4, delay: -6.8, duration: 12.8, drift: 12, opacity: 0.55 },
  { left: 19, size: 3, delay: -10.1, duration: 15.0, drift: -20, opacity: 0.4, blur: true },
  { left: 31, size: 5, delay: -4.8, duration: 11.5, drift: 14, opacity: 0.7 },
  { left: 43, size: 3, delay: -11.3, duration: 14.2, drift: -15, opacity: 0.48, blur: true },
  { left: 55, size: 4, delay: -3.9, duration: 12.0, drift: 21, opacity: 0.66 },
  { left: 67, size: 6, delay: -9.0, duration: 10.4, drift: -16, opacity: 0.78 },
  { left: 79, size: 4, delay: -5.1, duration: 13.4, drift: 18, opacity: 0.6 },
  { left: 91, size: 3, delay: -7.4, duration: 14.6, drift: -14, opacity: 0.44, blur: true },
  { left: 13, size: 5, delay: -8.4, duration: 11.6, drift: -12, opacity: 0.68 },
  { left: 49, size: 9, delay: -2.4, duration: 13.8, drift: 16, opacity: 0.6, crystal: true },
  { left: 73, size: 5, delay: -6.0, duration: 10.8, drift: -18, opacity: 0.74 },
  { left: 96, size: 4, delay: -4.4, duration: 12.2, drift: -14, opacity: 0.58 },
];

const FIREWORK_BURSTS = [
  { left: '16%', top: '24%', size: 96, color: '#FDE047', delay: '0s', dur: '3.6s' },
  { left: '84%', top: '22%', size: 112, color: '#FB7185', delay: '1.1s', dur: '4.1s' },
  { left: '22%', top: '64%', size: 84, color: '#34D399', delay: '2.0s', dur: '3.9s' },
  { left: '80%', top: '68%', size: 92, color: '#38BDF8', delay: '0.6s', dur: '4.4s' },
] as const;

const TWINKLE_STARS = [
  { left: '8%', top: '16%', size: 3, delay: '0s', dur: '3.1s' },
  { left: '18%', top: '29%', size: 2, delay: '0.9s', dur: '3.9s' },
  { left: '29%', top: '14%', size: 3, delay: '1.6s', dur: '2.8s' },
  { left: '44%', top: '11%', size: 2, delay: '0.4s', dur: '3.5s' },
  { left: '61%', top: '13%', size: 3, delay: '1.2s', dur: '3.2s' },
  { left: '74%', top: '21%', size: 2, delay: '2.1s', dur: '4.1s' },
  { left: '86%', top: '15%', size: 3, delay: '0.7s', dur: '3.4s' },
  { left: '92%', top: '34%', size: 2, delay: '1.8s', dur: '3.7s' },
  { left: '11%', top: '52%', size: 2, delay: '1.4s', dur: '3.8s' },
  { left: '88%', top: '58%', size: 2, delay: '0.3s', dur: '3.3s' },
] as const;

const GARLAND_BULBS = [
  { x: 40, y: 20, offset: 0 },
  { x: 88, y: 12, offset: 1 },
  { x: 138, y: 21, offset: 2 },
  { x: 186, y: 11, offset: 3 },
  { x: 234, y: 20, offset: 0 },
  { x: 282, y: 13, offset: 1 },
] as const;

export function ChristmasInspectorBackdrop({
  finishId,
  isFestivoEspecial = false,
  lightsOff = false,
  isSoftwareMode = false,
  rotX,
  rotY,
  zoom,
  pointerX,
  pointerY,
}: ChristmasInspectorBackdropProps) {
  const theme = getChristmasStageTheme(finishId, isFestivoEspecial);
  const dimFactor = lightsOff ? 0.34 : 1;
  const flakes = SNOW_SEEDS.slice(0, isSoftwareMode ? 12 : theme.flakeCount);

  return (
    <div
      aria-hidden="true"
      data-testid="christmas-inspector-backdrop"
      data-christmas-finish={finishId}
      className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
    >
      {/* Top & bottom festive metallic trim ribbons */}
      <div
        className="absolute top-0 inset-x-0 h-[2.5px] z-20"
        style={{ backgroundImage: theme.ribbonGradient, opacity: lightsOff ? 0.45 : 0.92 }}
      />
      <div
        className="absolute bottom-0 inset-x-0 h-[1.5px] z-20"
        style={{ backgroundImage: theme.ribbonGradient, opacity: lightsOff ? 0.25 : 0.55 }}
      />

      {/* Pointer-reactive warm specular aurora glow */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: lightsOff ? 0.3 : 0.9,
          backgroundImage: `radial-gradient(circle 340px at ${pointerX.toFixed(1)}% ${pointerY.toFixed(1)}%, rgba(255,248,220,0.12) 0%, transparent 65%)`,
        }}
      />

      {/* Drifting winter aurora band */}
      {!isSoftwareMode && (
        <div
          className="xmas-day-aurora absolute -top-20 -left-[12%] w-[124%] h-[48%] blur-3xl"
          style={{
            opacity: lightsOff ? 0.26 : 0.46,
            background:
              finishId === 'bajo-cero' || finishId === 'nevada'
                ? 'linear-gradient(108deg, transparent 8%, rgba(56,189,248,0.34) 32%, rgba(224,242,254,0.22) 54%, rgba(244,114,182,0.22) 74%, transparent 92%)'
                : finishId === 'tallado-madera'
                ? 'linear-gradient(108deg, transparent 8%, rgba(245,158,11,0.28) 32%, rgba(253,230,138,0.18) 54%, rgba(16,185,129,0.24) 74%, transparent 92%)'
                : 'linear-gradient(108deg, transparent 8%, rgba(16,185,129,0.34) 28%, rgba(253,224,71,0.22) 50%, rgba(225,29,72,0.30) 72%, transparent 92%)',
          }}
        />
      )}

      {/* Subtle twinkling stars */}
      {TWINKLE_STARS.map((star, idx) => (
        <span
          key={idx}
          className="xmas-day-star absolute rounded-full"
          style={{
            left: star.left,
            top: star.top,
            width: `${star.size}px`,
            height: `${star.size}px`,
            backgroundColor: theme.bulbColors[idx % theme.bulbColors.length],
            boxShadow: `0 0 ${star.size * 3}px ${theme.bulbColors[idx % theme.bulbColors.length]}`,
            opacity: lightsOff ? 0.65 : 0.85,
            animationDelay: star.delay,
            animationDuration: star.dur,
          }}
        />
      ))}

      {/* Delicate fairy light garland strung across the top */}
      <div
        className="absolute top-0 inset-x-0 h-[34px] flex overflow-hidden z-[2] transition-opacity duration-300"
        style={{ opacity: lightsOff ? 0.52 : 0.92 }}
      >
        {Array.from({ length: 5 }).map((_, tileIdx) => (
          <svg
            key={tileIdx}
            viewBox="0 0 320 36"
            preserveAspectRatio="none"
            className="w-[320px] min-w-[260px] h-full shrink-0 overflow-visible"
          >
            <path
              d="M0 4 Q55 24 110 6 Q165 26 220 6 Q275 24 320 4"
              stroke="rgba(253,224,71,0.48)"
              strokeWidth="1.2"
              fill="none"
            />
            {GARLAND_BULBS.map((bulb, bIdx) => {
              const col = theme.bulbColors[bulb.offset];
              return (
                <g
                  key={bIdx}
                  className="xmas-day-bulb"
                  style={{ animationDelay: `${((tileIdx * 0.3 + bIdx * 0.42) % 2.4).toFixed(2)}s` }}
                >
                  <line
                    x1={bulb.x}
                    y1={bulb.y - 6}
                    x2={bulb.x}
                    y2={bulb.y}
                    stroke="rgba(253,224,71,0.62)"
                    strokeWidth="1"
                  />
                  <circle cx={bulb.x} cy={bulb.y + 3} r="8" fill={col} opacity="0.24" />
                  <circle cx={bulb.x} cy={bulb.y + 3} r="3.2" fill={col} />
                  <circle cx={bulb.x - 0.9} cy={bulb.y + 2.1} r="1" fill="#FFFFFF" opacity="0.95" />
                </g>
              );
            })}
          </svg>
        ))}
      </div>

      {/* Hanging swaying festive baubles flanking upper corners */}
      <div
        className="hidden sm:block absolute top-0 left-[5%] z-[2] xmas-stage-sway origin-top transition-opacity duration-300"
        style={{ opacity: dimFactor * 0.9 }}
      >
        <svg viewBox="0 0 42 110" className="w-8 h-[88px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
          <line x1="21" y1="0" x2="21" y2="54" stroke="#FDE047" strokeWidth="1.2" strokeOpacity="0.72" />
          <rect x="16" y="52" width="10" height="7" rx="1.5" fill="#FDE047" />
          <circle cx="21" cy="78" r="18" fill={finishId === 'bajo-cero' ? '#0284C7' : finishId === 'nevada' ? '#F472B6' : '#BE123C'} />
          <circle cx="21" cy="78" r="18" fill="url(#xmasBaubleGlossL)" />
          <path d="M5 78 Q21 88 37 78" stroke="#FDE047" strokeWidth="1.8" fill="none" strokeOpacity="0.78" />
          <defs>
            <radialGradient id="xmasBaubleGlossL" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.42" />
            </radialGradient>
          </defs>
        </svg>
      </div>
      <div
        className="hidden sm:block absolute top-0 right-[5.5%] z-[2] xmas-stage-sway origin-top transition-opacity duration-300"
        style={{ opacity: dimFactor * 0.9, animationDelay: '-1.9s' }}
      >
        <svg viewBox="0 0 42 128" className="w-7 h-[96px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
          <line x1="21" y1="0" x2="21" y2="70" stroke="#FDE047" strokeWidth="1.2" strokeOpacity="0.72" />
          <rect x="16" y="68" width="10" height="7" rx="1.5" fill="#FDE047" />
          <circle cx="21" cy="94" r="16" fill={finishId === 'bajo-cero' || finishId === 'nevada' ? '#38BDF8' : finishId === 'tallado-madera' ? '#B45309' : '#059669'} />
          <circle cx="21" cy="94" r="16" fill="url(#xmasBaubleGlossR)" />
          <path d="M7 94 Q21 103 35 94" stroke="#FEF08A" strokeWidth="1.5" fill="none" strokeOpacity="0.82" />
          <defs>
            <radialGradient id="xmasBaubleGlossR" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.42" />
            </radialGradient>
          </defs>
        </svg>
      </div>

      {/* Pine & holly berry / frost crystal filigree corner accents */}
      <div className="absolute inset-2.5 z-[1]" style={{ opacity: dimFactor * 0.85 }}>
        {(
          [
            'top-0 left-0',
            'top-0 right-0 -scale-x-100',
            'bottom-0 left-0 -scale-y-100',
            'bottom-0 right-0 -scale-x-100 -scale-y-100',
          ] as const
        ).map((pos, idx) => (
          <svg key={idx} viewBox="0 0 72 72" fill="none" className={`absolute ${pos} w-12 h-12 sm:w-16 sm:h-16`}>
            <path d="M2 42 L2 8 L8 2 L42 2" stroke={theme.accentPrimary} strokeOpacity="0.62" strokeWidth="1.3" />
            {theme.frostCorners ? (
              <g stroke={theme.accentSecondary} strokeOpacity="0.72" strokeWidth="1.2" strokeLinecap="round">
                <path d="M12 12 L28 28 M12 12 L24 10 M12 12 L10 24" />
                <path d="M20 20 L25 14 M20 20 L14 25" />
                <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" stroke="none" />
              </g>
            ) : (
              <g>
                {/* Holly leaves */}
                <path d="M12 16 C6 12 4 6 12 6 C14 10 15 13 12 16 Z" fill="#059669" fillOpacity="0.86" />
                <path d="M16 12 C22 6 28 8 24 15 C21 15 18 14 16 12 Z" fill="#10B981" fillOpacity="0.82" />
                {/* Crimson holly berries */}
                <circle cx="12.5" cy="12.5" r="2.8" fill="#E11D48" />
                <circle cx="17" cy="14" r="2.3" fill="#FB7185" />
                <circle cx="13.8" cy="17.2" r="2.2" fill="#BE123C" />
                <circle cx="11.8" cy="11.7" r="0.8" fill="#FFE4E6" />
              </g>
            )}
          </svg>
        ))}
      </div>

      {/* Center halo + anchored rotating crystalline snowflake / golden wreath medallion */}
      <div className="absolute inset-0 z-[1] flex items-center justify-center overflow-hidden">
        <div
          className="w-[410px] h-[470px] rounded-full blur-3xl will-change-transform"
          style={{
            background: theme.haloBg,
            opacity: lightsOff ? 0.25 : 0.65,
            transform: `translate3d(${(-computeBoundedTiltParallax(rotY, 18)).toFixed(1)}px, ${computeBoundedTiltParallax(rotX, 14).toFixed(1)}px, 0)`,
          }}
        />
        <svg
          viewBox="0 0 560 560"
          className="absolute w-[min(90vw,540px)] h-[min(90vw,540px)] will-change-transform"
          style={{
            transform: `scale(${(1 + (zoom - 1) * 0.08).toFixed(3)})`,
            opacity: lightsOff ? 0.28 : 0.62,
          }}
        >
          <g className="xmas-stage-flake-spin" style={{ transformOrigin: '280px 280px' }}>
            <circle
              cx="280"
              cy="280"
              r="242"
              fill="none"
              stroke={theme.accentPrimary}
              strokeWidth="1"
              strokeDasharray="4 10"
              strokeOpacity="0.62"
            />
            <circle
              cx="280"
              cy="280"
              r="214"
              fill="none"
              stroke={theme.accentSecondary}
              strokeWidth="0.75"
              strokeOpacity="0.42"
            />
            {/* 12 delicate crystal snowflake spokes */}
            {Array.from({ length: 12 }).map((_, i) => (
              <g key={i} transform={`rotate(${i * 30} 280 280)`}>
                <line
                  x1="280"
                  y1="42"
                  x2="280"
                  y2="78"
                  stroke={i % 2 === 0 ? theme.accentPrimary : theme.accentSecondary}
                  strokeWidth={i % 2 === 0 ? '1.6' : '1'}
                  strokeOpacity={i % 2 === 0 ? '0.78' : '0.45'}
                  strokeLinecap="round"
                />
                {i % 2 === 0 && (
                  <>
                    <path
                      d="M271 58 L280 48 L289 58"
                      fill="none"
                      stroke={theme.snowTint}
                      strokeWidth="1.2"
                      strokeOpacity="0.65"
                      strokeLinecap="round"
                    />
                    <circle cx="280" cy="36" r="2.8" fill={theme.accentPrimary} fillOpacity="0.85" />
                  </>
                )}
              </g>
            ))}
          </g>
        </svg>

        {/* Soft snow-lit pedestal glow directly beneath the floating 3D card */}
        <div
          className="absolute top-1/2 left-1/2 w-[270px] h-[36px] rounded-full blur-xl will-change-transform"
          style={{
            transform: `translate3d(calc(-50% + ${computeBoundedTiltParallax(rotY, 20).toFixed(1)}px), 198px, 0)`,
            background: `radial-gradient(ellipse at center, ${theme.accentGlow} 0%, rgba(255,255,255,0.12) 48%, transparent 78%)`,
            opacity: lightsOff ? 0.25 : 0.45,
          }}
        />
      </div>

      {/* Animated radial firework bursts exclusively for Fuegos artificiales finish */}
      {theme.showFireworks && !isSoftwareMode && (
        <div className="absolute inset-0 z-[1] overflow-hidden" style={{ opacity: lightsOff ? 0.85 : 0.72 }}>
          {FIREWORK_BURSTS.map((burst, idx) => (
            <svg
              key={idx}
              viewBox="0 0 120 120"
              className="xmas-stage-firework absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: burst.left,
                top: burst.top,
                width: `${burst.size}px`,
                height: `${burst.size}px`,
                animationDelay: burst.delay,
                animationDuration: burst.dur,
              }}
            >
              {Array.from({ length: 12 }).map((_, rayIdx) => (
                <line
                  key={rayIdx}
                  x1="60"
                  y1="38"
                  x2="60"
                  y2={rayIdx % 2 === 0 ? '8' : '18'}
                  stroke={burst.color}
                  strokeWidth={rayIdx % 2 === 0 ? '2' : '1.4'}
                  strokeLinecap="round"
                  transform={`rotate(${rayIdx * 30} 60 60)`}
                />
              ))}
              <circle cx="60" cy="60" r="3" fill="#FFFFFF" />
            </svg>
          ))}
        </div>
      )}

      {/* Two-plane animated snowfall (circles + crisp 6-point crystal flakes) */}
      <div className="absolute inset-0 z-[2] overflow-hidden">
        {flakes.map((flake, idx) =>
          flake.crystal ? (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              className="xmas-day-snow absolute -top-6"
              style={
                {
                  left: `${flake.left}%`,
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  opacity: lightsOff ? flake.opacity * 0.55 : flake.opacity,
                  animationDelay: `${flake.delay}s`,
                  animationDuration: `${flake.duration}s`,
                  '--xmas-snow-drift': `${flake.drift}px`,
                  filter: `drop-shadow(0 0 4px ${theme.snowTint})`,
                } as CSSProperties
              }
            >
              <g stroke={theme.snowTint} strokeWidth="1.7" strokeLinecap="round">
                <line x1="12" y1="2" x2="12" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <line x1="5" y1="5" x2="19" y2="19" />
                <line x1="19" y1="5" x2="5" y2="19" />
              </g>
            </svg>
          ) : (
            <span
              key={idx}
              className={`xmas-day-snow absolute -top-5 rounded-full ${flake.blur ? 'blur-[0.9px]' : ''}`}
              style={
                {
                  left: `${flake.left}%`,
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  backgroundColor: theme.snowTint,
                  opacity: lightsOff ? flake.opacity * 0.5 : flake.opacity,
                  boxShadow: flake.blur
                    ? `0 0 6px ${theme.snowTint}`
                    : `0 0 8px rgba(255,255,255,0.75)`,
                  animationDelay: `${flake.delay}s`,
                  animationDuration: `${flake.duration}s`,
                  '--xmas-snow-drift': `${flake.drift}px`,
                } as CSSProperties
              }
            />
          )
        )}
      </div>

      {/* Snow-dusted alpine pine horizon framing the bottom edge */}
      <svg
        viewBox="0 0 900 120"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 w-full h-[84px] sm:h-[108px] z-[1] transition-opacity duration-300"
        style={{ opacity: lightsOff ? 0.45 : 0.86 }}
      >
        <path
          d="M0 98 Q180 72 360 94 T720 88 T900 96 L900 120 L0 120 Z"
          fill={theme.pineFill}
          fillOpacity="0.88"
        />
        <path
          d="M0 98 Q180 72 360 94 T720 88 T900 96"
          fill="none"
          stroke={theme.pineHighlight}
          strokeWidth="1.6"
        />
        <g fill={theme.pineFill}>
          <polygon points="34,112 48,68 62,112" />
          <polygon points="39,92 48,58 57,92" />
          <polygon points="82,116 100,62 118,116" />
          <polygon points="88,88 100,50 112,88" />
          <polygon points="154,114 166,78 178,114" />
          <polygon points="270,116 286,74 302,116" />
          <polygon points="622,116 638,76 654,116" />
          <polygon points="736,116 754,64 772,116" />
          <polygon points="742,88 754,50 766,88" />
          <polygon points="810,114 826,72 842,114" />
          <polygon points="815,92 826,60 837,92" />
        </g>
        <g stroke={theme.pineHighlight} strokeWidth="1.3" fill="none" strokeLinecap="round">
          <path d="M42 70 L48 58 L54 70" />
          <path d="M93 64 L100 50 L107 64" />
          <path d="M747 64 L754 50 L761 64" />
          <path d="M820 72 L826 60 L832 72" />
        </g>
      </svg>
    </div>
  );
}
