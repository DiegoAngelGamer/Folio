import type { CSSProperties } from 'react';

/**
 * Subtle ambient winter frost motes (CSS compositor-only, zero JS rAF loops).
 * Automatically disabled under prefers-reduced-motion and sw-render-mode.
 */
const AMBIENT_MOTES: Array<{
  left: string;
  size: number;
  delay: string;
  duration: string;
  driftX: string;
  opacity: number;
  isStar?: boolean;
}> = [
  { left: '4%', size: 4, delay: '-2s', duration: '17s', driftX: '18px', opacity: 0.42 },
  { left: '11%', size: 7, delay: '-9s', duration: '23s', driftX: '-14px', opacity: 0.28, isStar: true },
  { left: '19%', size: 3, delay: '-5s', duration: '15s', driftX: '12px', opacity: 0.36 },
  { left: '28%', size: 5, delay: '-12s', duration: '21s', driftX: '-20px', opacity: 0.32 },
  { left: '37%', size: 3, delay: '-1s', duration: '19s', driftX: '14px', opacity: 0.3 },
  { left: '46%', size: 6, delay: '-15s', duration: '25s', driftX: '-12px', opacity: 0.24, isStar: true },
  { left: '54%', size: 4, delay: '-7s', duration: '18s', driftX: '16px', opacity: 0.34 },
  { left: '63%', size: 3, delay: '-4s', duration: '16s', driftX: '-18px', opacity: 0.38 },
  { left: '72%', size: 7, delay: '-11s', duration: '24s', driftX: '15px', opacity: 0.26, isStar: true },
  { left: '81%', size: 4, delay: '-3s', duration: '20s', driftX: '-14px', opacity: 0.36 },
  { left: '89%', size: 5, delay: '-14s', duration: '22s', driftX: '12px', opacity: 0.3 },
  { left: '95%', size: 3, delay: '-8s', duration: '17s', driftX: '-16px', opacity: 0.38 },
];

export function ChristmasAmbientFrostLayer() {
  return (
    <div
      aria-hidden="true"
      data-testid="christmas-ambient-frost"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {AMBIENT_MOTES.map((mote, idx) => {
        const style: CSSProperties = {
          left: mote.left,
          width: `${mote.size}px`,
          height: `${mote.size}px`,
          animationDelay: mote.delay,
          animationDuration: mote.duration,
          opacity: mote.opacity,
          '--xmas-drift-x': mote.driftX,
        } as CSSProperties;
        return (
          <span
            key={idx}
            style={style}
            className={`xmas-ambient-mote absolute -top-4 ${
              mote.isStar
                ? 'rotate-45 border border-[#7DD3FC]/75 dark:border-[#E0F2FE]/70 bg-white/55 dark:bg-[#BAE6FD]/35'
                : 'rounded-full bg-[#38BDF8]/35 dark:bg-[#E0F2FE]/70 shadow-[0_0_6px_rgba(186,230,253,0.45)]'
            }`}
          />
        );
      })}
    </div>
  );
}

/**
 * Architectural Endfield-inspired diamond-bulb garland suspended delicately under the header bar.
 * Uses repeating hairline catenary arcs, pine chevron sprigs, and softly twinkling geometric bulbs.
 */
export function ChristmasGarlandStrip({ compact = false }: { compact?: boolean }) {
  const heightCls = compact ? 'h-[14px]' : 'h-[18px]';
  const bulbColors = [
    '#FDE047', // tungsten brass
    '#E11D48', // holly crimson
    '#10B981', // alpine pine
    '#7DD3FC', // glacier ice
  ];

  return (
    <div
      aria-hidden="true"
      data-testid="christmas-garland-strip"
      className={`pointer-events-none select-none relative w-full ${heightCls} overflow-hidden`}
    >
      {/* Repeated architectural catenary garland tiles */}
      <div className="absolute inset-0 flex">
        {Array.from({ length: 12 }).map((_, tileIdx) => (
          <svg
            key={tileIdx}
            viewBox="0 0 180 22"
            preserveAspectRatio="none"
            className="w-[180px] min-w-[140px] h-full shrink-0 overflow-visible"
          >
            {/* Pine needle tactical sprigs at bracket anchor */}
            <path
              d="M0 0 L8 4.5 L0 2.5 M0 0 L4.5 7 L2 1 M180 0 L172 4.5 L180 2.5 M180 0 L175.5 7 L178 1"
              stroke="rgba(6, 95, 70, 0.72)"
              strokeWidth="1.4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M0 1 L6.5 3.2 M180 1 L173.5 3.2"
              stroke="rgba(16, 185, 129, 0.6)"
              strokeWidth="1"
              fill="none"
            />
            {/* Hairline copper/dark drafting wire arc */}
            <path
              d="M0 1 Q45 14 90 3 Q135 14 180 1"
              stroke="currentColor"
              strokeWidth="0.9"
              fill="none"
              className="text-[#334155]/45 dark:text-[#CBD5E1]/35"
            />
            {/* Micro drafting tick at mid anchor */}
            <line
              x1="90"
              y1="0"
              x2="90"
              y2="5.5"
              stroke="rgba(217, 119, 6, 0.55)"
              strokeWidth="1"
            />
            {/* Subtle geometric holly berries on anchor node */}
            <circle cx="90" cy="3" r="1.5" fill="#BE123C" opacity="0.88" />
            <circle cx="87.2" cy="4.2" r="1.05" fill="#E11D48" opacity="0.72" />
            <circle cx="92.8" cy="4.2" r="1.05" fill="#E11D48" opacity="0.72" />

            {/* 4 diamond-cut glass bulbs echoing Folio's DiamondPips motif */}
            {[
              { x: 26, y: 7.4, c: bulbColors[(tileIdx + 0) % 4], delay: `${(tileIdx * 0.45) % 3.2}s` },
              { x: 58, y: 9.1, c: bulbColors[(tileIdx + 1) % 4], delay: `${(tileIdx * 0.65 + 0.8) % 3.2}s` },
              { x: 122, y: 9.1, c: bulbColors[(tileIdx + 2) % 4], delay: `${(tileIdx * 0.55 + 1.4) % 3.2}s` },
              { x: 154, y: 7.4, c: bulbColors[(tileIdx + 3) % 4], delay: `${(tileIdx * 0.75 + 2.1) % 3.2}s` },
            ].map((bulb, bIdx) => (
              <g key={bIdx} transform={`translate(${bulb.x}, ${bulb.y})`}>
                <line x1="0" y1="-2.2" x2="0" y2="0.4" stroke="rgba(71,85,105,0.55)" strokeWidth="0.9" />
                <polygon
                  points="0,0.4 2.7,3.9 0,7.4 -2.7,3.9"
                  fill={bulb.c}
                  className="xmas-bulb-twinkle"
                  style={{
                    animationDelay: bulb.delay,
                    filter: `drop-shadow(0 0 3.5px ${bulb.c})`,
                  }}
                />
                <polygon points="0,1.6 1.1,3.3 0,4.5 -1.1,3.3" fill="rgba(255,255,255,0.75)" />
              </g>
            ))}
          </svg>
        ))}
      </div>
    </div>
  );
}

/**
 * Miniature geometric Santa cap tailored for the square Folio logo mark or title emblem.
 * Positioned at top-left so the top-right expedition indicator badge remains 100% clear.
 */
export function ChristmasLogoSantaCap({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 28"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Clean geometric cap silhouette matching Endfield hard-edged styling */}
      <path
        d="M5 20 L14 6 L26 4 L31 11 L24 11 L21 20 Z"
        fill="#DC2626"
        stroke="#111316"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Subtle brass stitching highlight */}
      <path d="M9 17 L15 8.5" stroke="#FDE68A" strokeWidth="1.1" strokeOpacity="0.55" />
      {/* Tailored snow cuff */}
      <path
        d="M3 19 L23 19 L24 23.5 L2 23.5 Z"
        fill="#FFFFFF"
        stroke="#111316"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Crisp pom-pom */}
      <circle cx="31" cy="11.5" r="3.4" fill="#FFFFFF" stroke="#111316" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Sculpted low-poly alpine snow shelf hugging the top edge of the Title Screen centerpiece frame.
 */
export function ChristmasSnowShelf() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-[9px] inset-x-0 z-20 flex items-start overflow-visible"
    >
      <svg
        viewBox="0 0 500 22"
        preserveAspectRatio="none"
        className="w-full h-[20px] overflow-visible drop-shadow-[0_2px_3px_rgba(15,23,42,0.16)]"
      >
        {/* Main crisp chamfer-friendly snowdrift hugging the left corner & trailing off before the right 20px bevel */}
        <path
          d="M0 11 L0 8 Q22 1 46 6 Q72 0 104 6 Q132 10 158 5 Q188 1 214 7 Q244 10 278 6 Q312 1 344 7 Q376 11 404 6 Q434 2 456 7 L478 10 L478 12 L428 12 Q410 18 398 11 L336 12 Q324 19 314 12 L192 12 Q178 17 166 12 L68 12 Q54 19 42 12 L12 12 L0 11 Z"
          fill="#F8FAFC"
          stroke="rgba(148, 163, 184, 0.42)"
          strokeWidth="0.9"
        />
        {/* Crisp glacier-blue underside bevel shadow */}
        <path
          d="M6 10.5 Q42 12.5 78 10.5 Q162 11.5 224 10.5 Q318 12 396 10.5 L472 10.5"
          stroke="rgba(125, 211, 252, 0.55)"
          strokeWidth="1.2"
          fill="none"
        />
        {/* Minimalist holly accent pinned near the left chamfer mark */}
        <g transform="translate(26, 7)">
          <path d="M0 0 L-8 -3.5 L-5 2 Z" fill="#065F46" />
          <path d="M0 0 L8 -3 L5 2.5 Z" fill="#047857" />
          <circle cx="-1.5" cy="0.6" r="2" fill="#E11D48" stroke="#111316" strokeWidth="0.6" />
          <circle cx="2" cy="1" r="1.8" fill="#BE123C" stroke="#111316" strokeWidth="0.6" />
          <circle cx="0.2" cy="-1.6" r="1.5" fill="#F43F5E" stroke="#111316" strokeWidth="0.5" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Geometric Nordic compass-star & blueprint frost ring etched onto the Title Screen diagonal wedge.
 */
export function ChristmasWedgeOrnament() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute top-[12%] right-[10%] w-[240px] h-[240px] opacity-[0.18]"
    >
      <svg viewBox="-120 -120 240 240" className="w-full h-full" fill="none">
        <circle cx="0" cy="0" r="96" stroke="#111316" strokeWidth="1.2" strokeDasharray="6 6" />
        <circle cx="0" cy="0" r="72" stroke="#111316" strokeWidth="1" />
        <polygon points="0,-108 12,-18 108,0 12,18 0,108 -12,18 -108,0 -12,-18" stroke="#111316" strokeWidth="1.5" fill="rgba(255,255,255,0.22)" />
        <polygon points="0,-70 10,-10 70,0 10,10 0,70 -10,10 -70,0 -10,-10" transform="rotate(45)" stroke="#111316" strokeWidth="1.25" />
        {[0, 60, 120, 180, 240, 300].map((ang) => (
          <g key={ang} transform={`rotate(${ang})`}>
            <line x1="0" y1="-26" x2="0" y2="-84" stroke="#111316" strokeWidth="1.1" />
            <polyline points="-11,-58 0,-70 11,-58" stroke="#111316" strokeWidth="1.1" />
          </g>
        ))}
        <polygon points="0,-10 10,0 0,10 -10,0" fill="#111316" />
      </svg>
    </div>
  );
}

/**
 * Delicate etched frost-fern corner filigree on desktop viewport edges (stays far clear of buttons/cards).
 */
export function ChristmasWindowCorners() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none hidden xl:block fixed inset-0 z-10 overflow-hidden"
    >
      {/* Bottom-left frost drafting corner */}
      <svg
        viewBox="0 0 120 120"
        className="absolute bottom-0 left-0 w-24 h-24 text-[#0EA5E9]/25 dark:text-[#BAE6FD]/22"
        fill="none"
      >
        <path d="M0 120 L48 72 M0 120 L28 100 L18 118 M12 108 L12 86 M24 96 L42 96 M36 84 L36 68" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M0 84 Q24 92 34 120 M0 102 Q14 106 18 120" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 3" />
        <polygon points="48,72 52,68 56,72 52,76" stroke="currentColor" strokeWidth="1" fill="rgba(224,242,254,0.28)" />
      </svg>
      {/* Bottom-right frost drafting corner */}
      <svg
        viewBox="0 0 120 120"
        className="absolute bottom-0 right-0 w-24 h-24 text-[#0EA5E9]/25 dark:text-[#BAE6FD]/22 -scale-x-100"
        fill="none"
      >
        <path d="M0 120 L48 72 M0 120 L28 100 L18 118 M12 108 L12 86 M24 96 L42 96 M36 84 L36 68" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M0 84 Q24 92 34 120 M0 102 Q14 106 18 120" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 3" />
        <polygon points="48,72 52,68 56,72 52,76" stroke="currentColor" strokeWidth="1" fill="rgba(224,242,254,0.28)" />
      </svg>
    </div>
  );
}
