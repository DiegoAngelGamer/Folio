import { WARFRAME_CARDS } from './catalog';
import type { BalatroJokerRarity } from './balatroCatalog';
import type { JokerEffectCategory, JokerSpec } from './daglatroCatalog';

interface WarframeJokerRuleMeta {
  rarity: BalatroJokerRarity;
  cost: number;
  category: JokerEffectCategory;
  effectText: string;
  mvpNote?: string;
}

export const WARFRAME_PRIME_TO_BASE: Record<string, string> = {
  'wf-excalibur-prime': 'wf-excalibur',
  'wf-mag-prime': 'wf-mag',
  'wf-volt-prime': 'wf-volt',
  'wf-ember-prime': 'wf-ember',
  'wf-mesa-prime': 'wf-mesa',
  'wf-saryn-prime': 'wf-saryn',
  'wf-valkyr-prime': 'wf-valkyr',
  'wf-nova-prime': 'wf-nova',
  'wf-octavia-prime': 'wf-octavia',
  'wf-chroma-prime': 'wf-chroma',
};

export function isPrimeWarframeId(jokerId: string): boolean {
  return Object.prototype.hasOwnProperty.call(WARFRAME_PRIME_TO_BASE, jokerId);
}

export function resolveWarframeRuleId(jokerId: string): string {
  return WARFRAME_PRIME_TO_BASE[jokerId] ?? jokerId;
}

const WARFRAME_BASE_META: Record<string, WarframeJokerRuleMeta> = {
  'wf-excalibur': {
    rarity: 'Common',
    cost: 5,
    category: 'Mixto',
    effectText:
      'Espada Exaltada: +30 Chips y +6 Mult. Cada Spades (♠) que puntúa gana +12 Chips permanentes durante esta partida.',
  },
  'wf-excalibur-umbra': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Aullido Dax: X1.75 Mult si la mano jugada no es High Card. En Boss Blinds gana +X0.35 Mult permanente (1 vez por Boss) y protege a Spades (♠) de debilitaciones.',
    mvpNote: 'Único (no Prime): hereda voluntad Dax contra Jefes del Vacío.',
  },
  'wf-mag': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Magnetize: Por cada carta jugada que NO puntúa en la mano, otorga +30 Chips y +5 Mult. Si hay alguna Steel o Stone jugada/en mano, +X0.5 Mult.',
  },
  'wf-volt': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Retrigger',
    effectText:
      'Velocidad Voltaica: La última carta que puntúa de cada mano se reactiva 1 vez adicional (2 veces si usaste al menos 1 Descarte en la ronda) y suma +20 Chips.',
  },
  'wf-ember': {
    rarity: 'Rare',
    cost: 7,
    category: 'Mixto',
    effectText:
      'Inferno Térmico: +40 Chips y +8 Mult. Escala +4 Mult permanente por cada jugada si tienes cartas o Comodines En Llamas; 1 de 2 prob. de encender En Llamas una carta sin edición.',
    mvpNote: 'Sinergia directa con la edición En Llamas (Ablaze).',
  },
  'wf-mesa': {
    rarity: 'Rare',
    cost: 7,
    category: 'XMult',
    effectText:
      'Reguladoras: Dispara X1.25 Mult por cada carta consecutiva del mismo palo en la mano. Si puntúan 5 cartas con 0 Descartes restantes, gana +X0.15 Mult permanente.',
  },
  'wf-saryn': {
    rarity: 'Rare',
    cost: 8,
    category: 'Mixto',
    effectText:
      'Esporas Corrosivas: Cada palo distinto que puntúa añade +1 Espora (+2 Mult por Espora acumulada). Además, cada Clubs (♣) que puntúa otorga +25 Chips.',
  },
  'wf-valkyr': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'XMult',
    effectText:
      'Histeria: Otorga X2.35 Mult con 0 Descartes restantes o a partir de tu 3.ª mano. Si descartas exactamente 1 carta de rango 2–6, la destruye y gana +X0.2 Mult.',
  },
  'wf-nova': {
    rarity: 'Rare',
    cost: 7,
    category: 'Mixto',
    effectText:
      'Imprimación Molecular: Cada carta Stone, Glass o con Sello que puntúa detona (+60 Chips y +6 Mult). En tu última mano restante de la ronda otorga X2 Mult.',
  },
  'wf-octavia': {
    rarity: 'Uncommon',
    cost: 6,
    category: 'Mixto',
    effectText:
      'Mandacordio 4/4: Cambia de compás en cada mano: 1º +70 Chips, 2º +14 Mult, 3º X1.65 Mult, 4º +$5 y +1 Nivel a la mano jugada.',
  },
  'wf-chroma': {
    rarity: 'Rare',
    cost: 8,
    category: 'Mixto',
    effectText:
      'Efigie Elemental: Rota tras cada mano entre Fuego (+18 Mult), Hielo (+130 Chips), Eléctrico (+$5 al puntuar) y Toxina (X2 Mult).',
  },
  'wf-uriel': {
    rarity: 'Legendary',
    cost: 20,
    category: 'XMult',
    effectText:
      'Nihilidad Ígnea: X2.5 Mult base y +X0.35 Mult adicional por cada carta En Llamas en tu baraja. Al superar una Blind, prende En Llamas a 1 carta sin edición.',
    mvpNote: 'Reliquia Prex legendaria: escala exponencialmente con cartas En Llamas.',
  },
  'wf-jade': {
    rarity: 'Rare',
    cost: 8,
    category: 'Economía',
    effectText:
      'Coro Esmeralda: En tu 1.ª mano de la ronda crea 1 Consumible aleatorio si hay hueco. Otorga +25 Chips y +6 Mult por cada Consumible equipado (+$3 extra en Boss Blind).',
  },
  'wf-stalker': {
    rarity: 'Rare',
    cost: 8,
    category: 'XMult',
    effectText:
      'Cazador Tenno: Otorga X1.5 Mult en Blinds normales y X2.5 Mult contra Boss Blinds. Gana +X0.2 Mult permanente cada vez que omites una Blind o derrotas a un Jefe.',
  },
  'wf-jade-stalker': {
    rarity: 'Legendary',
    cost: 20,
    category: 'XMult',
    effectText:
      'Juramento de Jade: Otorga X2 Mult (X3.5 Mult si equipas también a Jade o Stalker). Además cada carta en mano sin jugar aporta +20 Chips y +4 Mult.',
    mvpNote: 'Dúo legendario: forma sinergia absoluta junto a Jade o Stalker.',
  },
};

export const WARFRAME_JOKER_SPECS: JokerSpec[] = WARFRAME_CARDS.map((card, index) => {
  const baseId = resolveWarframeRuleId(card.id);
  const isPrime = isPrimeWarframeId(card.id);
  const baseMeta = WARFRAME_BASE_META[baseId];
  const baseCardTitle = WARFRAME_CARDS.find((c) => c.id === baseId)?.title ?? card.title;
  const rarity: BalatroJokerRarity = isPrime
    ? baseMeta.rarity === 'Common'
      ? 'Uncommon'
      : baseMeta.rarity
    : baseMeta.rarity;
  const cost = isPrime ? baseMeta.cost + 2 : baseMeta.cost;
  const effectText = isPrime
    ? `[Prime · Edición garantizada] Mismo efecto que ${baseCardTitle} — ${baseMeta.effectText}`
    : baseMeta.effectText;

  return {
    id: card.id,
    number: 201 + index,
    name: card.title,
    rarity,
    cost,
    sellValue: Math.max(2, Math.floor(cost / 2)),
    effectText,
    category: baseMeta.category,
    imageUrl: card.imageUrl ?? '',
    mvpNote: isPrime
      ? `Reliquia Orokin Prime: rara en sobres y siempre aparece con Edición.`
      : baseMeta.mvpNote,
    isWarframe: true,
    isPrime,
    baseWarframeId: baseId,
  };
});

export const WARFRAME_JOKER_MAP: Record<string, JokerSpec> = Object.fromEntries(
  WARFRAME_JOKER_SPECS.map((j) => [j.id, j])
);
