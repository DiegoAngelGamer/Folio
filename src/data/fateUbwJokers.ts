import { FATE_UBW_CARDS } from './fateUbwCatalog';
import type { BalatroJokerRarity } from './balatroCatalog';
import type { JokerEffectCategory, JokerSpec } from './daglatroCatalog';

interface FateUbwJokerRuleMeta {
  rarity: BalatroJokerRarity;
  cost: number;
  category: JokerEffectCategory;
  effectText: string;
  mvpNote?: string;
}

const FATE_UBW_META: Record<string, FateUbwJokerRuleMeta> = {
  'ubw-shirou': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Trace On: Al jugar una carta con Edición o Mejora, copia ese efecto en 1 carta sin mejora de tu mano (1 por mano). Suma +25 Chips y +6 Mult por cada carta Forjada que puntúe.',
    mvpNote: 'Replica ediciones y mejoras por toda tu baraja.',
  },
  'ubw-rin': {
    rarity: 'Rare',
    cost: 7,
    category: 'Economía',
    effectText:
      'Hechicería de Joyas: Al terminar cada ronda guarda hasta $4 en tu Joya Carmesí. En la 1.ª mano de cada Boss Blind la detona: +3 Mult por cada $1 guardado y recupera la mitad en dinero.',
    mvpNote: 'Almacena poder mágico para estallar al Jefe.',
  },
  'ubw-saber': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Viento Invisible: Tus Spades (♠) ignoran debilitaciones de Boss Blinds. Inicia en X1.4 Mult y gana +X0.3 Mult (hasta X3.5) al superar una Blind en 2 manos o menos.',
  },
  'ubw-archer': {
    rarity: 'Rare',
    cost: 8,
    category: 'Mixto',
    effectText:
      'Doble Filo: Si puntúa un número par (>0) de cartas negras (♠/♣), reactiva la 1.ª carta. Si además puntúa un número par (>0) de rojas (♥/♦), otorga X1.8 Mult. Cada Forjada suma +15 Chips permanentes.',
  },
  'ubw-lancer': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'XMult',
    effectText:
      'Gáe Bolg: 1 vez por ronda, si tu mano puntúa menos del 65% del objetivo pero incluye Hearts (♥) o Diamonds (♦), invierte causa y efecto y duplica el puntaje total (X2 Mult final).',
    mvpNote: 'Salva manos justas invirtiendo el resultado.',
  },
  'ubw-caster': {
    rarity: 'Rare',
    cost: 7,
    category: 'Economía',
    effectText:
      'Rule Breaker: Al descartar 4 o más cartas de al menos 3 palos distintos, rompe la atadura: graba un Sello de Mando en 1 carta sin sello de tu mano y otorga +$4.',
  },
  'ubw-rider': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'XMult',
    effectText:
      'Ojos Místicos: Toda figura (J, Q, K) jugada que NO puntúe queda petrificada en Stone Card. Cada Stone Card que puntúe otorga X1.2 Mult.',
  },
  'ubw-gilgamesh': {
    rarity: 'Rare',
    cost: 9,
    category: 'Economía',
    effectText:
      'Tesorería de Uruk: X1.2 Mult base y +X0.05 Mult por cada $1 por encima de $10 (hasta X4 Mult). Además, cada Gold Card o carta con Gold Seal que puntúa se reactiva 1 vez adicional.',
  },
  'ubw-assassin': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Retrigger',
    effectText:
      'Tsubame Gaeshi: Si juegas exactamente 3 cartas, la carta central ejecuta tres cortes simultáneos: se reactiva 2 veces adicionales y gana +12 Chips por cada corte.',
  },
  'ubw-ubw': {
    rarity: 'Legendary',
    cost: 20,
    category: 'XMult',
    effectText:
      'Mármol de Realidad: X2 Mult base y +X0.12 Mult por cada carta con Edición o Mejora en tu baraja. Al jugar, 1 de 2 prob. de proyectar Forjada en 1 carta puntuada. Al vencer un Boss Blind, crea 1 copia Forjada de tu mejor carta y 1 Espectral Negativo.',
    mvpNote: 'Legendario: convierte toda tu baraja en una forja infinita.',
  },
};

const FATE_UBW_JOKER_IDS = Object.keys(FATE_UBW_META);

export const FATE_UBW_JOKER_SPECS: JokerSpec[] = FATE_UBW_JOKER_IDS.flatMap((id, index) => {
  const card = FATE_UBW_CARDS.find((c) => c.id === id);
  const meta = FATE_UBW_META[id];
  if (!card || !meta) return [];
  return [
    {
      id: card.id,
      number: 401 + index,
      name: card.title,
      rarity: meta.rarity,
      cost: meta.cost,
      sellValue: Math.max(2, Math.floor(meta.cost / 2)),
      effectText: meta.effectText,
      category: meta.category,
      imageUrl: card.imageUrl ?? '',
      mvpNote: meta.mvpNote,
      isFateUbw: true,
    } satisfies JokerSpec,
  ];
});

export const FATE_UBW_JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  FATE_UBW_JOKER_SPECS.map((j) => [j.id, j])
);
