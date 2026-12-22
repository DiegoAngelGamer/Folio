import { BALATRO_CARDS, BALATRO_RARITY_BY_ID, type BalatroJokerRarity } from './balatroCatalog';
import { FATE_UBW_PACK_ART } from './fateUbwPackArt';
import { FOLIO_PACK_ART } from './folioPackArt';
import { HONKAI_PACK_ART } from './honkaiPackArt';
import { UMAMUSUME_PACK_ART } from './umamusumePackArt';
import { WARFRAME_PACK_ART } from './warframePackArt';
import type { CardDefinition, FinishId } from '../types/cards';

export type DaglatroMode = 'normal' | 'folio';

export type CardEdition = 'base' | 'foil' | 'holographic' | 'polychrome' | 'negative' | 'ablaze' | 'lenticular' | 'forjada';
export type PlayingCardEdition = 'base' | 'foil' | 'holographic' | 'polychrome' | 'ablaze' | 'lenticular' | 'forjada';

export interface EditionSpec {
  id: CardEdition;
  name: string;
  shortLabel: string;
  effectEs: string;
  extraCost: number;
  finishId: FinishId;
  jokerOnly: boolean;
}

export const EDITION_SPECS: Record<CardEdition, EditionSpec> = {
  base: {
    id: 'base',
    name: 'Base',
    shortLabel: '',
    effectEs: 'Sin edición especial',
    extraCost: 0,
    finishId: 'matte',
    jokerOnly: false,
  },
  foil: {
    id: 'foil',
    name: 'Foil',
    shortLabel: 'FOIL',
    effectEs: '+50 Chips al activarse',
    extraCost: 2,
    finishId: 'etched',
    jokerOnly: false,
  },
  holographic: {
    id: 'holographic',
    name: 'Holographic',
    shortLabel: 'HOLO',
    effectEs: '+10 Mult al activarse',
    extraCost: 3,
    finishId: 'holo',
    jokerOnly: false,
  },
  polychrome: {
    id: 'polychrome',
    name: 'Polychrome',
    shortLabel: 'POLY',
    effectEs: 'X1.5 Mult al activarse',
    extraCost: 5,
    finishId: 'starlight',
    jokerOnly: false,
  },
  negative: {
    id: 'negative',
    name: 'Negative',
    shortLabel: 'NEG',
    effectEs: '+1 espacio de Comodín equipado',
    extraCost: 5,
    finishId: 'ghost-rare',
    jokerOnly: true,
  },
  ablaze: {
    id: 'ablaze',
    name: 'En Llamas (Ablaze)',
    shortLabel: 'LLAMAS',
    effectEs: '+20 Chips y +3 Mult al activarse',
    extraCost: 3,
    finishId: 'thermochromic',
    jokerOnly: false,
  },
  lenticular: {
    id: 'lenticular',
    name: 'Lenticular (Secreta)',
    shortLabel: 'LENT',
    effectEs: 'No ocupa espacio de Comodín (+1 hueco) y reactiva 1 vez el Comodín justo a su derecha',
    extraCost: 6,
    finishId: 'lenticular',
    jokerOnly: true,
  },
  forjada: {
    id: 'forjada',
    name: 'Forjada (Traced)',
    shortLabel: 'FORJADA',
    effectEs: '+12 Chips y 1 de 2 prob. de reactivarse (1 de 3 en Comodines)',
    extraCost: 5,
    finishId: 'starlight',
    jokerOnly: false,
  },
};

export const BALATRO_CARD_MAP: Record<string, CardDefinition> = Object.fromEntries(
  BALATRO_CARDS.map((card) => [card.id, card])
);

export type Suit = 'Spades' | 'Hearts' | 'Clubs' | 'Diamonds';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export type PokerHandName =
  | 'High Card'
  | 'Pair'
  | 'Two Pair'
  | 'Three of a Kind'
  | 'Straight'
  | 'Flush'
  | 'Full House'
  | 'Four of a Kind'
  | 'Straight Flush'
  | 'Royal Flush'
  | 'Five of a Kind'
  | 'Flush House'
  | 'Flush Five';

export interface PokerHandSpec {
  name: PokerHandName;
  baseChips: number;
  baseMult: number;
  planetId: PlanetId;
  levelChips: number;
  levelMult: number;
  exampleCards: string;
  isSecret?: boolean;
}

export const POKER_HAND_ORDER: PokerHandName[] = [
  'Royal Flush',
  'Straight Flush',
  'Four of a Kind',
  'Full House',
  'Flush',
  'Straight',
  'Three of a Kind',
  'Two Pair',
  'Pair',
  'High Card',
  'Five of a Kind',
  'Flush House',
  'Flush Five',
];

export type PlanetId =
  | 'pluto'
  | 'mercury'
  | 'uranus'
  | 'venus'
  | 'saturn'
  | 'jupiter'
  | 'earth'
  | 'mars'
  | 'neptune'
  | 'planet-x'
  | 'ceres'
  | 'eris';

export const POKER_HAND_SPECS: Record<PokerHandName, PokerHandSpec> = {
  'Flush Five': {
    name: 'Flush Five',
    baseChips: 160,
    baseMult: 16,
    planetId: 'eris',
    levelChips: 50,
    levelMult: 3,
    exampleCards: 'A♠ A♠ A♠ A♠ A♠',
    isSecret: true,
  },
  'Flush House': {
    name: 'Flush House',
    baseChips: 140,
    baseMult: 14,
    planetId: 'ceres',
    levelChips: 40,
    levelMult: 4,
    exampleCards: 'K♥ K♥ K♥ 7♥ 7♥',
    isSecret: true,
  },
  'Five of a Kind': {
    name: 'Five of a Kind',
    baseChips: 120,
    baseMult: 12,
    planetId: 'planet-x',
    levelChips: 35,
    levelMult: 3,
    exampleCards: 'A♠ A♥ A♣ A♦ A♠',
    isSecret: true,
  },
  'Royal Flush': {
    name: 'Royal Flush',
    baseChips: 100,
    baseMult: 8,
    planetId: 'neptune',
    levelChips: 40,
    levelMult: 4,
    exampleCards: 'A♠ K♠ Q♠ J♠ 10♠',
  },
  'Straight Flush': {
    name: 'Straight Flush',
    baseChips: 100,
    baseMult: 8,
    planetId: 'neptune',
    levelChips: 40,
    levelMult: 4,
    exampleCards: '9♥ 8♥ 7♥ 6♥ 5♥',
  },
  'Four of a Kind': {
    name: 'Four of a Kind',
    baseChips: 60,
    baseMult: 7,
    planetId: 'mars',
    levelChips: 30,
    levelMult: 3,
    exampleCards: 'Q♠ Q♥ Q♣ Q♦',
  },
  'Full House': {
    name: 'Full House',
    baseChips: 40,
    baseMult: 4,
    planetId: 'earth',
    levelChips: 25,
    levelMult: 2,
    exampleCards: 'K♠ K♥ K♣ 7♦ 7♠',
  },
  Flush: {
    name: 'Flush',
    baseChips: 35,
    baseMult: 4,
    planetId: 'jupiter',
    levelChips: 15,
    levelMult: 2,
    exampleCards: 'A♦ J♦ 8♦ 5♦ 2♦',
  },
  Straight: {
    name: 'Straight',
    baseChips: 30,
    baseMult: 4,
    planetId: 'saturn',
    levelChips: 30,
    levelMult: 3,
    exampleCards: '10♠ 9♥ 8♣ 7♦ 6♠',
  },
  'Three of a Kind': {
    name: 'Three of a Kind',
    baseChips: 30,
    baseMult: 3,
    planetId: 'venus',
    levelChips: 20,
    levelMult: 2,
    exampleCards: '8♠ 8♥ 8♦',
  },
  'Two Pair': {
    name: 'Two Pair',
    baseChips: 20,
    baseMult: 2,
    planetId: 'uranus',
    levelChips: 20,
    levelMult: 1,
    exampleCards: 'J♠ J♥ 4♣ 4♦',
  },
  Pair: {
    name: 'Pair',
    baseChips: 10,
    baseMult: 2,
    planetId: 'mercury',
    levelChips: 15,
    levelMult: 1,
    exampleCards: '9♠ 9♥',
  },
  'High Card': {
    name: 'High Card',
    baseChips: 5,
    baseMult: 1,
    planetId: 'pluto',
    levelChips: 10,
    levelMult: 1,
    exampleCards: 'A♠',
  },
};

/** Exact White-Stake Balatro Ante Base Chip Targets (Antes 1..8) */
export const ANTE_BASE_CHIPS: readonly number[] = [
  300, // Ante 1
  800, // Ante 2
  2800, // Ante 3
  6000, // Ante 4
  11000, // Ante 5
  20000, // Ante 6
  35000, // Ante 7
  50000, // Ante 8
];

/** Green Stake Ante Base Chip Targets (Antes 1..8) */
export const ANTE_BASE_CHIPS_GREEN: readonly number[] = [
  300, // Ante 1
  900, // Ante 2
  3200, // Ante 3
  8000, // Ante 4
  16000, // Ante 5
  30000, // Ante 6
  54000, // Ante 7
  80000, // Ante 8
];

/** Purple Stake Ante Base Chip Targets (Antes 1..8) */
export const ANTE_BASE_CHIPS_PURPLE: readonly number[] = [
  300, // Ante 1
  1000, // Ante 2
  4000, // Ante 3
  12000, // Ante 4
  25000, // Ante 5
  50000, // Ante 6
  90000, // Ante 7
  140000, // Ante 8
];

export interface PlanetCardSpec {
  id: PlanetId;
  name: string;
  handName: PokerHandName;
  chipsBonus: number;
  multBonus: number;
  cost: number;
  sellValue: number;
  imageUrl: string;
  secretHand?: PokerHandName;
}

export const PLANET_CARDS: PlanetCardSpec[] = [
  {
    id: 'pluto',
    name: 'Pluto',
    handName: 'High Card',
    chipsBonus: 10,
    multBonus: 1,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Pluto.png',
  },
  {
    id: 'mercury',
    name: 'Mercury',
    handName: 'Pair',
    chipsBonus: 15,
    multBonus: 1,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Mercury.png',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    handName: 'Two Pair',
    chipsBonus: 20,
    multBonus: 1,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Uranus.png',
  },
  {
    id: 'venus',
    name: 'Venus',
    handName: 'Three of a Kind',
    chipsBonus: 20,
    multBonus: 2,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Venus.png',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    handName: 'Straight',
    chipsBonus: 30,
    multBonus: 3,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Saturn.png',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    handName: 'Flush',
    chipsBonus: 15,
    multBonus: 2,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Jupiter.png',
  },
  {
    id: 'earth',
    name: 'Earth',
    handName: 'Full House',
    chipsBonus: 25,
    multBonus: 2,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Earth.png',
  },
  {
    id: 'mars',
    name: 'Mars',
    handName: 'Four of a Kind',
    chipsBonus: 30,
    multBonus: 3,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Mars.png',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    handName: 'Straight Flush',
    chipsBonus: 40,
    multBonus: 4,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Neptune.png',
  },
  {
    id: 'planet-x',
    name: 'Planet X',
    handName: 'Five of a Kind',
    chipsBonus: 35,
    multBonus: 3,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Planet_X.png',
    secretHand: 'Five of a Kind',
  },
  {
    id: 'ceres',
    name: 'Ceres',
    handName: 'Flush House',
    chipsBonus: 40,
    multBonus: 4,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Ceres.png',
    secretHand: 'Flush House',
  },
  {
    id: 'eris',
    name: 'Eris',
    handName: 'Flush Five',
    chipsBonus: 50,
    multBonus: 3,
    cost: 3,
    sellValue: 1,
    imageUrl: 'https://balatrowiki.org/images/Eris.png',
    secretHand: 'Flush Five',
  },
];

export const PLANET_MAP: Record<PlanetId, PlanetCardSpec> = Object.fromEntries(
  PLANET_CARDS.map((p) => [p.id, p])
) as Record<PlanetId, PlanetCardSpec>;

export type CardEnhancement =
  | 'none'
  | 'bonus'
  | 'mult'
  | 'wild'
  | 'glass'
  | 'steel'
  | 'stone'
  | 'gold'
  | 'lucky';

export interface EnhancementSpec {
  id: CardEnhancement;
  name: string;
  shortLabel: string;
  effectEs: string;
  accentHex: string;
}

export const ENHANCEMENT_SPECS: Record<CardEnhancement, EnhancementSpec> = {
  none: {
    id: 'none',
    name: 'Normal',
    shortLabel: '',
    effectEs: 'Sin mejora aplicada',
    accentHex: '#64748B',
  },
  bonus: {
    id: 'bonus',
    name: 'Bonus Card',
    shortLabel: '+30C',
    effectEs: '+30 Chips adicionales al puntuar.',
    accentHex: '#0284C7',
  },
  mult: {
    id: 'mult',
    name: 'Mult Card',
    shortLabel: '+4M',
    effectEs: '+4 Mult adicionales al puntuar.',
    accentHex: '#DC2626',
  },
  wild: {
    id: 'wild',
    name: 'Wild Card',
    shortLabel: 'WILD',
    effectEs: 'Cuenta como los 4 palos (♠ ♥ ♣ ♦) simultáneamente.',
    accentHex: '#10B981',
  },
  glass: {
    id: 'glass',
    name: 'Glass Card',
    shortLabel: 'X2M',
    effectEs: 'X2 Mult al puntuar; 1 entre 4 prob. de destruirse al resolverse.',
    accentHex: '#38BDF8',
  },
  steel: {
    id: 'steel',
    name: 'Steel Card',
    shortLabel: 'X1.5',
    effectEs: 'X1.5 Mult mientras permanece en tu mano al puntuar.',
    accentHex: '#94A3B8',
  },
  stone: {
    id: 'stone',
    name: 'Stone Card',
    shortLabel: 'STONE',
    effectEs: '+50 Chips, sin rango ni palo; siempre puntúa al jugarse.',
    accentHex: '#78716C',
  },
  gold: {
    id: 'gold',
    name: 'Gold Card',
    shortLabel: 'GOLD',
    effectEs: 'Otorga $3 al final de la ronda si permanece en tu mano.',
    accentHex: '#F59E0B',
  },
  lucky: {
    id: 'lucky',
    name: 'Lucky Card',
    shortLabel: 'LUCKY',
    effectEs: 'Al puntuar: 1/5 prob. +20 Mult y 1/15 prob. +$20.',
    accentHex: '#22C55E',
  },
};

export type CardSeal = 'none' | 'red' | 'blue' | 'gold' | 'purple' | 'command';

export interface SealSpec {
  id: CardSeal;
  name: string;
  shortLabel: string;
  effectEs: string;
  colorHex: string;
}

export const SEAL_SPECS: Record<CardSeal, SealSpec> = {
  none: {
    id: 'none',
    name: 'Sin sello',
    shortLabel: '',
    effectEs: 'Sin sello aplicado',
    colorHex: '#64748B',
  },
  red: {
    id: 'red',
    name: 'Red Seal',
    shortLabel: 'R',
    effectEs: 'Reactiva la carta 1 vez adicional (al puntuar y en mano).',
    colorHex: '#EF4444',
  },
  blue: {
    id: 'blue',
    name: 'Blue Seal',
    shortLabel: 'B',
    effectEs: 'Si queda en tu mano al ganar la ronda, crea el Planeta de tu última mano.',
    colorHex: '#3B82F6',
  },
  gold: {
    id: 'gold',
    name: 'Gold Seal',
    shortLabel: 'G',
    effectEs: 'Otorga $3 cada vez que esta carta se juega y puntúa.',
    colorHex: '#F59E0B',
  },
  purple: {
    id: 'purple',
    name: 'Purple Seal',
    shortLabel: 'P',
    effectEs: 'Crea 1 carta de Tarot aleatoria al ser descartada.',
    colorHex: '#A855F7',
  },
  command: {
    id: 'command',
    name: 'Sello de Mando',
    shortLabel: 'CMD',
    effectEs: 'Al puntuar: +15 Chips y X1.15 Mult. Con 0 Descartes restantes, crea 1 Planeta Negativo de tu mano.',
    colorHex: '#DC2626',
  },
};

export type TarotId =
  | 'the-fool'
  | 'the-magician'
  | 'the-high-priestess'
  | 'the-empress'
  | 'the-emperor'
  | 'the-hierophant'
  | 'the-lovers'
  | 'the-chariot'
  | 'justice'
  | 'the-hermit'
  | 'the-wheel-of-fortune'
  | 'strength'
  | 'the-hanged-man'
  | 'death'
  | 'temperance'
  | 'the-devil'
  | 'the-tower'
  | 'the-star'
  | 'the-moon'
  | 'the-sun'
  | 'judgement'
  | 'the-world';

export interface TarotCardSpec {
  id: TarotId;
  name: string;
  cost: number;
  sellValue: number;
  minSelect: number;
  maxSelect: number;
  descriptionEs: string;
  imageUrl: string;
}

export const TAROT_CARDS: TarotCardSpec[] = [
  {
    id: 'the-fool',
    name: 'The Fool',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea una copia de la última carta de Tarot o Planeta usada en esta partida (salvo The Fool).',
    imageUrl: 'https://balatrowiki.org/images/The_Fool.png',
  },
  {
    id: 'the-magician',
    name: 'The Magician',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 2,
    descriptionEs: 'Convierte hasta 2 cartas seleccionadas en Lucky Cards.',
    imageUrl: 'https://balatrowiki.org/images/The_Magician.png',
  },
  {
    id: 'the-high-priestess',
    name: 'The High Priestess',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea hasta 2 cartas de Planeta aleatorias (si tienes espacio en consumibles).',
    imageUrl: 'https://balatrowiki.org/images/The_High_Priestess.png',
  },
  {
    id: 'the-empress',
    name: 'The Empress',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 2,
    descriptionEs: 'Convierte hasta 2 cartas seleccionadas en Mult Cards (+4 Mult).',
    imageUrl: 'https://balatrowiki.org/images/The_Empress.png',
  },
  {
    id: 'the-emperor',
    name: 'The Emperor',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea hasta 2 cartas de Tarot aleatorias (si tienes espacio en consumibles).',
    imageUrl: 'https://balatrowiki.org/images/The_Emperor.png',
  },
  {
    id: 'the-hierophant',
    name: 'The Hierophant',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 2,
    descriptionEs: 'Convierte hasta 2 cartas seleccionadas en Bonus Cards (+30 Chips).',
    imageUrl: 'https://balatrowiki.org/images/The_Hierophant.png',
  },
  {
    id: 'the-lovers',
    name: 'The Lovers',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Convierte 1 carta seleccionada en Wild Card (todos los palos).',
    imageUrl: 'https://balatrowiki.org/images/The_Lovers.png',
  },
  {
    id: 'the-chariot',
    name: 'The Chariot',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Convierte 1 carta seleccionada en Steel Card (X1.5 Mult en mano).',
    imageUrl: 'https://balatrowiki.org/images/The_Chariot.png',
  },
  {
    id: 'justice',
    name: 'Justice',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Convierte 1 carta seleccionada en Glass Card (X2 Mult, 1/4 rotura).',
    imageUrl: 'https://balatrowiki.org/images/Justice.png',
  },
  {
    id: 'the-hermit',
    name: 'The Hermit',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Duplica tu dinero actual (máximo +$20).',
    imageUrl: 'https://balatrowiki.org/images/The_Hermit.png',
  },
  {
    id: 'the-wheel-of-fortune',
    name: 'The Wheel of Fortune',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: '1 de cada 4 probabilidades de añadir edición Foil, Holographic o Polychrome a un Comodín equipado sin edición.',
    imageUrl: 'https://balatrowiki.org/images/The_Wheel_of_Fortune.png',
  },
  {
    id: 'strength',
    name: 'Strength',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 2,
    descriptionEs: 'Sube en +1 el rango de hasta 2 cartas seleccionadas (ej. 10 → J, A → 2).',
    imageUrl: 'https://balatrowiki.org/images/Strength.png',
  },
  {
    id: 'the-hanged-man',
    name: 'The Hanged Man',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 2,
    descriptionEs: 'Destruye de forma permanente hasta 2 cartas seleccionadas de tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/The_Hanged_Man.png',
  },
  {
    id: 'death',
    name: 'Death',
    cost: 3,
    sellValue: 1,
    minSelect: 2,
    maxSelect: 2,
    descriptionEs: 'Selecciona 2 cartas: convierte la carta de la izquierda en una copia exacta de la derecha.',
    imageUrl: 'https://balatrowiki.org/images/Death.png',
  },
  {
    id: 'temperance',
    name: 'Temperance',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Otorga el valor de venta total de todos tus Comodines equipados (máx. $50).',
    imageUrl: 'https://balatrowiki.org/images/Temperance.png',
  },
  {
    id: 'the-devil',
    name: 'The Devil',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Convierte 1 carta seleccionada en Gold Card (+$3 en mano al ganar ronda).',
    imageUrl: 'https://balatrowiki.org/images/The_Devil.png',
  },
  {
    id: 'the-tower',
    name: 'The Tower',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Convierte 1 carta seleccionada en Stone Card (+50 Chips, sin rango ni palo).',
    imageUrl: 'https://balatrowiki.org/images/The_Tower.png',
  },
  {
    id: 'the-star',
    name: 'The Star',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 3,
    descriptionEs: 'Convierte hasta 3 cartas seleccionadas al palo Diamonds (♦).',
    imageUrl: 'https://balatrowiki.org/images/The_Star.png',
  },
  {
    id: 'the-moon',
    name: 'The Moon',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 3,
    descriptionEs: 'Convierte hasta 3 cartas seleccionadas al palo Clubs (♣).',
    imageUrl: 'https://balatrowiki.org/images/The_Moon.png',
  },
  {
    id: 'the-sun',
    name: 'The Sun',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 3,
    descriptionEs: 'Convierte hasta 3 cartas seleccionadas al palo Hearts (♥).',
    imageUrl: 'https://balatrowiki.org/images/The_Sun.png',
  },
  {
    id: 'judgement',
    name: 'Judgement',
    cost: 3,
    sellValue: 1,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea 1 Comodín aleatorio de tu colección descubierta (si hay espacio).',
    imageUrl: 'https://balatrowiki.org/images/Judgement.png',
  },
  {
    id: 'the-world',
    name: 'The World',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 3,
    descriptionEs: 'Convierte hasta 3 cartas seleccionadas al palo Spades (♠).',
    imageUrl: 'https://balatrowiki.org/images/The_World.png',
  },
];

export const TAROT_MAP: Record<TarotId, TarotCardSpec> = Object.fromEntries(
  TAROT_CARDS.map((t) => [t.id, t])
) as Record<TarotId, TarotCardSpec>;

export type SpectralId =
  | 'familiar'
  | 'grim'
  | 'incantation'
  | 'talisman'
  | 'aura'
  | 'wraith'
  | 'sigil'
  | 'ouija'
  | 'ectoplasm'
  | 'immolate'
  | 'ankh'
  | 'deja-vu'
  | 'hex'
  | 'trance'
  | 'medium'
  | 'cryptid'
  | 'the-soul'
  | 'black-hole';

export interface SpectralCardSpec {
  id: SpectralId;
  name: string;
  cost: number;
  sellValue: number;
  minSelect: number;
  maxSelect: number;
  rareOnly?: boolean;
  descriptionEs: string;
  imageUrl: string;
}

export const SPECTRAL_CARDS: SpectralCardSpec[] = [
  {
    id: 'familiar',
    name: 'Familiar',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Destruye 1 carta aleatoria de tu mano y añade 3 figuras (J, Q, K) mejoradas aleatorias.',
    imageUrl: 'https://balatrowiki.org/images/Familiar.png',
  },
  {
    id: 'grim',
    name: 'Grim',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Destruye 1 carta aleatoria de tu mano y añade 2 Ases mejorados aleatorios.',
    imageUrl: 'https://balatrowiki.org/images/Grim.png',
  },
  {
    id: 'incantation',
    name: 'Incantation',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Destruye 1 carta aleatoria de tu mano y añade 4 cartas numeradas (2–10) mejoradas aleatorias.',
    imageUrl: 'https://balatrowiki.org/images/Incantation.png',
  },
  {
    id: 'talisman',
    name: 'Talisman',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Aplica un Gold Seal (+$3 al puntuar) a 1 carta seleccionada de tu mano.',
    imageUrl: 'https://balatrowiki.org/images/Talisman.png',
  },
  {
    id: 'aura',
    name: 'Aura',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Añade edición Foil, Holographic o Polychrome a 1 carta seleccionada de tu mano.',
    imageUrl: 'https://balatrowiki.org/images/Aura.png',
  },
  {
    id: 'wraith',
    name: 'Wraith',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea un Comodín Rare aleatorio (de tus descubiertos) y deja tu dinero en $0.',
    imageUrl: 'https://balatrowiki.org/images/Wraith.png',
  },
  {
    id: 'sigil',
    name: 'Sigil',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Convierte todas las cartas de tu mano actual a un único palo aleatorio.',
    imageUrl: 'https://balatrowiki.org/images/Sigil.png',
  },
  {
    id: 'ouija',
    name: 'Ouija',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Convierte todas las cartas de tu mano actual a un único rango aleatorio (-1 tamaño de mano).',
    imageUrl: 'https://balatrowiki.org/images/Ouija.png',
  },
  {
    id: 'ectoplasm',
    name: 'Ectoplasm',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Añade Negative a un Comodín aleatorio sin edición (-1 tamaño de mano acumulativo).',
    imageUrl: 'https://balatrowiki.org/images/Ectoplasm.png',
  },
  {
    id: 'immolate',
    name: 'Immolate',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Destruye 5 cartas aleatorias de tu mano y otorga +$20.',
    imageUrl: 'https://balatrowiki.org/images/Immolate.png',
  },
  {
    id: 'ankh',
    name: 'Ankh',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Crea una copia de 1 Comodín aleatorio (sin Negative) y destruye los demás Comodines.',
    imageUrl: 'https://balatrowiki.org/images/Ankh.png',
  },
  {
    id: 'deja-vu',
    name: 'Deja Vu',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Aplica un Red Seal (+1 reactivación) a 1 carta seleccionada de tu mano.',
    imageUrl: 'https://balatrowiki.org/images/Deja_Vu.png',
  },
  {
    id: 'hex',
    name: 'Hex',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    descriptionEs: 'Añade Polychrome a 1 Comodín aleatorio y destruye todos los demás Comodines.',
    imageUrl: 'https://balatrowiki.org/images/Hex.png',
  },
  {
    id: 'trance',
    name: 'Trance',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Aplica un Blue Seal (Planeta al ganar ronda) a 1 carta seleccionada de tu mano.',
    imageUrl: 'https://balatrowiki.org/images/Trance.png',
  },
  {
    id: 'medium',
    name: 'Medium',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Aplica un Purple Seal (Tarot al descartar) a 1 carta seleccionada de tu mano.',
    imageUrl: 'https://balatrowiki.org/images/Medium.png',
  },
  {
    id: 'cryptid',
    name: 'Cryptid',
    cost: 4,
    sellValue: 2,
    minSelect: 1,
    maxSelect: 1,
    descriptionEs: 'Crea 2 copias exactas de 1 carta seleccionada en tu mano y baraja.',
    imageUrl: 'https://balatrowiki.org/images/Cryptid.png',
  },
  {
    id: 'the-soul',
    name: 'The Soul',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    rareOnly: true,
    descriptionEs: 'Crea un Comodín Legendary aleatorio de tu colección descubierta.',
    imageUrl: 'https://balatrowiki.org/images/The_Soul.png',
  },
  {
    id: 'black-hole',
    name: 'Black Hole',
    cost: 4,
    sellValue: 2,
    minSelect: 0,
    maxSelect: 0,
    rareOnly: true,
    descriptionEs: 'Sube +1 nivel todas las manos de póker de la partida.',
    imageUrl: 'https://balatrowiki.org/images/Black_Hole.png',
  },
];

export const SPECTRAL_MAP: Record<SpectralId, SpectralCardSpec> = Object.fromEntries(
  SPECTRAL_CARDS.map((s) => [s.id, s])
) as Record<SpectralId, SpectralCardSpec>;

export type VoucherId =
  | 'overstock'
  | 'overstock-plus'
  | 'clearance-sale'
  | 'liquidation'
  | 'hone'
  | 'glow-up'
  | 'reroll-surplus'
  | 'reroll-glut'
  | 'crystal-ball'
  | 'omen-globe'
  | 'telescope'
  | 'observatory'
  | 'grabber'
  | 'nacho-tong'
  | 'wasteful'
  | 'recyclomancy'
  | 'tarot-merchant'
  | 'tarot-tycoon'
  | 'planet-merchant'
  | 'planet-tycoon'
  | 'seed-money'
  | 'money-tree'
  | 'blank'
  | 'antimatter'
  | 'magic-trick'
  | 'illusion'
  | 'hieroglyph'
  | 'petroglyph'
  | 'directors-cut'
  | 'retcon'
  | 'paint-brush'
  | 'palette';

export interface VoucherSpec {
  id: VoucherId;
  name: string;
  tier: 1 | 2;
  requires?: VoucherId;
  cost: number;
  descriptionEs: string;
  imageUrl: string;
}

export const VOUCHERS: VoucherSpec[] = [
  {
    id: 'overstock',
    name: 'Overstock',
    tier: 1,
    cost: 10,
    descriptionEs: '+1 espacio de cartas disponible en la tienda (de 2 a 3).',
    imageUrl: 'https://balatrowiki.org/images/Overstock.png',
  },
  {
    id: 'overstock-plus',
    name: 'Overstock Plus',
    tier: 2,
    requires: 'overstock',
    cost: 10,
    descriptionEs: '+1 espacio adicional de cartas disponible en la tienda (hasta 4).',
    imageUrl: 'https://balatrowiki.org/images/Overstock_Plus.png',
  },
  {
    id: 'clearance-sale',
    name: 'Clearance Sale',
    tier: 1,
    cost: 10,
    descriptionEs: 'Todas las cartas, sobres y vales cuestan un 25% menos.',
    imageUrl: 'https://balatrowiki.org/images/Clearance_Sale.png',
  },
  {
    id: 'liquidation',
    name: 'Liquidation',
    tier: 2,
    requires: 'clearance-sale',
    cost: 10,
    descriptionEs: 'Todas las cartas, sobres y vales cuestan un 50% menos.',
    imageUrl: 'https://balatrowiki.org/images/Liquidation.png',
  },
  {
    id: 'hone',
    name: 'Hone',
    tier: 1,
    cost: 10,
    descriptionEs: 'Las cartas Foil, Holographic y Polychrome aparecen 2× más seguido.',
    imageUrl: 'https://balatrowiki.org/images/Hone.png',
  },
  {
    id: 'glow-up',
    name: 'Glow Up',
    tier: 2,
    requires: 'hone',
    cost: 10,
    descriptionEs: 'Las cartas Foil, Holographic y Polychrome aparecen 4× más seguido.',
    imageUrl: 'https://balatrowiki.org/images/Glow_Up.png',
  },
  {
    id: 'reroll-surplus',
    name: 'Reroll Surplus',
    tier: 1,
    cost: 10,
    descriptionEs: 'Los Rerolls de la tienda cuestan $2 menos ($3 base).',
    imageUrl: 'https://balatrowiki.org/images/Reroll_Surplus.png',
  },
  {
    id: 'reroll-glut',
    name: 'Reroll Glut',
    tier: 2,
    requires: 'reroll-surplus',
    cost: 10,
    descriptionEs: 'Los Rerolls de la tienda cuestan $2 adicionales menos ($1 base).',
    imageUrl: 'https://balatrowiki.org/images/Reroll_Glut.png',
  },
  {
    id: 'crystal-ball',
    name: 'Crystal Ball',
    tier: 1,
    cost: 10,
    descriptionEs: '+1 espacio de consumibles (de 2 a 3).',
    imageUrl: 'https://balatrowiki.org/images/Crystal_Ball.png',
  },
  {
    id: 'omen-globe',
    name: 'Omen Globe',
    tier: 2,
    requires: 'crystal-ball',
    cost: 10,
    descriptionEs: 'Las cartas Espectrales pueden aparecer dentro de Arcana Packs.',
    imageUrl: 'https://balatrowiki.org/images/Omen_Globe.png',
  },
  {
    id: 'telescope',
    name: 'Telescope',
    tier: 1,
    cost: 10,
    descriptionEs: 'Los Celestial Packs incluyen siempre la carta de Planeta de tu mano más jugada.',
    imageUrl: 'https://balatrowiki.org/images/Telescope.png',
  },
  {
    id: 'observatory',
    name: 'Observatory',
    tier: 2,
    requires: 'telescope',
    cost: 10,
    descriptionEs: 'Las cartas de Planeta guardadas en consumibles otorgan X1.5 Mult al jugar su mano.',
    imageUrl: 'https://balatrowiki.org/images/Observatory.png',
  },
  {
    id: 'grabber',
    name: 'Grabber',
    tier: 1,
    cost: 10,
    descriptionEs: 'Gana +1 Mano por ronda de forma permanente.',
    imageUrl: 'https://balatrowiki.org/images/Grabber.png',
  },
  {
    id: 'nacho-tong',
    name: 'Nacho Tong',
    tier: 2,
    requires: 'grabber',
    cost: 10,
    descriptionEs: 'Gana +1 Mano adicional por ronda de forma permanente.',
    imageUrl: 'https://balatrowiki.org/images/Nacho_Tong.png',
  },
  {
    id: 'wasteful',
    name: 'Wasteful',
    tier: 1,
    cost: 10,
    descriptionEs: 'Gana +1 Descarte por ronda de forma permanente.',
    imageUrl: 'https://balatrowiki.org/images/Wasteful.png',
  },
  {
    id: 'recyclomancy',
    name: 'Recyclomancy',
    tier: 2,
    requires: 'wasteful',
    cost: 10,
    descriptionEs: 'Gana +1 Descarte adicional por ronda de forma permanente.',
    imageUrl: 'https://balatrowiki.org/images/Recyclomancy.png',
  },
  {
    id: 'tarot-merchant',
    name: 'Tarot Merchant',
    tier: 1,
    cost: 10,
    descriptionEs: 'Las cartas de Tarot aparecen 2× más seguido en la tienda.',
    imageUrl: 'https://balatrowiki.org/images/Tarot_Merchant.png',
  },
  {
    id: 'tarot-tycoon',
    name: 'Tarot Tycoon',
    tier: 2,
    requires: 'tarot-merchant',
    cost: 10,
    descriptionEs: 'Las cartas de Tarot aparecen 4× más seguido en la tienda.',
    imageUrl: 'https://balatrowiki.org/images/Tarot_Tycoon.png',
  },
  {
    id: 'planet-merchant',
    name: 'Planet Merchant',
    tier: 1,
    cost: 10,
    descriptionEs: 'Las cartas de Planeta aparecen 2× más seguido en la tienda.',
    imageUrl: 'https://balatrowiki.org/images/Planet_Merchant.png',
  },
  {
    id: 'planet-tycoon',
    name: 'Planet Tycoon',
    tier: 2,
    requires: 'planet-merchant',
    cost: 10,
    descriptionEs: 'Las cartas de Planeta aparecen 4× más seguido en la tienda.',
    imageUrl: 'https://balatrowiki.org/images/Planet_Tycoon.png',
  },
  {
    id: 'seed-money',
    name: 'Seed Money',
    tier: 1,
    cost: 10,
    descriptionEs: 'Sube el límite de interés por ronda a $10 (con $50+).',
    imageUrl: 'https://balatrowiki.org/images/Seed_Money.png',
  },
  {
    id: 'money-tree',
    name: 'Money Tree',
    tier: 2,
    requires: 'seed-money',
    cost: 10,
    descriptionEs: 'Sube el límite de interés por ronda a $20 (con $100+).',
    imageUrl: 'https://balatrowiki.org/images/Money_Tree.png',
  },
  {
    id: 'blank',
    name: 'Blank',
    tier: 1,
    cost: 10,
    descriptionEs: '¿No hace nada...? Desbloquea el camino hacia Antimatter.',
    imageUrl: 'https://balatrowiki.org/images/Blank.png',
  },
  {
    id: 'antimatter',
    name: 'Antimatter',
    tier: 2,
    requires: 'blank',
    cost: 10,
    descriptionEs: '+1 espacio permanente de Comodín equipado.',
    imageUrl: 'https://balatrowiki.org/images/Antimatter.png',
  },
  {
    id: 'magic-trick',
    name: 'Magic Trick',
    tier: 1,
    cost: 10,
    descriptionEs: 'Permite que aparezcan cartas de juego en los espacios superiores de la tienda.',
    imageUrl: 'https://balatrowiki.org/images/Magic_Trick.png',
  },
  {
    id: 'illusion',
    name: 'Illusion',
    tier: 2,
    requires: 'magic-trick',
    cost: 10,
    descriptionEs: 'Las cartas de juego de la tienda pueden venir con Mejoras, Ediciones y Sellos.',
    imageUrl: 'https://balatrowiki.org/images/Illusion.png',
  },
  {
    id: 'hieroglyph',
    name: 'Hieroglyph',
    tier: 1,
    cost: 10,
    descriptionEs: '-1 Ante en la partida actual, pero -1 Mano por ronda.',
    imageUrl: 'https://balatrowiki.org/images/Hieroglyph.png',
  },
  {
    id: 'petroglyph',
    name: 'Petroglyph',
    tier: 2,
    requires: 'hieroglyph',
    cost: 10,
    descriptionEs: '-1 Ante adicional en la partida actual, pero -1 Descarte por ronda.',
    imageUrl: 'https://balatrowiki.org/images/Petroglyph.png',
  },
  {
    id: 'directors-cut',
    name: "Director's Cut",
    tier: 1,
    cost: 10,
    descriptionEs: 'Permite cambiar la Boss Blind actual 1 vez por Ante por $10.',
    imageUrl: 'https://balatrowiki.org/images/Director%27s_Cut.png',
  },
  {
    id: 'retcon',
    name: 'Retcon',
    tier: 2,
    requires: 'directors-cut',
    cost: 10,
    descriptionEs: 'Permite cambiar la Boss Blind ilimitadas veces por $10.',
    imageUrl: 'https://balatrowiki.org/images/Retcon.png',
  },
  {
    id: 'paint-brush',
    name: 'Paint Brush',
    tier: 1,
    cost: 10,
    descriptionEs: '+1 tamaño de mano permanente.',
    imageUrl: 'https://balatrowiki.org/images/Paint_Brush.png',
  },
  {
    id: 'palette',
    name: 'Palette',
    tier: 2,
    requires: 'paint-brush',
    cost: 10,
    descriptionEs: '+1 tamaño de mano adicional permanente.',
    imageUrl: 'https://balatrowiki.org/images/Palette.png',
  },
];

export const VOUCHER_MAP: Record<VoucherId, VoucherSpec> = Object.fromEntries(
  VOUCHERS.map((v) => [v.id, v])
) as Record<VoucherId, VoucherSpec>;

export type BoosterPackId =
  | 'arcana-normal'
  | 'arcana-jumbo'
  | 'arcana-mega'
  | 'celestial-normal'
  | 'celestial-jumbo'
  | 'celestial-mega'
  | 'standard-normal'
  | 'standard-jumbo'
  | 'standard-mega'
  | 'buffoon-normal'
  | 'buffoon-jumbo'
  | 'buffoon-mega'
  | 'spectral-normal'
  | 'spectral-jumbo'
  | 'spectral-mega'
  | 'umamusume-normal'
  | 'umamusume-jumbo'
  | 'umamusume-mega'
  | 'warframe-normal'
  | 'warframe-jumbo'
  | 'warframe-mega'
  | 'honkai-normal'
  | 'honkai-jumbo'
  | 'honkai-mega'
  | 'fate-ubw-normal'
  | 'fate-ubw-jumbo'
  | 'fate-ubw-mega'
  | 'folio-normal'
  | 'folio-jumbo'
  | 'folio-mega';

export type BoosterPackKind = 'buffoon' | 'celestial' | 'arcana' | 'standard' | 'spectral' | 'umamusume' | 'warframe' | 'honkai' | 'fate-ubw' | 'folio';

export interface BoosterPackSpec {
  id: BoosterPackId;
  kind: BoosterPackKind;
  name: string;
  cost: number;
  optionCount: number;
  pickCount: number;
  shopWeight: number;
  descriptionEs: string;
  imageUrl: string;
}

export const BOOSTER_PACK_SPECS: BoosterPackSpec[] = [
  {
    id: 'arcana-normal',
    kind: 'arcana',
    name: 'Arcana Pack',
    cost: 4,
    optionCount: 3,
    pickCount: 1,
    shopWeight: 4,
    descriptionEs: 'Elige 1 de entre 3 cartas de Tarot y úsala al instante.',
    imageUrl: 'https://balatrowiki.org/images/Arcana_Normal_1.png',
  },
  {
    id: 'arcana-jumbo',
    kind: 'arcana',
    name: 'Jumbo Arcana Pack',
    cost: 6,
    optionCount: 5,
    pickCount: 1,
    shopWeight: 2,
    descriptionEs: 'Elige 1 de entre 5 cartas de Tarot para moldear tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/Arcana_Jumbo_1.png',
  },
  {
    id: 'arcana-mega',
    kind: 'arcana',
    name: 'Mega Arcana Pack',
    cost: 8,
    optionCount: 5,
    pickCount: 2,
    shopWeight: 0.5,
    descriptionEs: 'Elige hasta 2 de entre 5 cartas de Tarot para moldear tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/Arcana_Mega_1.png',
  },
  {
    id: 'celestial-normal',
    kind: 'celestial',
    name: 'Celestial Pack',
    cost: 4,
    optionCount: 3,
    pickCount: 1,
    shopWeight: 4,
    descriptionEs: 'Elige 1 de entre 3 cartas de Planeta para subir una mano.',
    imageUrl: 'https://balatrowiki.org/images/Celestial_Normal_1.png',
  },
  {
    id: 'celestial-jumbo',
    kind: 'celestial',
    name: 'Jumbo Celestial Pack',
    cost: 6,
    optionCount: 5,
    pickCount: 1,
    shopWeight: 2,
    descriptionEs: 'Elige 1 de entre 5 cartas de Planeta para subir una mano.',
    imageUrl: 'https://balatrowiki.org/images/Celestial_Jumbo_1.png',
  },
  {
    id: 'celestial-mega',
    kind: 'celestial',
    name: 'Mega Celestial Pack',
    cost: 8,
    optionCount: 5,
    pickCount: 2,
    shopWeight: 0.5,
    descriptionEs: 'Elige hasta 2 de entre 5 cartas de Planeta para subir tus manos.',
    imageUrl: 'https://balatrowiki.org/images/Celestial_Mega_1.png',
  },
  {
    id: 'standard-normal',
    kind: 'standard',
    name: 'Standard Pack',
    cost: 4,
    optionCount: 3,
    pickCount: 1,
    shopWeight: 4,
    descriptionEs: 'Elige 1 de entre 3 cartas de juego (pueden incluir Mejoras, Ediciones o Sellos).',
    imageUrl: 'https://balatrowiki.org/images/Standard_Normal_1.png',
  },
  {
    id: 'standard-jumbo',
    kind: 'standard',
    name: 'Jumbo Standard Pack',
    cost: 6,
    optionCount: 5,
    pickCount: 1,
    shopWeight: 2,
    descriptionEs: 'Elige 1 de entre 5 cartas de juego para añadir a tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/Standard_Jumbo_1.png',
  },
  {
    id: 'standard-mega',
    kind: 'standard',
    name: 'Mega Standard Pack',
    cost: 8,
    optionCount: 5,
    pickCount: 2,
    shopWeight: 0.5,
    descriptionEs: 'Elige hasta 2 de entre 5 cartas de juego para añadir a tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/Standard_Mega_1.png',
  },
  {
    id: 'buffoon-normal',
    kind: 'buffoon',
    name: 'Buffoon Pack',
    cost: 4,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 1.2,
    descriptionEs: 'Elige 1 de entre 2 Comodines de tu colección descubierta.',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Normal_1.png',
  },
  {
    id: 'buffoon-jumbo',
    kind: 'buffoon',
    name: 'Jumbo Buffoon Pack',
    cost: 6,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.6,
    descriptionEs: 'Elige 1 de entre 4 Comodines de tu colección descubierta.',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Jumbo_1.png',
  },
  {
    id: 'buffoon-mega',
    kind: 'buffoon',
    name: 'Mega Buffoon Pack',
    cost: 8,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.15,
    descriptionEs: 'Elige hasta 2 de entre 4 Comodines de tu colección descubierta.',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Mega_1.png',
  },
  {
    id: 'spectral-normal',
    kind: 'spectral',
    name: 'Spectral Pack',
    cost: 4,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 0.6,
    descriptionEs: 'Elige 1 de entre 2 Cartas Espectrales de alto impacto.',
    imageUrl: 'https://balatrowiki.org/images/Spectral_Normal_1.png',
  },
  {
    id: 'spectral-jumbo',
    kind: 'spectral',
    name: 'Jumbo Spectral Pack',
    cost: 6,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.3,
    descriptionEs: 'Elige 1 de entre 4 Cartas Espectrales para transformar la partida.',
    imageUrl: 'https://balatrowiki.org/images/Spectral_Jumbo_1.png',
  },
  {
    id: 'spectral-mega',
    kind: 'spectral',
    name: 'Mega Spectral Pack',
    cost: 8,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.07,
    descriptionEs: 'Elige hasta 2 de entre 4 Cartas Espectrales para transformar la partida.',
    imageUrl: 'https://balatrowiki.org/images/Spectral_Mega_1.png',
  },
  {
    id: 'umamusume-normal',
    kind: 'umamusume',
    name: 'Umamusume Pack',
    cost: 5,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 1.5,
    descriptionEs: 'Elige 1 de entre 2 corredoras Umamusume desbloqueadas en Folio como Comodín (con Ediciones posibles).',
    imageUrl: UMAMUSUME_PACK_ART.normal,
  },
  {
    id: 'umamusume-jumbo',
    kind: 'umamusume',
    name: 'Jumbo Umamusume Pack',
    cost: 7,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.75,
    descriptionEs: 'Elige 1 de entre 4 corredoras Umamusume desbloqueadas en Folio como Comodín.',
    imageUrl: UMAMUSUME_PACK_ART.jumbo,
  },
  {
    id: 'umamusume-mega',
    kind: 'umamusume',
    name: 'Mega Umamusume Pack',
    cost: 9,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.22,
    descriptionEs: 'Elige hasta 2 de entre 4 corredoras Umamusume desbloqueadas en Folio como Comodines.',
    imageUrl: UMAMUSUME_PACK_ART.mega,
  },
  {
    id: 'warframe-normal',
    kind: 'warframe',
    name: 'Warframe Pack',
    cost: 5,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 1.5,
    descriptionEs: 'Elige 1 de entre 2 cartas Warframe desbloqueadas en Folio como Comodín (Primes raros siempre traen Edición).',
    imageUrl: WARFRAME_PACK_ART.normal,
  },
  {
    id: 'warframe-jumbo',
    kind: 'warframe',
    name: 'Jumbo Warframe Pack',
    cost: 7,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.75,
    descriptionEs: 'Elige 1 de entre 4 cartas Warframe desbloqueadas en Folio como Comodín.',
    imageUrl: WARFRAME_PACK_ART.jumbo,
  },
  {
    id: 'warframe-mega',
    kind: 'warframe',
    name: 'Mega Warframe Pack',
    cost: 9,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.22,
    descriptionEs: 'Elige hasta 2 de entre 4 cartas Warframe desbloqueadas en Folio como Comodines.',
    imageUrl: WARFRAME_PACK_ART.mega,
  },
  {
    id: 'honkai-normal',
    kind: 'honkai',
    name: 'Star Rail Pack',
    cost: 5,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 1.5,
    descriptionEs: 'Elige 1 de entre 2 personajes Honkai: Star Rail desbloqueados en Folio como Comodín (sorpresa Lenticular rara).',
    imageUrl: HONKAI_PACK_ART.normal,
  },
  {
    id: 'honkai-jumbo',
    kind: 'honkai',
    name: 'Jumbo Star Rail Pack',
    cost: 7,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.75,
    descriptionEs: 'Elige 1 de entre 4 personajes Honkai: Star Rail desbloqueados en Folio como Comodín.',
    imageUrl: HONKAI_PACK_ART.jumbo,
  },
  {
    id: 'honkai-mega',
    kind: 'honkai',
    name: 'Mega Star Rail Pack',
    cost: 9,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.22,
    descriptionEs: 'Elige hasta 2 de entre 4 personajes Honkai: Star Rail desbloqueados en Folio como Comodines.',
    imageUrl: HONKAI_PACK_ART.mega,
  },
  {
    id: 'fate-ubw-normal',
    kind: 'fate-ubw',
    name: 'Fate: UBW Pack',
    cost: 5,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 1.5,
    descriptionEs: 'Elige 1 de entre 2 cartas de Fate: UBW desbloqueadas en Folio como Comodín (rara aparición Legendaria).',
    imageUrl: FATE_UBW_PACK_ART.normal,
  },
  {
    id: 'fate-ubw-jumbo',
    kind: 'fate-ubw',
    name: 'Jumbo Fate: UBW Pack',
    cost: 7,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 0.75,
    descriptionEs: 'Elige 1 de entre 4 cartas de Fate: UBW desbloqueadas en Folio como Comodín.',
    imageUrl: FATE_UBW_PACK_ART.jumbo,
  },
  {
    id: 'fate-ubw-mega',
    kind: 'fate-ubw',
    name: 'Mega Fate: UBW Pack',
    cost: 9,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.22,
    descriptionEs: 'Elige hasta 2 de entre 4 cartas de Fate: UBW desbloqueadas en Folio como Comodines.',
    imageUrl: FATE_UBW_PACK_ART.mega,
  },
  {
    id: 'folio-normal',
    kind: 'folio',
    name: 'Folio Pack',
    cost: 5,
    optionCount: 2,
    pickCount: 1,
    shopWeight: 2.0,
    descriptionEs: 'Elige 1 de entre 2 Comodines del Modo Folio (Umamusume, Warframe, HSR o Fate: UBW) que hayas desbloqueado.',
    imageUrl: FOLIO_PACK_ART.normal,
  },
  {
    id: 'folio-jumbo',
    kind: 'folio',
    name: 'Jumbo Folio Pack',
    cost: 7,
    optionCount: 4,
    pickCount: 1,
    shopWeight: 1.0,
    descriptionEs: 'Elige 1 de entre 4 Comodines del Modo Folio (Umamusume, Warframe, HSR o Fate: UBW) que hayas desbloqueado.',
    imageUrl: FOLIO_PACK_ART.jumbo,
  },
  {
    id: 'folio-mega',
    kind: 'folio',
    name: 'Mega Folio Pack',
    cost: 9,
    optionCount: 4,
    pickCount: 2,
    shopWeight: 0.3,
    descriptionEs: 'Elige hasta 2 de entre 4 Comodines del Modo Folio (Umamusume, Warframe, HSR o Fate: UBW) que hayas desbloqueado.',
    imageUrl: FOLIO_PACK_ART.mega,
  },
];

export const BOOSTER_PACK_MAP: Record<BoosterPackId, BoosterPackSpec> = Object.fromEntries(
  BOOSTER_PACK_SPECS.map((b) => [b.id, b])
) as Record<BoosterPackId, BoosterPackSpec>;

export type BossBlindId =
  | 'the-hook'
  | 'the-ox'
  | 'the-house'
  | 'the-wall'
  | 'the-wheel'
  | 'the-arm'
  | 'the-club'
  | 'the-fish'
  | 'the-psychic'
  | 'the-goad'
  | 'the-water'
  | 'the-window'
  | 'the-manacle'
  | 'the-eye'
  | 'the-mouth'
  | 'the-plant'
  | 'the-serpent'
  | 'the-pillar'
  | 'the-needle'
  | 'the-head'
  | 'the-tooth'
  | 'the-flint'
  | 'the-mark'
  | 'amber-acorn'
  | 'verdant-leaf'
  | 'violet-vessel'
  | 'crimson-heart'
  | 'cerulean-bell';

export interface BossBlindSpec {
  id: BossBlindId;
  name: string;
  minAnte: number;
  isShowdown: boolean;
  scoreMultiplier: number;
  reward: number;
  accentHex: string;
  descriptionEs: string;
  iconUrl: string;
}

export const SMALL_BLIND_ICON_URL = 'https://balatrowiki.org/images/Small_Blind.png';
export const BIG_BLIND_ICON_URL = 'https://balatrowiki.org/images/Big_Blind.png';

export const BOSS_BLINDS: BossBlindSpec[] = [
  {
    id: 'the-hook',
    name: 'The Hook',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#A84024',
    descriptionEs: 'Descarta 2 cartas aleatorias de tu mano después de cada jugada.',
    iconUrl: 'https://balatrowiki.org/images/The_Hook.png',
  },
  {
    id: 'the-club',
    name: 'The Club',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#64748B',
    descriptionEs: 'Todas las cartas de palo Clubs (♣) quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Club.png',
  },
  {
    id: 'the-goad',
    name: 'The Goad',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#818CF8',
    descriptionEs: 'Todas las cartas de palo Spades (♠) quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Goad.png',
  },
  {
    id: 'the-window',
    name: 'The Window',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#94A3B8',
    descriptionEs: 'Todas las cartas de palo Diamonds (♦) quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Window.png',
  },
  {
    id: 'the-head',
    name: 'The Head',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#9333EA',
    descriptionEs: 'Todas las cartas de palo Hearts (♥) quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Head.png',
  },
  {
    id: 'the-psychic',
    name: 'The Psychic',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#D97706',
    descriptionEs: 'Debes jugar exactamente 5 cartas en cada mano (menos cartas no puntúan).',
    iconUrl: 'https://balatrowiki.org/images/The_Psychic.png',
  },
  {
    id: 'the-water',
    name: 'The Water',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#0EA5E9',
    descriptionEs: 'Empiezas la ronda con 0 Descartes.',
    iconUrl: 'https://balatrowiki.org/images/The_Water.png',
  },
  {
    id: 'the-manacle',
    name: 'The Manacle',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#475569',
    descriptionEs: '-1 al tamaño de mano durante la ronda.',
    iconUrl: 'https://balatrowiki.org/images/The_Manacle.png',
  },
  {
    id: 'the-pillar',
    name: 'The Pillar',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#92400E',
    descriptionEs: 'Las cartas jugadas anteriormente en este Ante quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Pillar.png',
  },
  {
    id: 'the-house',
    name: 'The House',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#2563EB',
    descriptionEs: 'La primera mano robada aparece boca abajo.',
    iconUrl: 'https://balatrowiki.org/images/The_House.png',
  },
  {
    id: 'the-wheel',
    name: 'The Wheel',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#10B981',
    descriptionEs: '1 de cada 4 cartas se roba boca abajo.',
    iconUrl: 'https://balatrowiki.org/images/The_Wheel.png',
  },
  {
    id: 'the-fish',
    name: 'The Fish',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#0284C7',
    descriptionEs: 'Las cartas robadas tras cada jugada salen boca abajo.',
    iconUrl: 'https://balatrowiki.org/images/The_Fish.png',
  },
  {
    id: 'the-mark',
    name: 'The Mark',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#7C2D12',
    descriptionEs: 'Todas las cartas de figura (J, Q, K) salen boca abajo.',
    iconUrl: 'https://balatrowiki.org/images/The_Mark.png',
  },
  {
    id: 'the-arm',
    name: 'The Arm',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#4F46E5',
    descriptionEs: 'Reduce en 1 el nivel de la mano de póker jugada (mínimo nivel 1).',
    iconUrl: 'https://balatrowiki.org/images/The_Arm.png',
  },
  {
    id: 'the-flint',
    name: 'The Flint',
    minAnte: 1,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#EA580C',
    descriptionEs: 'Chips base y Mult base de la mano se reducen a la mitad.',
    iconUrl: 'https://balatrowiki.org/images/The_Flint.png',
  },
  {
    id: 'the-needle',
    name: 'The Needle',
    minAnte: 2,
    isShowdown: false,
    scoreMultiplier: 1,
    reward: 5,
    accentHex: '#15803D',
    descriptionEs: 'Juega solo 1 mano en toda la ronda (objetivo 1× base).',
    iconUrl: 'https://balatrowiki.org/images/The_Needle.png',
  },
  {
    id: 'the-wall',
    name: 'The Wall',
    minAnte: 2,
    isShowdown: false,
    scoreMultiplier: 4,
    reward: 5,
    accentHex: '#7E22CE',
    descriptionEs: 'Blind extragrande: objetivo de puntuación 4× base.',
    iconUrl: 'https://balatrowiki.org/images/The_Wall.png',
  },
  {
    id: 'the-eye',
    name: 'The Eye',
    minAnte: 2,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#2563EB',
    descriptionEs: 'No puedes repetir un tipo de mano ya jugado en esta ronda.',
    iconUrl: 'https://balatrowiki.org/images/The_Eye.png',
  },
  {
    id: 'the-mouth',
    name: 'The Mouth',
    minAnte: 2,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#BE185D',
    descriptionEs: 'Solo puedes jugar 1 único tipo de mano durante toda la ronda.',
    iconUrl: 'https://balatrowiki.org/images/The_Mouth.png',
  },
  {
    id: 'the-tooth',
    name: 'The Tooth',
    minAnte: 2,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#B91C1C',
    descriptionEs: 'Pierdes $1 por cada carta jugada.',
    iconUrl: 'https://balatrowiki.org/images/The_Tooth.png',
  },
  {
    id: 'the-plant',
    name: 'The Plant',
    minAnte: 4,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#047857',
    descriptionEs: 'Todas las cartas de figura (J, Q, K) quedan debilitadas.',
    iconUrl: 'https://balatrowiki.org/images/The_Plant.png',
  },
  {
    id: 'the-serpent',
    name: 'The Serpent',
    minAnte: 5,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#15803D',
    descriptionEs: 'Después de jugar o descartar, siempre robas exactamente 3 cartas.',
    iconUrl: 'https://balatrowiki.org/images/The_Serpent.png',
  },
  {
    id: 'the-ox',
    name: 'The Ox',
    minAnte: 6,
    isShowdown: false,
    scoreMultiplier: 2,
    reward: 5,
    accentHex: '#B45309',
    descriptionEs: 'Jugar tu mano más usada en la partida deja tu dinero a $0.',
    iconUrl: 'https://balatrowiki.org/images/The_Ox.png',
  },
  // Ante 8 Finisher / Showdown Boss Blinds
  {
    id: 'amber-acorn',
    name: 'Amber Acorn',
    minAnte: 8,
    isShowdown: true,
    scoreMultiplier: 2,
    reward: 8,
    accentHex: '#D97706',
    descriptionEs: 'Voltea boca abajo y baraja el orden de tus Comodines.',
    iconUrl: 'https://balatrowiki.org/images/Amber_Acorn.png',
  },
  {
    id: 'verdant-leaf',
    name: 'Verdant Leaf',
    minAnte: 8,
    isShowdown: true,
    scoreMultiplier: 2,
    reward: 8,
    accentHex: '#16A34A',
    descriptionEs: 'Todas las cartas están debilitadas hasta que vendas 1 Comodín.',
    iconUrl: 'https://balatrowiki.org/images/Verdant_Leaf.png',
  },
  {
    id: 'violet-vessel',
    name: 'Violet Vessel',
    minAnte: 8,
    isShowdown: true,
    scoreMultiplier: 6,
    reward: 8,
    accentHex: '#7C3AED',
    descriptionEs: 'Blind colosal de Showdown: objetivo 6× Chips base.',
    iconUrl: 'https://balatrowiki.org/images/Violet_Vessel.png',
  },
  {
    id: 'crimson-heart',
    name: 'Crimson Heart',
    minAnte: 8,
    isShowdown: true,
    scoreMultiplier: 2,
    reward: 8,
    accentHex: '#DC2626',
    descriptionEs: 'Deshabilita un Comodín aleatorio en cada mano jugada.',
    iconUrl: 'https://balatrowiki.org/images/Crimson_Heart.png',
  },
  {
    id: 'cerulean-bell',
    name: 'Cerulean Bell',
    minAnte: 8,
    isShowdown: true,
    scoreMultiplier: 2,
    reward: 8,
    accentHex: '#0284C7',
    descriptionEs: 'Fuerza a 1 carta de tu mano a permanecer siempre seleccionada.',
    iconUrl: 'https://balatrowiki.org/images/Cerulean_Bell.png',
  },
];

export const BOSS_BLIND_MAP: Record<BossBlindId, BossBlindSpec> = Object.fromEntries(
  BOSS_BLINDS.map((b) => [b.id, b])
) as Record<BossBlindId, BossBlindSpec>;

export type JokerEffectCategory =
  | '+Chips'
  | '+Mult'
  | 'XMult'
  | 'Mixto'
  | 'Economía'
  | 'Retrigger'
  | 'Regla';

export interface JokerSpec {
  id: string;
  number: number;
  name: string;
  rarity: BalatroJokerRarity;
  cost: number;
  sellValue: number;
  effectText: string;
  category: JokerEffectCategory;
  imageUrl: string;
  mvpNote?: string;
  isUmamusume?: boolean;
  isWarframe?: boolean;
  isHonkai?: boolean;
  isFateUbw?: boolean;
  isSecretSurprise?: boolean;
  isPrime?: boolean;
  baseWarframeId?: string;
}

const JOKER_MVP_NOTES: Record<string, string> = {
  'bal-094-diet-cola': 'Véndelo para crear una Double Tag gratuita en tu cola de Skip Tags.',
  'bal-114-throwback': 'Gana +X0.25 Mult por cada Blind omitida (Skip Blind) en esta partida.',
};

function parseJokerCost(lore: string, rarity: BalatroJokerRarity): number {
  const match = lore.match(/Coste en tienda:\s*\$(\d+)/i);
  if (match) return Math.max(1, Number(match[1]));
  if (rarity === 'Legendary') return 20;
  if (rarity === 'Rare') return 8;
  if (rarity === 'Uncommon') return 6;
  return 4;
}

function parseJokerEffectText(lore: string): string {
  const idx = lore.indexOf('Coste en tienda:');
  const descIdx = lore.indexOf('Desbloqueo original:');
  const cutIdx = idx !== -1 ? idx : descIdx;
  return (cutIdx !== -1 ? lore.slice(0, cutIdx) : lore).trim().replace(/\s+/g, ' ');
}

function inferJokerCategory(id: string, effectText: string): JokerEffectCategory {
  if (
    [
      'bal-019-mime',
      'bal-028-dusk',
      'bal-036-hack',
      'bal-102-seltzer',
      'bal-109-sock-and-buskin',
      'bal-115-hanging-chad',
    ].includes(id)
  ) {
    return 'Retrigger';
  }
  if (
    [
      'bal-018-four-fingers',
      'bal-020-credit-card',
      'bal-030-chaos-the-clown',
      'bal-037-pareidolia',
      'bal-045-space-joker',
      'bal-047-burglar',
      'bal-051-dna',
      'bal-052-splash',
      'bal-054-sixth-sense',
      'bal-059-superposition',
      'bal-066-s-ance',
      'bal-067-riff-raff',
      'bal-069-shortcut',
      'bal-071-vagabond',
      'bal-077-luchador',
      'bal-080-turtle-bean',
      'bal-085-hallucination',
      'bal-087-juggler',
      'bal-088-drunkard',
      'bal-107-mr-bones',
      'bal-111-troubadour',
      'bal-112-certificate',
      'bal-113-smeared-joker',
      'bal-121-showman',
      'bal-123-blueprint',
      'bal-125-merry-andy',
      'bal-126-oops-all-6s',
      'bal-137-invisible-joker',
      'bal-138-brainstorm',
      'bal-142-cartomancer',
      'bal-143-astronomer',
      'bal-144-burnt-joker',
      'bal-149-chicot',
      'bal-150-perkeo',
    ].includes(id)
  ) {
    return 'Regla';
  }
  if (/X\d+(?:\.\d+)?\s*Mult/i.test(effectText)) return 'XMult';
  if (/Earn \$|give \$|sell value|interest|free Reroll|\$\d+/i.test(effectText) && !/Chips|Mult/i.test(effectText)) {
    return 'Economía';
  }
  const hasChips = /\bChips\b/i.test(effectText);
  const hasMult = /\bMult\b/i.test(effectText);
  if (hasChips && hasMult) return 'Mixto';
  if (hasChips) return '+Chips';
  if (hasMult) return '+Mult';
  return 'Regla';
}

export const JOKER_SPECS: JokerSpec[] = BALATRO_CARDS.map((card, index) => {
  const rarity = BALATRO_RARITY_BY_ID[card.id] ?? 'Common';
  const cost = parseJokerCost(card.lore, rarity);
  const effectText = parseJokerEffectText(card.lore);
  return {
    id: card.id,
    number: index + 1,
    name: card.title,
    rarity,
    cost,
    sellValue: Math.max(1, Math.floor(cost / 2)),
    effectText,
    category: inferJokerCategory(card.id, effectText),
    imageUrl: card.imageUrl ?? 'https://balatrowiki.org/images/Joker.png',
    mvpNote: JOKER_MVP_NOTES[card.id],
  };
});

import { UMAMUSUME_JOKER_SPECS, UMAMUSUME_JOKER_MAP } from './umamusumeJokers';
import { WARFRAME_JOKER_SPECS, WARFRAME_JOKER_MAP } from './warframeJokers';
import { HONKAI_JOKER_SPECS, HONKAI_JOKER_MAP } from './honkaiJokers';
import { FATE_UBW_JOKER_SPECS, FATE_UBW_JOKER_MAP } from './fateUbwJokers';

export const JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  JOKER_SPECS.map((j) => [j.id, j])
);

export const ALL_JOKER_SPECS: JokerSpec[] = [
  ...JOKER_SPECS,
  ...UMAMUSUME_JOKER_SPECS,
  ...WARFRAME_JOKER_SPECS,
  ...HONKAI_JOKER_SPECS,
  ...FATE_UBW_JOKER_SPECS,
];

export const ALL_JOKER_MAP: Record<string, JokerSpec> = {
  ...JOKER_MAP,
  ...UMAMUSUME_JOKER_MAP,
  ...WARFRAME_JOKER_MAP,
  ...HONKAI_JOKER_MAP,
  ...FATE_UBW_JOKER_MAP,
};

export function getAnyJokerSpec(id: string): JokerSpec | undefined {
  return ALL_JOKER_MAP[id];
}

export type SkipTagId =
  | 'uncommon'
  | 'rare'
  | 'negative'
  | 'foil'
  | 'holographic'
  | 'polychrome'
  | 'investment'
  | 'voucher'
  | 'boss'
  | 'standard'
  | 'charm'
  | 'meteor'
  | 'buffoon'
  | 'handy'
  | 'garbage'
  | 'ethereal'
  | 'coupon'
  | 'double'
  | 'juggle'
  | 'd6'
  | 'top-up'
  | 'speed'
  | 'orbital'
  | 'economy';

export type SkipTagActivation =
  | 'immediate_pack'
  | 'immediate'
  | 'next_shop'
  | 'next_round'
  | 'boss_clear'
  | 'next_tag';

export interface SkipTagSpec {
  id: SkipTagId;
  name: string;
  minAnte: 1 | 2;
  activation: SkipTagActivation;
  descriptionEs: string;
  imageUrl: string;
  accentHex: string;
}

export const SKIP_TAG_SPECS: SkipTagSpec[] = [
  {
    id: 'uncommon',
    name: 'Uncommon Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'La próxima tienda tendrá un Comodín Uncommon gratuito ($0).',
    imageUrl: 'https://balatrowiki.org/images/Uncommon_Tag.png',
    accentHex: '#10B981',
  },
  {
    id: 'rare',
    name: 'Rare Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'La próxima tienda tendrá un Comodín Rare gratuito ($0).',
    imageUrl: 'https://balatrowiki.org/images/Rare_Tag.png',
    accentHex: '#EF4444',
  },
  {
    id: 'negative',
    name: 'Negative Tag',
    minAnte: 2,
    activation: 'next_shop',
    descriptionEs: 'El próximo Comodín base de tienda será gratuito ($0) y Negative (+1 slot).',
    imageUrl: 'https://balatrowiki.org/images/Negative_Tag.png',
    accentHex: '#334155',
  },
  {
    id: 'foil',
    name: 'Foil Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'El próximo Comodín base de tienda será gratuito ($0) y Foil (+50 Chips).',
    imageUrl: 'https://balatrowiki.org/images/Foil_Tag.png',
    accentHex: '#0EA5E9',
  },
  {
    id: 'holographic',
    name: 'Holographic Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'El próximo Comodín base de tienda será gratuito ($0) y Holographic (+10 Mult).',
    imageUrl: 'https://balatrowiki.org/images/Holographic_Tag.png',
    accentHex: '#F43F5E',
  },
  {
    id: 'polychrome',
    name: 'Polychrome Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'El próximo Comodín base de tienda será gratuito ($0) y Polychrome (X1.5 Mult).',
    imageUrl: 'https://balatrowiki.org/images/Polychrome_Tag.png',
    accentHex: '#EC4899',
  },
  {
    id: 'investment',
    name: 'Investment Tag',
    minAnte: 1,
    activation: 'boss_clear',
    descriptionEs: 'Otorga +$25 tras derrotar a la Boss Blind de este Ante.',
    imageUrl: 'https://balatrowiki.org/images/Investment_Tag.png',
    accentHex: '#F59E0B',
  },
  {
    id: 'voucher',
    name: 'Voucher Tag',
    minAnte: 2,
    activation: 'next_shop',
    descriptionEs: 'Añade 1 Vale (Voucher) adicional a la próxima tienda.',
    imageUrl: 'https://balatrowiki.org/images/Voucher_Tag.png',
    accentHex: '#FB923C',
  },
  {
    id: 'boss',
    name: 'Boss Tag',
    minAnte: 2,
    activation: 'immediate',
    descriptionEs: 'Cambia inmediatamente la Boss Blind actual por otra aleatoria.',
    imageUrl: 'https://balatrowiki.org/images/Boss_Tag.png',
    accentHex: '#DC2626',
  },
  {
    id: 'standard',
    name: 'Standard Tag',
    minAnte: 2,
    activation: 'immediate_pack',
    descriptionEs: 'Abre inmediatamente un Mega Standard Pack gratuito.',
    imageUrl: 'https://balatrowiki.org/images/Standard_Tag.png',
    accentHex: '#94A3B8',
  },
  {
    id: 'charm',
    name: 'Charm Tag',
    minAnte: 1,
    activation: 'immediate_pack',
    descriptionEs: 'Abre inmediatamente un Mega Arcana Pack gratuito.',
    imageUrl: 'https://balatrowiki.org/images/Charm_Tag.png',
    accentHex: '#A855F7',
  },
  {
    id: 'meteor',
    name: 'Meteor Tag',
    minAnte: 2,
    activation: 'immediate_pack',
    descriptionEs: 'Abre inmediatamente un Mega Celestial Pack gratuito.',
    imageUrl: 'https://balatrowiki.org/images/Meteor_Tag.png',
    accentHex: '#0284C7',
  },
  {
    id: 'buffoon',
    name: 'Buffoon Tag',
    minAnte: 2,
    activation: 'immediate_pack',
    descriptionEs: 'Abre inmediatamente un Mega Buffoon Pack gratuito.',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Tag.png',
    accentHex: '#E11D48',
  },
  {
    id: 'handy',
    name: 'Handy Tag',
    minAnte: 2,
    activation: 'immediate',
    descriptionEs: 'Gana +$1 inmediatamente por cada mano jugada en esta partida.',
    imageUrl: 'https://balatrowiki.org/images/Handy_Tag.png',
    accentHex: '#3B82F6',
  },
  {
    id: 'garbage',
    name: 'Garbage Tag',
    minAnte: 2,
    activation: 'immediate',
    descriptionEs: 'Gana +$1 inmediatamente por cada Descarte no utilizado en esta partida.',
    imageUrl: 'https://balatrowiki.org/images/Garbage_Tag.png',
    accentHex: '#64748B',
  },
  {
    id: 'ethereal',
    name: 'Ethereal Tag',
    minAnte: 2,
    activation: 'immediate_pack',
    descriptionEs: 'Abre inmediatamente un Spectral Pack gratuito.',
    imageUrl: 'https://balatrowiki.org/images/Ethereal_Tag.png',
    accentHex: '#6366F1',
  },
  {
    id: 'coupon',
    name: 'Coupon Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'Las cartas y sobres iniciales de la próxima tienda costarán $0.',
    imageUrl: 'https://balatrowiki.org/images/Coupon_Tag.png',
    accentHex: '#059669',
  },
  {
    id: 'double',
    name: 'Double Tag',
    minAnte: 1,
    activation: 'next_tag',
    descriptionEs: 'Otorga una copia extra de la próxima Skip Tag que consigas (excepto Double Tag).',
    imageUrl: 'https://balatrowiki.org/images/Double_Tag.png',
    accentHex: '#F97316',
  },
  {
    id: 'juggle',
    name: 'Juggle Tag',
    minAnte: 1,
    activation: 'next_round',
    descriptionEs: '+3 de tamaño de mano únicamente durante la siguiente ronda.',
    imageUrl: 'https://balatrowiki.org/images/Juggle_Tag.png',
    accentHex: '#22C55E',
  },
  {
    id: 'd6',
    name: 'D6 Tag',
    minAnte: 1,
    activation: 'next_shop',
    descriptionEs: 'Los Rerolling de la próxima tienda empiezan en $0.',
    imageUrl: 'https://balatrowiki.org/images/D6_Tag.png',
    accentHex: '#0D9488',
  },
  {
    id: 'top-up',
    name: 'Top-up Tag',
    minAnte: 2,
    activation: 'immediate',
    descriptionEs: 'Crea inmediatamente hasta 2 Comodines Common gratuitos si tienes hueco.',
    imageUrl: 'https://balatrowiki.org/images/Top-up_Tag.png',
    accentHex: '#38BDF8',
  },
  {
    id: 'speed',
    name: 'Speed Tag',
    minAnte: 1,
    activation: 'immediate',
    descriptionEs: 'Gana +$5 inmediatamente por cada Blind omitida en esta partida.',
    imageUrl: 'https://balatrowiki.org/images/Speed_Tag.png',
    accentHex: '#EAB308',
  },
  {
    id: 'orbital',
    name: 'Orbital Tag',
    minAnte: 2,
    activation: 'immediate',
    descriptionEs: 'Sube +3 Niveles una mano de póker predeterminada al instante.',
    imageUrl: 'https://balatrowiki.org/images/Orbital_Tag.png',
    accentHex: '#06B6D4',
  },
  {
    id: 'economy',
    name: 'Economy Tag',
    minAnte: 1,
    activation: 'immediate',
    descriptionEs: 'Duplica tu dinero actual al instante (máximo +$40).',
    imageUrl: 'https://balatrowiki.org/images/Economy_Tag.png',
    accentHex: '#FACC15',
  },
];

export const SKIP_TAG_MAP: Record<SkipTagId, SkipTagSpec> = Object.fromEntries(
  SKIP_TAG_SPECS.map((t) => [t.id, t])
) as Record<SkipTagId, SkipTagSpec>;

export type DaglatroDeckId =
  | 'standard'
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'black'
  | 'magic'
  | 'nebula'
  | 'ghost'
  | 'abandoned'
  | 'checkered'
  | 'zodiac'
  | 'painted'
  | 'anaglyph'
  | 'plasma'
  | 'erratic'
  | 'folio'
  | 'lenticular';

export type StakeId =
  | 'white'
  | 'red'
  | 'green'
  | 'black'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'gold';

export interface StakeSpec {
  id: StakeId;
  order: number;
  name: string;
  accentHex: string;
  imageUrl: string;
  shortRuleEs: string;
  descriptionEs: string;
}

export const STAKE_SPECS: StakeSpec[] = [
  {
    id: 'white',
    order: 1,
    name: 'White Stake',
    accentHex: '#E2E8F0',
    imageUrl: 'https://balatrowiki.org/images/White_Stake.png',
    shortRuleEs: 'Dificultad base',
    descriptionEs: 'Reglas estándar de DAGlatro sin penalizaciones adicionales.',
  },
  {
    id: 'red',
    order: 2,
    name: 'Red Stake',
    accentHex: '#EF4444',
    imageUrl: 'https://balatrowiki.org/images/Red_Stake.png',
    shortRuleEs: 'Small Blind sin $',
    descriptionEs: 'Small Blind no otorga dinero de recompensa. Incluye reglas de apuestas anteriores.',
  },
  {
    id: 'green',
    order: 3,
    name: 'Green Stake',
    accentHex: '#22C55E',
    imageUrl: 'https://balatrowiki.org/images/Green_Stake.png',
    shortRuleEs: 'Escalado rápido',
    descriptionEs: 'La puntuación requerida escala más rápido por cada Ante. Incluye reglas anteriores.',
  },
  {
    id: 'black',
    order: 4,
    name: 'Black Stake',
    accentHex: '#475569',
    imageUrl: 'https://balatrowiki.org/images/Black_Stake.png',
    shortRuleEs: 'Comodines Eternos',
    descriptionEs: 'La tienda y sobres pueden incluir Comodines Eternal (no se pueden vender ni destruir).',
  },
  {
    id: 'blue',
    order: 5,
    name: 'Blue Stake',
    accentHex: '#3B82F6',
    imageUrl: 'https://balatrowiki.org/images/Blue_Stake.png',
    shortRuleEs: '-1 Descarte',
    descriptionEs: '-1 descarte en cada ronda. Incluye todas las reglas de apuestas anteriores.',
  },
  {
    id: 'purple',
    order: 6,
    name: 'Purple Stake',
    accentHex: '#A855F7',
    imageUrl: 'https://balatrowiki.org/images/Purple_Stake.png',
    shortRuleEs: 'Escalado extremo',
    descriptionEs: 'La puntuación requerida escala aún más rápido en cada Ante. Incluye reglas anteriores.',
  },
  {
    id: 'orange',
    order: 7,
    name: 'Orange Stake',
    accentHex: '#F97316',
    imageUrl: 'https://balatrowiki.org/images/Orange_Stake.png',
    shortRuleEs: 'Comodines Perecederos',
    descriptionEs: 'La tienda y sobres pueden incluir Comodines Perishable (se desactivan tras 5 rondas).',
  },
  {
    id: 'gold',
    order: 8,
    name: 'Gold Stake',
    accentHex: '#EAB308',
    imageUrl: 'https://balatrowiki.org/images/Gold_Stake.png',
    shortRuleEs: 'Comodines de Alquiler',
    descriptionEs: 'La tienda y sobres pueden incluir Comodines Rental (cuestan $1 y cobran $3 al final de cada ronda).',
  },
];

export const STAKE_MAP: Record<StakeId, StakeSpec> = Object.fromEntries(
  STAKE_SPECS.map((s) => [s.id, s])
) as Record<StakeId, StakeSpec>;

export function getStakeOrder(stakeId?: StakeId): number {
  if (!stakeId || !(stakeId in STAKE_MAP)) return 1;
  return STAKE_MAP[stakeId].order;
}

export type DeckUnlockRule =
  | { type: 'default' }
  | { type: 'discover'; count: number }
  | { type: 'win_deck'; deckId: DaglatroDeckId }
  | { type: 'win_stake'; stakeId: StakeId };

export interface DaglatroDeckSpec {
  id: DaglatroDeckId;
  name: string;
  accentHex: string;
  summaryTag: string;
  descriptionEs: string;
  imageUrl: string;
  unlockRule: DeckUnlockRule;
  unlockHintEs: string;
  isSecretWhenPrereqLocked?: boolean;
  isClassic?: boolean;
  folioOnly?: boolean;
}

export const DAGLATRO_DECK_SPECS: DaglatroDeckSpec[] = [
  {
    id: 'standard',
    name: 'Baraja Estándar',
    accentHex: '#94A3B8',
    summaryTag: 'Clásica',
    descriptionEs: 'Reglas base de DAGlatro: 52 cartas, 4 manos, 3 descartes y $4 iniciales.',
    imageUrl: 'https://balatrowiki.org/images/Red_Deck.png',
    unlockRule: { type: 'default' },
    unlockHintEs: 'Desbloqueada desde el inicio.',
    isClassic: true,
  },
  {
    id: 'red',
    name: 'Red Deck',
    accentHex: '#EF4444',
    summaryTag: '+1 Descarte',
    descriptionEs: '+1 descarte en cada ronda.',
    imageUrl: 'https://balatrowiki.org/images/Red_Deck.png',
    unlockRule: { type: 'default' },
    unlockHintEs: 'Desbloqueada desde el inicio.',
  },
  {
    id: 'blue',
    name: 'Blue Deck',
    accentHex: '#3B82F6',
    summaryTag: '+1 Mano',
    descriptionEs: '+1 mano en cada ronda.',
    imageUrl: 'https://balatrowiki.org/images/Blue_Deck.png',
    unlockRule: { type: 'discover', count: 20 },
    unlockHintEs: 'Descubre al menos 20 cartas en tu colección.',
  },
  {
    id: 'yellow',
    name: 'Yellow Deck',
    accentHex: '#EAB308',
    summaryTag: '+$10',
    descriptionEs: 'Empiezas la partida con $10 adicionales ($14 en total).',
    imageUrl: 'https://balatrowiki.org/images/Yellow_Deck.png',
    unlockRule: { type: 'discover', count: 50 },
    unlockHintEs: 'Descubre al menos 50 cartas en tu colección.',
  },
  {
    id: 'green',
    name: 'Green Deck',
    accentHex: '#22C55E',
    summaryTag: '$2/Mano · Sin interés',
    descriptionEs: 'Sin interés al final de ronda; ganas $2 por mano restante y $1 por descarte restante.',
    imageUrl: 'https://balatrowiki.org/images/Green_Deck.png',
    unlockRule: { type: 'discover', count: 75 },
    unlockHintEs: 'Descubre al menos 75 cartas en tu colección.',
  },
  {
    id: 'black',
    name: 'Black Deck',
    accentHex: '#475569',
    summaryTag: '+1 Joker · -1 Mano',
    descriptionEs: '+1 espacio de Comodín, pero -1 mano en cada ronda.',
    imageUrl: 'https://balatrowiki.org/images/Black_Deck.png',
    unlockRule: { type: 'discover', count: 100 },
    unlockHintEs: 'Descubre al menos 100 cartas en tu colección.',
  },
  {
    id: 'magic',
    name: 'Magic Deck',
    accentHex: '#A855F7',
    summaryTag: 'Crystal Ball + 2 Fool',
    descriptionEs: 'Empiezas con el vale Crystal Ball y 2 copias de The Fool.',
    imageUrl: 'https://balatrowiki.org/images/Magic_Deck.png',
    unlockRule: { type: 'win_deck', deckId: 'red' },
    unlockHintEs: 'Gana una partida con Red Deck en cualquier Stake.',
  },
  {
    id: 'nebula',
    name: 'Nebula Deck',
    accentHex: '#6366F1',
    summaryTag: 'Telescope · -1 Cons.',
    descriptionEs: 'Empiezas con el vale Telescope, pero -1 espacio de consumibles.',
    imageUrl: 'https://balatrowiki.org/images/Nebula_Deck.png',
    unlockRule: { type: 'win_deck', deckId: 'blue' },
    unlockHintEs: 'Gana una partida con Blue Deck en cualquier Stake.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'ghost',
    name: 'Ghost Deck',
    accentHex: '#38BDF8',
    summaryTag: 'Spectral + Hex',
    descriptionEs: 'Las cartas Spectral pueden aparecer en la tienda. Empiezas con una carta Hex.',
    imageUrl: 'https://balatrowiki.org/images/Ghost_Deck.png',
    unlockRule: { type: 'win_deck', deckId: 'yellow' },
    unlockHintEs: 'Gana una partida con Yellow Deck en cualquier Stake.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'abandoned',
    name: 'Abandoned Deck',
    accentHex: '#78716C',
    summaryTag: 'Sin Figuras (40)',
    descriptionEs: 'Empiezas sin figuras (J, Q, K) en la baraja.',
    imageUrl: 'https://balatrowiki.org/images/Abandoned_Deck.png',
    unlockRule: { type: 'win_deck', deckId: 'green' },
    unlockHintEs: 'Gana una partida con Green Deck en cualquier Stake.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'checkered',
    name: 'Checkered Deck',
    accentHex: '#EC4899',
    summaryTag: '26♠ / 26♥',
    descriptionEs: 'Empiezas con 26 Picas y 26 Corazones en la baraja.',
    imageUrl: 'https://balatrowiki.org/images/Checkered_Deck.png',
    unlockRule: { type: 'win_deck', deckId: 'black' },
    unlockHintEs: 'Gana una partida con Black Deck en cualquier Stake.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'zodiac',
    name: 'Zodiac Deck',
    accentHex: '#F59E0B',
    summaryTag: '3 Vales iniciales',
    descriptionEs: 'Empiezas con Tarot Merchant, Planet Merchant y Overstock.',
    imageUrl: 'https://balatrowiki.org/images/Zodiac_Deck.png',
    unlockRule: { type: 'win_stake', stakeId: 'red' },
    unlockHintEs: 'Gana una partida en Red Stake o superior con cualquier baraja.',
  },
  {
    id: 'painted',
    name: 'Painted Deck',
    accentHex: '#14B8A6',
    summaryTag: '+2 Mano · -1 Joker',
    descriptionEs: '+2 tamaño de mano (10 cartas), pero -1 espacio de Comodín.',
    imageUrl: 'https://balatrowiki.org/images/Painted_Deck.png',
    unlockRule: { type: 'win_stake', stakeId: 'green' },
    unlockHintEs: 'Gana una partida en Green Stake o superior con cualquier baraja.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'anaglyph',
    name: 'Anaglyph Deck',
    accentHex: '#F43F5E',
    summaryTag: 'Double Tag / Jefe',
    descriptionEs: 'Tras derrotar cada Boss Blind, ganas una Double Tag.',
    imageUrl: 'https://balatrowiki.org/images/Anaglyph_Deck.png',
    unlockRule: { type: 'win_stake', stakeId: 'black' },
    unlockHintEs: 'Gana una partida en Black Stake o superior con cualquier baraja.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'plasma',
    name: 'Plasma Deck',
    accentHex: '#C084FC',
    summaryTag: 'Balance · ×2 Blinds',
    descriptionEs: 'Equilibra Fichas y Mult al calcular cada mano jugada. Objetivo base ×2.',
    imageUrl: 'https://balatrowiki.org/images/Plasma_Deck.png',
    unlockRule: { type: 'win_stake', stakeId: 'blue' },
    unlockHintEs: 'Gana una partida en Blue Stake o superior con cualquier baraja.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'erratic',
    name: 'Erratic Deck',
    accentHex: '#FB923C',
    summaryTag: 'Baraja aleatoria',
    descriptionEs: 'Todos los rangos y palos de la baraja inicial se generan al azar.',
    imageUrl: 'https://balatrowiki.org/images/Erratic_Deck.png',
    unlockRule: { type: 'win_stake', stakeId: 'orange' },
    unlockHintEs: 'Gana una partida en Orange Stake o superior con cualquier baraja.',
    isSecretWhenPrereqLocked: true,
  },
  {
    id: 'folio',
    name: 'Baraja Folio',
    accentHex: '#10B981',
    summaryTag: 'Solo Folio · +1 Joker Folio',
    descriptionEs: 'Exclusiva de Modo Folio. Empiezas la partida con un Comodín aleatorio de tu colección Folio (Umamusume, Warframe o Honkai).',
    imageUrl: '',
    unlockRule: { type: 'default' },
    unlockHintEs: 'Disponible desde el inicio en Modo Folio.',
    folioOnly: true,
  },
  {
    id: 'lenticular',
    name: 'Baraja Lenticular',
    accentHex: '#F43F5E',
    summaryTag: 'Solo Folio · Edición Lenticular',
    descriptionEs: 'Exclusiva de Modo Folio. Habilita la aparición natural de la Edición Lenticular (+1 hueco de Comodín y reactiva 1 vez el Comodín a su derecha).',
    imageUrl: '',
    unlockRule: { type: 'default' },
    unlockHintEs: 'Disponible desde el inicio en Modo Folio.',
    folioOnly: true,
  },
];

export const DAGLATRO_DECK_MAP: Record<DaglatroDeckId, DaglatroDeckSpec> = Object.fromEntries(
  DAGLATRO_DECK_SPECS.map((d) => [d.id, d])
) as Record<DaglatroDeckId, DaglatroDeckSpec>;

export interface DeckUnlockContext {
  discoveredCount: number;
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>;
}

export function getHighestStakeOrderWonForDeck(
  deckId: DaglatroDeckId,
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>
): number {
  const won = deckWins?.[deckId];
  if (!Array.isArray(won) || won.length === 0) return 0;
  let maxOrder = 0;
  for (const s of won) {
    const ord = getStakeOrder(s);
    if (ord > maxOrder) maxOrder = ord;
  }
  return maxOrder;
}

export function getHighestStakeOrderWonAnyDeck(
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>
): number {
  if (!deckWins) return 0;
  let maxOrder = 0;
  for (const deckId of Object.keys(deckWins) as DaglatroDeckId[]) {
    const ord = getHighestStakeOrderWonForDeck(deckId, deckWins);
    if (ord > maxOrder) maxOrder = ord;
  }
  return maxOrder;
}

export function isDeckUnlocked(deckId: DaglatroDeckId, ctx: DeckUnlockContext): boolean {
  const spec = DAGLATRO_DECK_MAP[deckId];
  if (!spec) return false;
  const rule = spec.unlockRule;
  if (rule.type === 'default') return true;
  if (rule.type === 'discover') return ctx.discoveredCount >= rule.count;
  if (rule.type === 'win_deck') {
    return getHighestStakeOrderWonForDeck(rule.deckId, ctx.deckWins) >= 1;
  }
  if (rule.type === 'win_stake') {
    return getHighestStakeOrderWonAnyDeck(ctx.deckWins) >= getStakeOrder(rule.stakeId);
  }
  return false;
}

export function getDeckUnlockDescription(deckId: DaglatroDeckId, ctx: DeckUnlockContext): string {
  const spec = DAGLATRO_DECK_MAP[deckId];
  if (!spec) return 'Es un misterio';
  if (isDeckUnlocked(deckId, ctx)) return spec.descriptionEs;
  if (spec.isSecretWhenPrereqLocked) {
    const rule = spec.unlockRule;
    if (rule.type === 'win_deck' && !isDeckUnlocked(rule.deckId, ctx)) {
      return 'Es un misterio';
    }
    if (rule.type === 'win_stake') {
      const reqOrder = getStakeOrder(rule.stakeId);
      const bestWon = getHighestStakeOrderWonAnyDeck(ctx.deckWins);
      if (bestWon + 1 < reqOrder) {
        return 'Es un misterio';
      }
    }
  }
  return spec.unlockHintEs;
}

export function getUnlockedStakesForDeck(
  deckId: DaglatroDeckId,
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>
): StakeId[] {
  const highestWon = getHighestStakeOrderWonForDeck(deckId, deckWins);
  const maxUnlockedOrder = Math.min(STAKE_SPECS.length, highestWon + 1);
  return STAKE_SPECS.filter((s) => s.order <= maxUnlockedOrder).map((s) => s.id);
}

export function isStakeUnlockedForDeck(
  deckId: DaglatroDeckId,
  stakeId: StakeId,
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>
): boolean {
  const highestWon = getHighestStakeOrderWonForDeck(deckId, deckWins);
  return getStakeOrder(stakeId) <= Math.min(STAKE_SPECS.length, highestWon + 1);
}

export interface RunUnlockEntry {
  kind: 'deck' | 'stake';
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
  imageUrl: string;
}

export function computeNewUnlocksBetween(
  beforeCtx: DeckUnlockContext,
  afterCtx: DeckUnlockContext,
  playedDeckId?: DaglatroDeckId
): RunUnlockEntry[] {
  const unlocks: RunUnlockEntry[] = [];
  for (const spec of DAGLATRO_DECK_SPECS) {
    if (!isDeckUnlocked(spec.id, beforeCtx) && isDeckUnlocked(spec.id, afterCtx)) {
      unlocks.push({
        kind: 'deck',
        id: spec.id,
        name: spec.name,
        subtitle: spec.summaryTag,
        accentHex: spec.accentHex,
        imageUrl: spec.imageUrl,
      });
    }
  }
  if (playedDeckId && playedDeckId in DAGLATRO_DECK_MAP) {
    const beforeStakes = new Set(getUnlockedStakesForDeck(playedDeckId, beforeCtx.deckWins));
    const afterStakes = getUnlockedStakesForDeck(playedDeckId, afterCtx.deckWins);
    const deckName = DAGLATRO_DECK_MAP[playedDeckId].name;
    for (const sId of afterStakes) {
      if (!beforeStakes.has(sId)) {
        const sSpec = STAKE_MAP[sId];
        unlocks.push({
          kind: 'stake',
          id: `${playedDeckId}:${sId}`,
          name: sSpec.name,
          subtitle: `${deckName} · ${sSpec.shortRuleEs}`,
          accentHex: sSpec.accentHex,
          imageUrl: sSpec.imageUrl,
        });
      }
    }
  }
  return unlocks;
}
