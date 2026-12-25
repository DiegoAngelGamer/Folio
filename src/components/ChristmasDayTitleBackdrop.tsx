import type { CSSProperties } from 'react';

const AURORA_STARS: Array<{
  left: string;
  top: string;
  size: number;
  delay: string;
  dur: string;
  color: string;
}> = [
  { left: '6%', top: '12%', size: 3, delay: '0s', dur: '3.2s', color: '#FEF08A' },
  { left: '14%', top: '24%', size: 2, delay: '0.8s', dur: '4.1s', color: '#FFFFFF' },
  { left: '22%', top: '8%', size: 4, delay: '1.4s', dur: '3.6s', color: '#FDE68A' },
  { left: '31%', top: '18%', size: 2, delay: '0.4s', dur: '2.9s', color: '#6EE7B7' },
  { left: '39%', top: '11%', size: 3, delay: '2.1s', dur: '3.8s', color: '#FFFFFF' },
  { left: '47%', top: '27%', size: 2, delay: '1.1s', dur: '4.4s', color: '#FDA4AF' },
  { left: '53%', top: '9%', size: 3, delay: '0.2s', dur: '3.1s', color: '#FEF08A' },
  { left: '61%', top: '19%', size: 2, delay: '1.7s', dur: '3.9s', color: '#FFFFFF' },
  { left: '70%', top: '13%', size: 3, delay: '0.9s', dur: '3.5s', color: '#BAE6FD' },
  { left: '18%', top: '42%', size: 2, delay: '2.4s', dur: '4.2s', color: '#FEF08A' },
  { left: '44%', top: '39%', size: 2, delay: '1.9s', dur: '3.7s', color: '#6EE7B7' },
  { left: '9%', top: '58%', size: 2, delay: '0.5s', dur: '4.0s', color: '#FFFFFF' },
];

const HERO_SNOWFLAKES: Array<{
  left: string;
  size: number;
  delay: string;
  duration: string;
  driftX: string;
  opacity: number;
  blur?: boolean;
}> = [
  { left: '3%', size: 5, delay: '-1s', duration: '11s', driftX: '24px', opacity: 0.78 },
  { left: '9%', size: 3, delay: '-6s', duration: '15s', driftX: '-18px', opacity: 0.45, blur: true },
  { left: '15%', size: 6, delay: '-3s', duration: '12.5s', driftX: '20px', opacity: 0.72 },
  { left: '21%', size: 4, delay: '-8s', duration: '16s', driftX: '-22px', opacity: 0.5 },
  { left: '28%', size: 3, delay: '-2s', duration: '14s', driftX: '16px', opacity: 0.42, blur: true },
  { left: '35%', size: 5, delay: '-10s', duration: '11.5s', driftX: '-15px', opacity: 0.8 },
  { left: '42%', size: 4, delay: '-4s', duration: '13.5s', driftX: '28px', opacity: 0.62 },
  { left: '49%', size: 7, delay: '-7s', duration: '10.5s', driftX: '-20px', opacity: 0.74 },
  { left: '56%', size: 3, delay: '-5s', duration: '16.5s', driftX: '14px', opacity: 0.44, blur: true },
  { left: '62%', size: 5, delay: '-9s', duration: '12s', driftX: '-26px', opacity: 0.68 },
  { left: '69%', size: 4, delay: '-1.5s', duration: '14.5s', driftX: '18px', opacity: 0.58 },
  { left: '76%', size: 6, delay: '-11s', duration: '11s', driftX: '-22px', opacity: 0.75 },
  { left: '83%', size: 3, delay: '-4.5s', duration: '15s', driftX: '20px', opacity: 0.48, blur: true },
  { left: '90%', size: 5, delay: '-7.5s', duration: '12.8s', driftX: '-18px', opacity: 0.7 },
  { left: '96%', size: 4, delay: '-2.8s', duration: '13.2s', driftX: '-14px', opacity: 0.55 },
];

/**
 * Dec 25-only midnight velvet evergreen backdrop with drifting aurora ribbons,
 * twinkling starfield, architectural gold grid, falling snow, and alpine pines.
 * Zero JS rAF loops — compositor-only CSS animations.
 */
export function ChristmasDayTitleBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="xmas-day-title-backdrop"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Velvet Evergreen Night Base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 22% 18%, rgba(16,185,129,0.22) 0%, transparent 48%), radial-gradient(ellipse at 74% 12%, rgba(225,29,72,0.18) 0%, transparent 42%), radial-gradient(ellipse at 48% 92%, rgba(245,158,11,0.12) 0%, transparent 50%), linear-gradient(160deg, #03130F 0%, #06211A 42%, #0C1420 76%, #180A12 100%)',
        }}
      />

      {/* Subtle Champagne-Gold Architectural Blueprint Grid */}
      <div
        className="absolute inset-0 opacity-[0.11]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(253,224,71,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(110,231,183,0.38) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Drifting Aurora Ribbon */}
      <div
        className="xmas-day-aurora absolute -top-24 -left-[12%] w-[124%] h-[52%] blur-3xl opacity-55"
        style={{
          background:
            'linear-gradient(108deg, transparent 10%, rgba(16,185,129,0.36) 28%, rgba(253,224,71,0.22) 48%, rgba(225,29,72,0.28) 68%, transparent 88%)',
        }}
      />

      {/* Guiding North Star */}
      <div className="xmas-day-north-star absolute left-[12%] sm:left-[26%] top-[13%] flex items-center justify-center">
        <span
          className="absolute w-16 h-16 rounded-full blur-xl opacity-55"
          style={{
            background: 'radial-gradient(circle, rgba(254,240,138,0.85) 0%, transparent 72%)',
          }}
        />
        <svg viewBox="0 0 64 64" className="relative w-10 h-10 sm:w-12 sm:h-12 drop-shadow-[0_0_12px_rgba(254,240,138,0.9)]">
          <path
            d="M32 2 L36 28 L62 32 L36 36 L32 62 L28 36 L2 32 L28 28 Z"
            fill="#FEF9C3"
          />
          <path
            d="M32 14 L34.5 29.5 L50 32 L34.5 34.5 L32 50 L29.5 34.5 L14 32 L29.5 29.5 Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Twinkling Starfield */}
      {AURORA_STARS.map((star, idx) => (
        <span
          key={idx}
          className="xmas-day-star absolute rounded-full"
          style={
            {
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              backgroundColor: star.color,
              boxShadow: `0 0 ${star.size * 3}px ${star.color}`,
              animationDelay: star.delay,
              animationDuration: star.dur,
            } as CSSProperties
          }
        />
      ))}

      {/* Gentle Two-Plane Falling Snow */}
      {HERO_SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className={`xmas-day-snow absolute -top-5 rounded-full bg-white ${
            flake.blur ? 'blur-[0.8px]' : ''
          }`}
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              boxShadow: flake.blur
                ? '0 0 6px rgba(224,242,254,0.45)'
                : '0 0 8px rgba(255,255,255,0.75)',
              animationDelay: flake.delay,
              animationDuration: flake.duration,
              '--xmas-snow-drift': flake.driftX,
            } as CSSProperties
          }
        />
      ))}

      {/* Delicate Snow-Dusted Alpine Pine Horizon */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 w-full h-[110px] sm:h-[145px] opacity-85"
      >
        <defs>
          <linearGradient id="xmasPineBack" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#083328" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#020E0B" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="xmasSnowRidge" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.18" />
            <stop offset="50%" stopColor="#FEF08A" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        {/* Distant softly lit snow hills */}
        <path
          d="M0 128 Q260 92 520 122 T1040 116 T1440 126 L1440 160 L0 160 Z"
          fill="url(#xmasPineBack)"
        />
        <path
          d="M0 128 Q260 92 520 122 T1040 116 T1440 126"
          fill="none"
          stroke="url(#xmasSnowRidge)"
          strokeWidth="2"
        />
        {/* Crisp stylized alpine pine silhouettes */}
        <g fill="#031A14">
          <polygon points="48,142 64,96 80,142" />
          <polygon points="53,118 64,84 75,118" />
          <polygon points="94,148 114,82 134,148" />
          <polygon points="100,114 114,68 128,114" />
          <polygon points="154,144 168,104 182,144" />
          <polygon points="274,150 292,98 310,150" />
          <polygon points="280,122 292,86 304,122" />
          <polygon points="418,148 432,108 446,148" />
          <polygon points="528,150 546,96 564,150" />
          <polygon points="535,120 546,84 557,120" />
          <polygon points="690,148 706,104 722,148" />
          <polygon points="798,150 816,96 834,150" />
          <polygon points="804,120 816,84 828,120" />
          <polygon points="940,148 954,108 968,148" />
        </g>
        {/* Subtle frost tips on pines */}
        <g stroke="rgba(224,242,254,0.38)" strokeWidth="1.4" fill="none" strokeLinecap="round">
          <path d="M58 98 L64 84 L70 98" />
          <path d="M107 84 L114 68 L121 84" />
          <path d="M286 99 L292 86 L298 99" />
          <path d="M540 97 L546 84 L552 97" />
          <path d="M810 97 L816 84 L822 97" />
        </g>
        {/* Foreground midnight ground line */}
        <rect x="0" y="142" width="1440" height="18" fill="#020B09" />
      </svg>
    </div>
  );
}

/**
 * Gleaming warm tungsten fairy lights + brass baubles hanging delicately beneath the Dec 25 top bar.
 */
export function ChristmasDayFairyLights() {
  const bulbs = [
    { x: 35, y: 17, color: '#FEF08A', glow: 'rgba(254,240,138,0.85)', delay: '0s' },
    { x: 80, y: 10, color: '#FB7185', glow: 'rgba(251,113,133,0.85)', delay: '0.5s' },
    { x: 125, y: 17, color: '#34D399', glow: 'rgba(52,211,153,0.85)', delay: '1.1s' },
    { x: 170, y: 9, color: '#FFFFFF', glow: 'rgba(255,255,255,0.88)', delay: '0.3s' },
    { x: 215, y: 17, color: '#FDE047', glow: 'rgba(253,224,71,0.85)', delay: '0.8s' },
    { x: 260, y: 10, color: '#EF4444', glow: 'rgba(239,68,68,0.85)', delay: '1.4s' },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative w-full h-[26px] overflow-hidden"
    >
      <div className="absolute inset-0 flex">
        {Array.from({ length: 8 }).map((_, tileIdx) => (
          <svg
            key={tileIdx}
            viewBox="0 0 280 28"
            preserveAspectRatio="none"
            className="w-[280px] min-w-[220px] h-full shrink-0 overflow-visible"
          >
            {/* Brass wire catenary arc */}
            <path
              d="M0 2 Q45 20 90 4 Q140 22 190 4 Q235 20 280 2"
              stroke="rgba(253,224,71,0.52)"
              strokeWidth="1.2"
              fill="none"
            />
            {bulbs.map((bulb, bIdx) => (
              <g
                key={bIdx}
                className="xmas-day-bulb"
                style={{ animationDelay: `${(tileIdx * 0.25 + parseFloat(bulb.delay)).toFixed(2)}s` }}
              >
                <line
                  x1={bulb.x}
                  y1={bulb.y - 5}
                  x2={bulb.x}
                  y2={bulb.y}
                  stroke="rgba(253,224,71,0.65)"
                  strokeWidth="1"
                />
                <circle cx={bulb.x} cy={bulb.y + 3} r="6.5" fill={bulb.glow} opacity="0.32" />
                <circle cx={bulb.x} cy={bulb.y + 3} r="3.1" fill={bulb.color} />
                <circle cx={bulb.x - 0.8} cy={bulb.y + 2.1} r="1" fill="#FFFFFF" opacity="0.9" />
              </g>
            ))}
          </svg>
        ))}
      </div>
    </div>
  );
}
