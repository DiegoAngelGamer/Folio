import { ANTE_BASE_CHIPS, type BossBlindId } from '../data/daglatroCatalog';
import {
  createNewRun,
  enterShopFromCashOut,
  type DaglatroRunState,
  type PlayingCard,
} from './daglatroEngine';
import type { JimboDialogueLine } from './jimboLogic';

export type DaglatroTutorialStepId =
  | 'welcome_empty'
  | 'hud_overview'
  | 'hand_discard'
  | 'play_small_blind'
  | 'cash_out_step'
  | 'shop_buy_joker'
  | 'shop_buy_cavendish'
  | 'shop_planet_and_consumables'
  | 'shop_next_blind'
  | 'boss_explain_and_order'
  | 'boss_play_and_win'
  | 'tutorial_complete';

export type DaglatroTutorialArrowTarget =
  | 'none'
  | 'left_hud_run_info'
  | 'discard_button'
  | 'play_button'
  | 'cash_out_button'
  | 'shop_offer_joker'
  | 'shop_offer_cavendish'
  | 'shop_offer_planet'
  | 'consumable_use_btn'
  | 'next_blind_button'
  | 'jokers_bar';

export interface DaglatroTutorialVisibility {
  showHudBlindAndTarget: boolean;
  showHudChipsMult: boolean;
  showHudStats: boolean;
  showHudRunInfo: boolean;
  showHand: boolean;
  showDiscardBtn: boolean;
  showPlayBtn: boolean;
  showJokersBar: boolean;
  showConsumablesBar: boolean;
  showStage: boolean;
}

export interface DaglatroTutorialStepSpec {
  id: DaglatroTutorialStepId;
  stepNumber: number;
  totalSteps: number;
  interaction: 'continue' | 'action' | 'finish';
  actionLabel?: string;
  arrowTarget: DaglatroTutorialArrowTarget;
  hintLabel?: string;
  visibility: DaglatroTutorialVisibility;
  dialogue: JimboDialogueLine;
}

export const TUTORIAL_JOKER_OFFER_ID = 'tut-offer-joker';
export const TUTORIAL_CAVENDISH_OFFER_ID = 'tut-offer-cavendish';
export const TUTORIAL_PLANET_OFFER_ID = 'tut-offer-jupiter';
export const TUTORIAL_TAROT_OFFER_ID = 'tut-offer-sun';

export const DAGLATRO_TUTORIAL_STEPS: readonly DaglatroTutorialStepSpec[] = [
  {
    id: 'welcome_empty',
    stepNumber: 1,
    totalSteps: 12,
    interaction: 'continue',
    actionLabel: 'Empezar tutorial',
    arrowTarget: 'none',
    visibility: {
      showHudBlindAndTarget: false,
      showHudChipsMult: false,
      showHudStats: false,
      showHudRunInfo: false,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: false,
      showConsumablesBar: false,
      showStage: false,
    },
    dialogue: {
      id: 'dag-tut-1',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Hola de nuevo, socio! Soy ' },
        { text: 'Jimbo', bold: true, color: '#EAB308' },
        { text: ' y te doy la bienvenida a ' },
        { text: 'DAGlatro', bold: true, color: '#DC2626' },
        { text: '. Empezamos con el tablero vacío para montar cada pieza paso a paso.' },
      ],
    },
  },
  {
    id: 'hud_overview',
    stepNumber: 2,
    totalSteps: 12,
    interaction: 'continue',
    actionLabel: 'Entendido, ver mi mano',
    arrowTarget: 'left_hud_run_info',
    hintLabel: 'Panel de control y Run Info',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: false,
      showConsumablesBar: false,
      showStage: false,
    },
    dialogue: {
      id: 'dag-tut-2',
      typingSpeedMs: 20,
      segments: [
        { text: 'A la izquierda tienes tu panel: el ' },
        { text: 'Objetivo', bold: true, color: '#DC2626' },
        { text: ' de ronda, la fórmula ' },
        { text: 'Chips × Mult', bold: true, color: '#0284C7' },
        { text: ', tus Manos, Descartes, Dinero y ' },
        { text: 'Run Info', bold: true, color: '#EAB308' },
        { text: ', donde puedes consultar todas las manos de póker.' },
      ],
    },
  },
  {
    id: 'hand_discard',
    stepNumber: 3,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'discard_button',
    hintLabel: 'Descarta una carta que no sea ♠',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: true,
      showDiscardBtn: true,
      showPlayBtn: false,
      showJokersBar: false,
      showConsumablesBar: false,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-3',
      typingSpeedMs: 20,
      segments: [
        { text: 'Aquí tienes tu ' },
        { text: 'mano', bold: true, color: '#0284C7' },
        { text: ' y los botones de ordenar. Nos falta 1 Pica (♠) para un ' },
        { text: 'Color', bold: true, color: '#7C3AED' },
        { text: ': selecciona al menos 1 carta que NO sea ♠ (ej. 9♥ o 7♣) y pulsa ' },
        { text: 'Descartar', bold: true, color: '#DC2626' },
        { text: '.' },
      ],
    },
  },
  {
    id: 'play_small_blind',
    stepNumber: 4,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'play_button',
    hintLabel: 'Elige 5 Picas (♠) y pulsa Jugar mano',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: true,
      showDiscardBtn: true,
      showPlayBtn: true,
      showJokersBar: false,
      showConsumablesBar: false,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-4',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Clavado! Ya tienes ' },
        { text: '5 Picas (♠)', bold: true, color: '#0284C7' },
        { text: ' marcadas con ★. Selecciónalas para formar un ' },
        { text: 'Color (Flush)', bold: true, color: '#7C3AED' },
        { text: ' y pulsa ' },
        { text: 'Jugar mano', bold: true, color: '#EAB308' },
        { text: ' para superar los 300 pts.' },
      ],
    },
  },
  {
    id: 'cash_out_step',
    stepNumber: 5,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'cash_out_button',
    hintLabel: 'Pulsa Cobrar y entrar en la Tienda',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: false,
      showConsumablesBar: false,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-5',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Blind superada! Tras cada ronda cobras el premio base, ' },
        { text: '$1 por mano sobrante', bold: true, color: '#16A34A' },
        { text: ' e intereses. Pulsa ' },
        { text: 'Cobrar y entrar en la Tienda', bold: true, color: '#EAB308' },
        { text: '.' },
      ],
    },
  },
  {
    id: 'shop_buy_joker',
    stepNumber: 6,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'shop_offer_joker',
    hintLabel: 'Compra a Joker ($2)',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-6',
      typingSpeedMs: 18,
      segments: [
        { text: '¡' },
        { text: 'Bienvenido a la tienda', bold: true, color: '#EAB308' },
        { text: '! Aquí puedes comprar ' },
        { text: 'Jokers', bold: true, color: '#DC2626' },
        { text: ' de los que hayas desbloqueado en el juego base abriendo ' },
        { text: 'sobres de cartas', bold: true, color: '#0284C7' },
        { text: ', además de cartas de ' },
        { text: 'Tarot o Planeta', bold: true, color: '#7C3AED' },
        { text: '. Compra primero a ' },
        { text: 'Joker (+4 Mult)', bold: true, color: '#DC2626' },
        { text: '.' },
      ],
    },
  },
  {
    id: 'shop_buy_cavendish',
    stepNumber: 7,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'shop_offer_cavendish',
    hintLabel: 'Compra a Cavendish ×3 Mult ($4)',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-7',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Equipado arriba! Ahora ficha a ' },
        { text: 'Cavendish (×3 Mult)', bold: true, color: '#EAB308' },
        { text: ': a diferencia del +Mult plano, un ' },
        { text: '×Mult', bold: true, color: '#DC2626' },
        { text: ' multiplica todo tu multiplicador acumulado.' },
      ],
    },
  },
  {
    id: 'shop_planet_and_consumables',
    stepNumber: 8,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'shop_offer_planet',
    hintLabel: 'Compra y usa Jupiter (+Color)',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-8',
      typingSpeedMs: 20,
      segments: [
        { text: 'Ahora compra el Planeta ' },
        { text: 'Jupiter', bold: true, color: '#0284C7' },
        { text: ': pulsa ' },
        { text: 'Guardar', bold: true, color: '#7C3AED' },
        { text: ' para verlo en tu barra de ' },
        { text: 'Consumibles', bold: true, color: '#EAB308' },
        { text: ' y úsalo desde ahí (o pulsa ' },
        { text: 'Usar', bold: true, color: '#16A34A' },
        { text: ' directo) para subir Color al Nv.2.' },
      ],
    },
  },
  {
    id: 'shop_next_blind',
    stepNumber: 9,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'next_blind_button',
    hintLabel: 'Pulsa Siguiente Blind',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-9',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Color subido al ' },
        { text: 'Nv.2', bold: true, color: '#0284C7' },
        { text: '! Recuerda que también puedes abrir ' },
        { text: 'Sobres', bold: true, color: '#EAB308' },
        { text: ' o usar ' },
        { text: 'Reroll', bold: true, color: '#7C3AED' },
        { text: '. Pulsa ' },
        { text: 'Siguiente Blind', bold: true, color: '#DC2626' },
        { text: ' para retar a tu primer Jefe.' },
      ],
    },
  },
  {
    id: 'boss_explain_and_order',
    stepNumber: 10,
    totalSteps: 12,
    interaction: 'continue',
    actionLabel: '¡A por el Jefe!',
    arrowTarget: 'jokers_bar',
    hintLabel: '+Mult a la izq., ×Mult a la der.',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: true,
      showDiscardBtn: true,
      showPlayBtn: true,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-10',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Jefe ' },
        { text: 'The Club', bold: true, color: '#DC2626' },
        { text: '! Debilita los Tréboles (♣). Además, mira tus Comodines: arrastra para dejar siempre ' },
        { text: '+Mult a la izquierda', bold: true, color: '#0284C7' },
        { text: ' y ' },
        { text: '×Mult a la derecha', bold: true, color: '#EAB308' },
        { text: ' y multiplicar mucho más.' },
      ],
    },
  },
  {
    id: 'boss_play_and_win',
    stepNumber: 11,
    totalSteps: 12,
    interaction: 'action',
    arrowTarget: 'play_button',
    hintLabel: 'Elige las 5 Picas (♠) y derrota al Jefe',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: true,
      showDiscardBtn: true,
      showPlayBtn: true,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-11',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Hora del golpe final! Elige tus ' },
        { text: '5 Picas (♠)', bold: true, color: '#0284C7' },
        { text: ' (verás que los ♣ están debilitados) y pulsa ' },
        { text: 'Jugar mano', bold: true, color: '#EAB308' },
        { text: ' para ver saltar el ' },
        { text: '+4 Mult y ×3 Mult', bold: true, color: '#DC2626' },
        { text: '!' },
      ],
    },
  },
  {
    id: 'tutorial_complete',
    stepNumber: 12,
    totalSteps: 12,
    interaction: 'finish',
    actionLabel: 'Entrar a DAGlatro',
    arrowTarget: 'none',
    visibility: {
      showHudBlindAndTarget: true,
      showHudChipsMult: true,
      showHudStats: true,
      showHudRunInfo: true,
      showHand: false,
      showDiscardBtn: false,
      showPlayBtn: false,
      showJokersBar: true,
      showConsumablesBar: true,
      showStage: true,
    },
    dialogue: {
      id: 'dag-tut-12',
      typingSpeedMs: 20,
      segments: [
        { text: '¡Brutal! Has destrozado a tu primer ' },
        { text: 'Boss Blind', bold: true, color: '#DC2626' },
        { text: '. Ya dominas descartes, Run Info, Tienda, Consumibles y multiplicadores. ¡Ahora conquista el ' },
        { text: 'Ante 8', bold: true, color: '#EAB308' },
        { text: ' por tu cuenta!' },
      ],
    },
  },
];

export const DAGLATRO_TUTORIAL_STEP_MAP: Record<DaglatroTutorialStepId, DaglatroTutorialStepSpec> =
  Object.fromEntries(DAGLATRO_TUTORIAL_STEPS.map((s) => [s.id, s])) as Record<
    DaglatroTutorialStepId,
    DaglatroTutorialStepSpec
  >;

export const TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS = [
  'tut-s-14',
  'tut-s-13',
  'tut-s-12',
  'tut-s-10',
  'tut-s-8',
] as const;

export const TUTORIAL_SUGGESTED_BOSS_SPADE_IDS = [
  'tut-boss-s-14',
  'tut-boss-s-13',
  'tut-boss-s-12',
  'tut-boss-s-11',
  'tut-boss-s-9',
] as const;

export function createTutorialDaglatroRun(): DaglatroRunState {
  const base = createNewRun(() => 0.25);

  const hand: PlayingCard[] = [
    { id: 'tut-s-14', suit: 'Spades', rank: 14, extraChips: 0 },
    { id: 'tut-s-13', suit: 'Spades', rank: 13, extraChips: 0 },
    { id: 'tut-s-12', suit: 'Spades', rank: 12, extraChips: 0 },
    { id: 'tut-s-10', suit: 'Spades', rank: 10, extraChips: 0 },
    { id: 'tut-h-9', suit: 'Hearts', rank: 9, extraChips: 0 },
    { id: 'tut-c-7', suit: 'Clubs', rank: 7, extraChips: 0 },
    { id: 'tut-d-4', suit: 'Diamonds', rank: 4, extraChips: 0 },
    { id: 'tut-c-2', suit: 'Clubs', rank: 2, extraChips: 0 },
  ];

  const topDraw: PlayingCard[] = [
    { id: 'tut-s-8', suit: 'Spades', rank: 8, extraChips: 0 },
    { id: 'tut-s-11', suit: 'Spades', rank: 11, extraChips: 0 },
    { id: 'tut-s-9', suit: 'Spades', rank: 9, extraChips: 0 },
    { id: 'tut-h-5', suit: 'Hearts', rank: 5, extraChips: 0 },
    { id: 'tut-d-3', suit: 'Diamonds', rank: 3, extraChips: 0 },
  ];

  const usedKeys = new Set([...hand, ...topDraw].map((c) => `${c.suit}:${c.rank}`));
  const remainingDeck = base.deck.filter((c) => !usedKeys.has(`${c.suit}:${c.rank}`));
  const fullDeck = [...hand, ...topDraw, ...remainingDeck];

  const fixedBosses: Record<number, BossBlindId> = {
    ...base.anteBosses,
    1: 'the-club',
  };

  return {
    ...base,
    runId: 'tut_daglatro_run',
    ante: 1,
    blindType: 'small',
    phase: 'playing',
    anteBosses: fixedBosses,
    targetScore: ANTE_BASE_CHIPS[0],
    roundScore: 0,
    money: 5,
    handsLeft: 4,
    discardsLeft: 3,
    deck: fullDeck,
    hand,
    drawPile: [...topDraw, ...remainingDeck],
    discardPile: [],
    jokers: [],
    consumables: [],
    statusBanner: 'Tutorial · Small Blind (Objetivo: 300 pts)',
  };
}

export function enterTutorialShopFromCashOut(prevRun: DaglatroRunState): DaglatroRunState {
  const shopRun = enterShopFromCashOut(prevRun, ['bal-001-joker', 'bal-061-cavendish'], () => 0.42);
  return {
    ...shopRun,
    shopOffers: [
      {
        offerId: TUTORIAL_JOKER_OFFER_ID,
        kind: 'joker',
        jokerId: 'bal-001-joker',
        cost: 2,
        sold: false,
      },
      {
        offerId: TUTORIAL_CAVENDISH_OFFER_ID,
        kind: 'joker',
        jokerId: 'bal-061-cavendish',
        cost: 4,
        sold: false,
      },
      {
        offerId: TUTORIAL_PLANET_OFFER_ID,
        kind: 'planet',
        planetId: 'jupiter',
        cost: 3,
        sold: false,
      },
      {
        offerId: TUTORIAL_TAROT_OFFER_ID,
        kind: 'tarot',
        tarotId: 'the-sun',
        cost: 3,
        sold: false,
      },
    ],
    shopPacks: [
      { slotId: 'tut-pack-buffoon', packId: 'buffoon-normal', cost: 4, opened: false },
      { slotId: 'tut-pack-celestial', packId: 'celestial-normal', cost: 4, opened: false },
    ],
    statusBanner: 'Tutorial · Tienda de Jimbo',
  };
}

export function startTutorialBossRound(prevRun: DaglatroRunState): DaglatroRunState {
  const bossHand: PlayingCard[] = [
    { id: 'tut-boss-s-14', suit: 'Spades', rank: 14, extraChips: 0 },
    { id: 'tut-boss-s-13', suit: 'Spades', rank: 13, extraChips: 0 },
    { id: 'tut-boss-s-12', suit: 'Spades', rank: 12, extraChips: 0 },
    { id: 'tut-boss-s-11', suit: 'Spades', rank: 11, extraChips: 0 },
    { id: 'tut-boss-s-9', suit: 'Spades', rank: 9, extraChips: 0 },
    { id: 'tut-boss-c-13', suit: 'Clubs', rank: 13, extraChips: 0 },
    { id: 'tut-boss-c-7', suit: 'Clubs', rank: 7, extraChips: 0 },
    { id: 'tut-boss-h-5', suit: 'Hearts', rank: 5, extraChips: 0 },
  ];

  const usedKeys = new Set(bossHand.map((c) => `${c.suit}:${c.rank}`));
  const remainingDeck = prevRun.deck.filter((c) => !usedKeys.has(`${c.suit}:${c.rank}`));

  return {
    ...prevRun,
    ante: 1,
    blindType: 'boss',
    phase: 'playing',
    bossDisabled: false,
    verdantLeafSatisfied: false,
    targetScore: ANTE_BASE_CHIPS[0] * 2,
    roundScore: 0,
    handsLeft: 4,
    discardsLeft: 3,
    handsPlayedThisRound: 0,
    discardsUsedThisRound: 0,
    playedHandTypesThisRound: [],
    firstHandTypeThisRound: null,
    playedCardIdsThisAnte: [],
    forcedCardId: null,
    hand: bossHand,
    drawPile: remainingDeck,
    discardPile: [],
    cashOut: null,
    openedBooster: null,
    statusBanner: 'Boss Blind · The Club (Objetivo: 600 pts)',
  };
}

export function canTutorialPlayHand(
  stepId: DaglatroTutorialStepId
): { ok: boolean; reason?: string } {
  if (stepId === 'play_small_blind' || stepId === 'boss_play_and_win') {
    return { ok: true };
  }
  if (stepId === 'boss_explain_and_order') {
    return {
      ok: false,
      reason: 'Pulsa primero «¡A por el Jefe!» en el diálogo de Jimbo para empezar el combate.',
    };
  }
  return {
    ok: false,
    reason: 'Completa primero la indicación actual de Jimbo.',
  };
}

export function canTutorialDiscardSelection(
  stepId: DaglatroTutorialStepId,
  hand: PlayingCard[],
  selectedIds: string[]
): { ok: boolean; reason?: string } {
  if (stepId === 'boss_explain_and_order') {
    return {
      ok: false,
      reason: 'Pulsa primero «¡A por el Jefe!» en el diálogo de Jimbo antes de descartar.',
    };
  }
  if (stepId !== 'hand_discard' && stepId !== 'play_small_blind' && stepId !== 'boss_play_and_win') {
    return {
      ok: false,
      reason: 'Completa primero la indicación actual de Jimbo.',
    };
  }
  if (selectedIds.length === 0) {
    return { ok: false, reason: 'Selecciona al menos 1 carta primero.' };
  }
  if (stepId === 'hand_discard') {
    const selectedCards = hand.filter((c) => selectedIds.includes(c.id));
    const hasSpade = selectedCards.some((c) => c.suit === 'Spades');
    if (hasSpade) {
      return {
        ok: false,
        reason: '¡Guarda tus Picas (♠)! Descarta alguna carta de ♥, ♣ o ♦.',
      };
    }
  }
  return { ok: true };
}

export function isShopOfferAllowedInTutorialStep(
  stepId: DaglatroTutorialStepId,
  offerId: string
): boolean {
  if (stepId === 'shop_buy_joker') return offerId === TUTORIAL_JOKER_OFFER_ID;
  if (stepId === 'shop_buy_cavendish') return offerId === TUTORIAL_CAVENDISH_OFFER_ID;
  if (stepId === 'shop_planet_and_consumables') return offerId === TUTORIAL_PLANET_OFFER_ID;
  return false;
}

export function resolvePlanetArrowTarget(
  stepId: DaglatroTutorialStepId,
  run: DaglatroRunState
): DaglatroTutorialArrowTarget {
  if (stepId !== 'shop_planet_and_consumables') {
    return DAGLATRO_TUTORIAL_STEP_MAP[stepId].arrowTarget;
  }
  const hasSavedJupiter = run.consumables.some(
    (c) => c.kind === 'planet' && c.planetId === 'jupiter'
  );
  return hasSavedJupiter ? 'consumable_use_btn' : 'shop_offer_planet';
}
