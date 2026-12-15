import { UMAMUSUME_CARDS } from './catalog';
import type { BalatroJokerRarity } from './balatroCatalog';
import type { JokerEffectCategory, JokerSpec } from './daglatroCatalog';

interface UmamusumeJokerRuleMeta {
  rarity: BalatroJokerRarity;
  cost: number;
  category: JokerEffectCategory;
  effectText: string;
  mvpNote?: string;
}

const UMAMUSUME_JOKER_META: Record<string, UmamusumeJokerRuleMeta> = {
  'uma-special-week': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Si juegas Full House, otorga +60 Chips y +12 Mult. En cualquier otra mano de 4+ cartas con al menos 3 palos distintos, otorga +35 Chips y +6 Mult.',
  },
  'uma-silence-suzuka': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Fuga en solitario: En tu primera mano de la ronda, si juegas exactamente 1 carta, otorga +30 Chips y X2.5 Mult.',
  },
  'uma-tokai-teio': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Teio Step: Gana +X0.25 Mult permanente cada vez que ganas una Blind en tu primera mano de la ronda.',
  },
  'uma-gold-ship': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Golshi Impredictible: En cada mano elige al azar +110 Chips, +18 Mult, X1.75 Mult o +$4 (en la 1.ª mano puede distraerse y darte +1 Descarte).',
  },
  'uma-sakura-bakushin': {
    rarity: 'Common',
    cost: 5,
    category: '+Mult',
    effectText:
      '¡BAKUSHIN!: Otorga +18 Mult en tus primeras 2 manos de cada ronda; +6 Mult a partir de la 3.ª mano.',
  },
  'uma-kitasan-black': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Cada carta de Hearts (♥) que puntúa otorga +4 Mult. Además gana +X0.15 Mult permanente por cada Boss Blind derrotada.',
  },
  'uma-mejiro-mcqueen': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Si tienes $25 o más, otorga +15 Mult. Además, cada Queen (Q) que puntúa otorga +35 Chips.',
  },
  'uma-rice-shower': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'XMult',
    effectText:
      'En tu última mano restante de la ronda otorga X2.25 Mult. Cada carta Bonus o Wild que puntúa otorga +4 Mult.',
  },
  'uma-oguri-cap': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Chips',
    effectText:
      'Gana +15 Chips permanentes por cada carta destruida en la partida; además otorga +35 Chips si juegas 5 cartas.',
  },
  'uma-super-creek': {
    rarity: 'Common',
    cost: 5,
    category: 'Mixto',
    effectText:
      'Otorga +15 Chips y +3 Mult por cada carta Steel o Gold en tu baraja completa.',
  },
  'uma-fine-motion': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Economía',
    effectText:
      'Si juegas 2+ cartas puntuadas con todos los palos distintos entre sí, ganas +$3 y +10 Mult.',
  },
  'uma-agnes-tachyon': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Gana +X0.1 Mult cada vez que juegas 4 cartas sin pareja; cada carta usada en ese experimento suma +20 Chips.',
  },
  'uma-symboli-rudolf': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Triple Corona Imperial: Otorga X2 Mult si la mano jugada contiene exactamente 3 cartas (p. ej. Three of a Kind).',
  },
  'uma-maruzensky': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Marcha par: Cada carta de rango par (2, 4, 6, 8, 10) que puntúa otorga +15 Chips y +5 Mult.',
  },
  'uma-mejiro-ramonu': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Si juegas una Queen (Q) o tienes una en mano, cada carta Diamonds (♦) que puntúa otorga X1.25 Mult (máx. 4 cartas por mano).',
  },
  'uma-katsuragi-ace': {
    rarity: 'Common',
    cost: 5,
    category: 'Mixto',
    effectText:
      'Antorcha de Japón: Cada As (A) que puntúa otorga +45 Chips y +5 Mult.',
  },
  'uma-symboli-kris-s': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'XMult',
    effectText:
      'Resolución fría: Otorga X1.85 Mult si no has usado ningún Descarte en la ronda actual.',
  },
  'uma-progenitors-guides': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Bendición de las Tres Diosas: Si tienes al menos 3 Comodines equipados, otorga +30 Chips, +6 Mult y X1.5 Mult.',
  },
  'uma-vodka': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Cada Jack (J) o Wild Card que puntúa otorga +12 Mult. Si la mano es Straight, +45 Chips adicionales.',
  },
  'uma-daiwa-scarlet': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Siempre N.º 1: Si el tipo de mano jugada es de Nivel 2 o superior, otorga +55 Chips y +10 Mult.',
  },
  'uma-el-condor-pasa': {
    rarity: 'Common',
    cost: 5,
    category: '+Chips',
    effectText:
      'Otorga +20 Chips por cada carta negra (♠ o ♣) que permanezca en tu mano sin jugar al puntuar.',
  },
  'uma-narita-brian': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Shadow Roll: Si este Comodín está en el extremo derecho de tu barra (o está solo), otorga X2.2 Mult.',
  },
  'uma-manhattan-cafe': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Gana +3 Mult permanente cada vez que derrotas a una Boss Blind o usas un consumible. Cada Spades (♠) que puntúa da +20 Chips.',
  },
  'uma-mihono-bourbon': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Cálculo exacto: Si la suma de rangos de las cartas que puntúan es múltiplo de 5 o igual a 21, otorga +40 Chips y +18 Mult.',
  },
  'uma-mejiro-ramonu-ember': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Brasas de Invierno: Cada carta Glass o con Sello Rojo que puntúa otorga +14 Mult; cada carta Polychrome otorga +35 Chips.',
  },
  'uma-orfevre': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Soberanía Dorada: Otorga +X0.2 Mult por cada $10 que poseas actualmente (máximo X2.0 Mult con $50).',
  },
  'uma-gentildonna': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Chips',
    effectText:
      'Potencia colosal: Cada Stone Card o Rey (K) que puntúa otorga +65 Chips y +6 Mult.',
  },
  'uma-duramente': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Latido de estirpe: Gana +X0.15 Mult permanente cada vez que juegas una mano donde puntúan exactamente 5 cartas.',
  },
  'uma-jungle-pocket': {
    rarity: 'Common',
    cost: 5,
    category: '+Mult',
    effectText:
      'Rugido del Derby: Si la mano jugada NO es High Card ni Pair, otorga +30 Chips y +14 Mult.',
  },
  'uma-satono-diamond': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Economía',
    effectText:
      'Cada 7 o Diamonds (♦) con Edición o Sello que puntúa otorga +$2 y +8 Mult; los demás ♦ puntuados dan +15 Chips.',
  },
  'uma-tamamo-cross': {
    rarity: 'Uncommon',
    cost: 6,
    category: '+Mult',
    effectText:
      'Relámpago Blanco: Si tienes $12 o menos al puntuar, otorga +50 Chips y +20 Mult.',
  },
  'uma-twin-turbo': {
    rarity: 'Common',
    cost: 4,
    category: '+Chips',
    effectText:
      'Turbo Booooost: +90 Chips en tu 1.ª mano de la ronda, y reduce en -25 Chips por cada mano jugada tras ella (mín. +15).',
  },
  'uma-nice-nature': {
    rarity: 'Common',
    cost: 5,
    category: 'Mixto',
    effectText:
      'Eterno 3.er puesto: Si juegas exactamente 3 cartas o tu dinero termina en 3 ($3, $13, $23...), otorga +33 Chips y +9 Mult.',
  },
  'uma-seiun-sky': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Economía',
    effectText:
      'Plan Maestro: Ganas +$2 al final de cada ronda (o +$4 si descartaste exactamente 1 carta en algún descarte de esa ronda).',
  },
  'uma-smart-falcon': {
    rarity: 'Common',
    cost: 5,
    category: '+Mult',
    effectText:
      'Escenario Umadol: Otorga +4 Mult por cada palo único distinto que permanezca en tu mano sin jugar (hasta +16 Mult).',
  },
  'uma-tazuna-hayakawa': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Regla',
    effectText:
      'Recepción de Tracen: +1 Descarte al iniciar cada Blind, además de +25 Chips y +4 Mult estables en cada mano.',
  },
  'uma-eishin-flash': {
    rarity: 'Rare',
    cost: 7,
    category: 'Retrigger',
    effectText:
      '★ Precisión Alemana: Si juegas exactamente 5 cartas, o un Pair / Two Pair / Straight, reactiva todas las cartas que puntúan 1 vez y gana +X0.15 Mult permanente.',
    mvpNote: '★ Favorita de DAG: perfecta para combos de Sellos, Ediciones y manos de 5 cartas.',
  },
  'uma-eishin-flash-zirkus': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      '★ Función Estelar: Cada carta con Edición o Sello que puntúa otorga +30 Chips y +10 Mult. Además otorga X1.85 Mult (X2.25 Mult en tu 1.ª mano o junto a Eishin Flash [Danke schön]).',
    mvpNote: '★ Favorita de DAG: forma dúo estelar con Eishin Flash [Danke schön].',
  },
};

export const UMAMUSUME_JOKER_SPECS: JokerSpec[] = UMAMUSUME_CARDS.map((card, index) => {
  const meta = UMAMUSUME_JOKER_META[card.id];
  const displayName =
    card.id === 'uma-eishin-flash'
      ? 'Eishin Flash [Danke schön]'
      : card.id === 'uma-eishin-flash-zirkus'
      ? 'Eishin Flash [Zirkus der Träume]'
      : card.id === 'uma-mejiro-ramonu-ember'
      ? 'Mejiro Ramonu [Ember]'
      : card.title;
  return {
    id: card.id,
    number: 151 + index,
    name: displayName,
    rarity: meta.rarity,
    cost: meta.cost,
    sellValue: Math.max(2, Math.floor(meta.cost / 2)),
    effectText: meta.effectText,
    category: meta.category,
    imageUrl: card.imageUrl ?? '',
    mvpNote: meta.mvpNote,
    isUmamusume: true,
  };
});

export const UMAMUSUME_JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  UMAMUSUME_JOKER_SPECS.map((j) => [j.id, j])
);
