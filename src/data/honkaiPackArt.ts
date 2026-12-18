function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function buildHonkaiPackImageUrl(tier: 'normal' | 'jumbo' | 'mega'): string {
  const palette =
    tier === 'normal'
      ? {
          bgTop: '#0E0B26',
          bgMid: '#312E81',
          bgBot: '#090916',
          accent: '#FDE68A',
          trim: '#A855F7',
          title: 'STAR RAIL',
          tierLabel: 'TRAILBLAZE PACK',
          sub: '2 CARTAS · ELIGE 1',
          sigil: '✦ ◈ ✦',
        }
      : tier === 'jumbo'
      ? {
          bgTop: '#1E1035',
          bgMid: '#6D28D9',
          bgBot: '#0A0817',
          accent: '#FEF08A',
          trim: '#38BDF8',
          title: 'STAR RAIL',
          tierLabel: 'STELLARON JUMBO',
          sub: '4 CARTAS · ELIGE 1',
          sigil: '✦ ★ ◈ ★ ✦',
        }
      : {
          bgTop: '#261409',
          bgMid: '#B45309',
          bgBot: '#120A1E',
          accent: '#FEF9C3',
          trim: '#F472B6',
          title: 'STAR RAIL',
          tierLabel: 'ASTRAL EXPRESS MEGA',
          sub: '4 CARTAS · ELIGE 2',
          sigil: '✧ ✦ ★ ✦ ✧',
        };

  return encodeSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" width="240" height="340">
  <defs>
    <linearGradient id="hsrbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgTop}"/>
      <stop offset="52%" stop-color="${palette.bgMid}"/>
      <stop offset="100%" stop-color="${palette.bgBot}"/>
    </linearGradient>
    <linearGradient id="astralGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="50%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="hsrSheen" x1="0" y1="0" x2="1" y2="0.48">
      <stop offset="0%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="48%" stop-color="rgba(255,255,255,0.22)"/>
      <stop offset="56%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <pattern id="starDust" width="32" height="32" patternUnits="userSpaceOnUse">
      <circle cx="8" cy="10" r="1.1" fill="rgba(255,255,255,0.22)"/>
      <circle cx="24" cy="6" r="0.8" fill="rgba(253,230,138,0.28)"/>
      <circle cx="18" cy="24" r="1.2" fill="rgba(168,85,247,0.26)"/>
    </pattern>
  </defs>

  <rect width="240" height="340" rx="14" fill="url(#hsrbg)"/>
  <rect width="240" height="340" rx="14" fill="url(#starDust)"/>

  <rect x="0" y="0" width="240" height="22" fill="rgba(0,0,0,0.52)"/>
  <rect x="0" y="318" width="240" height="22" fill="rgba(0,0,0,0.52)"/>
  <line x1="0" y1="22" x2="240" y2="22" stroke="url(#astralGold)" stroke-width="2" stroke-dasharray="6 4"/>
  <line x1="0" y1="318" x2="240" y2="318" stroke="url(#astralGold)" stroke-width="2"/>

  <polygon points="-20,120 260,30 260,48 -20,138" fill="${palette.trim}" opacity="0.24"/>
  <polygon points="-20,256 260,166 260,184 -20,274" fill="url(#astralGold)" opacity="0.18"/>

  <rect x="14" y="32" width="212" height="276" rx="10" fill="none" stroke="url(#astralGold)" stroke-width="2.5" opacity="0.92"/>
  <rect x="20" y="38" width="200" height="264" rx="7" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>

  <rect x="28" y="48" width="184" height="24" rx="4" fill="rgba(9,10,24,0.9)" stroke="url(#astralGold)" stroke-width="1.5"/>
  <text x="120" y="64" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="10.2" letter-spacing="1.6" fill="${palette.accent}">${palette.tierLabel}</text>

  <!-- Central Astral Express / Warp Rail Emblem -->
  <circle cx="120" cy="144" r="56" fill="rgba(8,8,22,0.72)" stroke="url(#astralGold)" stroke-width="2.8"/>
  <ellipse cx="120" cy="144" rx="52" ry="20" transform="rotate(-24 120 144)" fill="none" stroke="${palette.trim}" stroke-width="2" opacity="0.88"/>
  <ellipse cx="120" cy="144" rx="44" ry="15" transform="rotate(24 120 144)" fill="none" stroke="url(#astralGold)" stroke-width="1.4" stroke-dasharray="4 3"/>

  <!-- Four-point Warp Star -->
  <path d="M120 96 L128 136 L168 144 L128 152 L120 192 L112 152 L72 144 L112 136 Z" fill="url(#astralGold)"/>
  <circle cx="120" cy="144" r="10" fill="${palette.trim}" stroke="#090916" stroke-width="2"/>

  <rect x="22" y="216" width="196" height="44" rx="6" fill="rgba(8,9,22,0.92)" stroke="url(#astralGold)" stroke-width="2"/>
  <text x="120" y="238" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="19" letter-spacing="2" fill="#FFFFFF">${palette.title}</text>
  <text x="120" y="254" text-anchor="middle" font-family="monospace" font-weight="800" font-size="9.5" letter-spacing="1.2" fill="${palette.accent}">HONKAI FOLIO · ASTRAL EDITION</text>

  <text x="120" y="278" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" letter-spacing="1.2" fill="#FFFFFF">${palette.sigil}</text>
  <text x="120" y="295" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="10" letter-spacing="1" fill="#E2E8F0">${palette.sub}</text>

  <rect width="240" height="340" rx="14" fill="url(#hsrSheen)"/>
</svg>
`);
}

export const HONKAI_PACK_ART = {
  normal: buildHonkaiPackImageUrl('normal'),
  jumbo: buildHonkaiPackImageUrl('jumbo'),
  mega: buildHonkaiPackImageUrl('mega'),
} as const;
