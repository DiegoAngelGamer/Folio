import { BALATRO_CARDS, BALATRO_RARITY_BY_ID, type BalatroJokerRarity } from './balatroCatalog';
import type { CardDefinition, FinishId } from '../types/cards';

export type CardEdition = 'base' | 'foil' | 'holographic' | 'polychrome' | 'negative';
export type PlayingCardEdition = 'base' | 'foil' | 'holographic' | 'polychrome';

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
  | 'Royal Flush';

export interface PokerHandSpec {
  name: PokerHandName;
  baseChips: number;
  baseMult: number;
  planetId: PlanetId;
  levelChips: number;
  levelMult: number;
  exampleCards: string;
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
  | 'neptune';

export const POKER_HAND_SPECS: Record<PokerHandName, PokerHandSpec> = {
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

export interface PlanetCardSpec {
  id: PlanetId;
  name: string;
  handName: PokerHandName;
  chipsBonus: number;
  multBonus: number;
  cost: number;
  sellValue: number;
  imageUrl: string;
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
];

export const PLANET_MAP: Record<PlanetId, PlanetCardSpec> = Object.fromEntries(
  PLANET_CARDS.map((p) => [p.id, p])
) as Record<PlanetId, PlanetCardSpec>;

export type TarotId =
  | 'the-fool'
  | 'the-high-priestess'
  | 'the-emperor'
  | 'the-hermit'
  | 'temperance'
  | 'strength'
  | 'the-hanged-man'
  | 'death'
  | 'the-star'
  | 'the-moon'
  | 'the-sun'
  | 'the-world'
  | 'the-wheel-of-fortune';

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
    id: 'the-world',
    name: 'The World',
    cost: 3,
    sellValue: 1,
    minSelect: 1,
    maxSelect: 3,
    descriptionEs: 'Convierte hasta 3 cartas seleccionadas al palo Spades (♠).',
    imageUrl: 'https://balatrowiki.org/images/The_World.png',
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
];

export const TAROT_MAP: Record<TarotId, TarotCardSpec> = Object.fromEntries(
  TAROT_CARDS.map((t) => [t.id, t])
) as Record<TarotId, TarotCardSpec>;

export type BoosterPackId =
  | 'buffoon-normal'
  | 'buffoon-jumbo'
  | 'buffoon-mega'
  | 'celestial-normal'
  | 'celestial-jumbo'
  | 'arcana-normal'
  | 'arcana-jumbo';

export type BoosterPackKind = 'buffoon' | 'celestial' | 'arcana';

export interface BoosterPackSpec {
  id: BoosterPackId;
  kind: BoosterPackKind;
  name: string;
  cost: number;
  optionCount: number;
  pickCount: number;
  descriptionEs: string;
  imageUrl: string;
}

export const BOOSTER_PACK_SPECS: BoosterPackSpec[] = [
  {
    id: 'buffoon-normal',
    kind: 'buffoon',
    name: 'Buffoon Pack',
    cost: 4,
    optionCount: 2,
    pickCount: 1,
    descriptionEs: 'Elige 1 de entre 2 Comodines aleatorios del pool completo (150).',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Normal_1.png',
  },
  {
    id: 'buffoon-jumbo',
    kind: 'buffoon',
    name: 'Jumbo Buffoon Pack',
    cost: 6,
    optionCount: 4,
    pickCount: 1,
    descriptionEs: 'Elige 1 de entre 4 Comodines aleatorios del pool completo (150).',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Jumbo_1.png',
  },
  {
    id: 'buffoon-mega',
    kind: 'buffoon',
    name: 'Mega Buffoon Pack',
    cost: 8,
    optionCount: 4,
    pickCount: 2,
    descriptionEs: 'Elige hasta 2 de entre 4 Comodines aleatorios del pool completo (150).',
    imageUrl: 'https://balatrowiki.org/images/Buffoon_Mega_1.png',
  },
  {
    id: 'celestial-normal',
    kind: 'celestial',
    name: 'Celestial Pack',
    cost: 4,
    optionCount: 3,
    pickCount: 1,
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
    descriptionEs: 'Elige 1 de entre 5 cartas de Planeta para subir una mano.',
    imageUrl: 'https://balatrowiki.org/images/Celestial_Jumbo_1.png',
  },
  {
    id: 'arcana-normal',
    kind: 'arcana',
    name: 'Arcana Pack',
    cost: 4,
    optionCount: 3,
    pickCount: 1,
    descriptionEs: 'Elige 1 de entre 3 cartas de Tarot y guárdala o úsala.',
    imageUrl: 'https://balatrowiki.org/images/Arcana_Normal_1.png',
  },
  {
    id: 'arcana-jumbo',
    kind: 'arcana',
    name: 'Jumbo Arcana Pack',
    cost: 6,
    optionCount: 5,
    pickCount: 1,
    descriptionEs: 'Elige 1 de entre 5 cartas de Tarot para moldear tu baraja.',
    imageUrl: 'https://balatrowiki.org/images/Arcana_Jumbo_1.png',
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
}

const JOKER_MVP_NOTES: Record<string, string> = {
  'bal-024-marble-joker': 'Adaptado MVP: añade a tu baraja una carta de +50 Chips extra al iniciar Blind.',
  'bal-032-steel-joker': 'Adaptado MVP: otorga X1.2 Mult base + X0.1 Mult por cada carta mejorada con Chips extra.',
  'bal-054-sixth-sense': 'Adaptado MVP: si la primera mano es un 6 solitario, lo destruye y crea un Tarot o Planeta.',
  'bal-066-s-ance': 'Adaptado MVP: si juegas Straight Flush, crea hasta 2 consumibles (Tarot/Planeta) aleatorios.',
  'bal-068-vampire': 'Adaptado MVP: absorbe Chips extra (+X0.25 Mult) de cartas potenciadas al puntuar.',
  'bal-076-midas-mask': 'Adaptado MVP: cada figura puntuada otorga +$1 una vez por ronda.',
  'bal-089-stone-joker': 'Adaptado MVP: +25 Chips por cada carta con Chips extra en tu baraja.',
  'bal-091-lucky-cat': 'Adaptado MVP: gana +X0.25 Mult cada vez que se activa una probabilidad (1 en N) en tu turno.',
  'bal-094-diet-cola': 'Adaptado MVP: véndelo para ganar +$5 y 1 Reroll gratis en la próxima tienda.',
  'bal-106-golden-ticket': 'Adaptado MVP: las cartas A, K, Q, J de Diamonds/Hearts puntúan +$1 al jugarse.',
  'bal-112-certificate': 'Adaptado MVP: al empezar Blind añade a tu mano una carta aleatoria con +20 Chips extra.',
  'bal-114-throwback': 'Adaptado MVP: gana +X0.25 Mult por cada Boss Blind derrotada en esta partida.',
  'bal-120-glass-joker': 'Adaptado MVP: gana +X0.5 Mult por cada carta destruida durante la partida.',
  'bal-137-invisible-joker': 'Adaptado MVP: tras 2 rondas, véndelo para duplicar un Comodín aleatorio (si tenía Negative, la copia pierde Negative).',
  'bal-141-driver-s-license': 'Adaptado MVP: X3 Mult si posees al menos 8 cartas modificadas (Chips extra) o 3 Comodines raros/escalados.',
  'bal-150-perkeo': 'Adaptado MVP: al salir de la tienda, crea una copia Negative extra (+0 espacios) de 1 consumible aleatorio que poseas.',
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

export const JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  JOKER_SPECS.map((j) => [j.id, j])
);
