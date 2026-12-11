import { useId } from 'react';
import type { FinishId, XC3FrameTheme } from '../types/cards';

interface Xenoblade3FrameProps {
  theme: XC3FrameTheme;
  finishId: FinishId;
  accentHex: string;
}

interface PaletteSpec {
  bezelDark: string;
  bezelMid: string;
  bezelLight: string;
  trimPrimary: string;
  trimSecondary: string;
  etherGlow: string;
  etherCore: string;
  innerShadow: string;
  isAsymmetricOuroboros?: boolean;
  isMoebius?: boolean;
  isRedeemed?: boolean;
  isAgnus?: boolean;
}

const THEME_PALETTES: Record<XC3FrameTheme, PaletteSpec> = {
  'xc3-keves': {
    bezelDark: '#0B1220',
    bezelMid: '#24344D',
    bezelLight: '#94A3B8',
    trimPrimary: '#E2E8F0',
    trimSecondary: '#38BDF8',
    etherGlow: '#0EA5E9',
    etherCore: '#BAE6FD',
    innerShadow: 'rgba(6, 18, 36, 0.82)',
  },
  'xc3-agnus': {
    bezelDark: '#1C1613',
    bezelMid: '#4A3728',
    bezelLight: '#E7D3B0',
    trimPrimary: '#FEF3C7',
    trimSecondary: '#D97706',
    etherGlow: '#10B981',
    etherCore: '#FDE68A',
    innerShadow: 'rgba(28, 16, 10, 0.8)',
    isAgnus: true,
  },
  'xc3-ouroboros': {
    bezelDark: '#0F172A',
    bezelMid: '#334155',
    bezelLight: '#E2E8F0',
    trimPrimary: '#38BDF8',
    trimSecondary: '#F59E0B',
    etherGlow: '#10B981',
    etherCore: '#FDE68A',
    innerShadow: 'rgba(10, 14, 24, 0.84)',
    isAsymmetricOuroboros: true,
  },
  'xc3-consul': {
    bezelDark: '#09090B',
    bezelMid: '#27272A',
    bezelLight: '#A1A1AA',
    trimPrimary: '#D97706',
    trimSecondary: '#DC2626',
    etherGlow: '#9333EA',
    etherCore: '#FCA5A5',
    innerShadow: 'rgba(9, 4, 12, 0.88)',
    isMoebius: true,
  },
  'xc3-redeemed': {
    bezelDark: '#111827',
    bezelMid: '#374151',
    bezelLight: '#F1F5F9',
    trimPrimary: '#FBBF24',
    trimSecondary: '#EF4444',
    etherGlow: '#10B981',
    etherCore: '#FDE047',
    innerShadow: 'rgba(12, 16, 28, 0.82)',
    isRedeemed: true,
  },
};

export function Xenoblade3Frame({ theme, finishId, accentHex }: Xenoblade3FrameProps) {
  const uid = useId().replace(/:/g, '');
  const p = THEME_PALETTES[theme];
  const isFoilHighlight =
    finishId === 'metallic-foil' ||
    finishId === 'starlight' ||
    finishId === 'refractor' ||
    finishId === 'etched' ||
    finishId === 'holo' ||
    finishId === 'cosmos-holo';

  const outerBezelGradId = `xc3-outer-${uid}`;
  const innerChamferGradId = `xc3-inner-${uid}`;
  const goldTrimGradId = `xc3-trim-${uid}`;
  const etherGradId = `xc3-ether-${uid}`;
  const frameMaskId = `xc3-mask-${uid}`;
  const glowFilterId = `xc3-glow-${uid}`;

  // Chamfered aperture window geometry inside 252x352 card space
  // Keeps hero illustration bold (~89% interior width) with crisp recessed metallic armor rails
  const aperturePath =
    'M 20 12 L 96 12 L 106 18 L 146 18 L 156 12 L 232 12 L 240 20 L 240 144 L 235 154 L 235 198 L 240 208 L 240 332 L 232 340 L 156 340 L 146 334 L 106 334 L 96 340 L 20 340 L 12 332 L 12 208 L 17 198 L 17 154 L 12 144 L 12 20 Z';

  return (
    <div
      aria-hidden="true"
      data-xc3-frame={theme}
      className="absolute inset-0 pointer-events-none z-20 overflow-hidden"
    >
      {/* Inner recessed depth vignette */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: `inset 0 0 22px ${p.innerShadow}, inset 0 0 0 1px rgba(255,255,255,0.16)`,
        }}
      />

      {/* Dynamic tilt-reactive specular alloy glint clipped to outer frame perimeter */}
      <div
        className="absolute inset-0 transition-opacity duration-150"
        style={{
          opacity: 'calc(0.28 + var(--active, 0) * 0.68)',
          background: `radial-gradient(circle at var(--px, 50%) var(--py, 50%), rgba(255,255,255,0.42) 0%, ${accentHex}44 26%, transparent 62%), linear-gradient(var(--ang, 125deg), rgba(255,255,255,0.22) 0%, transparent 45%, rgba(255,255,255,0.14) 100%)`,
          WebkitMaskImage:
            'linear-gradient(#000 0 0), linear-gradient(#000 0 0)',
          WebkitMaskPosition: '0 0, 12px 12px',
          WebkitMaskSize: '100% 100%, calc(100% - 24px) calc(100% - 24px)',
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Sculpted Architectural XC3 Bezel, Corner Plates, Filigree & Ouroboros Crest */}
      <svg
        viewBox="0 0 252 352"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={outerBezelGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.isAsymmetricOuroboros ? '#38BDF8' : p.bezelLight} stopOpacity="0.92" />
            <stop offset="28%" stopColor={p.bezelMid} />
            <stop offset="68%" stopColor={p.bezelDark} />
            <stop offset="100%" stopColor={p.isAsymmetricOuroboros ? '#F59E0B' : p.bezelMid} stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id={innerChamferGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.bezelDark} />
            <stop offset="50%" stopColor={p.bezelMid} />
            <stop offset="100%" stopColor={p.bezelLight} />
          </linearGradient>

          <linearGradient id={goldTrimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.trimPrimary} />
            <stop offset="50%" stopColor={p.trimSecondary} />
            <stop offset="100%" stopColor={p.trimPrimary} />
          </linearGradient>

          <linearGradient id={etherGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.trimSecondary} />
            <stop offset="50%" stopColor={p.etherCore} />
            <stop offset="100%" stopColor={p.etherGlow} />
          </linearGradient>

          <filter id={glowFilterId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Outer shell mask cutting out the inner character window */}
          <mask id={frameMaskId}>
            <rect x="0" y="0" width="252" height="352" fill="#FFFFFF" />
            <path d={aperturePath} fill="#000000" />
          </mask>
        </defs>

        {/* 1. Outer Metallic Armor Frame Body (Masked around the character aperture) */}
        <g mask={`url(#${frameMaskId})`}>
          <rect x="0" y="0" width="252" height="352" fill={`url(#${outerBezelGradId})`} />

          {/* Diagonal brushed alloy micro-facets */}
          <path
            d="M0 0 L252 0 L252 38 L0 88 Z"
            fill="#FFFFFF"
            fillOpacity={isFoilHighlight ? '0.16' : '0.09'}
          />
          <path
            d="M0 352 L252 352 L252 292 L0 328 Z"
            fill="#000000"
            fillOpacity="0.34"
          />

          {/* Side Machined Conduit Ribbing (Keves vs Agnus motifs) */}
          {[-1, 1].map((side) => {
            const xBase = side < 0 ? 5.5 : 246.5;
            const xTick = side < 0 ? 11.5 : 240.5;
            return (
              <g key={side}>
                <line
                  x1={xBase}
                  y1="38"
                  x2={xBase}
                  y2="314"
                  stroke={`url(#${goldTrimGradId})`}
                  strokeWidth="1.2"
                  strokeOpacity="0.72"
                />
                {[64, 84, 104, 124, 228, 248, 268, 288].map((yPos) => (
                  <line
                    key={yPos}
                    x1={xBase}
                    y1={yPos}
                    x2={xTick}
                    y2={yPos + (side < 0 ? 3 : -3)}
                    stroke={p.trimPrimary}
                    strokeWidth="0.9"
                    strokeOpacity="0.58"
                  />
                ))}
              </g>
            );
          })}
        </g>

        {/* 2. Stepped 3D Relief Bevel Around Character Aperture */}
        {/* Outer cast shadow under bezel */}
        <path
          d={aperturePath}
          fill="none"
          stroke="#000000"
          strokeOpacity="0.72"
          strokeWidth="3.2"
        />
        {/* Primary sculpted metallic chamfer */}
        <path
          d={aperturePath}
          fill="none"
          stroke={`url(#${innerChamferGradId})`}
          strokeWidth="2.1"
        />
        {/* Fine luminous interior hairline rail */}
        <path
          d={aperturePath}
          fill="none"
          stroke={`url(#${goldTrimGradId})`}
          strokeWidth="0.85"
          strokeOpacity="0.95"
        />

        {/* Secondary inner technical hairline bracket corners */}
        <g stroke={p.etherCore} strokeWidth="0.7" strokeOpacity="0.55" fill="none">
          <path d="M 19 36 L 19 19 L 36 19" />
          <path d="M 216 19 L 233 19 L 233 36" />
          <path d="M 19 316 L 19 333 L 36 333" />
          <path d="M 216 333 L 233 333 L 233 316" />
        </g>

        {/* 3. Sculpted Corner Armor Plates (4 Corners) */}
        {[
          { tx: 0, ty: 0, sx: 1, sy: 1 },
          { tx: 252, ty: 0, sx: -1, sy: 1 },
          { tx: 0, ty: 352, sx: 1, sy: -1 },
          { tx: 252, ty: 352, sx: -1, sy: -1 },
        ].map((c, idx) => (
          <g
            key={idx}
            transform={`translate(${c.tx}, ${c.ty}) scale(${c.sx}, ${c.sy})`}
          >
            {/* Solid beveled corner armor shield */}
            <polygon
              points="0,0 38,0 30,8 14,8 8,14 8,30 0,38"
              fill={p.bezelDark}
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="1.05"
            />
            {/* Raised metallic triangle */}
            <polygon
              points="3,3 22,3 3,22"
              fill={`url(#${goldTrimGradId})`}
              fillOpacity="0.88"
            />
            {/* Recessed dark core cavity + ether jewel */}
            <polygon
              points="6,6 15,6 6,15"
              fill={p.bezelDark}
            />
            <circle
              cx="8.5"
              cy="8.5"
              r="2.1"
              fill={
                p.isAsymmetricOuroboros
                  ? idx % 2 === 0
                    ? '#38BDF8'
                    : '#F59E0B'
                  : p.etherGlow
              }
              filter={`url(#${glowFilterId})`}
            />
            {/* Delicate geometric filigree extension */}
            <path
              d="M 14 14 L 22 14 L 26 10"
              fill="none"
              stroke={p.trimPrimary}
              strokeWidth="0.75"
              strokeOpacity="0.75"
            />
          </g>
        ))}

        {/* 4. Top Crown Emblem — Ouroboros / Flame Clock / Core Crystal / Moebius Crest */}
        <g transform="translate(126, 15)">
          {/* Symmetrical wing ribs */}
          <path
            d="M -42 -2 L -20 -6 L -12 0 L -24 5 Z"
            fill={p.bezelDark}
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="0.9"
          />
          <path
            d="M 42 -2 L 20 -6 L 12 0 L 24 5 Z"
            fill={p.bezelDark}
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="0.9"
          />
          <circle cx="-12" cy="0" r="10.5" fill={p.bezelDark} stroke={p.trimPrimary} strokeWidth="1" />
          <circle cx="12" cy="0" r="10.5" fill={p.bezelDark} stroke={p.trimSecondary} strokeWidth="1" />

          {p.isMoebius ? (
            /* Intertwined Möbius Infinity Ribbon */
            <path
              d="M -16 0 C -16 -7, -4 -7, 0 0 C 4 7, 16 7, 16 0 C 16 -7, 4 -7, 0 0 C -4 7, -16 7, -16 0 Z"
              fill="none"
              stroke={p.trimSecondary}
              strokeWidth="2.1"
              filter={`url(#${glowFilterId})`}
            />
          ) : (
            /* Ouroboros Interlocked Twin Arcs */
            <>
              <circle
                cx="-6.5"
                cy="0"
                r="7.2"
                fill="none"
                stroke={p.isAsymmetricOuroboros ? '#38BDF8' : p.trimPrimary}
                strokeWidth="1.7"
              />
              <circle
                cx="6.5"
                cy="0"
                r="7.2"
                fill="none"
                stroke={p.isAsymmetricOuroboros ? '#F59E0B' : p.trimSecondary}
                strokeWidth="1.7"
              />
            </>
          )}

          {/* Central Iris / Aegis Core Diamond */}
          <polygon
            points={p.isRedeemed ? '0,-9 6.5,0 0,9 -6.5,0' : '0,-7.5 5.5,0 0,7.5 -5.5,0'}
            fill={p.isRedeemed ? '#EF4444' : p.etherGlow}
            stroke={p.etherCore}
            strokeWidth="1.05"
            filter={`url(#${glowFilterId})`}
          />
          <polygon
            points="0,-4 2.8,0 0,4 -2.8,0"
            fill={p.isRedeemed ? '#10B981' : '#FFFFFF'}
            fillOpacity="0.92"
          />
        </g>

        {/* 5. Side Midpoint Clamps — Interlinked Ether Hinges */}
        {[12, 240].map((xCenter, sideIdx) => {
          const dir = sideIdx === 0 ? 1 : -1;
          return (
            <g key={sideIdx} transform={`translate(${xCenter}, 176)`}>
              <polygon
                points={`0,-26 ${dir * 6},-18 ${dir * 6},18 0,26 ${-dir * 5},20 ${-dir * 5},-20`}
                fill={p.bezelDark}
                stroke={`url(#${goldTrimGradId})`}
                strokeWidth="1"
              />
              <circle
                cx="0"
                cy="0"
                r="4.2"
                fill={p.bezelDark}
                stroke={sideIdx === 0 ? p.trimPrimary : p.trimSecondary}
                strokeWidth="1.2"
              />
              <circle
                cx="0"
                cy="0"
                r="1.9"
                fill={p.etherGlow}
                filter={`url(#${glowFilterId})`}
              />
            </g>
          );
        })}

        {/* 6. Bottom Anchor Medallion — Flame Clock Gauge / Ether Node (Purely Geometric) */}
        <g transform="translate(126, 338)">
          {/* Horizontal tapered stabilizer blades */}
          <path
            d="M -68 2 L -28 -5 L -16 0 L -32 6 Z"
            fill={p.bezelDark}
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="0.9"
          />
          <path
            d="M 68 2 L 28 -5 L 16 0 L 32 6 Z"
            fill={p.bezelDark}
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="0.9"
          />
          {/* Dual luminous ether conduits along bottom edge */}
          <line
            x1="-92"
            y1="0"
            x2="-24"
            y2="0"
            stroke={`url(#${etherGradId})`}
            strokeWidth="1.25"
            strokeOpacity="0.82"
          />
          <line
            x1="24"
            y1="0"
            x2="92"
            y2="0"
            stroke={`url(#${etherGradId})`}
            strokeWidth="1.25"
            strokeOpacity="0.82"
          />

          {/* Center Ouroboros / Flame Clock Dial Ring */}
          <circle
            cx="0"
            cy="0"
            r="10.5"
            fill={p.bezelDark}
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="1.25"
          />
          <circle
            cx="0"
            cy="0"
            r="7.2"
            fill="none"
            stroke={p.etherGlow}
            strokeWidth="1.15"
            strokeDasharray={p.isAgnus ? '6 2.5' : '9 2'}
            filter={`url(#${glowFilterId})`}
          />
          <polygon
            points="0,-4.5 4.2,0 0,4.5 -4.2,0"
            fill={p.etherCore}
          />
        </g>
      </svg>
    </div>
  );
}
