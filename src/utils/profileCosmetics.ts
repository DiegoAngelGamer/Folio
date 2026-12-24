import type { CSSProperties } from 'react';
import type {
  CollectorState,
  PlayerProfileState,
  ProfileLightingColorId,
  ProfileLightingConfig,
} from '../types/cards';
import { computeCollectionStats } from './gameLogic';
import type { DaglatroProfileState } from './daglatroEngine';

export type TitleRarity =
  | 'comun'
  | 'raro'
  | 'epico'
  | 'legendario'
  | 'mitico'
  | 'especial';

export interface ProfileTitleDef {
  id: string;
  label: string;
  description: string;
  rarity: TitleRarity;
  textColor: string;
  gradient?: string;
  bg: string;
  border: string;
  glow?: string;
  requirementHint: string;
}

export const TITLE_RARITY_LABELS: Record<TitleRarity, string> = {
  comun: 'Común',
  raro: 'Raro',
  epico: 'Épico',
  legendario: 'Legendario',
  mitico: 'Mítico',
  especial: 'Especial',
};

export const PROFILE_TITLES: ProfileTitleDef[] = [
  {
    id: 'title-pionero',
    label: 'Pionero',
    description: 'Uno de los primeros coleccionistas en abrir su expediente en Folio.',
    rarity: 'comun',
    textColor: '#E2E8F0',
    bg: 'rgba(51, 65, 85, 0.72)',
    border: 'rgba(148, 163, 184, 0.55)',
    requirementHint: 'Disponible desde el inicio',
  },
  {
    id: 'title-coleccionista',
    label: 'Coleccionista',
    description: 'Reúne al menos 15 cartas únicas.',
    rarity: 'comun',
    textColor: '#BAE6FD',
    bg: 'rgba(12, 74, 110, 0.72)',
    border: 'rgba(56, 189, 248, 0.55)',
    requirementHint: '15 cartas únicas',
  },
  {
    id: 'title-abridor',
    label: 'Rasga-Sobres',
    description: 'Ha abierto 25 sobres.',
    rarity: 'comun',
    textColor: '#FED7AA',
    bg: 'rgba(124, 45, 18, 0.72)',
    border: 'rgba(251, 146, 60, 0.55)',
    requirementHint: '25 sobres abiertos',
  },
  {
    id: 'title-generoso',
    label: 'Generoso',
    description: 'Ha completado al menos 1 intercambio con otro coleccionista.',
    rarity: 'raro',
    textColor: '#A7F3D0',
    bg: 'linear-gradient(90deg, rgba(6,78,59,0.88), rgba(16,185,129,0.28))',
    border: '#34D399',
    glow: '0 0 10px rgba(52,211,153,0.28)',
    requirementHint: '1 intercambio completado',
  },
  {
    id: 'title-mercader',
    label: 'Mercader Estelar',
    description: 'Ha completado 5 intercambios en la comunidad.',
    rarity: 'epico',
    textColor: '#6EE7B7',
    gradient: 'linear-gradient(90deg, #6EE7B7, #38BDF8, #A7F3D0)',
    bg: 'linear-gradient(120deg, rgba(6,78,59,0.92), rgba(12,74,110,0.88))',
    border: '#2DD4BF',
    glow: '0 0 14px rgba(45,212,191,0.38)',
    requirementHint: '5 intercambios completados',
  },
  {
    id: 'title-explorador',
    label: 'Explorador',
    description: 'Ha descubierto vitrinas aleatorias en Explorar.',
    rarity: 'raro',
    textColor: '#99F6E4',
    bg: 'linear-gradient(90deg, rgba(17,94,89,0.9), rgba(15,118,110,0.45))',
    border: '#2DD4BF',
    requirementHint: 'Usar Explorar 1 vez',
  },
  {
    id: 'title-cronista',
    label: 'Cronista Social',
    description: 'Deja huella en el libro de firmas o reacciona a vitrinas.',
    rarity: 'raro',
    textColor: '#FBCFE8',
    bg: 'linear-gradient(90deg, rgba(131,24,67,0.88), rgba(219,39,119,0.35))',
    border: '#F472B6',
    requirementHint: 'Firmar 1 vitrina o dar 3 reacciones',
  },
  {
    id: 'title-cazador-lenticulares',
    label: 'Cazador de Lenticulares',
    description: 'Posee al menos 1 carta con acabado Lenticular.',
    rarity: 'epico',
    textColor: '#C4B5FD',
    gradient: 'linear-gradient(90deg, #67E8F9, #C4B5FD, #F9A8D4)',
    bg: 'linear-gradient(120deg, rgba(30,27,75,0.92), rgba(88,28,135,0.78))',
    border: '#A78BFA',
    glow: '0 0 14px rgba(167,139,250,0.42)',
    requirementHint: 'Conseguir una carta Lenticular',
  },
  {
    id: 'title-archivista',
    label: 'Archivista Mayor',
    description: 'Reúne 85 cartas únicas en su archivo.',
    rarity: 'epico',
    textColor: '#93C5FD',
    gradient: 'linear-gradient(90deg, #60A5FA, #DBEAFE, #38BDF8)',
    bg: 'linear-gradient(120deg, rgba(23,37,84,0.94), rgba(30,64,175,0.7))',
    border: '#60A5FA',
    glow: '0 0 12px rgba(96,165,250,0.38)',
    requirementHint: '85 cartas únicas',
  },
  {
    id: 'title-completista',
    label: 'Completista',
    description: 'Reúne 200 cartas únicas distintas en su colección.',
    rarity: 'legendario',
    textColor: '#FDE047',
    gradient: 'linear-gradient(90deg, #FEF08A, #F59E0B, #FEF08A)',
    bg: 'linear-gradient(120deg, rgba(69,26,3,0.95), rgba(146,64,14,0.86), rgba(69,26,3,0.95))',
    border: '#FACC15',
    glow: '0 0 18px rgba(250,204,21,0.5)',
    requirementHint: '200 cartas únicas',
  },
  {
    id: 'title-espectro-21',
    label: 'Maestro del Espectro',
    description: 'Descubre los 21 acabados principales del juego.',
    rarity: 'legendario',
    textColor: '#FFFFFF',
    gradient: 'linear-gradient(90deg, #F472B6, #FACC15, #34D399, #38BDF8, #A78BFA)',
    bg: 'linear-gradient(120deg, rgba(15,23,42,0.96), rgba(30,41,59,0.92))',
    border: '#E0F2FE',
    glow: '0 0 18px rgba(125,211,252,0.5)',
    requirementHint: '21 acabados descubiertos',
  },
  {
    id: 'title-guardian-miticas',
    label: 'Guardián de Míticas',
    description: 'Posee 5 o más cartas de rareza Mítica.',
    rarity: 'mitico',
    textColor: '#F5D0FE',
    gradient: 'linear-gradient(90deg, #E879F9, #FDE047, #67E8F9)',
    bg: 'linear-gradient(125deg, rgba(59,7,100,0.96), rgba(134,25,143,0.82), rgba(15,23,42,0.95))',
    border: '#E879F9',
    glow: '0 0 20px rgba(232,121,249,0.58)',
    requirementHint: '5 cartas Míticas',
  },
  {
    id: 'title-prodigioso',
    label: 'Absolute Cinema',
    description: 'Posee al menos 1 carta Prodigiosa.',
    rarity: 'mitico',
    textColor: '#FFFFFF',
    gradient: 'linear-gradient(90deg, #38BDF8, #A855F7, #F43F5E, #FACC15)',
    bg: 'linear-gradient(125deg, rgba(12,10,30,0.96), rgba(49,46,129,0.85), rgba(131,24,67,0.85))',
    border: '#F9A8D4',
    glow: '0 0 22px rgba(244,114,182,0.6)',
    requirementHint: '1 carta Prodigiosa',
  },
  {
    id: 'title-alquimista',
    label: 'Alquimista',
    description: 'Completa 3 fusiones en el laboratorio.',
    rarity: 'raro',
    textColor: '#DDD6FE',
    bg: 'linear-gradient(90deg, rgba(76,29,149,0.9), rgba(124,58,237,0.42))',
    border: '#A78BFA',
    requirementHint: '3 fusiones completadas',
  },
  {
    id: 'title-arquitecto',
    label: 'Arquitecto de Vitrinas',
    description: 'Expone al menos 5 cartas en tu vitrina.',
    rarity: 'raro',
    textColor: '#FEF08A',
    bg: 'linear-gradient(90deg, rgba(66,32,6,0.9), rgba(161,98,7,0.45))',
    border: '#FACC15',
    requirementHint: '5 cartas en tu vitrina',
  },
  {
    id: 'title-millonario',
    label: 'Magnate de Folio',
    description: 'Acumula 10.000 monedas o más.',
    rarity: 'epico',
    textColor: '#FDE68A',
    gradient: 'linear-gradient(90deg, #FBBF24, #FEF9C3, #F59E0B)',
    bg: 'linear-gradient(120deg, rgba(69,26,3,0.92), rgba(120,53,15,0.86))',
    border: '#FBBF24',
    glow: '0 0 14px rgba(245,158,11,0.4)',
    requirementHint: '10.000 monedas',
  },
  {
    id: 'title-campeon-arena',
    label: 'Campeón de la Arena',
    description: 'Gana 10 combates en la Arena.',
    rarity: 'epico',
    textColor: '#FCA5A5',
    gradient: 'linear-gradient(90deg, #FB7185, #FDBA74, #F87171)',
    bg: 'linear-gradient(120deg, rgba(69,10,10,0.94), rgba(153,27,27,0.75))',
    border: '#F87171',
    glow: '0 0 14px rgba(248,113,113,0.4)',
    requirementHint: '10 victorias en Arena',
  },
  {
    id: 'title-leyenda-daglatro',
    label: 'Leyenda de DAGlatro',
    description: 'Consigue al menos 1 victoria en DAGlatro.',
    rarity: 'legendario',
    textColor: '#FFE4E6',
    gradient: 'linear-gradient(90deg, #FB7185, #FACC15, #38BDF8)',
    bg: 'linear-gradient(125deg, rgba(76,5,25,0.96), rgba(136,19,55,0.82), rgba(15,23,42,0.95))',
    border: '#FB7185',
    glow: '0 0 18px rgba(251,113,133,0.52)',
    requirementHint: 'Ganar 1 partida de DAGlatro',
  },
  {
    id: 'title-maestro-pokemon',
    label: 'Maestro Pokémon',
    description: 'Colecciona 20 cartas de Pokémon TCG.',
    rarity: 'raro',
    textColor: '#FEF08A',
    bg: 'linear-gradient(90deg, rgba(153,27,27,0.92), rgba(202,138,4,0.65))',
    border: '#FACC15',
    requirementHint: '20 cartas Pokémon',
  },
  {
    id: 'title-balatro',
    label: 'Comodín Dorado',
    description: 'Desbloquea el sobre secreto de Balatro.',
    rarity: 'epico',
    textColor: '#FECDD3',
    gradient: 'linear-gradient(90deg, #FDA4AF, #FDE047, #FDA4AF)',
    bg: 'linear-gradient(120deg, rgba(76,5,25,0.94), rgba(159,18,57,0.78))',
    border: '#F43F5E',
    glow: '0 0 14px rgba(244,63,94,0.42)',
    requirementHint: 'Desbloquear Sobre Balatro',
  },
  {
    id: 'title-egida',
    label: 'Soberano de la Égida',
    description: 'Colecciona 10 cartas de Xenoblade.',
    rarity: 'epico',
    textColor: '#7DD3FC',
    gradient: 'linear-gradient(90deg, #34D399, #7DD3FC, #FDE047)',
    bg: 'linear-gradient(120deg, rgba(12,74,110,0.94), rgba(127,29,29,0.72))',
    border: '#38BDF8',
    glow: '0 0 14px rgba(56,189,248,0.42)',
    requirementHint: '10 cartas Xenoblade',
  },
  {
    id: 'title-vtubers',
    label: 'Simp Certificado',
    description: 'Colecciona 10 cartas de VTubers.',
    rarity: 'raro',
    textColor: '#F9A8D4',
    bg: 'linear-gradient(90deg, rgba(88,28,135,0.92), rgba(190,24,93,0.62))',
    border: '#F472B6',
    requirementHint: '10 cartas VTubers',
  },
  {
    id: 'title-ado',
    label: 'Voz en la Noche',
    description: 'Colecciona 8 cartas de Ado.',
    rarity: 'raro',
    textColor: '#93C5FD',
    bg: 'linear-gradient(90deg, rgba(15,23,42,0.94), rgba(29,78,216,0.72))',
    border: '#3B82F6',
    requirementHint: '8 cartas Ado',
  },
  {
    id: 'title-ddlc',
    label: 'Solo Monika',
    description: 'Colecciona 8 cartas de DDLC.',
    rarity: 'raro',
    textColor: '#FBCFE8',
    bg: 'linear-gradient(90deg, rgba(131,24,67,0.92), rgba(236,72,153,0.52))',
    border: '#F9A8D4',
    requirementHint: '8 cartas DDLC',
  },
  {
    id: 'title-tribunal',
    label: '¡Protesto!',
    description: 'Colecciona 8 cartas de Ace Attorney.',
    rarity: 'raro',
    textColor: '#BFDBFE',
    bg: 'linear-gradient(90deg, rgba(30,58,138,0.92), rgba(185,28,28,0.58))',
    border: '#60A5FA',
    requirementHint: '8 cartas Ace Attorney',
  },
  {
    id: 'title-hsr',
    label: 'Trazacaminos Astral',
    description: 'Colecciona 8 cartas de Honkai: Star Rail.',
    rarity: 'epico',
    textColor: '#C7D2FE',
    gradient: 'linear-gradient(90deg, #93C5FD, #FDE68A, #C4B5FD)',
    bg: 'linear-gradient(120deg, rgba(30,27,75,0.95), rgba(67,56,202,0.72))',
    border: '#818CF8',
    glow: '0 0 12px rgba(129,140,248,0.42)',
    requirementHint: '8 cartas Honkai: Star Rail',
  },
  {
    id: 'title-warframe',
    label: 'Tenno Prime',
    description: 'Colecciona 8 cartas de Warframe.',
    rarity: 'epico',
    textColor: '#67E8F9',
    gradient: 'linear-gradient(90deg, #67E8F9, #FDE68A, #22D3EE)',
    bg: 'linear-gradient(120deg, rgba(8,51,68,0.95), rgba(14,116,144,0.72))',
    border: '#22D3EE',
    glow: '0 0 12px rgba(34,211,238,0.38)',
    requirementHint: '8 cartas Warframe',
  },
  {
    id: 'title-ubw',
    label: 'Hueso de mi Espada',
    description: 'Colecciona 6 cartas de Fate: Unlimited Blade Works.',
    rarity: 'epico',
    textColor: '#FDE68A',
    gradient: 'linear-gradient(90deg, #F87171, #FDE047, #FB923C)',
    bg: 'linear-gradient(120deg, rgba(69,10,10,0.95), rgba(154,52,18,0.76))',
    border: '#F59E0B',
    glow: '0 0 14px rgba(245,158,11,0.42)',
    requirementHint: '6 cartas Fate: UBW',
  },
  {
    id: 'title-jigokuraku',
    label: 'El Vacío de Kotaku',
    description: "Colecciona 6 cartas de Hell's Paradise (Jigokuraku).",
    rarity: 'epico',
    textColor: '#FED7AA',
    gradient: 'linear-gradient(90deg, #34D399, #FB923C, #FEF08A)',
    bg: 'linear-gradient(120deg, rgba(6,78,59,0.95), rgba(154,52,18,0.78))',
    border: '#F97316',
    glow: '0 0 14px rgba(249,115,22,0.42)',
    requirementHint: "6 cartas Hell's Paradise",
  },
  {
    id: 'title-navidad',
    label: 'Espíritu Navideño',
    description: 'Abre al menos 1 sobre del Evento Navideño.',
    rarity: 'epico',
    textColor: '#FEF08A',
    gradient: 'linear-gradient(90deg, #86EFAC, #FEF08A, #FDA4AF)',
    bg: 'linear-gradient(120deg, rgba(6,78,59,0.94), rgba(127,29,29,0.84))',
    border: '#FACC15',
    glow: '0 0 14px rgba(16,185,129,0.42)',
    requirementHint: 'Abrir 1 Sobre Navideño',
  },
  {
    id: 'title-hypeador',
    label: 'Hypeador Oficial',
    description: 'Desbloqueado mediante Misiones de amistad (aplaudir hits de amigos).',
    rarity: 'epico',
    textColor: '#FDE047',
    gradient: 'linear-gradient(90deg, #FB923C, #FDE047, #F472B6)',
    bg: 'linear-gradient(120deg, rgba(124,45,18,0.92), rgba(131,24,67,0.85))',
    border: '#FB923C',
    glow: '0 0 14px rgba(251,146,60,0.45)',
    requirementHint: 'Misión de amistad: reacciona a 3 hits',
  },
  {
    id: 'title-alma-fiesta',
    label: 'Alma de la Fiesta',
    description: 'Desbloqueado al reunir un buen grupo de amigos coleccionistas.',
    rarity: 'legendario',
    textColor: '#FBCFE8',
    gradient: 'linear-gradient(90deg, #F9A8D4, #FDE047, #67E8F9)',
    bg: 'linear-gradient(120deg, rgba(131,24,67,0.95), rgba(30,27,75,0.92))',
    border: '#F472B6',
    glow: '0 0 18px rgba(244,114,182,0.5)',
    requirementHint: 'Misión de amistad: reúne 3 amigos',
  },
  {
    id: 'title-developer',
    label: 'Arquitecto de Folio',
    description: 'Título exclusivo del desarrollador de Folio.',
    rarity: 'especial',
    textColor: '#FFE600',
    gradient: 'linear-gradient(90deg, #FFE600, #FFFFFF, #FFE600)',
    bg: 'linear-gradient(120deg, #090C12, #1F2937, #423300)',
    border: '#FFE600',
    glow: '0 0 22px rgba(255,230,0,0.68)',
    requirementHint: 'Insignia de desarrollador',
  },
];

export const PROFILE_TITLE_MAP: Record<string, ProfileTitleDef> = Object.fromEntries(
  PROFILE_TITLES.map((t) => [t.id, t])
);

export function getUnlockedTitleIds(
  collector: CollectorState,
  profile: PlayerProfileState,
  daglatroProfile?: DaglatroProfileState | null,
  seriesCounts?: Record<string, number>
): Set<string> {
  const unlocked = new Set<string>(['title-pionero']);
  const stats = computeCollectionStats(collector.cards);

  if (stats.uniqueCards >= 15) unlocked.add('title-coleccionista');
  if (stats.uniqueCards >= 85) unlocked.add('title-archivista');
  if (stats.uniqueCards >= 200) unlocked.add('title-completista');
  if (collector.packsOpened >= 25) unlocked.add('title-abridor');
  if ((collector.tradesCompleted ?? 0) >= 1) unlocked.add('title-generoso');
  if ((collector.tradesCompleted ?? 0) >= 5) unlocked.add('title-mercader');
  if ((profile.exploreCount ?? 0) >= 1) unlocked.add('title-explorador');
  if ((profile.guestbookNotesSent ?? 0) >= 1 || (profile.reactionsSent ?? 0) >= 3) {
    unlocked.add('title-cronista');
  }
  if (collector.cards.some((c) => c.finishId === 'lenticular')) {
    unlocked.add('title-cazador-lenticulares');
  }
  if (stats.uniqueFinishes >= 21) unlocked.add('title-espectro-21');
  if (stats.mythicCount >= 5) unlocked.add('title-guardian-miticas');
  if (collector.unlockedAchievements.includes('ach-absolute-cinema')) {
    unlocked.add('title-prodigioso');
  }
  if ((collector.fusionsCompleted ?? 0) >= 3) unlocked.add('title-alquimista');
  if ((collector.showcaseConfig?.items.length ?? 0) >= 5) unlocked.add('title-arquitecto');
  if (collector.coins >= 10_000) unlocked.add('title-millonario');
  if ((collector.arenaWins ?? 0) >= 10) unlocked.add('title-campeon-arena');
  if ((daglatroProfile?.runsWon ?? 0) >= 1 || (collector.daglatroStats?.runsWon ?? 0) >= 1) {
    unlocked.add('title-leyenda-daglatro');
  }
  if (collector.balatroUnlocked) unlocked.add('title-balatro');
  if (
    (collector.packsOpenedByType?.navideno ?? 0) > 0 ||
    (collector.packsOpenedByType?.['navideno-poke-balatro'] ?? 0) > 0
  ) {
    unlocked.add('title-navidad');
  }
  if (profile.developerBadgeUnlocked) unlocked.add('title-developer');

  if (seriesCounts) {
    if ((seriesCounts['Pokémon'] ?? 0) >= 20) unlocked.add('title-maestro-pokemon');
    if ((seriesCounts['Xenoblade'] ?? 0) >= 10) unlocked.add('title-egida');
    if ((seriesCounts['VTubers'] ?? 0) >= 10) unlocked.add('title-vtubers');
    if ((seriesCounts['Ado'] ?? 0) >= 8) unlocked.add('title-ado');
    if ((seriesCounts['DDLC'] ?? 0) >= 8) unlocked.add('title-ddlc');
    if ((seriesCounts['Ace Attorney'] ?? 0) >= 8) unlocked.add('title-tribunal');
    if ((seriesCounts['Honkai: Star Rail'] ?? 0) >= 8) unlocked.add('title-hsr');
    if ((seriesCounts['Warframe'] ?? 0) >= 8) unlocked.add('title-warframe');
    if ((seriesCounts['Fate: UBW'] ?? 0) >= 6) unlocked.add('title-ubw');
    if ((seriesCounts["Hell's Paradise"] ?? 0) >= 6) unlocked.add('title-jigokuraku');
  }

  if (Array.isArray(profile.unlockedTitleIds)) {
    for (const id of profile.unlockedTitleIds) {
      if (PROFILE_TITLE_MAP[id]) unlocked.add(id);
    }
  }

  return unlocked;
}

export type ProfileThemeCategory = 'clasico' | 'serie' | 'especial';

export interface ProfileThemeDef {
  id: string;
  name: string;
  description: string;
  category: ProfileThemeCategory;
  cost: number; // 0 = default free; otherwise >= 1000 up to 20000+
  isDarkTone: boolean;
  backdropCss: string;
  accentBarCss: string;
  accentHex: string;
  borderHex: string;
  patternCss?: string;
  achievementUnlockId?: string;
  achievementUnlockHint?: string;
  /** Book series IDs that must be completed before purchasing this theme. */
  requiredBookSeriesIds?: string[];
}

export const PROFILE_THEMES: ProfileThemeDef[] = [
  {
    id: 'folio-tactical',
    name: 'Táctico Folio',
    description: 'Estilo industrial clásico de expediente Folio.',
    category: 'clasico',
    cost: 0,
    isDarkTone: false,
    backdropCss: 'linear-gradient(160deg, #EEF2F6 0%, #E2E8F0 100%)',
    accentBarCss: 'linear-gradient(90deg, #FFE600 0%, #111316 55%, #FFE600 100%)',
    accentHex: '#FFE600',
    borderHex: '#111316',
  },
  {
    id: 'madera-oscura',
    name: 'Madera Oscura',
    description: 'Nogal barnizado de biblioteca privada con vetas cálidas.',
    category: 'clasico',
    cost: 1200,
    isDarkTone: true,
    backdropCss:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 2px, transparent 2px, transparent 14px), linear-gradient(155deg, #2D1B10 0%, #1C1009 55%, #24150C 100%)',
    accentBarCss: 'linear-gradient(90deg, #D97706, #F59E0B, #92400E)',
    accentHex: '#F59E0B',
    borderHex: '#78350F',
  },
  {
    id: 'pizarra-matematica',
    name: 'Pizarra Matemática',
    description: 'Basado en Sobre Matemáticas: tiza blanca y cuadrícula académica.',
    category: 'serie',
    cost: 1500,
    isDarkTone: true,
    backdropCss:
      'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(160deg, #0F2942 0%, #091B2D 100%)',
    accentBarCss: 'linear-gradient(90deg, #F59E0B, #FDE68A, #38BDF8)',
    accentHex: '#FDE68A',
    borderHex: '#38BDF8',
    patternCss: '24px 24px',
    requiredBookSeriesIds: ['matematicas'],
  },
  {
    id: 'plano-arquitecto',
    name: 'Plano de Arquitecto',
    description: 'Cianotipo técnico con retícula de precisión.',
    category: 'clasico',
    cost: 2200,
    isDarkTone: true,
    backdropCss:
      'linear-gradient(rgba(125,211,252,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,0.09) 1px, transparent 1px), linear-gradient(155deg, #0B3058 0%, #07213E 100%)',
    accentBarCss: 'linear-gradient(90deg, #38BDF8, #E0F2FE, #0284C7)',
    accentHex: '#7DD3FC',
    borderHex: '#38BDF8',
    patternCss: '22px 22px',
  },
  {
    id: 'terciopelo-rojo',
    name: 'Terciopelo Rojo',
    description: 'Vitrina aristocrática de museo con paño carmesí profundo.',
    category: 'clasico',
    cost: 3000,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 25% 20%, rgba(225,29,72,0.28), transparent 55%), linear-gradient(155deg, #4A0D1D 0%, #26060F 60%, #380917 100%)',
    accentBarCss: 'linear-gradient(90deg, #FACC15, #BE123C, #FACC15)',
    accentHex: '#FB7185',
    borderHex: '#BE123C',
  },
  {
    id: 'marmol-museo',
    name: 'Mármol de Museo',
    description: 'Galería clásica en mármol claro con acentos de latón.',
    category: 'clasico',
    cost: 3800,
    isDarkTone: false,
    backdropCss:
      'radial-gradient(circle at 80% 10%, rgba(245,158,11,0.12), transparent 50%), linear-gradient(145deg, #FAFAF9 0%, #E7E5E4 48%, #F5F5F4 100%)',
    accentBarCss: 'linear-gradient(90deg, #B45309, #FDE68A, #78716C)',
    accentHex: '#B45309',
    borderHex: '#A8A29E',
  },
  {
    id: 'estudio-vtuber',
    name: 'Estudio VTuber',
    description: 'Basado en Sobre VTubers: degradado magenta, violeta y luces de stream.',
    category: 'serie',
    cost: 4800,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 18% 15%, rgba(236,72,153,0.34), transparent 52%), radial-gradient(circle at 85% 80%, rgba(56,189,248,0.25), transparent 50%), linear-gradient(150deg, #2E084B 0%, #140527 100%)',
    accentBarCss: 'linear-gradient(90deg, #EC4899, #C084FC, #38BDF8)',
    accentHex: '#F472B6',
    borderHex: '#EC4899',
    requiredBookSeriesIds: ['vtubers'],
  },
  {
    id: 'club-literario',
    name: 'Club Literario (DDLC)',
    description: 'Basado en Sobre DDLC: papel rosado cálido de tarde en el club.',
    category: 'serie',
    cost: 5200,
    isDarkTone: false,
    backdropCss:
      'radial-gradient(circle at 15% 15%, rgba(244,114,182,0.24), transparent 50%), linear-gradient(160deg, #FFF1F5 0%, #FCE7F3 52%, #FFE4EC 100%)',
    accentBarCss: 'linear-gradient(90deg, #F43F5E, #FBCFE8, #DB2777)',
    accentHex: '#DB2777',
    borderHex: '#F472B6',
    requiredBookSeriesIds: ['ddlc'],
  },
  {
    id: 'sala-tribunal',
    name: 'Sala de Tribunal',
    description: 'Basado en Ace Attorney: azul cobalto judicial y madera de estrado.',
    category: 'serie',
    cost: 5800,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 80% 15%, rgba(250,204,21,0.18), transparent 48%), linear-gradient(160deg, #172554 0%, #0C1430 62%, #3B1A12 100%)',
    accentBarCss: 'linear-gradient(90deg, #2563EB, #FACC15, #DC2626)',
    accentHex: '#60A5FA',
    borderHex: '#2563EB',
    requiredBookSeriesIds: ['ace-attorney'],
  },
  {
    id: 'boveda-obsidiana',
    name: 'Bóveda de Obsidiana',
    description: 'Cámara blindada en negro basalto con reflejos ahumados.',
    category: 'clasico',
    cost: 6800,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.08), transparent 55%), linear-gradient(160deg, #09090B 0%, #18181B 55%, #050507 100%)',
    accentBarCss: 'linear-gradient(90deg, #52525B, #E4E4E7, #27272A)',
    accentHex: '#E4E4E7',
    borderHex: '#52525B',
  },
  {
    id: 'estadio-pokemon',
    name: 'Estadio Pokémon',
    description: 'Basado en Sobre Pokémon: energía carmesí, amarillo eléctrico y focos.',
    category: 'serie',
    cost: 7800,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 20% 15%, rgba(250,204,21,0.22), transparent 50%), linear-gradient(155deg, #450A0A 0%, #1E1B24 55%, #0C2340 100%)',
    accentBarCss: 'linear-gradient(90deg, #EF4444, #FACC15, #3B82F6)',
    accentHex: '#FACC15',
    borderHex: '#EF4444',
    achievementUnlockId: 'ach-pokemon-20',
    achievementUnlockHint: 'O desbloquear con 20 cartas Pokémon',
    requiredBookSeriesIds: ['pokemon'],
  },
  {
    id: 'mesa-balatro',
    name: 'Mesa Balatro',
    description: 'Basado en Sobre Balatro: tapete esmeralda/burdeos con brillo de casino.',
    category: 'serie',
    cost: 9000,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 50% 30%, rgba(16,185,129,0.22), transparent 58%), linear-gradient(155deg, #0A3A2B 0%, #071F18 55%, #3B0A1E 100%)',
    accentBarCss: 'linear-gradient(90deg, #F43F5E, #FACC15, #10B981)',
    accentHex: '#FACC15',
    borderHex: '#10B981',
    requiredBookSeriesIds: ['balatro'],
  },
  {
    id: 'neon-cibernetico',
    name: 'Neón Cibernético',
    description: 'Cian eléctrico y magenta sobre asfalto nocturno futurista.',
    category: 'clasico',
    cost: 10500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 15% 15%, rgba(6,182,212,0.34), transparent 50%), radial-gradient(circle at 85% 85%, rgba(217,70,239,0.32), transparent 50%), linear-gradient(160deg, #070B19 0%, #110B29 100%)',
    accentBarCss: 'linear-gradient(90deg, #22D3EE, #E879F9, #22D3EE)',
    accentHex: '#22D3EE',
    borderHex: '#E879F9',
  },
  {
    id: 'hipodromo-dorado',
    name: 'Hipódromo Dorado',
    description: 'Basado en Sobre Umamusume: verde césped real y trofeos dorados.',
    category: 'serie',
    cost: 11200,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 75% 15%, rgba(250,204,21,0.24), transparent 50%), linear-gradient(155deg, #14532D 0%, #0B2E19 60%, #1A3A20 100%)',
    accentBarCss: 'linear-gradient(90deg, #22C55E, #FACC15, #FFFFFF)',
    accentHex: '#FACC15',
    borderHex: '#22C55E',
    requiredBookSeriesIds: ['umamusume'],
  },
  {
    id: 'concierto-ado',
    name: 'Concierto Nocturno',
    description: 'Basado en Sobre Ado: azul eléctrico, rosas azules y escenario nocturno.',
    category: 'serie',
    cost: 12500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 30% 10%, rgba(37,99,235,0.42), transparent 52%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.26), transparent 50%), linear-gradient(160deg, #061029 0%, #020617 100%)',
    accentBarCss: 'linear-gradient(90deg, #1D4ED8, #60A5FA, #1E3A8A)',
    accentHex: '#60A5FA',
    borderHex: '#3B82F6',
    requiredBookSeriesIds: ['ado'],
  },
  {
    id: 'estanteria-navidena',
    name: 'Estantería Navideña',
    description: 'Pino invernal, guirnaldas cálidas y destellos festivos de temporada.',
    category: 'especial',
    cost: 13500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 20% 12%, rgba(250,204,21,0.25), transparent 44%), radial-gradient(circle at 82% 18%, rgba(225,29,72,0.28), transparent 48%), linear-gradient(160deg, #062F24 0%, #0B201C 58%, #2E0D14 100%)',
    accentBarCss: 'linear-gradient(90deg, #10B981, #FACC15, #E11D48, #FACC15, #10B981)',
    accentHex: '#FDE047',
    borderHex: '#10B981',
  },
  {
    id: 'orbital-prime',
    name: 'Orbital Prime',
    description: 'Basado en Sobre Warframe: porcelana oscura, energía cian y oro Orokin.',
    category: 'serie',
    cost: 15000,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 25% 15%, rgba(6,182,212,0.28), transparent 52%), radial-gradient(circle at 80% 85%, rgba(245,158,11,0.2), transparent 50%), linear-gradient(155deg, #0A2530 0%, #08131A 60%, #1F1B12 100%)',
    accentBarCss: 'linear-gradient(90deg, #22D3EE, #F59E0B, #E0F2FE)',
    accentHex: '#F59E0B',
    borderHex: '#06B6D4',
    requiredBookSeriesIds: ['warframe'],
  },
  {
    id: 'forja-infinita',
    name: 'Forja Infinita (UBW)',
    description: 'Basado en Fate: Unlimited Blade Works: cielo de atardecer, brasas carmesí y acero dorado.',
    category: 'serie',
    cost: 14500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 24% 16%, rgba(234,88,12,0.38), transparent 48%), radial-gradient(circle at 80% 82%, rgba(185,28,28,0.36), transparent 52%), linear-gradient(160deg, #1E0A0A 0%, #0F080A 56%, #241309 100%)',
    accentBarCss: 'linear-gradient(90deg, #DC2626, #F59E0B, #FEF08A)',
    accentHex: '#F59E0B',
    borderHex: '#DC2626',
    requiredBookSeriesIds: ['fate-ubw'],
  },
  {
    id: 'shinsenkyo',
    name: 'Shinsenkyo (Jigokuraku)',
    description: "Basado en Hell's Paradise: jade botánico, pétalos carmesí y fuego ascético.",
    category: 'serie',
    cost: 14000,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 22% 16%, rgba(16,185,129,0.32), transparent 48%), radial-gradient(circle at 82% 80%, rgba(249,115,22,0.34), transparent 52%), linear-gradient(160deg, #062119 0%, #0C0E10 56%, #24110A 100%)',
    accentBarCss: 'linear-gradient(90deg, #10B981, #F97316, #FDE047)',
    accentHex: '#FB923C',
    borderHex: '#10B981',
    requiredBookSeriesIds: ['jigokuraku'],
  },
  {
    id: 'expreso-astral',
    name: 'Expreso Astral (HSR)',
    description: 'Basado en Honkai: Star Rail: nebulosa índigo y raíles estelares dorados.',
    category: 'serie',
    cost: 17500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 18% 12%, rgba(167,139,250,0.34), transparent 50%), radial-gradient(circle at 82% 20%, rgba(250,204,21,0.2), transparent 48%), linear-gradient(160deg, #1E1B4B 0%, #0B1026 65%, #17153B 100%)',
    accentBarCss: 'linear-gradient(90deg, #818CF8, #FACC15, #C084FC)',
    accentHex: '#FDE047',
    borderHex: '#818CF8',
    requiredBookSeriesIds: ['honkai-star-rail'],
  },
  {
    id: 'santuario-egida',
    name: 'Santuario de la Égida',
    description: 'Basado en Xenoblade: energía esmeralda celestial y fulgor carmesí real.',
    category: 'serie',
    cost: 20000,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 18% 12%, rgba(16,185,129,0.32), transparent 50%), radial-gradient(circle at 82% 85%, rgba(220,38,38,0.34), transparent 52%), linear-gradient(155deg, #0A2524 0%, #12101B 50%, #360B11 100%)',
    accentBarCss: 'linear-gradient(90deg, #34D399, #FDE047, #EF4444)',
    accentHex: '#34D399',
    borderHex: '#FACC15',
    requiredBookSeriesIds: ['xenoblade-2', 'xenoblade-3'],
  },
  {
    id: 'pastel-amistad',
    name: 'Cielo Pastel de Amistad',
    description: 'Fondo exclusivo de Misiones de amistad con tonos melocotón, lavanda y cielo.',
    category: 'especial',
    cost: 4500,
    isDarkTone: false,
    backdropCss:
      'radial-gradient(circle at 18% 12%, rgba(251,113,133,0.32), transparent 48%), radial-gradient(circle at 82% 84%, rgba(56,189,248,0.28), transparent 50%), linear-gradient(155deg, #FFF1F2 0%, #F5F3FF 50%, #ECFEFF 100%)',
    accentBarCss: 'linear-gradient(90deg, #FB7185, #FDE047, #38BDF8)',
    accentHex: '#F43F5E',
    borderHex: '#FB7185',
    achievementUnlockHint: 'Misión de amistad: envía 2 sobres de amigo',
  },
  {
    id: 'salon-corazones',
    name: 'Salón de Corazones',
    description: 'Terciopelo rosa rubí con brillos dorados, recompensa de Misiones de amistad.',
    category: 'especial',
    cost: 6500,
    isDarkTone: true,
    backdropCss:
      'radial-gradient(circle at 22% 18%, rgba(244,114,182,0.38), transparent 48%), radial-gradient(circle at 80% 78%, rgba(250,204,21,0.22), transparent 50%), linear-gradient(160deg, #3B0726 0%, #1F0718 55%, #2D0C20 100%)',
    accentBarCss: 'linear-gradient(90deg, #F472B6, #FDE047, #FB7185)',
    accentHex: '#F472B6',
    borderHex: '#F472B6',
    achievementUnlockHint: 'Misión de amistad: deja 3 recados en libros de firmas',
  },
];

export const PROFILE_THEME_MAP: Record<string, ProfileThemeDef> = Object.fromEntries(
  PROFILE_THEMES.map((t) => [t.id, t])
);

export interface ProfileFrameDef {
  id: string;
  name: string;
  description: string;
  cost: number; // 0 free; 1000..22000 coins
  borderCss: string;
  boxShadow: string;
  outerClass: string;
}

export const PROFILE_FRAMES: ProfileFrameDef[] = [
  {
    id: 'tactical',
    name: 'Táctico',
    description: 'Marco estándar de acero mate.',
    cost: 0,
    borderCss: '2px solid #111316',
    boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
    outerClass: '',
  },
  {
    id: 'roble-tallado',
    name: 'Roble Tallado',
    description: 'Borde cálido artesanal de madera noble.',
    cost: 1000,
    borderCss: '3px solid #92400E',
    boxShadow: '0 0 0 1px #451A03, 0 24px 80px rgba(0,0,0,0.62)',
    outerClass: '',
  },
  {
    id: 'laton-antiguo',
    name: 'Latón Antiguo',
    description: 'Perfil de museo con reflejo bronceado.',
    cost: 2800,
    borderCss: '3px solid #CA8A04',
    boxShadow: '0 0 0 1px #713F12, 0 0 28px rgba(202,138,4,0.35), 0 24px 80px rgba(0,0,0,0.6)',
    outerClass: '',
  },
  {
    id: 'cristal-escarchado',
    name: 'Cristal Escarchado',
    description: 'Bisel helado con destello azul pálido.',
    cost: 4800,
    borderCss: '3px solid #7DD3FC',
    boxShadow: '0 0 28px rgba(125,211,252,0.45), 0 24px 80px rgba(0,0,0,0.6)',
    outerClass: '',
  },
  {
    id: 'neon-pulso',
    name: 'Neón Pulso',
    description: 'Aura cian-magenta brillante de alta intensidad.',
    cost: 8000,
    borderCss: '3px solid #E879F9',
    boxShadow: '0 0 32px rgba(232,121,249,0.55), 0 0 60px rgba(34,211,238,0.28)',
    outerClass: '',
  },
  {
    id: 'guirnalda-navidena',
    name: 'Guirnalda Navideña',
    description: 'Doble halo festivo rojo y verde esmeralda.',
    cost: 11000,
    borderCss: '3px solid #10B981',
    boxShadow: '0 0 0 2px #BE123C, 0 0 34px rgba(16,185,129,0.48), 0 0 58px rgba(250,204,21,0.28)',
    outerClass: '',
  },
  {
    id: 'oro-imperial',
    name: 'Oro Imperial',
    description: 'Marco macizo dorado digno de vitrina real.',
    cost: 15000,
    borderCss: '3px solid #FACC15',
    boxShadow: '0 0 0 2px #B45309, 0 0 38px rgba(250,204,21,0.58), 0 24px 80px rgba(0,0,0,0.65)',
    outerClass: '',
  },
  {
    id: 'reliquia-mitica',
    name: 'Reliquia Mítica',
    description: 'Resplandor prismático de colección suprema.',
    cost: 22000,
    borderCss: '3px solid #F9A8D4',
    boxShadow: '0 0 0 2px #A855F7, 0 0 42px rgba(232,121,249,0.65), 0 0 70px rgba(56,189,248,0.38)',
    outerClass: '',
  },
  {
    id: 'lazo-amistad',
    name: 'Lazo de Amistad',
    description: 'Borde rosa dorado exclusivo de Misiones de amistad.',
    cost: 4200,
    borderCss: '3px solid #FB7185',
    boxShadow: '0 0 0 2px #FDE047, 0 0 32px rgba(251,113,133,0.52), 0 24px 80px rgba(0,0,0,0.55)',
    outerClass: '',
  },
  {
    id: 'galeria-duo',
    name: 'Galería Dúo',
    description: 'Marco compartido cian y esmeralda para vitrinas cooperativas.',
    cost: 5400,
    borderCss: '3px solid #2DD4BF',
    boxShadow: '0 0 0 2px #818CF8, 0 0 34px rgba(45,212,191,0.48), 0 24px 80px rgba(0,0,0,0.55)',
    outerClass: '',
  },
];

export const PROFILE_FRAME_MAP: Record<string, ProfileFrameDef> = Object.fromEntries(
  PROFILE_FRAMES.map((f) => [f.id, f])
);

export const PROFILE_LIGHTING_COLORS: ReadonlyArray<{
  id: ProfileLightingColorId;
  label: string;
  rgb: string;
  swatchHex: string;
}> = [
  { id: 'neutral', label: 'Blanco', rgb: '255,255,255', swatchHex: '#E2E8F0' },
  { id: 'warm', label: 'Cálida', rgb: '251,191,36', swatchHex: '#FBBF24' },
  { id: 'gold', label: 'Dorada', rgb: '250,204,21', swatchHex: '#FACC15' },
  { id: 'cool', label: 'Fría', rgb: '56,189,248', swatchHex: '#38BDF8' },
  { id: 'rose', label: 'Rosa', rgb: '244,114,182', swatchHex: '#F472B6' },
  { id: 'emerald', label: 'Esmeralda', rgb: '52,211,153', swatchHex: '#34D399' },
  { id: 'uv', label: 'UV', rgb: '167,139,250', swatchHex: '#A78BFA' },
];

export const DEFAULT_PROFILE_LIGHTING: ProfileLightingConfig = {
  color: 'neutral',
  intensity: 40,
  vignette: false,
};

export function clampProfileLighting(raw: unknown): ProfileLightingConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PROFILE_LIGHTING };
  const obj = raw as Record<string, unknown>;
  const validColor = PROFILE_LIGHTING_COLORS.some((c) => c.id === obj.color)
    ? (obj.color as ProfileLightingColorId)
    : 'neutral';
  const intensity =
    typeof obj.intensity === 'number' && Number.isFinite(obj.intensity)
      ? Math.min(100, Math.max(0, Math.round(obj.intensity)))
      : 40;
  return {
    color: validColor,
    intensity,
    vignette: Boolean(obj.vignette),
  };
}

export function resolveProfileTheme(themeId?: string | null): ProfileThemeDef {
  return (themeId && PROFILE_THEME_MAP[themeId]) || PROFILE_THEMES[0];
}

export function resolveProfileFrame(frameId?: string | null): ProfileFrameDef {
  return (frameId && PROFILE_FRAME_MAP[frameId]) || PROFILE_FRAMES[0];
}

export function isThemeUnlocked(
  theme: ProfileThemeDef,
  unlockedThemeIds: readonly string[] | undefined,
  unlockedAchievements: readonly string[]
): boolean {
  if (theme.cost <= 0) return true;
  if (unlockedThemeIds?.includes(theme.id)) return true;
  if (theme.achievementUnlockId && unlockedAchievements.includes(theme.achievementUnlockId)) {
    return true;
  }
  return false;
}

export function canPurchaseThemeByBookSeries(
  theme: ProfileThemeDef,
  completedBookSeriesIds: ReadonlySet<string>
): boolean {
  const req = theme.requiredBookSeriesIds;
  if (!req || req.length === 0) return true;
  return req.every((seriesId) => completedBookSeriesIds.has(seriesId));
}

export function isFrameUnlocked(
  frame: ProfileFrameDef,
  unlockedFrameIds: readonly string[] | undefined
): boolean {
  if (frame.cost <= 0) return true;
  return Boolean(unlockedFrameIds?.includes(frame.id));
}

export type ProfilePanelStyle = 'classic' | 'theme';

export function resolveProfilePanelStyle(value?: unknown): ProfilePanelStyle {
  return value === 'classic' ? 'classic' : 'theme';
}

export function buildThemePanelBgSize(theme: ProfileThemeDef): string {
  if (!theme.patternCss) return 'auto';
  const layerCount = theme.backdropCss.split('gradient(').length - 1;
  if (layerCount <= 1) return `auto, ${theme.patternCss}`;
  const sizes = ['auto'];
  for (let i = 0; i < layerCount - 1; i += 1) {
    sizes.push(theme.patternCss);
  }
  sizes.push('auto');
  return sizes.join(', ');
}

export function buildProfileBackdropStyle(theme: ProfileThemeDef): CSSProperties {
  return {
    backgroundImage: theme.backdropCss,
    backgroundSize: theme.patternCss ?? 'auto',
  };
}

export function buildProfileLightingOverlayStyle(
  lighting?: ProfileLightingConfig | null
): CSSProperties {
  const cfg = clampProfileLighting(lighting);
  const swatch =
    PROFILE_LIGHTING_COLORS.find((c) => c.id === cfg.color) ?? PROFILE_LIGHTING_COLORS[0];
  const alpha = Math.round((cfg.intensity / 100) * 0.32 * 1000) / 1000;
  const layers: string[] = [];
  if (alpha > 0.005) {
    layers.push(
      `radial-gradient(ellipse 85% 50% at 50% 0%, rgba(${swatch.rgb}, ${alpha}) 0%, rgba(${swatch.rgb}, 0) 70%)`
    );
  }
  if (cfg.vignette) {
    layers.push(
      'radial-gradient(ellipse 95% 85% at 50% 50%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.48) 100%)'
    );
  }
  return {
    backgroundImage: layers.length > 0 ? layers.join(', ') : 'none',
  };
}

export type BannerElementId =
  | 'auto'
  | 'diamond'
  | 'sparkles'
  | 'crown'
  | 'stars'
  | 'waves'
  | 'hex';

export const BANNER_ELEMENT_OPTIONS: ReadonlyArray<{
  id: BannerElementId;
  label: string;
}> = [
  { id: 'diamond', label: 'Rombo' },
  { id: 'sparkles', label: 'Destellos' },
  { id: 'crown', label: 'Corona' },
  { id: 'stars', label: 'Estrellas' },
  { id: 'waves', label: 'Ondas' },
  { id: 'hex', label: 'Hexágono' },
];

export const THEME_BANNER_CARD_MAP: Readonly<Record<string, string>> = {
  'pizarra-matematica': 'math-aleph0',
  'estudio-vtuber': 'vt-neuro-sama',
  'club-literario': 'ddlc-monika',
  'sala-tribunal': 'aa-phoenix',
  'estadio-pokemon': 'pk-pika-vangogh',
  'mesa-balatro': 'bal-001-joker',
  'hipodromo-dorado': 'uma-special-week',
  'concierto-ado': 'ado-concierto-estelar',
  'orbital-prime': 'wf-excalibur-prime',
  'forja-infinita': 'ubw-ubw',
  'expreso-astral': 'hsr-firefly',
  'santuario-egida': 'xb-pyra',
};

export function isSeriesProfileTheme(themeId?: string | null): boolean {
  if (!themeId) return false;
  return Boolean(THEME_BANNER_CARD_MAP[themeId]);
}

export function getThemeDefaultBannerCardId(themeId?: string | null): string | null {
  if (!themeId) return null;
  return THEME_BANNER_CARD_MAP[themeId] ?? null;
}

export function sanitizeBannerElement(raw: unknown): BannerElementId | null {
  if (typeof raw !== 'string') return null;
  const valid =
    raw === 'auto' ||
    BANNER_ELEMENT_OPTIONS.some((opt) => opt.id === raw);
  return valid ? (raw as BannerElementId) : null;
}

