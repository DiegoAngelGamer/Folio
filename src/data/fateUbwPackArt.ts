function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function buildFateUbwPackImageUrl(tier: 'normal' | 'jumbo' | 'mega'): string {
  const palette =
    tier === 'normal'
      ? {
          bgTop: '#1A080C',
          bgMid: '#7F1D1D',
          bgBot: '#0B0C14',
          accent: '#FCA5A5',
          trim: '#38BDF8',
          title: 'FATE: UBW',
          tierLabel: 'GRAIL WAR PACK',
          sub: '2 CARTAS · ELIGE 1',
          sigil: '✦ ⚔ ✦',
        }
      : tier === 'jumbo'
      ? {
          bgTop: '#160B18',
          bgMid: '#991B1B',
          bgBot: '#0A1020',
          accent: '#FDE68A',
          trim: '#38BDF8',
          title: 'FATE: UBW',
          tierLabel: 'PROJECTION JUMBO',
          sub: '4 CARTAS · ELIGE 1',
          sigil: '✦ ⚔ ◈ ⚔ ✦',
        }
      : {
          bgTop: '#24090D',
          bgMid: '#B91C1C',
          bgBot: '#081224',
          accent: '#FEF3C7',
          trim: '#60A5FA',
          title: 'FATE: UBW',
          tierLabel: 'REALITY MARBLE MEGA',
          sub: '4 CARTAS · ELIGE 2',
          sigil: '✧ ✦ ⚔ ✦ ✧',
        };

  return encodeSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" width="240" height="340">
  <defs>
    <linearGradient id="ubwBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgTop}"/>
      <stop offset="52%" stop-color="${palette.bgMid}"/>
      <stop offset="100%" stop-color="${palette.bgBot}"/>
    </linearGradient>
    <linearGradient id="ubwSteel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="50%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="${palette.trim}"/>
    </linearGradient>
    <linearGradient id="ubwSheen" x1="0" y1="0" x2="1" y2="0.48">
      <stop offset="0%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="48%" stop-color="rgba(255,255,255,0.2)"/>
      <stop offset="56%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <pattern id="ubwSparks" width="30" height="30" patternUnits="userSpaceOnUse">
      <circle cx="7" cy="9" r="1.1" fill="rgba(251,146,60,0.34)"/>
      <circle cx="22" cy="7" r="0.9" fill="rgba(56,189,248,0.28)"/>
      <circle cx="16" cy="24" r="1.2" fill="rgba(254,202,202,0.26)"/>
    </pattern>
  </defs>

  <rect width="240" height="340" rx="14" fill="url(#ubwBg)"/>
  <rect width="240" height="340" rx="14" fill="url(#ubwSparks)"/>

  <rect x="0" y="0" width="240" height="22" fill="rgba(0,0,0,0.56)"/>
  <rect x="0" y="318" width="240" height="22" fill="rgba(0,0,0,0.56)"/>
  <line x1="0" y1="22" x2="240" y2="22" stroke="url(#ubwSteel)" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="0" y1="318" x2="240" y2="318" stroke="url(#ubwSteel)" stroke-width="2"/>

  <polygon points="-20,124 260,34 260,50 -20,140" fill="${palette.trim}" opacity="0.24"/>
  <polygon points="-20,254 260,164 260,180 -20,270" fill="url(#ubwSteel)" opacity="0.18"/>

  <rect x="14" y="32" width="212" height="276" rx="10" fill="none" stroke="url(#ubwSteel)" stroke-width="2.5" opacity="0.92"/>
  <rect x="20" y="38" width="200" height="264" rx="7" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>

  <rect x="28" y="48" width="184" height="24" rx="4" fill="rgba(16,8,12,0.9)" stroke="url(#ubwSteel)" stroke-width="1.5"/>
  <text x="120" y="64" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="10.2" letter-spacing="1.6" fill="${palette.accent}">${palette.tierLabel}</text>

  <!-- Central Command Seal / Reality Marble Blades Emblem -->
  <circle cx="120" cy="144" r="56" fill="rgba(10,10,18,0.78)" stroke="url(#ubwSteel)" stroke-width="2.6"/>
  <circle cx="120" cy="144" r="46" fill="none" stroke="${palette.trim}" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.88"/>
  <!-- Crossed forged blades -->
  <polygon points="86,178 150,106 158,114 94,186" fill="url(#ubwSteel)"/>
  <polygon points="154,178 90,106 82,114 146,186" fill="${palette.trim}" opacity="0.92"/>
  <!-- Central vertical blade & Command crest -->
  <polygon points="120,88 127,138 120,196 113,138" fill="#FFFFFF" stroke="${palette.accent}" stroke-width="1.2"/>
  <rect x="102" y="138" width="36" height="6" rx="2" fill="${palette.accent}"/>
  <circle cx="120" cy="141" r="6" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.6"/>

  <rect x="22" y="216" width="196" height="44" rx="6" fill="rgba(12,8,14,0.94)" stroke="url(#ubwSteel)" stroke-width="2"/>
  <text x="120" y="238" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18.5" letter-spacing="2" fill="#FFFFFF">${palette.title}</text>
  <text x="120" y="254" text-anchor="middle" font-family="monospace" font-weight="800" font-size="9.2" letter-spacing="1.1" fill="${palette.accent}">UNLIMITED BLADE WORKS</text>

  <text x="120" y="278" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" letter-spacing="1.2" fill="#FFFFFF">${palette.sigil}</text>
  <text x="120" y="295" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="10" letter-spacing="1" fill="#E2E8F0">${palette.sub}</text>

  <rect width="240" height="340" rx="14" fill="url(#ubwSheen)"/>
</svg>
`);
}

export const FATE_UBW_PACK_ART = {
  normal: buildFateUbwPackImageUrl('normal'),
  jumbo: buildFateUbwPackImageUrl('jumbo'),
  mega: buildFateUbwPackImageUrl('mega'),
} as const;
