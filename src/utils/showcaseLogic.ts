import type {
  CollectorState,
  ShowcaseBoardConfig,
  ShowcaseCardItem,
  ShowcaseCaseStyle,
  ShowcaseCaseType,
  ShowcaseFastenerStyle,
  ShowcaseLightColorId,
  ShowcaseMode,
  ShowcaseNoteColorId,
  ShowcasePedestalStyle,
  ShowcaseStickerItem,
  ShowcaseThemeId,
} from '../types/cards';

export const MAX_SHOWCASE_CARDS = 8;
export const MAX_SHOWCASE_STICKERS = 20;

export const DEFAULT_PLAQUE_TITLE = 'Mi Vitrina de Colección';

export interface ShowcaseThemeSpec {
  id: ShowcaseThemeId;
  name: string;
  subtitle: string;
  swatch: string;
  isDark: boolean;
  surfaceBg: string;
  surfaceTexture: string;
  surfaceSize?: string;
  frameClass: string;
  plaqueBg: string;
  plaqueText: string;
  plaqueBorder: string;
  accentHex: string;
}

export const SHOWCASE_THEMES: ShowcaseThemeSpec[] = [
  {
    id: 'obsidian-vault',
    name: 'Bóveda Obsidiana',
    subtitle: 'Galería oscura minimalista',
    swatch: 'linear-gradient(135deg, #1E232B, #0B0E12)',
    isDark: true,
    surfaceBg: '#12161D',
    surfaceTexture:
      'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.03) 0, rgba(255,255,255,0.03) 1px, transparent 1px)',
    surfaceSize: '26px 26px',
    frameClass: 'border-[#333C4A] shadow-[inset_0_2px_20px_rgba(0,0,0,0.75)]',
    plaqueBg: 'bg-[#0D1016]/90',
    plaqueText: 'text-[#F8FAFC]',
    plaqueBorder: 'border-[#FFE600]/40',
    accentHex: '#FFE600',
  },
  {
    id: 'cork-oak',
    name: 'Corcho Natural',
    subtitle: 'Tablón artesanal con roble',
    swatch: 'linear-gradient(135deg, #C79A66, #96683C)',
    isDark: false,
    surfaceBg: '#BA8B57',
    surfaceTexture:
      'radial-gradient(rgba(92,55,24,0.28) 1.1px, transparent 1.1px), radial-gradient(rgba(255,228,185,0.22) 1px, transparent 1px), radial-gradient(rgba(68,39,14,0.18) 1.5px, transparent 1.5px)',
    surfaceSize: '18px 18px, 13px 13px, 27px 27px',
    frameClass:
      'border-[8px] border-[#6D4625] shadow-[inset_0_4px_18px_rgba(45,25,8,0.45),0_12px_28px_rgba(0,0,0,0.28)]',
    plaqueBg: 'bg-[#FFF8EB]/95',
    plaqueText: 'text-[#3F2612]',
    plaqueBorder: 'border-[#8D5B32]/45',
    accentHex: '#B45309',
  },
  {
    id: 'linen-cream',
    name: 'Lino de Estudio',
    subtitle: 'Tejido cálido y luminoso',
    swatch: 'linear-gradient(135deg, #F3EDE2, #DFD4C0)',
    isDark: false,
    surfaceBg: '#EFE8DA',
    surfaceTexture:
      'repeating-linear-gradient(0deg, rgba(145,127,98,0.08) 0, rgba(145,127,98,0.08) 1px, transparent 1px, transparent 5px), repeating-linear-gradient(90deg, rgba(145,127,98,0.08) 0, rgba(145,127,98,0.08) 1px, transparent 1px, transparent 5px)',
    surfaceSize: '10px 10px',
    frameClass:
      'border-[7px] border-[#C9B79C] shadow-[inset_0_3px_14px_rgba(92,74,47,0.16)]',
    plaqueBg: 'bg-white/90',
    plaqueText: 'text-[#2C241B]',
    plaqueBorder: 'border-[#B8A284]',
    accentHex: '#8C6239',
  },
  {
    id: 'endfield-slate',
    name: 'Pizarra Endfield',
    subtitle: 'Industrial táctico amarillo',
    swatch: 'linear-gradient(135deg, #1E2530, #0F141B 70%, #FFE600 100%)',
    isDark: true,
    surfaceBg: '#161C25',
    surfaceTexture:
      'linear-gradient(rgba(255,230,0,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,230,0,0.05) 1px, transparent 1px)',
    surfaceSize: '36px 36px',
    frameClass:
      'border-2 border-[#FFE600]/60 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)]',
    plaqueBg: 'bg-[#11151D]/95',
    plaqueText: 'text-[#FFE600]',
    plaqueBorder: 'border-[#FFE600]/75',
    accentHex: '#FFE600',
  },
  {
    id: 'velvet-museum',
    name: 'Terciopelo Museo',
    subtitle: 'Burdeos clásico y latón',
    swatch: 'linear-gradient(135deg, #5C1A2B, #2E0C15)',
    isDark: true,
    surfaceBg: '#411320',
    surfaceTexture:
      'radial-gradient(circle at 50% 35%, rgba(217,119,6,0.16) 0%, transparent 62%), repeating-linear-gradient(45deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 10px)',
    surfaceSize: '100% 100%, 20px 20px',
    frameClass:
      'border-[6px] border-[#B48A3B] shadow-[inset_0_4px_24px_rgba(0,0,0,0.58)]',
    plaqueBg: 'bg-[#2A0B14]/95',
    plaqueText: 'text-[#FDE68A]',
    plaqueBorder: 'border-[#D4A94E]/75',
    accentHex: '#F5C451',
  },
  {
    id: 'blueprint-draft',
    name: 'Plano Técnico',
    subtitle: 'Cuadrícula azul de estudio',
    swatch: 'linear-gradient(135deg, #1E4E8C, #0F2C52)',
    isDark: true,
    surfaceBg: '#163E70',
    surfaceTexture:
      'linear-gradient(rgba(186,230,253,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(186,230,253,0.16) 1px, transparent 1px), linear-gradient(rgba(186,230,253,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(186,230,253,0.07) 1px, transparent 1px)',
    surfaceSize: '60px 60px, 60px 60px, 12px 12px, 12px 12px',
    frameClass:
      'border-2 border-[#7DD3FC]/55 shadow-[inset_0_2px_20px_rgba(6,20,40,0.55)]',
    plaqueBg: 'bg-[#0C2545]/92',
    plaqueText: 'text-[#E0F2FE]',
    plaqueBorder: 'border-[#7DD3FC]/60',
    accentHex: '#38BDF8',
  },
];

export const SHOWCASE_THEME_MAP: Record<ShowcaseThemeId, ShowcaseThemeSpec> = Object.fromEntries(
  SHOWCASE_THEMES.map((t) => [t.id, t])
) as Record<ShowcaseThemeId, ShowcaseThemeSpec>;

export interface ShowcaseLightColorSpec {
  id: ShowcaseLightColorId;
  name: string;
  swatch: string;
  rgba: string;
}

export const SHOWCASE_LIGHT_COLORS: ShowcaseLightColorSpec[] = [
  { id: 'neutral', name: 'Neutra', swatch: '#FFFFFF', rgba: '255,255,255' },
  { id: 'warm', name: 'Cálida', swatch: '#FFE4B5', rgba: '255,220,165' },
  { id: 'gold', name: 'Oro', swatch: '#FCD34D', rgba: '252,211,77' },
  { id: 'cool', name: 'Fría', swatch: '#BAE6FD', rgba: '165,224,255' },
  { id: 'rose', name: 'Rosa', swatch: '#FBCFE8', rgba: '251,182,216' },
  { id: 'uv', name: 'UV', swatch: '#A855F7', rgba: '168,85,247' },
];

export const SHOWCASE_LIGHT_COLOR_MAP: Record<ShowcaseLightColorId, ShowcaseLightColorSpec> =
  Object.fromEntries(SHOWCASE_LIGHT_COLORS.map((c) => [c.id, c])) as Record<
    ShowcaseLightColorId,
    ShowcaseLightColorSpec
  >;

export interface ShowcasePedestalSpec {
  id: ShowcasePedestalStyle;
  name: string;
  barClass: string;
  shelfClass: string;
}

export const SHOWCASE_PEDESTALS: ShowcasePedestalSpec[] = [
  {
    id: 'endfield',
    name: 'Grafito',
    barClass: 'bg-gradient-to-b from-[#3F4652] to-[#181B21] border-white/20',
    shelfClass: 'bg-gradient-to-b from-[#2A303B] via-[#1B1F27] to-[#0E1116] border-[#FFE600]/30',
  },
  {
    id: 'brass',
    name: 'Latón',
    barClass: 'bg-gradient-to-b from-[#FDE68A] via-[#C8942E] to-[#784F0F] border-[#FEF3C7]/60',
    shelfClass: 'bg-gradient-to-b from-[#D4A442] via-[#9E701D] to-[#5B3E0B] border-[#FDE68A]/50',
  },
  {
    id: 'acrylic',
    name: 'Acrílico',
    barClass: 'bg-gradient-to-b from-white/45 to-sky-100/20 border-white/55 backdrop-blur-sm',
    shelfClass: 'bg-gradient-to-b from-white/28 via-sky-100/15 to-white/10 border-white/40 backdrop-blur-sm',
  },
  {
    id: 'walnut',
    name: 'Nogal',
    barClass: 'bg-gradient-to-b from-[#8B5E3C] to-[#4A2E1A] border-[#C69C6D]/40',
    shelfClass: 'bg-gradient-to-b from-[#74482A] via-[#51311B] to-[#321C0D] border-[#B68859]/35',
  },
  {
    id: 'marble',
    name: 'Mármol',
    barClass: 'bg-gradient-to-r from-[#E5E7EB] via-[#F9FAFB] to-[#D1D5DB] border-white/80',
    shelfClass: 'bg-gradient-to-b from-[#F3F4F6] via-[#E5E7EB] to-[#CBD5E1] border-white/90',
  },
];

export const SHOWCASE_PEDESTAL_MAP: Record<ShowcasePedestalStyle, ShowcasePedestalSpec> =
  Object.fromEntries(SHOWCASE_PEDESTALS.map((p) => [p.id, p])) as Record<
    ShowcasePedestalStyle,
    ShowcasePedestalSpec
  >;

export const SHOWCASE_CASE_STYLES: Array<{ id: ShowcaseCaseStyle; name: string }> = [
  { id: 'onetouch', name: 'One-Touch' },
  { id: 'toploader', name: 'Toploader' },
  { id: 'gold-frame', name: 'Marco Dorado' },
  { id: 'acrylic-float', name: 'Acrílico Flotante' },
  { id: 'bare', name: 'Sin funda' },
];

export const SHOWCASE_FASTENERS: Array<{
  id: ShowcaseFastenerStyle;
  name: string;
  swatch: string;
}> = [
  { id: 'pin-red', name: 'Chincheta roja', swatch: '#EF4444' },
  { id: 'pin-gold', name: 'Chincheta oro', swatch: '#EAB308' },
  { id: 'pin-yellow', name: 'Chincheta neón', swatch: '#FFE600' },
  { id: 'pin-silver', name: 'Chincheta plata', swatch: '#CBD5E1' },
  { id: 'washi-yellow', name: 'Washi amarillo', swatch: '#FDE047' },
  { id: 'washi-pink', name: 'Washi rosa', swatch: '#F9A8D4' },
  { id: 'washi-mint', name: 'Washi menta', swatch: '#6EE7B7' },
  { id: 'washi-grid', name: 'Washi cuadro', swatch: '#93C5FD' },
  { id: 'clip-brass', name: 'Clip latón', swatch: '#D97706' },
  { id: 'corners-black', name: 'Esquineras', swatch: '#1F2937' },
  { id: 'none', name: 'Sin fijación', swatch: 'transparent' },
];

export const SHOWCASE_NOTE_COLORS: Record<
  ShowcaseNoteColorId,
  { name: string; bg: string; tape: string; text: string; border: string }
> = {
  butter: {
    name: 'Mantequilla',
    bg: '#FEF08A',
    tape: 'rgba(255,255,255,0.55)',
    text: '#422006',
    border: '#EAB308',
  },
  blush: {
    name: 'Rosa pastel',
    bg: '#FBCFE8',
    tape: 'rgba(255,255,255,0.55)',
    text: '#500724',
    border: '#EC4899',
  },
  mint: {
    name: 'Menta',
    bg: '#BBF7D0',
    tape: 'rgba(255,255,255,0.55)',
    text: '#052E16',
    border: '#22C55E',
  },
  sky: {
    name: 'Cielo',
    bg: '#BAE6FD',
    tape: 'rgba(255,255,255,0.55)',
    text: '#082F49',
    border: '#0EA5E9',
  },
  lilac: {
    name: 'Lavanda',
    bg: '#DDD6FE',
    tape: 'rgba(255,255,255,0.55)',
    text: '#2E1065',
    border: '#8B5CF6',
  },
};

export interface ShowcaseStickerDef {
  id: string;
  label: string;
  category: 'destello' | 'sello' | 'cinta';
  bg: string;
  fg: string;
  border: string;
  badgeText?: string;
}

export const SHOWCASE_STICKERS: ShowcaseStickerDef[] = [
  { id: 'star', label: 'Estrella', category: 'destello', bg: '#FFE600', fg: '#111316', border: '#FFFFFF' },
  { id: 'crown', label: 'Corona', category: 'destello', bg: '#F59E0B', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'heart', label: 'Corazón', category: 'destello', bg: '#F43F5E', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'sparkle', label: 'Brillo', category: 'destello', bg: '#38BDF8', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'zap', label: 'Rayo', category: 'destello', bg: '#111316', fg: '#FFE600', border: '#FFE600' },
  { id: 'flame', label: 'Llama', category: 'destello', bg: '#EA580C', fg: '#FFF7ED', border: '#FFFFFF' },
  { id: 'gem', label: 'Gema', category: 'destello', bg: '#8B5CF6', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'trophy', label: 'Trofeo', category: 'destello', bg: '#D97706', fg: '#FEF3C7', border: '#FFFFFF' },
  { id: 'music', label: 'Música', category: 'destello', bg: '#EC4899', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'camera', label: 'Foto', category: 'destello', bg: '#0F172A', fg: '#F8FAFC', border: '#FFFFFF' },
  { id: 'flower', label: 'Flor', category: 'destello', bg: '#FB7185', fg: '#FFF1F2', border: '#FFFFFF' },
  { id: 'shield', label: 'Escudo', category: 'destello', bg: '#059669', fg: '#FFFFFF', border: '#FFFFFF' },
  { id: 'compass', label: 'Brújula', category: 'sello', bg: '#1E293B', fg: '#38BDF8', border: '#FFFFFF' },
  { id: 'award-top', label: 'Sello TOP', category: 'sello', bg: '#DC2626', fg: '#FFFFFF', border: '#FEE2E2', badgeText: 'TOP' },
  { id: 'award-vip', label: 'Etiqueta VIP', category: 'sello', bg: '#111316', fg: '#FFE600', border: '#FFE600', badgeText: 'VIP' },
  { id: 'award-foil', label: 'Sello FOIL', category: 'sello', bg: 'linear-gradient(135deg,#F472B6,#FACC15,#38BDF8)', fg: '#111316', border: '#FFFFFF', badgeText: 'FOIL' },
  { id: 'award-endfield', label: 'Marca EF', category: 'sello', bg: '#FFE600', fg: '#111316', border: '#111316', badgeText: 'EF//01' },
  { id: 'washi-strip-gold', label: 'Cinta oro', category: 'cinta', bg: 'repeating-linear-gradient(45deg,#FDE047,#FDE047 6px,#FACC15 6px,#FACC15 12px)', fg: '#422006', border: 'transparent' },
  { id: 'washi-strip-pink', label: 'Cinta rosa', category: 'cinta', bg: 'repeating-linear-gradient(-45deg,#FBCFE8,#FBCFE8 6px,#F472B6 6px,#F472B6 12px)', fg: '#500724', border: 'transparent' },
  { id: 'washi-strip-mint', label: 'Cinta menta', category: 'cinta', bg: 'repeating-linear-gradient(90deg,#A7F3D0,#A7F3D0 7px,#6EE7B7 7px,#6EE7B7 14px)', fg: '#064E3B', border: 'transparent' },
];

export const SHOWCASE_STICKER_MAP: Record<string, ShowcaseStickerDef> = Object.fromEntries(
  SHOWCASE_STICKERS.map((s) => [s.id, s])
);

const VALID_THEMES = new Set<ShowcaseThemeId>(SHOWCASE_THEMES.map((t) => t.id));
const VALID_CASES = new Set<ShowcaseCaseStyle>(SHOWCASE_CASE_STYLES.map((c) => c.id));
const VALID_FASTENERS = new Set<ShowcaseFastenerStyle>(SHOWCASE_FASTENERS.map((f) => f.id));
const VALID_PEDESTALS = new Set<ShowcasePedestalStyle>(SHOWCASE_PEDESTALS.map((p) => p.id));
const VALID_LIGHTS = new Set<ShowcaseLightColorId>(SHOWCASE_LIGHT_COLORS.map((l) => l.id));
const VALID_NOTE_COLORS = new Set<ShowcaseNoteColorId>(
  Object.keys(SHOWCASE_NOTE_COLORS) as ShowcaseNoteColorId[]
);

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function getAutoCardPosition(index: number, total: number): { x: number; y: number; rotate: number } {
  const safeTotal = Math.max(1, total);
  const presets: Array<Array<{ x: number; y: number; rotate: number }>> = [
    [],
    [{ x: 50, y: 50, rotate: -2 }],
    [
      { x: 34, y: 50, rotate: -4 },
      { x: 66, y: 50, rotate: 3.5 },
    ],
    [
      { x: 24, y: 52, rotate: -5 },
      { x: 50, y: 45, rotate: 1.5 },
      { x: 76, y: 53, rotate: 4.5 },
    ],
    [
      { x: 22, y: 36, rotate: -4 },
      { x: 50, y: 33, rotate: 2 },
      { x: 78, y: 37, rotate: 4 },
      { x: 50, y: 70, rotate: -2 },
    ],
  ];

  if (safeTotal <= 4 && presets[safeTotal]?.[index]) {
    return presets[safeTotal][index];
  }

  const cols = safeTotal <= 6 ? 3 : 4;
  const rows = Math.ceil(safeTotal / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const xStep = 64 / (cols - 1);
  const yStep = rows === 1 ? 0 : 40 / (rows - 1);
  const x = 18 + col * xStep;
  const y = rows === 1 ? 50 : 32 + row * yStep;
  const rotate = ((index % 3) - 1) * 3.5 + (row % 2 === 0 ? -1 : 1);
  return { x: Math.round(x), y: Math.round(y), rotate: Math.round(rotate * 10) / 10 };
}

export function parseLegacyShowcaseSlots(slots: string[]): Array<{ instanceId: string; caseType: ShowcaseCaseType }> {
  const seen = new Set<string>();
  const parsed: Array<{ instanceId: string; caseType: ShowcaseCaseType }> = [];
  for (const entry of slots) {
    if (typeof entry !== 'string' || !entry) continue;
    const sep = entry.lastIndexOf(':');
    const instanceId = sep > 0 ? entry.slice(0, sep) : entry;
    const rawType = sep > 0 ? entry.slice(sep + 1) : 'onetouch';
    if (!instanceId || seen.has(instanceId)) continue;
    seen.add(instanceId);
    parsed.push({
      instanceId,
      caseType: rawType === 'toploader' ? 'toploader' : 'onetouch',
    });
    if (parsed.length >= MAX_SHOWCASE_CARDS) break;
  }
  return parsed;
}

export function createDefaultShowcaseConfig(legacySlots: string[] = []): ShowcaseBoardConfig {
  const legacy = parseLegacyShowcaseSlots(legacySlots);
  const items: ShowcaseCardItem[] = legacy.map((entry, idx) => {
    const pos = getAutoCardPosition(idx, legacy.length);
    return {
      instanceId: entry.instanceId,
      caseStyle: entry.caseType,
      fastener: 'none',
      x: pos.x,
      y: pos.y,
      rotate: 0,
      scale: 1,
      tiltX: 0,
      tiltY: 0,
      zIndex: idx + 1,
      caption: '',
    };
  });

  return {
    mode: 'gallery',
    theme: 'obsidian-vault',
    pedestal: 'endfield',
    plaqueTitle: DEFAULT_PLAQUE_TITLE,
    plaqueSubtitle: '',
    showPlaque: true,
    globalTiltX: 4,
    globalTiltY: 0,
    showStrings: false,
    snapToGrid: false,
    lighting: {
      x: 50,
      y: 18,
      color: 'neutral',
      intensity: 70,
      lightsOff: false,
    },
    items,
    stickers: [],
  };
}

export function clampShowcaseCardItem(item: Partial<ShowcaseCardItem> & { instanceId: string }, fallbackIdx = 0): ShowcaseCardItem {
  return {
    instanceId: String(item.instanceId),
    caseStyle: item.caseStyle && VALID_CASES.has(item.caseStyle) ? item.caseStyle : 'onetouch',
    fastener: item.fastener && VALID_FASTENERS.has(item.fastener) ? item.fastener : 'none',
    x: clamp(typeof item.x === 'number' ? item.x : 50, 8, 92),
    y: clamp(typeof item.y === 'number' ? item.y : 50, 12, 88),
    rotate: clamp(typeof item.rotate === 'number' ? item.rotate : 0, -25, 25),
    scale: clamp(typeof item.scale === 'number' ? item.scale : 1, 0.65, 1.4),
    tiltX: clamp(typeof item.tiltX === 'number' ? item.tiltX : 0, -24, 24),
    tiltY: clamp(typeof item.tiltY === 'number' ? item.tiltY : 0, -24, 24),
    zIndex: Math.max(1, Math.min(99, Math.round(typeof item.zIndex === 'number' ? item.zIndex : fallbackIdx + 1))),
    caption: typeof item.caption === 'string' ? item.caption.slice(0, 32) : '',
  };
}

export function clampShowcaseStickerItem(
  sticker: Partial<ShowcaseStickerItem> & { id: string; stickerId: string },
  fallbackIdx = 0
): ShowcaseStickerItem {
  const safeStickerId =
    sticker.stickerId === 'note' || SHOWCASE_STICKER_MAP[sticker.stickerId]
      ? sticker.stickerId
      : 'star';
  return {
    id: String(sticker.id),
    stickerId: safeStickerId,
    x: clamp(typeof sticker.x === 'number' ? sticker.x : 50, 4, 96),
    y: clamp(typeof sticker.y === 'number' ? sticker.y : 50, 5, 95),
    rotate: clamp(typeof sticker.rotate === 'number' ? sticker.rotate : 0, -180, 180),
    scale: clamp(typeof sticker.scale === 'number' ? sticker.scale : 1, 0.4, 2.4),
    zIndex: Math.max(1, Math.min(99, Math.round(typeof sticker.zIndex === 'number' ? sticker.zIndex : 20 + fallbackIdx))),
    text: typeof sticker.text === 'string' ? sticker.text.slice(0, 48) : safeStickerId === 'note' ? 'Nota' : undefined,
    color: sticker.color && VALID_NOTE_COLORS.has(sticker.color) ? sticker.color : 'butter',
  };
}

export function normalizeShowcaseConfig(
  raw: Partial<ShowcaseBoardConfig> | undefined | null,
  legacySlots: string[] = []
): ShowcaseBoardConfig {
  if (!raw || typeof raw !== 'object') {
    return createDefaultShowcaseConfig(legacySlots);
  }

  const mode: ShowcaseMode = raw.mode === 'corkboard' ? 'corkboard' : 'gallery';
  const theme: ShowcaseThemeId =
    raw.theme && VALID_THEMES.has(raw.theme) ? raw.theme : 'obsidian-vault';
  const pedestal: ShowcasePedestalStyle =
    raw.pedestal && VALID_PEDESTALS.has(raw.pedestal) ? raw.pedestal : 'endfield';

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: ShowcaseCardItem[] = [];
  for (let i = 0; i < rawItems.length && items.length < MAX_SHOWCASE_CARDS; i++) {
    const candidate = rawItems[i];
    if (!candidate || typeof candidate.instanceId !== 'string' || !candidate.instanceId) continue;
    if (seenIds.has(candidate.instanceId)) continue;
    seenIds.add(candidate.instanceId);
    items.push(clampShowcaseCardItem(candidate, i));
  }

  const rawStickers = Array.isArray(raw.stickers) ? raw.stickers : [];
  const seenStickerIds = new Set<string>();
  const stickers: ShowcaseStickerItem[] = [];
  for (let i = 0; i < rawStickers.length && stickers.length < MAX_SHOWCASE_STICKERS; i++) {
    const candidate = rawStickers[i];
    if (!candidate || typeof candidate.id !== 'string' || !candidate.id) continue;
    if (seenStickerIds.has(candidate.id)) continue;
    seenStickerIds.add(candidate.id);
    stickers.push(clampShowcaseStickerItem(candidate, i));
  }

  const light = raw.lighting ?? ({} as Partial<ShowcaseBoardConfig['lighting']>);
  return {
    mode,
    theme,
    pedestal,
    plaqueTitle:
      typeof raw.plaqueTitle === 'string'
        ? raw.plaqueTitle.slice(0, 42)
        : DEFAULT_PLAQUE_TITLE,
    plaqueSubtitle:
      typeof raw.plaqueSubtitle === 'string' ? raw.plaqueSubtitle.slice(0, 56) : '',
    showPlaque: typeof raw.showPlaque === 'boolean' ? raw.showPlaque : true,
    globalTiltX: clamp(typeof raw.globalTiltX === 'number' ? raw.globalTiltX : 4, -22, 22),
    globalTiltY: clamp(typeof raw.globalTiltY === 'number' ? raw.globalTiltY : 0, -22, 22),
    showStrings: Boolean(raw.showStrings),
    snapToGrid: Boolean(raw.snapToGrid),
    lighting: {
      x: clamp(typeof light.x === 'number' ? light.x : 50, 0, 100),
      y: clamp(typeof light.y === 'number' ? light.y : 18, 0, 100),
      color: light.color && VALID_LIGHTS.has(light.color) ? light.color : 'neutral',
      intensity: clamp(typeof light.intensity === 'number' ? light.intensity : 70, 0, 100),
      lightsOff: Boolean(light.lightsOff),
    },
    items,
    stickers,
  };
}

export function ensureShowcaseConfig(
  state: Pick<CollectorState, 'showcaseConfig' | 'showcaseSlots' | 'cards'>
): ShowcaseBoardConfig {
  const validIds = new Set(state.cards.map((c) => c.instanceId));
  const base = state.showcaseConfig
    ? normalizeShowcaseConfig(state.showcaseConfig, state.showcaseSlots)
    : createDefaultShowcaseConfig(state.showcaseSlots);
  const filteredItems = base.items.filter((it) => validIds.has(it.instanceId));
  if (filteredItems.length === base.items.length) return base;
  return { ...base, items: filteredItems };
}

export function syncShowcaseSlotsFromConfig(config: ShowcaseBoardConfig): string[] {
  return config.items.slice(0, MAX_SHOWCASE_CARDS).map((item) => {
    const legacyCase: ShowcaseCaseType =
      item.caseStyle === 'toploader' ? 'toploader' : 'onetouch';
    return `${item.instanceId}:${legacyCase}`;
  });
}

export function autoArrangeCorkboardItems(items: ShowcaseCardItem[]): ShowcaseCardItem[] {
  return items.map((item, idx) => {
    const pos = getAutoCardPosition(idx, items.length);
    return {
      ...item,
      x: pos.x,
      y: pos.y,
      rotate: pos.rotate,
      zIndex: idx + 1,
    };
  });
}

export function createShowcaseStickerId(): string {
  return `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function snapCoord(value: number, enabled: boolean): number {
  if (!enabled) return Math.round(value * 10) / 10;
  return Math.round(value / 5) * 5;
}
