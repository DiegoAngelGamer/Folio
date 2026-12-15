function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function buildUmamusumePackImageUrl(tier: 'normal' | 'jumbo' | 'mega'): string {
  const palette =
    tier === 'normal'
      ? {
          bgTop: '#064E3B',
          bgMid: '#10B981',
          bgBot: '#022C22',
          accent: '#FDE68A',
          ribbon: '#EC4899',
          title: 'UMAMUSUME',
          tierLabel: 'TRACEN PACK',
          sub: '2 CARTAS · ELIGE 1',
          stars: '★ ★',
        }
      : tier === 'jumbo'
      ? {
          bgTop: '#4C1D95',
          bgMid: '#059669',
          bgBot: '#091521',
          accent: '#FBBF24',
          ribbon: '#38BDF8',
          title: 'UMAMUSUME',
          tierLabel: 'JUMBO PACK',
          sub: '4 CARTAS · ELIGE 1',
          stars: '★ ★ ★',
        }
      : {
          bgTop: '#831843',
          bgMid: '#D97706',
          bgBot: '#1E1B4B',
          accent: '#FEF08A',
          ribbon: '#F43F5E',
          title: 'UMAMUSUME',
          tierLabel: 'MEGA FOIL',
          sub: '4 CARTAS · ELIGE 2',
          stars: '✦ ★ ✦ ★ ✦',
        };

  return encodeSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" width="240" height="340">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgTop}"/>
      <stop offset="52%" stop-color="${palette.bgMid}"/>
      <stop offset="100%" stop-color="${palette.bgBot}"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="45%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="48%" stop-color="rgba(255,255,255,0.28)"/>
      <stop offset="56%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <pattern id="trackGrid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="240" height="340" rx="14" fill="url(#bg)"/>
  <rect width="240" height="340" rx="14" fill="url(#trackGrid)"/>

  <!-- Foil top & bottom crimp bands -->
  <rect x="0" y="0" width="240" height="22" fill="rgba(0,0,0,0.45)"/>
  <rect x="0" y="318" width="240" height="22" fill="rgba(0,0,0,0.45)"/>
  <line x1="0" y1="22" x2="240" y2="22" stroke="url(#gold)" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="0" y1="318" x2="240" y2="318" stroke="url(#gold)" stroke-width="2"/>

  <!-- Diagonal racing stripes -->
  <polygon points="-20,105 260,35 260,64 -20,134" fill="${palette.ribbon}" opacity="0.28"/>
  <polygon points="-20,255 260,185 260,204 -20,274" fill="url(#gold)" opacity="0.22"/>

  <!-- Inner gold frame -->
  <rect x="14" y="32" width="212" height="276" rx="10" fill="none" stroke="url(#gold)" stroke-width="2.5" opacity="0.9"/>
  <rect x="20" y="38" width="200" height="264" rx="7" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1"/>

  <!-- Tier pill -->
  <rect x="44" y="48" width="152" height="24" rx="12" fill="rgba(11,16,24,0.84)" stroke="url(#gold)" stroke-width="1.5"/>
  <text x="120" y="64" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="11" letter-spacing="2" fill="${palette.accent}">${palette.tierLabel}</text>

  <!-- Central Horseshoe Crest & Crown -->
  <circle cx="120" cy="146" r="58" fill="rgba(10,14,22,0.58)" stroke="url(#gold)" stroke-width="3"/>
  <circle cx="120" cy="146" r="49" fill="none" stroke="${palette.ribbon}" stroke-width="1.5" stroke-dasharray="4 3"/>

  <!-- Horseshoe path -->
  <path d="M 94 166 C 84 146, 90 118, 120 112 C 150 118, 156 146, 146 166 L 135 161 C 141 146, 138 128, 120 124 C 102 128, 99 146, 105 161 Z" fill="url(#gold)" stroke="#111827" stroke-width="2"/>
  <!-- Crown star above -->
  <polygon points="120,86 125,97 137,97 127,104 131,115 120,108 109,115 113,104 103,97 115,97" fill="url(#gold)" stroke="#111827" stroke-width="1.5"/>
  <!-- Wing emblems -->
  <path d="M 74 142 Q 52 132 48 118 Q 68 122 82 134 Z" fill="url(#gold)" opacity="0.92"/>
  <path d="M 166 142 Q 188 132 192 118 Q 172 122 158 134 Z" fill="url(#gold)" opacity="0.92"/>

  <!-- Card Title Banner -->
  <rect x="22" y="216" width="196" height="44" rx="6" fill="rgba(11,15,24,0.88)" stroke="url(#gold)" stroke-width="2"/>
  <text x="120" y="238" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" letter-spacing="1.4" fill="#FFFFFF">${palette.title}</text>
  <text x="120" y="254" text-anchor="middle" font-family="monospace" font-weight="800" font-size="9.5" letter-spacing="1.2" fill="${palette.accent}">PRETTY DERBY · SSR EDITION</text>

  <!-- Sub-caption -->
  <text x="120" y="278" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" letter-spacing="1.2" fill="#FFFFFF">${palette.stars}</text>
  <text x="120" y="295" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="10" letter-spacing="1" fill="#E2E8F0">${palette.sub}</text>

  <!-- Specular foil glare -->
  <rect width="240" height="340" rx="14" fill="url(#sheen)"/>
</svg>
`);
}

export const UMAMUSUME_PACK_ART = {
  normal: buildUmamusumePackImageUrl('normal'),
  jumbo: buildUmamusumePackImageUrl('jumbo'),
  mega: buildUmamusumePackImageUrl('mega'),
} as const;
