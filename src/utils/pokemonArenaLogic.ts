import { CARD_MAP, POKEMON_CARDS, POKEMON_PIKACHU_COSTUME_IDS } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import {
  ELEMENT_VISUALS,
  LOANER_POKEMON_IDS,
  POKEMON_CARD_STATS,
  type PokemonElementType,
  type PokemonFighterRole,
  type SignatureMoveEffect,
} from '../data/pokemonStats';
import type { FinishId, OwnedCardInstance } from '../types/cards';

export type ArenaWeather = 'clear' | 'sun' | 'rain' | 'electric' | 'cosmos';

export interface WeatherVisualSpec {
  id: ArenaWeather;
  label: string;
  shortLabel: string;
  boostedTypes: PokemonElementType[];
  accentHex: string;
  description: string;
}

export const ARENA_WEATHER_VISUALS: Record<ArenaWeather, WeatherVisualSpec> = {
  clear: {
    id: 'clear',
    label: 'Cielo Despejado',
    shortLabel: 'Despejado',
    boostedTypes: [],
    accentHex: '#64748B',
    description: 'Sin alteraciones climáticas; todos los tipos luchan en igualdad.',
  },
  sun: {
    id: 'sun',
    label: 'Sol Abrasador',
    shortLabel: 'Sol ×1.2',
    boostedTypes: ['Fuego', 'Planta'],
    accentHex: '#EA580C',
    description: 'Potencia en +20% los ataques de tipo Fuego y Planta.',
  },
  rain: {
    id: 'rain',
    label: 'Lluvia Torrencial',
    shortLabel: 'Lluvia ×1.2',
    boostedTypes: ['Agua', 'Tierra'],
    accentHex: '#0284C7',
    description: 'Potencia en +20% los ataques de tipo Agua y Tierra.',
  },
  electric: {
    id: 'electric',
    label: 'Campo Eléctrico',
    shortLabel: 'Eléctrico ×1.2',
    boostedTypes: ['Eléctrico', 'Acero'],
    accentHex: '#CA8A04',
    description: 'Potencia en +20% los ataques de tipo Eléctrico y Acero.',
  },
  cosmos: {
    id: 'cosmos',
    label: 'Nebulosa Astral',
    shortLabel: 'Cosmos ×1.2',
    boostedTypes: ['Psíquico', 'Dragón', 'Hada', 'Siniestro'],
    accentHex: '#7C3AED',
    description: 'Potencia en +20% los movimientos Psíquico, Dragón, Hada y Siniestro.',
  },
};

const EFFECTIVENESS_TABLE: Record<PokemonElementType, Partial<Record<PokemonElementType, number>>> = {
  Fuego: { Planta: 1.35, Acero: 1.35, Hada: 1.15, Agua: 0.78, Fuego: 0.8, Dragón: 0.82, Tierra: 0.82 },
  Agua: { Fuego: 1.35, Tierra: 1.35, Planta: 0.78, Agua: 0.8, Dragón: 0.82 },
  Planta: { Agua: 1.35, Tierra: 1.35, Fuego: 0.78, Planta: 0.8, Acero: 0.82, Dragón: 0.82 },
  Eléctrico: { Agua: 1.35, Dragón: 0.85, Eléctrico: 0.8, Planta: 0.82, Tierra: 0.75 },
  Psíquico: { Tierra: 1.2, Fuego: 1.15, Siniestro: 0.75, Acero: 0.8, Psíquico: 0.82 },
  Siniestro: { Psíquico: 1.38, Hada: 0.78, Siniestro: 0.82 },
  Dragón: { Dragón: 1.38, Acero: 0.82, Hada: 0.75 },
  Tierra: { Fuego: 1.35, Eléctrico: 1.35, Acero: 1.3, Planta: 0.78 },
  Acero: { Hada: 1.38, Tierra: 1.15, Fuego: 0.78, Agua: 0.82, Eléctrico: 0.82, Acero: 0.82 },
  Hada: { Dragón: 1.38, Siniestro: 1.35, Fuego: 0.82, Acero: 0.78 },
};

export type EffectivenessVerdict = 'Superefectivo' | 'Neutro' | 'Resistido';

export function getElementEffectiveness(
  attackType: PokemonElementType,
  defenderPrimary: PokemonElementType,
  defenderSecondary?: PokemonElementType
): { multiplier: number; verdict: EffectivenessVerdict } {
  const m1 = EFFECTIVENESS_TABLE[attackType]?.[defenderPrimary] ?? 1;
  const m2 = defenderSecondary ? (EFFECTIVENESS_TABLE[attackType]?.[defenderSecondary] ?? 1) : 1;
  const raw = m1 * m2;
  const multiplier = Math.round(Math.max(0.72, Math.min(1.48, raw)) * 100) / 100;
  const verdict: EffectivenessVerdict =
    multiplier >= 1.15 ? 'Superefectivo' : multiplier <= 0.86 ? 'Resistido' : 'Neutro';
  return { multiplier, verdict };
}

export interface ArenaFighter {
  slotIndex: number;
  instanceId: string;
  cardId: string;
  finishId: FinishId;
  title: string;
  subtitle: string;
  imageUrl?: string;
  type: PokemonElementType;
  secondaryType?: PokemonElementType;
  role: PokemonFighterRole;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  shield: number;
  burnTurns: number;
  speedBoostTurns: number;
  atkBoostPercent: number;
  moveName: string;
  moveType: PokemonElementType;
  moveCost: 2 | 3;
  movePower: number;
  moveEffect: SignatureMoveEffect;
  moveDesc: string;
  traitName: string;
  traitDesc: string;
  rarityBonusPct: number;
  optimalHarmony: boolean;
  isLoaner: boolean;
}

export interface SquadSelectionEntry {
  instanceId: string;
  cardId: string;
  finishId: FinishId;
  isLoaner: boolean;
}

export interface TeamSynergyBonus {
  id: string;
  title: string;
  description: string;
  hpBonus: number;
  atkPctBonus: number;
  defPctBonus: number;
  spdPctBonus: number;
  signaturePctBonus: number;
  startingEnergyBonus: number;
}

const EEVEELUTION_SET = new Set([
  'pk-eevee-twm',
  'pk-eevee-svp',
  'pk-espeon-vmax',
  'pk-espeon-v',
  'pk-umbreon-vmax',
  'pk-umbreon-ex',
  'pk-leafeon-vmax',
  'pk-glaceon-v',
  'pk-sylveon-vmax',
  'pk-flareon-v',
  'pk-vaporeon-v',
  'pk-jolteon-v',
]);

const HOENN_LEGEND_SET = new Set([
  'pk-groudon-paradox',
  'pk-groudon-magma',
  'pk-kyogre-aqua',
  'pk-kyogre-primal',
  'pk-rayquaza-v',
  'pk-latias-ex',
  'pk-latios',
  'pk-milotic-tg',
  'pk-altaria-gg',
  'pk-swablu-gg',
  'pk-ralts-sv1',
  'pk-kirlia-sv1',
  'pk-slakoth-ssp',
  'pk-spheal-ssp',
  'pk-feebas-ssp',
  'pk-snorunt-par',
]);

const KANTO_SET = new Set([
  'pk-bulbasaur-151',
  'pk-bulbasaur-scr',
  'pk-ivysaur-151',
  'pk-venusaur-151',
  'pk-charmander-151',
  'pk-charmander-svp',
  'pk-charmeleon-151',
  'pk-charizard-151',
  'pk-charizard-obf',
  'pk-mega-charizard-x',
  'pk-charizard-v',
  'pk-squirtle-151',
  'pk-squirtle-scr',
  'pk-wartortle-151',
  'pk-blastoise-151',
  'pk-pikachu-151',
  'pk-pikachu-cz',
  'pk-raichu-base',
  'pk-caterpie-151',
  'pk-pidgey-obf',
  'pk-pidgeotto-obf',
  'pk-pidgeot-jungle',
  'pk-clefairy-mpo',
  'pk-vulpix-meb',
  'pk-ninetales',
  'pk-jigglypuff-jungle',
  'pk-wigglytuff-mpf',
  'pk-gloom-obf',
  'pk-psyduck-151',
  'pk-psyduck-mah',
  'pk-meowth-mpo',
  'pk-arcanine-base',
  'pk-poliwhirl-151',
  'pk-poliwrath-base',
  'pk-alakazam-151',
  'pk-machoke-151',
  'pk-machamp-base',
  'pk-slowpoke-sv1',
  'pk-magneton-base',
  'pk-drowzee-sv1',
  'pk-gastly-tef',
  'pk-haunter-mpr',
  'pk-gengar-fossil',
  'pk-gengar-tg',
  'pk-mega-gengar',
  'pk-cubone-jungle',
  'pk-chansey-twm',
  'pk-tangela-151',
  'pk-mrmime-151',
  'pk-scyther-jungle',
  'pk-electabuzz-base',
  'pk-magmar-base',
  'pk-gyarados-base',
  'pk-lapras-fossil',
  'pk-ditto-fossil',
  'pk-eevee-twm',
  'pk-eevee-svp',
  'pk-omanyte-151',
  'pk-kabutops-fossil',
  'pk-snorlax-promo',
  'pk-snorlax-tg',
  'pk-dragonair-151',
  'pk-dragonite-v',
  'pk-nidoqueen-pocket',
  'pk-nidoqueen-jungle',
  'pk-nidoking-151',
  'pk-zapdos-151',
  'pk-mew-bubble',
  'pk-mewtwo-vstar',
  'pk-mewtwo-rocket',
]);

const PALDEA_SET = new Set([
  'pk-clodsire-paldea',
  'pk-clodsire-pocket',
  'pk-mareanie-silver',
  'pk-mareanie-celestial',
  'pk-wooper-paldea',
  'pk-sprigatito-paldea',
  'pk-fuecoco-paldea',
  'pk-quaxly-paldea',
  'pk-tinkatink-paldea',
  'pk-tinkatuff-paldea',
  'pk-tinkaton-paldea',
  'pk-lechonk-obf',
  'pk-fidough-sv1',
  'pk-wiglett-sv1',
  'pk-greavard-sv1',
  'pk-tyranitar-paldea',
]);

const PIKACHU_COSTUME_SET = new Set<string>(POKEMON_PIKACHU_COSTUME_IDS);

export function computePokemonFighterStats(
  cardId: string,
  finishId: FinishId,
  options: { isLoaner?: boolean; instanceId?: string; slotIndex?: number; scaleMultiplier?: number } = {}
): ArenaFighter {
  const profile = POKEMON_CARD_STATS[cardId] ?? POKEMON_CARD_STATS[LOANER_POKEMON_IDS[0]];
  const cardDef = CARD_MAP[cardId];
  const finishSpec = FINISH_MAP[finishId] ?? FINISH_MAP.matte;

  const isLoaner = Boolean(options.isLoaner);
  const rarityRatio = Math.max(0, Math.min(20, (finishSpec?.order ?? 1) - 1)) / 20;
  const optimalHarmony = Boolean(cardDef && cardDef.defaultFinishId === finishId && !isLoaner);

  const rarityMultiplier = 1 + rarityRatio * 0.28 + (optimalHarmony ? 0.08 : 0);
  const loanerMultiplier = isLoaner ? 0.82 : 1;
  const externalScale = options.scaleMultiplier ?? 1;
  const totalMult = rarityMultiplier * loanerMultiplier * externalScale;

  const maxHp = Math.max(85, Math.round(profile.baseHp * totalMult));
  const atk = Math.max(20, Math.round(profile.baseAtk * totalMult));
  const def = Math.max(15, Math.round(profile.baseDef * totalMult));
  const spd = Math.max(20, Math.round(profile.baseSpd * totalMult));
  const rarityBonusPct = Math.round((rarityMultiplier - 1) * 100);

  return {
    slotIndex: options.slotIndex ?? 0,
    instanceId: options.instanceId ?? `arena-${cardId}-${options.slotIndex ?? 0}`,
    cardId,
    finishId,
    title: cardDef?.title ?? cardId,
    subtitle: cardDef?.subtitle ?? '',
    imageUrl: cardDef?.imageUrl,
    type: profile.type,
    secondaryType: profile.secondaryType,
    role: profile.role,
    hp: maxHp,
    maxHp,
    atk,
    def,
    spd,
    shield: 0,
    burnTurns: 0,
    speedBoostTurns: 0,
    atkBoostPercent: 0,
    moveName: profile.moveName,
    moveType: profile.moveType,
    moveCost: profile.moveCost,
    movePower: profile.movePower,
    moveEffect: profile.moveEffect,
    moveDesc: profile.moveDesc,
    traitName: profile.traitName,
    traitDesc: profile.traitDesc,
    rarityBonusPct,
    optimalHarmony,
    isLoaner,
  };
}

export function evaluateTeamSynergies(entries: SquadSelectionEntry[]): TeamSynergyBonus[] {
  const synergies: TeamSynergyBonus[] = [];
  const cardIds = entries.map((e) => e.cardId);

  const pikaCount = cardIds.filter((id) => PIKACHU_COSTUME_SET.has(id)).length;
  if (pikaCount >= 2) {
    synergies.push({
      id: 'syn-pika-camerino',
      title: 'Camerino Pikachu',
      description: `${pikaCount} Pikachus disfrazados: +10% VEL y +1⚡ inicial.`,
      hpBonus: 0,
      atkPctBonus: 0,
      defPctBonus: 0,
      spdPctBonus: 10,
      signaturePctBonus: 0,
      startingEnergyBonus: 1,
    });
  }

  const eeveeCount = cardIds.filter((id) => EEVEELUTION_SET.has(id)).length;
  if (eeveeCount >= 2) {
    synergies.push({
      id: 'syn-eevee-link',
      title: 'Vínculo Eeveelution',
      description: `${eeveeCount} evoluciones de Eevee: +8% ATQ y +8% DEF.`,
      hpBonus: 0,
      atkPctBonus: 8,
      defPctBonus: 8,
      spdPctBonus: 0,
      signaturePctBonus: 0,
      startingEnergyBonus: 0,
    });
  }

  const hoennCount = cardIds.filter((id) => HOENN_LEGEND_SET.has(id)).length;
  if (hoennCount >= 2) {
    synergies.push({
      id: 'syn-hoenn-primal',
      title: 'Trío Primordial Hoenn',
      description: `${hoennCount} combatientes de Hoenn: +12% daño característico.`,
      hpBonus: 0,
      atkPctBonus: 0,
      defPctBonus: 0,
      spdPctBonus: 0,
      signaturePctBonus: 12,
      startingEnergyBonus: 0,
    });
  }

  const kantoCount = cardIds.filter((id) => KANTO_SET.has(id)).length;
  if (kantoCount >= 2) {
    synergies.push({
      id: 'syn-kanto-151',
      title: 'Leyendas de Kanto 151',
      description: `${kantoCount} clásicos de Kanto: +12 PS máx para todo el equipo.`,
      hpBonus: 12,
      atkPctBonus: 0,
      defPctBonus: 0,
      spdPctBonus: 0,
      signaturePctBonus: 0,
      startingEnergyBonus: 0,
    });
  }

  const paldeaCount = cardIds.filter((id) => PALDEA_SET.has(id)).length;
  if (paldeaCount >= 2) {
    synergies.push({
      id: 'syn-paldea-crown',
      title: 'Corona de Paldea & Toxinas',
      description: `${paldeaCount} combatientes de Paldea: +10% DEF táctica.`,
      hpBonus: 0,
      atkPctBonus: 0,
      defPctBonus: 10,
      spdPctBonus: 0,
      signaturePctBonus: 0,
      startingEnergyBonus: 0,
    });
  }

  const optimalCount = entries.filter((e) => {
    const def = CARD_MAP[e.cardId];
    return !e.isLoaner && def && def.defaultFinishId === e.finishId;
  }).length;
  if (optimalCount >= 2) {
    synergies.push({
      id: 'syn-optimal-harmony',
      title: 'Armonía Física Óptima',
      description: `${optimalCount} cartas en acabado óptimo: +8% ATQ y +1⚡ inicial.`,
      hpBonus: 0,
      atkPctBonus: 8,
      defPctBonus: 0,
      spdPctBonus: 0,
      signaturePctBonus: 0,
      startingEnergyBonus: 1,
    });
  }

  // Fallback elemental variety synergy if 3 distinct primary types and no other synergy
  const distinctTypes = new Set(
    cardIds.map((id) => POKEMON_CARD_STATS[id]?.type).filter(Boolean)
  );
  if (distinctTypes.size >= 3) {
    synergies.push({
      id: 'syn-tri-element',
      title: 'Tríada Elemental',
      description: '3 tipos distintos en el equipo: +6% ATQ y +6% VEL.',
      hpBonus: 0,
      atkPctBonus: 6,
      defPctBonus: 0,
      spdPctBonus: 6,
      signaturePctBonus: 0,
      startingEnergyBonus: 0,
    });
  }

  return synergies;
}

export function buildSquadFighters(
  entries: SquadSelectionEntry[],
  scaleMultiplier = 1
): { fighters: ArenaFighter[]; synergies: TeamSynergyBonus[]; startingEnergy: number } {
  const synergies = evaluateTeamSynergies(entries);
  const totals = synergies.reduce(
    (acc, s) => ({
      hpBonus: acc.hpBonus + s.hpBonus,
      atkPctBonus: acc.atkPctBonus + s.atkPctBonus,
      defPctBonus: acc.defPctBonus + s.defPctBonus,
      spdPctBonus: acc.spdPctBonus + s.spdPctBonus,
      startingEnergyBonus: acc.startingEnergyBonus + s.startingEnergyBonus,
    }),
    { hpBonus: 0, atkPctBonus: 0, defPctBonus: 0, spdPctBonus: 0, startingEnergyBonus: 0 }
  );

  const fighters = entries.map((entry, idx) => {
    const f = computePokemonFighterStats(entry.cardId, entry.finishId, {
      isLoaner: entry.isLoaner,
      instanceId: entry.instanceId,
      slotIndex: idx,
      scaleMultiplier,
    });
    const boostedMaxHp = f.maxHp + totals.hpBonus;
    const boostedAtk = Math.round(f.atk * (1 + totals.atkPctBonus / 100));
    const boostedDef = Math.round(f.def * (1 + totals.defPctBonus / 100));
    const boostedSpd = Math.round(f.spd * (1 + totals.spdPctBonus / 100));
    const initialShield =
      idx === 0 && (f.role === 'Vanguardia' || f.traitDesc.toLowerCase().includes('escudo'))
        ? 14
        : 0;
    return {
      ...f,
      hp: boostedMaxHp,
      maxHp: boostedMaxHp,
      atk: boostedAtk,
      def: boostedDef,
      spd: boostedSpd,
      shield: initialShield,
    };
  });

  const leadBonus = fighters[0]?.role === 'Estratega' ? 1 : 0;
  const startingEnergy = Math.min(5, 2 + totals.startingEnergyBonus + leadBonus);
  return { fighters, synergies, startingEnergy };
}

export function getBestPokemonInstancesForArena(cards: OwnedCardInstance[]): OwnedCardInstance[] {
  const onlyPokemon = cards.filter((c) => CARD_MAP[c.cardId]?.series === 'Pokémon');
  // One best copy per unique cardId first (higher finish order / optimal match), plus remaining sorted
  const sorted = [...onlyPokemon].sort((a, b) => {
    const aOpt = CARD_MAP[a.cardId]?.defaultFinishId === a.finishId ? 1 : 0;
    const bOpt = CARD_MAP[b.cardId]?.defaultFinishId === b.finishId ? 1 : 0;
    const aOrder = FINISH_MAP[a.finishId]?.order ?? 1;
    const bOrder = FINISH_MAP[b.finishId]?.order ?? 1;
    return bOrder + bOpt * 3 - (aOrder + aOpt * 3) || a.serial - b.serial;
  });
  const seenCardIds = new Set<string>();
  const uniqueBest: OwnedCardInstance[] = [];
  for (const card of sorted) {
    if (seenCardIds.has(card.cardId)) continue;
    seenCardIds.add(card.cardId);
    uniqueBest.push(card);
  }
  return uniqueBest;
}

export function createLoanerSquadEntry(cardId: string, index: number): SquadSelectionEntry {
  return {
    instanceId: `loaner-${cardId}-${index}`,
    cardId,
    finishId: 'matte',
    isLoaner: true,
  };
}

export interface ArenaCupDef {
  id: string;
  code: string;
  title: string;
  rivalName: string;
  rivalTitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  weather: ArenaWeather;
  description: string;
  rewardCoins: number;
  firstClearBonusCoins: number;
  enemyScale: number;
  enemyTeam: Array<{ cardId: string; finishId: FinishId }>;
}

export const ARENA_CUPS: ArenaCupDef[] = [
  {
    id: 'copa-kanto-151',
    code: 'COPA-01',
    title: 'Copa Kanto 151',
    rivalName: 'Entrenadora Hoja',
    rivalTitle: 'Academia Meseta Añil',
    difficulty: 1,
    weather: 'clear',
    description: 'Combate de apertura equilibrado frente al trío clásico de Kanto.',
    rewardCoins: 120,
    firstClearBonusCoins: 140,
    enemyScale: 0.88,
    enemyTeam: [
      { cardId: 'pk-bulbasaur-151', finishId: 'linen' },
      { cardId: 'pk-charmander-151', finishId: 'glossy' },
      { cardId: 'pk-squirtle-151', finishId: 'reverse-holo' },
    ],
  },
  {
    id: 'copa-pikachu-cosplay',
    code: 'COPA-02',
    title: 'Festival Pikachu Cosplay',
    rivalName: 'Director del Camerino',
    rivalTitle: 'Circuito Eléctrico',
    difficulty: 2,
    weather: 'electric',
    description: 'Campo Eléctrico permanente; ataques Eléctrico y Acero reciben +20%.',
    rewardCoins: 150,
    firstClearBonusCoins: 170,
    enemyScale: 0.96,
    enemyTeam: [
      { cardId: 'pk-pika-mario', finishId: 'holo' },
      { cardId: 'pk-pika-luigi', finishId: 'holo' },
      { cardId: 'pk-pika-vangogh', finishId: 'refractor' },
    ],
  },
  {
    id: 'copa-eeveelution',
    code: 'COPA-03',
    title: 'Círculo Eeveelution',
    rivalName: 'Maestra Kimono',
    rivalTitle: 'Santuario Lunar',
    difficulty: 3,
    weather: 'cosmos',
    description: 'Sinergia Eeveelution bajo Nebulosa Astral: relevos rápidos y golpes críticos.',
    rewardCoins: 185,
    firstClearBonusCoins: 200,
    enemyScale: 1.03,
    enemyTeam: [
      { cardId: 'pk-espeon-vmax', finishId: 'cosmos-holo' },
      { cardId: 'pk-umbreon-vmax', finishId: 'etched' },
      { cardId: 'pk-sylveon-vmax', finishId: 'starlight' },
    ],
  },
  {
    id: 'copa-paldea',
    code: 'COPA-04',
    title: 'Pantano & Corona de Paldea',
    rivalName: 'Campeona Ságita',
    rivalTitle: 'Liga de Paldea',
    difficulty: 3,
    weather: 'rain',
    description: 'Lluvia torrencial junto a Clodsire, Mareanie y Tinkaton en formación defensiva.',
    rewardCoins: 215,
    firstClearBonusCoins: 230,
    enemyScale: 1.09,
    enemyTeam: [
      { cardId: 'pk-clodsire-paldea', finishId: 'holo' },
      { cardId: 'pk-mareanie-silver', finishId: 'spot-uv' },
      { cardId: 'pk-tinkaton-paldea', finishId: 'etched' },
    ],
  },
  {
    id: 'copa-hoenn',
    code: 'COPA-05',
    title: 'Cataclismo de Hoenn',
    rivalName: 'Magno & Aquiles',
    rivalTitle: 'Cima Arrecife',
    difficulty: 4,
    weather: 'sun',
    description: 'Choque de titanes entre Groudon, Kyogre y Rayquaza con Sol Abrasador.',
    rewardCoins: 255,
    firstClearBonusCoins: 270,
    enemyScale: 1.15,
    enemyTeam: [
      { cardId: 'pk-groudon-paradox', finishId: 'etched' },
      { cardId: 'pk-kyogre-aqua', finishId: 'etched' },
      { cardId: 'pk-rayquaza-v', finishId: 'starlight' },
    ],
  },
  {
    id: 'copa-mitica',
    code: 'COPA-06',
    title: 'Cumbre Mítica',
    rivalName: 'Cintia & Campeones',
    rivalTitle: 'Gran Torneo Maestro',
    difficulty: 5,
    weather: 'cosmos',
    description: 'Élite absoluta en acabado mítico: exige sincronía de tipos, clima y relevos.',
    rewardCoins: 310,
    firstClearBonusCoins: 350,
    enemyScale: 1.22,
    enemyTeam: [
      { cardId: 'pk-charizard-151', finishId: 'starlight' },
      { cardId: 'pk-giratina-v', finishId: 'ghost-rare' },
      { cardId: 'pk-mewtwo-vstar', finishId: 'lenticular' },
    ],
  },
];

export function generateTowerFloorEncounter(
  floor: number,
  rng: () => number = Math.random
): ArenaCupDef {
  const safeFloor = Math.max(1, Math.floor(floor));
  const weathers: ArenaWeather[] = ['clear', 'sun', 'rain', 'electric', 'cosmos'];
  const weather = weathers[(safeFloor - 1) % weathers.length];
  const pool = [...POKEMON_CARDS];
  const chosenIds: string[] = [];

  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const [picked] = pool.splice(idx, 1);
    if (picked) chosenIds.push(picked.id);
  }

  const finishLadder: FinishId[] =
    safeFloor <= 2
      ? ['linen', 'spot-uv', 'holo']
      : safeFloor <= 5
        ? ['holo', 'cosmos-holo', 'etched']
        : safeFloor <= 9
          ? ['etched', 'starlight', 'ghost-rare']
          : ['starlight', 'ghost-rare', 'lenticular'];

  const enemyScale = Math.min(1.48, 0.9 + (safeFloor - 1) * 0.065);
  const difficulty = (Math.min(5, Math.max(1, Math.ceil(safeFloor / 2))) as 1 | 2 | 3 | 4 | 5);
  const rewardCoins = 130 + safeFloor * 26;

  return {
    id: `tower-floor-${safeFloor}`,
    code: `PISO ${String(safeFloor).padStart(2, '0')}`,
    title: `Torre Infinita · Piso ${safeFloor}`,
    rivalName: safeFloor % 5 === 0 ? `Guardiana Élite Nv.${safeFloor}` : `Aspirante Táctico #${safeFloor}`,
    rivalTitle: safeFloor % 5 === 0 ? 'Jefe de Planta' : 'Torre de Combate',
    difficulty,
    weather,
    description: `Desafío progresivo (escala ×${enemyScale.toFixed(2)}) con clima ${ARENA_WEATHER_VISUALS[weather].label}.`,
    rewardCoins,
    firstClearBonusCoins: safeFloor % 5 === 0 ? 120 : 0,
    enemyScale,
    enemyTeam: chosenIds.map((cardId, idx) => ({
      cardId,
      finishId: finishLadder[idx] ?? 'holo',
    })),
  };
}

export type ArenaActionType = 'quick' | 'guard' | 'signature' | 'relay';

export interface ArenaTurnAction {
  type: ArenaActionType;
  targetIndex?: number; // used for relay
}

export interface BotIntentPreview {
  action: ArenaTurnAction;
  label: string;
  detail: string;
}

export interface ArenaSideState {
  name: string;
  fighters: ArenaFighter[];
  activeIndex: number;
  energy: number;
  synergies: TeamSynergyBonus[];
}

export interface ArenaTurnOutcome {
  attackerSide: 'player' | 'enemy';
  summary: string;
  damageDealt: number;
  verdict?: EffectivenessVerdict;
  actionType: ArenaActionType;
  crit: boolean;
}

export interface ArenaBattleState {
  encounterId: string;
  encounterTitle: string;
  mode: 'cup' | 'tower' | 'pvp';
  floor?: number;
  round: number;
  weather: ArenaWeather;
  baseWeather: ArenaWeather;
  weatherTurnsRemaining: number;
  player: ArenaSideState;
  enemy: ArenaSideState;
  status: 'active' | 'forced-switch-player' | 'player-won' | 'enemy-won';
  enemyIntent: BotIntentPreview;
  logs: string[];
  lastTurnOutcomes: ArenaTurnOutcome[];
  baseRewardCoins: number;
  firstClearBonusCoins: number;
  hasLoaner: boolean;
}

export function getAliveIndices(side: ArenaSideState): number[] {
  return side.fighters
    .map((f, idx) => (f.hp > 0 ? idx : -1))
    .filter((idx) => idx >= 0);
}

export function selectBotAction(
  botSide: ArenaSideState,
  opponentSide: ArenaSideState,
  weather: ArenaWeather
): BotIntentPreview {
  const bot = botSide.fighters[botSide.activeIndex];
  const opp = opponentSide.fighters[opponentSide.activeIndex];
  if (!bot || !opp || bot.hp <= 0) {
    return {
      action: { type: 'quick' },
      label: 'Ataque Rápido',
      detail: 'Golpe estándar (+1⚡)',
    };
  }

  const aliveBench = getAliveIndices(botSide).filter((i) => i !== botSide.activeIndex);

  // If weak against opponent AND low HP AND better teammate available, relay
  const currentMatchup = getElementEffectiveness(opp.moveType, bot.type, bot.secondaryType);
  if (
    currentMatchup.multiplier >= 1.25 &&
    bot.hp < bot.maxHp * 0.52 &&
    aliveBench.length > 0
  ) {
    const bestBenchIdx = aliveBench.sort((a, b) => {
      const fA = botSide.fighters[a];
      const fB = botSide.fighters[b];
      const eA = getElementEffectiveness(fA.moveType, opp.type, opp.secondaryType).multiplier;
      const eB = getElementEffectiveness(fB.moveType, opp.type, opp.secondaryType).multiplier;
      return eB - eA || fB.hp - fA.hp;
    })[0];
    const nextFighter = botSide.fighters[bestBenchIdx];
    return {
      action: { type: 'relay', targetIndex: bestBenchIdx },
      label: `Relevo → ${nextFighter.title}`,
      detail: 'Cambia de luchador y gana escudo táctico',
    };
  }

  // Use signature if enough energy and matchup is decent or finisher
  if (botSide.energy >= bot.moveCost) {
    const sigEff = getElementEffectiveness(bot.moveType, opp.type, opp.secondaryType);
    if (sigEff.multiplier >= 0.9 || opp.hp <= bot.atk * 1.65) {
      return {
        action: { type: 'signature' },
        label: bot.moveName,
        detail: `Técnica ${bot.moveType} (-${bot.moveCost}⚡ · ${sigEff.verdict})`,
      };
    }
  }

  // Guard if opponent has burst energy >= 3 and bot shield is empty
  if (opponentSide.energy >= 3 && bot.shield === 0 && bot.hp > bot.maxHp * 0.35 && botSide.energy < 4) {
    return {
      action: { type: 'guard' },
      label: 'Guardia & Contraataque',
      detail: '+2⚡ · Escudo defensivo + respuesta',
    };
  }

  const quickEff = getElementEffectiveness(bot.type, opp.type, opp.secondaryType);
  const weatherBoost = ARENA_WEATHER_VISUALS[weather].boostedTypes.includes(bot.type) ? ' · Clima +20%' : '';
  return {
    action: { type: 'quick' },
    label: `Ataque ${bot.type}`,
    detail: `+1⚡ · ${quickEff.verdict}${weatherBoost}`,
  };
}

export function createArenaBattleState(params: {
  encounter: ArenaCupDef;
  mode: 'cup' | 'tower' | 'pvp';
  floor?: number;
  playerName: string;
  playerEntries: SquadSelectionEntry[];
  isAlreadyClaimed?: boolean;
  rng?: () => number;
}): ArenaBattleState {
  const { encounter, mode, floor, playerName, playerEntries, isAlreadyClaimed = false } = params;
  const playerBuilt = buildSquadFighters(playerEntries, 1);
  const enemyEntries: SquadSelectionEntry[] = encounter.enemyTeam.map((e, i) => ({
    instanceId: `enemy-${encounter.id}-${i}`,
    cardId: e.cardId,
    finishId: e.finishId,
    isLoaner: false,
  }));
  const enemyBuilt = buildSquadFighters(enemyEntries, encounter.enemyScale);

  const playerSide: ArenaSideState = {
    name: playerName || 'Coleccionista',
    fighters: playerBuilt.fighters,
    activeIndex: 0,
    energy: playerBuilt.startingEnergy,
    synergies: playerBuilt.synergies,
  };
  const enemySide: ArenaSideState = {
    name: encounter.rivalName,
    fighters: enemyBuilt.fighters,
    activeIndex: 0,
    energy: enemyBuilt.startingEnergy,
    synergies: enemyBuilt.synergies,
  };

  const intent = selectBotAction(enemySide, playerSide, encounter.weather);
  const hasLoaner = playerEntries.some((e) => e.isLoaner);

  return {
    encounterId: encounter.id,
    encounterTitle: encounter.title,
    mode,
    floor,
    round: 1,
    weather: encounter.weather,
    baseWeather: encounter.weather,
    weatherTurnsRemaining: 0,
    player: playerSide,
    enemy: enemySide,
    status: 'active',
    enemyIntent: intent,
    logs: [
      `Combate iniciado: ${encounter.title} frente a ${encounter.rivalName} (${ARENA_WEATHER_VISUALS[encounter.weather].label}).`,
    ],
    lastTurnOutcomes: [],
    baseRewardCoins: encounter.rewardCoins,
    firstClearBonusCoins: isAlreadyClaimed ? 0 : encounter.firstClearBonusCoins,
    hasLoaner,
  };
}

export function calculateArenaVictoryCoins(battle: ArenaBattleState): number {
  const raw = battle.baseRewardCoins + battle.firstClearBonusCoins;
  const multiplier = battle.hasLoaner ? 0.45 : 1;
  return Math.max(25, Math.round(raw * multiplier));
}

function getEffectiveSpeed(f: ArenaFighter): number {
  return f.speedBoostTurns > 0 ? Math.round(f.spd * 1.25) : f.spd;
}

function getActionPriority(action: ArenaTurnAction): number {
  if (action.type === 'relay') return 3;
  if (action.type === 'guard') return 2;
  return 1;
}

function computeDamage(params: {
  attacker: ArenaFighter;
  defender: ArenaFighter;
  moveType: PokemonElementType;
  powerPct: number;
  weather: ArenaWeather;
  synergies: TeamSynergyBonus[];
  isSignature: boolean;
  isDefenderGuarding: boolean;
  pierce: boolean;
  rng: () => number;
}): {
  damageToHp: number;
  damageToShield: number;
  totalDealt: number;
  verdict: EffectivenessVerdict;
  crit: boolean;
} {
  const {
    attacker,
    defender,
    moveType,
    powerPct,
    weather,
    synergies,
    isSignature,
    isDefenderGuarding,
    pierce,
    rng,
  } = params;

  const { multiplier: elemMult, verdict } = getElementEffectiveness(
    moveType,
    defender.type,
    defender.secondaryType
  );
  const weatherBoost = ARENA_WEATHER_VISUALS[weather].boostedTypes.includes(moveType) ? 1.2 : 1.0;
  const sigSynergyBonus = isSignature
    ? 1 + synergies.reduce((s, syn) => s + syn.signaturePctBonus, 0) / 100
    : 1;
  const atkBuff = 1 + attacker.atkBoostPercent / 100;

  const critThreshold = attacker.role === 'Ofensivo' ? 0.16 : 0.1;
  const crit = rng() < critThreshold;
  const critMult = crit ? 1.35 : 1.0;

  const effectiveDef = pierce ? defender.def * 0.45 : defender.def;
  const rawAttack = attacker.atk * atkBuff * (powerPct / 100) * elemMult * weatherBoost * sigSynergyBonus * critMult;
  const mitigation = 100 / (100 + effectiveDef * 1.15);
  let damage = Math.max(10, Math.round(rawAttack * mitigation));

  if (isDefenderGuarding) {
    damage = Math.max(6, Math.round(damage * 0.55));
  }

  let shieldAbsorbed = 0;
  let hpDamage = damage;
  if (!pierce && defender.shield > 0) {
    shieldAbsorbed = Math.min(defender.shield, damage);
    hpDamage = damage - shieldAbsorbed;
  }

  return {
    damageToHp: hpDamage,
    damageToShield: shieldAbsorbed,
    totalDealt: hpDamage + shieldAbsorbed,
    verdict,
    crit,
  };
}

function cloneSide(side: ArenaSideState): ArenaSideState {
  return {
    ...side,
    fighters: side.fighters.map((f) => ({ ...f })),
  };
}

export function resolveArenaTurn(
  prev: ArenaBattleState,
  playerAction: ArenaTurnAction,
  enemyActionOverride?: ArenaTurnAction,
  rng: () => number = Math.random
): ArenaBattleState {
  if (prev.status !== 'active') return prev;

  const player = cloneSide(prev.player);
  const enemy = cloneSide(prev.enemy);
  let weather = prev.weather;
  let weatherTurnsRemaining = prev.weatherTurnsRemaining;

  const chosenEnemyAction = enemyActionOverride ?? prev.enemyIntent.action;
  const pActive = player.fighters[player.activeIndex];
  const eActive = enemy.fighters[enemy.activeIndex];

  // Validate action energy (fallback to quick if insufficient)
  const sanitizeAction = (side: ArenaSideState, fighter: ArenaFighter, act: ArenaTurnAction): ArenaTurnAction => {
    if (act.type === 'signature' && side.energy < fighter.moveCost) {
      return { type: 'quick' };
    }
    if (act.type === 'relay') {
      const idx = act.targetIndex ?? -1;
      if (idx < 0 || idx >= side.fighters.length || idx === side.activeIndex || side.fighters[idx].hp <= 0) {
        return { type: 'quick' };
      }
    }
    return act;
  };

  const pAction = sanitizeAction(player, pActive, playerAction);
  const eAction = sanitizeAction(enemy, eActive, chosenEnemyAction);

  const pPriority = getActionPriority(pAction);
  const ePriority = getActionPriority(eAction);
  const pSpeed = getEffectiveSpeed(pActive);
  const eSpeed = getEffectiveSpeed(eActive);

  const order: Array<'player' | 'enemy'> =
    pPriority !== ePriority
      ? pPriority > ePriority
        ? ['player', 'enemy']
        : ['enemy', 'player']
      : pSpeed >= eSpeed
        ? ['player', 'enemy']
        : ['enemy', 'player'];

  const guardingSide: { player: boolean; enemy: boolean } = { player: false, enemy: false };
  const turnLogs: string[] = [];
  const outcomes: ArenaTurnOutcome[] = [];

  for (const actorKey of order) {
    const actorSide = actorKey === 'player' ? player : enemy;
    const oppSide = actorKey === 'player' ? enemy : player;
    const action = actorKey === 'player' ? pAction : eAction;

    const actor = actorSide.fighters[actorSide.activeIndex];
    const target = oppSide.fighters[oppSide.activeIndex];
    if (!actor || !target || actor.hp <= 0 || target.hp <= 0) continue;

    if (action.type === 'relay' && typeof action.targetIndex === 'number') {
      const outgoing = actor;
      actorSide.activeIndex = action.targetIndex;
      const incoming = actorSide.fighters[action.targetIndex];
      incoming.shield = Math.min(incoming.maxHp, incoming.shield + 12);
      incoming.atkBoostPercent = Math.min(35, incoming.atkBoostPercent + 12);
      if (outgoing.role === 'Soporte') {
        incoming.hp = Math.min(incoming.maxHp, incoming.hp + 10);
      }
      const msg = `${actorSide.name} releva a ${outgoing.title} por ${incoming.title} (+12 Escudo, +12% ATQ).`;
      turnLogs.push(msg);
      outcomes.push({
        attackerSide: actorKey,
        summary: msg,
        damageDealt: 0,
        actionType: 'relay',
        crit: false,
      });
      continue;
    }

    if (action.type === 'guard') {
      guardingSide[actorKey] = true;
      actorSide.energy = Math.min(5, actorSide.energy + 2);
      const shieldAdd =
        18 + Math.round(actor.def * 0.72) + (actor.role === 'Vanguardia' ? 10 : 0);
      actor.shield = Math.min(actor.maxHp, actor.shield + shieldAdd);
      const msg = `${actor.title} adopta Guardia (+2⚡, +${shieldAdd} Escudo).`;
      turnLogs.push(msg);
      outcomes.push({
        attackerSide: actorKey,
        summary: msg,
        damageDealt: 0,
        actionType: 'guard',
        crit: false,
      });
      continue;
    }

    if (action.type === 'quick') {
      const oppKey = actorKey === 'player' ? 'enemy' : 'player';
      const dmg = computeDamage({
        attacker: actor,
        defender: target,
        moveType: actor.type,
        powerPct: 100,
        weather,
        synergies: actorSide.synergies,
        isSignature: false,
        isDefenderGuarding: guardingSide[oppKey],
        pierce: false,
        rng,
      });
      target.shield = Math.max(0, target.shield - dmg.damageToShield);
      target.hp = Math.max(0, target.hp - dmg.damageToHp);
      actor.atkBoostPercent = 0;

      const bonusCritEnergy = dmg.crit && actor.traitDesc.includes('+1⚡') ? 1 : 0;
      actorSide.energy = Math.min(5, actorSide.energy + 1 + bonusCritEnergy);

      const critTag = dmg.crit ? ' ¡CRÍTICO!' : '';
      const msg = `${actor.title} usa Ataque ${actor.type} (${dmg.verdict}${critTag}) → ${dmg.totalDealt} daño.`;
      turnLogs.push(msg);
      outcomes.push({
        attackerSide: actorKey,
        summary: msg,
        damageDealt: dmg.totalDealt,
        verdict: dmg.verdict,
        actionType: 'quick',
        crit: dmg.crit,
      });

      // Counterattack if opponent was guarding and survived!
      if (guardingSide[oppKey] && target.hp > 0) {
        const counterDmg = Math.max(8, Math.round(target.atk * 0.42));
        const counterAbsorb = Math.min(actor.shield, counterDmg);
        actor.shield = Math.max(0, actor.shield - counterAbsorb);
        actor.hp = Math.max(0, actor.hp - (counterDmg - counterAbsorb));
        turnLogs.push(`↳ ¡Contraataque de ${target.title}! Devuelve ${counterDmg} daño.`);
      }
      continue;
    }

    // Signature Move
    actorSide.energy = Math.max(0, actorSide.energy - actor.moveCost);
    const oppKey = actorKey === 'player' ? 'enemy' : 'player';
    const isPierce = actor.moveEffect === 'pierce';
    const dmg = computeDamage({
      attacker: actor,
      defender: target,
      moveType: actor.moveType,
      powerPct: actor.movePower,
      weather,
      synergies: actorSide.synergies,
      isSignature: true,
      isDefenderGuarding: guardingSide[oppKey],
      pierce: isPierce,
      rng,
    });
    target.shield = Math.max(0, target.shield - dmg.damageToShield);
    target.hp = Math.max(0, target.hp - dmg.damageToHp);
    actor.atkBoostPercent = 0;

    let effectNote = '';
    if (actor.moveEffect === 'lifesteal' && dmg.damageToHp > 0) {
      const heal = Math.max(8, Math.round(dmg.damageToHp * 0.35));
      actor.hp = Math.min(actor.maxHp, actor.hp + heal);
      effectNote = ` (+${heal} PS drenados)`;
    } else if (actor.moveEffect === 'shield') {
      actor.shield = Math.min(actor.maxHp, actor.shield + 26);
      effectNote = ' (+26 Escudo)';
    } else if (actor.moveEffect === 'burn' && target.hp > 0) {
      target.burnTurns = 2;
      effectNote = ' (Quemadura 2t)';
    } else if (actor.moveEffect === 'speed_up') {
      actor.speedBoostTurns = 2;
      effectNote = ' (+25% VEL 2t)';
    } else if (actor.moveEffect === 'cleanse') {
      actor.burnTurns = 0;
      actor.hp = Math.min(actor.maxHp, actor.hp + 20);
      effectNote = ' (+20 PS y limpia estado)';
    } else if (actor.moveEffect === 'weather_sun') {
      weather = 'sun';
      weatherTurnsRemaining = 4;
      effectNote = ' (Clima → Sol)';
    } else if (actor.moveEffect === 'weather_rain') {
      weather = 'rain';
      weatherTurnsRemaining = 4;
      effectNote = ' (Clima → Lluvia)';
    } else if (actor.moveEffect === 'weather_electric') {
      weather = 'electric';
      weatherTurnsRemaining = 4;
      effectNote = ' (Clima → Eléctrico)';
    } else if (actor.moveEffect === 'weather_cosmos') {
      weather = 'cosmos';
      weatherTurnsRemaining = 4;
      effectNote = ' (Clima → Cosmos)';
    } else if (isPierce) {
      effectNote = ' (Perfora defensa)';
    }

    const critTag = dmg.crit ? ' ¡CRÍTICO!' : '';
    const msg = `${actor.title} lanza ${actor.moveName} (${dmg.verdict}${critTag}) → ${dmg.totalDealt} daño${effectNote}.`;
    turnLogs.push(msg);
    outcomes.push({
      attackerSide: actorKey,
      summary: msg,
      damageDealt: dmg.totalDealt,
      verdict: dmg.verdict,
      actionType: 'signature',
      crit: dmg.crit,
    });
  }

  // End-of-turn status ticks (burn + speed boost + weather decay)
  for (const side of [player, enemy]) {
    const active = side.fighters[side.activeIndex];
    if (active && active.hp > 0) {
      if (active.burnTurns > 0) {
        const burnDmg = 12;
        active.hp = Math.max(0, active.hp - burnDmg);
        active.burnTurns -= 1;
        turnLogs.push(`${active.title} sufre ${burnDmg} daño por Quemadura.`);
      }
      if (active.speedBoostTurns > 0) {
        active.speedBoostTurns -= 1;
      }
    }
  }

  if (weatherTurnsRemaining > 0) {
    weatherTurnsRemaining -= 1;
    if (weatherTurnsRemaining === 0 && weather !== prev.baseWeather) {
      weather = prev.baseWeather;
      turnLogs.push(`El clima regresa a ${ARENA_WEATHER_VISUALS[weather].label}.`);
    }
  }

  // Check KOs and win/switch conditions
  const playerAlive = getAliveIndices(player);
  const enemyAlive = getAliveIndices(enemy);

  if (enemyAlive.length === 0) {
    return {
      ...prev,
      round: prev.round + 1,
      weather,
      weatherTurnsRemaining,
      player,
      enemy,
      status: 'player-won',
      logs: [...prev.logs, ...turnLogs, `¡Victoria de ${player.name}!`].slice(-20),
      lastTurnOutcomes: outcomes,
    };
  }

  if (playerAlive.length === 0) {
    return {
      ...prev,
      round: prev.round + 1,
      weather,
      weatherTurnsRemaining,
      player,
      enemy,
      status: 'enemy-won',
      logs: [...prev.logs, ...turnLogs, `${enemy.name} se lleva el duelo.`].slice(-20),
      lastTurnOutcomes: outcomes,
    };
  }

  // Enemy auto-switches if KO'd in solo modes
  if (prev.mode !== 'pvp' && enemy.fighters[enemy.activeIndex].hp <= 0) {
    enemy.activeIndex = enemyAlive[0];
    const nextEnemy = enemy.fighters[enemy.activeIndex];
    if (nextEnemy.role === 'Vanguardia') {
      nextEnemy.shield = Math.min(nextEnemy.maxHp, nextEnemy.shield + 14);
    }
    turnLogs.push(`${enemy.name} envía a ${nextEnemy.title}.`);
  }

  let nextStatus: ArenaBattleState['status'] = 'active';
  if (prev.mode !== 'pvp' && player.fighters[player.activeIndex].hp <= 0) {
    if (playerAlive.length === 1) {
      player.activeIndex = playerAlive[0];
      const nextP = player.fighters[player.activeIndex];
      if (nextP.role === 'Vanguardia') {
        nextP.shield = Math.min(nextP.maxHp, nextP.shield + 14);
      }
      turnLogs.push(`${player.name} envía automáticamente a ${nextP.title}.`);
    } else {
      nextStatus = 'forced-switch-player';
      turnLogs.push(`¡${player.fighters[player.activeIndex].title} cayó! Elige tu relevo.`);
    }
  }

  const nextIntent = selectBotAction(enemy, player, weather);

  return {
    ...prev,
    round: prev.round + 1,
    weather,
    weatherTurnsRemaining,
    player,
    enemy,
    status: nextStatus,
    enemyIntent: nextIntent,
    logs: [...prev.logs, ...turnLogs].slice(-20),
    lastTurnOutcomes: outcomes,
  };
}

export function resolveForcedPlayerSwitch(
  prev: ArenaBattleState,
  targetIndex: number
): ArenaBattleState {
  if (prev.status !== 'forced-switch-player') return prev;
  const player = cloneSide(prev.player);
  const chosen = player.fighters[targetIndex];
  if (!chosen || chosen.hp <= 0) return prev;

  player.activeIndex = targetIndex;
  if (chosen.role === 'Vanguardia') {
    chosen.shield = Math.min(chosen.maxHp, chosen.shield + 14);
  }
  const nextIntent = selectBotAction(prev.enemy, player, prev.weather);
  return {
    ...prev,
    player,
    status: 'active',
    enemyIntent: nextIntent,
    logs: [...prev.logs, `${player.name} envía al campo a ${chosen.title}.`].slice(-20),
  };
}

export interface PvPBattleSnapshot {
  round: number;
  weather: ArenaWeather;
  baseWeather: ArenaWeather;
  weatherTurnsRemaining: number;
  host: ArenaSideState;
  guest: ArenaSideState;
  hostNeedsSwitch: boolean;
  guestNeedsSwitch: boolean;
  winnerSeat: 'host' | 'guest' | null;
  logs: string[];
  lastTurnOutcomes: ArenaTurnOutcome[];
}

export function createPvpBattleSnapshot(params: {
  hostName: string;
  hostEntries: SquadSelectionEntry[];
  guestName: string;
  guestEntries: SquadSelectionEntry[];
  weather?: ArenaWeather;
}): PvPBattleSnapshot {
  const weather = params.weather ?? 'clear';
  const hostBuilt = buildSquadFighters(params.hostEntries, 1);
  const guestBuilt = buildSquadFighters(params.guestEntries, 1);

  return {
    round: 1,
    weather,
    baseWeather: weather,
    weatherTurnsRemaining: 0,
    host: {
      name: params.hostName || 'Anfitrión',
      fighters: hostBuilt.fighters,
      activeIndex: 0,
      energy: hostBuilt.startingEnergy,
      synergies: hostBuilt.synergies,
    },
    guest: {
      name: params.guestName || 'Retador',
      fighters: guestBuilt.fighters,
      activeIndex: 0,
      energy: guestBuilt.startingEnergy,
      synergies: guestBuilt.synergies,
    },
    hostNeedsSwitch: false,
    guestNeedsSwitch: false,
    winnerSeat: null,
    logs: [`¡Duelo 1v1 iniciado entre ${params.hostName} y ${params.guestName}!`],
    lastTurnOutcomes: [],
  };
}

export function resolvePvpBattleRound(
  prev: PvPBattleSnapshot,
  hostAction: ArenaTurnAction,
  guestAction: ArenaTurnAction,
  rng: () => number = Math.random
): PvPBattleSnapshot {
  if (prev.winnerSeat || prev.hostNeedsSwitch || prev.guestNeedsSwitch) return prev;

  // Reuse resolveArenaTurn symmetrically by adapting PvPBattleSnapshot -> ArenaBattleState
  const adapted: ArenaBattleState = {
    encounterId: 'pvp-room',
    encounterTitle: 'Duelo Privado 1v1',
    mode: 'pvp',
    round: prev.round,
    weather: prev.weather,
    baseWeather: prev.baseWeather,
    weatherTurnsRemaining: prev.weatherTurnsRemaining,
    player: prev.host,
    enemy: prev.guest,
    status: 'active',
    enemyIntent: { action: guestAction, label: '', detail: '' },
    logs: prev.logs,
    lastTurnOutcomes: prev.lastTurnOutcomes,
    baseRewardCoins: 0,
    firstClearBonusCoins: 0,
    hasLoaner: false,
  };

  // Run turn with enemy action passed explicitly, but handle both KO switches manually if >1 alive
  const playerPreAlive = getAliveIndices(prev.host);
  const guestPreAlive = getAliveIndices(prev.guest);
  if (playerPreAlive.length === 0 || guestPreAlive.length === 0) return prev;

  const stepped = resolveArenaTurn(adapted, hostAction, guestAction, rng);
  const hostSide = cloneSide(stepped.player);
  const guestSide = cloneSide(stepped.enemy);

  const hostAlive = getAliveIndices(hostSide);
  const guestAlive = getAliveIndices(guestSide);

  let winnerSeat: 'host' | 'guest' | null = null;
  if (guestAlive.length === 0 && hostAlive.length === 0) {
    winnerSeat = 'host';
  } else if (guestAlive.length === 0) {
    winnerSeat = 'host';
  } else if (hostAlive.length === 0) {
    winnerSeat = 'guest';
  }

  let hostNeedsSwitch = false;
  let guestNeedsSwitch = false;
  const switchLogs = [...stepped.logs];
  if (!winnerSeat) {
    if (hostSide.fighters[hostSide.activeIndex].hp <= 0) {
      if (hostAlive.length === 1) {
        hostSide.activeIndex = hostAlive[0];
        const nextH = hostSide.fighters[hostSide.activeIndex];
        if (nextH.role === 'Vanguardia') nextH.shield = Math.min(nextH.maxHp, nextH.shield + 14);
        switchLogs.push(`${hostSide.name} envía automáticamente a ${nextH.title}.`);
      } else {
        hostNeedsSwitch = true;
      }
    }
    if (guestSide.fighters[guestSide.activeIndex].hp <= 0) {
      if (guestAlive.length === 1) {
        guestSide.activeIndex = guestAlive[0];
        const nextG = guestSide.fighters[guestSide.activeIndex];
        if (nextG.role === 'Vanguardia') nextG.shield = Math.min(nextG.maxHp, nextG.shield + 14);
        switchLogs.push(`${guestSide.name} envía automáticamente a ${nextG.title}.`);
      } else {
        guestNeedsSwitch = true;
      }
    }
  }

  return {
    round: stepped.round,
    weather: stepped.weather,
    baseWeather: prev.baseWeather,
    weatherTurnsRemaining: stepped.weatherTurnsRemaining,
    host: hostSide,
    guest: guestSide,
    hostNeedsSwitch,
    guestNeedsSwitch,
    winnerSeat,
    logs: switchLogs.slice(-20),
    lastTurnOutcomes: stepped.lastTurnOutcomes,
  };
}

export function resolvePvpForcedSwitch(
  prev: PvPBattleSnapshot,
  seat: 'host' | 'guest',
  targetIndex: number
): PvPBattleSnapshot {
  const side = cloneSide(seat === 'host' ? prev.host : prev.guest);
  const target = side.fighters[targetIndex];
  if (!target || target.hp <= 0) return prev;
  side.activeIndex = targetIndex;
  if (target.role === 'Vanguardia') {
    target.shield = Math.min(target.maxHp, target.shield + 14);
  }
  return {
    ...prev,
    host: seat === 'host' ? side : prev.host,
    guest: seat === 'guest' ? side : prev.guest,
    hostNeedsSwitch: seat === 'host' ? false : prev.hostNeedsSwitch,
    guestNeedsSwitch: seat === 'guest' ? false : prev.guestNeedsSwitch,
    logs: [...prev.logs, `${side.name} envía al campo a ${target.title}.`].slice(-20),
  };
}

export const ARENA_UNLOCK_POKEMON_CARD_COUNT = 6;

export function getOwnedPokemonCardCount(cards: OwnedCardInstance[]): number {
  let count = 0;
  for (const card of cards) {
    if (CARD_MAP[card.cardId]?.series === 'Pokémon') {
      count += 1;
    }
  }
  return count;
}

export function isPokemonArenaUnlocked(cards: OwnedCardInstance[]): boolean {
  return getOwnedPokemonCardCount(cards) >= ARENA_UNLOCK_POKEMON_CARD_COUNT;
}

export function createTutorialArenaFighters(cards: OwnedCardInstance[]): {
  playerFighter: ArenaFighter;
  dagFighter: ArenaFighter;
} {
  const bestOwned = getBestPokemonInstancesForArena(cards);
  const lead = bestOwned[0];
  const playerFighter = lead
    ? computePokemonFighterStats(lead.cardId, lead.finishId, {
        slotIndex: 0,
        instanceId: lead.instanceId,
        isLoaner: false,
      })
    : computePokemonFighterStats('pk-pikachu-151', 'holo', {
        slotIndex: 0,
        instanceId: 'tutorial-player-pika',
        isLoaner: false,
      });

  // Calibrated practice partner for Profesor DAG so quick attack chunks cleanly,
  // guard+counter sets up the KO, and signature move delivers a dramatic finish.
  const dagCardId =
    playerFighter.cardId === 'pk-clodsire-paldea' ? 'pk-mareanie-silver' : 'pk-clodsire-paldea';
  const rawDag = computePokemonFighterStats(dagCardId, 'holo', {
    slotIndex: 0,
    instanceId: 'tutorial-dag-partner',
    isLoaner: false,
  });
  const dagFighter: ArenaFighter = {
    ...rawDag,
    maxHp: 110,
    hp: 110,
    atk: 26,
    def: 18,
    spd: 22,
  };

  return {
    playerFighter: {
      ...playerFighter,
      maxHp: Math.max(125, playerFighter.maxHp),
      hp: Math.max(125, playerFighter.maxHp),
    },
    dagFighter,
  };
}

export { ELEMENT_VISUALS };
