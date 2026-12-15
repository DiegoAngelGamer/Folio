import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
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
  RefreshCw,
  RotateCcw,
  ShieldOff,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import {
  BALATRO_CARD_MAP,
  BOOSTER_PACK_MAP,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getAnyJokerSpec,
  JOKER_SPECS,
  PLANET_MAP,
  SEAL_SPECS,
  SPECTRAL_MAP,
  TAROT_MAP,
  VOUCHER_MAP,
  type BoosterPackId,
  type CardEdition,
  type CardEnhancement,
  type DaglatroMode,
} from '../data/daglatroCatalog';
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
  createDefaultDaglatroProfile,
  createNewRun,
  discardCards,
  enterShopFromCashOut,
  estimateSelectedHandScore,
  formatCardLabel,
  formatRankLabel,
  getActiveBossSpec,
  getBlindPreview,
  getBossRerollAvailability,
  getCardEnhancement,
  getCardSeal,
  getEffectiveConsumableSlots,
  getEffectiveShopSlots,
  getJokerEdition,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getJokerSlotLimit,
  getPackCost,
  getPlayingCardEdition,
  getPlayingCardShopCost,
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
  rerollBossBlindWithVoucher,
  rerollShop,
  sellConsumable,
  sellJoker,
  skipBoosterPack,
  sortHand,
  useConsumableFromSlot,
  type ActiveJoker,
  type ConsumableInstance,
  type DaglatroProfileState,
  type DaglatroRunState,
  type PlayingCard,
  type ScoringStepEvent,
  type WheelFortuneResult,
} from '../utils/daglatroEngine';
import { soundEngine } from '../utils/soundEngine';
import { getDaglatroScoringStepAudio } from '../utils/soundPresets';
import { CollectibleCard } from './CollectibleCard';
import {
  DaglatroCollectionModal,
  DaglatroModeSelectorModal,
  DaglatroRunInfoModal,
} from './DaglatroModals';
import { DaglatroPackTearStage } from './DaglatroPackTearStage';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';
import { DaglatroMusicBar } from './DaglatroMusicBar';

interface DaglatroCenterProps {
  unlockedJokerIds?: string[];
  unlockedUmamusumeIds?: string[];
  onOpenHelp?: () => void;
  onReplayTutorial?: () => void;
  onUnmuteMasterIfNeeded?: () => void;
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
  nextRun: DaglatroRunState;
  isSlidingIn?: boolean;
  startRects?: Record<string, CardRectSnapshot>;
}

interface DiscardingFlightItem {
  card: PlayingCard;
  rect: CardRectSnapshot;
  driftX: number;
  rotDeg: number;
}

function BalatroBoxFlames({ tone }: { tone: 'chips' | 'mult' }) {
  const isChips = tone === 'chips';
  const outerFill = isChips ? '#0284C7' : '#EA580C';
  const midFill = isChips ? '#38BDF8' : '#FACC15';
  const coreFill = isChips ? '#FEF08A' : '#FFFBEB';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-1 -top-5 bottom-0 z-0 overflow-visible"
    >
      {/* Heat aura behind the box */}
      <div
        className="absolute inset-x-0 top-2 bottom-0 blur-md opacity-75 animate-daglatro-flame-dance"
        style={{
          background: isChips
            ? 'radial-gradient(ellipse at 50% 60%, rgba(56,189,248,0.85), rgba(250,204,21,0.4) 60%, transparent 80%)'
            : 'radial-gradient(ellipse at 50% 60%, rgba(239,68,68,0.9), rgba(251,146,60,0.65) 55%, transparent 80%)',
        }}
      />

      {/* Animated layered SVG flame tongues */}
      <svg
        viewBox="0 0 120 46"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 w-full h-7 overflow-visible"
      >
        <g className="animate-daglatro-flame-tongue" style={{ '--flame-dur': '0.52s', '--flame-delay': '0s' } as React.CSSProperties}>
          <path
            d="M4,46 C8,22 18,16 20,4 C26,18 34,20 38,8 C44,22 50,24 54,46 Z"
            fill={outerFill}
            opacity="0.92"
          />
          <path
            d="M44,46 C48,20 56,10 62,2 C68,14 75,20 80,6 C86,22 92,26 96,46 Z"
            fill={outerFill}
            opacity="0.9"
          />
          <path
            d="M78,46 C82,24 92,16 98,5 C104,18 112,24 116,46 Z"
            fill={outerFill}
            opacity="0.92"
          />
        </g>
        <g className="animate-daglatro-flame-tongue" style={{ '--flame-dur': '0.44s', '--flame-delay': '-0.18s' } as React.CSSProperties}>
          <path
            d="M12,46 C16,28 24,20 28,11 C34,24 40,26 44,46 Z"
            fill={midFill}
            opacity="0.95"
          />
          <path
            d="M48,46 C53,24 60,15 64,7 C70,18 76,28 80,46 Z"
            fill={midFill}
            opacity="0.95"
          />
          <path
            d="M84,46 C89,27 96,19 101,11 C106,24 110,30 112,46 Z"
            fill={midFill}
            opacity="0.95"
          />
        </g>
        <g className="animate-daglatro-flame-dance">
          <path
            d="M22,46 C26,33 31,26 35,19 C39,28 42,35 45,46 Z"
            fill={coreFill}
            opacity="0.92"
          />
          <path
            d="M56,46 C60,30 64,22 67,16 C71,25 74,34 76,46 Z"
            fill={coreFill}
            opacity="0.95"
          />
          <path
            d="M88,46 C92,33 96,26 100,20 C103,29 106,36 108,46 Z"
            fill={coreFill}
            opacity="0.9"
          />
        </g>
      </svg>

      {/* Rising sparks/embers */}
      {[
        { left: '16%', x: '-6px', dur: '0.82s', delay: '0s' },
        { left: '48%', x: '5px', dur: '0.74s', delay: '-0.3s' },
        { left: '78%', x: '-4px', dur: '0.92s', delay: '-0.55s' },
      ].map((ember, idx) => (
        <span
          key={idx}
          className="absolute top-1 w-1.5 h-1.5 rounded-full animate-daglatro-ember"
          style={
            {
              left: ember.left,
              backgroundColor: coreFill,
              '--ember-x': ember.x,
              '--ember-dur': ember.dur,
              '--ember-delay': ember.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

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
  foil: 'bg-[#0284C7] text-white border border-[#7DD3FC]/70',
  holographic: 'bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#06B6D4] text-white border border-white/50',
  polychrome: 'bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#6366F1] text-white border border-[#FDE68A]/80',
  negative: 'bg-[#0B0F17] text-[#67E8F9] border border-[#22D3EE]/80',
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
  floatBadge,
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
  compact = false,
}: {
  card: PlayingCard;
  selected?: boolean;
  debuffed?: boolean;
  forced?: boolean;
  scoringHighlight?: boolean;
  editionTriggerActive?: boolean;
  floatBadge?: { text: string; tone: ScoringStepEvent['tone'] } | null;
  onClick?: () => void;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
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
    ? 'w-[76px] sm:w-[86px] aspect-[142/190]'
    : 'w-[78px] sm:w-[94px] aspect-[142/190]';

  if (card.faceDown) {
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={onClick}
          draggable={Boolean(onDragStart)}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDrop={onDrop}
          className={`${widthCls} rounded-[6px] border-2 ${
            selected
              ? 'border-[#FFE600] -translate-y-3 shadow-[0_12px_24px_rgba(255,230,0,0.3)]'
              : forced
              ? 'border-[#38BDF8] -translate-y-2'
              : 'border-[#334155] hover:-translate-y-1'
          } bg-[#182235] text-white flex items-center justify-center relative overflow-hidden transition-transform cursor-pointer select-none`}
          title="Carta boca abajo (efecto de Boss Blind)"
        >
          {BALATRO_CARD_BACK_URL ? (
            <img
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
            'repeating-linear-gradient(125deg, rgba(56,189,248,0.22) 0px, rgba(56,189,248,0.22) 3px, rgba(255,255,255,0.06) 3px, rgba(186,230,253,0.18) 7px)',
        }
      : edition === 'holographic'
      ? {
          backgroundImage:
            'linear-gradient(135deg, rgba(236,72,153,0.28), rgba(250,204,21,0.22), rgba(34,211,238,0.28), rgba(168,85,247,0.28))',
        }
      : edition === 'polychrome'
      ? {
          backgroundImage:
            'linear-gradient(125deg, rgba(245,158,11,0.34), rgba(236,72,153,0.32), rgba(56,189,248,0.34), rgba(139,92,246,0.34))',
        }
      : undefined;

  const editionRingCls =
    edition === 'foil'
      ? 'ring-2 ring-[#0EA5E9] shadow-[0_0_12px_rgba(14,165,233,0.35)]'
      : edition === 'holographic'
      ? 'ring-2 ring-[#C084FC] shadow-[0_0_14px_rgba(192,132,252,0.4)]'
      : edition === 'polychrome'
      ? 'ring-2 ring-[#F472B6] shadow-[0_0_16px_rgba(244,114,182,0.48)]'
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
        editionTriggerActive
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
        draggable={Boolean(onDragStart)}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        title={cardTooltip}
        aria-label={cardTooltip}
        className={`${widthCls} rounded-[6px] ${
          scoringHighlight
            ? 'ring-2 ring-[#FFE600] shadow-[0_10px_24px_rgba(255,230,0,0.42)]'
            : selected
            ? '-translate-y-3.5 shadow-[0_12px_22px_rgba(0,0,0,0.38)] ring-2 ring-[#FFE600]'
            : forced
            ? '-translate-y-2 ring-2 ring-[#38BDF8]'
            : `${editionRingCls} hover:-translate-y-1.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.26)]`
        } bg-transparent relative overflow-hidden transition-transform cursor-pointer select-none p-0 border-0`}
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
          <img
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
  onOpenHelp,
  onReplayTutorial,
  onUnmuteMasterIfNeeded,
}: DaglatroCenterProps) {
  const [profile, setProfile] = useState<DaglatroProfileState>(() =>
    loadDaglatroProfile(createDefaultDaglatroProfile)
  );
  const [{ initialRun, hasSavedRun }] = useState(() => {
    const saved = loadDaglatroRun<Partial<DaglatroRunState>>();
    if (saved && saved.runId && Array.isArray(saved.hand)) {
      const base = createNewRun();
      const normalized: DaglatroRunState = {
        ...base,
        ...saved,
        mode: saved.mode === 'folio' ? 'folio' : 'normal',
        handLevels: { ...base.handLevels, ...(saved.handLevels ?? {}) },
        vouchers: Array.isArray(saved.vouchers) ? saved.vouchers : [],
        playedHandTypesThisRound: Array.isArray(saved.playedHandTypesThisRound)
          ? saved.playedHandTypesThisRound
          : [],
        playedCardIdsThisAnte: Array.isArray(saved.playedCardIdsThisAnte)
          ? saved.playedCardIdsThisAnte
          : [],
        uniquePlanetsUsed: Array.isArray(saved.uniquePlanetsUsed)
          ? saved.uniquePlanetsUsed
          : [],
        lastScoringEvents: Array.isArray(saved.lastScoringEvents)
          ? saved.lastScoringEvents
          : [],
      };
      return { initialRun: normalized, hasSavedRun: true };
    }
    return { initialRun: createNewRun(Math.random, 'normal'), hasSavedRun: false };
  });
  const [run, setRun] = useState<DaglatroRunState>(initialRun);
  const [modePickerOpen, setModePickerOpen] = useState<boolean>(() => !hasSavedRun);
  const [pendingTearPackId, setPendingTearPackId] = useState<BoosterPackId | null>(null);

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(() =>
    run.forcedCardId ? [run.forcedCardId] : []
  );
  const [packSelectedCardIds, setPackSelectedCardIds] = useState<string[]>([]);
  const [hoveredJoker, setHoveredJoker] = useState<{
    instanceId: string;
    rect: { left: number; top: number; width: number; height: number };
  } | null>(null);
  const [confirmSellJokerId, setConfirmSellJokerId] = useState<string | null>(null);
  const [editionAnimJokerId, setEditionAnimJokerId] = useState<string | null>(null);
  const [nopePulse, setNopePulse] = useState(false);
  const [armedConsumableId, setArmedConsumableId] = useState<string | null>(null);
  const [runInfoOpen, setRunInfoOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<'1x' | '2x' | 'instant'>('1x');
  const [scoringPlayback, setScoringPlayback] = useState<ScoringPlaybackState | null>(null);
  const [discardingFlight, setDiscardingFlight] = useState<{
    items: DiscardingFlightItem[];
    active: boolean;
  } | null>(null);

  const dragCardIdRef = useRef<string | null>(null);
  const dragJokerIdRef = useRef<string | null>(null);
  const handCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const centerCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const playFlightElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const editionAnimTimerRef = useRef<number | null>(null);
  const nopeAnimTimerRef = useRef<number | null>(null);
  const discardTimerRef = useRef<number | null>(null);
  const playSlideTimerRef = useRef<number | null>(null);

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

  const handleWheelResultFeedback = useCallback(
    (wheelResult?: WheelFortuneResult) => {
      if (!wheelResult) return false;
      if (wheelResult.hit && wheelResult.jokerInstanceId && wheelResult.edition) {
        triggerEditionAnimation(wheelResult.jokerInstanceId, wheelResult.edition);
        return true;
      }
      if (!wheelResult.hit) {
        triggerWheelNopeAnimation();
        return true;
      }
      return false;
    },
    [triggerEditionAnimation, triggerWheelNopeAnimation]
  );

  // Preload DAGlatro sound assets + edition OGGs on mount
  useEffect(() => {
    soundEngine.preloadDaglatroSounds();
    soundEngine.preloadTradeSounds();
    return () => {
      if (editionAnimTimerRef.current !== null) window.clearTimeout(editionAnimTimerRef.current);
      if (nopeAnimTimerRef.current !== null) window.clearTimeout(nopeAnimTimerRef.current);
      if (discardTimerRef.current !== null) window.clearTimeout(discardTimerRef.current);
      if (playSlideTimerRef.current !== null) window.clearTimeout(playSlideTimerRef.current);
      soundEngine.stopDaglatroFireLoop();
    };
  }, []);

  // Cancel armed right-click Joker sell confirmation on outside left-click, Escape, or playback
  useEffect(() => {
    if (!confirmSellJokerId) return;
    if (scoringPlayback) {
      setConfirmSellJokerId(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 2) {
        setConfirmSellJokerId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmSellJokerId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [confirmSellJokerId, scoringPlayback]);

  // Sync persistence
  useEffect(() => {
    saveDaglatroProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveDaglatroRun(run);
  }, [run]);

  // Keep Cerulean Bell forced card selected while in playing phase
  useEffect(() => {
    if (run.phase !== 'booster_open') {
      setPackSelectedCardIds([]);
      setPendingTearPackId(null);
    }
    if (run.phase !== 'playing') {
      setSelectedCardIds([]);
      setArmedConsumableId(null);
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
  }, [run.phase, run.hand, run.forcedCardId]);

  const commitRunOutcomeStats = useCallback((nextRun: DaglatroRunState) => {
    setProfile((prev) => {
      const nextBest = Math.max(prev.bestScore, nextRun.bestHandScore);
      const nextHighestAnte = Math.max(prev.highestAnte, nextRun.ante);
      const wonDelta = nextRun.phase === 'victory' ? 1 : 0;
      const playedDelta =
        nextRun.phase === 'victory' || nextRun.phase === 'game_over' ? 1 : 0;
      if (
        nextBest === prev.bestScore &&
        nextHighestAnte === prev.highestAnte &&
        wonDelta === 0 &&
        playedDelta === 0
      ) {
        return prev;
      }
      return {
        ...prev,
        bestScore: nextBest,
        highestAnte: nextHighestAnte,
        runsWon: prev.runsWon + wonDelta,
        runsPlayed: prev.runsPlayed + playedDelta,
      };
    });
  }, []);

  // Scoring animation stepper
  const finishPlaybackNow = useCallback(
    (playback: ScoringPlaybackState) => {
      if (playSlideTimerRef.current !== null) {
        window.clearTimeout(playSlideTimerRef.current);
        playSlideTimerRef.current = null;
      }
      setScoringPlayback(null);
      setRun(playback.nextRun);
      setSelectedCardIds([]);
      commitRunOutcomeStats(playback.nextRun);
      if (playback.nextRun.phase === 'cash_out' || playback.nextRun.phase === 'victory') {
        soundEngine.playDaglatroBlindClear();
      }
    },
    [commitRunOutcomeStats]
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
    } else {
      const cue = getDaglatroScoringStepAudio(scoringPlayback.events, scoringPlayback.stepIndex);
      if (cue.kind === 'chips') {
        soundEngine.playDaglatroChipBlip(cue.streakIndex);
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

  const handPreview = useMemo(
    () => previewSelectedHand(run, orderedSelectedIds),
    [run, orderedSelectedIds]
  );

  const estimatedSelectedScore = useMemo(() => {
    if (run.phase !== 'playing' || scoringPlayback || orderedSelectedIds.length === 0) {
      return 0;
    }
    return estimateSelectedHandScore(run, orderedSelectedIds);
  }, [run, scoringPlayback, orderedSelectedIds]);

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

  const isScoreFireActive = useMemo(() => {
    if (run.targetScore <= 0) return false;
    if (scoringPlayback) {
      return (
        scoringPlayback.handScore >= run.targetScore ||
        Math.round(displayedChips * displayedMult) >= run.targetScore
      );
    }
    return (
      run.phase === 'playing' &&
      !discardingFlight &&
      orderedSelectedIds.length > 0 &&
      estimatedSelectedScore >= run.targetScore
    );
  }, [
    run.phase,
    run.targetScore,
    scoringPlayback,
    discardingFlight,
    orderedSelectedIds.length,
    estimatedSelectedScore,
    displayedChips,
    displayedMult,
  ]);

  useEffect(() => {
    if (isScoreFireActive) {
      soundEngine.startDaglatroFireLoop();
    } else {
      soundEngine.stopDaglatroFireLoop();
    }
  }, [isScoreFireActive]);

  const displayedHandTitle = scoringPlayback
    ? scoringPlayback.nextRun.lastPlayedHandName ?? 'Mano'
    : orderedSelectedIds.length > 0
    ? `${handPreview.handName} (Nv.${handPreview.level})`
    : 'Selecciona hasta 5 cartas';

  const progressPct = Math.min(
    100,
    run.targetScore > 0 ? Math.round((run.roundScore / run.targetScore) * 100) : 0
  );

  const toggleSelectCard = (cardId: string) => {
    if (scoringPlayback || discardingFlight || run.phase !== 'playing') return;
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
      setRun(res.run);
      setSelectedCardIds([]);
      commitRunOutcomeStats(res.run);
      if (res.run.phase === 'cash_out' || res.run.phase === 'victory') {
        soundEngine.playDaglatroBlindClear();
      } else {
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
      nextRun: res.run,
      isSlidingIn: !prefersReduced && Object.keys(startRects).length > 0,
      startRects,
    });
  };

  const handleDiscard = () => {
    if (
      scoringPlayback ||
      discardingFlight ||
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
    const next = discardCards(run, orderedSelectedIds);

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

  const handleMoveHandCard = (cardId: string, dir: -1 | 1) => {
    const idx = run.hand.findIndex((c) => c.id === cardId);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= run.hand.length) return;
    const ids = run.hand.map((c) => c.id);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    soundEngine.playUiSwitch('tab');
    setRun((prev) => reorderHandCards(prev, ids));
  };

  const handleDropHandCard = (targetId: string) => {
    const srcId = dragCardIdRef.current;
    dragCardIdRef.current = null;
    if (!srcId || srcId === targetId) return;
    const ids = run.hand.map((c) => c.id);
    const from = ids.indexOf(srcId);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) return;
    ids.splice(from, 1);
    ids.splice(to, 0, srcId);
    soundEngine.playCardSlide(0.7);
    setRun((prev) => reorderHandCards(prev, ids));
  };

  const handleDropJoker = (targetInstanceId: string) => {
    const srcId = dragJokerIdRef.current;
    dragJokerIdRef.current = null;
    if (!srcId || srcId === targetInstanceId) return;
    const ids = run.jokers.map((j) => j.instanceId);
    const from = ids.indexOf(srcId);
    const to = ids.indexOf(targetInstanceId);
    if (from === -1 || to === -1) return;
    ids.splice(from, 1);
    ids.splice(to, 0, srcId);
    soundEngine.playCardSlide(0.7);
    setRun((prev) => reorderJokers(prev, ids));
  };

  const handleUseConsumable = (item: ConsumableInstance) => {
    if (scoringPlayback) return;
    if (item.kind === 'tarot' || item.kind === 'spectral') {
      const spec =
        item.kind === 'tarot' ? TAROT_MAP[item.tarotId] : SPECTRAL_MAP[item.spectralId];
      if (spec.maxSelect > 0) {
        if (
          orderedSelectedIds.length < spec.minSelect ||
          orderedSelectedIds.length > spec.maxSelect
        ) {
          setArmedConsumableId(item.instanceId);
          soundEngine.playUiSwitch('tab');
          return;
        }
      }
    }
    const res = useConsumableFromSlot(
      run,
      item.instanceId,
      orderedSelectedIds,
      Math.random,
      unlockedJokerIds
    );
    if (res.ok) {
      const handledWheel = handleWheelResultFeedback(res.wheelResult);
      if (!handledWheel) {
        soundEngine.playDaglatroConsumable();
      }
      setArmedConsumableId(null);
      setRun(res.run);
      setSelectedCardIds([]);
    } else {
      soundEngine.playUiSwitch('tab');
      setRun((prev) => ({ ...prev, statusBanner: res.message }));
    }
  };

  const startRunWithMode = (mode: DaglatroMode) => {
    soundEngine.playUiSwitch('confirm');
    if (discardTimerRef.current !== null) {
      window.clearTimeout(discardTimerRef.current);
      discardTimerRef.current = null;
    }
    if (playSlideTimerRef.current !== null) {
      window.clearTimeout(playSlideTimerRef.current);
      playSlideTimerRef.current = null;
    }
    soundEngine.stopDaglatroFireLoop();
    setDiscardingFlight(null);
    setScoringPlayback(null);
    setPendingTearPackId(null);
    setSelectedCardIds([]);
    setPackSelectedCardIds([]);
    setArmedConsumableId(null);
    setHoveredJoker(null);
    setConfirmSellJokerId(null);
    setModePickerOpen(false);
    setRun(createNewRun(Math.random, mode));
  };

  const handleStartNewRun = () => {
    soundEngine.playUiSwitch('tab');
    setModePickerOpen(true);
  };

  const hoveredJokerData = useMemo(
    () =>
      hoveredJoker
        ? run.jokers.find((j) => j.instanceId === hoveredJoker.instanceId) ?? null
        : null,
    [run.jokers, hoveredJoker]
  );

  const jokerSlotLimit = useMemo(
    () => getJokerSlotLimit(run.jokers, run.vouchers),
    [run.jokers, run.vouchers]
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

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#525866] dark:text-[#94A3B8]">
          <span className="w-2 h-2 bg-[#DC2626] border border-[#111316]" aria-hidden="true" />
          <span className="font-bold text-[#111316] dark:text-white">DAGlatro</span>
          <span>·</span>
          <span>Balatro Table</span>
          <span
            data-testid="daglatro-active-mode-badge"
            className={`px-2 py-0.5 text-[10px] font-bold border ${
              run.mode === 'folio'
                ? 'bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] border-[#34D399]'
                : 'bg-[#161B24] text-white/90 border-white/25'
            }`}
          >
            {run.mode === 'folio' ? 'Modo Folio · Umamusume' : 'Modo Normal'}
          </span>
        </div>
        <DaglatroMusicBar onUnmuteMasterIfNeeded={onUnmuteMasterIfNeeded} />
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-stretch">
        {/* FIXED LEFT HUD PANEL */}
        <aside className="w-full lg:w-[295px] xl:w-[320px] shrink-0 flex flex-col gap-3">
          <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-4 space-y-3.5">
            {/* Blind Header & Ante */}
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/15">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 shrink-0 bg-[#12161E] border border-white/15 flex items-center justify-center p-1">
                  <img
                    src={blindInfo.iconUrl}
                    alt={blindInfo.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#FFE600]">
                      Ante {run.ante}/8
                    </span>
                    <DiamondPips filled={run.ante} total={8} tone="light" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-white leading-tight truncate">
                    {blindInfo.name}
                  </h2>
                </div>
              </div>
              {onOpenHelp && (
                <button
                  type="button"
                  onClick={onOpenHelp}
                  className="p-1.5 border border-white/15 text-white/70 hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors shrink-0"
                  title="Guía de DAGlatro"
                  aria-label="Abrir ayuda de DAGlatro"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Blind Rule Description + Director's Cut / Retcon shortcut */}
            <div
              className="p-2.5 text-xs border leading-snug space-y-2"
              style={{
                borderColor: run.bossDisabled ? '#22C55E' : `${blindInfo.accentHex}88`,
                backgroundColor: '#121721',
              }}
            >
              {run.bossDisabled && activeBoss ? (
                <div className="flex items-center gap-1.5 text-[#4ADE80] font-semibold">
                  <ShieldOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Efecto de Jefe desactivado.</span>
                </div>
              ) : (
                <p className="text-white/85">{blindInfo.descriptionEs}</p>
              )}

              {run.phase === 'playing' && hasBossRerollVoucher && upcomingAnteBoss && (
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num text-white/70">
                    <span>Boss Ante {run.ante}:</span>
                    <span className="text-[#FCA5A5] font-bold truncate">{upcomingAnteBoss.name}</span>
                  </div>
                  <button
                    type="button"
                    data-testid="hud-reroll-boss-btn"
                    disabled={!bossRerollState.allowed || !bossRerollState.canAfford || Boolean(scoringPlayback)}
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

            {/* Target Score & Round Score */}
            <div className="p-3 bg-[#10141C] border border-white/15 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-mono-num uppercase text-white/60">Objetivo</span>
                <span className="font-mono-num text-xl font-bold text-[#F87171]">
                  {run.targetScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-mono-num uppercase text-white/60">Puntuación</span>
                <span className="font-mono-num text-xl font-bold text-white">
                  {run.roundScore.toLocaleString()}
                </span>
              </div>
              <div className="h-2 w-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: progressPct >= 100 ? '#22C55E' : '#FFE600',
                  }}
                />
              </div>
            </div>

            {/* Balatro Chips x Mult Readout */}
            <div
              data-testid="daglatro-scoreboard"
              data-fire-active={isScoreFireActive ? 'true' : 'false'}
              className={`relative p-3 bg-[#0E1219] border space-y-2 transition-colors ${
                isScoreFireActive
                  ? 'border-[#FB923C] shadow-[0_0_24px_rgba(249,115,22,0.42)]'
                  : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="font-display text-sm font-bold text-[#FFE600] truncate flex items-center gap-1.5">
                  {isScoreFireActive && (
                    <Flame
                      className="w-4 h-4 text-[#FB923C] shrink-0 animate-pulse"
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
                      className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#FDBA74] shrink-0"
                    >
                      SUPERABLE
                    </span>
                  )
                )}
              </div>
              <div
                className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 relative z-10 ${
                  isScoreFireActive ? 'pt-6' : ''
                }`}
              >
                <div
                  className={`relative py-2 px-2 bg-[#0077CC] text-white text-center font-mono-num font-bold text-lg shadow-inner ${
                    isScoreFireActive ? 'animate-daglatro-fire-box' : ''
                  }`}
                >
                  {isScoreFireActive && (
                    <div data-testid="daglatro-score-fire">
                      <BalatroBoxFlames tone="chips" />
                    </div>
                  )}
                  <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                    {displayedChips.toLocaleString()}
                  </span>
                </div>
                <span className="font-mono-num text-base font-bold text-[#F87171]">×</span>
                <div
                  className={`relative py-2 px-2 bg-[#D93829] text-white text-center font-mono-num font-bold text-lg shadow-inner ${
                    isScoreFireActive ? 'animate-daglatro-fire-box' : ''
                  }`}
                >
                  {isScoreFireActive && <BalatroBoxFlames tone="mult" />}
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

            {/* Hands / Discards / Money / Deck */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 bg-[#121721] border border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-mono-num text-white/65">Manos</span>
                <span className="font-mono-num text-lg font-bold text-[#38BDF8]">
                  {run.handsLeft}
                </span>
              </div>
              <div className="p-2.5 bg-[#121721] border border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-mono-num text-white/65">Descartes</span>
                <span className="font-mono-num text-lg font-bold text-[#FB7185]">
                  {run.discardsLeft}
                </span>
              </div>
              <div className="p-2.5 bg-[#121721] border border-[#F59E0B]/35 flex items-center justify-between">
                <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" /> Dinero
                </span>
                <span
                  className={`font-mono-num text-lg font-bold ${
                    run.money < 0 ? 'text-[#F87171]' : 'text-[#FBBF24]'
                  }`}
                >
                  ${run.money}
                </span>
              </div>
              <div className="p-2.5 bg-[#121721] border border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-white/60" aria-hidden="true" /> Mazo
                </span>
                <span className="font-mono-num text-base font-bold text-white">
                  {run.drawPile.length}/{run.deck.length}
                </span>
              </div>
            </div>

            {/* Quick HUD Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
              <div className="text-[11px] font-mono-num text-white/60">
                Colección: <span className="text-[#FFE600] font-bold">{discoveredPct}%</span>
              </div>
              <div className="flex items-center gap-3">
                {onReplayTutorial && (
                  <button
                    type="button"
                    onClick={onReplayTutorial}
                    className="text-[11px] font-mono-num text-[#FFE600]/85 hover:text-[#FFE600] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Tutorial Jimbo
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartNewRun}
                  className="text-[11px] font-mono-num text-white/75 hover:text-[#FFE600] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Nueva partida
                </button>
              </div>
            </div>
          </ChamferPanel>
        </aside>

        {/* MAIN PLAY AREA */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* TOP ROW: JOKERS (5) + CONSUMABLES (2) */}
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_260px] gap-3">
            {/* Equipped Jokers — clean transparent stage, larger cards, zero clutter underneath */}
            <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold tracking-tight">
                    Comodines equipados ({run.jokers.length}/{jokerSlotLimit})
                  </h3>
                </div>
                <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                  2× Clic der. vende · Arrastra para reordenar
                </span>
              </div>

              {run.jokers.length === 0 ? (
                <div className="min-h-[178px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-4">
                  {run.mode === 'folio'
                    ? 'Sin Comodines equipados. Supera el Blind y abre Buffoon Packs o Sobres Umamusume en la Tienda para equipar Comodines.'
                    : 'Sin Comodines equipados. Supera el Blind y abre un Buffoon Pack en la Tienda para descubrir y equipar Comodines.'}
                </div>
              ) : (
                <div
                  data-testid="daglatro-jokers-bar"
                  className={`min-h-[178px] flex flex-wrap gap-3 sm:gap-4 items-center justify-start py-1 ${
                    nopePulse ? 'animate-daglatro-nope-shake' : ''
                  }`}
                >
                  {run.jokers.map((j) => {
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

                    const updateHoverRect = (el: HTMLElement) => {
                      const rect = el.getBoundingClientRect();
                      setHoveredJoker({
                        instanceId: j.instanceId,
                        rect: {
                          left: rect.left,
                          top: rect.top,
                          width: rect.width,
                          height: rect.height,
                        },
                      });
                    };

                    return (
                      <div
                        key={j.instanceId}
                        data-testid={`equipped-joker-${j.instanceId}`}
                        draggable={!scoringPlayback}
                        onDragStart={() => {
                          setHoveredJoker(null);
                          setConfirmSellJokerId(null);
                          dragJokerIdRef.current = j.instanceId;
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropJoker(j.instanceId)}
                        onMouseEnter={(e) => updateHoverRect(e.currentTarget)}
                        onMouseLeave={() =>
                          setHoveredJoker((prev) =>
                            prev?.instanceId === j.instanceId ? null : prev
                          )
                        }
                        onFocus={(e) => updateHoverRect(e.currentTarget)}
                        onBlur={() =>
                          setHoveredJoker((prev) =>
                            prev?.instanceId === j.instanceId ? null : prev
                          )
                        }
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (scoringPlayback) return;
                          if (confirmSellJokerId !== j.instanceId) {
                            soundEngine.playTradeConfirmPrompt();
                            setConfirmSellJokerId(j.instanceId);
                            return;
                          }
                          const res = sellJoker(run, j.instanceId);
                          if (res.ok) {
                            soundEngine.playDaglatroCashOut();
                            setConfirmSellJokerId(null);
                            setHoveredJoker(null);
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
                        className={`relative w-[106px] sm:w-[118px] lg:w-[126px] select-none outline-none focus-visible:ring-2 focus-visible:ring-[#FFE600] ${
                          isEditionStep
                            ? 'animate-daglatro-edition-hit z-20'
                            : isActiveStep
                            ? 'animate-daglatro-joker-pulse z-20'
                            : ''
                        } ${j.disabledForHand ? 'opacity-55' : ''}`}
                      >
                        {isActiveStep && activePlaybackEvent && (
                          <div className="absolute -top-3 left-1/2 z-30 px-2 py-0.5 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold whitespace-nowrap shadow animate-daglatro-float-badge pointer-events-none">
                            {activePlaybackEvent.deltaText}
                          </div>
                        )}

                        <div
                          className={`relative w-full rounded-[4px] transition-shadow ${
                            isArmedSell
                              ? 'ring-2 ring-[#EF4444] shadow-[0_0_24px_rgba(239,68,68,0.65)]'
                              : isActiveStep
                              ? 'ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.45)]'
                              : j.disabledForHand
                              ? 'ring-2 ring-[#EF4444]/80'
                              : ''
                          }`}
                        >
                          {baseCard ? (
                            <CollectibleCard
                              card={baseCard}
                              finishId={editionSpec.finishId}
                              serial={spec?.number ?? 1}
                              flipped={j.faceDown}
                              interactiveTilt
                              enableWebGL={false}
                              fluidSize
                              eager
                            />
                          ) : (
                            <div className="w-full aspect-[63/88] bg-[#161B24] border border-white/20 flex items-center justify-center p-2">
                              <img
                                src={spec?.imageUrl}
                                alt={spec?.name ?? j.jokerId}
                                referrerPolicy="no-referrer"
                                className="max-w-full max-h-full object-contain"
                              />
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

            {/* Consumables (Planetas, Tarot & Espectrales) */}
            <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold tracking-tight">
                  Consumibles ({run.consumables.filter((c) => !c.negativeCopy).length}/{consumableSlotLimit})
                </h3>
                {hasVoucher(run, 'observatory') && (
                  <span
                    title="Vale Observatory activo: cada Planeta aquí otorga X1.5 Mult al jugar su mano"
                    className="px-1.5 py-0.5 bg-[#0284C7] text-white text-[9px] font-mono-num font-bold"
                  >
                    OBS X1.5
                  </span>
                )}
              </div>

              {run.consumables.length === 0 ? (
                <div className="h-[132px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-3">
                  Sin Planetas, Tarot o Espectrales guardados.
                </div>
              ) : (
                <div
                  className={`grid gap-2 ${
                    consumableSlotLimit >= 3 || run.consumables.length >= 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                  }`}
                >
                  {run.consumables.map((c) => {
                    const isPlanet = c.kind === 'planet';
                    const isSpectral = c.kind === 'spectral';
                    const pSpec = isPlanet ? PLANET_MAP[c.planetId] : null;
                    const sSpec = isSpectral ? SPECTRAL_MAP[c.spectralId] : null;
                    const tSpec = c.kind === 'tarot' ? TAROT_MAP[c.tarotId] : null;
                    const name = pSpec?.name ?? sSpec?.name ?? tSpec?.name ?? '';
                    const desc = pSpec
                      ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                      : sSpec?.descriptionEs ?? tSpec?.descriptionEs ?? '';
                    const imgUrl = pSpec?.imageUrl ?? sSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                    const sellVal = Math.max(
                      1,
                      (pSpec?.sellValue ?? sSpec?.sellValue ?? tSpec?.sellValue ?? 1) + c.sellBonus
                    );
                    const isArmed = armedConsumableId === c.instanceId;
                    const isNegCopy = Boolean(c.negativeCopy);
                    const compactConsumable = consumableSlotLimit >= 3 || run.consumables.length >= 3;

                    return (
                      <div
                        key={c.instanceId}
                        title={isNegCopy ? `${desc} (Copia Negative de Perkeo: +0 espacios)` : desc}
                        className={`${compactConsumable ? 'p-1.5' : 'p-2'} ${
                          isNegCopy
                            ? 'bg-[#090D14] border-[#22D3EE]/80 shadow-[inset_0_0_16px_rgba(34,211,238,0.22)]'
                            : isSpectral
                            ? 'bg-[#111928] border-[#38BDF8]/40'
                            : 'bg-[#161B24] border-white/15'
                        } text-white border ${
                          isArmed ? 'border-[#FFE600] ring-1 ring-[#FFE600]' : ''
                        } flex flex-col items-center justify-between gap-1`}
                      >
                        <div className="w-full flex items-center justify-between text-[9px] font-mono-num">
                          <span
                            className={
                              isNegCopy
                                ? 'text-[#67E8F9] font-bold'
                                : isPlanet
                                ? 'text-[#38BDF8]'
                                : isSpectral
                                ? 'text-[#22D3EE] font-bold'
                                : 'text-[#C084FC]'
                            }
                          >
                            {isNegCopy ? 'NEG' : isPlanet ? 'Planeta' : isSpectral ? 'Espectral' : 'Tarot'}
                          </span>
                          <span className="text-[#FBBF24]">${sellVal}</span>
                        </div>
                        <img
                          src={imgUrl}
                          alt={name}
                          referrerPolicy="no-referrer"
                          className={`w-10 h-14 object-contain ${
                            isNegCopy ? 'invert hue-rotate-180 contrast-125' : ''
                          }`}
                        />
                        <div className="text-[11px] font-bold text-center leading-tight line-clamp-1">
                          {name}
                        </div>
                        <div className="w-full flex items-center gap-1 pt-1">
                          <button
                            type="button"
                            disabled={Boolean(scoringPlayback)}
                            onClick={() => handleUseConsumable(c)}
                            className="flex-1 py-0.5 bg-[#FFE600] text-[#111316] text-[10px] font-mono-num font-bold hover:bg-white cursor-pointer"
                          >
                            Usar
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(scoringPlayback)}
                            onClick={() => {
                              soundEngine.playDaglatroCashOut();
                              setRun((prev) => sellConsumable(prev, c.instanceId));
                            }}
                            className="px-1.5 py-0.5 bg-white/10 hover:bg-[#DC2626] text-[10px] font-mono-num cursor-pointer"
                            title={`Vender $${sellVal}`}
                          >
                            $
                          </button>
                        </div>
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
            innerClassName="p-4 sm:p-5 min-h-[260px] flex flex-col justify-between gap-4"
          >
            {/* Stage Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2.5">
              <div
                className={`text-xs font-mono-num font-semibold ${
                  nopePulse
                    ? 'text-[#DC2626] dark:text-[#FCA5A5] animate-daglatro-nope-shake'
                    : 'text-[#111316] dark:text-[#FFE600]'
                }`}
              >
                {run.statusBanner}
              </div>
              {run.phase === 'playing' && (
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

            {/* PHASE 2: ACTIVE PLAYING STAGE (IDLE) */}
            {!scoringPlayback && run.phase === 'playing' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-2">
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
                  <div className="space-y-2">
                    <div className="text-xs font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Vista previa de jugada
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-[#111316] dark:text-white">
                      {handPreview.handName}{' '}
                      <span className="text-base font-mono-num text-[#D97706] dark:text-[#FFE600]">
                        Nv.{handPreview.level}
                      </span>
                    </div>
                    <div className="text-xs text-[#525866] dark:text-[#94A3B8] font-mono-num">
                      {handPreview.scoringCardIds.length} carta(s) puntúan ·{' '}
                      {handPreview.displayChips} Chips × {handPreview.displayMult} Mult base
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-w-md">
                    <div className="font-display text-lg font-bold text-[#111316] dark:text-white">
                      Elige cartas de tu mano para jugar o descartar
                    </div>
                    <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                      Evalúa primero las cartas que puntúan de izquierda a derecha, luego las cartas en mano y por último tus Comodines de izquierda a derecha.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* PHASE 3: CASH OUT */}
            {!scoringPlayback && run.phase === 'cash_out' && run.cashOut && (
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="w-full max-w-md bg-[#161B24] text-white border border-[#FFE600]/60 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/15 pb-2">
                    <span className="font-display text-lg font-bold text-[#FFE600]">
                      ¡{run.cashOut.blindName} superada!
                    </span>
                    <span className="font-mono-num text-xl font-bold text-[#4ADE80]">
                      +${run.cashOut.totalEarned}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono-num">
                    <div className="flex justify-between">
                      <span className="text-white/75">Recompensa Blind</span>
                      <span className="text-[#FBBF24] font-bold">+${run.cashOut.blindReward}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/75">
                        Manos restantes ({run.cashOut.remainingHands} × $1)
                      </span>
                      <span className="text-[#38BDF8] font-bold">+${run.cashOut.handsBonus}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/75">
                        Interés ($1 cada $5, máx ${run.cashOut.interestCap})
                      </span>
                      <span className="text-[#FBBF24] font-bold">+${run.cashOut.interestEarned}</span>
                    </div>
                    {run.cashOut.jokerPayouts.map((jp, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="text-white/75">{jp.name}</span>
                        <span className="text-[#4ADE80] font-bold">+${jp.amount}</span>
                      </div>
                    ))}
                  </div>
                  <TacticalButton
                    variant="hazard"
                    className="w-full"
                    onClick={() => {
                      soundEngine.playDaglatroCashOut();
                      setRun((prev) =>
                        enterShopFromCashOut(prev, unlockedJokerIds, Math.random, unlockedUmamusumeIds)
                      );
                    }}
                  >
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    Cobrar y entrar en la Tienda
                  </TacticalButton>
                </div>
              </div>
            )}

            {/* PHASE 4: SHOP (3-ZONE BALATRO LAYOUT) */}
            {!scoringPlayback && run.phase === 'shop' && (
              <div className="space-y-4">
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
                        setRun((prev) => rerollShop(prev, unlockedJokerIds));
                      }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      {run.freeRerollsRemaining > 0
                        ? `Reroll GRATIS (${run.freeRerollsRemaining})`
                        : `Reroll ($${run.rerollCost})`}
                    </TacticalButton>
                    <TacticalButton
                      variant="hazard"
                      size="sm"
                      onClick={() => {
                        soundEngine.playUiSwitch('confirm');
                        setRun((prev) => leaveShopAndStartNextBlind(prev));
                      }}
                    >
                      Siguiente Blind
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </TacticalButton>
                  </div>
                </div>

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
                        const offerEdition = offer.edition ?? 'base';
                        const editionSpec = EDITION_SPECS[offerEdition];
                        return (
                          <div
                            key={offer.offerId}
                            className={`p-2.5 bg-[#161B24] text-white border ${
                              offer.sold
                                ? 'border-white/10 opacity-45'
                                : RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                            } flex flex-col justify-between gap-2`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                                  {spec?.rarity}
                                </span>
                                {offerEdition !== 'base' && (
                                  <span className={`px-1 py-0.5 font-bold ${EDITION_BADGE_CLS[offerEdition]}`}>
                                    {editionSpec.shortLabel}
                                  </span>
                                )}
                              </div>
                              <span className="text-[#FBBF24] font-bold text-xs shrink-0">${offer.cost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1.5">
                              {baseCard ? (
                                <div className="w-[72px] py-1">
                                  <CollectibleCard
                                    card={baseCard}
                                    finishId={editionSpec.finishId}
                                    serial={spec?.number ?? 1}
                                    interactiveTilt
                                    enableWebGL={false}
                                    fluidSize
                                    eager
                                  />
                                </div>
                              ) : (
                                <img
                                  src={spec?.imageUrl}
                                  alt={spec?.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-16 object-contain"
                                />
                              )}
                              <div className="text-xs font-bold leading-tight">{spec?.name}</div>
                              <p className="text-[10px] text-white/70 line-clamp-2">
                                {offerEdition !== 'base'
                                  ? `${editionSpec.name} (${editionSpec.effectEs}) · ${spec?.effectText ?? ''}`
                                  : spec?.effectText}
                              </p>
                            </div>
                            <TacticalButton
                              variant="hazard"
                              size="sm"
                              disabled={offer.sold}
                              onClick={() => {
                                const res = buyShopOffer(
                                  run,
                                  offer.offerId,
                                  'keep',
                                  Math.random,
                                  unlockedJokerIds
                                );
                                if (res.ok) {
                                  const boughtJoker = res.run.jokers[res.run.jokers.length - 1];
                                  if (offerEdition !== 'base' && boughtJoker) {
                                    triggerEditionAnimation(boughtJoker.instanceId, offerEdition);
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
                        return (
                          <div
                            key={offer.offerId}
                            className={`p-2.5 bg-[#161B24] text-white border ${
                              offer.sold ? 'border-white/10 opacity-45' : 'border-[#38BDF8]/45'
                            } flex flex-col justify-between gap-2`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span className="text-[#93C5FD] font-bold">Carta de Juego</span>
                              <span className="text-[#FBBF24] font-bold text-xs">${cardCost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1.5">
                              <PlayingCardTile card={offer.card} compact />
                              <div className="text-[11px] font-bold leading-tight">
                                {formatCardLabel(offer.card)}
                              </div>
                            </div>
                            <TacticalButton
                              variant="hazard"
                              size="sm"
                              disabled={offer.sold}
                              onClick={() => {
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
                            >
                              {offer.sold ? 'Comprada' : `Añadir al mazo $${cardCost}`}
                            </TacticalButton>
                          </div>
                        );
                      }

                      const isPlanet = offer.kind === 'planet';
                      const pSpec = isPlanet ? PLANET_MAP[offer.planetId] : null;
                      const tSpec = !isPlanet ? TAROT_MAP[offer.tarotId] : null;
                      const name = pSpec?.name ?? tSpec?.name ?? '';
                      const desc = pSpec
                        ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                        : tSpec?.descriptionEs ?? '';
                      const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                      const canDirectUse = isPlanet || (tSpec?.maxSelect ?? 1) === 0;

                      return (
                        <div
                          key={offer.offerId}
                          className={`p-2.5 bg-[#161B24] text-white border ${
                            offer.sold ? 'border-white/10 opacity-45' : 'border-white/15'
                          } flex flex-col justify-between gap-2`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono-num">
                            <span className={isPlanet ? 'text-[#38BDF8]' : 'text-[#C084FC]'}>
                              {isPlanet ? 'Planeta' : 'Tarot'}
                            </span>
                            <span className="text-[#FBBF24] font-bold text-xs">${offer.cost}</span>
                          </div>
                          <div className="flex flex-col items-center text-center gap-1">
                            <img
                              src={imgUrl}
                              alt={name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-16 object-contain"
                            />
                            <div className="text-xs font-bold leading-tight">{name}</div>
                            <p className="text-[10px] text-white/70 line-clamp-2">{desc}</p>
                          </div>
                          <div className="flex gap-1">
                            {canDirectUse && (
                              <button
                                type="button"
                                disabled={offer.sold}
                                onClick={() => {
                                  const res = buyShopOffer(
                                    run,
                                    offer.offerId,
                                    'buy_and_use',
                                    Math.random,
                                    unlockedJokerIds
                                  );
                                  if (res.ok) {
                                    const handledWheel = handleWheelResultFeedback(res.wheelResult);
                                    if (!handledWheel) {
                                      soundEngine.playDaglatroConsumable();
                                    }
                                    setRun(res.run);
                                  } else {
                                    setRun((prev) => ({ ...prev, statusBanner: res.message }));
                                  }
                                }}
                                className="flex-1 py-1.5 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold hover:bg-white disabled:opacity-40 cursor-pointer"
                              >
                                {offer.sold ? 'Vendido' : 'Usar'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={offer.sold}
                              onClick={() => {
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
                              className="flex-1 py-1.5 bg-white/15 text-white text-[11px] font-mono-num font-bold hover:bg-white/25 disabled:opacity-40 cursor-pointer"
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
                  {/* ZONE 2: ANTE VOUCHER + BOSS REROLL */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Vale del Ante {run.ante}
                    </div>
                    {run.activeVoucherId ? (
                      (() => {
                        const vSpec = VOUCHER_MAP[run.activeVoucherId];
                        const vCost = getVoucherCost(run.activeVoucherId, run);
                        return (
                          <div
                            data-testid="daglatro-voucher-slot"
                            className="p-2.5 bg-[#161B24] text-white border border-[#FFE600]/60 flex flex-col justify-between gap-2"
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span className="px-1.5 py-0.5 bg-[#FFE600]/15 text-[#FFE600] font-bold">
                                VALE · TIER {vSpec.tier}
                              </span>
                              <span className="text-[#FBBF24] font-bold text-xs">${vCost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1">
                              <img
                                src={vSpec.imageUrl}
                                alt={vSpec.name}
                                referrerPolicy="no-referrer"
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
                                const res = buyVoucher(run, unlockedJokerIds);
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
                      })()
                    ) : (
                      <div
                        data-testid="daglatro-voucher-slot"
                        className="p-4 bg-[#12161E] text-white/60 border border-dashed border-white/15 text-center text-xs space-y-1"
                      >
                        <div className="font-bold text-white/80">Vale canjeado</div>
                        <p className="text-[11px]">
                          El siguiente Vale aparecerá tras derrotar al Boss Blind de este Ante.
                        </p>
                      </div>
                    )}

                    {hasBossRerollVoucher && upcomingAnteBoss && (
                      <div className="p-2.5 bg-[#161B24] border border-[#F87171]/45 space-y-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={upcomingAnteBoss.iconUrl}
                            alt={upcomingAnteBoss.name}
                            referrerPolicy="no-referrer"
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
                        const cost = getPackCost(slot.packId, run.jokers, run.vouchers);
                        const kindLabel =
                          spec.kind === 'buffoon'
                            ? `${unlockedJokerIds.length}/150 Jokers`
                            : spec.kind === 'umamusume'
                            ? `${unlockedUmamusumeIds.length}/38 Folio`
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
                            : spec.kind === 'celestial'
                            ? 'text-[#38BDF8]'
                            : spec.kind === 'standard'
                            ? 'text-[#93C5FD]'
                            : spec.kind === 'spectral'
                            ? 'text-[#22D3EE] font-bold'
                            : 'text-[#C084FC]';
                        const isPackDisabled =
                          slot.opened ||
                          (spec.kind === 'buffoon' && unlockedJokerIds.length === 0) ||
                          (spec.kind === 'umamusume' && unlockedUmamusumeIds.length === 0);
                        return (
                          <div
                            key={slot.slotId}
                            className={`p-2.5 bg-[#161B24] text-white border ${
                              slot.opened
                                ? 'border-white/10 opacity-45'
                                : spec.kind === 'umamusume'
                                ? 'border-[#10B981]/75 shadow-[0_0_16px_rgba(16,185,129,0.18)]'
                                : spec.kind === 'buffoon'
                                ? 'border-[#FFE600]/65'
                                : spec.kind === 'spectral'
                                ? 'border-[#22D3EE]/60'
                                : 'border-white/20'
                            } flex flex-col justify-between gap-2`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span className={kindCls}>{kindLabel}</span>
                              <span className="text-[#FBBF24] font-bold text-xs">${cost}</span>
                            </div>
                            <div className="flex flex-col items-center text-center gap-1">
                              <img
                                src={spec.imageUrl}
                                alt={spec.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-16 object-contain"
                              />
                              <div className="text-xs font-bold leading-tight">{spec.name}</div>
                              <p className="text-[10px] text-white/70 line-clamp-2">
                                {spec.descriptionEs}
                              </p>
                            </div>
                            <TacticalButton
                              variant={spec.kind === 'buffoon' || spec.kind === 'umamusume' ? 'hazard' : 'primary'}
                              size="sm"
                              disabled={isPackDisabled}
                              onClick={() => {
                                const res = openShopBoosterPack(
                                  run,
                                  slot.slotId,
                                  unlockedJokerIds,
                                  Math.random,
                                  unlockedUmamusumeIds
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
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#111316] dark:text-white">
                      {BOOSTER_PACK_MAP[run.openedBooster.packId].name}
                    </h3>
                    <p className="text-xs font-mono-num text-[#525866] dark:text-[#94A3B8]">
                      Elige {run.openedBooster.picksRemaining} carta(s)
                      {run.openedBooster.packHand
                        ? ` · Selecciona cartas de tu mano abajo para aplicar Tarots o Espectrales (${packSelectedCardIds.length} sel.)`
                        : ''}
                    </p>
                  </div>
                  <TacticalButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      setPackSelectedCardIds([]);
                      setRun((prev) => skipBoosterPack(prev));
                    }}
                  >
                    Saltar sobre
                  </TacticalButton>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {run.openedBooster.options.map((opt) => {
                    if (opt.kind === 'joker') {
                      const spec = getAnyJokerSpec(opt.jokerId);
                      const baseCard =
                        BALATRO_CARD_MAP[opt.jokerId] ?? CARD_MAP[opt.jokerId];
                      const optEdition = opt.edition ?? 'base';
                      const editionSpec = EDITION_SPECS[optEdition];
                      return (
                        <div
                          key={opt.optionId}
                          className={`p-3 bg-[#161B24] text-white border ${
                            RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                          } flex flex-col justify-between gap-2`}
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
                          <div className="flex flex-col items-center text-center gap-1.5">
                            {baseCard ? (
                              <div className="w-[78px] py-1">
                                <CollectibleCard
                                  card={baseCard}
                                  finishId={editionSpec.finishId}
                                  serial={spec?.number ?? 1}
                                  interactiveTilt
                                  enableWebGL={false}
                                  fluidSize
                                  eager
                                />
                              </div>
                            ) : (
                              <img
                                src={spec?.imageUrl}
                                alt={spec?.name}
                                referrerPolicy="no-referrer"
                                className="w-16 h-20 object-contain drop-shadow"
                              />
                            )}
                            <div className="text-xs font-bold leading-tight">{spec?.name}</div>
                            <p className="text-[11px] text-white/75 leading-snug">
                              {optEdition !== 'base'
                                ? `${editionSpec.name} (${editionSpec.effectEs}) · ${spec?.effectText ?? ''}`
                                : spec?.effectText}
                            </p>
                          </div>
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            onClick={() => {
                              const res = pickBoosterOption(
                                run,
                                opt.optionId,
                                packSelectedCardIds,
                                Math.random,
                                unlockedJokerIds
                              );
                              if (res.ok) {
                                const addedJoker = res.run.jokers[res.run.jokers.length - 1];
                                if (optEdition !== 'base' && addedJoker) {
                                  triggerEditionAnimation(addedJoker.instanceId, optEdition);
                                } else {
                                  soundEngine.playDaglatroCardSelect(true);
                                }
                                setPackSelectedCardIds([]);
                                setRun(res.run);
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
                          className="p-3 bg-[#161B24] text-white border border-[#38BDF8]/50 flex flex-col justify-between gap-2"
                        >
                          <div className="text-[10px] font-mono-num text-[#93C5FD] font-bold">
                            Carta Estándar
                          </div>
                          <div className="flex flex-col items-center text-center gap-1.5">
                            <PlayingCardTile card={opt.card} compact />
                            <div className="text-xs font-bold leading-tight">
                              {formatCardLabel(opt.card)}
                            </div>
                          </div>
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            onClick={() => {
                              const res = pickBoosterOption(
                                run,
                                opt.optionId,
                                [],
                                Math.random,
                                unlockedJokerIds
                              );
                              if (res.ok) {
                                soundEngine.playDaglatroCardSelect(true);
                                setPackSelectedCardIds([]);
                                setRun(res.run);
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
                    const desc = pSpec
                      ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                      : sSpec?.descriptionEs ?? tSpec?.descriptionEs ?? '';
                    const imgUrl = pSpec?.imageUrl ?? sSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                    const minSel = sSpec?.minSelect ?? tSpec?.minSelect ?? 0;
                    const maxSel = sSpec?.maxSelect ?? tSpec?.maxSelect ?? 0;
                    const hasValidSelection =
                      maxSel === 0 ||
                      (packSelectedCardIds.length >= minSel && packSelectedCardIds.length <= maxSel);

                    return (
                      <div
                        key={opt.optionId}
                        className={`p-3 ${
                          isSpectral
                            ? 'bg-[#111928] border-[#22D3EE]/50'
                            : 'bg-[#161B24] border-white/20'
                        } text-white border flex flex-col justify-between gap-2`}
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
                        <div className="flex flex-col items-center text-center gap-1.5">
                          <img
                            src={imgUrl}
                            alt={name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-20 object-contain"
                          />
                          <div className="text-xs font-bold leading-tight">{name}</div>
                          <p className="text-[11px] text-white/75 leading-snug">{desc}</p>
                        </div>
                        <TacticalButton
                          variant={hasValidSelection ? 'hazard' : 'outline'}
                          size="sm"
                          onClick={() => {
                            const res = pickBoosterOption(
                              run,
                              opt.optionId,
                              packSelectedCardIds,
                              Math.random,
                              unlockedJokerIds
                            );
                            if (res.ok) {
                              const handledWheel = handleWheelResultFeedback(res.wheelResult);
                              if (!handledWheel) {
                                soundEngine.playDaglatroConsumable();
                              }
                              setPackSelectedCardIds([]);
                              setRun(res.run);
                            } else {
                              setRun((prev) => ({ ...prev, statusBanner: res.message }));
                            }
                          }}
                        >
                          {maxSel === 0
                            ? 'Usar'
                            : hasValidSelection
                            ? `Aplicar (${packSelectedCardIds.length})`
                            : opt.kind === 'tarot' && packSelectedCardIds.length === 0
                            ? 'Guardar / Sel.'
                            : `Elige ${minSel === maxSel ? minSel : `${minSel}–${maxSel}`}`}
                        </TacticalButton>
                      </div>
                    );
                  })}
                </div>

                {run.openedBooster.packHand && run.openedBooster.packHand.length > 0 && (
                  <div className="pt-3 border-t border-[#CBD2D9] dark:border-[#2E3644] space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="font-bold text-[#111316] dark:text-white">
                        Mano del sobre ({run.openedBooster.packHand.length} cartas)
                      </span>
                      {packSelectedCardIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPackSelectedCardIds([])}
                          className="text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                        >
                          Limpiar selección ({packSelectedCardIds.length})
                        </button>
                      )}
                    </div>
                    <div className="pt-3 pb-1 overflow-x-auto tactical-scroll">
                      <div className="flex items-end justify-start sm:justify-center gap-2 min-w-max px-2">
                        {run.openedBooster.packHand.map((c) => {
                          const isSel = packSelectedCardIds.includes(c.id);
                          return (
                            <PlayingCardTile
                              key={c.id}
                              card={c}
                              compact
                              selected={isSel}
                              onClick={() => {
                                soundEngine.playDaglatroCardSelect(!isSel);
                                setPackSelectedCardIds((prev) =>
                                  prev.includes(c.id)
                                    ? prev.filter((id) => id !== c.id)
                                    : [...prev, c.id].slice(-3)
                                );
                              }}
                            />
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
              <div className="flex-1 flex flex-col items-center justify-center py-4">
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
                      <div className="text-base font-bold text-[#FFE600]">{run.ante}/8</div>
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
                  <TacticalButton variant="hazard" className="w-full" onClick={handleStartNewRun}>
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Jugar otra partida
                  </TacticalButton>
                </div>
              </div>
            )}
          </ChamferPanel>

          {/* BOTTOM HAND ROW & CONTROLS */}
          {run.phase === 'playing' && (
            <ChamferPanel variant="light" cut="md" innerClassName="p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold">
                    Tu mano ({run.hand.length})
                  </h3>
                  <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                    Seleccionadas: {orderedSelectedIds.length}/5
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(scoringPlayback)}
                    onClick={() => {
                      soundEngine.playCardSlide(0.55);
                      setRun((prev) => sortHand(prev, 'rank'));
                    }}
                    className="px-2.5 py-1 text-xs font-mono-num font-semibold border border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                  >
                    Ordenar: Rango
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(scoringPlayback)}
                    onClick={() => {
                      soundEngine.playCardSlide(0.55);
                      setRun((prev) => sortHand(prev, 'suit'));
                    }}
                    className="px-2.5 py-1 text-xs font-mono-num font-semibold border border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                  >
                    Ordenar: Palo
                  </button>
                  {orderedSelectedIds.length > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(scoringPlayback)}
                      onClick={() =>
                        setSelectedCardIds(run.forcedCardId ? [run.forcedCardId] : [])
                      }
                      className="px-2.5 py-1 text-xs font-mono-num text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-4 pb-2 overflow-x-auto tactical-scroll">
                <div className="flex items-end justify-start sm:justify-center gap-2 min-w-max px-2">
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
                    return (
                      <div
                        key={c.id}
                        ref={(el) => {
                          if (el) handCardElMapRef.current.set(c.id, el);
                          else handCardElMapRef.current.delete(c.id);
                        }}
                        className={`flex flex-col items-center gap-1 transition-opacity duration-100 ${
                          isCardInFlight ? 'opacity-0 pointer-events-none' : 'animate-daglatro-card-deal'
                        }`}
                      >
                        <PlayingCardTile
                          card={c}
                          selected={isSel}
                          debuffed={debuffed}
                          forced={forced}
                          onClick={() => toggleSelectCard(c.id)}
                          onDragStart={() => {
                            dragCardIdRef.current = c.id;
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropHandCard(c.id)}
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0 || Boolean(scoringPlayback) || Boolean(discardingFlight)}
                            onClick={() => handleMoveHandCard(c.id, -1)}
                            className="p-0.5 text-[#64748B] hover:text-[#111316] dark:hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                            title="Mover carta a la izquierda"
                            aria-label="Mover carta a la izquierda"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              idx === run.hand.length - 1 ||
                              Boolean(scoringPlayback) ||
                              Boolean(discardingFlight)
                            }
                            onClick={() => handleMoveHandCard(c.id, 1)}
                            className="p-0.5 text-[#64748B] hover:text-[#111316] dark:hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                            title="Mover carta a la derecha"
                            aria-label="Mover carta a la derecha"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <TacticalButton
                  variant="primary"
                  disabled={
                    Boolean(scoringPlayback) ||
                    Boolean(discardingFlight) ||
                    orderedSelectedIds.length === 0 ||
                    run.handsLeft <= 0
                  }
                  onClick={handlePlayHand}
                  className="min-w-[170px]"
                >
                  Jugar mano ({orderedSelectedIds.length})
                </TacticalButton>
                <TacticalButton
                  variant="danger"
                  disabled={
                    Boolean(scoringPlayback) ||
                    Boolean(discardingFlight) ||
                    orderedSelectedIds.length === 0 ||
                    run.discardsLeft <= 0 ||
                    Boolean(run.forcedCardId && orderedSelectedIds.includes(run.forcedCardId))
                  }
                  onClick={handleDiscard}
                  className="min-w-[170px]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Descartar ({orderedSelectedIds.length})
                </TacticalButton>
              </div>
            </ChamferPanel>
          )}
        </div>
      </div>

      {hoveredJoker && hoveredJokerData && (() => {
        const spec = getAnyJokerSpec(hoveredJokerData.jokerId);
        const edition = getJokerEdition(hoveredJokerData);
        const editionSpec = EDITION_SPECS[edition];
        const sellValue = getJokerEffectiveSellValue(hoveredJokerData);
        const liveBadge = getJokerLiveBadge(hoveredJokerData, run);
        const tooltipWidth = 268;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
        const centerX = hoveredJoker.rect.left + hoveredJoker.rect.width / 2;
        const clampedLeft = Math.max(8, Math.min(vw - tooltipWidth - 8, centerX - tooltipWidth / 2));
        const placeBelow = hoveredJoker.rect.top < 175;
        const topPos = placeBelow
          ? hoveredJoker.rect.top + hoveredJoker.rect.height + 10
          : hoveredJoker.rect.top - 10;

        return (
          <div
            role="tooltip"
            data-testid="daglatro-joker-tooltip"
            style={{
              left: `${clampedLeft}px`,
              top: `${topPos}px`,
              width: `${tooltipWidth}px`,
              transform: placeBelow ? 'none' : 'translateY(-100%)',
            }}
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

                <p className="text-xs text-white/90 leading-snug">{spec?.effectText}</p>

                {spec?.mvpNote && (
                  <p className="text-[11px] text-[#67E8F9] leading-snug">{spec.mvpNote}</p>
                )}
              </>
            )}

            {hoveredJokerData.disabledForHand && (
              <p className="text-[11px] font-mono-num font-bold text-[#FCA5A5]">
                Anulado en esta mano por Boss Blind.
              </p>
            )}

            <div
              className={`pt-1 border-t border-white/10 text-[10px] font-mono-num ${
                confirmSellJokerId === hoveredJokerData.instanceId
                  ? 'text-[#FCA5A5] font-bold'
                  : 'text-white/55'
              }`}
            >
              {confirmSellJokerId === hoveredJokerData.instanceId
                ? `Pulsa clic derecho otra vez para confirmar venta (+$${sellValue})`
                : `Clic derecho para vender ($${sellValue})`}
            </div>
          </div>
        );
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
          onClose={() => setCollectionOpen(false)}
        />
      )}
      {modePickerOpen && (
        <DaglatroModeSelectorModal
          unlockedJokerCount={unlockedJokerIds.length}
          unlockedUmamusumeCount={unlockedUmamusumeIds.length}
          canCancel
          onSelectMode={startRunWithMode}
          onCancel={() => setModePickerOpen(false)}
        />
      )}
    </div>
  );
}
