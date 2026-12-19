import { CARD_MAP, HSR_CARDS } from './catalog';
import type { BalatroJokerRarity } from './balatroCatalog';
import type { JokerEffectCategory, JokerSpec } from './daglatroCatalog';

interface HonkaiJokerMeta {
  id: string;
  name?: string;
  rarity: BalatroJokerRarity;
  cost: number;
  category: JokerEffectCategory;
  effectText: string;
  mvpNote?: string;
  isProdigious?: boolean;
  isSecretSurprise?: boolean;
}

const HONKAI_JOKER_META_LIST: HonkaiJokerMeta[] = [
  {
    id: 'hsr-firefly',
    rarity: 'Common',
    cost: 4,
    category: 'Mixto',
    effectText:
      'Si todas las cartas que puntúan son de rango 2 a 10 (excluyendo As), otorga +30 Chips y +5 Mult.',
  },
  {
    id: 'hsr-sunday',
    rarity: 'Uncommon',
    cost: 6,
    category: 'Regla',
    effectText:
      'Si jugaste al menos una carta de figura (J, Q, K) en la ronda, al terminar la ronda añade 1 figura aleatoria (edición base) a tu mazo.',
  },
  {
    id: 'hsr-firefly-ciudad',
    name: 'Firefly - Colonipenal',
    rarity: 'Rare',
    cost: 8,
    category: 'Retrigger',
    effectText:
      'Reactiva todas las cartas Steel sostenidas en mano 1 vez adicional (cada Steel pasa de X1.5 a X2.25 Mult).',
  },
  {
    id: 'hsr-robin',
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Gana +1 Mult permanente por cada carta de figura que puntúe en la primera mano de la ronda (máximo +5 Mult por ronda).',
  },
  {
    id: 'hsr-firefly-e',
    rarity: 'Uncommon',
    cost: 6,
    category: 'Regla',
    effectText:
      'Al entrar en la tienda (si tienes otros 2 o más Comodines), elige 2 para destruir; 1 regresa aleatoriamente con una Edición (Foil, Holographic, Polychrome o Negative).',
  },
  {
    id: 'hsr-aventurine',
    rarity: 'Rare',
    cost: 8,
    category: 'Economía',
    effectText:
      'Al final de la ronda, gana +$5 por cada $10 que poseas (máximo +$20 por ronda; tope en $40).',
  },
  {
    id: 'hsr-firefly-sam',
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Empieza en X1 Mult. Gana +X0.50 Mult permanente por cada Comodín destruido durante la partida.',
  },
  {
    id: 'hsr-acheron',
    rarity: 'Uncommon',
    cost: 7,
    category: 'Economía',
    effectText:
      'Al venderla (o tras completar 1 ronda), se retira: otorga +$8 y crea una carta de Tarot The Hermit (si hay espacio en consumibles).',
  },
  {
    id: 'prod-hsr-firefly',
    name: 'Firefly Lenticular',
    rarity: 'Legendary',
    cost: 20,
    category: 'Mixto',
    isProdigious: true,
    effectText:
      'Base: +26.7 Chips y +10 Mult. Al final de la ronda, destruye el Comodín a su izquierda y gana +25 Chips, +15 Mult y +X0.25 Mult permanente.',
    mvpNote: 'Edición Prodigiosa Honkai: devora al aliado de su izquierda cada ronda.',
  },
  {
    id: 'hsr-acheron-nihilidad',
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText: 'X3 Mult si juegas y puntúas exactamente 4 cartas.',
  },
  {
    id: 'hsr-kafka',
    rarity: 'Rare',
    cost: 8,
    category: 'Regla',
    effectText:
      'Las cartas de rango 5 y 6 cuentan como 7 (para combinaciones de póker y efectos de Comodines).',
  },
  {
    id: 'hsr-sparkle',
    rarity: 'Rare',
    cost: 8,
    category: 'Regla',
    effectText:
      'Un solo uso (al venderla): reemplaza tus otros Comodines por otros aleatorios de su rareza o inferior (30% de prob. de Edición Foil, Holographic o Polychrome) y cambia las cartas en mano (25% de prob. de Mejora o Edición).',
  },
  {
    id: 'hsr-silver-wolf',
    rarity: 'Common',
    cost: 4,
    category: 'Mixto',
    effectText: '+9 Chips y +3 Mult planos. (Sigue farmeando)',
  },
  {
    id: 'hsr-silver-wolf-e',
    rarity: 'Uncommon',
    cost: 6,
    category: 'Regla',
    effectText:
      '1 de 4 de probabilidad de que, en la primera mano de la ronda, convierta el palo de las cartas que puntúan al palo más común de tu baraja (o de tu mano).',
  },
  {
    id: 'hsr-aven-sunday-gala',
    name: 'Sunday Gala nocturna',
    rarity: 'Common',
    cost: 4,
    category: '+Chips',
    effectText:
      'Las cartas que puntúan de rango 2 a 5 otorgan +15 Chips. Sinergia con Robin Gala nocturna: ambas pasan a otorgar +25 Chips a cartas de rango 2 a 10.',
  },
  {
    id: 'hsr-march-7th',
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText: 'Cada carta de 7 que puntúa otorga +7 Chips y +7 Mult.',
  },
  {
    id: 'hsr-aven-robin-gala',
    name: 'Robin Gala nocturna',
    rarity: 'Common',
    cost: 4,
    category: '+Chips',
    effectText:
      'Las cartas que puntúan de rango 6 a 10 otorgan +15 Chips. Sinergia con Sunday Gala nocturna: ambas pasan a otorgar +25 Chips a cartas de rango 2 a 10.',
  },
  {
    id: 'hsr-march-evernight',
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Si la suma de valores nominales de las cartas jugadas es exactamente 22 (As = 11, figuras = 10), aplica X2 Chips y X2 Mult.',
  },
  {
    id: 'hsr-aven-sunday-angel',
    name: 'Sunday plegaria alada',
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Las figuras (J, Q, K) que puntúan otorgan +4 Mult. Sinergia con Robin plegaria alada: ambas pasan a otorgar +7 Mult a Ases y figuras.',
  },
  {
    id: 'hsr-march-7th-e',
    rarity: 'Rare',
    cost: 9,
    category: 'Regla',
    effectText:
      '+1 Hand y +1 Discard por ronda. Ocupa un espacio normal de Comodín (no se acumula).',
  },
  {
    id: 'hsr-aven-robin-angel',
    name: 'Robin plegaria alada',
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Los Ases que puntúan otorgan +4 Mult. Sinergia con Sunday plegaria alada: ambas pasan a otorgar +7 Mult a Ases y figuras.',
  },
  {
    id: 'hsr-phainon',
    rarity: 'Rare',
    cost: 8,
    category: 'Mixto',
    effectText:
      'Base: +3 Chips y +3 Mult; gana +3/+3 al final de cada ronda. Tras derrotar una Boss Blind, crea una copia si hay espacio (máx. 3 copias). Con 3 Phainon, aplica un único X2.5 Mult total al puntuar.',
  },
  {
    id: 'hsr-azuriel-acheron-e',
    rarity: 'Rare',
    cost: 8,
    category: '+Chips',
    effectText:
      'Si juegas exactamente 1 carta (High Card), otorga +60 Chips y tiene 1 de 2 de probabilidad de convertirla en Glass Card.',
  },
  {
    id: 'hsr-castorice',
    rarity: 'Uncommon',
    cost: 6,
    category: 'Regla',
    effectText:
      'En Small Blind o Big Blind, si agotas las manos sin alcanzar la puntuación, sobrevives y avanzas de ronda (sin bonus de manos ni intereses); luego se destruye.',
  },
  {
    id: 'hsr-azuriel-acheron-nihilidad-e',
    name: 'Acheron E (Nihilidad)',
    rarity: 'Rare',
    cost: 9,
    category: 'Retrigger',
    effectText:
      'En la primera mano de la ronda, reactiva 1 vez adicional todos los Comodines situados a su izquierda.',
  },
  {
    id: 'hsr-the-herta',
    rarity: 'Rare',
    cost: 8,
    category: 'Regla',
    effectText:
      'Al venderla (o al derrotar la próxima Blind), sube todas las manos de póker 1 nivel permanente y se destruye.',
  },
  {
    id: 'hsr-cyrene-e',
    name: 'Cirene E',
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText: 'En la primera mano de la ronda, aplica X3 Chips.',
  },
  {
    id: 'hsr-cyrene',
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText: 'En la última mano de la ronda, aplica X4 Mult.',
  },
  {
    id: 'prod-hsr-silver-wolf',
    name: 'Silver Wolf 999',
    rarity: 'Legendary',
    cost: 20,
    category: 'Retrigger',
    isProdigious: true,
    effectText:
      'Si juegas exactamente 1 carta (High Card), aplica X9 Chips, X9 Mult y reactiva esa carta 9 veces adicionales (10 activaciones en total).',
    mvpNote: 'Edición Prodigiosa Honkai: sobrecarga total de una única carta.',
  },
  {
    id: 'prod-22-de-marzo',
    name: '22 de Marzo',
    rarity: 'Legendary',
    cost: 22,
    category: 'Mixto',
    isProdigious: true,
    isSecretSurprise: true,
    effectText:
      'Gana +22 Chips por cada 2 jugado. Si la mano jugada suma 22, +22 Mult permanente y +$22. Si el mazo tiene exactamente 22 cartas, X22 Mult. (Siempre incluye Edición Lenticular: +1 hueco y reactiva el comodín a su derecha).',
    mvpNote: 'Sorpresa Lenticular secreta de Honkai: Star Rail.',
  },
];

export const HONKAI_STANDARD_JOKER_COUNT = HSR_CARDS.length + 2; // 27 HSR cards + 2 HSR Prodigious (Firefly Lenticular + Silver Wolf 999)

export const HONKAI_JOKER_SPECS: JokerSpec[] = HONKAI_JOKER_META_LIST.map((meta, index) => {
  const catalogCard = CARD_MAP[meta.id];
  return {
    id: meta.id,
    number: 301 + index,
    name: meta.name ?? catalogCard?.title ?? meta.id,
    rarity: meta.rarity,
    cost: meta.cost,
    sellValue: Math.max(2, Math.floor(meta.cost / 2)),
    effectText: meta.effectText,
    category: meta.category,
    imageUrl: catalogCard?.imageUrl ?? '',
    mvpNote: meta.mvpNote,
    isHonkai: true,
    isSecretSurprise: meta.isSecretSurprise,
  };
});

export const HONKAI_JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  HONKAI_JOKER_SPECS.map((j) => [j.id, j])
);
