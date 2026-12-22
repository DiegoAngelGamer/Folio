import type { ReactNode } from 'react';

interface ProfileThemeBackdropProps {
  themeId: string;
  accentHex?: string;
  isDarkTone?: boolean;
  density?: 'full' | 'preview' | 'compact';
  className?: string;
}

interface FloatSlot {
  left: string;
  top: string;
  size: number;
  rotate: number;
  duration: number;
  delay: number;
  variant: 'a' | 'b' | 'c';
  opacityScale: number;
}

const FULL_SLOTS: FloatSlot[] = [
  { left: '4%', top: '12%', size: 42, rotate: -14, duration: 9.5, delay: 0, variant: 'a', opacityScale: 1 },
  { left: '16%', top: '34%', size: 30, rotate: 18, duration: 11.2, delay: -2.4, variant: 'b', opacityScale: 0.8 },
  { left: '7%', top: '62%', size: 48, rotate: -8, duration: 12.6, delay: -4.1, variant: 'c', opacityScale: 0.95 },
  { left: '18%', top: '84%', size: 34, rotate: 12, duration: 10.4, delay: -1.6, variant: 'a', opacityScale: 0.78 },
  { left: '31%', top: '14%', size: 28, rotate: 22, duration: 13.0, delay: -5.2, variant: 'b', opacityScale: 0.72 },
  { left: '43%', top: '76%', size: 38, rotate: -16, duration: 10.8, delay: -3.1, variant: 'c', opacityScale: 0.75 },
  { left: '54%', top: '18%', size: 32, rotate: 9, duration: 11.8, delay: -6.3, variant: 'a', opacityScale: 0.74 },
  { left: '66%', top: '52%', size: 44, rotate: -20, duration: 13.4, delay: -1.1, variant: 'b', opacityScale: 0.82 },
  { left: '76%', top: '14%', size: 40, rotate: 15, duration: 10.2, delay: -4.8, variant: 'c', opacityScale: 0.92 },
  { left: '84%', top: '38%', size: 32, rotate: -11, duration: 12.0, delay: -2.9, variant: 'a', opacityScale: 0.86 },
  { left: '91%', top: '66%', size: 46, rotate: 19, duration: 11.4, delay: -5.7, variant: 'b', opacityScale: 0.96 },
  { left: '79%', top: '85%', size: 36, rotate: -6, duration: 9.8, delay: -3.5, variant: 'c', opacityScale: 0.84 },
];

const PREVIEW_SLOTS: FloatSlot[] = [
  { left: '10%', top: '20%', size: 28, rotate: -14, duration: 8.5, delay: 0, variant: 'a', opacityScale: 1 },
  { left: '34%', top: '64%', size: 24, rotate: 16, duration: 9.6, delay: -2.1, variant: 'b', opacityScale: 0.85 },
  { left: '56%', top: '22%', size: 26, rotate: -9, duration: 10.2, delay: -3.8, variant: 'c', opacityScale: 0.9 },
  { left: '74%', top: '58%', size: 30, rotate: 14, duration: 8.9, delay: -1.4, variant: 'a', opacityScale: 0.95 },
  { left: '90%', top: '26%', size: 24, rotate: -18, duration: 10.8, delay: -4.2, variant: 'b', opacityScale: 0.88 },
];

const COMPACT_SLOTS: FloatSlot[] = [
  { left: '58%', top: '20%', size: 20, rotate: -12, duration: 8.4, delay: 0, variant: 'a', opacityScale: 0.95 },
  { left: '76%', top: '54%', size: 24, rotate: 15, duration: 9.8, delay: -2.2, variant: 'b', opacityScale: 1 },
  { left: '90%', top: '26%', size: 18, rotate: -8, duration: 10.6, delay: -4.0, variant: 'c', opacityScale: 0.85 },
  { left: '42%', top: '62%', size: 17, rotate: 18, duration: 9.2, delay: -1.5, variant: 'a', opacityScale: 0.75 },
];

function svgGlyph(body: ReactNode, viewBox = '0 0 24 24') {
  return (
    <svg
      viewBox={viewBox}
      className="w-full h-full"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {body}
    </svg>
  );
}

function textGlyph(symbol: string, italic = false) {
  return (
    <svg viewBox="0 0 28 28" className="w-full h-full" aria-hidden="true">
      <text
        x="14"
        y="20"
        textAnchor="middle"
        fill="currentColor"
        fontSize="19"
        fontWeight="700"
        fontStyle={italic ? 'italic' : 'normal'}
        fontFamily="Georgia, serif"
      >
        {symbol}
      </text>
    </svg>
  );
}

function getThemeGlyphs(themeId: string): ReactNode[] {
  switch (themeId) {
    case 'pizarra-matematica':
      return [
        textGlyph('π', true),
        textGlyph('∑'),
        textGlyph('∫', true),
        textGlyph('∞'),
        textGlyph('√'),
        textGlyph('Δ'),
      ];
    case 'estadio-pokemon':
      return [
        // Pokeball
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h6M15 12h6" />
            <circle cx="12" cy="12" r="2.8" />
          </>
        ),
        // Lightning bolt
        svgGlyph(<path d="M13 2 5 13h6l-1 9 8-11h-6l1-9z" fill="currentColor" fillOpacity={0.22} />),
        // Four-point spark
        svgGlyph(<path d="M12 3l2.2 6.3L20.5 12l-6.3 2.7L12 21l-2.2-6.3L3.5 12l6.3-2.7L12 3z" />),
        // Flame
        svgGlyph(<path d="M12 3c2.5 3 6 5.5 6 10a6 6 0 1 1-12 0c0-2.5 1.3-4.6 3-6-.2 2 .8 3.2 2 3.2-.5-2.6-.2-5.2 1-7.2z" />),
      ];
    case 'mesa-balatro':
      return [
        textGlyph('♠'),
        textGlyph('♥'),
        textGlyph('♦'),
        textGlyph('♣'),
        // Poker chip
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="8.5" />
            <circle cx="12" cy="12" r="4.8" strokeDasharray="3 2.5" />
          </>
        ),
        // Jester crown
        svgGlyph(<path d="M3 18l2.5-9 4.5 4 2-6 2 6 4.5-4L21 18H3z" />),
      ];
    case 'santuario-egida':
      return [
        // Aegis core crystal diamond
        svgGlyph(
          <>
            <polygon points="12,2 19,9 12,22 5,9" fill="currentColor" fillOpacity={0.22} />
            <path d="M12 2v20M5 9h14" />
          </>
        ),
        // Monado-like halo ring
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3.4" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </>
        ),
        // Sword silhouette
        svgGlyph(
          <>
            <path d="M12 2l2.2 3v10h-4.4V5L12 2z" />
            <path d="M7.5 15h9M12 15v6.5M9.5 21.5h5" />
          </>
        ),
        // Ether diamond star
        svgGlyph(<path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3z" fill="currentColor" fillOpacity={0.18} />),
      ];
    case 'expreso-astral':
      return [
        // Warp four-point star
        svgGlyph(<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" fill="currentColor" fillOpacity={0.22} />),
        // Ringed planet
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="5" />
            <ellipse cx="12" cy="12" rx="10" ry="3.2" transform="rotate(-22 12 12)" />
          </>
        ),
        // Crescent moon
        svgGlyph(<path d="M18.5 15.2A7.5 7.5 0 0 1 8.8 5.5a8 8 0 1 0 9.7 9.7z" />),
        // Astral ticket
        svgGlyph(
          <>
            <rect x="3" y="7" width="18" height="10" rx="1.5" />
            <path d="M8 7v10M12.5 12h5" />
          </>
        ),
      ];
    case 'orbital-prime':
      return [
        // Lotus crest
        svgGlyph(
          <>
            <path d="M12 4c2.8 3.5 3 8.2 0 13-3-4.8-2.8-9.5 0-13z" fill="currentColor" fillOpacity={0.18} />
            <path d="M12 17c-4.2-.8-7.5-3.6-8.5-8 3.2.8 5.8 2.6 8.5 8z" />
            <path d="M12 17c4.2-.8 7.5-3.6 8.5-8-3.2.8-5.8 2.6-8.5 8z" />
          </>
        ),
        // Orokin halo ring
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4l4 8-4 8-4-8 4-8z" />
          </>
        ),
        // Glaive star
        svgGlyph(<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" />),
      ];
    case 'forja-infinita':
      return [
        // Vertical blade silhouette
        svgGlyph(
          <>
            <path d="M12 2l1.6 3.5V15h-3.2V5.5L12 2z" fill="currentColor" fillOpacity={0.2} />
            <path d="M7.5 15h9M12 15v6.5" />
          </>
        ),
        // Forged gear wheel
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
          </>
        ),
        // Crossed twin swords
        svgGlyph(
          <>
            <path d="M5 19L19 5M15 5h4v4M19 19L5 5M5 9V5h4" />
          </>
        ),
        // Ember diamond spark
        svgGlyph(<path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3z" fill="currentColor" fillOpacity={0.18} />),
      ];
    case 'concierto-ado':
      return [
        // Blue rose silhouette
        svgGlyph(
          <>
            <path d="M12 5c2.2 0 4 1.6 4 3.8 0 2.6-2 4.7-4 5.2-2-.5-4-2.6-4-5.2C8 6.6 9.8 5 12 5z" fill="currentColor" fillOpacity={0.22} />
            <path d="M12 14v7M12 17c-2.5-.2-4-1.5-4.5-3M12 18.5c2.4-.2 3.8-1.3 4.2-2.8" />
          </>
        ),
        // Musical beamed notes
        svgGlyph(
          <>
            <path d="M9 17V6l10-2v11" />
            <circle cx="6.8" cy="17.2" r="2.2" fill="currentColor" fillOpacity={0.25} />
            <circle cx="16.8" cy="15.2" r="2.2" fill="currentColor" fillOpacity={0.25} />
          </>
        ),
        // Stage mic
        svgGlyph(
          <>
            <rect x="9" y="3" width="6" height="10" rx="3" />
            <path d="M6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V21M9 21h6" />
          </>
        ),
        // Crescent
        svgGlyph(<path d="M18 14.5A6.5 6.5 0 0 1 9.5 6a7.2 7.2 0 1 0 8.5 8.5z" />),
      ];
    case 'estudio-vtuber':
      return [
        // Headphones
        svgGlyph(
          <>
            <path d="M4 13a8 8 0 0 1 16 0" />
            <rect x="3" y="13" width="4" height="6" rx="1.5" />
            <rect x="17" y="13" width="4" height="6" rx="1.5" />
          </>
        ),
        // Mic
        svgGlyph(
          <>
            <rect x="9.5" y="3.5" width="5" height="9" rx="2.5" />
            <path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5" />
          </>
        ),
        // Heart bubble
        svgGlyph(<path d="M12 19s-7-4.5-7-9.2A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 7 2.8C19 14.5 12 19 12 19z" fill="currentColor" fillOpacity={0.2} />),
        // Play spark
        svgGlyph(<polygon points="8,5 19,12 8,19" fill="currentColor" fillOpacity={0.18} />),
      ];
    case 'club-literario':
      return [
        // Cupcake
        svgGlyph(
          <>
            <path d="M6.5 13h11l-1.5 7h-8L6.5 13z" />
            <path d="M5.5 13a4 4 0 0 1 3-4.5A3.5 3.5 0 0 1 12 5a3.5 3.5 0 0 1 3.5 3.5 4 4 0 0 1 3 4.5" fill="currentColor" fillOpacity={0.2} />
          </>
        ),
        // Ribbon bow
        svgGlyph(
          <>
            <path d="M12 12c-3-3.5-8-4-8 0s5 3.5 8 0z" fill="currentColor" fillOpacity={0.2} />
            <path d="M12 12c3-3.5 8-4 8 0s-5 3.5-8 0z" fill="currentColor" fillOpacity={0.2} />
            <path d="M10.5 13.5 8 20M13.5 13.5 16 20" />
          </>
        ),
        // Fountain pen nib
        svgGlyph(
          <>
            <path d="M12 3l6 9-6 9-6-9 6-9z" />
            <path d="M12 3v9" />
            <circle cx="12" cy="13" r="1.4" />
          </>
        ),
        // Heart
        svgGlyph(<path d="M12 19s-7-4.5-7-9.2A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 7 2.8C19 14.5 12 19 12 19z" />),
      ];
    case 'sala-tribunal':
      return [
        // Scales of justice
        svgGlyph(
          <>
            <path d="M12 4v16M7 20h10M4 8h16" />
            <path d="M6 8l-2.5 5h5L6 8zM18 8l-2.5 5h5L18 8z" />
          </>
        ),
        // Attorney badge shield
        svgGlyph(
          <>
            <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" fill="currentColor" fillOpacity={0.18} />
            <path d="M12 8v5M12 16h.01" />
          </>
        ),
        // Gavel
        svgGlyph(
          <>
            <path d="M9 5l10 10M6 8l5-5M13 15l5-5M4 20h10" />
          </>
        ),
      ];
    case 'hipodromo-dorado':
      return [
        // Horseshoe
        svgGlyph(<path d="M6.5 6v7a5.5 5.5 0 0 0 11 0V6M4.8 6h3.4M15.8 6h3.4" />),
        // Trophy cup
        svgGlyph(
          <>
            <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" fillOpacity={0.18} />
            <path d="M7 6H4.5a2 2 0 0 0 2 3M17 6h2.5a2 2 0 0 1-2 3M12 14v5M8.5 19h7" />
          </>
        ),
        // Wing / speed chevron
        svgGlyph(<path d="M4 17c4-1 8-4 13-11-1 5-3 9-8 12l6-1-4 3" />),
        // Star
        svgGlyph(<path d="M12 3l2.4 5.5L20 9.3l-4.2 4 1.1 5.7L12 16.2 7.1 19l1.1-5.7-4.2-4 5.6-.8L12 3z" />),
      ];
    case 'estanteria-navidena':
      return [
        // Snowflake
        svgGlyph(
          <>
            <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
            <path d="M10 5l2 2 2-2M10 19l2-2 2 2" />
          </>
        ),
        // Pine tree
        svgGlyph(
          <>
            <path d="M12 3l5 6h-3l4 5h-3l4 5H5l4-5H6l4-5H7l5-6z" fill="currentColor" fillOpacity={0.16} />
            <path d="M12 19v3" />
          </>
        ),
        // Gift box
        svgGlyph(
          <>
            <rect x="4" y="10" width="16" height="10" rx="1" />
            <path d="M12 10v10M4 13h16M12 10c-2-4-5-4-4-1.2.4 1.2 4 1.2 4 1.2zm0 0c2-4 5-4 4-1.2-.4 1.2-4 1.2-4 1.2z" />
          </>
        ),
        // Bauble
        svgGlyph(
          <>
            <circle cx="12" cy="14" r="6" />
            <path d="M10 6h4v2h-4zM12 3v3" />
          </>
        ),
      ];
    case 'neon-cibernetico':
      return [
        // Hex chip
        svgGlyph(
          <>
            <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
            <rect x="9.5" y="9.5" width="5" height="5" />
          </>
        ),
        // Cyber lightning
        svgGlyph(<path d="M13 2 5 13h6l-1 9 8-11h-6l1-9z" />),
        // Retro sun triangle
        svgGlyph(
          <>
            <polygon points="12,4 21,19 3,19" />
            <path d="M6.5 13.5h11M8.2 10.5h7.6" />
          </>
        ),
      ];
    case 'pastel-amistad':
    case 'salon-corazones':
      return [
        svgGlyph(<path d="M12 19s-7-4.5-7-9.2A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 7 2.8C19 14.5 12 19 12 19z" fill="currentColor" fillOpacity={0.22} />),
        svgGlyph(
          <>
            <path d="M9 15s-4-2.6-4-5.4a2.3 2.3 0 0 1 4-1.6 2.3 2.3 0 0 1 4 1.6C13 12.4 9 15 9 15z" />
            <path d="M15.5 19s-3.2-2-3.2-4.2a1.8 1.8 0 0 1 3.2-1.2 1.8 1.8 0 0 1 3.2 1.2C18.7 17 15.5 19 15.5 19z" />
          </>
        ),
        svgGlyph(<path d="M12 3l2.2 6.3L20.5 12l-6.3 2.7L12 21l-2.2-6.3L3.5 12l6.3-2.7L12 3z" />),
        svgGlyph(
          <>
            <rect x="4" y="6.5" width="16" height="11" rx="1.5" />
            <path d="M4.5 7.5 12 13l7.5-5.5" />
          </>
        ),
      ];
    case 'madera-oscura':
      return [
        // Diamond inlay
        svgGlyph(<polygon points="12,3 19,12 12,21 5,12" />),
        // Quill leaf
        svgGlyph(<path d="M19 4c-6 1-11 6-12 13l-2 3 3-2c7-1 12-6 11-14zM7 17l8-8" />),
        // Frame flourish
        svgGlyph(<path d="M5 12a7 7 0 0 1 14 0 7 7 0 0 1-14 0zm4 0h6M12 9v6" />),
      ];
    case 'plano-arquitecto':
      return [
        // Set square
        svgGlyph(
          <>
            <polygon points="4,20 4,4 20,20" />
            <polygon points="7.5,16.5 7.5,11 13,16.5" />
          </>
        ),
        // Compass
        svgGlyph(
          <>
            <circle cx="12" cy="6" r="2" />
            <path d="M10.8 7.8 6 20M13.2 7.8 18 20M7.5 14.5h9" />
          </>
        ),
        // Crosshair
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="6" />
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
          </>
        ),
      ];
    case 'terciopelo-rojo':
      return [
        // Crown
        svgGlyph(<path d="M4 17l1.5-8 4.5 3.5L12 6l2 6.5L18.5 9 20 17H4z" fill="currentColor" fillOpacity={0.18} />),
        // Cut gem
        svgGlyph(
          <>
            <polygon points="6,8 18,8 21,12 12,20 3,12" />
            <path d="M3 12h18M9 8l3 12M15 8l-3 12" />
          </>
        ),
        // Star
        svgGlyph(<path d="M12 3l2.2 6.3L20.5 12l-6.3 2.7L12 21l-2.2-6.3L3.5 12l6.3-2.7L12 3z" />),
      ];
    case 'marmol-museo':
      return [
        // Classical pillar
        svgGlyph(
          <>
            <path d="M5 5h14M6.5 8h11M8 8v10M12 8v10M16 8v10M5 18h14M4 20.5h16" />
          </>
        ),
        // Laurel diamond
        svgGlyph(<polygon points="12,3 18,12 12,21 6,12" />),
        // Star emblem
        svgGlyph(<path d="M12 3l2.4 5.5L20 9.3l-4.2 4 1.1 5.7L12 16.2 7.1 19l1.1-5.7-4.2-4 5.6-.8L12 3z" />),
      ];
    case 'boveda-obsidiana':
      return [
        // Armored shield
        svgGlyph(<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />),
        // Prism hex
        svgGlyph(
          <>
            <polygon points="12,3 20,8 20,16 12,21 4,16 4,8" />
            <path d="M12 3v18M4 8l16 8M20 8L4 16" />
          </>
        ),
        // Shard
        svgGlyph(<polygon points="12,2 17,12 12,22 7,12" fill="currentColor" fillOpacity={0.14} />),
      ];
    case 'folio-tactical':
    default:
      return [
        // Crosshair
        svgGlyph(
          <>
            <circle cx="12" cy="12" r="5" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
          </>
        ),
        // Hex
        svgGlyph(<polygon points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8" />),
        // Chevron
        svgGlyph(<path d="M6 9l6 6 6-6M6 14l6 6 6-6" />),
      ];
  }
}

export function ProfileThemeBackdrop({
  themeId,
  accentHex = '#FFE600',
  isDarkTone = true,
  density = 'full',
  className = '',
}: ProfileThemeBackdropProps) {
  const glyphs = getThemeGlyphs(themeId);
  const slots =
    density === 'compact'
      ? COMPACT_SLOTS
      : density === 'preview'
      ? PREVIEW_SLOTS
      : FULL_SLOTS;

  const baseOpacity =
    density === 'compact'
      ? isDarkTone ? 0.28 : 0.22
      : density === 'preview'
      ? isDarkTone ? 0.24 : 0.2
      : isDarkTone ? 0.19 : 0.15;

  const animClassByVariant = {
    a: 'theme-icon-float-a',
    b: 'theme-icon-float-b',
    c: 'theme-icon-float-c',
  } as const;

  return (
    <div
      aria-hidden="true"
      data-testid={`profile-theme-backdrop-${themeId}`}
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden ${className}`}
    >
      {slots.map((slot, idx) => {
        const glyph = glyphs[idx % glyphs.length];
        return (
          <div
            key={`${themeId}-${idx}`}
            className={`absolute ${animClassByVariant[slot.variant]}`}
            style={{
              left: slot.left,
              top: slot.top,
              width: slot.size,
              height: slot.size,
              color: isDarkTone ? accentHex : '#1E293B',
              opacity: Math.round(baseOpacity * slot.opacityScale * 100) / 100,
              ['--icon-rot' as string]: `${slot.rotate}deg`,
              animationDuration: `${slot.duration}s`,
              animationDelay: `${slot.delay}s`,
              filter: isDarkTone ? `drop-shadow(0 0 8px ${accentHex}44)` : undefined,
            }}
          >
            {glyph}
          </div>
        );
      })}
    </div>
  );
}
