import type { CollectorState, PlayerProfileState } from '../types/cards';
import { getUnlockedAchievementCount } from './gameLogic';
import { ACHIEVEMENTS } from '../data/catalog';
import { getAchievementProgress, computeCollectionStats } from './gameLogic';

export const MAX_EQUIPPED_BADGES = 5;

export type BadgeIconKey =
  | 'code'
  | 'film'
  | 'flame'
  | 'sparkles'
  | 'gem'
  | 'zap'
  | 'crown'
  | 'flask'
  | 'star'
  | 'coins'
  | 'book'
  | 'package'
  | 'library'
  | 'compass'
  | 'award'
  | 'trophy'
  | 'layers'
  | 'globe'
  | 'landmark'
  | 'shield'
  | 'heart'
  | 'scale'
  | 'music'
  | 'anchor'
  | 'radio'
  | 'circle-dot'
  | 'spade'
  | 'mountain'
  | 'infinity'
  | 'eye'
  | 'palette'
  | 'layout-grid'
  | 'calendar'
  | 'sigma';

export type BadgeCategory =
  | 'especial'
  | 'acabados'
  | 'coleccion'
  | 'series'
  | 'modos'
  | 'perfil';

export interface ProfileBadgeDef {
  id: string;
  name: string;
  description: string;
  category: BadgeCategory;
  icon: BadgeIconKey;
  bg: string;
  fg: string;
  border: string;
  glow?: string;
  achievementId?: string;
  isDeveloperSecret?: boolean;
}

export const PROFILE_BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  especial: 'Especial',
  acabados: 'Acabados y Raras',
  coleccion: 'Colección y Álbum',
  series: 'Series Completas',
  modos: 'Arena y DAGlatro',
  perfil: 'Perfil y Vitrina',
};

export const PROFILE_BADGES: ProfileBadgeDef[] = [
  // Secret exclusive developer badge (hidden unless unlocked via secret code)
  {
    id: 'badge-developer',
    name: 'Desarrollador de Folio',
    description: 'Creador y arquitecto oficial de Folio.',
    category: 'especial',
    icon: 'code',
    bg: 'linear-gradient(135deg, #0B0E14 0%, #1E2430 60%, #3F3300 100%)',
    fg: '#FFE600',
    border: '#FFE600',
    glow: '0 0 10px rgba(255,230,0,0.65)',
    isDeveloperSecret: true,
  },

  // Acabados, Prodigiosas y Rarezas
  {
    id: 'badge-absolute-cinema',
    name: 'Absolute Cinema',
    description: 'Consigue una carta prodigiosa.',
    category: 'acabados',
    icon: 'film',
    achievementId: 'ach-absolute-cinema',
    bg: 'linear-gradient(135deg, #0EA5E9, #6366F1, #F472B6)',
    fg: '#FFFFFF',
    border: '#E0F2FE',
    glow: '0 0 8px rgba(56,189,248,0.45)',
  },
  {
    id: 'badge-crash-out',
    name: 'Fusión Prodigiosa',
    description: 'Completa el logro Generational Crash Out.',
    category: 'acabados',
    icon: 'flame',
    achievementId: 'ach-crash-out',
    bg: 'linear-gradient(135deg, #DC2626, #F59E0B)',
    fg: '#FFFBEB',
    border: '#FDE68A',
  },
  {
    id: 'badge-finishes-21',
    name: 'Espectro Completo',
    description: 'Descubre los 21 acabados principales.',
    category: 'acabados',
    icon: 'sparkles',
    achievementId: 'ach-finishes-21',
    bg: 'linear-gradient(135deg, #F472B6, #FACC15, #34D399, #38BDF8)',
    fg: '#111316',
    border: '#FFFFFF',
  },
  {
    id: 'badge-mythic-3',
    name: 'Destello Mítico',
    description: 'Consigue 3 cartas míticas.',
    category: 'acabados',
    icon: 'gem',
    achievementId: 'ach-mythic-3',
    bg: 'linear-gradient(135deg, #7C3AED, #C084FC)',
    fg: '#FFFFFF',
    border: '#F3E8FF',
  },
  {
    id: 'badge-frame-mogging',
    name: 'Frame-Mogging Mítico',
    description: 'Desbloquea el hito supremo de míticas.',
    category: 'acabados',
    icon: 'crown',
    achievementId: 'ach-frame-mogging',
    bg: 'linear-gradient(135deg, #B45309, #FDE047)',
    fg: '#111316',
    border: '#FEF9C3',
    glow: '0 0 8px rgba(250,204,21,0.5)',
  },
  {
    id: 'badge-unlimited-foil',
    name: 'Unlimited Foil Works',
    description: 'Acumula cartas de tier alto.',
    category: 'acabados',
    icon: 'zap',
    achievementId: 'ach-unlimited-foil-works',
    bg: 'linear-gradient(135deg, #111316, #B45309)',
    fg: '#FFE600',
    border: '#FFE600',
  },
  {
    id: 'badge-no-cap-21',
    name: '21/21 No Cap',
    description: 'Prueba 21 acabados en el Comodín 360°.',
    category: 'acabados',
    icon: 'flask',
    achievementId: 'ach-no-cap-21',
    bg: 'linear-gradient(135deg, #0369A1, #22D3EE)',
    fg: '#FFFFFF',
    border: '#CFFAFE',
  },
  {
    id: 'badge-el-tokeeen',
    name: 'El Token Dorado',
    description: 'Encuentra un Token de Acceso.',
    category: 'acabados',
    icon: 'coins',
    achievementId: 'ach-el-tokeeen',
    bg: 'linear-gradient(135deg, #92400E, #FBBF24)',
    fg: '#FFFBEB',
    border: '#FEF3C7',
  },
  {
    id: 'badge-triple-baka',
    name: 'Triple B-Baka!',
    description: 'Descubre el secreto oculto.',
    category: 'acabados',
    icon: 'star',
    achievementId: 'ach-triple-baka',
    bg: 'linear-gradient(135deg, #EC4899, #F43F5E)',
    fg: '#FFFFFF',
    border: '#FCE7F3',
  },

  // Colección, Sobres y Álbum
  {
    id: 'badge-cards-85',
    name: 'Gran Curador',
    description: 'Reúne 85 cartas únicas.',
    category: 'coleccion',
    icon: 'book',
    achievementId: 'ach-cards-85',
    bg: 'linear-gradient(135deg, #1D4ED8, #60A5FA)',
    fg: '#FFFFFF',
    border: '#DBEAFE',
  },
  {
    id: 'badge-tres-tristes-sobres',
    name: 'Solo Uno Más',
    description: 'Abre 100 sobres en total.',
    category: 'coleccion',
    icon: 'package',
    achievementId: 'ach-tres-tristes-sobres',
    bg: 'linear-gradient(135deg, #C2410C, #FB923C)',
    fg: '#FFFFFF',
    border: '#FFEDD5',
  },
  {
    id: 'badge-album-50',
    name: 'Libro Encuadernado',
    description: 'Coloca 50 cartas en el libro.',
    category: 'coleccion',
    icon: 'library',
    achievementId: 'ach-album-50',
    bg: 'linear-gradient(135deg, #047857, #34D399)',
    fg: '#FFFFFF',
    border: '#D1FAE5',
  },
  {
    id: 'badge-masoneria',
    name: 'Gran Logia del Álbum',
    description: 'Completa el logro secreto del álbum.',
    category: 'coleccion',
    icon: 'compass',
    achievementId: 'ach-masoneria-secret',
    bg: 'linear-gradient(135deg, #18181B, #854D0E)',
    fg: '#FDE047',
    border: '#FACC15',
  },
  {
    id: 'badge-aura-farming',
    name: 'Aura Farming',
    description: 'Consigue 5 cartas óptimas en tu álbum.',
    category: 'coleccion',
    icon: 'award',
    achievementId: 'ach-aura-farming',
    bg: 'linear-gradient(135deg, #111316, #334155)',
    fg: '#FFE600',
    border: '#FFE600',
  },
  {
    id: 'badge-antes-gta6',
    name: 'Antes que GTA VI',
    description: 'Completa una categoría óptima entera.',
    category: 'coleccion',
    icon: 'trophy',
    achievementId: 'ach-antes-gta6',
    bg: 'linear-gradient(135deg, #15803D, #FACC15)',
    fg: '#FFFFFF',
    border: '#FEF08A',
  },
  {
    id: 'badge-diogenes',
    name: 'Diógenes Digital',
    description: 'Acumula 250 cartas en tu archivo.',
    category: 'coleccion',
    icon: 'layers',
    achievementId: 'ach-coleccionista-diogenes',
    bg: 'linear-gradient(135deg, #334155, #64748B)',
    fg: '#FDE68A',
    border: '#CBD5E1',
  },
  {
    id: 'badge-hepta-crossover',
    name: 'Siete Mundos',
    description: 'Reúne cartas de 7 franquicias distintas.',
    category: 'coleccion',
    icon: 'globe',
    achievementId: 'ach-hepta-crossover',
    bg: 'linear-gradient(135deg, #0E7490, #6366F1)',
    fg: '#FFFFFF',
    border: '#E0E7FF',
  },
  {
    id: 'badge-expedition-33',
    name: 'Expedition 33',
    description: 'Completa 3 expediciones.',
    category: 'coleccion',
    icon: 'compass',
    achievementId: 'ach-expedition-33',
    bg: 'linear-gradient(135deg, #78350F, #0284C7)',
    fg: '#FEF3C7',
    border: '#BAE6FD',
  },
  {
    id: 'badge-hacienda',
    name: 'Hacienda Somos Todos',
    description: 'Alcanza un valor de archivo enorme.',
    category: 'coleccion',
    icon: 'landmark',
    achievementId: 'ach-impuestos-hacienda',
    bg: 'linear-gradient(135deg, #065F46, #10B981)',
    fg: '#ECFDF5',
    border: '#A7F3D0',
  },

  // Series Completas
  {
    id: 'badge-xenoblade-all',
    name: 'Compendio Xenoblade',
    description: 'Completa toda la serie Xenoblade.',
    category: 'series',
    icon: 'shield',
    achievementId: 'ach-xenoblade-all',
    bg: 'linear-gradient(135deg, #991B1B, #EF4444)',
    fg: '#FEF2F2',
    border: '#FECACA',
  },
  {
    id: 'badge-ddlc-all',
    name: 'Todo el Club',
    description: 'Completa toda la serie DDLC.',
    category: 'series',
    icon: 'heart',
    achievementId: 'ach-ddlc-all',
    bg: 'linear-gradient(135deg, #BE185D, #F472B6)',
    fg: '#FFFFFF',
    border: '#FCE7F3',
  },
  {
    id: 'badge-aa-all',
    name: 'Gran Tribunal',
    description: 'Completa toda la serie Ace Attorney.',
    category: 'series',
    icon: 'scale',
    achievementId: 'ach-aa-all',
    bg: 'linear-gradient(135deg, #1E3A8A, #3B82F6)',
    fg: '#FFFFFF',
    border: '#BFDBFE',
  },
  {
    id: 'badge-hsr-all',
    name: 'Expreso Astral',
    description: 'Completa toda la serie Honkai: Star Rail.',
    category: 'series',
    icon: 'sparkles',
    achievementId: 'ach-hsr-all',
    bg: 'linear-gradient(135deg, #312E81, #818CF8)',
    fg: '#FEF3C7',
    border: '#C7D2FE',
  },
  {
    id: 'badge-ado-all',
    name: 'Rosa Azul Ado',
    description: 'Completa toda la serie Ado.',
    category: 'series',
    icon: 'music',
    achievementId: 'ach-ado-all',
    bg: 'linear-gradient(135deg, #1E40AF, #06B6D4)',
    fg: '#FFFFFF',
    border: '#BAE6FD',
  },
  {
    id: 'badge-uma-all',
    name: 'Triple Corona Tracen',
    description: 'Completa toda la serie Umamusume.',
    category: 'series',
    icon: 'trophy',
    achievementId: 'ach-uma-all',
    bg: 'linear-gradient(135deg, #15803D, #4ADE80)',
    fg: '#FFFFFF',
    border: '#DCFCE7',
  },
  {
    id: 'badge-bioshock-all',
    name: 'Arquitecto de Rapture',
    description: 'Completa toda la serie BioShock.',
    category: 'series',
    icon: 'anchor',
    achievementId: 'ach-bioshock-all',
    bg: 'linear-gradient(135deg, #115E59, #D97706)',
    fg: '#FEF3C7',
    border: '#99F6E4',
  },
  {
    id: 'badge-wf-all',
    name: 'Arsenal Orokin',
    description: 'Completa toda la serie Warframe.',
    category: 'series',
    icon: 'shield',
    achievementId: 'ach-wf-all',
    bg: 'linear-gradient(135deg, #F1F5F9, #B45309)',
    fg: '#111316',
    border: '#FDE68A',
  },
  {
    id: 'badge-math-all',
    name: 'Medalla Fields',
    description: 'Completa toda la serie Matemáticas.',
    category: 'series',
    icon: 'sigma',
    achievementId: 'ach-math-all',
    bg: 'linear-gradient(135deg, #0F172A, #D97706)',
    fg: '#FDE68A',
    border: '#FCD34D',
  },
  {
    id: 'badge-vtubers-all',
    name: 'Archivo Oshi Completo',
    description: 'Completa las 22 cartas de VTubers.',
    category: 'series',
    icon: 'radio',
    achievementId: 'ach-vtubers-all',
    bg: 'linear-gradient(135deg, #C026D3, #06B6D4)',
    fg: '#FFFFFF',
    border: '#F5D0FE',
  },
  {
    id: 'badge-ubw-all',
    name: 'Forja Infinita',
    description: 'Completa las 18 cartas de Fate: Unlimited Blade Works.',
    category: 'series',
    icon: 'flame',
    achievementId: 'ach-ubw-all',
    bg: 'linear-gradient(135deg, #7F1D1D, #D97706)',
    fg: '#FEF3C7',
    border: '#FBBF24',
  },
  {
    id: 'badge-jigokuraku-all',
    name: 'Elixir de Shinsenkyo',
    description: "Completa las 21 cartas de Hell's Paradise (Jigokuraku).",
    category: 'series',
    icon: 'flame',
    achievementId: 'ach-jigo-all',
    bg: 'linear-gradient(135deg, #064E3B, #C2410C)',
    fg: '#FEF3C7',
    border: '#FB923C',
  },
  {
    id: 'badge-pokemon-20',
    name: 'Pokédex de Archivo',
    description: 'Reúne 20 cartas Pokémon.',
    category: 'series',
    icon: 'circle-dot',
    achievementId: 'ach-pokemon-20',
    bg: 'linear-gradient(135deg, #DC2626 0%, #DC2626 50%, #F8FAFC 50%, #F8FAFC 100%)',
    fg: '#111316',
    border: '#111316',
  },
  {
    id: 'badge-balatro-150',
    name: 'Balatro C++',
    description: 'Reúne los 150 Jokers de Balatro.',
    category: 'series',
    icon: 'spade',
    achievementId: 'ach-balatro-150',
    bg: 'linear-gradient(135deg, #09090B, #4338CA)',
    fg: '#FDE047',
    border: '#FACC15',
  },

  // Modos: Arena PKM y DAGlatro
  {
    id: 'badge-arena-cups',
    name: 'Campeón de Copas',
    description: 'Gana 3 copas en la Arena Pokémon.',
    category: 'modos',
    icon: 'trophy',
    achievementId: 'ach-arena-cups-3',
    bg: 'linear-gradient(135deg, #B45309, #F59E0B)',
    fg: '#FFFFFF',
    border: '#FEF3C7',
  },
  {
    id: 'badge-arena-tower',
    name: 'Escalador de la Torre',
    description: 'Alcanza el piso 5 en la Torre Arena.',
    category: 'modos',
    icon: 'mountain',
    achievementId: 'ach-arena-tower-5',
    bg: 'linear-gradient(135deg, #7F1D1D, #F97316)',
    fg: '#FFFFFF',
    border: '#FED7AA',
  },
  {
    id: 'badge-daglatro-win',
    name: 'Corona de Ante 8',
    description: 'Gana tu primera partida en DAGlatro.',
    category: 'modos',
    icon: 'crown',
    achievementId: 'ach-daglatro-first-win',
    bg: 'linear-gradient(135deg, #581C87, #A855F7)',
    fg: '#FFFFFF',
    border: '#E9D5FF',
  },
  {
    id: 'badge-daglatro-sovereign',
    name: 'Soberano del Tapete',
    description: 'Consigue 3 victorias en DAGlatro.',
    category: 'modos',
    icon: 'gem',
    achievementId: 'ach-daglatro-three-wins',
    bg: 'linear-gradient(135deg, #3B0764, #D97706)',
    fg: '#FDE68A',
    border: '#FCD34D',
  },
  {
    id: 'badge-daglatro-endless',
    name: 'Horizonte Infinito',
    description: 'Alcanza Ante 10 en DAGlatro.',
    category: 'modos',
    icon: 'infinity',
    achievementId: 'ach-daglatro-endless-10',
    bg: 'linear-gradient(135deg, #1E1B4B, #38BDF8)',
    fg: '#FFFFFF',
    border: '#BAE6FD',
  },
  {
    id: 'badge-daglatro-all-secret',
    name: 'Cartógrafo del Vacío',
    description: 'Juega todas las manos secretas en DAGlatro.',
    category: 'modos',
    icon: 'eye',
    achievementId: 'ach-daglatro-all-secret-hands',
    bg: 'linear-gradient(135deg, #09090B, #7E22CE)',
    fg: '#E9D5FF',
    border: '#C084FC',
  },
  {
    id: 'badge-daglatro-100k',
    name: 'Arquitecto de Cien Mil',
    description: 'Supera 100.000 puntos en una mano de DAGlatro.',
    category: 'modos',
    icon: 'flame',
    achievementId: 'ach-daglatro-score-100k',
    bg: 'linear-gradient(135deg, #9A3412, #FACC15)',
    fg: '#FFFFFF',
    border: '#FEF08A',
  },

  // Perfil y Vitrina
  {
    id: 'badge-showcase-master',
    name: 'Museo Personal',
    description: 'Personaliza tu vitrina con 4+ cartas y adornos.',
    category: 'perfil',
    icon: 'palette',
    achievementId: 'ach-showcase-master',
    bg: 'linear-gradient(135deg, #6D4625, #D4A442)',
    fg: '#FFFBEB',
    border: '#FDE68A',
  },
  {
    id: 'badge-showcase-stickers',
    name: 'Álbum de Pegatinas',
    description: 'Coloca 3+ pegatinas o notas en tu vitrina.',
    category: 'perfil',
    icon: 'sparkles',
    achievementId: 'ach-showcase-stickers',
    bg: 'linear-gradient(135deg, #E11D48, #FACC15)',
    fg: '#FFFFFF',
    border: '#FEF08A',
  },
  {
    id: 'badge-showcase-full',
    name: 'Vitrina Completa',
    description: 'Llena tu vitrina 3D de exposición.',
    category: 'perfil',
    icon: 'layout-grid',
    achievementId: 'ach-showcase-full',
    bg: 'linear-gradient(135deg, #1E293B, #475569)',
    fg: '#FFE600',
    border: '#FFE600',
  },
  {
    id: 'badge-streak-7',
    name: 'Semana Perfecta',
    description: 'Mantén una racha diaria de 7 días.',
    category: 'perfil',
    icon: 'calendar',
    achievementId: 'ach-streak-7',
    bg: 'linear-gradient(135deg, #059669, #34D399)',
    fg: '#FFFFFF',
    border: '#A7F3D0',
  },
];

export const PROFILE_BADGE_MAP: Record<string, ProfileBadgeDef> = Object.fromEntries(
  PROFILE_BADGES.map((b) => [b.id, b])
);

export function isSecretDevBadgeCode(raw: string): boolean {
  return raw.trim().toLowerCase() === 'dagdev-folio';
}

export function getUnlockedBadgeIds(
  collector: CollectorState,
  profile?: PlayerProfileState | null
): Set<string> {
  const unlocked = new Set<string>();
  const unlockedAchSet = new Set(collector.unlockedAchievements);
  const stats = computeCollectionStats(collector.cards);
  const ctx = { stats };

  // Also ensure accurate count call is referenced cleanly if needed
  void getUnlockedAchievementCount;

  if (profile?.developerBadgeUnlocked || collector.profile?.developerBadgeUnlocked) {
    unlocked.add('badge-developer');
  }

  for (const badge of PROFILE_BADGES) {
    if (badge.isDeveloperSecret || !badge.achievementId) continue;
    if (unlockedAchSet.has(badge.achievementId)) {
      unlocked.add(badge.id);
      continue;
    }
    const def = ACHIEVEMENTS.find((a) => a.id === badge.achievementId);
    if (def && getAchievementProgress(collector, def.metric, ctx) >= def.target) {
      unlocked.add(badge.id);
    }
  }

  return unlocked;
}

export function getEquippedBadges(
  profile: PlayerProfileState,
  unlockedBadgeIds: Set<string>
): ProfileBadgeDef[] {
  const ids = Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [];
  const result: ProfileBadgeDef[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id) || !unlockedBadgeIds.has(id)) continue;
    const def = PROFILE_BADGE_MAP[id];
    if (!def) continue;
    seen.add(id);
    result.push(def);
    if (result.length >= MAX_EQUIPPED_BADGES) break;
  }
  return result;
}
