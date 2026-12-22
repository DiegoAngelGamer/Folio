function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export type FolioPackTier = 'normal' | 'jumbo' | 'mega';

function buildFolioPackImageUrl(tier: FolioPackTier): string {
  const palette =
    tier === 'mega'
      ? {
          bg1: '#0A0D16',
          bg2: '#1C1429',
          bg3: '#261C07',
          accent: '#FFE600',
          trim: '#38BDF8',
          alt: '#C084FC',
          title: 'MEGA FOLIO',
          sub: 'ELIGE 2 DE 4 COMODINES',
          tierLabel: 'ARCHIVO COMBINADO · MEGA',
          sigil: 'UMA · WF · HSR · UBW',
        }
      : tier === 'jumbo'
      ? {
          bg1: '#0C121D',
          bg2: '#132431',
          bg3: '#1D182F',
          accent: '#38BDF8',
          trim: '#FFE600',
          alt: '#34D399',
          title: 'JUMBO FOLIO',
          sub: 'ELIGE 1 DE 4 COMODINES',
          tierLabel: 'ARCHIVO COMBINADO · JUMBO',
          sigil: 'UMA · WF · HSR · UBW',
        }
      : {
          bg1: '#101319',
          bg2: '#161D29',
          bg3: '#221E12',
          accent: '#FFE600',
          trim: '#10B981',
          alt: '#A855F7',
          title: 'FOLIO PACK',
          sub: 'ELIGE 1 DE 2 COMODINES',
          tierLabel: 'MODO FOLIO · COLECCIÓN',
          sigil: 'UMA · WF · HSR · UBW',
        };

  return svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" width="240" height="340">
  <defs>
    <linearGradient id="folioBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bg1}"/>
      <stop offset="52%" stop-color="${palette.bg2}"/>
      <stop offset="100%" stop-color="${palette.bg3}"/>
    </linearGradient>
    <linearGradient id="folioTrim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.trim}"/>
      <stop offset="50%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="${palette.alt}"/>
    </linearGradient>
    <linearGradient id="folioSheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.22)"/>
      <stop offset="32%" stop-color="rgba(255,255,255,0.03)"/>
      <stop offset="62%" stop-color="rgba(255,230,0,0.08)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.14)"/>
    </linearGradient>
    <pattern id="folioGrid" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M16 0L0 0 0 16" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
    </pattern>
  </defs>

  <rect width="240" height="340" rx="14" fill="url(#folioBg)"/>
  <rect width="240" height="340" rx="14" fill="url(#folioGrid)"/>

  <!-- Top & bottom crimp seals -->
  <rect x="0" y="0" width="240" height="24" rx="4" fill="#0B0D12" opacity="0.92"/>
  <rect x="0" y="316" width="240" height="24" rx="4" fill="#0B0D12" opacity="0.92"/>
  <g stroke="rgba(255,230,0,0.28)" stroke-width="2">
    <line x1="14" y1="0" x2="14" y2="24"/><line x1="34" y1="0" x2="34" y2="24"/>
    <line x1="54" y1="0" x2="54" y2="24"/><line x1="74" y1="0" x2="74" y2="24"/>
    <line x1="94" y1="0" x2="94" y2="24"/><line x1="114" y1="0" x2="114" y2="24"/>
    <line x1="134" y1="0" x2="134" y2="24"/><line x1="154" y1="0" x2="154" y2="24"/>
    <line x1="174" y1="0" x2="174" y2="24"/><line x1="194" y1="0" x2="194" y2="24"/>
    <line x1="214" y1="0" x2="214" y2="24"/>
    <line x1="14" y1="316" x2="14" y2="340"/><line x1="34" y1="316" x2="34" y2="340"/>
    <line x1="54" y1="316" x2="54" y2="340"/><line x1="74" y1="316" x2="74" y2="340"/>
    <line x1="94" y1="316" x2="94" y2="340"/><line x1="114" y1="316" x2="114" y2="340"/>
    <line x1="134" y1="316" x2="134" y2="340"/><line x1="154" y1="316" x2="154" y2="340"/>
    <line x1="174" y1="316" x2="174" y2="340"/><line x1="194" y1="316" x2="194" y2="340"/>
    <line x1="214" y1="316" x2="214" y2="340"/>
  </g>

  <rect x="12" y="30" width="216" height="280" rx="10" fill="none" stroke="url(#folioTrim)" stroke-width="3"/>
  <rect x="20" y="38" width="200" height="264" rx="7" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>

  <rect x="26" y="48" width="188" height="24" rx="4" fill="rgba(10,12,18,0.9)" stroke="url(#folioTrim)" stroke-width="1.5"/>
  <text x="120" y="64" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="10" letter-spacing="1.4" fill="${palette.accent}">${palette.tierLabel}</text>

  <!-- Tri-faction geometric binder prism emblem -->
  <circle cx="120" cy="144" r="56" fill="rgba(8,10,16,0.78)" stroke="url(#folioTrim)" stroke-width="2.6"/>
  <polygon points="120,94 166,144 120,194 74,144" fill="none" stroke="${palette.accent}" stroke-width="2" opacity="0.9"/>
  <circle cx="102" cy="134" r="10" fill="${palette.trim}" opacity="0.92"/>
  <circle cx="138" cy="134" r="10" fill="${palette.accent}" opacity="0.92"/>
  <circle cx="120" cy="160" r="10" fill="${palette.alt}" opacity="0.92"/>
  <polygon points="120,122 136,144 120,166 104,144" fill="#0D111A" stroke="#FFFFFF" stroke-width="1.8"/>
  <text x="120" y="150" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="16" fill="${palette.accent}">F</text>

  <rect x="22" y="216" width="196" height="44" rx="6" fill="rgba(8,10,18,0.94)" stroke="url(#folioTrim)" stroke-width="2"/>
  <text x="120" y="238" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="19" letter-spacing="2" fill="#FFFFFF">${palette.title}</text>
  <text x="120" y="254" text-anchor="middle" font-family="monospace" font-weight="800" font-size="9.5" letter-spacing="1.2" fill="${palette.accent}">TODOS LOS COMODINES FOLIO</text>

  <text x="120" y="278" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" letter-spacing="1.2" fill="#FFFFFF">${palette.sigil}</text>
  <text x="120" y="295" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="9.6" letter-spacing="0.9" fill="#E2E8F0">${palette.sub}</text>

  <rect width="240" height="340" rx="14" fill="url(#folioSheen)"/>
</svg>
`);
}

export const FOLIO_PACK_ART = {
  normal: buildFolioPackImageUrl('normal'),
  jumbo: buildFolioPackImageUrl('jumbo'),
  mega: buildFolioPackImageUrl('mega'),
} as const;
