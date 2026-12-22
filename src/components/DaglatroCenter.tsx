import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Coins,
  FastForward,
  Flame,
  HelpCircle,
  Info,
  Layers,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldOff,
  ShoppingBag,
  SkipForward,
  Sparkles,
  Tag,
  Trash2,
  Trophy,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import {
  BALATRO_CARD_MAP,
  BIG_BLIND_ICON_URL,
  BOOSTER_PACK_MAP,
  computeNewUnlocksBetween,
  DAGLATRO_DECK_MAP,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getAnyJokerSpec,
  getStakeOrder,
  JOKER_SPECS,
  PLANET_MAP,
  SEAL_SPECS,
  SKIP_TAG_MAP,
  SMALL_BLIND_ICON_URL,
  SPECTRAL_MAP,
  STAKE_MAP,
  TAROT_MAP,
  VOUCHER_MAP,
  type BoosterPackId,
  type CardEdition,
  type CardEnhancement,
  type DaglatroDeckId,
  type DaglatroMode,
  type DeckUnlockContext,
  type PlanetId,
  type PokerHandName,
  type RunUnlockEntry,
  type SkipTagId,
  type SpectralId,
  type StakeId,
  type TarotId,
} from '../data/daglatroCatalog';
import { HONKAI_STANDARD_JOKER_COUNT } from '../data/honkaiJokers';
import { isPrimeWarframeId } from '../data/warframeJokers';
import {
  BALATRO_CARD_BACK_URL,
  getPlayingCardImageUrl,
} from '../data/balatroPlayingCards';
import {
  loadDaglatroProfile,
  loadDaglatroRun,
  saveDaglatroProfile,
  saveDaglatroRun,
} from '../services/storageService';
import {
  buyShopOffer,
  buyVoucher,
  computePlaybackFireScore,
  computeSelectionFireScore,
  createDefaultDaglatroProfile,
  createNewRun,
  detectJokerStateTriggers,
  discardCards,
  discardCardsWithFeedback,
  enterEndlessFromVictory,
  enterShopFromCashOut,
  formatCardLabel,
  formatRankLabel,
  getActiveBossSpec,
  getAnteBaseChips,
  getBlindPreview,
  getBossRerollAvailability,
  getCardEnhancement,
  getCardSeal,
  getEffectiveConsumableSlots,
  getEffectiveShopSlots,
  getFireflyECandidateJokers,
  getJokerEdition,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getJokerSlotLimit,
  getPackCost,
  getPlayingCardEdition,
  getPlayingCardShopCost,
  getScoreFireMetrics,
  getSkipTagForBlind,
  getSkipTagSlotForBlind,
  getSuitSymbol,
  getVoucherCost,
  hasVoucher,
  isCardDebuffed,
  leaveShopAndStartNextBlind,
  openShopBoosterPack,
  pickBoosterOption,
  playHand,
  previewSelectedHand,
  reorderHandCards,
  reorderJokers,
  reorderPackHandCards,
  rerollBossBlindWithVoucher,
  rerollShop,
  resolveFireflyESacrifice,
  sanitizeDaglatroRun,
  selectBlindToPlay,
  sellConsumable,
  sellJoker,
  skipBlindFromSelect,
  skipBoosterPack,
  skipUpcomingBigBlindFromShop,
  sortHand,
  sortPackHand,
  useConsumableFromSlot,
  type ActiveJoker,
  type ConsumableInstance,
  type ConsumableVisualEffect,
  type DaglatroProfileState,
  type DaglatroRunState,
  type JokerTriggerFeedback,
  type PlayingCard,
  type ScoringStepEvent,
  type WheelFortuneResult,
} from '../utils/daglatroEngine';
import { soundEngine } from '../utils/soundEngine';
import { getDaglatroScoringStepAudio } from '../utils/soundPresets';
import {
  getEffectiveConsumableTooltipText,
  getLiveJokerDescription,
  getLiveSkipTagDescription,
  StyledEffectText,
} from '../utils/daglatroJokerText';
import { BalatroScoreFire, type ScoreFireZoneBounds } from './BalatroScoreFire';
import { DaglatroScreenInferno } from './DaglatroScreenInferno';
import {
  CardBurnCrumpleOverlay,
  type DestroyedCardSnapshot,
} from './CardBurnCrumpleOverlay';
import { CollectibleCard } from './CollectibleCard';
import {
  DaglatroCollectionModal,
  DaglatroModeScreen,
  DaglatroRunInfoModal,
  DeckArtworkCard,
  StakeChipArtwork,
} from './DaglatroModals';
import { DaglatroPackTearStage } from './DaglatroPackTearStage';
import { ResilientImage } from './ResilientImage';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';
import { DaglatroMusicBar } from './DaglatroMusicBar';

interface DaglatroCenterProps {
  unlockedJokerIds?: string[];
  unlockedUmamusumeIds?: string[];
  unlockedWarframeIds?: string[];
  unlockedHonkaiIds?: string[];
  unlockedFateUbwIds?: string[];
  onOpenHelp?: () => void;
  onReplayTutorial?: () => void;
  onUnmuteMasterIfNeeded?: () => void;
  onAwardBaseCoins?: (amount: number) => void;
  onSyncDaglatroRunTransition?: (
    prevRun: DaglatroRunState | null,
    nextRun: DaglatroRunState,
    extras?: { wheelNope?: boolean }
  ) => void;
}

interface CardRectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ScoringPlaybackState {
  playedCards: PlayingCard[];
  events: ScoringStepEvent[];
  stepIndex: number;
  handScore: number;
  baseChips: number;
  baseMult: number;
  nextRun: DaglatroRunState;
  destroyedCards?: PlayingCard[];
  isSlidingIn?: boolean;
  startRects?: Record<string, CardRectSnapshot>;
}

type PhaseTransitionKind =
  | 'briefcase'
  | 'shop_sweep'
  | 'table_felt'
  | 'cashout_sweep'
  | 'booster_exit';

interface DiscardingFlightItem {
  card: PlayingCard;
  rect: CardRectSnapshot;
  driftX: number;
  rotDeg: number;
}

type HoveredTooltipTarget =
  | { kind: 'equipped_joker'; instanceId: string }
  | {
      kind: 'shop_joker';
      jokerId: string;
      edition: CardEdition;
      cost: number;
      eternal?: boolean;
      perishableRoundsLeft?: number | null;
      rental?: boolean;
    }
  | {
      kind: 'booster_joker';
      jokerId: string;
      edition: CardEdition;
      eternal?: boolean;
      perishableRoundsLeft?: number | null;
      rental?: boolean;
    }
  | { kind: 'pack'; packId: BoosterPackId; cost: number }
  | {
      kind: 'planet';
      planetId: PlanetId;
      price: number;
      priceLabel: 'cost' | 'sell';
      negativeCopy?: boolean;
    }
  | {
      kind: 'tarot';
      tarotId: TarotId;
      price: number;
      priceLabel: 'cost' | 'sell';
      negativeCopy?: boolean;
    }
  | {
      kind: 'spectral';
      spectralId: SpectralId;
      price: number;
      priceLabel: 'cost' | 'sell';
      negativeCopy?: boolean;
    }
  | {
      kind: 'skip_tag';
      tagId: SkipTagId;
      orbitalHandName?: PokerHandName;
      contextLabel?: string;
    };

interface HoveredTooltipState {
  key: string;
  target: HoveredTooltipTarget;
  rect: CardRectSnapshot;
}

function getJokerRenderCard(
  baseCard: Parameters<typeof CollectibleCard>[0]['card'],
  edition: CardEdition
) {
  if (edition === 'foil') {
    return { ...baseCard, customShaderTheme: 'daglatro-violet-foil' as const };
  }
  if (edition === 'holographic') {
    return { ...baseCard, customShaderTheme: 'daglatro-holographic' as const };
  }
  return baseCard;
}

function getJokerEditionGlowCls(edition: CardEdition, faceDown = false): string {
  if (faceDown) return '';
  switch (edition) {
    case 'foil':
      return 'daglatro-joker-foil-glow';
    case 'holographic':
      return 'daglatro-joker-holo-glow';
    case 'polychrome':
      return 'daglatro-joker-polychrome-glow';
    case 'negative':
      return 'daglatro-joker-negative-glow';
    case 'ablaze':
      return 'daglatro-joker-ablaze-glow';
    case 'lenticular':
      return 'daglatro-joker-lenticular-glow';
    case 'forjada':
      return 'daglatro-joker-foil-glow';
    default:
      return '';
  }
}

function getJokerEditionOverlayCls(edition: CardEdition, faceDown = false): string {
  if (faceDown) return '';
  switch (edition) {
    case 'foil':
      return 'daglatro-foil-sweep';
    case 'holographic':
      return 'daglatro-holo-sweep';
    case 'polychrome':
      return 'daglatro-polychrome-sweep';
    case 'negative':
      return 'daglatro-negative-sweep';
    case 'ablaze':
      return 'daglatro-ablaze-sweep';
    case 'lenticular':
      return 'daglatro-lenticular-sweep';
    case 'forjada':
      return 'daglatro-foil-sweep';
    default:
      return '';
  }
}

const CASHOUT_SPARKS: ReadonlyArray<{ x: string; y: string; delay: string; size: number }> = [
  { x: '-42px', y: '-26px', delay: '0s', size: 6 },
  { x: '-26px', y: '-38px', delay: '0.05s', size: 5 },
  { x: '0px', y: '-44px', delay: '0.02s', size: 7 },
  { x: '28px', y: '-36px', delay: '0.06s', size: 5 },
  { x: '44px', y: '-22px', delay: '0.03s', size: 6 },
  { x: '-38px', y: '18px', delay: '0.08s', size: 5 },
  { x: '38px', y: '20px', delay: '0.04s', size: 5 },
  { x: '16px', y: '28px', delay: '0.09s', size: 4 },
];

const SKIP_DUST_PUFFS: ReadonlyArray<{
  left: string;
  top: string;
  dx: string;
  dy: string;
  size: number;
  delay: string;
  tone: string;
}> = [
  { left: '14%', top: '26%', dx: '-46px', dy: '-38px', size: 22, delay: '0s', tone: 'rgba(148,163,184,0.58)' },
  { left: '34%', top: '18%', dx: '-22px', dy: '-52px', size: 26, delay: '0.03s', tone: 'rgba(203,213,225,0.52)' },
  { left: '62%', top: '20%', dx: '28px', dy: '-48px', size: 24, delay: '0.02s', tone: 'rgba(148,163,184,0.58)' },
  { left: '84%', top: '30%', dx: '48px', dy: '-32px', size: 20, delay: '0.05s', tone: 'rgba(226,232,240,0.48)' },
  { left: '12%', top: '62%', dx: '-52px', dy: '-14px', size: 24, delay: '0.04s', tone: 'rgba(100,116,139,0.56)' },
  { left: '46%', top: '54%', dx: '-10px', dy: '-40px', size: 30, delay: '0.01s', tone: 'rgba(203,213,225,0.5)' },
  { left: '56%', top: '66%', dx: '18px', dy: '-28px', size: 26, delay: '0.06s', tone: 'rgba(148,163,184,0.55)' },
  { left: '86%', top: '68%', dx: '52px', dy: '-12px', size: 22, delay: '0.03s', tone: 'rgba(100,116,139,0.54)' },
  { left: '26%', top: '82%', dx: '-34px', dy: '26px', size: 19, delay: '0.07s', tone: 'rgba(148,163,184,0.46)' },
  { left: '72%', top: '82%', dx: '36px', dy: '24px', size: 20, delay: '0.05s', tone: 'rgba(203,213,225,0.46)' },
];

const RARITY_BADGE_CLS: Record<string, string> = {
  Common: 'bg-[#2563EB] text-white',
  Uncommon: 'bg-[#16A34A] text-white',
  Rare: 'bg-[#DC2626] text-white',
  Legendary: 'bg-[#9333EA] text-[#FFE600]',
};

const RARITY_BORDER_CLS: Record<string, string> = {
  Common: 'border-[#60A5FA]/60',
  Uncommon: 'border-[#4ADE80]/65',
  Rare: 'border-[#F87171]/70',
  Legendary: 'border-[#C084FC]/80',
};

const EDITION_BADGE_CLS: Record<Exclude<CardEdition, 'base'>, string> = {
  foil: 'bg-gradient-to-r from-[#0E4A5C] via-[#0891B2] to-[#14B8A6] text-[#ECFEFF] border border-[#67E8F9]/60 shadow-sm',
  holographic: 'bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#06B6D4] text-white border border-white/50',
  polychrome: 'bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#6366F1] text-white border border-[#FDE68A]/80',
  negative: 'bg-[#0B0F17] text-[#67E8F9] border border-[#22D3EE]/80',
  ablaze: 'bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#FACC15] text-[#111316] border border-[#FEF08A]/90 shadow-[0_0_12px_rgba(249,115,22,0.72)]',
  lenticular: 'bg-gradient-to-r from-[#F43F5E] via-[#A855F7] to-[#FACC15] text-white border border-[#FDA4AF]/90 shadow-[0_0_12px_rgba(244,63,94,0.68)]',
  forjada: 'bg-gradient-to-r from-[#0F172A] via-[#0284C7] to-[#DC2626] text-[#E0F2FE] border border-[#7DD3FC]/85 shadow-[0_0_12px_rgba(56,189,248,0.65)]',
};

const ENHANCEMENT_BADGE_CLS: Record<Exclude<CardEnhancement, 'none'>, string> = {
  bonus: 'bg-[#0284C7] text-white border border-[#7DD3FC]/70',
  mult: 'bg-[#DC2626] text-white border border-[#FCA5A5]/70',
  wild: 'bg-gradient-to-r from-[#EF4444] via-[#22C55E] to-[#3B82F6] text-white border border-white/70',
  glass: 'bg-[#E0F2FE] text-[#0369A1] border border-[#7DD3FC]',
  steel: 'bg-[#475569] text-[#F8FAFC] border border-[#CBD5E1]',
  stone: 'bg-[#334155] text-[#F1F5F9] border border-[#94A3B8]',
  gold: 'bg-[#D97706] text-[#FEF9C3] border border-[#FDE047]',
  lucky: 'bg-[#15803D] text-[#DCFCE7] border border-[#86EFAC]',
};

function PlayingCardTile({
  card,
  selected,
  debuffed,
  forced,
  scoringHighlight,
  editionTriggerActive,
  suitFlipping,
  tarotMorphing,
  floatBadge,
  onClick,
  onPointerDown,
  isDragging = false,
  compact = false,
}: {
  card: PlayingCard;
  selected?: boolean;
  debuffed?: boolean;
  forced?: boolean;
  scoringHighlight?: boolean;
  editionTriggerActive?: boolean;
  suitFlipping?: boolean;
  tarotMorphing?: boolean;
  floatBadge?: { text: string; tone: ScoringStepEvent['tone'] } | null;
  onClick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  isDragging?: boolean;
  compact?: boolean;
}) {
  const symbol = getSuitSymbol(card.suit);
  const rankStr = formatRankLabel(card.rank);
  const edition = getPlayingCardEdition(card);
  const editionSpec = EDITION_SPECS[edition];
  const enhancement = getCardEnhancement(card);
  const seal = getCardSeal(card);
  const isStone = enhancement === 'stone';
  const cardImgUrl = getPlayingCardImageUrl(card.suit, card.rank);
  const widthCls = compact
    ? 'w-[74px] sm:w-[82px] aspect-[142/190]'
    : 'daglatro-landscape-card w-[76px] sm:w-[88px] aspect-[142/190]';

  if (card.faceDown) {
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={onClick}
          onPointerDown={onPointerDown}
          className={`${widthCls} rounded-[6px] border-2 ${
            isDragging
              ? 'border-[#FFE600] shadow-[0_18px_30px_rgba(0,0,0,0.5)] cursor-grabbing'
              : selected
              ? 'border-[#FFE600] -translate-y-3 shadow-[0_12px_24px_rgba(255,230,0,0.3)] cursor-pointer'
              : forced
              ? 'border-[#38BDF8] -translate-y-2 cursor-pointer'
              : 'border-[#334155] hover:-translate-y-1 cursor-pointer'
          } bg-[#182235] text-white flex items-center justify-center relative overflow-hidden transition-transform select-none touch-none`}
          title="Carta boca abajo (efecto de Boss Blind)"
        >
          {BALATRO_CARD_BACK_URL ? (
            <ResilientImage
              src={BALATRO_CARD_BACK_URL}
              alt="Reverso de carta Balatro"
              draggable={false}
              style={{ imageRendering: 'pixelated' }}
              className="w-full h-full object-fill pointer-events-none select-none"
            />
          ) : (
            <span className="font-display text-2xl font-bold text-[#FFE600]">?</span>
          )}
          {forced && (
            <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1 py-0.5 bg-[#0284C7] text-[9px] font-mono-num font-bold shadow">
              FORZADA
            </span>
          )}
        </button>
      </div>
    );
  }

  const badgeColor =
    floatBadge?.tone === 'chips'
      ? 'bg-[#0077CC] text-white'
      : floatBadge?.tone === 'xmult'
      ? 'bg-[#DC2626] text-[#FFE600] border border-[#FFE600]'
      : floatBadge?.tone === 'money'
      ? 'bg-[#D97706] text-white'
      : floatBadge?.tone === 'rule'
      ? 'bg-[#334155] text-white'
      : 'bg-[#FE4D40] text-white';

  const editionOverlayStyle: React.CSSProperties | undefined =
    edition === 'foil'
      ? {
          backgroundImage:
            'repeating-linear-gradient(128deg, rgba(14,116,144,0.22) 0px, rgba(14,116,144,0.22) 1.5px, rgba(207,250,254,0.16) 1.5px, rgba(207,250,254,0.16) 3.5px), repeating-linear-gradient(38deg, rgba(15,118,110,0.14) 0px, rgba(15,118,110,0.14) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, rgba(14,116,144,0.34) 0%, rgba(45,212,191,0.24) 48%, rgba(8,145,178,0.36) 100%)',
        }
      : edition === 'holographic'
      ? {
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, rgba(30,41,59,0.08) 1px, rgba(30,41,59,0.08) 3px), repeating-linear-gradient(128deg, rgba(148,163,184,0.10) 0px, rgba(148,163,184,0.10) 1.5px, rgba(255,255,255,0.07) 1.5px, rgba(255,255,255,0.07) 3.5px), conic-gradient(from 210deg at 50% 50%, rgba(253,164,175,0.15) 0deg, rgba(253,224,138,0.14) 60deg, rgba(167,243,208,0.15) 120deg, rgba(165,243,252,0.15) 180deg, rgba(196,181,253,0.15) 240deg, rgba(245,194,231,0.15) 300deg, rgba(253,164,175,0.15) 360deg)',
        }
      : edition === 'polychrome'
      ? {
          backgroundImage:
            'linear-gradient(125deg, rgba(239,68,68,0.44), rgba(245,158,11,0.44), rgba(16,185,129,0.44), rgba(56,189,248,0.46), rgba(168,85,247,0.48), rgba(236,72,153,0.46))',
        }
      : edition === 'ablaze'
      ? {
          backgroundImage:
            'radial-gradient(circle at 50% 85%, rgba(254,240,138,0.48) 0%, rgba(249,115,22,0.44) 48%, rgba(220,38,38,0.48) 100%)',
        }
      : edition === 'lenticular'
      ? {
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(244,63,94,0.24) 0px, rgba(56,189,248,0.24) 3px), linear-gradient(130deg, rgba(244,63,94,0.38), rgba(168,85,247,0.34), rgba(250,204,21,0.32))',
        }
      : edition === 'forjada'
      ? {
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(125,211,252,0.26) 0px, rgba(125,211,252,0.26) 2px, transparent 2px, transparent 7px), linear-gradient(135deg, rgba(2,132,199,0.36), rgba(220,38,38,0.28))',
        }
      : undefined;

  const editionRingCls =
    edition === 'foil'
      ? 'ring-2 ring-[#0E7490]/85 shadow-[0_2px_6px_rgba(8,47,73,0.4)]'
      : edition === 'holographic'
      ? 'ring-2 ring-[#C4B5FD]/85 shadow-[0_0_12px_rgba(196,181,253,0.44)]'
      : edition === 'polychrome'
      ? 'ring-2 ring-[#F472B6] shadow-[0_0_18px_rgba(244,114,182,0.62)]'
      : edition === 'ablaze'
      ? 'ring-2 ring-[#F97316] shadow-[0_0_16px_rgba(249,115,22,0.72),0_0_28px_rgba(220,38,38,0.46)]'
      : edition === 'lenticular'
      ? 'ring-2 ring-[#F43F5E] shadow-[0_0_16px_rgba(244,63,94,0.72),0_0_26px_rgba(168,85,247,0.48)]'
      : edition === 'forjada'
      ? 'ring-2 ring-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.7),0_0_24px_rgba(220,38,38,0.4)]'
      : '';

  const tooltipParts: string[] = [isStone ? 'Stone Card (+50 Chips)' : `${rankStr}${symbol}`];
  if (enhancement !== 'none' && !isStone) {
    tooltipParts.push(`${ENHANCEMENT_SPECS[enhancement].name} (${ENHANCEMENT_SPECS[enhancement].effectEs})`);
  }
  if (edition !== 'base') {
    tooltipParts.push(`${editionSpec.name} (${editionSpec.effectEs})`);
  }
  if (seal !== 'none') {
    tooltipParts.push(`${SEAL_SPECS[seal].name} (${SEAL_SPECS[seal].effectEs})`);
  }
  if (card.extraChips > 0) {
    tooltipParts.push(`+${card.extraChips} Chips extra`);
  }
  const cardTooltip = tooltipParts.join(' · ');

  const enhancementTintCls =
    enhancement === 'gold'
      ? 'bg-gradient-to-br from-[#FDE047]/35 via-[#F59E0B]/20 to-[#B45309]/35'
      : enhancement === 'steel'
      ? 'bg-gradient-to-br from-[#E2E8F0]/40 via-[#94A3B8]/30 to-[#475569]/40'
      : enhancement === 'glass'
      ? 'bg-gradient-to-tr from-[#E0F2FE]/45 via-white/25 to-[#BAE6FD]/50'
      : enhancement === 'wild'
      ? 'bg-gradient-to-br from-[#F43F5E]/15 via-[#22C55E]/15 to-[#3B82F6]/20'
      : enhancement === 'lucky'
      ? 'bg-gradient-to-br from-[#22C55E]/20 via-transparent to-[#16A34A]/25'
      : enhancement === 'bonus'
      ? 'bg-gradient-to-br from-[#38BDF8]/20 via-transparent to-[#0284C7]/25'
      : enhancement === 'mult'
      ? 'bg-gradient-to-br from-[#EF4444]/20 via-transparent to-[#B91C1C]/25'
      : '';

  return (
    <div
      className={`relative shrink-0 ${
        suitFlipping
          ? 'animate-daglatro-suit-flip'
          : tarotMorphing
          ? 'animate-daglatro-tarot-morph'
          : editionTriggerActive
          ? 'animate-daglatro-edition-hit'
          : scoringHighlight
          ? 'animate-daglatro-card-pop'
          : ''
      }`}
    >
      {floatBadge && (
        <div
          className={`absolute -top-3 left-1/2 z-20 px-2 py-0.5 text-[11px] font-mono-num font-bold whitespace-nowrap shadow-md pointer-events-none animate-daglatro-float-badge ${badgeColor}`}
        >
          {floatBadge.text}
        </div>
      )}
      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        title={cardTooltip}
        aria-label={cardTooltip}
        className={`${widthCls} rounded-[6px] ${
          isDragging
            ? 'ring-2 ring-[#FFE600] shadow-[0_18px_30px_rgba(0,0,0,0.52)] cursor-grabbing'
            : scoringHighlight
            ? 'ring-2 ring-[#FFE600] shadow-[0_10px_24px_rgba(255,230,0,0.42)] cursor-pointer'
            : selected
            ? '-translate-y-3.5 shadow-[0_12px_22px_rgba(0,0,0,0.38)] ring-2 ring-[#FFE600] cursor-pointer'
            : forced
            ? '-translate-y-2 ring-2 ring-[#38BDF8] cursor-pointer'
            : `${editionRingCls} hover:-translate-y-1.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.26)] cursor-pointer`
        } bg-transparent relative overflow-hidden transition-transform select-none p-0 border-0 touch-none`}
      >
        {isStone ? (
          <div className="w-full h-full bg-gradient-to-br from-[#64748B] via-[#475569] to-[#334155] border-2 border-[#CBD5E1]/75 text-white flex flex-col items-center justify-center gap-1 p-1.5 shadow-inner">
            <span className="font-display text-xs sm:text-sm font-bold tracking-widest text-[#F1F5F9]">
              STONE
            </span>
            <span className="px-1.5 py-0.5 bg-[#0077CC] text-white font-mono-num text-[10px] font-bold">
              +50C
            </span>
          </div>
        ) : (
          <ResilientImage
            src={cardImgUrl}
            alt={cardTooltip}
            draggable={false}
            style={{ imageRendering: 'pixelated' }}
            className="w-full h-full object-fill pointer-events-none select-none block"
          />
        )}

        {enhancementTintCls && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 pointer-events-none ${enhancementTintCls}`}
          />
        )}

        {editionOverlayStyle && (
          <div
            aria-hidden="true"
            style={editionOverlayStyle}
            className="absolute inset-0 pointer-events-none mix-blend-multiply"
          />
        )}

        {edition === 'foil' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-foil-sweep"
          />
        )}

        {edition === 'holographic' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-holo-sweep"
          />
        )}

        {edition === 'polychrome' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-polychrome-sweep"
          />
        )}

        {edition === 'ablaze' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-ablaze-sweep"
          />
        )}

        {edition === 'lenticular' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-lenticular-sweep"
          />
        )}

        {edition === 'forjada' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden daglatro-foil-sweep"
          />
        )}

        {seal !== 'none' && (
          <span
            title={`${SEAL_SPECS[seal].name}: ${SEAL_SPECS[seal].effectEs}`}
            className="absolute top-1 left-1 z-20 w-4 h-4 rounded-full border-2 border-white/95 shadow-md flex items-center justify-center font-mono-num text-[8px] font-bold text-[#111316]"
            style={{ backgroundColor: SEAL_SPECS[seal].colorHex }}
          >
            {seal === 'gold' ? '$' : seal[0].toUpperCase()}
          </span>
        )}

        {card.extraChips > 0 && (
          <span className="absolute top-1 right-1 z-10 px-1 py-0.5 bg-[#0077CC] text-white font-mono-num text-[9px] font-bold leading-none shadow">
            +{card.extraChips}
          </span>
        )}

        {(forced || edition !== 'base' || (enhancement !== 'none' && !isStone)) && (
          <div className="absolute bottom-1 left-1 right-1 z-10 flex flex-wrap items-center gap-0.5 pointer-events-none">
            {forced && (
              <span className="px-1 py-0.5 bg-[#0284C7] text-white font-mono-num text-[8px] font-bold leading-none shadow">
                BELL
              </span>
            )}
            {enhancement !== 'none' && !isStone && (
              <span
                className={`px-1 py-0.5 font-mono-num text-[8px] font-bold leading-none shadow ${ENHANCEMENT_BADGE_CLS[enhancement]}`}
              >
                {ENHANCEMENT_SPECS[enhancement].shortLabel}
              </span>
            )}
            {edition !== 'base' && (
              <span
                className={`px-1 py-0.5 font-mono-num text-[8px] font-bold leading-none shadow ${EDITION_BADGE_CLS[edition]}`}
              >
                {editionSpec.shortLabel}
              </span>
            )}
          </div>
        )}

        {debuffed && (
          <div
            className="absolute inset-0 z-20 bg-[#111316]/65 flex flex-col items-center justify-center text-white"
            title="Carta debilitada por Boss Blind: no suma Chips ni activa habilidades"
          >
            <span className="text-2xl font-bold text-[#EF4444] leading-none">×</span>
            <span className="text-[9px] font-mono-num font-bold tracking-wider uppercase mt-0.5">
              Debilitada
            </span>
          </div>
        )}
      </button>
    </div>
  );
}

export function DaglatroCenter({
  unlockedJokerIds = [],
  unlockedUmamusumeIds = [],
  unlockedWarframeIds = [],
  unlockedHonkaiIds = [],
  unlockedFateUbwIds = [],
  onOpenHelp,
  onReplayTutorial,
  onUnmuteMasterIfNeeded,
  onAwardBaseCoins,
  onSyncDaglatroRunTransition,
}: DaglatroCenterProps) {
  const [profile, setProfile] = useState<DaglatroProfileState>(() =>
    loadDaglatroProfile(createDefaultDaglatroProfile)
  );
  const [{ initialRun, hasSavedRun }] = useState(() => {
    const saved = loadDaglatroRun<Partial<DaglatroRunState>>();
    const sanitized = sanitizeDaglatroRun(saved);
    if (sanitized) {
      return { initialRun: sanitized, hasSavedRun: true };
    }
    return { initialRun: createNewRun(Math.random, 'normal'), hasSavedRun: false };
  });
  const [run, setRun] = useState<DaglatroRunState>(initialRun);
  const [hasActiveRun, setHasActiveRun] = useState<boolean>(hasSavedRun);
  const [modePickerOpen, setModePickerOpen] = useState<boolean>(() => !hasSavedRun);
  const [pendingTearPackId, setPendingTearPackId] = useState<BoosterPackId | null>(null);
  const [uiAssemblyStep, setUiAssemblyStep] = useState<number>(99);
  const [handPanelEntering, setHandPanelEntering] = useState<boolean>(false);
  const [destroyedCardFX, setDestroyedCardFX] = useState<DestroyedCardSnapshot[]>([]);
  const [suitFlipCardIds, setSuitFlipCardIds] = useState<string[]>([]);
  const [tarotMorphCardIds, setTarotMorphCardIds] = useState<string[]>([]);
  const [tarotJokerPulseIds, setTarotJokerPulseIds] = useState<string[]>([]);
  const [moneyPopDelta, setMoneyPopDelta] = useState<{ key: number; amount: number } | null>(null);
  const [retiringHand, setRetiringHand] = useState<{
    cards: PlayingCard[];
    staggerMs: number;
  } | null>(null);

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(() =>
    run.forcedCardId ? [run.forcedCardId] : []
  );
  const [packSelectedCardIds, setPackSelectedCardIds] = useState<string[]>([]);
  const [fireflyPickIds, setFireflyPickIds] = useState<string[]>([]);
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredTooltipState | null>(null);
  const [confirmSellJokerId, setConfirmSellJokerId] = useState<string | null>(null);
  const [confirmSellConsumableId, setConfirmSellConsumableId] = useState<string | null>(null);
  const [editionAnimJokerId, setEditionAnimJokerId] = useState<string | null>(null);
  const [revealedShopOfferIds, setRevealedShopOfferIds] = useState<string[]>([]);
  const [pulsingShopOfferId, setPulsingShopOfferId] = useState<string | null>(null);
  const [nopePulse, setNopePulse] = useState(false);
  const [armedConsumableId, setArmedConsumableId] = useState<string | null>(null);
  const [handSortMode, setHandSortMode] = useState<'rank' | 'suit' | null>(null);
  const [packHandSortMode, setPackHandSortMode] = useState<'rank' | 'suit' | null>(null);
  const [boosterClosingFinalRun, setBoosterClosingFinalRun] = useState<DaglatroRunState | null>(null);
  const boosterClosing = Boolean(boosterClosingFinalRun);
  const isBoosterLocked =
    boosterClosing ||
    (run.phase === 'booster_open' &&
      (!run.openedBooster ||
        run.openedBooster.picksRemaining <= 0 ||
        run.openedBooster.options.length === 0));
  const [runInfoOpen, setRunInfoOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [runEndUnlocks, setRunEndUnlocks] = useState<RunUnlockEntry[]>([]);
  const [unlockToastVisible, setUnlockToastVisible] = useState(false);
  const totalDiscoveredCount =
    unlockedJokerIds.length +
    unlockedUmamusumeIds.length +
    unlockedWarframeIds.length +
    unlockedHonkaiIds.length +
    unlockedFateUbwIds.length;
  const runStartUnlockCtxRef = useRef<DeckUnlockContext>({
    discoveredCount: totalDiscoveredCount,
    deckWins: profile.deckWins,
  });
  const profileRef = useRef<DaglatroProfileState>(profile);
  profileRef.current = profile;
  const [playbackSpeed, setPlaybackSpeed] = useState<'1x' | '2x' | 'instant'>('1x');
  const [scoringPlayback, setScoringPlayback] = useState<ScoringPlaybackState | null>(null);
  const [discardingFlight, setDiscardingFlight] = useState<{
    items: DiscardingFlightItem[];
    active: boolean;
  } | null>(null);

  const [jokersBarWidth, setJokersBarWidth] = useState(0);
  const jokersBarRef = useRef<HTMLDivElement | null>(null);
  const [jokerDrag, setJokerDrag] = useState<{
    activeId: string;
    fromIndex: number;
    targetIndex: number;
    dx: number;
    dy: number;
    stepPx: number;
  } | null>(null);
  const [handDrag, setHandDrag] = useState<{
    activeId: string;
    fromIndex: number;
    targetIndex: number;
    dx: number;
    dy: number;
    stepPx: number;
  } | null>(null);
  const [packHandDrag, setPackHandDrag] = useState<{
    activeId: string;
    fromIndex: number;
    targetIndex: number;
    dx: number;
    dy: number;
    stepPx: number;
  } | null>(null);
  const suppressNextCardClickRef = useRef(false);
  const suppressNextPackCardClickRef = useRef(false);

  const [cashOutRevealStep, setCashOutRevealStep] = useState(0);
  const [cashOutAnimDone, setCashOutAnimDone] = useState(false);
  const [cashOutDisplayTotal, setCashOutDisplayTotal] = useState(0);

  const [phaseTransition, setPhaseTransition] = useState<{
    key: number;
    kind: PhaseTransitionKind;
    durationMs: number;
  } | null>(null);
  const [skippedBlindsInAnte, setSkippedBlindsInAnte] = useState<{
    ante: number;
    small: boolean;
    big: boolean;
  }>({ ante: initialRun.ante, small: false, big: false });
  const [dustingBlind, setDustingBlind] = useState<{
    key: number;
    blind: 'small' | 'big';
  } | null>(null);
  const [handDealState, setHandDealState] = useState<{
    key: number;
    cardIds: string[];
    staggerMs: number;
  } | null>(null);
  const [newlyDrawnCardIds, setNewlyDrawnCardIds] = useState<string[]>([]);
  const [scoreFireZones, setScoreFireZones] = useState<{
    chips: ScoreFireZoneBounds;
    mult: ScoreFireZoneBounds;
    boxesTopPx: number;
  }>({
    chips: { leftFrac: 0.03, rightFrac: 0.435 },
    mult: { leftFrac: 0.565, rightFrac: 0.97 },
    boxesTopPx: 40,
  });
  const [isCompactLandscape, setIsCompactLandscape] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    const sync = () => setIsCompactLandscape(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const scoreboardRef = useRef<HTMLDivElement | null>(null);
  const chipsBoxRef = useRef<HTMLDivElement | null>(null);
  const multBoxRef = useRef<HTMLDivElement | null>(null);
  const handCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const packCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const centerCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const playFlightElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const editionAnimTimerRef = useRef<number | null>(null);
  const prevMoneyRef = useRef<{ runId: string; money: number }>({
    runId: run.runId,
    money: run.money,
  });
  const suppressNextMoneyDiffRef = useRef(false);
  const moneyPopTimerRef = useRef<number | null>(null);
  const moneyPopSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (moneyPopTimerRef.current !== null) {
        window.clearTimeout(moneyPopTimerRef.current);
        moneyPopTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const prev = prevMoneyRef.current;
    prevMoneyRef.current = { runId: run.runId, money: run.money };
    if (prev.runId !== run.runId) return;
    if (suppressNextMoneyDiffRef.current) {
      suppressNextMoneyDiffRef.current = false;
      return;
    }
    const delta = run.money - prev.money;
    if (delta < 0) {
      const seq = ++moneyPopSeqRef.current;
      soundEngine.playDaglatroMoneySpend();
      setMoneyPopDelta({ key: seq, amount: delta });
      if (moneyPopTimerRef.current !== null) {
        window.clearTimeout(moneyPopTimerRef.current);
      }
      moneyPopTimerRef.current = window.setTimeout(() => {
        moneyPopTimerRef.current = null;
        setMoneyPopDelta((cur) => (cur?.key === seq ? null : cur));
      }, 1150);
    }
  }, [run.runId, run.money]);
  const [jokerTriggerPopups, setJokerTriggerPopups] = useState<
    Record<
      string,
      {
        id: string;
        deltaText: string;
        tone: JokerTriggerFeedback['tone'];
        seq: number;
      }
    >
  >({});
  const jokerTriggerSeqRef = useRef(0);
  const jokerTriggerTimersRef = useRef<number[]>([]);
  const prevJokerDiffRunRef = useRef<DaglatroRunState>(run);
  const suppressNextJokerDiffRef = useRef(false);

  const playJokerTriggerToneSound = useCallback((tone: JokerTriggerFeedback['tone']) => {
    if (tone === 'money') {
      soundEngine.playDaglatroCashOut();
    } else if (tone === 'chips') {
      soundEngine.playDaglatroChipBlip(1, 3);
    } else if (tone === 'mult') {
      soundEngine.playDaglatroMultHit(false, 1);
    } else if (tone === 'xmult') {
      soundEngine.playDaglatroMultHit(true, 2);
    } else {
      soundEngine.playDaglatroChipBlip(0, 2);
    }
  }, []);

  const triggerJokerFeedbacks = useCallback(
    (items: JokerTriggerFeedback[]) => {
      if (items.length === 0) return;
      items.forEach((item, idx) => {
        const delayMs = idx * 120;
        const startTimer = window.setTimeout(() => {
          const seq = ++jokerTriggerSeqRef.current;
          playJokerTriggerToneSound(item.tone);
          setJokerTriggerPopups((prev) => ({
            ...prev,
            [item.jokerInstanceId]: {
              id: item.id,
              deltaText: item.deltaText,
              tone: item.tone,
              seq,
            },
          }));
          const clearTimer = window.setTimeout(() => {
            setJokerTriggerPopups((prev) => {
              const cur = prev[item.jokerInstanceId];
              if (!cur || cur.seq !== seq) return prev;
              const next = { ...prev };
              delete next[item.jokerInstanceId];
              return next;
            });
          }, 920);
          jokerTriggerTimersRef.current.push(clearTimer);
        }, delayMs);
        jokerTriggerTimersRef.current.push(startTimer);
      });
    },
    [playJokerTriggerToneSound]
  );

  useEffect(() => {
    return () => {
      jokerTriggerTimersRef.current.forEach((id) => window.clearTimeout(id));
      jokerTriggerTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const prevRun = prevJokerDiffRunRef.current;
    prevJokerDiffRunRef.current = run;
    if (suppressNextJokerDiffRef.current) {
      suppressNextJokerDiffRef.current = false;
      return;
    }
    if (scoringPlayback || retiringHand || prevRun === run) return;
    const diffTriggers = detectJokerStateTriggers(prevRun, run);
    if (diffTriggers.length > 0) {
      triggerJokerFeedbacks(diffTriggers);
    }
  }, [run, scoringPlayback, retiringHand, triggerJokerFeedbacks]);
  const nopeAnimTimerRef = useRef<number | null>(null);
  const discardTimerRef = useRef<number | null>(null);
  const playSlideTimerRef = useRef<number | null>(null);
  const seenShopOfferIdsRef = useRef<Set<string>>(new Set());
  const shopEditionTimersRef = useRef<number[]>([]);
  const phaseTransitionTimersRef = useRef<number[]>([]);
  const skipDustTimersRef = useRef<number[]>([]);
  const dealTimersRef = useRef<number[]>([]);
  const assemblyTimersRef = useRef<number[]>([]);
  const tarotFxTimersRef = useRef<number[]>([]);
  const retireTimersRef = useRef<number[]>([]);
  const boosterCloseTimerRef = useRef<number | null>(null);
  const boosterClosingRef = useRef(false);
  const handPanelTimerRef = useRef<number | null>(null);
  const newlyDrawnTimerRef = useRef<number | null>(null);
  const prevRunPhaseRef = useRef<DaglatroRunState['phase']>(initialRun.phase);
  const prevHandIdsRef = useRef<string[]>(initialRun.hand.map((c) => c.id));
  const lastCreditedCashOutRef = useRef<string | null>(null);
  const lastVictorySoundRunRef = useRef<string | null>(null);

  const triggerPhaseTransition = useCallback(
    (kind: PhaseTransitionKind, onMidpointCommit?: () => void) => {
      phaseTransitionTimersRef.current.forEach((t) => window.clearTimeout(t));
      phaseTransitionTimersRef.current = [];

      const prefersReduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
          document.documentElement.classList.contains('sw-render-mode'));

      if (kind === 'briefcase') {
        soundEngine.playDaglatroBriefcaseClose();
      } else if (kind === 'shop_sweep') {
        soundEngine.playDaglatroPhaseTransition('shop_enter');
      } else if (kind === 'table_felt') {
        soundEngine.playDaglatroPhaseTransition('table_enter');
      } else if (kind === 'cashout_sweep') {
        soundEngine.playDaglatroPhaseTransition('cashout_enter');
      } else {
        soundEngine.playDaglatroPhaseTransition('booster_exit');
      }

      if (playbackSpeed === 'instant' || prefersReduced) {
        setPhaseTransition(null);
        onMidpointCommit?.();
        return;
      }

      const baseMs = kind === 'briefcase' ? 480 : 390;
      const durationMs = playbackSpeed === '2x' ? Math.round(baseMs * 0.58) : baseMs;
      const midpointMs = Math.round(durationMs * 0.46);

      setPhaseTransition({ key: Date.now(), kind, durationMs });

      if (onMidpointCommit) {
        const commitTimer = window.setTimeout(() => {
          onMidpointCommit();
        }, midpointMs);
        phaseTransitionTimersRef.current.push(commitTimer);
      }

      const endTimer = window.setTimeout(() => {
        setPhaseTransition(null);
        phaseTransitionTimersRef.current = [];
      }, durationMs + 30);
      phaseTransitionTimersRef.current.push(endTimer);
    },
    [playbackSpeed]
  );

  const triggerSkipBlindDust = useCallback(
    (blind: 'small' | 'big') => {
      skipDustTimersRef.current.forEach((t) => window.clearTimeout(t));
      skipDustTimersRef.current = [];
      soundEngine.playDaglatroBlindSkip();

      const prefersReduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
          document.documentElement.classList.contains('sw-render-mode'));
      if (playbackSpeed === 'instant' || prefersReduced) {
        setDustingBlind(null);
        return;
      }

      const clearMs = playbackSpeed === '2x' ? 420 : 740;
      setDustingBlind({ key: Date.now(), blind });
      const t = window.setTimeout(() => {
        setDustingBlind(null);
        skipDustTimersRef.current = [];
      }, clearMs);
      skipDustTimersRef.current.push(t);
    },
    [playbackSpeed]
  );

  // Keep skipped blind darkening scoped per Ante
  useEffect(() => {
    setSkippedBlindsInAnte((prev) =>
      prev.ante === run.ante ? prev : { ante: run.ante, small: false, big: false }
    );
  }, [run.ante]);

  // Keep Firefly E selection cleared once resolved or outside shop
  useEffect(() => {
    if (run.phase !== 'shop' || !run.pendingFireflyEPick) {
      setFireflyPickIds((prev) => (prev.length > 0 ? [] : prev));
    }
  }, [run.phase, run.pendingFireflyEPick]);

  // One-by-one clean card dealing on Blind / Ante start & newly drawn card tracking
  useEffect(() => {
    const prevPhase = prevRunPhaseRef.current;
    prevRunPhaseRef.current = run.phase;

    const currentIds = run.hand.map((c) => c.id);
    const prevSet = new Set(prevHandIdsRef.current);
    prevHandIdsRef.current = currentIds;

    if (run.phase !== 'playing') {
      dealTimersRef.current.forEach((t) => window.clearTimeout(t));
      dealTimersRef.current = [];
      if (handPanelTimerRef.current !== null) {
        window.clearTimeout(handPanelTimerRef.current);
        handPanelTimerRef.current = null;
      }
      setHandPanelEntering(false);
      setHandDealState(null);
      setNewlyDrawnCardIds([]);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('sw-render-mode'));

    if (prevPhase !== 'playing' && currentIds.length > 0) {
      dealTimersRef.current.forEach((t) => window.clearTimeout(t));
      dealTimersRef.current = [];
      setNewlyDrawnCardIds([]);

      if (playbackSpeed === 'instant' || prefersReduced) {
        setHandPanelEntering(false);
        setHandDealState(null);
        return;
      }

      // First slide up "Tu mano" panel, then stagger-deal the opening hand cards
      setHandPanelEntering(true);
      soundEngine.playDaglatroUiAssemble('hand_panel');
      if (handPanelTimerRef.current !== null) {
        window.clearTimeout(handPanelTimerRef.current);
      }
      handPanelTimerRef.current = window.setTimeout(() => {
        setHandPanelEntering(false);
        handPanelTimerRef.current = null;
      }, 380);

      const leadDelayMs = playbackSpeed === '2x' ? 95 : 170;
      const staggerMs = playbackSpeed === '2x' ? 30 : 56;
      setHandDealState({
        key: Date.now(),
        cardIds: currentIds,
        staggerMs,
      });

      currentIds.forEach((_, idx) => {
        const audioTimer = window.setTimeout(() => {
          soundEngine.playDaglatroCardDeal(idx);
        }, leadDelayMs + idx * staggerMs);
        dealTimersRef.current.push(audioTimer);
      });

      const doneTimer = window.setTimeout(() => {
        setHandDealState(null);
        dealTimersRef.current = [];
      }, leadDelayMs + (currentIds.length - 1) * staggerMs + 340);
      dealTimersRef.current.push(doneTimer);
      return;
    }

    if (prevPhase === 'playing' && !scoringPlayback && !retiringHand) {
      const added = currentIds.filter((id) => !prevSet.has(id));
      if (added.length > 0 && playbackSpeed !== 'instant' && !prefersReduced) {
        setNewlyDrawnCardIds(added);
        if (newlyDrawnTimerRef.current !== null) {
          window.clearTimeout(newlyDrawnTimerRef.current);
        }
        newlyDrawnTimerRef.current = window.setTimeout(() => {
          setNewlyDrawnCardIds([]);
          newlyDrawnTimerRef.current = null;
        }, 320);
      }
    }
  }, [run.phase, run.hand, playbackSpeed, scoringPlayback, retiringHand]);

  const captureCardRects = useCallback(
    (map: Map<string, HTMLDivElement>): Record<string, CardRectSnapshot> => {
      const rects: Record<string, CardRectSnapshot> = {};
      map.forEach((el, id) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects[id] = { left: r.left, top: r.top, width: r.width, height: r.height };
        }
      });
      return rects;
    },
    []
  );

  const triggerDestroyedCardsVisual = useCallback(
    (destroyedCards: PlayingCard[], rectMap: Record<string, CardRectSnapshot>) => {
      if (!destroyedCards || destroyedCards.length === 0) return;
      const now = Date.now();
      const snapshots: DestroyedCardSnapshot[] = destroyedCards.map((c, idx) => ({
        key: `${c.id}-${now}-${idx}`,
        card: c,
        rect: rectMap[c.id],
      }));
      const hasGlass = destroyedCards.some((c) => getCardEnhancement(c) === 'glass');
      const hasNonGlass = destroyedCards.some((c) => getCardEnhancement(c) !== 'glass');
      if (hasGlass) {
        soundEngine.playDaglatroGlassShatter();
      }
      if (hasNonGlass) {
        soundEngine.playJimboCrumple();
      }
      setDestroyedCardFX(snapshots);
    },
    []
  );

  const triggerConsumableVisualEffect = useCallback(
    (effect: ConsumableVisualEffect | undefined, rectMap: Record<string, CardRectSnapshot>) => {
      if (!effect) return;
      tarotFxTimersRef.current.forEach((t) => window.clearTimeout(t));
      tarotFxTimersRef.current = [];

      if (effect.destroyedCards.length > 0) {
        triggerDestroyedCardsVisual(effect.destroyedCards, rectMap);
      }

      if (effect.moneyDelta !== 0) {
        suppressNextMoneyDiffRef.current = true;
        const seq = ++moneyPopSeqRef.current;
        setMoneyPopDelta({ key: seq, amount: effect.moneyDelta });
        soundEngine.playTarotMoneyBurst();
        if (moneyPopTimerRef.current !== null) {
          window.clearTimeout(moneyPopTimerRef.current);
        }
        moneyPopTimerRef.current = window.setTimeout(() => {
          moneyPopTimerRef.current = null;
          setMoneyPopDelta((cur) => (cur?.key === seq ? null : cur));
        }, 1200);
      }

      if (effect.suitChangedCardIds.length > 0) {
        setSuitFlipCardIds(effect.suitChangedCardIds);
        soundEngine.playTarotSuitFlip();
        tarotFxTimersRef.current.push(
          window.setTimeout(() => setSuitFlipCardIds([]), 660)
        );
      }

      const morphSet = new Set<string>([
        ...effect.rankChangedCardIds,
        ...effect.enhancedCardIds,
        ...effect.sealedCardIds,
        ...effect.editionedCardIds,
        ...effect.addedCardIds,
        ...(effect.copiedToCardId ? [effect.copiedToCardId] : []),
      ]);
      if (morphSet.size > 0) {
        setTarotMorphCardIds(Array.from(morphSet));
        if (effect.suitChangedCardIds.length === 0) {
          soundEngine.playTarotTransform();
        }
        tarotFxTimersRef.current.push(
          window.setTimeout(() => setTarotMorphCardIds([]), 620)
        );
      }

      if (effect.targetJokerIds.length > 0) {
        setTarotJokerPulseIds(effect.targetJokerIds);
        if (morphSet.size === 0 && effect.suitChangedCardIds.length === 0 && !effect.wheelHit) {
          soundEngine.playTarotTransform();
        }
        tarotFxTimersRef.current.push(
          window.setTimeout(() => setTarotJokerPulseIds([]), 680)
        );
      }
    },
    [triggerDestroyedCardsVisual]
  );

  // Award progressive base-game coins once per cleared Boss Blind / Victory cashOut
  useEffect(() => {
    if (scoringPlayback || retiringHand) return;
    if (run.phase !== 'cash_out' && run.phase !== 'victory') return;
    const cashOut = run.cashOut;
    if (!cashOut || cashOut.baseCoinsEarned <= 0 || cashOut.baseCoinsCredited) return;

    const creditKey = `${run.runId}:${run.ante}:${run.blindType}`;
    if (lastCreditedCashOutRef.current === creditKey) return;
    lastCreditedCashOutRef.current = creditKey;

    onAwardBaseCoins?.(cashOut.baseCoinsEarned);
    setRun((prev) =>
      prev.cashOut && !prev.cashOut.baseCoinsCredited
        ? { ...prev, cashOut: { ...prev.cashOut, baseCoinsCredited: true } }
        : prev
    );
  }, [run.phase, run.runId, run.ante, run.blindType, run.cashOut, scoringPlayback, retiringHand, onAwardBaseCoins]);

  // Play win.ogg victory fanfare once on entering Ante 8 victory
  useEffect(() => {
    if (scoringPlayback || retiringHand || run.phase !== 'victory') return;
    const victoryKey = `${run.runId}:victory:${run.ante}`;
    if (lastVictorySoundRunRef.current === victoryKey) return;
    lastVictorySoundRunRef.current = victoryKey;
    soundEngine.playDaglatroVictory();
  }, [run.phase, run.runId, run.ante, scoringPlayback, retiringHand]);

  const triggerEditionAnimation = useCallback(
    (jokerInstanceId: string, edition: CardEdition) => {
      if (edition !== 'base') {
        soundEngine.playBalatroEdition(edition);
      }
      if (editionAnimTimerRef.current !== null) {
        window.clearTimeout(editionAnimTimerRef.current);
      }
      setEditionAnimJokerId(jokerInstanceId);
      editionAnimTimerRef.current = window.setTimeout(() => {
        setEditionAnimJokerId(null);
        editionAnimTimerRef.current = null;
      }, 650);
    },
    []
  );

  const triggerWheelNopeAnimation = useCallback(() => {
    soundEngine.playWheelNope();
    if (nopeAnimTimerRef.current !== null) {
      window.clearTimeout(nopeAnimTimerRef.current);
    }
    setNopePulse(true);
    nopeAnimTimerRef.current = window.setTimeout(() => {
      setNopePulse(false);
      nopeAnimTimerRef.current = null;
    }, 650);
  }, []);

  // Sync DAGlatro achievement stats cleanly on settled run transitions
  const prevTrackedRunRef = useRef<DaglatroRunState | null>(hasSavedRun ? initialRun : null);
  useEffect(() => {
    if (!hasActiveRun || retiringHand || scoringPlayback || boosterClosing) return;
    const prevRun = prevTrackedRunRef.current;
    prevTrackedRunRef.current = run;
    onSyncDaglatroRunTransition?.(prevRun, run);
  }, [hasActiveRun, retiringHand, scoringPlayback, boosterClosing, run, onSyncDaglatroRunTransition]);

  const handleWheelResultFeedback = useCallback(
    (wheelResult?: WheelFortuneResult) => {
      if (!wheelResult) return false;
      if (wheelResult.hit && wheelResult.jokerInstanceId && wheelResult.edition) {
        triggerEditionAnimation(wheelResult.jokerInstanceId, wheelResult.edition);
        return true;
      }
      if (!wheelResult.hit) {
        triggerWheelNopeAnimation();
        onSyncDaglatroRunTransition?.(null, run, { wheelNope: true });
        return true;
      }
      return false;
    },
    [triggerEditionAnimation, triggerWheelNopeAnimation, onSyncDaglatroRunTransition, run]
  );

  // Delayed ~1s live Edition reveal when Shop offers spawn with a non-base Edition
  useEffect(() => {
    if (run.phase !== 'shop') {
      seenShopOfferIdsRef.current.clear();
      setRevealedShopOfferIds([]);
      setPulsingShopOfferId(null);
      shopEditionTimersRef.current.forEach((t) => window.clearTimeout(t));
      shopEditionTimersRef.current = [];
      return;
    }

    const activeOfferIds = new Set(run.shopOffers.map((o) => o.offerId));
    for (const id of seenShopOfferIdsRef.current) {
      if (!activeOfferIds.has(id)) {
        seenShopOfferIdsRef.current.delete(id);
      }
    }

    const revealDelayMs = playbackSpeed === 'instant' ? 0 : playbackSpeed === '2x' ? 600 : 950;
    const immediateRevealIds: string[] = [];

    for (const offer of run.shopOffers) {
      if (seenShopOfferIdsRef.current.has(offer.offerId)) continue;
      seenShopOfferIdsRef.current.add(offer.offerId);

      const edition: CardEdition =
        offer.kind === 'joker'
          ? offer.edition ?? 'base'
          : offer.kind === 'playing_card'
          ? getPlayingCardEdition(offer.card)
          : 'base';

      if (edition === 'base' || offer.sold || revealDelayMs === 0) {
        immediateRevealIds.push(offer.offerId);
      } else {
        const t = window.setTimeout(() => {
          setRevealedShopOfferIds((prev) =>
            prev.includes(offer.offerId) ? prev : [...prev, offer.offerId]
          );
          setPulsingShopOfferId(offer.offerId);
          soundEngine.playBalatroEdition(edition);
          const clearPulse = window.setTimeout(() => {
            setPulsingShopOfferId((curr) => (curr === offer.offerId ? null : curr));
          }, 650);
          shopEditionTimersRef.current.push(clearPulse);
        }, revealDelayMs);
        shopEditionTimersRef.current.push(t);
      }
    }

    if (immediateRevealIds.length > 0) {
      setRevealedShopOfferIds((prev) => {
        const next = new Set(prev);
        immediateRevealIds.forEach((id) => next.add(id));
        return Array.from(next);
      });
    }
  }, [run.phase, run.shopOffers, playbackSpeed]);

  // Preload DAGlatro sound assets + edition OGGs on mount
  useEffect(() => {
    soundEngine.preloadDaglatroSounds();
    soundEngine.preloadTradeSounds();
    return () => {
      if (editionAnimTimerRef.current !== null) window.clearTimeout(editionAnimTimerRef.current);
      if (nopeAnimTimerRef.current !== null) window.clearTimeout(nopeAnimTimerRef.current);
      if (discardTimerRef.current !== null) window.clearTimeout(discardTimerRef.current);
      if (playSlideTimerRef.current !== null) window.clearTimeout(playSlideTimerRef.current);
      if (newlyDrawnTimerRef.current !== null) window.clearTimeout(newlyDrawnTimerRef.current);
      shopEditionTimersRef.current.forEach((t) => window.clearTimeout(t));
      phaseTransitionTimersRef.current.forEach((t) => window.clearTimeout(t));
      skipDustTimersRef.current.forEach((t) => window.clearTimeout(t));
      dealTimersRef.current.forEach((t) => window.clearTimeout(t));
      assemblyTimersRef.current.forEach((t) => window.clearTimeout(t));
      tarotFxTimersRef.current.forEach((t) => window.clearTimeout(t));
      retireTimersRef.current.forEach((t) => window.clearTimeout(t));
      if (boosterCloseTimerRef.current !== null) window.clearTimeout(boosterCloseTimerRef.current);
      if (handPanelTimerRef.current !== null) window.clearTimeout(handPanelTimerRef.current);
      soundEngine.stopDaglatroFireLoop();
    };
  }, []);

  // Measure Joker tray width for single-row dynamic overlap
  useEffect(() => {
    const el = jokersBarRef.current;
    if (!el) return;
    const measure = () => {
      setJokersBarWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [run.jokers.length]);

  // Cancel armed right-click Joker or Consumable sell confirmation on outside left-click, Escape, or playback
  useEffect(() => {
    if (!confirmSellJokerId && !confirmSellConsumableId) return;
    if (scoringPlayback) {
      setConfirmSellJokerId(null);
      setConfirmSellConsumableId(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 2) {
        setConfirmSellJokerId(null);
        setConfirmSellConsumableId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmSellJokerId(null);
        setConfirmSellConsumableId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [confirmSellJokerId, confirmSellConsumableId, scoringPlayback]);

  // Sync persistence
  useEffect(() => {
    saveDaglatroProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveDaglatroRun(boosterClosingFinalRun ?? run);
  }, [run, boosterClosingFinalRun]);

  // Clear floating tooltip on phase switches, scrolling, or Escape
  useEffect(() => {
    setHoveredTooltip(null);
  }, [run.phase]);

  useEffect(() => {
    if (!hoveredTooltip) return;
    const clearTooltip = () => setHoveredTooltip(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHoveredTooltip(null);
    };
    window.addEventListener('scroll', clearTooltip, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', clearTooltip, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [hoveredTooltip]);

  const openHoverTooltip = useCallback(
    (key: string, target: HoveredTooltipTarget, el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      setHoveredTooltip({
        key,
        target,
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      });
    },
    []
  );

  const closeHoverTooltip = useCallback((key: string) => {
    setHoveredTooltip((prev) => (prev?.key === key ? null : prev));
  }, []);

  // Keep Cerulean Bell forced card selected while in playing phase, prune pack selection & armed consumables cleanly
  useEffect(() => {
    if (run.phase !== 'booster_open') {
      setPackSelectedCardIds([]);
      setPendingTearPackId(null);
      setPackHandSortMode(null);
      setPackHandDrag(null);
    } else {
      const validPackIds = new Set((run.openedBooster?.packHand ?? []).map((c) => c.id));
      setPackSelectedCardIds((prev) => {
        const next = prev.filter((id) => validPackIds.has(id));
        return next.length === prev.length ? prev : next;
      });
    }

    if (
      (run.phase !== 'playing' && run.phase !== 'booster_open') ||
      (armedConsumableId && !run.consumables.some((c) => c.instanceId === armedConsumableId))
    ) {
      setArmedConsumableId(null);
    }

    if (run.phase !== 'playing') {
      setSelectedCardIds([]);
      return;
    }
    const validIds = new Set(run.hand.map((c) => c.id));
    setSelectedCardIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      if (run.forcedCardId && validIds.has(run.forcedCardId) && !next.includes(run.forcedCardId)) {
        return [run.forcedCardId, ...next].slice(0, 5);
      }
      return next;
    });
  }, [run.phase, run.hand, run.forcedCardId, run.openedBooster?.packHand, run.consumables, armedConsumableId]);

  const commitRunOutcomeStats = useCallback(
    (nextRun: DaglatroRunState) => {
      const isRunEnded = nextRun.phase === 'victory' || nextRun.phase === 'game_over';
      const playedDeckId: DaglatroDeckId = nextRun.deckId ?? 'standard';
      const playedStakeId: StakeId = nextRun.stakeId ?? 'white';

      const curProfile = profileRef.current;
      let nextDeckWinsSnapshot = curProfile.deckWins;
      if (nextRun.phase === 'victory') {
        const prevList = curProfile.deckWins?.[playedDeckId] ?? [];
        if (!prevList.includes(playedStakeId)) {
          nextDeckWinsSnapshot = {
            ...(curProfile.deckWins ?? {}),
            [playedDeckId]: [...prevList, playedStakeId],
          };
        }
      }

      if (isRunEnded) {
        const newUnlocks = computeNewUnlocksBetween(
          runStartUnlockCtxRef.current,
          {
            discoveredCount: totalDiscoveredCount,
            deckWins: nextDeckWinsSnapshot,
          },
          playedDeckId
        );
        if (newUnlocks.length > 0) {
          setRunEndUnlocks(newUnlocks);
          setUnlockToastVisible(true);
          runStartUnlockCtxRef.current = {
            discoveredCount: totalDiscoveredCount,
            deckWins: nextDeckWinsSnapshot,
          };
        }
      }

      setProfile((prev) => {
        const nextBest = Math.max(prev.bestScore, nextRun.bestHandScore);
        const nextHighestAnte = Math.max(prev.highestAnte, nextRun.ante);
        const wonDelta = nextRun.phase === 'victory' ? 1 : 0;
        const playedDelta = isRunEnded ? 1 : 0;

        let nextDeckWins = prev.deckWins;
        let nextHighestStakeWon = prev.highestStakeWon ?? 0;
        if (nextRun.phase === 'victory') {
          const prevList = prev.deckWins?.[playedDeckId] ?? [];
          if (!prevList.includes(playedStakeId)) {
            nextDeckWins = {
              ...(prev.deckWins ?? {}),
              [playedDeckId]: [...prevList, playedStakeId],
            };
          }
          nextHighestStakeWon = Math.max(nextHighestStakeWon, getStakeOrder(playedStakeId));
        }

        if (
          nextBest === prev.bestScore &&
          nextHighestAnte === prev.highestAnte &&
          wonDelta === 0 &&
          playedDelta === 0 &&
          nextDeckWins === prev.deckWins &&
          nextHighestStakeWon === (prev.highestStakeWon ?? 0)
        ) {
          return prev;
        }
        return {
          ...prev,
          bestScore: nextBest,
          highestAnte: nextHighestAnte,
          runsWon: prev.runsWon + wonDelta,
          runsPlayed: prev.runsPlayed + playedDelta,
          deckWins: nextDeckWins,
          highestStakeWon: nextHighestStakeWon,
        };
      });
    },
    [totalDiscoveredCount]
  );

  const applyActiveHandSort = useCallback(
    (nextRun: DaglatroRunState, mode: 'rank' | 'suit' | null = handSortMode): DaglatroRunState => {
      if (!mode || nextRun.hand.length <= 1) return nextRun;
      return sortHand(nextRun, mode);
    },
    [handSortMode]
  );

  const applyActivePackHandSort = useCallback(
    (nextRun: DaglatroRunState, mode: 'rank' | 'suit' | null = packHandSortMode): DaglatroRunState => {
      if (!mode || !nextRun.openedBooster?.packHand || nextRun.openedBooster.packHand.length <= 1) {
        return nextRun;
      }
      return sortPackHand(nextRun, mode);
    },
    [packHandSortMode]
  );

  const commitFinalBlindEnd = useCallback(
    (finalRun: DaglatroRunState) => {
      setRetiringHand(null);
      setRun(finalRun);
      setSelectedCardIds([]);
      commitRunOutcomeStats(finalRun);
      if (finalRun.phase === 'cash_out' || finalRun.phase === 'victory') {
        soundEngine.playDaglatroBlindClear();
      }
      if (finalRun.phase === 'cash_out') {
        triggerPhaseTransition('cashout_sweep');
      }
    },
    [commitRunOutcomeStats, triggerPhaseTransition]
  );

  const beginBlindWinRetirementOrCommit = useCallback(
    (finalRun: DaglatroRunState) => {
      retireTimersRef.current.forEach((t) => window.clearTimeout(t));
      retireTimersRef.current = [];

      const prefersReduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
          document.documentElement.classList.contains('sw-render-mode'));

      const isWinPhase = finalRun.phase === 'cash_out' || finalRun.phase === 'victory';
      if (
        !isWinPhase ||
        playbackSpeed === 'instant' ||
        prefersReduced ||
        finalRun.hand.length === 0
      ) {
        commitFinalBlindEnd(finalRun);
        return;
      }

      const staggerMs = playbackSpeed === '2x' ? 42 : 76;
      const cardsToRetire = finalRun.hand;
      // Keep bottom hand tray mounted briefly while remaining cards retire one by one
      setRun({ ...finalRun, phase: 'playing' });
      setSelectedCardIds([]);
      setRetiringHand({ cards: cardsToRetire, staggerMs });

      cardsToRetire.forEach((_, idx) => {
        const audioTimer = window.setTimeout(() => {
          soundEngine.playDaglatroCardRetire(idx);
        }, idx * staggerMs);
        retireTimersRef.current.push(audioTimer);
      });

      const doneDelay = (cardsToRetire.length - 1) * staggerMs + 310;
      const finishTimer = window.setTimeout(() => {
        retireTimersRef.current = [];
        commitFinalBlindEnd(finalRun);
      }, doneDelay);
      retireTimersRef.current.push(finishTimer);
    },
    [commitFinalBlindEnd, playbackSpeed]
  );

  // Scoring animation stepper
  const finishPlaybackNow = useCallback(
    (playback: ScoringPlaybackState) => {
      if (playSlideTimerRef.current !== null) {
        window.clearTimeout(playSlideTimerRef.current);
        playSlideTimerRef.current = null;
      }
      if (playback.destroyedCards && playback.destroyedCards.length > 0) {
        const rects = {
          ...captureCardRects(handCardElMapRef.current),
          ...captureCardRects(centerCardElMapRef.current),
        };
        triggerDestroyedCardsVisual(playback.destroyedCards, rects);
      }
      const finalRun = applyActiveHandSort(playback.nextRun);
      suppressNextJokerDiffRef.current = true;
      setScoringPlayback(null);
      beginBlindWinRetirementOrCommit(finalRun);
    },
    [
      applyActiveHandSort,
      beginBlindWinRetirementOrCommit,
      captureCardRects,
      triggerDestroyedCardsVisual,
    ]
  );

  // Slide-to-center FLIP flight when playing a hand
  useLayoutEffect(() => {
    if (!scoringPlayback?.isSlidingIn) return;
    const slideMs = playbackSpeed === '2x' ? 190 : 320;
    const startRects = scoringPlayback.startRects ?? {};
    const animations: Animation[] = [];

    for (const card of scoringPlayback.playedCards) {
      const start = startRects[card.id];
      const targetEl = centerCardElMapRef.current.get(card.id);
      const flyEl = playFlightElMapRef.current.get(card.id);
      if (!start || !targetEl || !flyEl) continue;
      const end = targetEl.getBoundingClientRect();
      const dx = end.left - start.left;
      const dy = end.top - start.top;
      const scaleX = start.width > 0 && end.width > 0 ? end.width / start.width : 1;
      if (typeof flyEl.animate === 'function') {
        const anim = flyEl.animate(
          [
            { transform: 'translate3d(0px, 0px, 0) scale(1)' },
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX.toFixed(3)})` },
          ],
          {
            duration: slideMs,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards',
          }
        );
        animations.push(anim);
      } else {
        flyEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX.toFixed(3)})`;
      }
    }

    if (playSlideTimerRef.current !== null) {
      window.clearTimeout(playSlideTimerRef.current);
    }
    playSlideTimerRef.current = window.setTimeout(() => {
      playSlideTimerRef.current = null;
      setScoringPlayback((prev) => (prev ? { ...prev, isSlidingIn: false } : null));
    }, slideMs);

    return () => {
      animations.forEach((a) => {
        try {
          a.cancel();
        } catch {
          // ignore
        }
      });
      if (playSlideTimerRef.current !== null) {
        window.clearTimeout(playSlideTimerRef.current);
        playSlideTimerRef.current = null;
      }
    };
  }, [scoringPlayback?.isSlidingIn, scoringPlayback?.playedCards, scoringPlayback?.startRects, playbackSpeed]);

  useEffect(() => {
    if (!scoringPlayback || scoringPlayback.isSlidingIn) return;
    const stepDelay = playbackSpeed === '2x' ? 190 : 380;
    const currEvent = scoringPlayback.events[scoringPlayback.stepIndex];
    if (!currEvent) {
      const doneTimer = window.setTimeout(() => {
        finishPlaybackNow(scoringPlayback);
      }, stepDelay);
      return () => window.clearTimeout(doneTimer);
    }

    if (currEvent.editionTrigger) {
      soundEngine.playBalatroEdition(currEvent.editionTrigger);
      if (currEvent.tone === 'money') {
        soundEngine.playDaglatroCashOut();
      }
    } else {
      const cue = getDaglatroScoringStepAudio(scoringPlayback.events, scoringPlayback.stepIndex);
      if (cue.kind === 'chips') {
        soundEngine.playDaglatroChipBlip(cue.streakIndex, cue.channelTotal);
      } else if (cue.kind === 'mult') {
        soundEngine.playDaglatroMultHit(cue.isXMult, cue.streakIndex);
      } else if (cue.kind === 'money') {
        soundEngine.playDaglatroCashOut();
      }
    }

    const timer = window.setTimeout(() => {
      setScoringPlayback((prev) => {
        if (!prev) return null;
        if (prev.stepIndex + 1 >= prev.events.length) {
          return { ...prev, stepIndex: prev.events.length };
        }
        return { ...prev, stepIndex: prev.stepIndex + 1 };
      });
    }, stepDelay);

    return () => window.clearTimeout(timer);
  }, [scoringPlayback, playbackSpeed, finishPlaybackNow]);

  const orderedSelectedIds = useMemo(() => {
    const sel = new Set(selectedCardIds);
    return run.hand.filter((c) => sel.has(c.id)).map((c) => c.id);
  }, [run.hand, selectedCardIds]);

  const orderedPackSelectedIds = useMemo(() => {
    const packHand = run.openedBooster?.packHand;
    if (!packHand || packHand.length === 0) return [];
    const sel = new Set(packSelectedCardIds);
    return packHand.filter((c) => sel.has(c.id)).map((c) => c.id);
  }, [run.openedBooster?.packHand, packSelectedCardIds]);

  const handPreview = useMemo(
    () => previewSelectedHand(run, orderedSelectedIds),
    [run, orderedSelectedIds]
  );

  const blindInfo = useMemo(() => getBlindPreview(run), [run]);
  const activeBoss = useMemo(() => getActiveBossSpec(run), [run]);
  const upcomingAnteBoss = useMemo(
    () => getActiveBossSpec({ ante: run.ante, blindType: 'boss', anteBosses: run.anteBosses }),
    [run.ante, run.anteBosses]
  );
  const bossRerollState = useMemo(() => getBossRerollAvailability(run), [run]);
  const hasBossRerollVoucher =
    hasVoucher(run, 'directors-cut') || hasVoucher(run, 'retcon');

  const activePlaybackEvent = useMemo(() => {
    if (!scoringPlayback || scoringPlayback.isSlidingIn) return null;
    if (scoringPlayback.stepIndex >= scoringPlayback.events.length) {
      return scoringPlayback.events[scoringPlayback.events.length - 1] ?? null;
    }
    return scoringPlayback.events[scoringPlayback.stepIndex] ?? null;
  }, [scoringPlayback]);

  const displayedChips = activePlaybackEvent
    ? activePlaybackEvent.chipsAfter
    : orderedSelectedIds.length > 0
    ? handPreview.displayChips
    : 0;
  const displayedMult = activePlaybackEvent
    ? activePlaybackEvent.multAfter
    : orderedSelectedIds.length > 0
    ? handPreview.displayMult
    : 0;

  const projectedScoreForFire = useMemo(() => {
    if (run.targetScore <= 0) return 0;
    if (scoringPlayback) {
      return computePlaybackFireScore(
        Boolean(scoringPlayback.isSlidingIn),
        scoringPlayback.baseChips,
        scoringPlayback.baseMult,
        scoringPlayback.events,
        scoringPlayback.stepIndex,
        scoringPlayback.handScore
      );
    }
    if (
      run.phase === 'playing' &&
      !discardingFlight &&
      !retiringHand &&
      orderedSelectedIds.length > 0
    ) {
      return computeSelectionFireScore(handPreview.displayChips, handPreview.displayMult);
    }
    return 0;
  }, [
    run.targetScore,
    run.phase,
    scoringPlayback,
    discardingFlight,
    retiringHand,
    orderedSelectedIds.length,
    handPreview.displayChips,
    handPreview.displayMult,
  ]);

  const scoreFireMetrics = useMemo(
    () => getScoreFireMetrics(projectedScoreForFire, run.targetScore),
    [projectedScoreForFire, run.targetScore]
  );
  const isScoreFireActive = scoreFireMetrics.active;

  useEffect(() => {
    if (scoreFireMetrics.active) {
      soundEngine.startDaglatroFireLoop(scoreFireMetrics.intensity);
    } else {
      soundEngine.stopDaglatroFireLoop();
    }
  }, [scoreFireMetrics.active, scoreFireMetrics.intensity]);

  // Cash-Out animated line-by-line reveal & Total particle celebration
  useEffect(() => {
    if (scoringPlayback || run.phase !== 'cash_out' || !run.cashOut) {
      setCashOutRevealStep(0);
      setCashOutAnimDone(false);
      setCashOutDisplayTotal(0);
      return;
    }

    const totalEarned = run.cashOut.totalEarned;
    const hasBaseCoinsLine = run.cashOut.baseCoinsEarned > 0 ? 1 : 0;
    const totalStep = 3 + hasBaseCoinsLine + run.cashOut.jokerPayouts.length;

    if (playbackSpeed === 'instant') {
      setCashOutRevealStep(totalStep + 1);
      setCashOutAnimDone(true);
      setCashOutDisplayTotal(totalEarned);
      return;
    }

    setCashOutRevealStep(0);
    setCashOutAnimDone(false);
    setCashOutDisplayTotal(0);

    const stepMs = playbackSpeed === '2x' ? 185 : 370;
    const timers: number[] = [];
    let rafId: number | null = null;

    for (let s = 1; s <= totalStep; s++) {
      timers.push(
        window.setTimeout(() => {
          setCashOutRevealStep(s);
          soundEngine.playDaglatroCashOutStep(s - 1);
        }, s * stepMs)
      );
    }

    timers.push(
      window.setTimeout(() => {
        setCashOutRevealStep(totalStep + 1);
        setCashOutAnimDone(true);
        soundEngine.playDaglatroCashOutTotal();
        const countDur = playbackSpeed === '2x' ? 220 : 420;
        const startTs = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - startTs) / countDur);
          const eased = 1 - Math.pow(1 - p, 3);
          setCashOutDisplayTotal(Math.round(totalEarned * eased));
          if (p < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            setCashOutDisplayTotal(totalEarned);
          }
        };
        rafId = window.requestAnimationFrame(tick);
      }, (totalStep + 1) * stepMs)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [run.phase, run.cashOut, scoringPlayback, playbackSpeed]);

  const displayedHandTitle = scoringPlayback
    ? scoringPlayback.nextRun.lastPlayedHandName ?? 'Mano'
    : orderedSelectedIds.length > 0
    ? `${handPreview.handName} (Nv.${handPreview.level})`
    : 'Selecciona hasta 5 cartas';

  // Measure Blue Chips & Red Mult boxes relative to scoreboard for exact horizontal & vertical fire alignment
  useEffect(() => {
    const boardEl = scoreboardRef.current;
    const chipsEl = chipsBoxRef.current;
    const multEl = multBoxRef.current;
    if (!boardEl || !chipsEl || !multEl) return;

    const measureZones = () => {
      const bRect = boardEl.getBoundingClientRect();
      if (bRect.width <= 0) return;
      const cRect = chipsEl.getBoundingClientRect();
      const mRect = multEl.getBoundingClientRect();
      const clampFrac = (v: number) => Math.max(0.01, Math.min(0.99, v));
      const boxesTopPx = Math.max(20, Math.round(Math.min(cRect.top, mRect.top) - bRect.top));
      setScoreFireZones((prev) => {
        const nextChipsLeft = clampFrac((cRect.left - bRect.left) / bRect.width);
        const nextChipsRight = clampFrac((cRect.right - bRect.left) / bRect.width);
        const nextMultLeft = clampFrac((mRect.left - bRect.left) / bRect.width);
        const nextMultRight = clampFrac((mRect.right - bRect.left) / bRect.width);
        if (
          Math.abs(prev.chips.leftFrac - nextChipsLeft) < 0.002 &&
          Math.abs(prev.chips.rightFrac - nextChipsRight) < 0.002 &&
          Math.abs(prev.mult.leftFrac - nextMultLeft) < 0.002 &&
          Math.abs(prev.mult.rightFrac - nextMultRight) < 0.002 &&
          prev.boxesTopPx === boxesTopPx
        ) {
          return prev;
        }
        return {
          chips: { leftFrac: nextChipsLeft, rightFrac: nextChipsRight },
          mult: { leftFrac: nextMultLeft, rightFrac: nextMultRight },
          boxesTopPx,
        };
      });
    };

    measureZones();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measureZones);
    ro.observe(boardEl);
    ro.observe(chipsEl);
    return () => ro.disconnect();
  }, [isScoreFireActive, displayedHandTitle, handPreview.blockedReason]);

  const progressPct = Math.min(
    100,
    run.targetScore > 0 ? Math.round((run.roundScore / run.targetScore) * 100) : 0
  );

  const toggleSelectCard = (cardId: string) => {
    if (suppressNextCardClickRef.current) {
      suppressNextCardClickRef.current = false;
      return;
    }
    if (scoringPlayback || discardingFlight || retiringHand || run.phase !== 'playing') return;
    if (cardId === run.forcedCardId && selectedCardIds.includes(cardId)) {
      soundEngine.playUiSwitch('tab');
      return;
    }
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) {
        soundEngine.playDaglatroCardSelect(false);
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 5) return prev;
      soundEngine.playDaglatroCardSelect(true);
      return [...prev, cardId];
    });
  };

  const handleRerollBossBlind = useCallback(() => {
    const res = rerollBossBlindWithVoucher(run);
    if (res.ok) {
      soundEngine.playUiSwitch('confirm');
      setRun(res.run);
      setSelectedCardIds(res.run.forcedCardId ? [res.run.forcedCardId] : []);
    } else {
      soundEngine.playUiSwitch('tab');
      setRun((prev) => ({ ...prev, statusBanner: res.message }));
    }
  }, [run]);

  const handlePlayHand = () => {
    if (
      scoringPlayback ||
      discardingFlight ||
      retiringHand ||
      run.phase !== 'playing' ||
      orderedSelectedIds.length === 0 ||
      run.handsLeft <= 0
    ) {
      return;
    }
    const startRects: Record<string, CardRectSnapshot> = {};
    for (const id of orderedSelectedIds) {
      const el = handCardElMapRef.current.get(id);
      if (el) {
        const r = el.getBoundingClientRect();
        startRects[id] = { left: r.left, top: r.top - 14, width: r.width, height: r.height };
      }
    }

    soundEngine.playDaglatroHandSlide();
    const snapshotCards = run.hand.filter((c) => orderedSelectedIds.includes(c.id));
    const res = playHand(run, orderedSelectedIds);
    if (playbackSpeed === 'instant' || res.events.length === 0) {
      if (res.destroyedCards && res.destroyedCards.length > 0) {
        const rects = captureCardRects(handCardElMapRef.current);
        triggerDestroyedCardsVisual(res.destroyedCards, rects);
      }
      const finalRun = applyActiveHandSort(res.run);
      if (finalRun.phase === 'cash_out' || finalRun.phase === 'victory') {
        beginBlindWinRetirementOrCommit(finalRun);
      } else {
        setRun(finalRun);
        setSelectedCardIds([]);
        commitRunOutcomeStats(finalRun);
        soundEngine.playDaglatroMultHit(false, 2);
      }
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setScoringPlayback({
      playedCards: snapshotCards,
      events: res.events,
      stepIndex: 0,
      handScore: res.handScore,
      baseChips: handPreview.displayChips,
      baseMult: handPreview.displayMult,
      nextRun: res.run,
      destroyedCards: res.destroyedCards,
      isSlidingIn: !prefersReduced && Object.keys(startRects).length > 0,
      startRects,
    });
  };

  const handleDiscard = () => {
    if (
      scoringPlayback ||
      discardingFlight ||
      retiringHand ||
      run.phase !== 'playing' ||
      orderedSelectedIds.length === 0 ||
      run.discardsLeft <= 0
    ) {
      return;
    }
    if (run.forcedCardId && orderedSelectedIds.includes(run.forcedCardId)) {
      const blocked = discardCards(run, orderedSelectedIds);
      soundEngine.playUiSwitch('tab');
      setRun(blocked);
      return;
    }

    soundEngine.playDaglatroDiscardSlide();
    const discardRes = discardCardsWithFeedback(run, orderedSelectedIds);
    const next = applyActiveHandSort(discardRes.run);
    if (discardRes.triggers.length > 0) {
      suppressNextJokerDiffRef.current = true;
      triggerJokerFeedbacks(discardRes.triggers);
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const items: DiscardingFlightItem[] = [];
    const mid = (orderedSelectedIds.length - 1) / 2;
    orderedSelectedIds.forEach((id, idx) => {
      const card = run.hand.find((c) => c.id === id);
      const el = handCardElMapRef.current.get(id);
      if (card && el) {
        const r = el.getBoundingClientRect();
        const offset = idx - mid;
        items.push({
          card,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
          driftX: offset * 14,
          rotDeg: offset * 5,
        });
      }
    });

    if (prefersReduced || items.length === 0) {
      setRun(next);
      setSelectedCardIds(next.forcedCardId ? [next.forcedCardId] : []);
      return;
    }

    setDiscardingFlight({ items, active: false });
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setDiscardingFlight((prev) => (prev ? { ...prev, active: true } : null));
      });
    });

    if (discardTimerRef.current !== null) {
      window.clearTimeout(discardTimerRef.current);
    }
    discardTimerRef.current = window.setTimeout(() => {
      discardTimerRef.current = null;
      setDiscardingFlight(null);
      setRun(next);
      setSelectedCardIds(next.forcedCardId ? [next.forcedCardId] : []);
    }, 330);
  };

  // Single-row Joker overlap calculation
  const jokerSlotCardWidth = isCompactLandscape ? 60 : 108;
  const jokerOverlapMarginLeft = useMemo(() => {
    const count = run.jokers.length;
    if (count <= 1) return 0;
    const defaultGap = isCompactLandscape ? 6 : 10;
    const needed = count * jokerSlotCardWidth + (count - 1) * defaultGap;
    if (jokersBarWidth <= 0 || needed <= jokersBarWidth) return defaultGap;
    return Math.max(
      -(jokerSlotCardWidth - 36),
      Math.floor((jokersBarWidth - count * jokerSlotCardWidth) / Math.max(1, count - 1))
    );
  }, [run.jokers.length, jokersBarWidth, isCompactLandscape, jokerSlotCardWidth]);

  // Smooth pointer drag-to-reorder for Hand Cards (7px threshold preserves click selection)
  const startHandCardPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    cardId: string,
    index: number
  ) => {
    if (
      e.button !== 0 ||
      scoringPlayback ||
      discardingFlight ||
      retiringHand ||
      run.phase !== 'playing'
    )
      return;
    if (run.hand.length <= 1) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = handCardElMapRef.current.get(cardId)?.getBoundingClientRect();
    const stepPx = Math.max(40, (rect?.width ?? (isCompactLandscape ? 54 : 84)) + 8);
    let dragging = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        dragging = true;
        suppressNextCardClickRef.current = true;
        setHoveredTooltip(null);
      }
      const deltaSlots = Math.round(dx / stepPx);
      const targetIndex = Math.max(0, Math.min(run.hand.length - 1, index + deltaSlots));
      setHandDrag({
        activeId: cardId,
        fromIndex: index,
        targetIndex,
        dx,
        dy,
        stepPx,
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (dragging) {
        const dx = ev.clientX - startX;
        const deltaSlots = Math.round(dx / stepPx);
        const targetIndex = Math.max(0, Math.min(run.hand.length - 1, index + deltaSlots));
        setHandDrag(null);
        if (targetIndex !== index) {
          const ids = run.hand.map((c) => c.id);
          ids.splice(index, 1);
          ids.splice(targetIndex, 0, cardId);
          soundEngine.playCardSlide(0.7);
          setHandSortMode(null);
          setRun((prev) => reorderHandCards(prev, ids));
        }
        window.setTimeout(() => {
          suppressNextCardClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const toggleSelectPackCard = (cardId: string) => {
    if (suppressNextPackCardClickRef.current) {
      suppressNextPackCardClickRef.current = false;
      return;
    }
    if (
      scoringPlayback ||
      retiringHand ||
      boosterClosingRef.current ||
      isBoosterLocked ||
      pendingTearPackId ||
      run.phase !== 'booster_open'
    ) {
      return;
    }
    setPackSelectedCardIds((prev) => {
      if (prev.includes(cardId)) {
        soundEngine.playDaglatroCardSelect(false);
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 5) return prev;
      soundEngine.playDaglatroCardSelect(true);
      return [...prev, cardId];
    });
  };

  // Smooth pointer drag-to-reorder for Booster Pack Hand Cards (7px threshold preserves click selection)
  const startPackHandCardPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    cardId: string,
    index: number
  ) => {
    const packHand = run.openedBooster?.packHand;
    if (
      e.button !== 0 ||
      scoringPlayback ||
      retiringHand ||
      boosterClosingRef.current ||
      isBoosterLocked ||
      pendingTearPackId ||
      run.phase !== 'booster_open' ||
      !packHand ||
      packHand.length <= 1
    ) {
      return;
    }
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = packCardElMapRef.current.get(cardId)?.getBoundingClientRect();
    const stepPx = Math.max(40, (rect?.width ?? 76) + 8);
    let dragging = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        dragging = true;
        suppressNextPackCardClickRef.current = true;
        setHoveredTooltip(null);
      }
      const deltaSlots = Math.round(dx / stepPx);
      const targetIndex = Math.max(0, Math.min(packHand.length - 1, index + deltaSlots));
      setPackHandDrag({
        activeId: cardId,
        fromIndex: index,
        targetIndex,
        dx,
        dy,
        stepPx,
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (dragging) {
        const dx = ev.clientX - startX;
        const deltaSlots = Math.round(dx / stepPx);
        const targetIndex = Math.max(0, Math.min(packHand.length - 1, index + deltaSlots));
        setPackHandDrag(null);
        if (targetIndex !== index) {
          const ids = packHand.map((c) => c.id);
          ids.splice(index, 1);
          ids.splice(targetIndex, 0, cardId);
          soundEngine.playCardSlide(0.7);
          setPackHandSortMode(null);
          setRun((prev) => reorderPackHandCards(prev, ids));
        }
        window.setTimeout(() => {
          suppressNextPackCardClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Smooth pointer drag-to-reorder for Equipped Jokers (7px threshold keeps right-click sell crisp)
  const startJokerPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    instanceId: string,
    index: number
  ) => {
    if (e.button !== 0 || scoringPlayback || retiringHand) return;
    if (run.jokers.length <= 1) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const stepPx = Math.max(36, jokerSlotCardWidth + jokerOverlapMarginLeft);
    let dragging = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        dragging = true;
        setHoveredTooltip(null);
        setConfirmSellJokerId(null);
      }
      const deltaSlots = Math.round(dx / stepPx);
      const targetIndex = Math.max(0, Math.min(run.jokers.length - 1, index + deltaSlots));
      setJokerDrag({
        activeId: instanceId,
        fromIndex: index,
        targetIndex,
        dx,
        dy,
        stepPx,
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (dragging) {
        const dx = ev.clientX - startX;
        const deltaSlots = Math.round(dx / stepPx);
        const targetIndex = Math.max(0, Math.min(run.jokers.length - 1, index + deltaSlots));
        setJokerDrag(null);
        if (targetIndex !== index) {
          const ids = run.jokers.map((j) => j.instanceId);
          ids.splice(index, 1);
          ids.splice(targetIndex, 0, instanceId);
          soundEngine.playCardSlide(0.7);
          setRun((prev) => reorderJokers(prev, ids));
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleToggleSort = (mode: 'rank' | 'suit') => {
    if (scoringPlayback || retiringHand) return;
    soundEngine.playCardSlide(0.55);
    if (handSortMode === mode) {
      setHandSortMode(null);
      return;
    }
    setHandSortMode(mode);
    setRun((prev) => sortHand(prev, mode));
  };

  const handleTogglePackSort = (mode: 'rank' | 'suit') => {
    if (
      scoringPlayback ||
      retiringHand ||
      boosterClosingRef.current ||
      isBoosterLocked ||
      pendingTearPackId
    ) {
      return;
    }
    soundEngine.playCardSlide(0.55);
    if (packHandSortMode === mode) {
      setPackHandSortMode(null);
      return;
    }
    setPackHandSortMode(mode);
    setRun((prev) => sortPackHand(prev, mode));
  };

  const commitFinalBoosterState = useCallback(
    (finalRun: DaglatroRunState) => {
      if (finalRun.phase === 'booster_open' && finalRun.openedBooster) {
        boosterClosingRef.current = false;
        setBoosterClosingFinalRun(null);
        setPackHandSortMode(null);
        setPendingTearPackId(finalRun.openedBooster.packId);
        setRun(finalRun);
      } else {
        boosterClosingRef.current = true;
        setBoosterClosingFinalRun(finalRun);
        triggerPhaseTransition('booster_exit', () => {
          setRun(finalRun);
          setBoosterClosingFinalRun(null);
          boosterClosingRef.current = false;
        });
      }
    },
    [triggerPhaseTransition]
  );

  const settleBoosterPickResult = useCallback(
    (
      finalRun: DaglatroRunState,
      closingBoosterSnapshot: DaglatroRunState['openedBooster'] | undefined,
      hasVisualFx: boolean
    ) => {
      if (boosterCloseTimerRef.current !== null) {
        window.clearTimeout(boosterCloseTimerRef.current);
        boosterCloseTimerRef.current = null;
      }

      if (!closingBoosterSnapshot) {
        setRun(applyActivePackHandSort(finalRun));
        return;
      }

      boosterClosingRef.current = true;

      const prefersReduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
          document.documentElement.classList.contains('sw-render-mode'));

      if (playbackSpeed === 'instant' || prefersReduced) {
        commitFinalBoosterState(finalRun);
        return;
      }

      const settleDelayMs = hasVisualFx
        ? playbackSpeed === '2x'
          ? 460
          : 850
        : playbackSpeed === '2x'
        ? 220
        : 380;

      const previewRun = applyActivePackHandSort({
        ...finalRun,
        phase: 'booster_open',
        openedBooster: closingBoosterSnapshot,
      });

      setBoosterClosingFinalRun(finalRun);
      setRun(previewRun);
      boosterCloseTimerRef.current = window.setTimeout(() => {
        boosterCloseTimerRef.current = null;
        commitFinalBoosterState(finalRun);
      }, settleDelayMs);
    },
    [applyActivePackHandSort, commitFinalBoosterState, playbackSpeed]
  );

  const handleUseConsumable = (item: ConsumableInstance) => {
    if (
      scoringPlayback ||
      retiringHand ||
      boosterClosingRef.current ||
      isBoosterLocked ||
      pendingTearPackId
    ) {
      return;
    }
    const isBoosterContext = run.phase === 'booster_open';
    const activeSelectedIds = isBoosterContext ? orderedPackSelectedIds : orderedSelectedIds;

    if (item.kind === 'tarot' || item.kind === 'spectral') {
      const spec =
        item.kind === 'tarot' ? TAROT_MAP[item.tarotId] : SPECTRAL_MAP[item.spectralId];
      if (spec.maxSelect > 0) {
        if (isBoosterContext && !(run.openedBooster?.packHand && run.openedBooster.packHand.length > 0)) {
          soundEngine.playUiSwitch('tab');
          setRun((prev) => ({
            ...prev,
            statusBanner: 'Este sobre no tiene mano de cartas para seleccionar.',
          }));
          return;
        }
        if (
          activeSelectedIds.length < spec.minSelect ||
          activeSelectedIds.length > spec.maxSelect
        ) {
          setArmedConsumableId(item.instanceId);
          soundEngine.playUiSwitch('tab');
          return;
        }
      }
    }
    const cardRects = captureCardRects(
      isBoosterContext ? packCardElMapRef.current : handCardElMapRef.current
    );
    const res = useConsumableFromSlot(
      run,
      item.instanceId,
      activeSelectedIds,
      Math.random,
      unlockedJokerIds,
      unlockedFateUbwIds
    );
    if (res.ok) {
      const handledWheel = handleWheelResultFeedback(res.wheelResult);
      const hasTargetedFx = Boolean(
        res.effect &&
          (res.effect.destroyedCards.length > 0 ||
            res.effect.moneyDelta !== 0 ||
            res.effect.suitChangedCardIds.length > 0 ||
            res.effect.rankChangedCardIds.length > 0 ||
            res.effect.enhancedCardIds.length > 0 ||
            res.effect.sealedCardIds.length > 0 ||
            res.effect.editionedCardIds.length > 0 ||
            res.effect.addedCardIds.length > 0 ||
            res.effect.targetJokerIds.length > 0)
      );
      if (!handledWheel && !hasTargetedFx) {
        soundEngine.playDaglatroConsumable();
      }
      triggerConsumableVisualEffect(res.effect, cardRects);
      setArmedConsumableId(null);
      if (isBoosterContext) {
        setRun(applyActivePackHandSort(res.run));
        setPackSelectedCardIds([]);
      } else {
        setRun(applyActiveHandSort(res.run));
        setSelectedCardIds([]);
      }
    } else {
      soundEngine.playUiSwitch('tab');
      setRun((prev) => ({ ...prev, statusBanner: res.message }));
    }
  };

  const startRunWithMode = (
    mode: DaglatroMode,
    deckId: DaglatroDeckId = 'standard',
    stakeId: StakeId = 'white'
  ) => {
    soundEngine.playUiSwitch('confirm');
    setRunEndUnlocks([]);
    setUnlockToastVisible(false);
    runStartUnlockCtxRef.current = {
      discoveredCount: totalDiscoveredCount,
      deckWins: profile.deckWins,
    };
    if (discardTimerRef.current !== null) {
      window.clearTimeout(discardTimerRef.current);
      discardTimerRef.current = null;
    }
    if (playSlideTimerRef.current !== null) {
      window.clearTimeout(playSlideTimerRef.current);
      playSlideTimerRef.current = null;
    }
    if (handPanelTimerRef.current !== null) {
      window.clearTimeout(handPanelTimerRef.current);
      handPanelTimerRef.current = null;
    }
    if (boosterCloseTimerRef.current !== null) {
      window.clearTimeout(boosterCloseTimerRef.current);
      boosterCloseTimerRef.current = null;
    }
    phaseTransitionTimersRef.current.forEach((t) => window.clearTimeout(t));
    phaseTransitionTimersRef.current = [];
    skipDustTimersRef.current.forEach((t) => window.clearTimeout(t));
    skipDustTimersRef.current = [];
    dealTimersRef.current.forEach((t) => window.clearTimeout(t));
    dealTimersRef.current = [];
    assemblyTimersRef.current.forEach((t) => window.clearTimeout(t));
    assemblyTimersRef.current = [];
    tarotFxTimersRef.current.forEach((t) => window.clearTimeout(t));
    tarotFxTimersRef.current = [];
    retireTimersRef.current.forEach((t) => window.clearTimeout(t));
    retireTimersRef.current = [];
    soundEngine.stopDaglatroFireLoop();
    setPhaseTransition(null);
    setDustingBlind(null);
    setHandDealState(null);
    setNewlyDrawnCardIds([]);
    setDiscardingFlight(null);
    setScoringPlayback(null);
    setRetiringHand(null);
    setDestroyedCardFX([]);
    setSuitFlipCardIds([]);
    setTarotMorphCardIds([]);
    setTarotJokerPulseIds([]);
    setMoneyPopDelta(null);
    setHandPanelEntering(false);
    setPendingTearPackId(null);
    boosterClosingRef.current = false;
    setBoosterClosingFinalRun(null);
    setPackHandSortMode(null);
    setSelectedCardIds([]);
    setPackSelectedCardIds([]);
    setArmedConsumableId(null);
    setHoveredTooltip(null);
    setConfirmSellJokerId(null);
    setConfirmSellConsumableId(null);
    setHandDrag(null);
    setPackHandDrag(null);
    setJokerDrag(null);
    setHasActiveRun(true);
    setModePickerOpen(false);
    lastCreditedCashOutRef.current = null;
    lastVictorySoundRunRef.current = null;

    const created = createNewRun(Math.random, mode, deckId, stakeId, [
      ...unlockedUmamusumeIds,
      ...unlockedWarframeIds,
      ...unlockedHonkaiIds,
      ...unlockedFateUbwIds,
    ]);
    setSkippedBlindsInAnte({ ante: created.ante, small: false, big: false });
    setRun(applyActiveHandSort(created));

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('sw-render-mode'));

    if (prefersReduced || playbackSpeed === 'instant') {
      setUiAssemblyStep(99);
      return;
    }

    // Staggered Endfield HUD & Table Assembly starting from the left Blind menu
    const stages: Array<{
      step: number;
      delayMs: number;
      sound: Parameters<typeof soundEngine.playDaglatroUiAssemble>[0];
    }> = [
      { step: 1, delayMs: 20, sound: 'header' },
      { step: 2, delayMs: 110, sound: 'blind_box' },
      { step: 3, delayMs: 205, sound: 'score_panel' },
      { step: 4, delayMs: 300, sound: 'counters' },
      { step: 5, delayMs: 385, sound: 'money' },
      { step: 6, delayMs: 475, sound: 'jokers' },
      { step: 7, delayMs: 565, sound: 'consumables' },
      { step: 8, delayMs: 655, sound: 'center_stage' },
    ];

    setUiAssemblyStep(0);
    for (const st of stages) {
      assemblyTimersRef.current.push(
        window.setTimeout(() => {
          setUiAssemblyStep(st.step);
          soundEngine.playDaglatroUiAssemble(st.sound);
        }, st.delayMs)
      );
    }
    assemblyTimersRef.current.push(
      window.setTimeout(() => {
        setUiAssemblyStep(99);
        assemblyTimersRef.current = [];
      }, 1050)
    );
  };

  const handleStartNewRun = () => {
    soundEngine.playUiSwitch('tab');
    setModePickerOpen(true);
  };

  const hoveredJokerData = useMemo(() => {
    const target = hoveredTooltip?.target;
    if (target?.kind !== 'equipped_joker') return null;
    return run.jokers.find((j) => j.instanceId === target.instanceId) ?? null;
  }, [run.jokers, hoveredTooltip]);

  const jokerSlotLimit = useMemo(
    () => getJokerSlotLimit(run.jokers, run.vouchers, run.deckId),
    [run.jokers, run.vouchers, run.deckId]
  );

  const consumableSlotLimit = useMemo(
    () => getEffectiveConsumableSlots(run),
    [run]
  );

  const armedConsumable = useMemo(
    () =>
      run.consumables.find(
        (c) => c.instanceId === armedConsumableId && (c.kind === 'tarot' || c.kind === 'spectral')
      ) ?? null,
    [run.consumables, armedConsumableId]
  );

  const discoveredPct = Math.round((unlockedJokerIds.length / JOKER_SPECS.length) * 100);
  const shopBigSkipTag =
    run.phase === 'shop' && run.blindType === 'small'
      ? getSkipTagForBlind(run, 'big')
      : null;
  const pendingTagCounts = useMemo(() => {
    const counts = new Map<SkipTagId, number>();
    for (const t of run.pendingTags) {
      counts.set(t.tagId, (counts.get(t.tagId) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([tagId, count]) => ({
      tagId,
      count,
      spec: SKIP_TAG_MAP[tagId],
    }));
  }, [run.pendingTags]);

  const getAsmCls = (step: number, dir: 'left' | 'top' | 'right' | 'bottom') => {
    if (uiAssemblyStep < step) return 'opacity-0 pointer-events-none';
    if (uiAssemblyStep <= 8) return `animate-daglatro-assemble-${dir}`;
    return '';
  };

  if (modePickerOpen) {
    return (
      <div className="w-full">
        <DaglatroModeScreen
          unlockedJokerCount={unlockedJokerIds.length}
          unlockedUmamusumeCount={unlockedUmamusumeIds.length}
          unlockedWarframeCount={unlockedWarframeIds.length}
          unlockedHonkaiCount={unlockedHonkaiIds.length}
          unlockedFateUbwCount={unlockedFateUbwIds.length}
          profile={profile}
          canCancel={hasActiveRun}
          onSelectMode={startRunWithMode}
          onCancel={() => setModePickerOpen(false)}
          onOpenCollection={() => {
            soundEngine.playUiSwitch('tab');
            setCollectionOpen(true);
          }}
          onOpenHelp={onOpenHelp}
          onReplayTutorial={onReplayTutorial}
        />
        {runInfoOpen && (
          <DaglatroRunInfoModal
            run={run}
            onClose={() => setRunInfoOpen(false)}
            onRerollBoss={handleRerollBossBlind}
          />
        )}
        {collectionOpen && (
          <DaglatroCollectionModal
            discoveredJokerIds={unlockedJokerIds}
            discoveredUmamusumeIds={unlockedUmamusumeIds}
            discoveredWarframeIds={unlockedWarframeIds}
            discoveredHonkaiIds={unlockedHonkaiIds}
            discoveredFateUbwIds={unlockedFateUbwIds}
            onClose={() => setCollectionOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="daglatro-landscape-shell flex flex-col lg:flex-row gap-2.5 lg:gap-3 items-stretch">
        {/* FIXED LEFT HUD PANEL + MUSIC BAR UNDERNEATH */}
        <aside className="daglatro-landscape-hud w-full lg:w-[272px] xl:w-[288px] shrink-0 flex flex-col gap-2">
          <ChamferPanel
            variant="dark"
            cut="md"
            showMarks
            className={uiAssemblyStep < 1 ? 'opacity-0 pointer-events-none' : 'transition-opacity duration-150'}
            innerClassName="daglatro-landscape-hud-panel p-3 space-y-2.5"
          >
            {/* Blind Header & Ante + Mode Badge */}
            <div className={`flex items-start justify-between gap-2 pb-2 border-b border-white/15 ${getAsmCls(1, 'left')}`}>
              <div className="flex items-center gap-2 min-w-0">
                <div className="daglatro-landscape-blind-icon w-10 h-10 shrink-0 bg-[#12161E] border border-white/15 flex items-center justify-center p-1">
                  <ResilientImage
                    src={blindInfo.iconUrl}
                    alt={blindInfo.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#FFE600]">
                      Ante {run.ante > 8 ? `${run.ante} ∞` : `${run.ante}/8`}
                    </span>
                    <DiamondPips filled={Math.min(8, run.ante)} total={8} tone="light" />
                    <span
                      data-testid="daglatro-active-mode-badge"
                      className={`px-1.5 py-0 text-[9px] font-mono-num font-bold border leading-tight ${
                        run.mode === 'folio'
                          ? 'bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] border-[#34D399]'
                          : 'bg-[#1A202C] text-white/90 border-white/25'
                      }`}
                    >
                      {run.mode === 'folio' ? 'Modo Folio' : 'Modo Normal'}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-bold text-white leading-tight truncate mt-0.5">
                    {blindInfo.name}
                  </h2>
                </div>
              </div>
              {onOpenHelp && (
                <button
                  type="button"
                  onClick={onOpenHelp}
                  className="p-1 border border-white/15 text-white/70 hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors shrink-0"
                  title="Guía de DAGlatro"
                  aria-label="Abrir ayuda de DAGlatro"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Blind Rule Description + Director's Cut / Retcon shortcut */}
            <div
              className={`daglatro-landscape-rule p-2 text-[11px] border leading-snug space-y-1.5 ${getAsmCls(2, 'left')}`}
              style={{
                borderColor: run.bossDisabled ? '#22C55E' : `${blindInfo.accentHex}88`,
                backgroundColor: '#121721',
              }}
            >
              {run.phase === 'blind_select' ? (
                <div className="space-y-1">
                  <p className="text-white/85">
                    Elige jugar la Ciega actual u omitirla (Small/Big) para cobrar su <strong>Skip Tag</strong>.
                  </p>
                </div>
              ) : run.bossDisabled && activeBoss ? (
                <div className="flex items-center gap-1.5 text-[#4ADE80] font-semibold">
                  <ShieldOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Efecto de Jefe desactivado.</span>
                </div>
              ) : (
                <p className="text-white/85">{blindInfo.descriptionEs}</p>
              )}

              {(run.phase === 'playing' || run.phase === 'blind_select') &&
                hasBossRerollVoucher &&
                upcomingAnteBoss && (
                  <div className="pt-1.5 border-t border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num text-white/70">
                      <span>Boss Ante {run.ante}:</span>
                      <span className="text-[#FCA5A5] font-bold truncate">{upcomingAnteBoss.name}</span>
                    </div>
                    <button
                      type="button"
                      data-testid="hud-reroll-boss-btn"
                      disabled={
                        !bossRerollState.allowed ||
                        !bossRerollState.canAfford ||
                        Boolean(scoringPlayback)
                      }
                      onClick={handleRerollBossBlind}
                      className="w-full py-1 px-2 bg-[#281920] hover:bg-[#3A1E29] disabled:opacity-45 disabled:cursor-not-allowed text-[#FCA5A5] border border-[#F87171]/60 text-[10px] font-mono-num font-bold cursor-pointer transition-colors"
                    >
                      Cambiar Boss Blind ($10)
                    </button>
                    {bossRerollState.reason && (
                      <div className="text-[10px] font-mono-num text-white/55 leading-tight">
                        {bossRerollState.reason}
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Active Skip Tags Queue */}
            {pendingTagCounts.length > 0 && (
              <div
                data-testid="daglatro-pending-tags-queue"
                className={`p-2 bg-[#121721] border border-[#F59E0B]/40 space-y-1.5 ${getAsmCls(2, 'left')}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num text-[#FDE68A]">
                  <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider">
                    <Tag className="w-3 h-3 text-[#F59E0B]" aria-hidden="true" />
                    Tags en cola ({run.pendingTags.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pendingTagCounts.map(({ tagId, count, spec }) => {
                    const tooltipKey = `pending-tag-${tagId}`;
                    return (
                      <div
                        key={tagId}
                        tabIndex={0}
                        onMouseEnter={(e) =>
                          openHoverTooltip(
                            tooltipKey,
                            { kind: 'skip_tag', tagId, contextLabel: 'En cola' },
                            e.currentTarget
                          )
                        }
                        onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                        onFocus={(e) =>
                          openHoverTooltip(
                            tooltipKey,
                            { kind: 'skip_tag', tagId, contextLabel: 'En cola' },
                            e.currentTarget
                          )
                        }
                        onBlur={() => closeHoverTooltip(tooltipKey)}
                        className="relative px-1.5 py-1 bg-[#1A2130] border border-white/15 hover:border-[#FFE600] flex items-center gap-1 cursor-default outline-none"
                      >
                        <ResilientImage
                          src={spec.imageUrl}
                          alt={spec.name}
                          className="w-4 h-4 object-contain shrink-0"
                        />
                        <span className="text-[10px] font-mono-num font-bold text-white leading-none">
                          {spec.name.replace(' Tag', '')}
                        </span>
                        {count > 1 && (
                          <span className="px-1 py-0.5 bg-[#FFE600] text-[#111316] text-[9px] font-mono-num font-bold leading-none">
                            ×{count}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Target Score & Round Score */}
            <div className={`daglatro-landscape-scorebox p-2.5 bg-[#10141C] border border-white/15 space-y-1.5 ${getAsmCls(3, 'left')}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-mono-num uppercase text-white/60">Objetivo</span>
                <span className="font-mono-num text-lg font-bold text-[#F87171]">
                  {run.targetScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-mono-num uppercase text-white/60">Puntuación</span>
                <span className="font-mono-num text-lg font-bold text-white">
                  {run.roundScore.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: progressPct >= 100 ? '#22C55E' : '#FFE600',
                  }}
                />
              </div>
            </div>

            {/* Balatro Chips x Mult Readout with Dual-Box Blue/Red + Purple Overkill Fire */}
            {(() => {
              const isOverkillInferno = isScoreFireActive && scoreFireMetrics.intensity >= 1.25;
              const isScoreboardExplosion =
                isScoreFireActive &&
                (scoreFireMetrics.tier === 'explosion' || scoreFireMetrics.tier === 'inferno');
              const isFullScreenInferno =
                isScoreFireActive && scoreFireMetrics.tier === 'inferno';
              return (
                <div
                  ref={scoreboardRef}
                  data-testid="daglatro-scoreboard"
                  data-fire-active={isScoreFireActive ? 'true' : 'false'}
                  data-fire-intensity={scoreFireMetrics.intensity}
                  data-fire-tier={scoreFireMetrics.tier}
                  className={`daglatro-landscape-scoreboard relative p-2.5 bg-[#0E1219] border space-y-1.5 transition-all duration-200 ${getAsmCls(3, 'left')} ${
                    isFullScreenInferno
                      ? 'animate-daglatro-scoreboard-explode border-[#FEF08A] shadow-[0_0_46px_rgba(254,240,138,0.85),0_0_38px_rgba(239,68,68,0.75),0_0_36px_rgba(56,189,248,0.65)]'
                      : isScoreboardExplosion
                      ? 'animate-daglatro-scoreboard-explode border-[#FACC15] shadow-[0_0_38px_rgba(249,115,22,0.72),0_0_28px_rgba(250,204,21,0.58),0_0_24px_rgba(56,189,248,0.45)]'
                      : isOverkillInferno
                      ? 'border-[#C084FC] shadow-[0_0_30px_rgba(168,85,247,0.52),0_0_22px_rgba(14,165,233,0.34),0_0_22px_rgba(239,68,68,0.34)]'
                      : isScoreFireActive
                      ? 'border-[#60A5FA]/80 shadow-[-8px_0_20px_rgba(14,165,233,0.32),8px_0_20px_rgba(239,68,68,0.34)]'
                      : 'border-white/15'
                  }`}
                >
                  {isScoreFireActive && (
                    <div
                      data-testid="daglatro-score-fire"
                      className="pointer-events-none absolute inset-0 z-0"
                    >
                      <BalatroScoreFire
                        active={isScoreFireActive}
                        intensity={scoreFireMetrics.intensity}
                        chipsZone={scoreFireZones.chips}
                        multZone={scoreFireZones.mult}
                        boxesTopPx={scoreFireZones.boxesTopPx}
                        explosionMode={isScoreboardExplosion}
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="font-display text-xs sm:text-sm font-bold text-[#FFE600] truncate flex items-center gap-1.5">
                      {isScoreFireActive && (
                        <Flame
                          className={`w-4 h-4 shrink-0 animate-pulse ${
                            isFullScreenInferno
                              ? 'text-[#FEF08A] drop-shadow-[0_0_8px_#EF4444]'
                              : isScoreboardExplosion
                              ? 'text-[#FB923C]'
                              : isOverkillInferno
                              ? 'text-[#C084FC]'
                              : 'text-[#38BDF8]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{displayedHandTitle}</span>
                    </span>
                    {scoringPlayback ? (
                      <span className="font-mono-num text-xs font-bold text-[#4ADE80] shrink-0">
                        ={Math.round(displayedChips * displayedMult).toLocaleString()}
                      </span>
                    ) : (
                      isScoreFireActive && (
                        <span
                          data-testid="daglatro-score-fire-badge"
                          className={`font-mono-num text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                            isFullScreenInferno
                              ? 'text-[#FEF08A] drop-shadow-[0_0_8px_rgba(239,68,68,0.95)]'
                              : isScoreboardExplosion
                              ? 'text-[#FDE047]'
                              : isOverkillInferno
                              ? 'text-[#E9D5FF]'
                              : 'text-[#7DD3FC]'
                          }`}
                        >
                          {isFullScreenInferno
                            ? `×${scoreFireMetrics.ratio >= 100 ? scoreFireMetrics.ratio.toFixed(0) : scoreFireMetrics.ratio.toFixed(1)} INFIERNO`
                            : isScoreboardExplosion
                            ? `×${scoreFireMetrics.ratio.toFixed(1)} EXPLOSIÓN`
                            : scoreFireMetrics.ratio >= 2
                            ? `×${scoreFireMetrics.ratio >= 100 ? scoreFireMetrics.ratio.toFixed(0) : scoreFireMetrics.ratio.toFixed(1)} LLAMAS`
                            : 'SUPERABLE'}
                        </span>
                      )
                    )}
                  </div>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 relative z-10 pt-2">
                    <div
                      ref={chipsBoxRef}
                      data-testid="daglatro-chips-box"
                      className={`relative py-1.5 px-2 bg-[#0077CC] text-white text-center font-mono-num font-bold text-lg shadow-inner transition-shadow duration-200 ${
                        isScoreFireActive
                          ? 'animate-daglatro-fire-box ring-1 ring-[#7DD3FC]/90 shadow-[0_-6px_18px_rgba(56,189,248,0.75),0_0_18px_rgba(0,119,204,0.7)]'
                          : ''
                      }`}
                    >
                      {isScoreFireActive && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-b from-[#BAE6FD]/85 to-transparent"
                        />
                      )}
                      <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                        {displayedChips.toLocaleString()}
                      </span>
                    </div>
                    <span
                      className={`font-mono-num text-base font-bold transition-all duration-200 ${
                        isOverkillInferno
                          ? 'text-[#E9D5FF] scale-125 drop-shadow-[0_0_10px_rgba(192,132,252,0.95)]'
                          : 'text-[#F87171]'
                      }`}
                    >
                      ×
                    </span>
                    <div
                      ref={multBoxRef}
                      data-testid="daglatro-mult-box"
                      className={`relative py-1.5 px-2 bg-[#D93829] text-white text-center font-mono-num font-bold text-lg shadow-inner transition-shadow duration-200 ${
                        isScoreFireActive
                          ? 'animate-daglatro-fire-box ring-1 ring-[#FCA5A5]/90 shadow-[0_-6px_18px_rgba(249,115,22,0.76),0_0_18px_rgba(217,56,41,0.72)]'
                          : ''
                      }`}
                    >
                      {isScoreFireActive && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-b from-[#FEF08A]/80 to-transparent"
                        />
                      )}
                      <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                        {Number.isInteger(displayedMult) ? displayedMult : displayedMult.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  {handPreview.blockedReason && !scoringPlayback && (
                    <div className="text-[11px] font-semibold text-[#FCA5A5] leading-tight relative z-10">
                      {handPreview.blockedReason}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Hands / Discards / Money / Deck */}
            <div className="daglatro-landscape-stats grid grid-cols-2 gap-1.5">
              <div className={`p-2 bg-[#121721] border border-white/10 flex items-center justify-between ${getAsmCls(4, 'left')}`}>
                <span className="text-[11px] font-mono-num text-white/65">Manos</span>
                <span className="font-mono-num text-base font-bold text-[#38BDF8]">
                  {run.handsLeft}
                </span>
              </div>
              <div className={`p-2 bg-[#121721] border border-white/10 flex items-center justify-between ${getAsmCls(4, 'left')}`}>
                <span className="text-[11px] font-mono-num text-white/65">Descartes</span>
                <span className="font-mono-num text-base font-bold text-[#FB7185]">
                  {run.discardsLeft}
                </span>
              </div>
              <div
                key={moneyPopDelta && moneyPopDelta.amount < 0 ? `spend_${moneyPopDelta.key}` : 'money_tile'}
                data-testid="daglatro-money-tile"
                className={`relative overflow-visible p-2 bg-[#121721] border border-[#F59E0B]/35 flex items-center justify-between ${getAsmCls(5, 'left')} ${
                  moneyPopDelta
                    ? moneyPopDelta.amount < 0
                      ? 'ring-2 ring-[#FFE600] shadow-[0_0_22px_rgba(255,230,0,0.68)] animate-daglatro-money-spend'
                      : 'ring-1 ring-[#FFE600] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : ''
                }`}
              >
                {moneyPopDelta && (
                  <span
                    key={moneyPopDelta.key}
                    data-testid="daglatro-money-pop"
                    className="pointer-events-none absolute -top-2 left-1/2 z-30 px-2 py-0.5 font-mono-num text-xs font-black whitespace-nowrap shadow-lg animate-daglatro-money-pop bg-[#FFE600] text-[#111316]"
                  >
                    {moneyPopDelta.amount >= 0
                      ? `+$${moneyPopDelta.amount}`
                      : `-$${Math.abs(moneyPopDelta.amount)}`}
                  </span>
                )}
                <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" /> Dinero
                </span>
                <span
                  className={`font-mono-num text-base font-bold transition-transform duration-200 ${
                    moneyPopDelta
                      ? moneyPopDelta.amount < 0
                        ? 'scale-95 text-[#FFE600]'
                        : 'scale-115'
                      : ''
                  } ${run.money < 0 ? 'text-[#F87171]' : 'text-[#FBBF24]'}`}
                >
                  ${run.money}
                </span>
              </div>
              <div className={`p-2 bg-[#121721] border border-white/10 flex items-center justify-between ${getAsmCls(4, 'left')}`}>
                <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-white/60" aria-hidden="true" /> Mazo
                </span>
                <span className="font-mono-num text-sm font-bold text-white">
                  {run.drawPile.length}/{run.deck.length}
                </span>
              </div>
              {((run.deckId && run.deckId !== 'standard') || (run.stakeId && run.stakeId !== 'white')) && (
                <div
                  data-testid="daglatro-active-deck-badge"
                  className="col-span-2 px-2 py-1 bg-[#121721] border border-white/15 flex items-center justify-between gap-2 text-[10.5px] font-mono-num"
                  style={{
                    borderColor: `${
                      (run.deckId ? DAGLATRO_DECK_MAP[run.deckId] : DAGLATRO_DECK_MAP.standard).accentHex
                    }88`,
                  }}
                >
                  <span className="flex items-center gap-1.5 text-white font-bold truncate">
                    <span
                      className="w-2 h-2 shrink-0"
                      style={{
                        backgroundColor: (run.deckId ? DAGLATRO_DECK_MAP[run.deckId] : DAGLATRO_DECK_MAP.standard)
                          .accentHex,
                      }}
                      aria-hidden="true"
                    />
                    {(run.deckId ? DAGLATRO_DECK_MAP[run.deckId] : DAGLATRO_DECK_MAP.standard).name}
                  </span>
                  <span
                    data-testid="daglatro-active-stake-badge"
                    className="inline-flex items-center gap-1 text-white/75 shrink-0"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: (run.stakeId ? STAKE_MAP[run.stakeId] : STAKE_MAP.white).accentHex,
                      }}
                      aria-hidden="true"
                    />
                    {(run.stakeId ? STAKE_MAP[run.stakeId] : STAKE_MAP.white).name}
                  </span>
                </div>
              )}
            </div>

            {/* Quick HUD Actions */}
            <div className={`grid grid-cols-2 gap-1.5 pt-0.5 ${getAsmCls(5, 'left')}`}>
              <TacticalButton
                variant="outline"
                size="sm"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setRunInfoOpen(true);
                }}
              >
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                Run Info
              </TacticalButton>
              <TacticalButton
                variant="hazard"
                size="sm"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setCollectionOpen(true);
                }}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                {unlockedJokerIds.length}/150
              </TacticalButton>
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 ${getAsmCls(5, 'left')}`}>
              <div className="text-[10px] font-mono-num text-white/60">
                Col: <span className="text-[#FFE600] font-bold">{discoveredPct}%</span>
              </div>
              <div className="flex items-center gap-2.5">
                {onReplayTutorial && (
                  <button
                    type="button"
                    onClick={onReplayTutorial}
                    className="text-[10px] font-mono-num text-[#FFE600]/85 hover:text-[#FFE600] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Jimbo
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartNewRun}
                  className="text-[10px] font-mono-num text-white/75 hover:text-[#FFE600] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Nueva partida
                </button>
              </div>
            </div>
          </ChamferPanel>

          <div className={getAsmCls(5, 'left')}>
            <DaglatroMusicBar
              compact
              fullWidth
              onUnmuteMasterIfNeeded={onUnmuteMasterIfNeeded}
            />
          </div>
        </aside>

        {/* MAIN PLAY AREA */}
        <div className="daglatro-landscape-main flex-1 min-w-0 flex flex-col gap-2.5">
          {/* TOP ROW: JOKERS (SINGLE-ROW OVERLAP) + CONSUMABLES */}
          <div className="daglatro-landscape-top-grid grid grid-cols-1 xl:grid-cols-[1fr_256px] gap-2.5">
            {/* Equipped Jokers */}
            <ChamferPanel
              variant="light"
              cut="md"
              className={getAsmCls(6, 'top')}
              innerClassName="daglatro-landscape-panel p-2.5 sm:p-3 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                  <h3 className="font-display text-xs sm:text-sm font-bold tracking-tight">
                    Comodines equipados ({run.jokers.length}/{jokerSlotLimit})
                  </h3>
                </div>
                <span className="daglatro-landscape-hide text-[10px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                  2× Clic der. vende · Arrastra para reordenar
                </span>
              </div>

              {run.jokers.length === 0 ? (
                <div className="daglatro-landscape-tray-empty min-h-[144px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-4">
                  {run.mode === 'folio'
                    ? 'Sin Comodines equipados. Supera el Blind y abre Buffoon Packs, Sobres Umamusume, Warframe u Honkai en la Tienda para equipar Comodines.'
                    : 'Sin Comodines equipados. Supera el Blind y abre un Buffoon Pack en la Tienda para descubrir y equipar Comodines.'}
                </div>
              ) : (
                <div
                  ref={jokersBarRef}
                  data-testid="daglatro-jokers-bar"
                  className={`daglatro-landscape-tray min-h-[144px] flex flex-nowrap items-center justify-start py-1 overflow-visible ${
                    nopePulse ? 'animate-daglatro-nope-shake' : ''
                  }`}
                >
                  {run.jokers.map((j, idx) => {
                    const spec = getAnyJokerSpec(j.jokerId);
                    const baseCard = BALATRO_CARD_MAP[j.jokerId] ?? CARD_MAP[j.jokerId];
                    const edition = getJokerEdition(j);
                    const editionSpec = EDITION_SPECS[edition];
                    const sellValue = getJokerEffectiveSellValue(j);
                    const isArmedSell = confirmSellJokerId === j.instanceId;
                    const isActiveStep =
                      activePlaybackEvent?.targetType === 'joker' &&
                      activePlaybackEvent.targetId === j.instanceId;
                    const isEditionStep =
                      (isActiveStep && Boolean(activePlaybackEvent?.editionTrigger)) ||
                      editionAnimJokerId === j.instanceId;
                    const isTarotPulsed = tarotJokerPulseIds.includes(j.instanceId);
                    const jokerPopup = jokerTriggerPopups[j.instanceId] ?? null;
                    const activePopup = jokerPopup
                      ? {
                          key: `popup_${jokerPopup.seq}`,
                          deltaText: jokerPopup.deltaText,
                          tone: jokerPopup.tone,
                          isLivePopup: true,
                        }
                      : isActiveStep && activePlaybackEvent
                      ? {
                          key: activePlaybackEvent.id,
                          deltaText: activePlaybackEvent.deltaText,
                          tone: activePlaybackEvent.tone,
                          isLivePopup: false,
                        }
                      : null;
                    const popupToneClass =
                      activePopup?.tone === 'money'
                        ? 'bg-[#10B981] text-[#052E16] border border-[#FDE047] shadow-[0_6px_18px_rgba(16,185,129,0.5)]'
                        : activePopup?.tone === 'chips'
                        ? 'bg-[#0284C7] text-white border border-[#7DD3FC] shadow-[0_6px_18px_rgba(2,132,199,0.45)]'
                        : activePopup?.tone === 'mult'
                        ? 'bg-[#DC2626] text-white border border-[#FCA5A5] shadow-[0_6px_18px_rgba(220,38,38,0.45)]'
                        : activePopup?.tone === 'xmult'
                        ? 'bg-[#7C3AED] text-white border border-[#DDD6FE] shadow-[0_6px_18px_rgba(124,58,237,0.5)]'
                        : 'bg-[#FFE600] text-[#111316] border border-[#FEF08A]';
                    const isFolioNonBalatro = Boolean(
                      spec?.isUmamusume ||
                        spec?.isWarframe ||
                        spec?.isHonkai ||
                        spec?.isFateUbw ||
                        (baseCard && baseCard.series !== 'Balatro')
                    );
                    const editionGlowCls = getJokerEditionGlowCls(edition, j.faceDown);
                    const editionOverlayCls = getJokerEditionOverlayCls(edition, j.faceDown);
                    const tooltipKey = `eq-joker-${j.instanceId}`;

                    const isBeingDragged = jokerDrag?.activeId === j.instanceId;
                    let siblingShiftPx = 0;
                    if (jokerDrag && !isBeingDragged) {
                      const { fromIndex, targetIndex, stepPx } = jokerDrag;
                      if (fromIndex < targetIndex && idx > fromIndex && idx <= targetIndex) {
                        siblingShiftPx = -stepPx;
                      } else if (fromIndex > targetIndex && idx >= targetIndex && idx < fromIndex) {
                        siblingShiftPx = stepPx;
                      }
                    }

                    const jokerTransform = isBeingDragged
                      ? `translate3d(${jokerDrag.dx}px, ${Math.max(-16, Math.min(16, jokerDrag.dy * 0.35)) - 6}px, 0) scale(1.06)`
                      : siblingShiftPx !== 0
                      ? `translate3d(${siblingShiftPx}px, 0, 0)`
                      : undefined;

                    return (
                      <div
                        key={j.instanceId}
                        data-testid={`equipped-joker-${j.instanceId}`}
                        onPointerDown={(e) => startJokerPointerDown(e, j.instanceId, idx)}
                        onMouseEnter={(e) => {
                          if (!jokerDrag) {
                            openHoverTooltip(
                              tooltipKey,
                              { kind: 'equipped_joker', instanceId: j.instanceId },
                              e.currentTarget
                            );
                          }
                        }}
                        onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                        onFocus={(e) =>
                          openHoverTooltip(
                            tooltipKey,
                            { kind: 'equipped_joker', instanceId: j.instanceId },
                            e.currentTarget
                          )
                        }
                        onBlur={() => closeHoverTooltip(tooltipKey)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (scoringPlayback || retiringHand || jokerDrag) return;
                          if (j.eternal) {
                            setRun((prev) => ({
                              ...prev,
                              statusBanner: 'No puedes vender un Comodín Eternal.',
                            }));
                            return;
                          }
                          if (confirmSellJokerId !== j.instanceId) {
                            soundEngine.playDaglatroSellConfirm();
                            setConfirmSellJokerId(j.instanceId);
                            return;
                          }
                          const res = sellJoker(run, j.instanceId, Math.random, [
                            ...unlockedJokerIds,
                            ...unlockedUmamusumeIds,
                            ...unlockedWarframeIds,
                            ...unlockedHonkaiIds,
                            ...unlockedFateUbwIds,
                          ]);
                          if (res.ok) {
                            soundEngine.playDaglatroCashOut();
                            setConfirmSellJokerId(null);
                            setHoveredTooltip(null);
                            setFireflyPickIds((prev) => prev.filter((id) => id !== j.instanceId));
                            setRun(res.run);
                          }
                        }}
                        tabIndex={0}
                        aria-label={
                          isArmedSell
                            ? `Confirmar venta de ${spec?.name ?? j.jokerId} por $${sellValue}. Pulsa clic derecho otra vez para vender`
                            : j.faceDown
                            ? `Comodín volteado, venta $${sellValue}. Clic derecho para vender`
                            : `${spec?.name ?? j.jokerId}, venta $${sellValue}${
                                edition !== 'base' ? `, edición ${editionSpec.name}` : ''
                              }. Clic derecho para vender`
                        }
                        style={{
                          width: `${jokerSlotCardWidth}px`,
                          marginLeft: idx === 0 ? '0px' : `${jokerOverlapMarginLeft}px`,
                          zIndex: isBeingDragged ? 60 : isActiveStep || jokerPopup || isArmedSell ? 40 : idx + 1,
                          transform: jokerTransform,
                          transition: isBeingDragged
                            ? 'none'
                            : 'transform 180ms cubic-bezier(0.2, 0.9, 0.25, 1), margin-left 180ms ease',
                        }}
                        className={`relative shrink-0 select-none outline-none touch-none focus-visible:ring-2 focus-visible:ring-[#FFE600] hover:z-40 ${
                          isBeingDragged ? 'cursor-grabbing' : 'cursor-grab hover:-translate-y-1.5'
                        } ${
                          isTarotPulsed
                            ? 'animate-daglatro-tarot-morph'
                            : jokerPopup
                            ? 'animate-daglatro-joker-wobble'
                            : isEditionStep
                            ? 'animate-daglatro-edition-hit'
                            : isActiveStep
                            ? 'animate-daglatro-joker-pulse'
                            : ''
                        } ${j.disabledForHand ? 'opacity-55' : ''}`}
                      >
                        {activePopup && (
                          <div
                            key={activePopup.key}
                            data-testid={`joker-trigger-badge-${j.jokerId}`}
                            className={`absolute -top-3.5 left-1/2 z-30 px-2.5 py-0.5 text-[11px] font-mono-num font-black whitespace-nowrap pointer-events-none rounded-[3px] ${popupToneClass} ${
                              activePopup.isLivePopup
                                ? 'animate-daglatro-joker-badge'
                                : 'animate-daglatro-float-badge'
                            }`}
                          >
                            {activePopup.deltaText}
                          </div>
                        )}

                        <div
                          className={`relative w-full rounded-[4px] transition-shadow ${
                            isArmedSell
                              ? 'ring-2 ring-[#EF4444] shadow-[0_0_24px_rgba(239,68,68,0.65)]'
                              : isActiveStep || jokerPopup
                              ? activePopup?.tone === 'money'
                                ? 'ring-2 ring-[#34D399] shadow-[0_0_22px_rgba(16,185,129,0.55)]'
                                : 'ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.45)]'
                              : j.disabledForHand
                              ? 'ring-2 ring-[#EF4444]/80'
                              : ''
                          } ${editionGlowCls}`}
                        >
                          {baseCard ? (
                            <div
                              className={
                                edition === 'negative' && !j.faceDown
                                  ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                  : ''
                              }
                            >
                              <CollectibleCard
                                card={getJokerRenderCard(baseCard, edition)}
                                finishId={editionSpec.finishId}
                                serial={spec?.number ?? 1}
                                flipped={j.faceDown}
                                interactiveTilt={!isBeingDragged}
                                enableWebGL={false}
                                fluidSize
                                eager
                              />
                            </div>
                          ) : (
                            <div className="w-full aspect-[63/88] bg-[#161B24] border border-white/20 flex items-center justify-center p-2 relative overflow-hidden">
                              <ResilientImage
                                src={spec?.imageUrl}
                                alt={spec?.name ?? j.jokerId}
                                draggable={false}
                                className={`max-w-full max-h-full object-contain pointer-events-none ${
                                  edition === 'negative' && !j.faceDown
                                    ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                    : ''
                                }`}
                              />
                            </div>
                          )}

                          {editionOverlayCls && (
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-0 z-[24] rounded-[4px] overflow-hidden opacity-90 ${editionOverlayCls}`}
                            />
                          )}

                          {j.faceDown && isFolioNonBalatro && (
                            <div
                              aria-hidden="true"
                              data-testid={`amber-acorn-mist-${j.instanceId}`}
                              className="pointer-events-none absolute inset-0 z-[27] rounded-[4px] overflow-hidden"
                            >
                              <div
                                className="absolute inset-x-[-14%] top-[18%] bottom-[18%]"
                                style={{
                                  background:
                                    'radial-gradient(ellipse at 50% 50%, rgba(12,16,24,0.97) 0%, rgba(28,36,52,0.94) 38%, rgba(49,46,129,0.72) 66%, transparent 94%)',
                                }}
                              />
                              <div
                                className="daglatro-acorn-mist-a absolute inset-x-[-28%] top-[22%] bottom-[22%] rounded-full blur-[7px]"
                                style={{
                                  background:
                                    'radial-gradient(ellipse at 42% 50%, rgba(203,213,225,0.72) 0%, rgba(129,140,248,0.48) 45%, transparent 78%)',
                                }}
                              />
                              <div
                                className="daglatro-acorn-mist-b absolute inset-x-[-24%] top-[26%] bottom-[26%] rounded-full blur-[6px]"
                                style={{
                                  background:
                                    'radial-gradient(ellipse at 60% 50%, rgba(15,23,42,0.94) 0%, rgba(103,232,249,0.34) 48%, transparent 80%)',
                                }}
                              />
                            </div>
                          )}

                          {(j.eternal ||
                            (j.perishableRoundsLeft !== undefined && j.perishableRoundsLeft !== null) ||
                            j.rental) && (
                            <div className="absolute top-1 left-1 z-[28] flex flex-col gap-0.5 pointer-events-none">
                              {j.eternal && (
                                <span
                                  data-testid={`joker-sticker-eternal-${j.instanceId}`}
                                  title="Eternal: no se puede vender ni destruir"
                                  className="px-1 py-0.5 rounded-[2px] bg-[#581C87]/95 border border-[#C084FC] text-[8.5px] font-mono-num font-black text-white leading-none"
                                >
                                  ∞
                                </span>
                              )}
                              {j.perishableRoundsLeft !== undefined && j.perishableRoundsLeft !== null && (
                                <span
                                  data-testid={`joker-sticker-perishable-${j.instanceId}`}
                                  title={`Perishable: ${j.perishableRoundsLeft} rondas restantes`}
                                  className={`px-1 py-0.5 rounded-[2px] border text-[8.5px] font-mono-num font-black leading-none ${
                                    j.perishableRoundsLeft === 0
                                      ? 'bg-[#7F1D1D]/95 border-[#FCA5A5] text-[#FECACA]'
                                      : 'bg-[#1E3A8A]/95 border-[#93C5FD] text-white'
                                  }`}
                                >
                                  P{j.perishableRoundsLeft}
                                </span>
                              )}
                              {j.rental && (
                                <span
                                  data-testid={`joker-sticker-rental-${j.instanceId}`}
                                  title="Rental: -$3 al final de cada ronda"
                                  className="px-1 py-0.5 rounded-[2px] bg-[#78350F]/95 border border-[#FBBF24] text-[8.5px] font-mono-num font-black text-[#FDE68A] leading-none"
                                >
                                  -$3
                                </span>
                              )}
                            </div>
                          )}

                          {isArmedSell && (
                            <div
                              data-testid={`joker-sell-confirm-${j.instanceId}`}
                              className="absolute inset-0 z-30 bg-[#140A0D]/80 flex flex-col items-center justify-center text-center p-2 pointer-events-none border border-[#EF4444]"
                            >
                              <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[#FCA5A5]">
                                ¿Vender?
                              </span>
                              <span className="font-mono-num text-base font-bold text-[#FFE600] mt-0.5">
                                +${sellValue}
                              </span>
                              <span className="text-[10px] font-mono-num text-white/90 mt-1 leading-tight">
                                Clic der. otra vez
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChamferPanel>

            {/* Consumables — clean transparent art cards matching Jokers + 2x right-click to sell */}
            <ChamferPanel
              variant="light"
              cut="md"
              className={getAsmCls(7, 'right')}
              innerClassName="daglatro-landscape-panel p-2.5 sm:p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <h3 className="font-display text-xs sm:text-sm font-bold tracking-tight truncate">
                  Consumibles ({run.consumables.filter((c) => !c.negativeCopy).length}/{consumableSlotLimit})
                </h3>
                {hasVoucher(run, 'observatory') ? (
                  <span
                    title="Vale Observatory activo: cada Planeta aquí otorga X1.5 Mult al jugar su mano"
                    className="px-1.5 py-0.5 bg-[#0284C7] text-white text-[9px] font-mono-num font-bold shrink-0"
                  >
                    OBS X1.5
                  </span>
                ) : (
                  <span className="daglatro-landscape-hide text-[9px] font-mono-num text-[#64748B] dark:text-[#94A3B8] shrink-0">
                    2× Clic der. vende
                  </span>
                )}
              </div>

              {run.consumables.length === 0 ? (
                <div className="daglatro-landscape-tray-empty h-[144px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-[11px] text-[#64748B] dark:text-[#94A3B8] text-center px-2.5">
                  Sin Planetas, Tarot o Espectrales guardados.
                </div>
              ) : (
                <div className="daglatro-landscape-tray min-h-[144px] flex flex-nowrap items-center justify-center overflow-visible py-1">
                  {run.consumables.map((c, cIdx) => {
                    const isPlanet = c.kind === 'planet';
                    const isSpectral = c.kind === 'spectral';
                    const pSpec = isPlanet ? PLANET_MAP[c.planetId] : null;
                    const sSpec = isSpectral ? SPECTRAL_MAP[c.spectralId] : null;
                    const tSpec = c.kind === 'tarot' ? TAROT_MAP[c.tarotId] : null;
                    const name = pSpec?.name ?? sSpec?.name ?? tSpec?.name ?? '';
                    const imgUrl = pSpec?.imageUrl ?? sSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                    const sellVal = Math.max(
                      1,
                      (pSpec?.sellValue ?? sSpec?.sellValue ?? tSpec?.sellValue ?? 1) + c.sellBonus
                    );
                    const isArmedUse = armedConsumableId === c.instanceId;
                    const isArmedSell = confirmSellConsumableId === c.instanceId;
                    const isNegCopy = Boolean(c.negativeCopy);
                    const tooltipKey = `consumable-${c.instanceId}`;
                    const tooltipTarget: HoveredTooltipTarget = isPlanet
                      ? {
                          kind: 'planet',
                          planetId: c.planetId,
                          price: sellVal,
                          priceLabel: 'sell',
                          negativeCopy: isNegCopy,
                        }
                      : isSpectral
                      ? {
                          kind: 'spectral',
                          spectralId: c.spectralId,
                          price: sellVal,
                          priceLabel: 'sell',
                          negativeCopy: isNegCopy,
                        }
                      : {
                          kind: 'tarot',
                          tarotId: c.tarotId,
                          price: sellVal,
                          priceLabel: 'sell',
                          negativeCopy: isNegCopy,
                        };

                    return (
                      <div
                        key={c.instanceId}
                        tabIndex={0}
                        aria-label={
                          isArmedSell
                            ? `Confirmar venta de ${name} por $${sellVal}. Pulsa clic derecho otra vez`
                            : `${name}, venta $${sellVal}. Clic derecho 2 veces para vender`
                        }
                        onMouseEnter={(e) =>
                          openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                        }
                        onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                        onFocus={(e) =>
                          openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                        }
                        onBlur={() => closeHoverTooltip(tooltipKey)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (scoringPlayback || retiringHand) return;
                          if (confirmSellConsumableId !== c.instanceId) {
                            soundEngine.playDaglatroSellConfirm();
                            setConfirmSellConsumableId(c.instanceId);
                            return;
                          }
                          setHoveredTooltip(null);
                          setConfirmSellConsumableId(null);
                          soundEngine.playDaglatroCashOut();
                          setRun((prev) => sellConsumable(prev, c.instanceId));
                        }}
                        style={{
                          marginLeft:
                            cIdx === 0
                              ? '0px'
                              : isCompactLandscape
                              ? run.consumables.length >= 3
                                ? '-18px'
                                : '4px'
                              : run.consumables.length >= 4
                              ? '-24px'
                              : run.consumables.length === 3
                              ? '-6px'
                              : '8px',
                          zIndex: isArmedSell || isArmedUse ? 30 : cIdx + 1,
                        }}
                        className="group relative flex flex-col items-center gap-1 select-none outline-none hover:z-40"
                      >
                        <div
                          className={`daglatro-landscape-cons-card relative w-[72px] sm:w-[78px] aspect-[63/88] rounded-[5px] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1.5 group-hover:scale-[1.04] drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] ${
                            isArmedSell
                              ? 'ring-2 ring-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.65)]'
                              : isArmedUse
                              ? 'ring-2 ring-[#FFE600] shadow-[0_0_16px_rgba(255,230,0,0.5)]'
                              : isNegCopy
                              ? 'ring-1 ring-[#22D3EE]/85 shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                              : ''
                          }`}
                        >
                          <ResilientImage
                            src={imgUrl}
                            alt={name}
                            draggable={false}
                            className={`w-full h-full object-contain pointer-events-none ${
                              isNegCopy ? 'invert hue-rotate-180 contrast-125' : ''
                            }`}
                          />
                          {isNegCopy && (
                            <span className="absolute top-1 right-1 px-1 py-0.5 bg-[#090D14]/90 border border-[#22D3EE]/70 text-[#67E8F9] font-mono-num text-[8px] font-bold leading-none">
                              NEG
                            </span>
                          )}
                          {isArmedSell && (
                            <div
                              data-testid={`consumable-sell-confirm-${c.instanceId}`}
                              className="absolute inset-0 z-20 bg-[#140A0D]/85 flex flex-col items-center justify-center text-center p-1 pointer-events-none border border-[#EF4444]"
                            >
                              <span className="text-[10px] font-mono-num font-bold uppercase text-[#FCA5A5]">
                                ¿Vender?
                              </span>
                              <span className="font-mono-num text-sm font-bold text-[#FFE600]">
                                +${sellVal}
                              </span>
                              <span className="text-[8px] font-mono-num text-white/90 leading-tight mt-0.5">
                                Clic der. ×2
                              </span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={
                            Boolean(scoringPlayback) ||
                            Boolean(retiringHand) ||
                            boosterClosing ||
                            Boolean(pendingTearPackId)
                          }
                          onClick={() => {
                            setHoveredTooltip(null);
                            setConfirmSellConsumableId(null);
                            handleUseConsumable(c);
                          }}
                          className="w-full py-0.5 px-2 bg-[#FFE600] text-[#111316] text-[10px] font-mono-num font-bold hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-xs transition-colors"
                        >
                          Usar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChamferPanel>
          </div>

          {/* CENTER PLAY STAGE */}
          <ChamferPanel
            variant="slate"
            cut="md"
            className={getAsmCls(8, 'bottom')}
            innerClassName="daglatro-landscape-stage relative overflow-hidden p-3 sm:p-4 min-h-[224px] flex flex-col justify-between gap-3"
          >
            {/* CREATIVE PHASE TRANSITION OVERLAYS */}
            {phaseTransition && (
              <div
                key={phaseTransition.key}
                data-testid={`daglatro-transition-${phaseTransition.kind}`}
                style={{ '--dag-trans-ms': `${phaseTransition.durationMs}ms` } as React.CSSProperties}
                className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                aria-hidden="true"
              >
                {phaseTransition.kind === 'briefcase' && (
                  <>
                    {/* Top Briefcase Lid */}
                    <div className="animate-daglatro-briefcase-top absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#1D2330] via-[#131822] to-[#0C1018] border-b-[3px] border-[#D97706] shadow-[0_14px_30px_rgba(0,0,0,0.85)] flex flex-col justify-between p-3">
                      <div className="mx-auto w-24 h-3 rounded-t-md border-2 border-b-0 border-[#94A3B8]/45 bg-[#0A0E15]" />
                      <div className="flex items-center justify-between px-4">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]/55 border border-black/50" />
                        <span className="font-mono-num text-[10px] tracking-[0.28em] uppercase text-[#FBBF24]/75 font-bold">
                          DAGLATRO · MALETÍN TÁCTICO
                        </span>
                        <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]/55 border border-black/50" />
                      </div>
                    </div>
                    {/* Bottom Briefcase Shell */}
                    <div className="animate-daglatro-briefcase-bottom absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1D2330] via-[#131822] to-[#0C1018] border-t-[3px] border-[#F59E0B] shadow-[0_-14px_30px_rgba(0,0,0,0.85)] flex items-end justify-between p-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]/55 border border-black/50" />
                      <span className="font-mono-num text-[10px] tracking-[0.22em] uppercase text-white/45">
                        PRÓXIMA CIEGA
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]/55 border border-black/50" />
                    </div>
                    {/* Center Twin Brass Latch Clasps */}
                    <div className="animate-daglatro-briefcase-clasp absolute inset-x-10 top-1/2 -translate-y-1/2 flex items-center justify-between">
                      <div className="w-9 h-7 rounded-sm bg-gradient-to-b from-[#FDE047] via-[#D97706] to-[#78350F] border border-[#FEF08A] shadow-[0_0_20px_rgba(250,204,21,0.85)] flex items-center justify-center">
                        <span className="w-3 h-1.5 bg-[#111316] rounded-full" />
                      </div>
                      <div className="w-9 h-7 rounded-sm bg-gradient-to-b from-[#FDE047] via-[#D97706] to-[#78350F] border border-[#FEF08A] shadow-[0_0_20px_rgba(250,204,21,0.85)] flex items-center justify-center">
                        <span className="w-3 h-1.5 bg-[#111316] rounded-full" />
                      </div>
                    </div>
                  </>
                )}

                {phaseTransition.kind === 'shop_sweep' && (
                  <div className="animate-daglatro-curtain-sweep absolute inset-0 bg-gradient-to-r from-[#0F172A]/85 via-[#181E2B] to-[#0F172A]/85 border-x-4 border-[#FFE600] shadow-[0_0_32px_rgba(255,230,0,0.45)] flex items-center justify-center">
                    <div className="px-4 py-1.5 border border-[#FFE600]/80 bg-[#111316]/90 font-display text-sm font-bold tracking-widest uppercase text-[#FFE600]">
                      Abriendo Tienda
                    </div>
                  </div>
                )}

                {phaseTransition.kind === 'table_felt' && (
                  <>
                    <div className="animate-daglatro-felt-left absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#091C16] via-[#0F2C22] to-[#133A2C] border-r-2 border-[#34D399]/75 shadow-[8px_0_24px_rgba(0,0,0,0.75)]" />
                    <div className="animate-daglatro-felt-right absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-[#091C16] via-[#0F2C22] to-[#133A2C] border-l-2 border-[#34D399]/75 shadow-[-8px_0_24px_rgba(0,0,0,0.75)]" />
                  </>
                )}

                {phaseTransition.kind === 'cashout_sweep' && (
                  <div className="animate-daglatro-curtain-sweep absolute inset-0 bg-gradient-to-r from-transparent via-[#FACC15]/25 to-transparent border-x-2 border-[#4ADE80]/70" />
                )}

                {phaseTransition.kind === 'booster_exit' && (
                  <div className="animate-daglatro-curtain-sweep absolute inset-0 bg-gradient-to-r from-transparent via-[#A855F7]/25 to-transparent border-x-2 border-[#C084FC]/60" />
                )}
              </div>
            )}
            {/* Stage Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
              <div
                className={`text-xs font-mono-num font-semibold ${
                  nopePulse
                    ? 'text-[#DC2626] dark:text-[#FCA5A5] animate-daglatro-nope-shake'
                    : 'text-[#111316] dark:text-[#FFE600]'
                }`}
              >
                {run.statusBanner}
              </div>
              {(run.phase === 'playing' || run.phase === 'cash_out') && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                    Velocidad:
                  </span>
                  {(['1x', '2x', 'instant'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setPlaybackSpeed(sp)}
                      className={`px-2 py-0.5 text-[11px] font-mono-num font-bold border cursor-pointer ${
                        playbackSpeed === sp
                          ? 'bg-[#111316] dark:bg-[#FFE600] text-white dark:text-[#111316] border-[#111316] dark:border-[#FFE600]'
                          : 'bg-white dark:bg-[#161A22] text-[#3F4652] dark:text-[#CBD2D9] border-[#CBD2D9] dark:border-[#343D4B]'
                      }`}
                    >
                      {sp === 'instant' ? 'Directo' : sp}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* PHASE 1: SCORING PLAYBACK ANIMATION */}
            {scoringPlayback && (
              <div
                data-testid="daglatro-center-play-stage"
                className="flex-1 flex flex-col items-center justify-center gap-4 py-2"
              >
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  {scoringPlayback.playedCards.map((c) => {
                    const isCardActive =
                      activePlaybackEvent?.targetType === 'card' &&
                      activePlaybackEvent.targetId === c.id;
                    const isCardEditionStep =
                      isCardActive && Boolean(activePlaybackEvent?.editionTrigger);
                    return (
                      <div
                        key={c.id}
                        ref={(el) => {
                          if (el) centerCardElMapRef.current.set(c.id, el);
                          else centerCardElMapRef.current.delete(c.id);
                        }}
                        className={scoringPlayback.isSlidingIn ? 'opacity-0' : 'opacity-100'}
                      >
                        <PlayingCardTile
                          card={{ ...c, faceDown: false }}
                          compact
                          scoringHighlight={isCardActive}
                          editionTriggerActive={isCardEditionStep}
                          debuffed={isCardDebuffed(c, run)}
                          floatBadge={
                            isCardActive && activePlaybackEvent
                              ? {
                                  text: activePlaybackEvent.deltaText,
                                  tone: activePlaybackEvent.tone,
                                }
                              : null
                          }
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-xs text-[#3F4652] dark:text-[#CBD2D9]">
                    {scoringPlayback.isSlidingIn
                      ? 'Jugando mano...'
                      : activePlaybackEvent
                      ? `${activePlaybackEvent.label}: ${activePlaybackEvent.deltaText}`
                      : `Total mano: +${scoringPlayback.handScore.toLocaleString()} pts`}
                  </span>
                  <TacticalButton
                    variant="outline"
                    size="sm"
                    onClick={() => finishPlaybackNow(scoringPlayback)}
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    Saltar
                  </TacticalButton>
                </div>
              </div>
            )}

            {/* PHASE 0: BLIND SELECT (Small, Big, Boss + Skip Tags) */}
            {!scoringPlayback && run.phase === 'blind_select' && (() => {
              const baseChips = getAnteBaseChips(run.ante);
              const smallSlot = getSkipTagSlotForBlind(run, 'small');
              const bigSlot = getSkipTagSlotForBlind(run, 'big');
              const smallTag = SKIP_TAG_MAP[smallSlot.tagId];
              const bigTag = SKIP_TAG_MAP[bigSlot.tagId];
              const bossTarget = upcomingAnteBoss
                ? Math.round(baseChips * upcomingAnteBoss.scoreMultiplier)
                : baseChips * 2;
              const doubleTagCount = run.pendingTags.filter((t) => t.tagId === 'double').length;

              const handlePlaySelectedBlind = () => {
                if (phaseTransition) return;
                triggerPhaseTransition('table_felt', () => {
                  setRun((prev) => applyActiveHandSort(selectBlindToPlay(prev)));
                });
              };

              const handleSkipFromSelect = () => {
                if (phaseTransition) return;
                const skippedBlind = run.blindType;
                const res = skipBlindFromSelect(
                  run,
                  unlockedJokerIds,
                  Math.random,
                  unlockedUmamusumeIds,
                  unlockedWarframeIds,
                  unlockedHonkaiIds,
                  unlockedFateUbwIds
                );
                if (res.ok) {
                  if (skippedBlind === 'small' || skippedBlind === 'big') {
                    setSkippedBlindsInAnte((prev) => ({
                      ante: run.ante,
                      small: skippedBlind === 'small' ? true : prev.ante === run.ante && prev.small,
                      big: skippedBlind === 'big' ? true : prev.ante === run.ante && prev.big,
                    }));
                    triggerSkipBlindDust(skippedBlind);
                  } else {
                    soundEngine.playDaglatroBlindSkip();
                  }

                  const commitSkipState = () => {
                    setPackSelectedCardIds([]);
                    setPendingTearPackId(
                      res.run.phase === 'booster_open' && res.run.openedBooster
                        ? res.run.openedBooster.packId
                        : null
                    );
                    setRun(res.run);
                  };

                  if (
                    res.run.phase === 'booster_open' &&
                    playbackSpeed !== 'instant' &&
                    !(
                      typeof window !== 'undefined' &&
                      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                    )
                  ) {
                    const holdMs = playbackSpeed === '2x' ? 190 : 350;
                    const t = window.setTimeout(commitSkipState, holdMs);
                    skipDustTimersRef.current.push(t);
                  } else {
                    commitSkipState();
                  }
                } else {
                  soundEngine.playUiSwitch('tab');
                  setRun((prev) => ({ ...prev, statusBanner: res.message }));
                }
              };

              return (
                <div
                  data-testid="daglatro-blind-select-stage"
                  className="animate-daglatro-stage-enter flex-1 flex flex-col justify-between gap-3 py-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#111316] dark:text-white">
                        Selección de Ciega · Ante {run.ante > 8 ? `${run.ante} ∞` : `${run.ante}/8`}
                      </h3>
                      <p className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                        Juega la Ciega actual o salta Small/Big Blind para recibir su Skip Tag (sin tienda ni interés).
                      </p>
                    </div>
                    {doubleTagCount > 0 && (
                      <span className="px-2 py-0.5 bg-[#EA580C] text-white text-[10px] font-mono-num font-bold border border-[#FDBA74]">
                        Double Tag activo (×{doubleTagCount + 1} al siguiente Tag)
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
                    {/* SMALL BLIND CARD */}
                    {(() => {
                      const isActive = run.blindType === 'small';
                      const isDone = run.blindType === 'big' || run.blindType === 'boss';
                      const isSkippedShadow =
                        (skippedBlindsInAnte.ante === run.ante && skippedBlindsInAnte.small) ||
                        dustingBlind?.blind === 'small';
                      const isDustingNow = dustingBlind?.blind === 'small';
                      const tagTooltipKey = 'blind-select-tag-small';
                      return (
                        <div
                          data-testid="blind-card-small"
                          data-skipped-visual={isSkippedShadow ? 'true' : 'false'}
                          className={`relative overflow-visible p-3 text-white border-2 flex flex-col justify-between gap-2.5 transition-all duration-300 ${
                            isSkippedShadow
                              ? 'bg-[#0A0D12] border-white/10 brightness-[0.58] saturate-[0.3] scale-[0.98]'
                              : isActive
                              ? 'bg-[#161B24] border-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.2)]'
                              : isDone
                              ? 'bg-[#161B24] border-white/10 opacity-55'
                              : 'bg-[#161B24] border-white/20'
                          }`}
                        >
                          {isSkippedShadow && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/35"
                            >
                              <span className="animate-daglatro-skip-stamp px-2.5 py-0.5 border-2 border-[#94A3B8]/70 bg-[#0B0E14]/90 font-mono-num text-xs font-black tracking-[0.22em] text-[#CBD5E1] uppercase shadow-lg">
                                OMITIDA
                              </span>
                            </div>
                          )}
                          {isDustingNow && (
                            <div
                              key={dustingBlind.key}
                              data-testid="blind-skip-dust-small"
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-30 overflow-visible"
                            >
                              {SKIP_DUST_PUFFS.map((p, idx) => (
                                <span
                                  key={idx}
                                  className="absolute rounded-full blur-[2px] animate-daglatro-dust-puff"
                                  style={
                                    {
                                      left: p.left,
                                      top: p.top,
                                      width: `${p.size}px`,
                                      height: `${p.size}px`,
                                      backgroundColor: p.tone,
                                      animationDelay: p.delay,
                                      '--dust-x': p.dx,
                                      '--dust-y': p.dy,
                                    } as React.CSSProperties
                                  }
                                />
                              ))}
                            </div>
                          )}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold uppercase ${
                                  isSkippedShadow
                                    ? 'bg-white/10 text-white/55'
                                    : isActive
                                    ? 'bg-[#FFE600] text-[#111316]'
                                    : isDone
                                    ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                                    : 'bg-white/10 text-white/70'
                                }`}
                              >
                                {isSkippedShadow
                                  ? 'Omitida'
                                  : isActive
                                  ? 'Ciega Actual'
                                  : isDone
                                  ? 'Superada'
                                  : 'Disponible'}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#FBBF24]">
                                Recompensa $3
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <ResilientImage
                                src={SMALL_BLIND_ICON_URL}
                                alt="Small Blind"
                                className="w-10 h-10 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-display text-base font-bold text-white">
                                  Small Blind
                                </div>
                                <div className="font-mono-num text-sm font-bold text-[#60A5FA]">
                                  {baseChips.toLocaleString()} pts
                                </div>
                              </div>
                            </div>

                            <div
                              tabIndex={0}
                              onMouseEnter={(e) =>
                                openHoverTooltip(
                                  tagTooltipKey,
                                  {
                                    kind: 'skip_tag',
                                    tagId: smallTag.id,
                                    orbitalHandName: smallSlot.orbitalHandName,
                                    contextLabel: 'Skip Tag · Small Blind',
                                  },
                                  e.currentTarget
                                )
                              }
                              onMouseLeave={() => closeHoverTooltip(tagTooltipKey)}
                              onFocus={(e) =>
                                openHoverTooltip(
                                  tagTooltipKey,
                                  {
                                    kind: 'skip_tag',
                                    tagId: smallTag.id,
                                    orbitalHandName: smallSlot.orbitalHandName,
                                    contextLabel: 'Skip Tag · Small Blind',
                                  },
                                  e.currentTarget
                                )
                              }
                              onBlur={() => closeHoverTooltip(tagTooltipKey)}
                              className="p-2 bg-[#10141C] border border-white/15 flex items-center gap-2 outline-none focus-visible:ring-1 focus-visible:ring-[#FFE600]"
                            >
                              <ResilientImage
                                src={smallTag.imageUrl}
                                alt={smallTag.name}
                                className="w-7 h-7 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <div
                                  className="text-[11px] font-mono-num font-bold truncate"
                                  style={{ color: smallTag.accentHex }}
                                >
                                  {smallTag.name}
                                </div>
                                <div className="text-[10px] text-white/75 line-clamp-2 leading-tight">
                                  {(() => {
                                    const d = getLiveSkipTagDescription(smallSlot, run);
                                    return d.liveNote ? `${d.description} (${d.liveNote})` : d.description;
                                  })()}
                                </div>
                              </div>
                            </div>
                          </div>

                          {isActive ? (
                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              <TacticalButton
                                variant="hazard"
                                size="sm"
                                data-testid="blind-select-play-small"
                                onClick={handlePlaySelectedBlind}
                              >
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                Jugar
                              </TacticalButton>
                              <TacticalButton
                                variant="outline"
                                size="sm"
                                data-testid="blind-select-skip-small"
                                onClick={handleSkipFromSelect}
                              >
                                <SkipForward className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                                Saltar
                              </TacticalButton>
                            </div>
                          ) : (
                            <div className="text-center py-1.5 text-[10px] font-mono-num text-white/45 border border-white/10">
                              {isDone ? 'Completada' : 'Pendiente'}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* BIG BLIND CARD */}
                    {(() => {
                      const isActive = run.blindType === 'big';
                      const isDone = run.blindType === 'boss';
                      const isSkippedShadow =
                        (skippedBlindsInAnte.ante === run.ante && skippedBlindsInAnte.big) ||
                        dustingBlind?.blind === 'big';
                      const isDustingNow = dustingBlind?.blind === 'big';
                      const tagTooltipKey = 'blind-select-tag-big';
                      return (
                        <div
                          data-testid="blind-card-big"
                          data-skipped-visual={isSkippedShadow ? 'true' : 'false'}
                          className={`relative overflow-visible p-3 text-white border-2 flex flex-col justify-between gap-2.5 transition-all duration-300 ${
                            isSkippedShadow
                              ? 'bg-[#0A0D12] border-white/10 brightness-[0.58] saturate-[0.3] scale-[0.98]'
                              : isActive
                              ? 'bg-[#161B24] border-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.2)]'
                              : isDone
                              ? 'bg-[#161B24] border-white/10 opacity-55'
                              : 'bg-[#161B24] border-white/20'
                          }`}
                        >
                          {isSkippedShadow && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/35"
                            >
                              <span className="animate-daglatro-skip-stamp px-2.5 py-0.5 border-2 border-[#94A3B8]/70 bg-[#0B0E14]/90 font-mono-num text-xs font-black tracking-[0.22em] text-[#CBD5E1] uppercase shadow-lg">
                                OMITIDA
                              </span>
                            </div>
                          )}
                          {isDustingNow && (
                            <div
                              key={dustingBlind.key}
                              data-testid="blind-skip-dust-big"
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-30 overflow-visible"
                            >
                              {SKIP_DUST_PUFFS.map((p, idx) => (
                                <span
                                  key={idx}
                                  className="absolute rounded-full blur-[2px] animate-daglatro-dust-puff"
                                  style={
                                    {
                                      left: p.left,
                                      top: p.top,
                                      width: `${p.size}px`,
                                      height: `${p.size}px`,
                                      backgroundColor: p.tone,
                                      animationDelay: p.delay,
                                      '--dust-x': p.dx,
                                      '--dust-y': p.dy,
                                    } as React.CSSProperties
                                  }
                                />
                              ))}
                            </div>
                          )}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold uppercase ${
                                  isSkippedShadow
                                    ? 'bg-white/10 text-white/55'
                                    : isActive
                                    ? 'bg-[#FFE600] text-[#111316]'
                                    : isDone
                                    ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                                    : 'bg-white/10 text-white/70'
                                }`}
                              >
                                {isSkippedShadow
                                  ? 'Omitida'
                                  : isActive
                                  ? 'Ciega Actual'
                                  : isDone
                                  ? 'Superada'
                                  : 'Próxima'}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#FBBF24]">
                                Recompensa $4
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <ResilientImage
                                src={BIG_BLIND_ICON_URL}
                                alt="Big Blind"
                                className="w-10 h-10 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-display text-base font-bold text-white">
                                  Big Blind
                                </div>
                                <div className="font-mono-num text-sm font-bold text-[#FBBF24]">
                                  {Math.round(baseChips * 1.5).toLocaleString()} pts
                                </div>
                              </div>
                            </div>

                            <div
                              tabIndex={0}
                              onMouseEnter={(e) =>
                                openHoverTooltip(
                                  tagTooltipKey,
                                  {
                                    kind: 'skip_tag',
                                    tagId: bigTag.id,
                                    orbitalHandName: bigSlot.orbitalHandName,
                                    contextLabel: 'Skip Tag · Big Blind',
                                  },
                                  e.currentTarget
                                )
                              }
                              onMouseLeave={() => closeHoverTooltip(tagTooltipKey)}
                              onFocus={(e) =>
                                openHoverTooltip(
                                  tagTooltipKey,
                                  {
                                    kind: 'skip_tag',
                                    tagId: bigTag.id,
                                    orbitalHandName: bigSlot.orbitalHandName,
                                    contextLabel: 'Skip Tag · Big Blind',
                                  },
                                  e.currentTarget
                                )
                              }
                              onBlur={() => closeHoverTooltip(tagTooltipKey)}
                              className="p-2 bg-[#10141C] border border-white/15 flex items-center gap-2 outline-none focus-visible:ring-1 focus-visible:ring-[#FFE600]"
                            >
                              <ResilientImage
                                src={bigTag.imageUrl}
                                alt={bigTag.name}
                                className="w-7 h-7 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <div
                                  className="text-[11px] font-mono-num font-bold truncate"
                                  style={{ color: bigTag.accentHex }}
                                >
                                  {bigTag.name}
                                </div>
                                <div className="text-[10px] text-white/75 line-clamp-2 leading-tight">
                                  {(() => {
                                    const d = getLiveSkipTagDescription(bigSlot, run);
                                    return d.liveNote ? `${d.description} (${d.liveNote})` : d.description;
                                  })()}
                                </div>
                              </div>
                            </div>
                          </div>

                          {isActive ? (
                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              <TacticalButton
                                variant="hazard"
                                size="sm"
                                data-testid="blind-select-play-big"
                                onClick={handlePlaySelectedBlind}
                              >
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                Jugar
                              </TacticalButton>
                              <TacticalButton
                                variant="outline"
                                size="sm"
                                data-testid="blind-select-skip-big"
                                onClick={handleSkipFromSelect}
                              >
                                <SkipForward className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                                Saltar
                              </TacticalButton>
                            </div>
                          ) : (
                            <div className="text-center py-1.5 text-[10px] font-mono-num text-white/45 border border-white/10">
                              {isDone ? 'Completada' : 'Tras Small Blind'}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* BOSS BLIND CARD */}
                    {(() => {
                      const isActive = run.blindType === 'boss';
                      return (
                        <div
                          data-testid="blind-card-boss"
                          className={`p-3 bg-[#1E141B] text-white border-2 flex flex-col justify-between gap-2.5 ${
                            isActive
                              ? 'border-[#FFE600] shadow-[0_0_24px_rgba(248,113,113,0.28)]'
                              : 'border-[#F87171]/45'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold uppercase ${
                                  isActive
                                    ? 'bg-[#FFE600] text-[#111316]'
                                    : 'bg-[#DC2626]/30 text-[#FCA5A5]'
                                }`}
                              >
                                {isActive ? 'Jefe Actual · Obligatoria' : 'Jefe Obligatoria'}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#FBBF24]">
                                Recompensa ${upcomingAnteBoss?.reward ?? 5}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5">
                              {upcomingAnteBoss && (
                                <ResilientImage
                                  src={upcomingAnteBoss.iconUrl}
                                  alt={upcomingAnteBoss.name}
                                  className="w-10 h-10 object-contain shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-display text-base font-bold text-[#FCA5A5] truncate">
                                  {upcomingAnteBoss?.name ?? 'Boss Blind'}
                                </div>
                                <div className="font-mono-num text-sm font-bold text-[#F87171]">
                                  {bossTarget.toLocaleString()} pts
                                </div>
                              </div>
                            </div>

                            <div className="p-2 bg-[#120D12] border border-[#F87171]/30 text-[11px] text-white/85 leading-snug">
                              {upcomingAnteBoss?.descriptionEs ?? 'Desafío final de este Ante.'}
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            {isActive ? (
                              <TacticalButton
                                variant="hazard"
                                size="sm"
                                className="w-full"
                                data-testid="blind-select-play-boss"
                                onClick={handlePlaySelectedBlind}
                              >
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                Jugar Boss Blind
                              </TacticalButton>
                            ) : (
                              <div className="text-center py-1.5 text-[10px] font-mono-num text-[#FCA5A5]/75 border border-[#F87171]/25">
                                No se puede omitir
                              </div>
                            )}

                            {hasBossRerollVoucher && (
                              <button
                                type="button"
                                data-testid="blind-select-reroll-boss-btn"
                                disabled={!bossRerollState.allowed || !bossRerollState.canAfford}
                                onClick={handleRerollBossBlind}
                                className="w-full py-1 px-2 bg-[#2B1924] hover:bg-[#412034] disabled:opacity-45 disabled:cursor-not-allowed text-[#FCA5A5] border border-[#F87171]/60 text-[10px] font-mono-num font-bold cursor-pointer transition-colors"
                              >
                                Cambiar Boss ($10)
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })()}

            {/* PHASE 2: ACTIVE PLAYING STAGE (IDLE) */}
            {!scoringPlayback && run.phase === 'playing' && (
              <div className="animate-daglatro-stage-enter flex-1 flex flex-col items-center justify-center text-center gap-3 py-2">
                {armedConsumable && (armedConsumable.kind === 'tarot' || armedConsumable.kind === 'spectral') ? (
                  (() => {
                    const aSpec =
                      armedConsumable.kind === 'tarot'
                        ? TAROT_MAP[armedConsumable.tarotId]
                        : SPECTRAL_MAP[armedConsumable.spectralId];
                    return (
                      <div className="p-3 bg-[#1E1B2E] text-white border border-[#C084FC] max-w-lg w-full space-y-2">
                        <div className="font-display text-sm font-bold text-[#E9D5FF]">
                          {armedConsumable.kind === 'spectral' ? 'Espectral armado' : 'Tarot armado'}:{' '}
                          {aSpec.name}
                        </div>
                        <p className="text-xs text-white/80">{aSpec.descriptionEs}</p>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            disabled={
                              orderedSelectedIds.length < aSpec.minSelect ||
                              orderedSelectedIds.length > aSpec.maxSelect
                            }
                            onClick={() => handleUseConsumable(armedConsumable)}
                          >
                            Aplicar ({orderedSelectedIds.length}/{aSpec.maxSelect})
                          </TacticalButton>
                          <TacticalButton
                            variant="outline"
                            size="sm"
                            onClick={() => setArmedConsumableId(null)}
                          >
                            Cancelar
                          </TacticalButton>
                        </div>
                      </div>
                    );
                  })()
                ) : orderedSelectedIds.length > 0 ? (
                  <div className="space-y-1 sm:space-y-2">
                    <div className="daglatro-landscape-hide text-xs font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Vista previa de jugada
                    </div>
                    <div className="font-display text-xl sm:text-3xl font-bold text-[#111316] dark:text-white leading-tight">
                      {handPreview.handName}{' '}
                      <span className="text-sm sm:text-base font-mono-num text-[#D97706] dark:text-[#FFE600]">
                        Nv.{handPreview.level}
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-[#525866] dark:text-[#94A3B8] font-mono-num">
                      {handPreview.scoringCardIds.length} carta(s) puntúan ·{' '}
                      {handPreview.displayChips} Chips × {handPreview.displayMult} Mult base
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-w-md">
                    <div className="font-display text-sm sm:text-lg font-bold text-[#111316] dark:text-white">
                      Elige cartas de tu mano para jugar o descartar
                    </div>
                    <p className="daglatro-landscape-hide text-xs text-[#525866] dark:text-[#94A3B8]">
                      Evalúa primero las cartas que puntúan de izquierda a derecha, luego las cartas en mano y por último tus Comodines de izquierda a derecha.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* PHASE 3: CASH OUT — Line-by-line animated breakdown + Total particle burst */}
            {!scoringPlayback && run.phase === 'cash_out' && run.cashOut && (() => {
              const cashLines: Array<{
                key: string;
                label: string;
                amount: number;
                amountText?: string;
                colorCls: string;
              }> = [
                {
                  key: 'blind',
                  label: 'Recompensa Blind',
                  amount: run.cashOut.blindReward,
                  colorCls: 'text-[#FBBF24]',
                },
                {
                  key: 'hands',
                  label: `Manos restantes (${run.cashOut.remainingHands} × $1)`,
                  amount: run.cashOut.handsBonus,
                  colorCls: 'text-[#38BDF8]',
                },
                {
                  key: 'interest',
                  label: `Interés ($1 cada $5, máx $${run.cashOut.interestCap})`,
                  amount: run.cashOut.interestEarned,
                  colorCls: 'text-[#FBBF24]',
                },
                ...run.cashOut.jokerPayouts.map((jp, idx) => ({
                  key: `joker-${idx}`,
                  label: jp.name,
                  amount: jp.amount,
                  colorCls: 'text-[#4ADE80]',
                })),
                ...(run.cashOut.baseCoinsEarned > 0
                  ? [
                      {
                        key: 'base-coins',
                        label: 'Monedas Folio (Juego base)',
                        amount: run.cashOut.baseCoinsEarned,
                        amountText: `+${run.cashOut.baseCoinsEarned} monedas`,
                        colorCls: 'text-[#FFE600]',
                      },
                    ]
                  : []),
              ];
              const isTotalVisible = cashOutRevealStep > cashLines.length;
              const skipCashOutAnimation = () => {
                if (cashOutAnimDone || !run.cashOut) return;
                setCashOutRevealStep(cashLines.length + 1);
                setCashOutAnimDone(true);
                setCashOutDisplayTotal(run.cashOut.totalEarned);
                soundEngine.playDaglatroCashOutTotal();
              };

              return (
                <div className="flex-1 flex flex-col items-center justify-center py-2">
                  <div
                    data-testid="daglatro-cashout-panel"
                    onClick={skipCashOutAnimation}
                    className="w-full max-w-md bg-[#161B24] text-white border border-[#FFE600]/65 p-4 sm:p-5 space-y-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="font-display text-lg font-bold text-[#FFE600]">
                        ¡{run.cashOut.blindName} superada!
                      </span>
                      <span className="font-mono-num text-[11px] text-white/60">
                        {cashOutAnimDone ? 'Resumen completo' : 'Calculando...'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs font-mono-num min-h-[96px]">
                      {cashLines.map((line, idx) => {
                        const visible = cashOutRevealStep >= idx + 1;
                        if (!visible) return null;
                        return (
                          <div
                            key={line.key}
                            data-testid={`cashout-line-${idx}`}
                            className="flex justify-between animate-daglatro-cashout-line"
                          >
                            <span className="text-white/80">{line.label}</span>
                            <span className={`${line.colorCls} font-bold`}>
                              {line.amountText ?? `+$${line.amount}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Total row with golden particle burst */}
                    <div className="relative pt-2.5 border-t border-white/15 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-white/90">
                        Total ganado
                      </span>
                      <div className="relative flex items-center justify-end">
                        {isTotalVisible && cashOutAnimDone && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex items-center justify-center"
                          >
                            {CASHOUT_SPARKS.map((sp, sIdx) => (
                              <span
                                key={sIdx}
                                className="absolute rounded-full bg-[#FFE600] shadow-[0_0_8px_#FACC15] animate-daglatro-cashout-spark"
                                style={
                                  {
                                    width: `${sp.size}px`,
                                    height: `${sp.size}px`,
                                    '--spark-x': sp.x,
                                    '--spark-y': sp.y,
                                    animationDelay: sp.delay,
                                  } as React.CSSProperties
                                }
                              />
                            ))}
                          </div>
                        )}
                        <span
                          data-testid="daglatro-cashout-total"
                          className={`font-mono-num text-2xl font-bold text-[#4ADE80] drop-shadow-[0_0_12px_rgba(74,222,128,0.45)] ${
                            isTotalVisible ? 'animate-daglatro-cashout-total' : 'opacity-25'
                          }`}
                        >
                          +${isTotalVisible ? cashOutDisplayTotal : 0}
                        </span>
                      </div>
                    </div>

                    <TacticalButton
                      variant="hazard"
                      className="w-full"
                      disabled={Boolean(phaseTransition)}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playDaglatroCashOut();
                        triggerPhaseTransition('shop_sweep', () => {
                          setRun((prev) =>
                            enterShopFromCashOut(
                              prev,
                              unlockedJokerIds,
                              Math.random,
                              unlockedUmamusumeIds,
                              unlockedWarframeIds,
                              unlockedHonkaiIds,
                              unlockedFateUbwIds
                            )
                          );
                        });
                      }}
                    >
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                      {cashOutAnimDone
                        ? 'Cobrar y entrar en la Tienda'
                        : 'Saltar y entrar en la Tienda'}
                    </TacticalButton>
                  </div>
                </div>
              );
            })()}

            {/* PHASE 4: SHOP (3-ZONE BALATRO LAYOUT) */}
            {!scoringPlayback && run.phase === 'shop' && (
              <div className="animate-daglatro-stage-enter space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="font-display text-base font-bold text-[#111316] dark:text-white">
                      Tienda · Ante {run.ante}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                      ({getEffectiveShopSlots(run)} espacios · {run.vouchers.length} vales)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <TacticalButton
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        setRun((prev) =>
                          rerollShop(
                            prev,
                            unlockedJokerIds,
                            Math.random
                          )
                        );
                      }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      {run.freeRerollsRemaining > 0
                        ? `Reroll GRATIS (${run.freeRerollsRemaining})`
                        : `Reroll ($${run.rerollCost})`}
                    </TacticalButton>
                    {shopBigSkipTag && (
                      <TacticalButton
                        variant="outline"
                        size="sm"
                        data-testid="shop-skip-big-blind-btn"
                        title={`${shopBigSkipTag.name}: ${shopBigSkipTag.descriptionEs}`}
                        onClick={() => {
                          const res = skipUpcomingBigBlindFromShop(
                            run,
                            Math.random,
                            unlockedJokerIds,
                            unlockedUmamusumeIds,
                            unlockedWarframeIds,
                            unlockedHonkaiIds,
                            unlockedFateUbwIds
                          );
                          if (res.ok) {
                            soundEngine.playDaglatroBlindSkip();
                            setSkippedBlindsInAnte((prev) => ({
                              ante: run.ante,
                              small: prev.ante === run.ante && prev.small,
                              big: true,
                            }));
                            setPendingTearPackId(
                              res.run.phase === 'booster_open' && res.run.openedBooster
                                ? res.run.openedBooster.packId
                                : null
                            );
                            setRun(res.run);
                          }
                        }}
                      >
                        <SkipForward className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                        Omitir Big ({shopBigSkipTag.name})
                      </TacticalButton>
                    )}
                    <TacticalButton
                      variant="hazard"
                      size="sm"
                      disabled={Boolean(phaseTransition) || Boolean(run.pendingFireflyEPick)}
                      title={
                        run.pendingFireflyEPick
                          ? 'Elige 2 Comodines para el sacrificio de Firefly E antes de continuar'
                          : undefined
                      }
                      data-testid="shop-next-blind-btn"
                      onClick={() => {
                        if (run.pendingFireflyEPick) return;
                        triggerPhaseTransition('briefcase', () => {
                          setRun((prev) => applyActiveHandSort(leaveShopAndStartNextBlind(prev)));
                        });
                      }}
                    >
                      {run.pendingFireflyEPick ? 'Sacrificio Firefly E' : 'Siguiente Blind'}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </TacticalButton>
                  </div>
                </div>

                {run.pendingFireflyEPick && (() => {
                  const candidates = getFireflyECandidateJokers(run);
                  return (
                    <div
                      data-testid="firefly-e-sacrifice-panel"
                      className="p-3 bg-[#1A1228] text-white border border-[#C084FC]/70 shadow-[0_0_24px_rgba(168,85,247,0.28)] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-bold text-[#FACC15]">
                            Firefly E · Sacrificio de Tienda ({fireflyPickIds.length}/2)
                          </div>
                          <p className="text-xs text-white/80">
                            Elige 2 Comodines para destruir; 1 regresará aleatoriamente con Edición (Foil, Holographic, Polychrome o Negative).
                          </p>
                        </div>
                        <TacticalButton
                          variant="hazard"
                          size="sm"
                          disabled={fireflyPickIds.length !== 2}
                          data-testid="firefly-e-confirm-btn"
                          onClick={() => {
                            const res = resolveFireflyESacrifice(run, fireflyPickIds, Math.random);
                            if (res.ok) {
                              const revived = res.run.jokers[res.run.jokers.length - 1];
                              if (res.edition && res.edition !== 'base' && revived) {
                                triggerEditionAnimation(revived.instanceId, res.edition);
                              } else {
                                soundEngine.playDaglatroCardSelect(true);
                              }
                              setFireflyPickIds([]);
                              setRun(res.run);
                            }
                          }}
                        >
                          Sacrificar y Renacer ({fireflyPickIds.length}/2)
                        </TacticalButton>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {candidates.map((cand) => {
                          const cSpec = getAnyJokerSpec(cand.jokerId);
                          const isPicked = fireflyPickIds.includes(cand.instanceId);
                          return (
                            <button
                              key={cand.instanceId}
                              type="button"
                              onClick={() => {
                                soundEngine.playDaglatroCardSelect(!isPicked);
                                setFireflyPickIds((prev) => {
                                  if (prev.includes(cand.instanceId)) {
                                    return prev.filter((id) => id !== cand.instanceId);
                                  }
                                  if (prev.length >= 2) {
                                    return [prev[1], cand.instanceId];
                                  }
                                  return [...prev, cand.instanceId];
                                });
                              }}
                              className={`p-2 border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                                isPicked
                                  ? 'bg-[#3B0764] border-[#FFE600] ring-1 ring-[#FFE600]'
                                  : 'bg-[#121622] border-white/15 hover:border-[#C084FC]'
                              }`}
                            >
                              <ResilientImage
                                src={cSpec?.imageUrl}
                                alt={cSpec?.name ?? cand.jokerId}
                                className="w-8 h-10 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate text-white">
                                  {cSpec?.name ?? cand.jokerId}
                                </div>
                                <div className="text-[10px] font-mono-num text-[#FBBF24]">
                                  {isPicked ? 'Seleccionado' : cSpec?.rarity ?? 'Comodín'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {unlockedJokerIds.length === 0 && (
                  <div className="p-2.5 bg-[#161B24] text-white border border-[#FFE600]/45 flex items-center gap-2 text-xs">
                    <Lock className="w-4 h-4 text-[#FFE600] shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Pool de Comodines vacío (0/150):</strong> abre <strong>Sobres de Balatro</strong> en el apartado <strong>Sobres</strong> del juego base para desbloquear Jokers y que aparezcan en Tienda y Buffoon Packs.
                    </span>
                  </div>
                )}

                {/* ZONE 1: TOP INDIVIDUAL CARD OFFERS */}
                <div className="space-y-2">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Zona superior · Comodines, Consumibles{hasVoucher(run, 'magic-trick') ? ' y Cartas de Juego' : ''}
                  </div>
                  <div
                    className={`grid grid-cols-2 ${
                      run.shopOffers.length >= 4
                        ? 'lg:grid-cols-4'
                        : run.shopOffers.length === 3
                        ? 'sm:grid-cols-3'
                        : 'sm:grid-cols-2'
                    } gap-2.5`}
                  >
                    {run.shopOffers.map((offer) => {
                      if (offer.kind === 'joker') {
                        const spec = getAnyJokerSpec(offer.jokerId);
                        const baseCard =
                          BALATRO_CARD_MAP[offer.jokerId] ?? CARD_MAP[offer.jokerId];
                        const actualEdition = offer.edition ?? 'base';
                        const isEditionRevealed =
                          actualEdition === 'base' || revealedShopOfferIds.includes(offer.offerId);
                        const offerEdition: CardEdition = isEditionRevealed ? actualEdition : 'base';
                        const isPulsingEdition = pulsingShopOfferId === offer.offerId;
                        const editionSpec = EDITION_SPECS[offerEdition];
                        const tooltipKey = `shop-offer-${offer.offerId}`;
                        const tooltipTarget: HoveredTooltipTarget = {
                          kind: 'shop_joker',
                          jokerId: offer.jokerId,
                          edition: offerEdition,
                          cost: offer.cost,
                          eternal: offer.eternal,
                          perishableRoundsLeft: offer.perishableRoundsLeft,
                          rental: offer.rental,
                        };
                        return (
                          <div
                            key={offer.offerId}
                            tabIndex={0}
                            onMouseEnter={(e) =>
                              openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                            }
                            onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                            onFocus={(e) =>
                              openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                            }
                            onBlur={() => closeHoverTooltip(tooltipKey)}
                            className={`p-2 bg-[#161B24] text-white border outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                              offer.sold
                                ? 'border-white/10 opacity-45'
                                : RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                            } flex flex-col justify-between gap-1.5`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                                  {spec?.rarity}
                                </span>
                                {offerEdition !== 'base' && (
                                  <span
                                    className={`px-1 py-0.5 font-bold ${EDITION_BADGE_CLS[offerEdition]} ${
                                      isPulsingEdition ? 'animate-daglatro-edition-hit' : ''
                                    }`}
                                  >
                                    {editionSpec.shortLabel}
                                  </span>
                                )}
                              </div>
                              <span className="text-[#FBBF24] font-bold text-xs shrink-0">${offer.cost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1">
                              {(() => {
                                const shopGlowCls = getJokerEditionGlowCls(offerEdition);
                                const shopOverlayCls = getJokerEditionOverlayCls(offerEdition);
                                return baseCard ? (
                                  <div
                                    className={`relative w-[62px] py-0.5 rounded-[4px] ${
                                      isPulsingEdition ? 'animate-daglatro-edition-hit' : ''
                                    } ${shopGlowCls}`}
                                  >
                                    <div
                                      className={
                                        offerEdition === 'negative'
                                          ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                          : ''
                                      }
                                    >
                                      <CollectibleCard
                                        card={getJokerRenderCard(baseCard, offerEdition)}
                                        finishId={editionSpec.finishId}
                                        serial={spec?.number ?? 1}
                                        interactiveTilt
                                        enableWebGL={false}
                                        fluidSize
                                        eager
                                      />
                                    </div>
                                    {shopOverlayCls && (
                                      <div
                                        aria-hidden="true"
                                        className={`pointer-events-none absolute inset-0 z-[24] rounded-[4px] overflow-hidden opacity-90 ${shopOverlayCls}`}
                                      />
                                    )}
                                  </div>
                                ) : (
                                  <div
                                    className={`relative w-11 h-14 flex items-center justify-center overflow-hidden rounded-[4px] ${
                                      isPulsingEdition ? 'animate-daglatro-edition-hit' : ''
                                    } ${shopGlowCls}`}
                                  >
                                    <ResilientImage
                                      src={spec?.imageUrl}
                                      alt={spec?.name}
                                      className={`max-w-full max-h-full object-contain ${
                                        offerEdition === 'negative'
                                          ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                          : ''
                                      }`}
                                    />
                                    {shopOverlayCls && (
                                      <div
                                        aria-hidden="true"
                                        className={`pointer-events-none absolute inset-0 z-[24] overflow-hidden opacity-90 ${shopOverlayCls}`}
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                              {(offer.eternal ||
                                (offer.perishableRoundsLeft !== undefined &&
                                  offer.perishableRoundsLeft !== null) ||
                                offer.rental) && (
                                <div className="flex flex-wrap items-center justify-center gap-1 text-[9px] font-mono-num font-bold">
                                  {offer.eternal && (
                                    <span className="px-1 py-0.5 bg-[#581C87] border border-[#C084FC] text-white">
                                      Eternal
                                    </span>
                                  )}
                                  {offer.perishableRoundsLeft !== undefined &&
                                    offer.perishableRoundsLeft !== null && (
                                      <span className="px-1 py-0.5 bg-[#1E3A8A] border border-[#93C5FD] text-white">
                                        Perishable ({offer.perishableRoundsLeft})
                                      </span>
                                    )}
                                  {offer.rental && (
                                    <span className="px-1 py-0.5 bg-[#78350F] border border-[#FBBF24] text-[#FDE68A]">
                                      Rental -$3
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="w-full text-xs font-bold leading-tight truncate">
                                {spec?.name}
                              </div>
                            </div>
                            <TacticalButton
                              variant="hazard"
                              size="sm"
                              disabled={offer.sold}
                              onClick={() => {
                                setHoveredTooltip(null);
                                const res = buyShopOffer(
                                  run,
                                  offer.offerId,
                                  'keep',
                                  Math.random,
                                  unlockedJokerIds
                                );
                                if (res.ok) {
                                  const boughtJoker = res.run.jokers[res.run.jokers.length - 1];
                                  if (actualEdition !== 'base' && boughtJoker) {
                                    triggerEditionAnimation(boughtJoker.instanceId, actualEdition);
                                  } else {
                                    soundEngine.playDaglatroCashOut();
                                  }
                                  setRun(res.run);
                                } else {
                                  setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                }
                              }}
                            >
                              {offer.sold ? 'Vendido' : `Comprar $${offer.cost}`}
                            </TacticalButton>
                          </div>
                        );
                      }

                      if (offer.kind === 'playing_card') {
                        const cardCost = offer.cost ?? getPlayingCardShopCost(offer.card, run);
                        const actualCardEdition = getPlayingCardEdition(offer.card);
                        const isCardEditionRevealed =
                          actualCardEdition === 'base' ||
                          revealedShopOfferIds.includes(offer.offerId);
                        const displayedCard = isCardEditionRevealed
                          ? offer.card
                          : { ...offer.card, edition: 'base' as const };
                        return (
                          <div
                            key={offer.offerId}
                            className={`p-2 bg-[#161B24] text-white border ${
                              offer.sold ? 'border-white/10 opacity-45' : 'border-[#38BDF8]/45'
                            } flex flex-col justify-between gap-1.5`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span className="text-[#93C5FD] font-bold">Carta de Juego</span>
                              <span className="text-[#FBBF24] font-bold text-xs">${cardCost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1">
                              <PlayingCardTile
                                card={displayedCard}
                                compact
                                editionTriggerActive={pulsingShopOfferId === offer.offerId}
                              />
                              <div className="w-full text-[11px] font-bold leading-tight truncate">
                                {formatCardLabel(displayedCard)}
                              </div>
                            </div>
                            <TacticalButton
                              variant="hazard"
                              size="sm"
                              disabled={offer.sold}
                              onClick={() => {
                                setHoveredTooltip(null);
                                const res = buyShopOffer(
                                  run,
                                  offer.offerId,
                                  'keep',
                                  Math.random,
                                  unlockedJokerIds
                                );
                                if (res.ok) {
                                  if (actualCardEdition !== 'base') {
                                    soundEngine.playBalatroEdition(actualCardEdition);
                                  } else {
                                    soundEngine.playDaglatroCashOut();
                                  }
                                  setRun(res.run);
                                } else {
                                  setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                }
                              }}
                            >
                              {offer.sold ? 'Comprada' : `Añadir al mazo $${cardCost}`}
                            </TacticalButton>
                          </div>
                        );
                      }

                      const isPlanet = offer.kind === 'planet';
                      const isSpectral = offer.kind === 'spectral';
                      const pSpec = isPlanet ? PLANET_MAP[offer.planetId] : null;
                      const sSpec = isSpectral ? SPECTRAL_MAP[offer.spectralId] : null;
                      const tSpec = offer.kind === 'tarot' ? TAROT_MAP[offer.tarotId] : null;
                      const name = pSpec?.name ?? sSpec?.name ?? tSpec?.name ?? '';
                      const imgUrl = pSpec?.imageUrl ?? sSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                      const canDirectUse = isPlanet || ((sSpec?.maxSelect ?? tSpec?.maxSelect ?? 1) === 0);
                      const tooltipKey = `shop-offer-${offer.offerId}`;
                      const tooltipTarget: HoveredTooltipTarget = isPlanet
                        ? {
                            kind: 'planet',
                            planetId: offer.planetId,
                            price: offer.cost,
                            priceLabel: 'cost',
                          }
                        : isSpectral
                        ? {
                            kind: 'spectral',
                            spectralId: offer.spectralId,
                            price: offer.cost,
                            priceLabel: 'cost',
                          }
                        : {
                            kind: 'tarot',
                            tarotId: offer.tarotId,
                            price: offer.cost,
                            priceLabel: 'cost',
                          };

                      return (
                        <div
                          key={offer.offerId}
                          tabIndex={0}
                          onMouseEnter={(e) =>
                            openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                          }
                          onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                          onFocus={(e) =>
                            openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                          }
                          onBlur={() => closeHoverTooltip(tooltipKey)}
                          className={`p-2 bg-[#161B24] text-white border outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                            offer.sold ? 'border-white/10 opacity-45' : 'border-white/15'
                          } flex flex-col justify-between gap-1.5`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono-num">
                            <span
                              className={
                                isPlanet
                                  ? 'text-[#38BDF8]'
                                  : isSpectral
                                  ? 'text-[#67E8F9]'
                                  : 'text-[#C084FC]'
                              }
                            >
                              {isPlanet ? 'Planeta' : isSpectral ? 'Spectral' : 'Tarot'}
                            </span>
                            <span className="text-[#FBBF24] font-bold text-xs">${offer.cost}</span>
                          </div>
                          <div className="flex flex-col items-center text-center gap-1">
                            <ResilientImage
                              src={imgUrl}
                              alt={name}
                              className="w-10 h-14 object-contain"
                            />
                            <div className="w-full text-xs font-bold leading-tight truncate">
                              {name}
                            </div>
                          </div>
                          <div className="flex gap-1">
                            {canDirectUse && (
                              <button
                                type="button"
                                disabled={offer.sold}
                                onClick={() => {
                                  setHoveredTooltip(null);
                                  const res = buyShopOffer(
                                    run,
                                    offer.offerId,
                                    'buy_and_use',
                                    Math.random,
                                    unlockedJokerIds
                                  );
                                  if (res.ok) {
                                    const handledWheel = handleWheelResultFeedback(res.wheelResult);
                                    const hasTargetedFx = Boolean(
                                      res.effect &&
                                        (res.effect.moneyDelta !== 0 ||
                                          res.effect.targetJokerIds.length > 0)
                                    );
                                    if (!handledWheel && !hasTargetedFx) {
                                      soundEngine.playDaglatroConsumable();
                                    }
                                    triggerConsumableVisualEffect(res.effect, {});
                                    setRun(res.run);
                                  } else {
                                    setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                  }
                                }}
                                className="flex-1 py-1 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold hover:bg-white disabled:opacity-40 cursor-pointer"
                              >
                                {offer.sold ? 'Vendido' : 'Usar'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={offer.sold}
                              onClick={() => {
                                setHoveredTooltip(null);
                                const res = buyShopOffer(
                                  run,
                                  offer.offerId,
                                  'keep',
                                  Math.random,
                                  unlockedJokerIds
                                );
                                if (res.ok) {
                                  soundEngine.playDaglatroCashOut();
                                  setRun(res.run);
                                } else {
                                  setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                }
                              }}
                              className="flex-1 py-1 bg-white/15 text-white text-[11px] font-mono-num font-bold hover:bg-white/25 disabled:opacity-40 cursor-pointer"
                            >
                              {offer.sold ? 'Vendido' : 'Guardar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ZONES 2 & 3: VOUCHER SLOT (BOTTOM-LEFT) + BOOSTER PACKS (BOTTOM-RIGHT) */}
                <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3">
                  {/* ZONE 2: ANTE VOUCHER(S) + BOSS REROLL */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Vale del Ante {run.ante}
                      {run.extraVoucherIds.length > 0 ? ` (+${run.extraVoucherIds.length} Tag)` : ''}
                    </div>
                    {(() => {
                      const availableVoucherIds = [
                        ...(run.activeVoucherId ? [run.activeVoucherId] : []),
                        ...run.extraVoucherIds,
                      ];
                      if (availableVoucherIds.length === 0) {
                        return (
                          <div
                            data-testid="daglatro-voucher-slot"
                            className="p-4 bg-[#12161E] text-white/60 border border-dashed border-white/15 text-center text-xs space-y-1"
                          >
                            <div className="font-bold text-white/80">Vale canjeado</div>
                            <p className="text-[11px]">
                              El siguiente Vale aparecerá tras derrotar al Boss Blind de este Ante.
                            </p>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-2" data-testid="daglatro-voucher-slot">
                          {availableVoucherIds.map((vId, vIdx) => {
                            const vSpec = VOUCHER_MAP[vId];
                            if (!vSpec) return null;
                            const vCost = getVoucherCost(vId, run);
                            return (
                              <div
                                key={`${vId}-${vIdx}`}
                                className="p-2.5 bg-[#161B24] text-white border border-[#FFE600]/60 flex flex-col justify-between gap-2"
                              >
                                <div className="flex items-center justify-between text-[10px] font-mono-num">
                                  <span className="px-1.5 py-0.5 bg-[#FFE600]/15 text-[#FFE600] font-bold">
                                    VALE · TIER {vSpec.tier}
                                  </span>
                                  <span className="text-[#FBBF24] font-bold text-xs">${vCost}</span>
                                </div>
                                <div className="flex flex-col items-center text-center gap-1">
                                  <ResilientImage
                                    src={vSpec.imageUrl}
                                    alt={vSpec.name}
                                    className="w-12 h-16 object-contain"
                                  />
                                  <div className="text-xs font-bold leading-tight">{vSpec.name}</div>
                                  <p className="text-[10px] text-white/75 leading-snug">
                                    {vSpec.descriptionEs}
                                  </p>
                                </div>
                                <TacticalButton
                                  variant="hazard"
                                  size="sm"
                                  onClick={() => {
                                    const res = buyVoucher(run, unlockedJokerIds, Math.random, vId);
                                    if (res.ok) {
                                      soundEngine.playDaglatroConsumable();
                                      setRun(res.run);
                                    } else {
                                      setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                    }
                                  }}
                                >
                                  Canjear ${vCost}
                                </TacticalButton>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                    {hasBossRerollVoucher && upcomingAnteBoss && (
                      <div className="p-2.5 bg-[#161B24] border border-[#F87171]/45 space-y-2">
                        <div className="flex items-center gap-2">
                          <ResilientImage
                            src={upcomingAnteBoss.iconUrl}
                            alt={upcomingAnteBoss.name}
                            className="w-6 h-6 object-contain shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono-num uppercase text-white/55">
                              {run.blindType === 'boss'
                                ? `Boss Ante ${run.ante} superada`
                                : `Boss Blind · Ante ${run.ante}`}
                            </div>
                            <div
                              data-testid="shop-boss-name"
                              className="text-xs font-bold text-[#FCA5A5] truncate"
                            >
                              {upcomingAnteBoss.name} ({upcomingAnteBoss.scoreMultiplier}×)
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="shop-reroll-boss-btn"
                          disabled={!bossRerollState.allowed || !bossRerollState.canAfford}
                          onClick={handleRerollBossBlind}
                          className="w-full py-1.5 px-2.5 bg-[#281920] hover:bg-[#3A1E29] disabled:opacity-45 disabled:cursor-not-allowed text-[#FCA5A5] border border-[#F87171]/60 text-[11px] font-mono-num font-bold cursor-pointer transition-colors"
                        >
                          Cambiar Boss Blind ($10)
                        </button>
                        {bossRerollState.reason && (
                          <p className="text-[10px] font-mono-num text-white/55 leading-tight">
                            {bossRerollState.reason}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ZONE 3: BOOSTER PACKS */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Sobres (Booster Packs)
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {run.shopPacks.map((slot) => {
                        const spec = BOOSTER_PACK_MAP[slot.packId];
                        const cost = slot.cost;
                        const kindLabel =
                          spec.kind === 'buffoon'
                            ? `${unlockedJokerIds.length}/150 Jokers`
                            : spec.kind === 'umamusume'
                            ? `${unlockedUmamusumeIds.length}/38 Uma Folio`
                            : spec.kind === 'warframe'
                            ? `${unlockedWarframeIds.length}/25 WF Folio`
                            : spec.kind === 'honkai'
                            ? `${unlockedHonkaiIds.length}/${HONKAI_STANDARD_JOKER_COUNT} HSR Folio`
                            : spec.kind === 'fate-ubw'
                            ? `${unlockedFateUbwIds.length}/10 UBW Folio`
                            : spec.kind === 'folio'
                            ? `${unlockedUmamusumeIds.length + unlockedWarframeIds.length + unlockedHonkaiIds.length + unlockedFateUbwIds.length} Folio`
                            : spec.kind === 'celestial'
                            ? 'Celestial'
                            : spec.kind === 'arcana'
                            ? 'Arcana'
                            : spec.kind === 'standard'
                            ? 'Estándar'
                            : 'Espectral';
                        const kindCls =
                          spec.kind === 'buffoon'
                            ? 'text-[#FFE600] font-bold'
                            : spec.kind === 'umamusume'
                            ? 'text-[#34D399] font-bold'
                            : spec.kind === 'warframe'
                            ? 'text-[#FBBF24] font-bold'
                            : spec.kind === 'honkai'
                            ? 'text-[#E879F9] font-bold'
                            : spec.kind === 'fate-ubw'
                            ? 'text-[#F87171] font-bold'
                            : spec.kind === 'folio'
                            ? 'text-[#FFE600] font-bold'
                            : spec.kind === 'celestial'
                            ? 'text-[#38BDF8]'
                            : spec.kind === 'standard'
                            ? 'text-[#93C5FD]'
                            : spec.kind === 'spectral'
                            ? 'text-[#22D3EE] font-bold'
                            : 'text-[#C084FC]';
                        const isFolioEmpty =
                          unlockedUmamusumeIds.length === 0 &&
                          unlockedWarframeIds.length === 0 &&
                          unlockedHonkaiIds.length === 0 &&
                          unlockedFateUbwIds.length === 0;
                        const isPackDisabled =
                          slot.opened ||
                          (spec.kind === 'buffoon' && unlockedJokerIds.length === 0) ||
                          (spec.kind === 'umamusume' && unlockedUmamusumeIds.length === 0) ||
                          (spec.kind === 'warframe' && unlockedWarframeIds.length === 0) ||
                          (spec.kind === 'honkai' && unlockedHonkaiIds.length === 0) ||
                          (spec.kind === 'fate-ubw' && unlockedFateUbwIds.length === 0) ||
                          (spec.kind === 'folio' && isFolioEmpty);
                        const tooltipKey = `shop-pack-${slot.slotId}`;
                        const tooltipTarget: HoveredTooltipTarget = {
                          kind: 'pack',
                          packId: slot.packId,
                          cost,
                        };
                        return (
                          <div
                            key={slot.slotId}
                            tabIndex={0}
                            onMouseEnter={(e) =>
                              openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                            }
                            onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                            onFocus={(e) =>
                              openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                            }
                            onBlur={() => closeHoverTooltip(tooltipKey)}
                            className={`p-2 bg-[#161B24] text-white border outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                              slot.opened
                                ? 'border-white/10 opacity-45'
                                : spec.kind === 'umamusume'
                                ? 'border-[#10B981]/75 shadow-[0_0_16px_rgba(16,185,129,0.18)]'
                                : spec.kind === 'warframe'
                                ? 'border-[#F59E0B]/80 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                                : spec.kind === 'honkai'
                                ? 'border-[#A855F7]/80 shadow-[0_0_16px_rgba(168,85,247,0.24)]'
                                : spec.kind === 'fate-ubw'
                                ? 'border-[#DC2626]/80 shadow-[0_0_16px_rgba(220,38,38,0.26)]'
                                : spec.kind === 'folio'
                                ? 'border-[#FFE600]/85 shadow-[0_0_18px_rgba(255,230,0,0.22)]'
                                : spec.kind === 'buffoon'
                                ? 'border-[#FFE600]/65'
                                : spec.kind === 'spectral'
                                ? 'border-[#22D3EE]/60'
                                : 'border-white/20'
                            } flex flex-col justify-between gap-1.5`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span className={kindCls}>{kindLabel}</span>
                              <span className="text-[#FBBF24] font-bold text-xs">${cost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1">
                              <ResilientImage
                                src={spec.imageUrl}
                                alt={spec.name}
                                className="w-11 h-14 object-contain"
                              />
                              <div className="w-full text-xs font-bold leading-tight truncate">
                                {spec.name}
                              </div>
                            </div>
                            <TacticalButton
                              variant={
                                spec.kind === 'buffoon' ||
                                spec.kind === 'umamusume' ||
                                spec.kind === 'warframe' ||
                                spec.kind === 'honkai' ||
                                spec.kind === 'fate-ubw' ||
                                spec.kind === 'folio'
                                  ? 'hazard'
                                  : 'primary'
                              }
                              size="sm"
                              disabled={isPackDisabled}
                              onClick={() => {
                                setHoveredTooltip(null);
                                const res = openShopBoosterPack(
                                  run,
                                  slot.slotId,
                                  unlockedJokerIds,
                                  Math.random,
                                  unlockedUmamusumeIds,
                                  unlockedWarframeIds,
                                  unlockedHonkaiIds,
                                  unlockedFateUbwIds
                                );
                                if (res.ok) {
                                  setPackSelectedCardIds([]);
                                  setPendingTearPackId(slot.packId);
                                  setRun(res.run);
                                } else {
                                  setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                }
                              }}
                            >
                              {slot.opened
                                ? 'Abierto'
                                : spec.kind === 'buffoon' && unlockedJokerIds.length === 0
                                  ? 'Sin Jokers'
                                  : spec.kind === 'umamusume' && unlockedUmamusumeIds.length === 0
                                  ? 'Sin Umamusume'
                                  : spec.kind === 'warframe' && unlockedWarframeIds.length === 0
                                  ? 'Sin Warframes'
                                  : spec.kind === 'honkai' && unlockedHonkaiIds.length === 0
                                  ? 'Sin Honkai'
                                  : spec.kind === 'fate-ubw' && unlockedFateUbwIds.length === 0
                                  ? 'Sin Fate: UBW'
                                  : spec.kind === 'folio' && isFolioEmpty
                                  ? 'Sin Folio'
                                  : `Abrir $${cost}`}
                            </TacticalButton>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PHASE 5: BOOSTER PACK OPENING */}
            {!scoringPlayback && run.phase === 'booster_open' && run.openedBooster && pendingTearPackId && (
              <DaglatroPackTearStage
                packId={pendingTearPackId}
                onTearComplete={() => setPendingTearPackId(null)}
              />
            )}

            {!scoringPlayback && run.phase === 'booster_open' && run.openedBooster && !pendingTearPackId && (
              <div className="animate-daglatro-stage-enter space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#111316] dark:text-white">
                      {BOOSTER_PACK_MAP[run.openedBooster.packId].name}
                    </h3>
                    <p className="text-xs font-mono-num text-[#525866] dark:text-[#94A3B8]">
                      {boosterClosing
                        ? 'Aplicando efecto de la carta...'
                        : `Elige ${run.openedBooster.picksRemaining} carta(s)${
                            run.openedBooster.packHand
                              ? ` · Selecciona de tu mano abajo (${orderedPackSelectedIds.length} sel.)`
                              : ''
                          }`}
                    </p>
                  </div>
                  <TacticalButton
                    variant="outline"
                    size="sm"
                    disabled={isBoosterLocked}
                    onClick={() => {
                      if (boosterClosingRef.current || isBoosterLocked) return;
                      soundEngine.playUiSwitch('tab');
                      setPackSelectedCardIds([]);
                      setArmedConsumableId(null);
                      const next = skipBoosterPack(
                        run,
                        Math.random,
                        unlockedJokerIds,
                        unlockedUmamusumeIds,
                        unlockedWarframeIds,
                        unlockedHonkaiIds,
                        unlockedFateUbwIds
                      );
                      if (next === run) return;
                      setPendingTearPackId(
                        next.phase === 'booster_open' && next.openedBooster
                          ? next.openedBooster.packId
                          : null
                      );
                      if (next.phase !== 'booster_open') {
                        boosterClosingRef.current = true;
                        setBoosterClosingFinalRun(next);
                        triggerPhaseTransition('booster_exit', () => {
                          setRun(next);
                          setBoosterClosingFinalRun(null);
                          boosterClosingRef.current = false;
                        });
                      } else {
                        boosterClosingRef.current = false;
                        setBoosterClosingFinalRun(null);
                        setRun(next);
                      }
                    }}
                  >
                    Saltar sobre
                  </TacticalButton>
                </div>

                {armedConsumable &&
                  (armedConsumable.kind === 'tarot' || armedConsumable.kind === 'spectral') &&
                  run.openedBooster.packHand &&
                  run.openedBooster.packHand.length > 0 &&
                  (() => {
                    const aSpec =
                      armedConsumable.kind === 'tarot'
                        ? TAROT_MAP[armedConsumable.tarotId]
                        : SPECTRAL_MAP[armedConsumable.spectralId];
                    return (
                      <div className="p-3 bg-[#1E1B2E] text-white border border-[#C084FC] w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="space-y-0.5 text-left">
                          <div className="font-display text-sm font-bold text-[#E9D5FF]">
                            {armedConsumable.kind === 'spectral' ? 'Espectral armado' : 'Tarot armado'}:{' '}
                            {aSpec.name}
                          </div>
                          <p className="text-xs text-white/80">{aSpec.descriptionEs}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            disabled={
                              isBoosterLocked ||
                              orderedPackSelectedIds.length < aSpec.minSelect ||
                              orderedPackSelectedIds.length > aSpec.maxSelect
                            }
                            onClick={() => handleUseConsumable(armedConsumable)}
                          >
                            Aplicar ({orderedPackSelectedIds.length}/{aSpec.maxSelect})
                          </TacticalButton>
                          <TacticalButton
                            variant="outline"
                            size="sm"
                            disabled={isBoosterLocked}
                            onClick={() => setArmedConsumableId(null)}
                          >
                            Cancelar
                          </TacticalButton>
                        </div>
                      </div>
                    );
                  })()}

                <div
                  className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 ${
                    isBoosterLocked ? 'pointer-events-none opacity-85' : ''
                  }`}
                >
                  {run.openedBooster.options.map((opt) => {
                    if (opt.kind === 'joker') {
                      const spec = getAnyJokerSpec(opt.jokerId);
                      const baseCard =
                        BALATRO_CARD_MAP[opt.jokerId] ?? CARD_MAP[opt.jokerId];
                      const optEdition = opt.edition ?? 'base';
                      const editionSpec = EDITION_SPECS[optEdition];
                      const tooltipKey = `booster-opt-${opt.optionId}`;
                      const tooltipTarget: HoveredTooltipTarget = {
                        kind: 'booster_joker',
                        jokerId: opt.jokerId,
                        edition: optEdition,
                        eternal: opt.eternal,
                        perishableRoundsLeft: opt.perishableRoundsLeft,
                        rental: opt.rental,
                      };
                      return (
                        <div
                          key={opt.optionId}
                          tabIndex={0}
                          onMouseEnter={(e) =>
                            openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                          }
                          onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                          onFocus={(e) =>
                            openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                          }
                          onBlur={() => closeHoverTooltip(tooltipKey)}
                          className={`p-2.5 bg-[#161B24] text-white border outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                            RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                          } flex flex-col justify-between gap-1.5`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                            <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                              {spec?.rarity}
                            </span>
                            {optEdition !== 'base' ? (
                              <span className={`px-1 py-0.5 font-bold ${EDITION_BADGE_CLS[optEdition]}`}>
                                {editionSpec.shortLabel}
                              </span>
                            ) : (
                              <span className="text-white/60">#{String(spec?.number ?? 0).padStart(3, '0')}</span>
                            )}
                          </div>
                          <div className="flex flex-col items-center text-center gap-1">
                            {(() => {
                              const optGlowCls = getJokerEditionGlowCls(optEdition);
                              const optOverlayCls = getJokerEditionOverlayCls(optEdition);
                              return baseCard ? (
                                <div className={`relative w-[74px] py-0.5 rounded-[4px] ${optGlowCls}`}>
                                  <div
                                    className={
                                      optEdition === 'negative'
                                        ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                        : ''
                                    }
                                  >
                                    <CollectibleCard
                                      card={getJokerRenderCard(baseCard, optEdition)}
                                      finishId={editionSpec.finishId}
                                      serial={spec?.number ?? 1}
                                      interactiveTilt
                                      enableWebGL={false}
                                      fluidSize
                                      eager
                                    />
                                  </div>
                                  {optOverlayCls && (
                                    <div
                                      aria-hidden="true"
                                      className={`pointer-events-none absolute inset-0 z-[24] rounded-[4px] overflow-hidden opacity-90 ${optOverlayCls}`}
                                    />
                                  )}
                                </div>
                              ) : (
                                <div
                                  className={`relative w-14 h-18 flex items-center justify-center overflow-hidden rounded-[4px] ${optGlowCls}`}
                                >
                                  <ResilientImage
                                    src={spec?.imageUrl}
                                    alt={spec?.name}
                                    className={`max-w-full max-h-full object-contain drop-shadow ${
                                      optEdition === 'negative'
                                        ? 'invert hue-rotate-180 contrast-125 brightness-95'
                                        : ''
                                    }`}
                                  />
                                  {optOverlayCls && (
                                    <div
                                      aria-hidden="true"
                                      className={`pointer-events-none absolute inset-0 z-[24] overflow-hidden opacity-90 ${optOverlayCls}`}
                                    />
                                  )}
                                </div>
                              );
                            })()}
                            {(opt.eternal ||
                              (opt.perishableRoundsLeft !== undefined &&
                                opt.perishableRoundsLeft !== null) ||
                              opt.rental) && (
                              <div className="flex flex-wrap items-center justify-center gap-1 text-[9px] font-mono-num font-bold">
                                {opt.eternal && (
                                  <span className="px-1 py-0.5 bg-[#581C87] border border-[#C084FC] text-white">
                                    Eternal
                                  </span>
                                )}
                                {opt.perishableRoundsLeft !== undefined &&
                                  opt.perishableRoundsLeft !== null && (
                                    <span className="px-1 py-0.5 bg-[#1E3A8A] border border-[#93C5FD] text-white">
                                      Perishable ({opt.perishableRoundsLeft})
                                    </span>
                                  )}
                                {opt.rental && (
                                  <span className="px-1 py-0.5 bg-[#78350F] border border-[#FBBF24] text-[#FDE68A]">
                                    Rental -$3
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="w-full text-xs font-bold leading-tight truncate">
                              {spec?.name}
                            </div>
                          </div>
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            disabled={isBoosterLocked}
                            onClick={() => {
                              if (boosterClosingRef.current || isBoosterLocked) return;
                              setHoveredTooltip(null);
                              setArmedConsumableId(null);
                              const res = pickBoosterOption(
                                run,
                                opt.optionId,
                                orderedPackSelectedIds,
                                Math.random,
                                unlockedJokerIds,
                                unlockedUmamusumeIds,
                                unlockedWarframeIds,
                                unlockedHonkaiIds,
                                unlockedFateUbwIds
                              );
                              if (res.ok) {
                                const addedJoker = res.run.jokers[res.run.jokers.length - 1];
                                if (optEdition !== 'base' && addedJoker) {
                                  triggerEditionAnimation(addedJoker.instanceId, optEdition);
                                } else {
                                  soundEngine.playDaglatroCardSelect(true);
                                }
                                setPackSelectedCardIds([]);
                                settleBoosterPickResult(
                                  res.run,
                                  res.closingBoosterSnapshot,
                                  optEdition !== 'base'
                                );
                              } else {
                                setRun((prev) => ({ ...prev, statusBanner: res.message }));
                              }
                            }}
                          >
                            Elegir
                          </TacticalButton>
                        </div>
                      );
                    }

                    if (opt.kind === 'playing_card') {
                      return (
                        <div
                          key={opt.optionId}
                          className="p-2.5 bg-[#161B24] text-white border border-[#38BDF8]/50 flex flex-col justify-between gap-1.5"
                        >
                          <div className="text-[10px] font-mono-num text-[#93C5FD] font-bold">
                            Carta Estándar
                          </div>
                          <div className="flex flex-col items-center text-center gap-1">
                            <PlayingCardTile card={opt.card} compact />
                            <div className="w-full text-xs font-bold leading-tight truncate">
                              {formatCardLabel(opt.card)}
                            </div>
                          </div>
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            disabled={isBoosterLocked}
                            onClick={() => {
                              if (boosterClosingRef.current || isBoosterLocked) return;
                              setHoveredTooltip(null);
                              setArmedConsumableId(null);
                              const res = pickBoosterOption(
                                run,
                                opt.optionId,
                                [],
                                Math.random,
                                unlockedJokerIds,
                                unlockedUmamusumeIds,
                                unlockedWarframeIds,
                                unlockedHonkaiIds,
                                unlockedFateUbwIds
                              );
                              if (res.ok) {
                                soundEngine.playDaglatroCardSelect(true);
                                setPackSelectedCardIds([]);
                                settleBoosterPickResult(
                                  res.run,
                                  res.closingBoosterSnapshot,
                                  false
                                );
                              } else {
                                setRun((prev) => ({ ...prev, statusBanner: res.message }));
                              }
                            }}
                          >
                            Añadir al mazo
                          </TacticalButton>
                        </div>
                      );
                    }

                    const isPlanet = opt.kind === 'planet';
                    const isSpectral = opt.kind === 'spectral';
                    const pSpec = isPlanet ? PLANET_MAP[opt.planetId] : null;
                    const sSpec = isSpectral ? SPECTRAL_MAP[opt.spectralId] : null;
                    const tSpec = opt.kind === 'tarot' ? TAROT_MAP[opt.tarotId] : null;
                    const name = pSpec?.name ?? sSpec?.name ?? tSpec?.name ?? '';
                    const imgUrl = pSpec?.imageUrl ?? sSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                    const minSel = sSpec?.minSelect ?? tSpec?.minSelect ?? 0;
                    const maxSel = sSpec?.maxSelect ?? tSpec?.maxSelect ?? 0;
                    const hasValidSelection =
                      maxSel === 0 ||
                      (orderedPackSelectedIds.length >= minSel &&
                        orderedPackSelectedIds.length <= maxSel);
                    const tooltipKey = `booster-opt-${opt.optionId}`;
                    const sellVal = pSpec?.sellValue ?? sSpec?.sellValue ?? tSpec?.sellValue ?? 1;
                    const tooltipTarget: HoveredTooltipTarget = isPlanet
                      ? {
                          kind: 'planet',
                          planetId: opt.planetId,
                          price: sellVal,
                          priceLabel: 'sell',
                        }
                      : isSpectral
                      ? {
                          kind: 'spectral',
                          spectralId: opt.spectralId,
                          price: sellVal,
                          priceLabel: 'sell',
                        }
                      : {
                          kind: 'tarot',
                          tarotId: opt.tarotId,
                          price: sellVal,
                          priceLabel: 'sell',
                        };

                    return (
                      <div
                        key={opt.optionId}
                        tabIndex={0}
                        onMouseEnter={(e) =>
                          openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                        }
                        onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                        onFocus={(e) =>
                          openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                        }
                        onBlur={() => closeHoverTooltip(tooltipKey)}
                        className={`p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                          isSpectral
                            ? 'bg-[#111928] border-[#22D3EE]/50'
                            : 'bg-[#161B24] border-white/20'
                        } text-white border flex flex-col justify-between gap-1.5`}
                      >
                        <div className="text-[10px] font-mono-num">
                          <span
                            className={
                              isPlanet
                                ? 'text-[#38BDF8]'
                                : isSpectral
                                ? 'text-[#22D3EE] font-bold'
                                : 'text-[#C084FC]'
                            }
                          >
                            {isPlanet ? 'Planeta' : isSpectral ? 'Espectral' : 'Tarot'}
                          </span>
                        </div>
                        <div className="flex flex-col items-center text-center gap-1">
                          <ResilientImage
                            src={imgUrl}
                            alt={name}
                            className="w-12 h-16 object-contain"
                          />
                          <div className="w-full text-xs font-bold leading-tight truncate">
                            {name}
                          </div>
                        </div>
                        <TacticalButton
                          variant={hasValidSelection ? 'hazard' : 'outline'}
                          size="sm"
                          disabled={isBoosterLocked}
                          onClick={() => {
                            if (boosterClosingRef.current || isBoosterLocked) return;
                            setHoveredTooltip(null);
                            setArmedConsumableId(null);
                            const packRects = captureCardRects(packCardElMapRef.current);
                            const res = pickBoosterOption(
                              run,
                              opt.optionId,
                              orderedPackSelectedIds,
                              Math.random,
                              unlockedJokerIds,
                              unlockedUmamusumeIds,
                              unlockedWarframeIds,
                              unlockedHonkaiIds,
                              unlockedFateUbwIds
                            );
                            if (res.ok) {
                              const handledWheel = handleWheelResultFeedback(res.wheelResult);
                              const hasTargetedFx = Boolean(
                                res.effect &&
                                  (res.effect.destroyedCards.length > 0 ||
                                    res.effect.moneyDelta !== 0 ||
                                    res.effect.suitChangedCardIds.length > 0 ||
                                    res.effect.rankChangedCardIds.length > 0 ||
                                    res.effect.enhancedCardIds.length > 0 ||
                                    res.effect.sealedCardIds.length > 0 ||
                                    res.effect.editionedCardIds.length > 0 ||
                                    res.effect.addedCardIds.length > 0 ||
                                    res.effect.targetJokerIds.length > 0)
                              );
                              if (!handledWheel && !hasTargetedFx) {
                                soundEngine.playDaglatroConsumable();
                              }
                              triggerConsumableVisualEffect(res.effect, packRects);
                              setPackSelectedCardIds([]);
                              const hadVisualFx = Boolean(
                                hasTargetedFx ||
                                  res.wheelResult ||
                                  res.effect?.handLevelUp ||
                                  (res.effect?.addedConsumableCount ?? 0) > 0
                              );
                              settleBoosterPickResult(
                                res.run,
                                res.closingBoosterSnapshot,
                                hadVisualFx
                              );
                            } else {
                              setRun((prev) => ({ ...prev, statusBanner: res.message }));
                            }
                          }}
                        >
                          {maxSel === 0
                            ? 'Usar'
                            : hasValidSelection
                            ? `Aplicar (${orderedPackSelectedIds.length})`
                            : opt.kind === 'tarot' && orderedPackSelectedIds.length === 0
                            ? 'Guardar / Sel.'
                            : `Elige ${minSel === maxSel ? minSel : `${minSel}–${maxSel}`}`}
                        </TacticalButton>
                      </div>
                    );
                  })}
                </div>

                {run.openedBooster.packHand && run.openedBooster.packHand.length > 0 && (
                  <div className="pt-3 border-t border-[#CBD2D9] dark:border-[#2E3644] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#111316] dark:text-white">
                          Mano del sobre ({run.openedBooster.packHand.length} cartas)
                        </span>
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          Arrastra para ordenar
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBoosterLocked}
                          aria-pressed={packHandSortMode === 'rank'}
                          data-testid="pack-sort-rank-toggle"
                          onClick={() => handleTogglePackSort('rank')}
                          className={`px-2 py-0.5 text-[11px] font-mono-num font-semibold border cursor-pointer transition-colors disabled:opacity-45 ${
                            packHandSortMode === 'rank'
                              ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                              : 'border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600]'
                          }`}
                        >
                          Ordenar: Rango {packHandSortMode === 'rank' ? 'ON' : ''}
                        </button>
                        <button
                          type="button"
                          disabled={isBoosterLocked}
                          aria-pressed={packHandSortMode === 'suit'}
                          data-testid="pack-sort-suit-toggle"
                          onClick={() => handleTogglePackSort('suit')}
                          className={`px-2 py-0.5 text-[11px] font-mono-num font-semibold border cursor-pointer transition-colors disabled:opacity-45 ${
                            packHandSortMode === 'suit'
                              ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                              : 'border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600]'
                          }`}
                        >
                          Ordenar: Palo {packHandSortMode === 'suit' ? 'ON' : ''}
                        </button>
                        {orderedPackSelectedIds.length > 0 && (
                          <button
                            type="button"
                            disabled={isBoosterLocked}
                            onClick={() => setPackSelectedCardIds([])}
                            className="px-2 py-0.5 text-[11px] text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer disabled:opacity-45"
                          >
                            Limpiar ({orderedPackSelectedIds.length})
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="pt-4 pb-1 overflow-x-auto tactical-scroll">
                      <div className="flex items-end justify-start sm:justify-center gap-2 min-w-max px-2">
                        {run.openedBooster.packHand.map((c, idx) => {
                          const isSel = packSelectedCardIds.includes(c.id);
                          const isBeingDragged = packHandDrag?.activeId === c.id;
                          let siblingShiftPx = 0;
                          if (packHandDrag && !isBeingDragged) {
                            const { fromIndex, targetIndex, stepPx } = packHandDrag;
                            if (fromIndex < targetIndex && idx > fromIndex && idx <= targetIndex) {
                              siblingShiftPx = -stepPx;
                            } else if (
                              fromIndex > targetIndex &&
                              idx >= targetIndex &&
                              idx < fromIndex
                            ) {
                              siblingShiftPx = stepPx;
                            }
                          }
                          const dragTransform = isBeingDragged
                            ? `translate3d(${packHandDrag.dx}px, ${Math.max(-20, Math.min(20, packHandDrag.dy * 0.4)) - 8}px, 0) scale(1.06)`
                            : siblingShiftPx !== 0
                            ? `translate3d(${siblingShiftPx}px, 0, 0)`
                            : undefined;

                          return (
                            <div
                              key={c.id}
                              ref={(el) => {
                                if (el) packCardElMapRef.current.set(c.id, el);
                                else packCardElMapRef.current.delete(c.id);
                              }}
                              style={{
                                zIndex: isBeingDragged ? 50 : undefined,
                                transform: dragTransform,
                                transition: isBeingDragged
                                  ? 'none'
                                  : 'transform 180ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity 100ms ease',
                              }}
                              className="shrink-0"
                            >
                              <PlayingCardTile
                                card={c}
                                compact
                                selected={isSel}
                                isDragging={isBeingDragged}
                                suitFlipping={suitFlipCardIds.includes(c.id)}
                                tarotMorphing={tarotMorphCardIds.includes(c.id)}
                                onClick={() => toggleSelectPackCard(c.id)}
                                onPointerDown={(e) => startPackHandCardPointerDown(e, c.id, idx)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PHASE 6: VICTORY OR GAME OVER */}
            {!scoringPlayback && (run.phase === 'victory' || run.phase === 'game_over') && (
              <div className="animate-daglatro-stage-enter flex-1 flex flex-col items-center justify-center py-3">
                <div className="w-full max-w-md bg-[#161B24] text-white border border-[#FFE600] p-5 text-center space-y-4">
                  <div className="flex justify-center">
                    {run.phase === 'victory' ? (
                      <Trophy className="w-12 h-12 text-[#FFE600]" aria-hidden="true" />
                    ) : (
                      <Award className="w-12 h-12 text-[#F87171]" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white">
                      {run.phase === 'victory' ? '¡VICTORIA EN ANTE 8!' : 'FIN DE LA PARTIDA'}
                    </h3>
                    <p className="text-xs text-white/75 mt-1">{run.statusBanner}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono-num bg-[#10141C] p-3 border border-white/10">
                    <div>
                      <div className="text-white/55">Ante</div>
                      <div className="text-base font-bold text-[#FFE600]">
                        {run.ante > 8 ? `${run.ante} ∞` : `${run.ante}/8`}
                      </div>
                    </div>
                    <div>
                      <div className="text-white/55">Mejor mano</div>
                      <div className="text-base font-bold text-[#38BDF8]">
                        {run.bestHandScore.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-white/55">Colección</div>
                      <div className="text-base font-bold text-[#4ADE80]">
                        {unlockedJokerIds.length}/150
                      </div>
                    </div>
                  </div>
                  {run.phase === 'victory' && run.cashOut && run.cashOut.baseCoinsEarned > 0 && (
                    <div
                      data-testid="daglatro-victory-base-coins"
                      className="px-3 py-2 bg-[#1A2012] border border-[#FFE600]/65 flex items-center justify-between text-xs font-mono-num"
                    >
                      <span className="text-white/85 flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                        Monedas Folio ganadas
                      </span>
                      <span className="font-bold text-[#FFE600]">
                        +{run.cashOut.baseCoinsEarned} monedas
                      </span>
                    </div>
                  )}
                  {runEndUnlocks.length > 0 && (
                    <div
                      data-testid="daglatro-run-unlocks-panel"
                      className="text-left p-3 bg-[#101622] border border-[#FFE600]/75 space-y-2.5"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-black uppercase tracking-wider text-[#FFE600]">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        ¡Nuevo contenido desbloqueado ({runEndUnlocks.length})!
                      </div>
                      <div className="space-y-2 max-h-48 overflow-y-auto tactical-scroll pr-1">
                        {runEndUnlocks.map((u) => (
                          <div
                            key={`${u.kind}-${u.id}`}
                            data-testid={`daglatro-unlock-entry-${u.id}`}
                            className="flex items-center gap-2.5 p-2 bg-[#161E2E] border border-white/15"
                          >
                            {u.kind === 'deck' ? (
                              <DeckArtworkCard deckId={u.id as DaglatroDeckId} size="sm" />
                            ) : (
                              <StakeChipArtwork
                                stakeId={(u.id.split(':')[1] ?? 'white') as StakeId}
                                size="sm"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-mono-num uppercase text-[#FFE600] font-bold">
                                {u.kind === 'deck' ? 'Nueva Baraja' : 'Nueva Stake'}
                              </div>
                              <div className="font-display text-sm font-bold text-white truncate">
                                {u.name}
                              </div>
                              <div className="text-[10.5px] font-mono-num text-white/65 truncate">
                                {u.subtitle}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-2">
                    {run.phase === 'victory' && (
                      <TacticalButton
                        variant="primary"
                        className="w-full"
                        data-testid="daglatro-endless-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('confirm');
                          setRun((prev) => enterEndlessFromVictory(prev));
                        }}
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        Continuar en Modo Infinito (Ante 9+)
                      </TacticalButton>
                    )}
                    <TacticalButton variant="hazard" className="w-full" onClick={handleStartNewRun}>
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      Jugar otra partida
                    </TacticalButton>
                  </div>
                </div>
              </div>
            )}
          </ChamferPanel>

          {/* BOTTOM HAND ROW & CONTROLS */}
          {run.phase === 'playing' && (
            <ChamferPanel
              variant="light"
              cut="md"
              className={
                handPanelEntering
                  ? 'animate-daglatro-assemble-bottom'
                  : getAsmCls(8, 'bottom')
              }
              innerClassName="daglatro-landscape-hand p-2.5 sm:p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xs sm:text-sm font-bold">
                    Tu mano ({run.hand.length})
                  </h3>
                  <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                    Seleccionadas: {orderedSelectedIds.length}/5
                    <span className="daglatro-landscape-hide"> · Arrastra para ordenar</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(scoringPlayback) || Boolean(retiringHand)}
                    aria-pressed={handSortMode === 'rank'}
                    data-testid="sort-rank-toggle"
                    onClick={() => handleToggleSort('rank')}
                    className={`px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                      handSortMode === 'rank'
                        ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                        : 'border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600]'
                    }`}
                  >
                    Ordenar: Rango {handSortMode === 'rank' ? 'ON' : ''}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(scoringPlayback) || Boolean(retiringHand)}
                    aria-pressed={handSortMode === 'suit'}
                    data-testid="sort-suit-toggle"
                    onClick={() => handleToggleSort('suit')}
                    className={`px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                      handSortMode === 'suit'
                        ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                        : 'border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600]'
                    }`}
                  >
                    Ordenar: Palo {handSortMode === 'suit' ? 'ON' : ''}
                  </button>
                  {orderedSelectedIds.length > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(scoringPlayback) || Boolean(retiringHand)}
                      onClick={() =>
                        setSelectedCardIds(run.forcedCardId ? [run.forcedCardId] : [])
                      }
                      className="px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono-num text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              <div className="daglatro-landscape-hand-strip pt-4 pb-1 overflow-x-auto tactical-scroll">
                <div className="flex items-end justify-start sm:justify-center gap-1.5 sm:gap-2 min-w-max px-2">
                  {run.hand.map((c, idx) => {
                    const isSel = selectedCardIds.includes(c.id);
                    const isDiscardingCard = Boolean(
                      discardingFlight?.items.some((item) => item.card.id === c.id)
                    );
                    const isPlayingCard = Boolean(
                      scoringPlayback?.playedCards.some((card) => card.id === c.id)
                    );
                    const isCardInFlight = isDiscardingCard || isPlayingCard;
                    const debuffed = isCardDebuffed(c, run);
                    const forced = run.forcedCardId === c.id;
                    const isHeldScoring =
                      !isPlayingCard &&
                      Boolean(scoringPlayback && !scoringPlayback.isSlidingIn) &&
                      activePlaybackEvent?.targetType === 'card' &&
                      activePlaybackEvent.targetId === c.id;

                    const retireIdx = retiringHand
                      ? retiringHand.cards.findIndex((rc) => rc.id === c.id)
                      : -1;
                    const isRetiringCard = retireIdx !== -1;

                    const isBeingDragged = handDrag?.activeId === c.id;
                    let siblingShiftPx = 0;
                    if (handDrag && !isBeingDragged) {
                      const { fromIndex, targetIndex, stepPx } = handDrag;
                      if (fromIndex < targetIndex && idx > fromIndex && idx <= targetIndex) {
                        siblingShiftPx = -stepPx;
                      } else if (fromIndex > targetIndex && idx >= targetIndex && idx < fromIndex) {
                        siblingShiftPx = stepPx;
                      }
                    }

                    const dragTransform = isBeingDragged
                      ? `translate3d(${handDrag.dx}px, ${Math.max(-20, Math.min(20, handDrag.dy * 0.4)) - 8}px, 0) scale(1.06)`
                      : siblingShiftPx !== 0
                      ? `translate3d(${siblingShiftPx}px, 0, 0)`
                      : undefined;

                    const dealOrderIdx = handDealState
                      ? handDealState.cardIds.indexOf(c.id)
                      : -1;
                    const isSequentialDeal =
                      !isRetiringCard &&
                      dealOrderIdx !== -1 &&
                      !isCardInFlight &&
                      !isBeingDragged;
                    const isNewlyDrawn =
                      !isRetiringCard &&
                      !isSequentialDeal &&
                      newlyDrawnCardIds.includes(c.id) &&
                      !isCardInFlight &&
                      !isBeingDragged;

                    return (
                      <div
                        key={c.id}
                        ref={(el) => {
                          if (el) handCardElMapRef.current.set(c.id, el);
                          else handCardElMapRef.current.delete(c.id);
                        }}
                        style={{
                          zIndex: isBeingDragged ? 50 : undefined,
                          transform: dragTransform,
                          animationDelay: isRetiringCard
                            ? `${retireIdx * (retiringHand?.staggerMs ?? 72)}ms`
                            : isSequentialDeal
                            ? `${dealOrderIdx * (handDealState?.staggerMs ?? 56)}ms`
                            : undefined,
                          transition: isBeingDragged
                            ? 'none'
                            : 'transform 180ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity 100ms ease',
                        }}
                        className={`flex flex-col items-center ${
                          isRetiringCard
                            ? 'animate-daglatro-card-retire pointer-events-none'
                            : isCardInFlight
                            ? 'opacity-0 pointer-events-none'
                            : isBeingDragged
                            ? ''
                            : isSequentialDeal
                            ? 'animate-daglatro-card-deal-seq'
                            : isNewlyDrawn
                            ? 'animate-daglatro-card-deal'
                            : ''
                        }`}
                      >
                        <PlayingCardTile
                          card={c}
                          selected={isSel}
                          debuffed={debuffed}
                          forced={forced}
                          isDragging={isBeingDragged}
                          scoringHighlight={isHeldScoring}
                          suitFlipping={suitFlipCardIds.includes(c.id)}
                          tarotMorphing={tarotMorphCardIds.includes(c.id)}
                          floatBadge={
                            isHeldScoring && activePlaybackEvent
                              ? {
                                  text: activePlaybackEvent.deltaText,
                                  tone: activePlaybackEvent.tone,
                                }
                              : null
                          }
                          onClick={() => toggleSelectCard(c.id)}
                          onPointerDown={(e) => startHandCardPointerDown(e, c.id, idx)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="daglatro-landscape-actions flex flex-wrap items-center justify-center gap-3 pt-0.5">
                <TacticalButton
                  variant="primary"
                  size={isCompactLandscape ? 'sm' : 'md'}
                  disabled={
                    Boolean(scoringPlayback) ||
                    Boolean(discardingFlight) ||
                    Boolean(retiringHand) ||
                    orderedSelectedIds.length === 0 ||
                    run.handsLeft <= 0
                  }
                  onClick={handlePlayHand}
                  className="min-w-[132px] sm:min-w-[170px]"
                >
                  Jugar mano ({orderedSelectedIds.length})
                </TacticalButton>
                <TacticalButton
                  variant="danger"
                  size={isCompactLandscape ? 'sm' : 'md'}
                  disabled={
                    Boolean(scoringPlayback) ||
                    Boolean(discardingFlight) ||
                    Boolean(retiringHand) ||
                    orderedSelectedIds.length === 0 ||
                    run.discardsLeft <= 0 ||
                    Boolean(run.forcedCardId && orderedSelectedIds.includes(run.forcedCardId))
                  }
                  onClick={handleDiscard}
                  className="min-w-[132px] sm:min-w-[170px]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Descartar ({orderedSelectedIds.length})
                </TacticalButton>
              </div>
            </ChamferPanel>
          )}
        </div>
      </div>

      {hoveredTooltip && (() => {
        const tooltipWidth = 268;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
        const centerX = hoveredTooltip.rect.left + hoveredTooltip.rect.width / 2;
        const clampedLeft = Math.max(8, Math.min(vw - tooltipWidth - 8, centerX - tooltipWidth / 2));
        const placeBelow = hoveredTooltip.rect.top < 195;
        const topPos = placeBelow
          ? hoveredTooltip.rect.top + hoveredTooltip.rect.height + 10
          : hoveredTooltip.rect.top - 10;

        const tooltipStyle: React.CSSProperties = {
          left: `${clampedLeft}px`,
          top: `${topPos}px`,
          width: `${tooltipWidth}px`,
          transform: placeBelow ? 'none' : 'translateY(-100%)',
        };

        const target = hoveredTooltip.target;

        if (target.kind === 'equipped_joker' && hoveredJokerData) {
          const spec = getAnyJokerSpec(hoveredJokerData.jokerId);
          const edition = getJokerEdition(hoveredJokerData);
          const editionSpec = EDITION_SPECS[edition];
          const sellValue = getJokerEffectiveSellValue(hoveredJokerData);
          const liveBadge = getJokerLiveBadge(hoveredJokerData, run);
          const liveDesc = getLiveJokerDescription(hoveredJokerData.jokerId, hoveredJokerData, run);

          return (
            <div
              role="tooltip"
              data-testid="daglatro-joker-tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#FFE600] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span className="font-display text-sm font-bold text-[#FFE600] leading-tight">
                  {hoveredJokerData.faceDown ? 'Comodín volteado' : spec?.name ?? hoveredJokerData.jokerId}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${sellValue}
                </span>
              </div>

              {!hoveredJokerData.faceDown && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                    <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                      {spec?.rarity}
                    </span>
                    {spec?.isUmamusume && (
                      <span className="px-1.5 py-0.5 font-bold bg-[#10B981] text-[#052E16]">
                        Umamusume Folio
                      </span>
                    )}
                    {spec?.isWarframe && (
                      <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#D97706] to-[#0891B2] text-white">
                        Warframe Folio
                      </span>
                    )}
                    {spec?.isHonkai && (
                      <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#7E22CE] to-[#EAB308] text-white">
                        Honkai Folio
                      </span>
                    )}
                    {spec?.isFateUbw && (
                      <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F59E0B] text-white">
                        Fate: UBW Folio
                      </span>
                    )}
                    {spec && isPrimeWarframeId(spec.id) && (
                      <span className="px-1.5 py-0.5 font-bold bg-[#FDE047] text-[#111316]">
                        Prime
                      </span>
                    )}
                    {edition !== 'base' && (
                      <span className={`px-1.5 py-0.5 font-bold ${EDITION_BADGE_CLS[edition]}`}>
                        {editionSpec.name} · {editionSpec.effectEs}
                      </span>
                    )}
                    {liveBadge && (
                      <span className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-bold">
                        {liveBadge}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-white/90 leading-snug">
                    <StyledEffectText
                      text={liveDesc.text}
                      liveHighlights={liveDesc.liveHighlights}
                    />
                  </p>

                  {spec?.mvpNote && (
                    <p className="text-[11px] text-[#67E8F9] leading-snug">{spec.mvpNote}</p>
                  )}
                </>
              )}

              {hoveredJokerData.eternal && (
                <p className="text-[11px] font-mono-num font-bold text-[#D8B4FE]">
                  Eternal · No se puede vender ni destruir.
                </p>
              )}
              {hoveredJokerData.perishableRoundsLeft !== undefined &&
                hoveredJokerData.perishableRoundsLeft !== null && (
                  <p className="text-[11px] font-mono-num font-bold text-[#93C5FD]">
                    {hoveredJokerData.perishableRoundsLeft === 0
                      ? 'Perishable · Agotado (desactivado).'
                      : `Perishable · ${hoveredJokerData.perishableRoundsLeft} rondas restantes.`}
                  </p>
                )}
              {hoveredJokerData.rental && (
                <p className="text-[11px] font-mono-num font-bold text-[#FDE68A]">
                  Rental · Deduce $3 al final de cada ronda.
                </p>
              )}
              {hoveredJokerData.disabledForHand && hoveredJokerData.perishableRoundsLeft !== 0 && (
                <p className="text-[11px] font-mono-num font-bold text-[#FCA5A5]">
                  Anulado en esta mano por Boss Blind.
                </p>
              )}

              <div
                className={`pt-1 border-t border-white/10 text-[10px] font-mono-num ${
                  hoveredJokerData.eternal
                    ? 'text-[#D8B4FE]/85'
                    : confirmSellJokerId === hoveredJokerData.instanceId
                    ? 'text-[#FCA5A5] font-bold'
                    : 'text-white/55'
                }`}
              >
                {hoveredJokerData.eternal
                  ? 'Bloqueado por Eternal (no vendible)'
                  : confirmSellJokerId === hoveredJokerData.instanceId
                  ? `Pulsa clic derecho otra vez para confirmar venta (+$${sellValue})`
                  : `2× Clic derecho para vender ($${sellValue})`}
              </div>
            </div>
          );
        }

        if (target.kind === 'shop_joker' || target.kind === 'booster_joker') {
          const spec = getAnyJokerSpec(target.jokerId);
          if (!spec) return null;
          const editionSpec = EDITION_SPECS[target.edition];
          const baseSellValue = Math.max(1, Math.floor((spec.cost + editionSpec.extraCost) / 2));
          const liveDesc = getLiveJokerDescription(target.jokerId, undefined, run);

          return (
            <div
              role="tooltip"
              data-testid="daglatro-hover-tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#FFE600] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span className="font-display text-sm font-bold text-[#FFE600] leading-tight">
                  {spec.name}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  {target.kind === 'shop_joker' ? `$${target.cost}` : 'Sobre'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec.rarity]}`}>
                  {spec.rarity}
                </span>
                {spec.isUmamusume && (
                  <span className="px-1.5 py-0.5 font-bold bg-[#10B981] text-[#052E16]">
                    Umamusume Folio
                  </span>
                )}
                {spec.isWarframe && (
                  <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#D97706] to-[#0891B2] text-white">
                    Warframe Folio
                  </span>
                )}
                {spec.isHonkai && (
                  <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#7E22CE] to-[#EAB308] text-white">
                    Honkai Folio
                  </span>
                )}
                {spec.isFateUbw && (
                  <span className="px-1.5 py-0.5 font-bold bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F59E0B] text-white">
                    Fate: UBW Folio
                  </span>
                )}
                {isPrimeWarframeId(spec.id) && (
                  <span className="px-1.5 py-0.5 font-bold bg-[#FDE047] text-[#111316]">
                    Prime
                  </span>
                )}
                {target.edition !== 'base' && (
                  <span className={`px-1.5 py-0.5 font-bold ${EDITION_BADGE_CLS[target.edition]}`}>
                    {editionSpec.name} · {editionSpec.effectEs}
                  </span>
                )}
                {target.eternal && (
                  <span className="px-1.5 py-0.5 font-bold bg-[#581C87] text-white">
                    Eternal
                  </span>
                )}
                {target.perishableRoundsLeft !== undefined &&
                  target.perishableRoundsLeft !== null && (
                    <span className="px-1.5 py-0.5 font-bold bg-[#1E3A8A] text-white">
                      Perishable ({target.perishableRoundsLeft})
                    </span>
                  )}
                {target.rental && (
                  <span className="px-1.5 py-0.5 font-bold bg-[#78350F] text-[#FDE68A]">
                    Rental -$3
                  </span>
                )}
              </div>

              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText text={liveDesc.text} liveHighlights={liveDesc.liveHighlights} />
              </p>

              {spec.mvpNote && (
                <p className="text-[11px] text-[#67E8F9] leading-snug">{spec.mvpNote}</p>
              )}

              <div className="pt-1 border-t border-white/10 text-[10px] font-mono-num text-white/55">
                Valor de venta: ${baseSellValue}
              </div>
            </div>
          );
        }

        if (target.kind === 'pack') {
          const spec = BOOSTER_PACK_MAP[target.packId];
          const packKindMeta: Record<string, { label: string; cls: string }> = {
            buffoon: { label: 'Sobre Buffoon', cls: 'bg-[#FFE600] text-[#111316]' },
            umamusume: { label: 'Sobre Umamusume Folio', cls: 'bg-[#10B981] text-[#052E16]' },
            warframe: { label: 'Sobre Warframe Folio', cls: 'bg-gradient-to-r from-[#D97706] to-[#0891B2] text-white' },
            honkai: { label: 'Sobre Honkai Folio', cls: 'bg-gradient-to-r from-[#7E22CE] to-[#EAB308] text-white' },
            'fate-ubw': { label: 'Sobre Fate: UBW Folio', cls: 'bg-gradient-to-r from-[#B91C1C] to-[#0284C7] text-white' },
            folio: { label: 'Sobre Folio Combinado', cls: 'bg-gradient-to-r from-[#10B981] via-[#FFE600] to-[#A855F7] text-[#111316]' },
            celestial: { label: 'Sobre Celestial', cls: 'bg-[#0284C7] text-white' },
            arcana: { label: 'Sobre Arcana', cls: 'bg-[#9333EA] text-white' },
            standard: { label: 'Sobre Estándar', cls: 'bg-[#2563EB] text-white' },
            spectral: { label: 'Sobre Espectral', cls: 'bg-[#0891B2] text-white' },
          };
          const badge = packKindMeta[spec.kind] ?? { label: 'Sobre', cls: 'bg-white/15 text-white' };
          const poolNote =
            spec.kind === 'buffoon' && unlockedJokerIds.length === 0
              ? 'Pool vacío: abre Sobres de Balatro en el menú principal para desbloquear Jokers.'
              : spec.kind === 'umamusume' && unlockedUmamusumeIds.length === 0
              ? 'Sin cartas Umamusume desbloqueadas en tu álbum todavía.'
              : spec.kind === 'warframe' && unlockedWarframeIds.length === 0
              ? 'Sin cartas Warframe desbloqueadas en tu álbum todavía.'
              : spec.kind === 'honkai' && unlockedHonkaiIds.length === 0
              ? 'Sin cartas Honkai: Star Rail desbloqueadas en tu álbum todavía.'
              : spec.kind === 'fate-ubw' && unlockedFateUbwIds.length === 0
              ? 'Sin cartas Fate: UBW desbloqueadas en tu álbum todavía.'
              : spec.kind === 'folio' &&
                unlockedUmamusumeIds.length === 0 &&
                unlockedWarframeIds.length === 0 &&
                unlockedHonkaiIds.length === 0 &&
                unlockedFateUbwIds.length === 0
              ? 'Sin cartas de Modo Folio (Umamusume, Warframe, HSR o Fate: UBW) desbloqueadas todavía.'
              : null;

          return (
            <div
              role="tooltip"
              data-testid="daglatro-hover-tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#FFE600] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span className="font-display text-sm font-bold text-[#FFE600] leading-tight">
                  {spec.name}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${target.cost}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                <span className={`px-1.5 py-0.5 font-bold ${badge.cls}`}>
                  {badge.label}
                </span>
                <span className="px-1.5 py-0.5 bg-white/10 text-white font-bold">
                  Elige {spec.pickCount} de {spec.optionCount}
                </span>
              </div>

              <p className="text-xs text-white/90 leading-snug">{spec.descriptionEs}</p>

              {poolNote && (
                <p className="text-[11px] text-[#FCA5A5] leading-snug">{poolNote}</p>
              )}
            </div>
          );
        }

        if (target.kind === 'planet') {
          const pSpec = PLANET_MAP[target.planetId];
          const currLevel = run.handLevels[pSpec.handName]?.level ?? 1;
          return (
            <div
              role="tooltip"
              data-testid="daglatro-hover-tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#38BDF8] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span className="font-display text-sm font-bold text-[#38BDF8] leading-tight">
                  {pSpec.name}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${target.price}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                <span className="px-1.5 py-0.5 font-bold bg-[#0284C7] text-white">
                  Planeta
                </span>
                <span className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-bold">
                  {pSpec.handName} (Nv.{currLevel})
                </span>
                {target.negativeCopy && (
                  <span className="px-1.5 py-0.5 bg-[#0B0F17] text-[#67E8F9] border border-[#22D3EE]/80 font-bold">
                    Negative (+0 espacios)
                  </span>
                )}
              </div>

              <p className="text-xs text-white/90 leading-snug">
                Sube de nivel <strong>{pSpec.handName}</strong>:{' '}
                <span className="text-[#38BDF8] font-bold">+{pSpec.chipsBonus} Chips</span> y{' '}
                <span className="text-[#FB7185] font-bold">+{pSpec.multBonus} Mult</span>.
              </p>

              {hasVoucher(run, 'observatory') && (
                <p className="text-[11px] text-[#67E8F9] leading-snug">
                  Observatory activo: otorga X1.5 Mult al jugar {pSpec.handName} si se conserva aquí.
                </p>
              )}

              <div className="pt-1 border-t border-white/10 text-[10px] font-mono-num text-white/55">
                {target.priceLabel === 'sell'
                  ? `2× Clic derecho para vender ($${target.price})`
                  : `Venta tras guardar: $${pSpec.sellValue}`}
              </div>
            </div>
          );
        }

        if (target.kind === 'tarot' || target.kind === 'spectral') {
          const isSpectral = target.kind === 'spectral';
          const spec = isSpectral
            ? SPECTRAL_MAP[target.spectralId]
            : TAROT_MAP[target.tarotId];
          const effectiveDesc = getEffectiveConsumableTooltipText(
            target.kind,
            spec.id,
            spec.descriptionEs,
            run
          );
          const selText =
            spec.maxSelect === 0
              ? 'Sin selección'
              : spec.minSelect === spec.maxSelect
              ? `Selecciona ${spec.minSelect} carta${spec.minSelect > 1 ? 's' : ''}`
              : `Selecciona ${spec.minSelect}–${spec.maxSelect} cartas`;

          return (
            <div
              role="tooltip"
              data-testid="daglatro-hover-tooltip"
              style={tooltipStyle}
              className={`fixed z-50 pointer-events-none bg-[#10141C] text-white border ${
                isSpectral ? 'border-[#22D3EE]' : 'border-[#C084FC]'
              } shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5`}
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span
                  className={`font-display text-sm font-bold leading-tight ${
                    isSpectral ? 'text-[#22D3EE]' : 'text-[#E9D5FF]'
                  }`}
                >
                  {spec.name}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${target.price}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                <span
                  className={`px-1.5 py-0.5 font-bold ${
                    isSpectral ? 'bg-[#0891B2] text-white' : 'bg-[#7C3AED] text-white'
                  }`}
                >
                  {isSpectral ? 'Carta Espectral' : 'Carta del Tarot'}
                </span>
                <span className="px-1.5 py-0.5 bg-white/10 text-white/90 font-bold">
                  {selText}
                </span>
                {target.negativeCopy && (
                  <span className="px-1.5 py-0.5 bg-[#0B0F17] text-[#67E8F9] border border-[#22D3EE]/80 font-bold">
                    Negative (+0 espacios)
                  </span>
                )}
              </div>

              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText
                  text={effectiveDesc.text}
                  liveHighlights={effectiveDesc.liveHighlights}
                />
              </p>

              <div className="pt-1 border-t border-white/10 text-[10px] font-mono-num text-white/55">
                {target.priceLabel === 'sell'
                  ? `2× Clic derecho para vender ($${target.price})`
                  : `Venta tras guardar: $${spec.sellValue}`}
              </div>
            </div>
          );
        }

        if (target.kind === 'skip_tag') {
          const tagSpec = SKIP_TAG_MAP[target.tagId];
          if (!tagSpec) return null;
          const desc = getLiveSkipTagDescription(
            { tagId: target.tagId, orbitalHandName: target.orbitalHandName },
            run
          );
          return (
            <div
              role="tooltip"
              data-testid="daglatro-hover-tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#FFE600] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <ResilientImage
                    src={tagSpec.imageUrl}
                    alt={tagSpec.name}
                    className="w-6 h-6 object-contain shrink-0"
                  />
                  <span
                    className="font-display text-sm font-bold truncate"
                    style={{ color: tagSpec.accentHex }}
                  >
                    {tagSpec.name}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 bg-white/10 text-[10px] font-mono-num text-white/80 shrink-0">
                  Ante {tagSpec.minAnte}+
                </span>
              </div>

              {target.contextLabel && (
                <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#FFE600]">
                  {target.contextLabel}
                </div>
              )}

              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText text={desc.description} />
              </p>
              {desc.liveNote && (
                <div className="text-[11px] font-mono-num font-semibold text-emerald-300">
                  {desc.liveNote}
                </div>
              )}
            </div>
          );
        }

        return null;
      })()}

      {/* PLAY HAND SLIDE-TO-CENTER OVERLAY */}
      {scoringPlayback?.isSlidingIn && scoringPlayback.startRects && (
        <div
          data-testid="daglatro-play-flight"
          className="fixed inset-0 z-40 pointer-events-none"
        >
          {scoringPlayback.playedCards.map((c) => {
            const start = scoringPlayback.startRects?.[c.id];
            if (!start) return null;
            return (
              <div
                key={c.id}
                ref={(el) => {
                  if (el) playFlightElMapRef.current.set(c.id, el);
                  else playFlightElMapRef.current.delete(c.id);
                }}
                style={{
                  position: 'fixed',
                  left: `${start.left}px`,
                  top: `${start.top}px`,
                  width: `${start.width}px`,
                  willChange: 'transform',
                }}
              >
                <PlayingCardTile card={{ ...c, faceDown: false }} debuffed={isCardDebuffed(c, run)} />
              </div>
            );
          })}
        </div>
      )}

      {/* DISCARD SLIDE-DOWN OVERLAY */}
      {discardingFlight && (
        <div
          data-testid="daglatro-discard-flight"
          className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
        >
          {discardingFlight.items.map(({ card, rect, driftX, rotDeg }) => {
            const dropY =
              typeof window !== 'undefined'
                ? Math.max(260, window.innerHeight - rect.top + 90)
                : 420;
            return (
              <div
                key={card.id}
                style={{
                  position: 'fixed',
                  left: `${rect.left}px`,
                  top: `${rect.top}px`,
                  width: `${rect.width}px`,
                  transition:
                    'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-in',
                  transform: discardingFlight.active
                    ? `translate3d(${driftX}px, ${dropY}px, 0) rotate(${rotDeg}deg) scale(0.92)`
                    : 'translate3d(0px, -14px, 0) scale(1)',
                  opacity: discardingFlight.active ? 0 : 1,
                  willChange: 'transform, opacity',
                }}
              >
                <PlayingCardTile card={card} debuffed={isCardDebuffed(card, run)} />
              </div>
            );
          })}
        </div>
      )}

      <CardBurnCrumpleOverlay
        items={destroyedCardFX}
        onDone={() => setDestroyedCardFX([])}
      />

      <DaglatroScreenInferno
        active={isScoreFireActive && scoreFireMetrics.tier === 'inferno'}
        ratio={scoreFireMetrics.ratio}
      />

      {runInfoOpen && (
        <DaglatroRunInfoModal
          run={run}
          onClose={() => setRunInfoOpen(false)}
          onRerollBoss={handleRerollBossBlind}
        />
      )}
      {collectionOpen && (
        <DaglatroCollectionModal
          discoveredJokerIds={unlockedJokerIds}
          discoveredUmamusumeIds={unlockedUmamusumeIds}
          discoveredWarframeIds={unlockedWarframeIds}
          discoveredHonkaiIds={unlockedHonkaiIds}
          discoveredFateUbwIds={unlockedFateUbwIds}
          onClose={() => setCollectionOpen(false)}
        />
      )}

      {unlockToastVisible && runEndUnlocks.length > 0 && (
        <div
          role="status"
          data-testid="daglatro-unlock-toast"
          className="fixed bottom-4 right-4 z-50 w-[min(340px,calc(100vw-2rem))] bg-[#101622] border-2 border-[#FFE600] text-white shadow-[0_14px_38px_rgba(0,0,0,0.75)] p-3 space-y-2 animate-tactical-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num font-black uppercase tracking-wider text-[#FFE600]">
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              {runEndUnlocks.length === 1
                ? 'Nuevo desbloqueo'
                : `${runEndUnlocks.length} nuevos desbloqueos`}
            </span>
            <button
              type="button"
              onClick={() => setUnlockToastVisible(false)}
              aria-label="Cerrar notificación de desbloqueos"
              className="text-[11px] font-mono-num text-white/60 hover:text-white cursor-pointer"
            >
              Cerrar
            </button>
          </div>
          <div className="space-y-1.5">
            {runEndUnlocks.slice(0, 4).map((u) => (
              <div
                key={`toast-${u.kind}-${u.id}`}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className="w-2.5 h-2.5 shrink-0 border border-white/30"
                  style={{
                    backgroundColor: u.accentHex,
                    borderRadius: u.kind === 'stake' ? '9999px' : '2px',
                  }}
                  aria-hidden="true"
                />
                <span className="font-bold text-white truncate">{u.name}</span>
                <span className="text-[10px] font-mono-num text-white/60 shrink-0">
                  {u.kind === 'deck' ? 'Baraja' : 'Stake'}
                </span>
              </div>
            ))}
            {runEndUnlocks.length > 4 && (
              <div className="text-[10px] font-mono-num text-[#FFE600]">
                +{runEndUnlocks.length - 4} más en el resumen de partida
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
