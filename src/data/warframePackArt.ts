function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function buildWarframePackImageUrl(tier: 'normal' | 'jumbo' | 'mega'): string {
  const palette =
    tier === 'normal'
      ? {
          bgTop: '#0B1320',
          bgMid: '#0E7490',
          bgBot: '#090D16',
          accent: '#67E8F9',
          trim: '#F59E0B',
          title: 'WARFRAME',
          tierLabel: 'ARSENAL PACK',
          sub: '2 CARTAS · ELIGE 1',
          sigil: '◈ ◈',
        }
      : tier === 'jumbo'
      ? {
          bgTop: '#1E1B4B',
          bgMid: '#0F766E',
          bgBot: '#090B14',
          accent: '#FDE68A',
          trim: '#38BDF8',
          title: 'WARFRAME',
          tierLabel: 'RELIC JUMBO',
          sub: '4 CARTAS · ELIGE 1',
          sigil: '◈ ◆ ◈',
        }
      : {
          bgTop: '#2D1B09',
          bgMid: '#B45309',
          bgBot: '#0B0B14',
          accent: '#FEF08A',
          trim: '#F59E0B',
          title: 'WARFRAME',
          tierLabel: 'OROKIN PRIME MEGA',
          sub: '4 CARTAS · ELIGE 2',
          sigil: '✦ ◈ ★ ◈ ✦',
        };

  return encodeSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" width="240" height="340">
  <defs>
    <linearGradient id="wfbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgTop}"/>
      <stop offset="52%" stop-color="${palette.bgMid}"/>
      <stop offset="100%" stop-color="${palette.bgBot}"/>
    </linearGradient>
    <linearGradient id="orokinGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="48%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="#92400E"/>
    </linearGradient>
    <linearGradient id="wfSheen" x1="0" y1="0" x2="1" y2="0.45">
      <stop offset="0%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="48%" stop-color="rgba(255,255,255,0.24)"/>
      <stop offset="56%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <pattern id="hexGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M12 0 L24 6 L24 18 L12 24 L0 18 L0 6 Z" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="240" height="340" rx="14" fill="url(#wfbg)"/>
  <rect width="240" height="340" rx="14" fill="url(#hexGrid)"/>

  <rect x="0" y="0" width="240" height="22" fill="rgba(0,0,0,0.52)"/>
  <rect x="0" y="318" width="240" height="22" fill="rgba(0,0,0,0.52)"/>
  <line x1="0" y1="22" x2="240" y2="22" stroke="url(#orokinGold)" stroke-width="2" stroke-dasharray="8 4"/>
  <line x1="0" y1="318" x2="240" y2="318" stroke="url(#orokinGold)" stroke-width="2"/>

  <polygon points="-20,115 260,35 260,55 -20,135" fill="${palette.trim}" opacity="0.22"/>
  <polygon points="-20,255 260,175 260,192 -20,272" fill="url(#orokinGold)" opacity="0.2"/>

  <rect x="14" y="32" width="212" height="276" rx="10" fill="none" stroke="url(#orokinGold)" stroke-width="2.5" opacity="0.92"/>
  <rect x="20" y="38" width="200" height="264" rx="7" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>

  <rect x="34" y="48" width="172" height="24" rx="4" fill="rgba(8,12,20,0.88)" stroke="url(#orokinGold)" stroke-width="1.5"/>
  <text x="120" y="64" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="10.5" letter-spacing="1.8" fill="${palette.accent}">${palette.tierLabel}</text>

  <!-- Central Tenno Lotus Emblem -->
  <circle cx="120" cy="144" r="56" fill="rgba(6,10,18,0.68)" stroke="url(#orokinGold)" stroke-width="3"/>
  <circle cx="120" cy="144" r="47" fill="none" stroke="${palette.trim}" stroke-width="1.5" stroke-dasharray="5 3"/>

  <!-- Lotus petals & Void diamond -->
  <path d="M120 96 L133 132 L120 124 L107 132 Z" fill="url(#orokinGold)"/>
  <path d="M120 186 L132 154 L120 162 L108 154 Z" fill="url(#orokinGold)"/>
  <path d="M78 144 C94 128, 108 134, 114 144 C108 154, 94 160, 78 144 Z" fill="url(#orokinGold)" opacity="0.92"/>
  <path d="M162 144 C146 128, 132 134, 126 144 C132 154, 146 160, 162 144 Z" fill="url(#orokinGold)" opacity="0.92"/>
  <polygon points="120,129 132,144 120,159 108,144" fill="${palette.trim}" stroke="#090D16" stroke-width="2"/>

  <rect x="22" y="216" width="196" height="44" rx="6" fill="rgba(8,12,20,0.9)" stroke="url(#orokinGold)" stroke-width="2"/>
  <text x="120" y="238" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="19" letter-spacing="2" fill="#FFFFFF">${palette.title}</text>
  <text x="120" y="254" text-anchor="middle" font-family="monospace" font-weight="800" font-size="9.5" letter-spacing="1.2" fill="${palette.accent}">OROKIN FOLIO · TENNO EDITION</text>

  <text x="120" y="278" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" letter-spacing="1.2" fill="#FFFFFF">${palette.sigil}</text>
  <text x="120" y="295" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="10" letter-spacing="1" fill="#E2E8F0">${palette.sub}</text>

  <rect width="240" height="340" rx="14" fill="url(#wfSheen)"/>
</svg>
`);
}

export const WARFRAME_PACK_ART = {
  normal: buildWarframePackImageUrl('normal'),
  jumbo: buildWarframePackImageUrl('jumbo'),
  mega: buildWarframePackImageUrl('mega'),
} as const;
