import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Coins,
  FastForward,
  Flame,
  Info,
  Layers,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  BALATRO_CARD_MAP,
  BOOSTER_PACK_MAP,
  EDITION_SPECS,
  getAnyJokerSpec,
  JOKER_MAP,
  PLANET_MAP,
  TAROT_MAP,
  type BoosterPackId,
  type PlanetId,
  type TarotId,
} from '../data/daglatroCatalog';
import { getPlayingCardImageUrl } from '../data/balatroPlayingCards';
import {
  buyShopOffer,
  computePlaybackFireScore,
  discardCards,
  estimateSelectedHandScore,
  formatRankLabel,
  getActiveBossSpec,
  getBlindPreview,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getPackCost,
  getScoreFireMetrics,
  getSuitSymbol,
  isCardDebuffed,
  MAX_CONSUMABLE_SLOTS,
  MAX_JOKER_SLOTS,
  playHand,
  previewSelectedHand,
  reorderHandCards,
  reorderJokers,
  sortHand,
  useConsumableFromSlot,
  type ConsumableInstance,
  type DaglatroRunState,
  type PlayingCard,
  type ScoringStepEvent,
} from '../utils/daglatroEngine';
import {
  getEffectiveConsumableTooltipText,
  getLiveJokerDescription,
  StyledEffectText,
} from '../utils/daglatroJokerText';
import {
  canTutorialDiscardSelection,
  canTutorialPlayHand,
  createTutorialDaglatroRun,
  DAGLATRO_TUTORIAL_STEPS,
  DAGLATRO_TUTORIAL_STEP_MAP,
  enterTutorialShopFromCashOut,
  isShopOfferAllowedInTutorialStep,
  resolvePlanetArrowTarget,
  startTutorialBossRound,
  TUTORIAL_CAVENDISH_OFFER_ID,
  TUTORIAL_JOKER_OFFER_ID,
  TUTORIAL_PLANET_OFFER_ID,
  TUTORIAL_SUGGESTED_BOSS_SPADE_IDS,
  TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS,
  type DaglatroTutorialArrowTarget,
  type DaglatroTutorialStepId,
} from '../utils/daglatroTutorialLogic';
import {
  getAudioForJimboDialogueStep,
  getDialogueLineCharCount,
  JIMBO_FALLBACK_SPRITE_URL,
  JIMBO_SPRITE_URL,
  sliceSegmentsAtCharCount,
  type JimboDialogueLine,
} from '../utils/jimboLogic';
import { preloadJimboAssets } from '../utils/jimboPreload';
import { soundEngine } from '../utils/soundEngine';
import { getDaglatroScoringStepAudio } from '../utils/soundPresets';
import { BalatroScoreFire, type ScoreFireZoneBounds } from './BalatroScoreFire';
import { CollectibleCard } from './CollectibleCard';
import { DaglatroRunInfoModal } from './DaglatroModals';
import { ResilientImage } from './ResilientImage';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';
import { DaglatroMusicBar } from './DaglatroMusicBar';

interface DaglatroJimboTutorialProps {
  onComplete: () => void;
  onUnmuteMasterIfNeeded?: () => void;
}

interface TutorialScoringPlayback {
  playedCards: PlayingCard[];
  events: ScoringStepEvent[];
  stepIndex: number;
  handScore: number;
  baseChips: number;
  baseMult: number;
  nextRun: DaglatroRunState;
}

interface CardRectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
}

type TutorialHoverTarget =
  | { kind: 'equipped_joker'; instanceId: string }
  | { kind: 'shop_joker'; jokerId: string; cost: number }
  | { kind: 'pack'; packId: BoosterPackId; cost: number }
  | { kind: 'planet'; planetId: PlanetId; price: number; priceLabel: 'cost' | 'sell' }
  | { kind: 'tarot'; tarotId: TarotId; price: number; priceLabel: 'cost' | 'sell' };

interface TutorialHoverState {
  key: string;
  target: TutorialHoverTarget;
  rect: CardRectSnapshot;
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

function tokenizeWords(text: string): Array<{ text: string; isSpace: boolean; offset: number }> {
  const tokens: Array<{ text: string; isSpace: boolean; offset: number }> = [];
  const regex = /(\s+|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      text: match[0],
      isSpace: /^\s+$/.test(match[0]),
      offset: match.index,
    });
  }
  return tokens;
}

function TutorialPointerBadge({
  label,
  direction = 'down',
}: {
  label: string;
  direction?: 'down' | 'left' | 'right';
}) {
  return (
    <div
      className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[11px] font-bold shadow-[0_6px_16px_rgba(255,230,0,0.35)] animate-bounce pointer-events-none select-none"
      aria-hidden="true"
    >
      {direction === 'left' && <ArrowLeft className="w-3.5 h-3.5 shrink-0" />}
      <span>{label}</span>
      {direction === 'down' && <ArrowDown className="w-3.5 h-3.5 shrink-0" />}
      {direction === 'right' && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
    </div>
  );
}

function TutorialPlayingCardTile({
  card,
  selected,
  debuffed,
  recommended,
  scoringHighlight,
  floatBadge,
  onClick,
  onPointerDown,
  isDragging = false,
  compact = false,
}: {
  card: PlayingCard;
  selected?: boolean;
  debuffed?: boolean;
  recommended?: boolean;
  scoringHighlight?: boolean;
  floatBadge?: { text: string; tone: ScoringStepEvent['tone'] } | null;
  onClick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  isDragging?: boolean;
  compact?: boolean;
}) {
  const symbol = getSuitSymbol(card.suit);
  const rankStr = formatRankLabel(card.rank);
  const cardImgUrl = getPlayingCardImageUrl(card.suit, card.rank);
  const widthCls = compact
    ? 'w-[70px] sm:w-[82px] aspect-[142/190]'
    : 'daglatro-landscape-card w-[74px] sm:w-[88px] aspect-[142/190]';

  const badgeColor =
    floatBadge?.tone === 'chips'
      ? 'bg-[#0077CC] text-white'
      : floatBadge?.tone === 'xmult'
      ? 'bg-[#DC2626] text-[#FFE600] border border-[#FFE600]'
      : floatBadge?.tone === 'money'
      ? 'bg-[#D97706] text-white'
      : 'bg-[#FE4D40] text-white';

  return (
    <div className={`relative shrink-0 ${scoringHighlight ? 'animate-daglatro-card-pop' : ''}`}>
      {floatBadge && (
        <div
          className={`absolute -top-3 left-1/2 z-20 px-2 py-0.5 text-[11px] font-mono-num font-bold whitespace-nowrap shadow-md pointer-events-none animate-daglatro-float-badge ${badgeColor}`}
        >
          {floatBadge.text}
        </div>
      )}
      {recommended && !selected && !scoringHighlight && !isDragging && (
        <div
          className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] text-[9px] font-mono-num font-bold leading-none pointer-events-none shadow"
          aria-hidden="true"
        >
          ★
        </div>
      )}
      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        aria-label={`${rankStr}${symbol}${selected ? ' seleccionada' : ''}`}
        className={`${widthCls} rounded-[6px] ${
          isDragging
            ? 'ring-2 ring-[#FFE600] shadow-[0_18px_32px_rgba(0,0,0,0.48)] cursor-grabbing'
            : scoringHighlight
            ? 'ring-2 ring-[#FFE600] shadow-[0_10px_24px_rgba(255,230,0,0.42)] cursor-pointer'
            : selected
            ? '-translate-y-3 shadow-[0_12px_22px_rgba(0,0,0,0.38)] ring-2 ring-[#FFE600] cursor-pointer'
            : recommended
            ? 'ring-2 ring-[#FFE600]/80 hover:-translate-y-1.5 shadow-sm cursor-grab'
            : 'hover:-translate-y-1.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.26)] cursor-grab'
        } bg-transparent relative overflow-hidden transition-transform select-none touch-none p-0 border-0`}
      >
        <ResilientImage
          src={cardImgUrl}
          alt={`${rankStr}${symbol}`}
          draggable={false}
          style={{ imageRendering: 'pixelated' }}
          className="w-full h-full object-fill pointer-events-none select-none block"
        />

        {debuffed && (
          <div
            className="absolute inset-0 bg-[#111316]/68 flex flex-col items-center justify-center text-white"
            title="Carta debilitada por Boss Blind: no suma Chips"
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

function JimboTutorialDialogueDock({
  line,
  stepIndex,
  stepNumber,
  totalSteps,
  interaction,
  actionLabel,
  hintLabel,
  centered,
  onContinue,
  onSkip,
}: {
  line: JimboDialogueLine;
  stepIndex: number;
  stepNumber: number;
  totalSteps: number;
  interaction: 'continue' | 'action' | 'finish';
  actionLabel?: string;
  hintLabel?: string;
  centered: boolean;
  onContinue: () => void;
  onSkip: () => void;
}) {
  const [visibleChars, setVisibleChars] = useState(0);
  const [imgSrc, setImgSrc] = useState(JIMBO_SPRITE_URL);
  const timerRef = useRef<number>(0);

  const totalChars = useMemo(() => getDialogueLineCharCount(line), [line]);
  const isTyping = visibleChars < totalChars;

  useEffect(() => {
    setVisibleChars(0);
    clearInterval(timerRef.current);
    const speed = line.typingSpeedMs ?? 20;
    soundEngine.playJimboSpeech(getAudioForJimboDialogueStep(stepIndex), true);

    timerRef.current = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= totalChars) {
          clearInterval(timerRef.current);
          return prev;
        }
        return prev + 1;
      });
    }, speed);

    return () => {
      clearInterval(timerRef.current);
      soundEngine.stopJimboSpeech();
    };
  }, [line, stepIndex, totalChars]);

  useEffect(() => {
    if (!isTyping) {
      soundEngine.stopJimboSpeech();
    }
  }, [isTyping]);

  const slicedSegments = useMemo(
    () => sliceSegmentsAtCharCount(line.segments, visibleChars),
    [line.segments, visibleChars]
  );

  const handleBoxClick = () => {
    if (isTyping) {
      clearInterval(timerRef.current);
      setVisibleChars(totalChars);
      soundEngine.stopJimboSpeech();
      return;
    }
    if (interaction === 'continue' || interaction === 'finish') {
      onContinue();
    }
  };

  const progressPct = Math.round((stepNumber / totalSteps) * 100);

  return (
    <div
      className={
        centered
          ? 'w-full max-w-3xl mx-auto flex flex-col items-center justify-center gap-4 py-4 sm:py-8 px-2'
          : 'daglatro-landscape-tutorial-dock w-full flex flex-row items-center sm:items-stretch gap-2 sm:gap-3'
      }
    >
      {/* Floating Jimbo Sprite */}
      <div className="shrink-0 flex flex-col items-center justify-center">
        <div
          className={`animate-jimbo-float relative ${
            centered
              ? 'daglatro-landscape-jimbo-lg w-[124px] h-[166px] sm:w-[156px] sm:h-[208px]'
              : 'daglatro-landscape-jimbo-sm w-[52px] h-[70px] sm:w-[76px] sm:h-[102px]'
          }`}
        >
          <div
            data-testid="daglatro-tutorial-jimbo-sprite"
            data-jimbo-wobbling={isTyping ? 'true' : 'false'}
            className={`w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)] ${
              isTyping ? 'animate-jimbo-talk-wobble' : ''
            }`}
          >
            <ResilientImage
              src={imgSrc}
              alt="Jimbo de Balatro"
              onAllFailed={() => {
                if (imgSrc !== JIMBO_FALLBACK_SPRITE_URL) {
                  setImgSrc(JIMBO_FALLBACK_SPRITE_URL);
                }
              }}
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>
        </div>
      </div>

      {/* Authentic White Balatro VHS Dialogue Box */}
      <div
        className={`jimbo-vhs-box flex-1 min-w-0 w-full cursor-pointer select-none ${
          centered ? 'px-4 py-3 sm:px-6 sm:py-4' : 'px-3 py-2 sm:px-4 sm:py-2.5'
        }`}
        onClick={handleBoxClick}
        data-testid="daglatro-tutorial-vhs-box"
      >
        <div aria-hidden="true" className="jimbo-vhs-scanlines pointer-events-none absolute inset-0 z-10" />
        <div aria-hidden="true" className="jimbo-vhs-tracking-bar pointer-events-none inset-x-0 z-10" />

        {/* Speaker Header + Tutorial Step Progress */}
        <div
          className={`relative z-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#14171F]/15 ${
            centered ? 'pb-2 mb-2' : 'pb-1 mb-1'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 bg-[#DC2626] border border-[#14171F]" aria-hidden="true" />
            <span
              className="font-balatro text-sm sm:text-base font-bold tracking-wide text-[#FACC15]"
              style={{
                textShadow:
                  '-1px -1px 0 #14171F, 1px -1px 0 #14171F, -1px 1px 0 #14171F, 1px 1px 0 #14171F',
              }}
            >
              JIMBO · TUTORIAL
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-[11px] font-bold text-[#14171F]/70">
                Paso {stepNumber}/{totalSteps}
              </span>
              <div className="w-12 sm:w-16 h-1.5 bg-[#14171F]/15 overflow-hidden">
                <div
                  className="h-full bg-[#DC2626] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkip();
              }}
              className="px-2 py-0.5 text-[11px] font-mono-num font-bold text-[#14171F]/70 hover:text-[#DC2626] border border-[#14171F]/25 hover:border-[#DC2626] bg-white/80 cursor-pointer transition-colors"
            >
              Saltar tutorial
            </button>
          </div>
        </div>

        {/* Wobble Typewriter Dialogue Text */}
        <div
          className={`relative z-20 font-balatro leading-[1.24] text-[#14171F] ${
            centered
              ? 'min-h-[72px] text-[19px] sm:text-[23px]'
              : 'daglatro-landscape-vhs-text min-h-[34px] text-[15px] sm:text-[18px]'
          }`}
          data-testid="daglatro-tutorial-text"
        >
          {slicedSegments.map((seg, sIdx) => {
            const tokens = tokenizeWords(seg.text);
            const isYellow =
              Boolean(seg.color) &&
              ['#eab308', '#facc15', '#ffe600', 'yellow', '#f59e0b', '#fbbf24'].includes(
                seg.color!.toLowerCase()
              );
            const styleObj: React.CSSProperties = {
              color: isYellow ? '#FACC15' : seg.color || '#14171F',
              fontWeight: seg.bold ? 700 : 400,
              textShadow: isYellow
                ? '-1px -1px 0 #14171F, 1px -1px 0 #14171F, -1px 1px 0 #14171F, 1px 1px 0 #14171F'
                : '-0.8px 0 0 rgba(239,68,68,0.22), 0.8px 0 0 rgba(34,211,238,0.24)',
            };
            return (
              <span key={sIdx} style={styleObj}>
                {tokens.map((tok, tIdx) => {
                  if (tok.isSpace) {
                    return <span key={tIdx}>{tok.text}</span>;
                  }
                  return (
                    <span key={tIdx} className="inline-block whitespace-nowrap">
                      {Array.from(tok.text).map((ch, cIdx) => {
                        const globalCharIdx = seg.startCharIndex + tok.offset + cIdx;
                        return (
                          <span
                            key={cIdx}
                            className={isTyping ? 'jimbo-char-wobble' : 'inline-block'}
                            style={
                              isTyping
                                ? ({ '--wobble-i': globalCharIdx } as React.CSSProperties)
                                : undefined
                            }
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                  );
                })}
              </span>
            );
          })}
          <span
            aria-hidden="true"
            className="inline-block w-2 h-4 ml-1 align-middle bg-[#DC2626] animate-pulse"
          />
        </div>

        {/* Footer Action or Live Objective Cue */}
        <div
          className={`relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-[#14171F]/12 ${
            centered ? 'mt-2.5 pt-2' : 'mt-1.5 pt-1'
          }`}
        >
          {interaction === 'action' ? (
            <div className="flex items-center gap-2 text-xs font-mono-num font-bold text-[#B91C1C]">
              <span className="inline-block w-2 h-2 bg-[#DC2626] animate-ping" aria-hidden="true" />
              <span>Acción guiada: {hintLabel ?? 'Sigue la flecha amarilla'}</span>
            </div>
          ) : (
            <span className="text-[11px] font-mono-num text-[#14171F]/60">
              {isTyping ? 'Haz clic para completar texto...' : 'Pulsa continuar para avanzar'}
            </span>
          )}

          {(interaction === 'continue' || interaction === 'finish') && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isTyping) {
                  clearInterval(timerRef.current);
                  setVisibleChars(totalChars);
                  soundEngine.stopJimboSpeech();
                  return;
                }
                onContinue();
              }}
              className="px-3.5 py-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white border-2 border-[#14171F] font-mono-num text-xs font-bold inline-flex items-center gap-1.5 shadow-[2px_2px_0_#14171F] cursor-pointer transition-colors"
            >
              <span>{actionLabel ?? 'Continuar'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function DaglatroJimboTutorial({
  onComplete,
  onUnmuteMasterIfNeeded,
}: DaglatroJimboTutorialProps) {
  const [stepId, setStepId] = useState<DaglatroTutorialStepId>('welcome_empty');
  const [run, setRun] = useState<DaglatroRunState>(() => createTutorialDaglatroRun());
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [handSortMode, setHandSortMode] = useState<'rank' | 'suit' | null>(null);
  const [runInfoOpen, setRunInfoOpen] = useState(false);
  const [scoringPlayback, setScoringPlayback] = useState<TutorialScoringPlayback | null>(null);
  const [tutorialFeedback, setTutorialFeedback] = useState<string | null>(null);
  const [hoveredTooltip, setHoveredTooltip] = useState<TutorialHoverState | null>(null);
  const [isCompactLandscape, setIsCompactLandscape] = useState(false);

  const [cashOutRevealStep, setCashOutRevealStep] = useState(0);
  const [cashOutAnimDone, setCashOutAnimDone] = useState(false);
  const [cashOutDisplayTotal, setCashOutDisplayTotal] = useState(0);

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
  const suppressNextCardClickRef = useRef(false);
  const handCardElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [scoreFireZones, setScoreFireZones] = useState<{
    chips: ScoreFireZoneBounds;
    mult: ScoreFireZoneBounds;
    boxesTopPx: number;
  }>({
    chips: { leftFrac: 0.03, rightFrac: 0.435 },
    mult: { leftFrac: 0.565, rightFrac: 0.97 },
    boxesTopPx: 40,
  });
  const scoreboardRef = useRef<HTMLDivElement | null>(null);
  const chipsBoxRef = useRef<HTMLDivElement | null>(null);
  const multBoxRef = useRef<HTMLDivElement | null>(null);

  const currentStep = DAGLATRO_TUTORIAL_STEP_MAP[stepId];
  const currentStepIndex = DAGLATRO_TUTORIAL_STEPS.findIndex((s) => s.id === stepId);
  const vis = currentStep.visibility;

  useEffect(() => {
    preloadJimboAssets();
    soundEngine.preloadDaglatroSounds();
    soundEngine.playJimboCrumple();
    return () => {
      soundEngine.stopJimboSpeech();
      soundEngine.stopDaglatroFireLoop();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    const update = () => setIsCompactLandscape(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setHoveredTooltip(null);
  }, [stepId]);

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
  const activeArrow: DaglatroTutorialArrowTarget = useMemo(
    () => resolvePlanetArrowTarget(stepId, run),
    [stepId, run]
  );

  const activePlaybackEvent = useMemo(() => {
    if (!scoringPlayback) return null;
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

  const displayedHandTitle = scoringPlayback
    ? scoringPlayback.nextRun.lastPlayedHandName ?? 'Mano'
    : orderedSelectedIds.length > 0
    ? `${handPreview.handName} (Nv.${handPreview.level})`
    : 'Selecciona hasta 5 cartas';

  const projectedScoreForFire = useMemo(() => {
    if (!vis.showHudChipsMult || run.targetScore <= 0) return 0;
    if (scoringPlayback) {
      return computePlaybackFireScore(
        run.roundScore,
        false,
        scoringPlayback.baseChips,
        scoringPlayback.baseMult,
        scoringPlayback.events,
        scoringPlayback.stepIndex,
        scoringPlayback.handScore
      );
    }
    if (run.phase === 'playing' && orderedSelectedIds.length > 0) {
      return run.roundScore + estimatedSelectedScore;
    }
    return 0;
  }, [
    vis.showHudChipsMult,
    run.targetScore,
    run.roundScore,
    run.phase,
    scoringPlayback,
    orderedSelectedIds.length,
    estimatedSelectedScore,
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

  // Measure Blue Chips & Red Mult boxes relative to scoreboard for exact fire alignment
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
      const boxesTopPx = Math.max(18, Math.round(Math.min(cRect.top, mRect.top) - bRect.top));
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
  }, [vis.showHudChipsMult, isScoreFireActive, displayedHandTitle, isCompactLandscape]);

  // Measure Jokers bar width for single-row overlap
  useEffect(() => {
    const el = jokersBarRef.current;
    if (!el) return;
    const measure = () => setJokersBarWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [run.jokers.length, vis.showJokersBar]);

  const progressPct = Math.min(
    100,
    run.targetScore > 0 ? Math.round((run.roundScore / run.targetScore) * 100) : 0
  );

  // Cash-Out animated line-by-line reveal & Total particle celebration
  useEffect(() => {
    if (scoringPlayback || run.phase !== 'cash_out' || !run.cashOut || stepId !== 'cash_out_step') {
      setCashOutRevealStep(0);
      setCashOutAnimDone(false);
      setCashOutDisplayTotal(0);
      return;
    }

    const totalEarned = run.cashOut.totalEarned;
    const totalStep = 3;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setCashOutRevealStep(totalStep + 1);
      setCashOutDisplayTotal(totalEarned);
      setCashOutAnimDone(true);
      soundEngine.playDaglatroCashOutTotal();
      return;
    }

    const stepMs = 240;
    const timers: number[] = [];

    for (let s = 1; s <= totalStep; s++) {
      const t = window.setTimeout(() => {
        setCashOutRevealStep(s);
        soundEngine.playDaglatroCashOutStep(s - 1);
      }, s * stepMs);
      timers.push(t);
    }

    const totalRevealTimer = window.setTimeout(() => {
      setCashOutRevealStep(totalStep + 1);
      setCashOutDisplayTotal(totalEarned);
      setCashOutAnimDone(true);
      soundEngine.playDaglatroCashOutTotal();
    }, (totalStep + 1) * stepMs + 80);
    timers.push(totalRevealTimer);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [scoringPlayback, run.phase, run.cashOut, stepId]);

  const finishPlaybackNow = useCallback(
    (playback: TutorialScoringPlayback) => {
      setScoringPlayback(null);
      setSelectedCardIds([]);

      const nextRun = playback.nextRun;
      if (nextRun.phase === 'cash_out' || nextRun.phase === 'victory') {
        soundEngine.playDaglatroBlindClear();
        setRun(nextRun);
        if (stepId === 'play_small_blind') {
          setStepId('cash_out_step');
        } else if (stepId === 'boss_play_and_win' || stepId === 'boss_explain_and_order') {
          setStepId('tutorial_complete');
        }
        return;
      }

      // Safety net: if player played weak hands and ran out of hands in tutorial, restore 2 hands cleanly
      if (nextRun.handsLeft <= 0 && nextRun.roundScore < nextRun.targetScore) {
        setRun({
          ...nextRun,
          phase: 'playing',
          handsLeft: 2,
          statusBanner: '¡Casi! Prueba a seleccionar las 5 Picas (♠) marcadas con ★.',
        });
        return;
      }

      setRun(nextRun);
    },
    [stepId]
  );

  useEffect(() => {
    if (!scoringPlayback) return;
    const stepDelay = 340;
    const currEvent = scoringPlayback.events[scoringPlayback.stepIndex];
    if (!currEvent) {
      const doneTimer = window.setTimeout(() => {
        finishPlaybackNow(scoringPlayback);
      }, stepDelay);
      return () => window.clearTimeout(doneTimer);
    }

    const cue = getDaglatroScoringStepAudio(scoringPlayback.events, scoringPlayback.stepIndex);
    if (cue.kind === 'chips') {
      soundEngine.playDaglatroChipBlip(cue.streakIndex, cue.channelTotal);
    } else if (cue.kind === 'mult') {
      soundEngine.playDaglatroMultHit(cue.isXMult, cue.streakIndex);
    } else if (cue.kind === 'money') {
      soundEngine.playDaglatroCashOut();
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
  }, [scoringPlayback, finishPlaybackNow]);

  const handleFinishTutorial = useCallback(() => {
    soundEngine.stopJimboSpeech();
    soundEngine.stopDaglatroFireLoop();
    soundEngine.playJimboCrumple();
    onComplete();
  }, [onComplete]);

  const handleContinueStep = () => {
    soundEngine.playUiSwitch('confirm');
    setTutorialFeedback(null);
    if (stepId === 'welcome_empty') {
      setStepId('hud_overview');
    } else if (stepId === 'hud_overview') {
      setStepId('hand_discard');
    } else if (stepId === 'boss_explain_and_order') {
      if (run.phase === 'cash_out' || run.phase === 'victory') {
        setStepId('tutorial_complete');
      } else {
        setStepId('boss_play_and_win');
      }
    } else if (stepId === 'tutorial_complete') {
      handleFinishTutorial();
    }
  };

  const applyActiveHandSort = useCallback(
    (targetRun: DaglatroRunState, overrideMode?: 'rank' | 'suit' | null): DaglatroRunState => {
      const mode = overrideMode !== undefined ? overrideMode : handSortMode;
      if (!mode) return targetRun;
      return sortHand(targetRun, mode);
    },
    [handSortMode]
  );

  const handleToggleSort = (mode: 'rank' | 'suit') => {
    if (scoringPlayback) return;
    soundEngine.playCardSlide(0.55);
    if (handSortMode === mode) {
      setHandSortMode(null);
      return;
    }
    setHandSortMode(mode);
    setRun((prev) => sortHand(prev, mode));
  };

  const toggleSelectCard = (cardId: string) => {
    if (suppressNextCardClickRef.current) return;
    if (scoringPlayback || !vis.showHand || run.phase !== 'playing') return;
    setTutorialFeedback(null);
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

  const handleDiscard = () => {
    if (scoringPlayback || orderedSelectedIds.length === 0 || run.discardsLeft <= 0) return;
    const guard = canTutorialDiscardSelection(stepId, run.hand, orderedSelectedIds);
    if (!guard.ok) {
      soundEngine.playUiSwitch('toggle');
      setTutorialFeedback(guard.reason ?? null);
      return;
    }
    setTutorialFeedback(null);
    soundEngine.playCardFling(0.8, 1);
    const next = applyActiveHandSort(discardCards(run, orderedSelectedIds, () => 0.99));
    setRun(next);
    setSelectedCardIds([]);
    if (stepId === 'hand_discard') {
      setStepId('play_small_blind');
    }
  };

  const handlePlayHand = () => {
    if (scoringPlayback || !vis.showPlayBtn || orderedSelectedIds.length === 0 || run.handsLeft <= 0) {
      return;
    }
    const playGuard = canTutorialPlayHand(stepId);
    if (!playGuard.ok) {
      soundEngine.playUiSwitch('toggle');
      setTutorialFeedback(playGuard.reason ?? null);
      return;
    }
    setTutorialFeedback(null);
    const snapshotCards = run.hand.filter((c) => orderedSelectedIds.includes(c.id));
    const res = playHand(run, orderedSelectedIds, () => 0.99);
    const nextSortedRun = applyActiveHandSort(res.run);
    if (res.events.length === 0) {
      finishPlaybackNow({
        playedCards: snapshotCards,
        events: [],
        stepIndex: 0,
        handScore: res.handScore,
        baseChips: handPreview.displayChips,
        baseMult: handPreview.displayMult,
        nextRun: nextSortedRun,
      });
      return;
    }
    setScoringPlayback({
      playedCards: snapshotCards,
      events: res.events,
      stepIndex: 0,
      handScore: res.handScore,
      baseChips: handPreview.displayChips,
      baseMult: handPreview.displayMult,
      nextRun: nextSortedRun,
    });
  };

  const handleCashOutToShop = () => {
    soundEngine.playDaglatroCashOut();
    setRun((prev) => enterTutorialShopFromCashOut(prev));
    setStepId('shop_buy_joker');
  };

  const handleBuyShopOffer = (offerId: string, action: 'keep' | 'buy_and_use') => {
    if (!isShopOfferAllowedInTutorialStep(stepId, offerId)) {
      soundEngine.playUiSwitch('toggle');
      setTutorialFeedback('Sigue primero la oferta señalada por la flecha amarilla.');
      return;
    }
    const res = buyShopOffer(run, offerId, action, () => 0.99);
    if (!res.ok) {
      setTutorialFeedback(res.message);
      return;
    }
    setTutorialFeedback(null);
    setHoveredTooltip(null);
    if (action === 'buy_and_use') {
      soundEngine.playDaglatroConsumable();
    } else {
      soundEngine.playDaglatroCashOut();
    }
    setRun(res.run);

    if (stepId === 'shop_buy_joker' && offerId === TUTORIAL_JOKER_OFFER_ID) {
      setStepId('shop_buy_cavendish');
    } else if (stepId === 'shop_buy_cavendish' && offerId === TUTORIAL_CAVENDISH_OFFER_ID) {
      setStepId('shop_planet_and_consumables');
    } else if (
      stepId === 'shop_planet_and_consumables' &&
      offerId === TUTORIAL_PLANET_OFFER_ID &&
      action === 'buy_and_use'
    ) {
      setStepId('shop_next_blind');
    }
  };

  const handleUseTutorialConsumable = (item: ConsumableInstance) => {
    const res = useConsumableFromSlot(run, item.instanceId, orderedSelectedIds, () => 0.99);
    if (!res.ok) {
      setTutorialFeedback(res.message);
      return;
    }
    soundEngine.playDaglatroConsumable();
    setHoveredTooltip(null);
    setTutorialFeedback(null);
    setRun(res.run);
    if (stepId === 'shop_planet_and_consumables') {
      setStepId('shop_next_blind');
    }
  };

  const handleStartBossBlind = () => {
    if (stepId !== 'shop_next_blind') {
      soundEngine.playUiSwitch('toggle');
      setTutorialFeedback('Completa primero las compras indicadas en la tienda.');
      return;
    }
    soundEngine.playUiSwitch('confirm');
    setTutorialFeedback(null);
    setSelectedCardIds([]);
    setRun((prev) => applyActiveHandSort(startTutorialBossRound(prev)));
    setStepId('boss_explain_and_order');
  };

  const handleMoveJoker = (instanceId: string, dir: -1 | 1) => {
    const idx = run.jokers.findIndex((j) => j.instanceId === instanceId);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= run.jokers.length) return;
    const ids = run.jokers.map((j) => j.instanceId);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    soundEngine.playCardSlide(0.7);
    setRun((prev) => reorderJokers(prev, ids));
  };

  // Single-row Joker overlap calculation matching DaglatroCenter
  const jokerSlotCardWidth = isCompactLandscape ? 62 : 104;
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
  }, [run.jokers.length, jokersBarWidth, jokerSlotCardWidth, isCompactLandscape]);

  const startHandCardPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    cardId: string,
    index: number
  ) => {
    if (e.button !== 0 || scoringPlayback || run.phase !== 'playing') return;
    if (run.hand.length <= 1) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = handCardElMapRef.current.get(cardId)?.getBoundingClientRect();
    const stepPx = Math.max(40, (rect?.width ?? (isCompactLandscape ? 54 : 84)) + 6);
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
      setHandDrag({ activeId: cardId, fromIndex: index, targetIndex, dx, dy, stepPx });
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

  const startJokerPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    instanceId: string,
    index: number
  ) => {
    if (e.button !== 0 || scoringPlayback) return;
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
      }
      const deltaSlots = Math.round(dx / stepPx);
      const targetIndex = Math.max(0, Math.min(run.jokers.length - 1, index + deltaSlots));
      setJokerDrag({ activeId: instanceId, fromIndex: index, targetIndex, dx, dy, stepPx });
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

  const openHoverTooltip = useCallback(
    (key: string, target: TutorialHoverTarget, el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      setHoveredTooltip({
        key,
        target,
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
      });
    },
    []
  );

  const closeHoverTooltip = useCallback((key: string) => {
    setHoveredTooltip((prev) => (prev && prev.key === key ? null : prev));
  }, []);

  const isEmptyCentered = stepId === 'welcome_empty';
  const showLeftHud =
    vis.showHudBlindAndTarget || vis.showHudChipsMult || vis.showHudStats || vis.showHudRunInfo;
  const playGuard = canTutorialPlayHand(stepId);
  const discardGuard = canTutorialDiscardSelection(stepId, run.hand, orderedSelectedIds);
  const waitingForBossContinue = stepId === 'boss_explain_and_order';

  const suggestedRound1Set = useMemo(() => new Set<string>(TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS), []);
  const suggestedBossSet = useMemo(() => new Set<string>(TUTORIAL_SUGGESTED_BOSS_SPADE_IDS), []);

  const hoveredJokerData = useMemo(() => {
    if (!hoveredTooltip || hoveredTooltip.target.kind !== 'equipped_joker') return null;
    const id = hoveredTooltip.target.instanceId;
    return run.jokers.find((j) => j.instanceId === id) ?? null;
  }, [hoveredTooltip, run.jokers]);

  return (
    <div
      className="w-full space-y-2 daglatro-landscape-tutorial-root"
      data-testid="daglatro-jimbo-tutorial"
      data-tutorial-step={stepId}
    >
      {/* JIMBO STAGE DOCK (centered on empty intro; docked compactly on top once UI appears) */}
      {!isEmptyCentered && (
        <JimboTutorialDialogueDock
          line={currentStep.dialogue}
          stepIndex={currentStepIndex}
          stepNumber={currentStep.stepNumber}
          totalSteps={currentStep.totalSteps}
          interaction={currentStep.interaction}
          actionLabel={currentStep.actionLabel}
          hintLabel={currentStep.hintLabel}
          centered={false}
          onContinue={handleContinueStep}
          onSkip={handleFinishTutorial}
        />
      )}

      {isEmptyCentered ? (
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-8 min-h-[300px] sm:min-h-[440px] flex flex-col items-center justify-center relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              background:
                'radial-gradient(circle at 50% 38%, rgba(220,38,38,0.45), transparent 62%)',
            }}
          />
          <div className="relative z-10 w-full">
            <JimboTutorialDialogueDock
              line={currentStep.dialogue}
              stepIndex={currentStepIndex}
              stepNumber={currentStep.stepNumber}
              totalSteps={currentStep.totalSteps}
              interaction={currentStep.interaction}
              actionLabel={currentStep.actionLabel}
              hintLabel={currentStep.hintLabel}
              centered={true}
              onContinue={handleContinueStep}
              onSkip={handleFinishTutorial}
            />
          </div>
        </ChamferPanel>
      ) : (
        <div className="daglatro-landscape-shell flex flex-col lg:flex-row gap-2.5 lg:gap-3 items-stretch">
          {/* LEFT HUD PANEL + MUSIC BAR UNDERNEATH */}
          {showLeftHud && (
            <aside className="daglatro-landscape-hud w-full lg:w-[272px] xl:w-[288px] shrink-0 flex flex-col gap-2">
              <div
                className={
                  activeArrow === 'left_hud_run_info'
                    ? 'ring-2 ring-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.3)] transition-all'
                    : ''
                }
              >
                <ChamferPanel
                  variant="dark"
                  cut="md"
                  showMarks
                  innerClassName="daglatro-landscape-hud-panel p-3 space-y-2.5"
                >
                  {vis.showHudBlindAndTarget && (
                    <>
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/15">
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
                                Ante {run.ante}/8
                              </span>
                              <DiamondPips filled={run.ante} total={8} tone="light" />
                              <span className="px-1.5 py-0 text-[9px] font-mono-num font-bold border leading-tight bg-[#1A202C] text-white/90 border-white/25">
                                Tutorial
                              </span>
                            </div>
                            <h2 className="font-display text-base font-bold text-white leading-tight truncate mt-0.5">
                              {blindInfo.name}
                            </h2>
                          </div>
                        </div>
                      </div>

                      <div
                        className="daglatro-landscape-rule p-2 text-[11px] border leading-snug"
                        style={{
                          borderColor: activeBoss ? '#EF4444' : `${blindInfo.accentHex}88`,
                          backgroundColor: '#121721',
                        }}
                      >
                        <p className="text-white/85">{blindInfo.descriptionEs}</p>
                      </div>

                      <div className="daglatro-landscape-scorebox p-2.5 bg-[#10141C] border border-white/15 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[10px] font-mono-num uppercase text-white/60">
                            Objetivo
                          </span>
                          <span className="font-mono-num text-lg font-bold text-[#F87171]">
                            {run.targetScore.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[10px] font-mono-num uppercase text-white/60">
                            Puntuación
                          </span>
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
                    </>
                  )}

                  {vis.showHudChipsMult && (() => {
                    const isOverkillInferno =
                      isScoreFireActive && scoreFireMetrics.intensity >= 1.25;
                    return (
                      <div
                        ref={scoreboardRef}
                        data-testid="daglatro-scoreboard"
                        data-fire-active={isScoreFireActive ? 'true' : 'false'}
                        className={`daglatro-landscape-scoreboard relative p-2.5 bg-[#0E1219] border space-y-1.5 transition-all duration-200 ${
                          isOverkillInferno
                            ? 'border-[#C084FC] shadow-[0_0_26px_rgba(168,85,247,0.48),0_0_18px_rgba(14,165,233,0.32),0_0_18px_rgba(239,68,68,0.32)]'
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
                            />
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 relative z-10">
                          <span className="font-display text-xs sm:text-sm font-bold text-[#FFE600] truncate flex items-center gap-1.5">
                            {isScoreFireActive && (
                              <Flame
                                className={`w-3.5 h-3.5 shrink-0 animate-pulse ${
                                  isOverkillInferno ? 'text-[#C084FC]' : 'text-[#38BDF8]'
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
                                className={`font-mono-num text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                  isOverkillInferno ? 'text-[#E9D5FF]' : 'text-[#7DD3FC]'
                                }`}
                              >
                                {scoreFireMetrics.ratio >= 2
                                  ? `×${scoreFireMetrics.ratio.toFixed(1)} LLAMAS`
                                  : 'SUPERABLE'}
                              </span>
                            )
                          )}
                        </div>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 relative z-10 pt-2">
                          <div
                            ref={chipsBoxRef}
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
                              {Number.isInteger(displayedMult)
                                ? displayedMult
                                : displayedMult.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {vis.showHudStats && (
                    <div className="daglatro-landscape-stats grid grid-cols-2 gap-1.5">
                      <div className="p-2 bg-[#121721] border border-white/10 flex items-center justify-between">
                        <span className="text-[11px] font-mono-num text-white/65">Manos</span>
                        <span className="font-mono-num text-base font-bold text-[#38BDF8]">
                          {run.handsLeft}
                        </span>
                      </div>
                      <div className="p-2 bg-[#121721] border border-white/10 flex items-center justify-between">
                        <span className="text-[11px] font-mono-num text-white/65">Descartes</span>
                        <span className="font-mono-num text-base font-bold text-[#FB7185]">
                          {run.discardsLeft}
                        </span>
                      </div>
                      <div className="p-2 bg-[#121721] border border-[#F59E0B]/35 flex items-center justify-between">
                        <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                          <Coins className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" /> Dinero
                        </span>
                        <span className="font-mono-num text-base font-bold text-[#FBBF24]">
                          ${run.money}
                        </span>
                      </div>
                      <div className="p-2 bg-[#121721] border border-white/10 flex items-center justify-between">
                        <span className="text-[11px] font-mono-num text-white/65 flex items-center gap-1">
                          <Layers className="w-3 h-3 text-white/60" aria-hidden="true" /> Mazo
                        </span>
                        <span className="font-mono-num text-sm font-bold text-white">
                          {run.drawPile.length}/{run.deck.length}
                        </span>
                      </div>
                    </div>
                  )}

                  {vis.showHudRunInfo && (
                    <div className="relative pt-0.5 space-y-1.5">
                      {activeArrow === 'left_hud_run_info' && (
                        <div className="flex justify-center">
                          <TutorialPointerBadge label="Ver manos aquí" direction="down" />
                        </div>
                      )}
                      <TacticalButton
                        variant="hazard"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          soundEngine.playUiSwitch('tab');
                          setRunInfoOpen(true);
                        }}
                      >
                        <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        Run Info (Manos y Blinds)
                      </TacticalButton>
                    </div>
                  )}
                </ChamferPanel>
              </div>

              <DaglatroMusicBar
                compact
                fullWidth
                onUnmuteMasterIfNeeded={onUnmuteMasterIfNeeded}
              />
            </aside>
          )}

          {/* MAIN PLAY AREA */}
          <div className="daglatro-landscape-main flex-1 min-w-0 flex flex-col gap-2.5">
            {/* TOP ROW: JOKERS (SINGLE-ROW COLLECTIBLE CARDS) & CONSUMABLES */}
            {(vis.showJokersBar || vis.showConsumablesBar) && (
              <div className="daglatro-landscape-top-grid grid grid-cols-1 xl:grid-cols-[1fr_256px] gap-2.5">
                {vis.showJokersBar && (
                  <div
                    className={
                      activeArrow === 'jokers_bar'
                        ? 'ring-2 ring-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.3)]'
                        : ''
                    }
                  >
                    <ChamferPanel variant="light" cut="md" innerClassName="daglatro-landscape-panel p-2.5 sm:p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                          <h3 className="font-display text-xs sm:text-sm font-bold tracking-tight">
                            Comodines equipados ({run.jokers.length}/{MAX_JOKER_SLOTS})
                          </h3>
                        </div>
                        {activeArrow === 'jokers_bar' ? (
                          <TutorialPointerBadge label="Orden +Mult → ×Mult" direction="left" />
                        ) : (
                          <span className="daglatro-landscape-hide text-[10px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                            Arrastra para reordenar · izq. → der.
                          </span>
                        )}
                      </div>

                      {run.jokers.length === 0 ? (
                        <div className="daglatro-landscape-tray-empty min-h-[136px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-4">
                          Aquí se equipan tus Comodines (máx. 5). ¡Compra uno en la Tienda!
                        </div>
                      ) : (
                        <div
                          ref={jokersBarRef}
                          data-testid="daglatro-jokers-bar"
                          className="daglatro-landscape-tray min-h-[136px] flex flex-nowrap items-center justify-start py-1 overflow-visible"
                        >
                          {run.jokers.map((j, idx) => {
                            const spec = getAnyJokerSpec(j.jokerId);
                            const baseCard = BALATRO_CARD_MAP[j.jokerId];
                            const isActiveStep =
                              activePlaybackEvent?.targetType === 'joker' &&
                              activePlaybackEvent.targetId === j.instanceId;
                            const tooltipKey = `tut-joker-${j.instanceId}`;

                            const isBeingDragged = jokerDrag?.activeId === j.instanceId;
                            let siblingShiftPx = 0;
                            if (jokerDrag && !isBeingDragged) {
                              const { fromIndex, targetIndex, stepPx } = jokerDrag;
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
                                onKeyDown={(e) => {
                                  if (scoringPlayback) return;
                                  if (e.key === 'ArrowLeft') {
                                    e.preventDefault();
                                    handleMoveJoker(j.instanceId, -1);
                                  } else if (e.key === 'ArrowRight') {
                                    e.preventDefault();
                                    handleMoveJoker(j.instanceId, 1);
                                  }
                                }}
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
                                tabIndex={0}
                                aria-label={`${spec?.name ?? j.jokerId}, posición ${idx + 1}. Arrastra o usa flechas para reordenar`}
                                style={{
                                  width: `${jokerSlotCardWidth}px`,
                                  marginLeft: idx === 0 ? '0px' : `${jokerOverlapMarginLeft}px`,
                                  zIndex: isBeingDragged ? 60 : isActiveStep ? 40 : idx + 1,
                                  transform: jokerTransform,
                                  transition: isBeingDragged
                                    ? 'none'
                                    : 'transform 180ms cubic-bezier(0.2, 0.9, 0.25, 1), margin-left 180ms ease',
                                }}
                                className={`relative shrink-0 select-none outline-none touch-none focus-visible:ring-2 focus-visible:ring-[#FFE600] hover:z-40 ${
                                  isBeingDragged
                                    ? 'cursor-grabbing'
                                    : 'cursor-grab hover:-translate-y-1.5'
                                } ${isActiveStep ? 'animate-daglatro-joker-pulse' : ''}`}
                              >
                                {isActiveStep && activePlaybackEvent && (
                                  <div className="absolute -top-3 left-1/2 z-30 px-2 py-0.5 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold whitespace-nowrap shadow animate-daglatro-float-badge pointer-events-none">
                                    {activePlaybackEvent.deltaText}
                                  </div>
                                )}

                                <div
                                  className={`relative w-full rounded-[4px] transition-shadow ${
                                    isActiveStep
                                      ? 'ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.45)]'
                                      : ''
                                  }`}
                                >
                                  {baseCard ? (
                                    <CollectibleCard
                                      card={baseCard}
                                      finishId={EDITION_SPECS.base.finishId}
                                      serial={spec?.number ?? 1}
                                      interactiveTilt={!isBeingDragged}
                                      enableWebGL={false}
                                      fluidSize
                                      eager
                                    />
                                  ) : (
                                    <div className="w-full aspect-[63/88] bg-[#161B24] border border-white/20 flex items-center justify-center p-2">
                                      <ResilientImage
                                        src={spec?.imageUrl}
                                        alt={spec?.name ?? j.jokerId}
                                        draggable={false}
                                        className="max-w-full max-h-full object-contain pointer-events-none"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </ChamferPanel>
                  </div>
                )}

                {vis.showConsumablesBar && (
                  <div
                    className={
                      activeArrow === 'consumable_use_btn'
                        ? 'ring-2 ring-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.3)]'
                        : ''
                    }
                  >
                    <ChamferPanel variant="light" cut="md" innerClassName="daglatro-landscape-panel p-2.5 sm:p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="font-display text-xs sm:text-sm font-bold tracking-tight truncate">
                          Consumibles ({run.consumables.length}/{MAX_CONSUMABLE_SLOTS})
                        </h3>
                        {activeArrow === 'consumable_use_btn' && (
                          <TutorialPointerBadge label="Úsalo aquí" direction="down" />
                        )}
                      </div>

                      {run.consumables.length === 0 ? (
                        <div className="daglatro-landscape-tray-empty h-[136px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-[11px] text-[#64748B] dark:text-[#94A3B8] text-center px-2.5">
                          Guarda Planetas o Tarots aquí (máx. 2).
                        </div>
                      ) : (
                        <div className="daglatro-landscape-tray min-h-[136px] flex flex-nowrap items-center justify-center gap-2 overflow-visible py-1">
                          {run.consumables.map((c) => {
                            if (c.kind !== 'planet' && c.kind !== 'tarot') return null;
                            const isPlanet = c.kind === 'planet';
                            const pSpec = isPlanet ? PLANET_MAP[c.planetId] : null;
                            const tSpec = c.kind === 'tarot' ? TAROT_MAP[c.tarotId] : null;
                            const name = pSpec?.name ?? tSpec?.name ?? '';
                            const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                            const sellVal = pSpec?.sellValue ?? tSpec?.sellValue ?? 1;
                            const tooltipKey = `tut-cons-${c.instanceId}`;
                            const tooltipTarget: TutorialHoverTarget = isPlanet
                              ? {
                                  kind: 'planet',
                                  planetId: c.planetId,
                                  price: sellVal,
                                  priceLabel: 'sell',
                                }
                              : {
                                  kind: 'tarot',
                                  tarotId: c.tarotId,
                                  price: sellVal,
                                  priceLabel: 'sell',
                                };

                            return (
                              <div
                                key={c.instanceId}
                                tabIndex={0}
                                onMouseEnter={(e) =>
                                  openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                                }
                                onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                                onFocus={(e) =>
                                  openHoverTooltip(tooltipKey, tooltipTarget, e.currentTarget)
                                }
                                onBlur={() => closeHoverTooltip(tooltipKey)}
                                className="group relative flex flex-col items-center gap-1 select-none outline-none hover:z-40"
                              >
                                <div className="daglatro-landscape-cons-card relative w-[72px] sm:w-[76px] aspect-[63/88] rounded-[5px] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1.5 group-hover:scale-[1.04] drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]">
                                  <ResilientImage
                                    src={imgUrl}
                                    alt={name}
                                    draggable={false}
                                    className="w-full h-full object-contain pointer-events-none"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={Boolean(scoringPlayback)}
                                  onClick={() => handleUseTutorialConsumable(c)}
                                  className="w-full py-0.5 px-2 bg-[#FFE600] text-[#111316] text-[10px] font-mono-num font-bold hover:bg-white cursor-pointer shadow-xs transition-colors"
                                >
                                  Usar {name}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </ChamferPanel>
                  </div>
                )}
              </div>
            )}

            {/* CENTER STAGE */}
            {vis.showStage && (
              <ChamferPanel
                variant="slate"
                cut="md"
                innerClassName="daglatro-landscape-stage p-3 sm:p-4 min-h-[196px] flex flex-col justify-between gap-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-1.5">
                  <div className="text-xs font-mono-num font-semibold text-[#111316] dark:text-[#FFE600]">
                    {tutorialFeedback ?? run.statusBanner}
                  </div>
                </div>

                {/* SCORING PLAYBACK */}
                {scoringPlayback && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-3 py-1">
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                      {scoringPlayback.playedCards.map((c) => {
                        const isCardActive =
                          activePlaybackEvent?.targetType === 'card' &&
                          activePlaybackEvent.targetId === c.id;
                        return (
                          <TutorialPlayingCardTile
                            key={c.id}
                            card={c}
                            compact
                            scoringHighlight={isCardActive}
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
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-xs text-[#3F4652] dark:text-[#CBD2D9]">
                        {activePlaybackEvent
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

                {/* PLAYING STAGE IDLE */}
                {!scoringPlayback && run.phase === 'playing' && stepId !== 'tutorial_complete' && (
                  <div className="animate-daglatro-stage-enter flex-1 flex flex-col items-center justify-center text-center gap-1.5 py-1">
                    {orderedSelectedIds.length > 0 ? (
                      <div className="space-y-1">
                        <div className="daglatro-landscape-hide text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                          Vista previa de jugada
                        </div>
                        <div className="font-display text-xl sm:text-3xl font-bold text-[#111316] dark:text-white leading-tight">
                          {handPreview.handName}{' '}
                          <span className="text-sm sm:text-base font-mono-num text-[#D97706] dark:text-[#FFE600]">
                            Nv.{handPreview.level}
                          </span>
                        </div>
                        <div className="text-xs text-[#525866] dark:text-[#94A3B8] font-mono-num">
                          {handPreview.scoringCardIds.length} carta(s) puntúan ·{' '}
                          {handPreview.displayChips} Chips × {handPreview.displayMult} Mult base
                        </div>
                        {waitingForBossContinue && (
                          <div className="text-[11px] font-mono-num font-bold text-[#D97706] dark:text-[#FFE600]">
                            Pulsa «¡A por el Jefe!» arriba para activar el combate
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1 max-w-md">
                        <div className="font-display text-sm sm:text-lg font-bold text-[#111316] dark:text-white">
                          {stepId === 'hand_discard'
                            ? 'Marca cartas para descartar y robar mejores cartas'
                            : waitingForBossContinue
                            ? 'Ordena tus Comodines y pulsa «¡A por el Jefe!» arriba'
                            : 'Selecciona tus cartas de mano para puntuar'}
                        </div>
                        <p className="daglatro-landscape-hide text-xs text-[#525866] dark:text-[#94A3B8]">
                          Primero puntúan las cartas de izquierda a derecha, y después tus Comodines de izquierda a derecha.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* CASH OUT PHASE — animated line-by-line reveal + golden spark total */}
                {!scoringPlayback && run.phase === 'cash_out' && run.cashOut && stepId === 'cash_out_step' && (() => {
                  const cashLines = [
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
                      label: 'Interés ($1 cada $5)',
                      amount: run.cashOut.interestEarned,
                      colorCls: 'text-[#FBBF24]',
                    },
                  ];
                  const isTotalVisible = cashOutRevealStep > cashLines.length;
                  const skipCashOutAnim = () => {
                    if (cashOutAnimDone || !run.cashOut) return;
                    setCashOutRevealStep(cashLines.length + 1);
                    setCashOutAnimDone(true);
                    setCashOutDisplayTotal(run.cashOut.totalEarned);
                    soundEngine.playDaglatroCashOutTotal();
                  };

                  return (
                    <div className="flex-1 flex flex-col items-center justify-center py-1">
                      <div
                        data-testid="daglatro-cashout-panel"
                        onClick={skipCashOutAnim}
                        className="w-full max-w-md bg-[#161B24] text-white border border-[#FFE600]/65 p-3.5 sm:p-4 space-y-2.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
                          <span className="font-display text-base sm:text-lg font-bold text-[#FFE600]">
                            ¡{run.cashOut.blindName} superada!
                          </span>
                          <span className="font-mono-num text-[11px] text-white/60">
                            {cashOutAnimDone ? 'Resumen completo' : 'Calculando...'}
                          </span>
                        </div>

                        <div className="space-y-1 text-xs font-mono-num min-h-[68px]">
                          {cashLines.map((line, idx) =>
                            cashOutRevealStep >= idx + 1 ? (
                              <div
                                key={line.key}
                                className="flex justify-between animate-daglatro-cashout-line"
                              >
                                <span className="text-white/80">{line.label}</span>
                                <span className={`${line.colorCls} font-bold`}>+${line.amount}</span>
                              </div>
                            ) : null
                          )}
                        </div>

                        <div className="relative pt-2 border-t border-white/15 flex items-center justify-between">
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
                              className={`font-mono-num text-2xl font-bold text-[#4ADE80] drop-shadow-[0_0_12px_rgba(74,222,128,0.45)] ${
                                isTotalVisible ? 'animate-daglatro-cashout-total' : 'opacity-25'
                              }`}
                            >
                              +${isTotalVisible ? cashOutDisplayTotal : 0}
                            </span>
                          </div>
                        </div>

                        {activeArrow === 'cash_out_button' && (
                          <div className="flex justify-center pt-0.5">
                            <TutorialPointerBadge label="Pulsa para entrar en la Tienda" direction="down" />
                          </div>
                        )}
                        <TacticalButton
                          variant="hazard"
                          className="w-full ring-2 ring-[#FFE600]"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCashOutToShop();
                          }}
                        >
                          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                          Cobrar y entrar en la Tienda
                        </TacticalButton>
                      </div>
                    </div>
                  );
                })()}

                {/* TUTORIAL SHOP PHASE — Modern CollectibleCard Jokers + Hover Tooltips */}
                {!scoringPlayback && run.phase === 'shop' && (
                  <div className="animate-daglatro-stage-enter space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                        <span className="font-display text-base font-bold text-[#111316] dark:text-white">
                          Tienda · Ante 1
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <TacticalButton
                          variant="outline"
                          size="sm"
                          disabled
                          title="En partida real renueva las cartas de la tienda por $5"
                        >
                          Reroll ($5)
                        </TacticalButton>
                        <div className="relative flex flex-col items-end">
                          {activeArrow === 'next_blind_button' && (
                            <div className="mb-1">
                              <TutorialPointerBadge label="¡Listo! Al Jefe" direction="down" />
                            </div>
                          )}
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            className={
                              activeArrow === 'next_blind_button'
                                ? 'ring-2 ring-[#FFE600] shadow-[0_0_18px_rgba(255,230,0,0.45)]'
                                : ''
                            }
                            onClick={handleStartBossBlind}
                          >
                            Siguiente Blind
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </TacticalButton>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                          Jokers, Planetas y Tarot
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {run.shopOffers.map((offer) => {
                            const isTarget =
                              (activeArrow === 'shop_offer_joker' &&
                                offer.offerId === TUTORIAL_JOKER_OFFER_ID) ||
                              (activeArrow === 'shop_offer_cavendish' &&
                                offer.offerId === TUTORIAL_CAVENDISH_OFFER_ID) ||
                              (activeArrow === 'shop_offer_planet' &&
                                offer.offerId === TUTORIAL_PLANET_OFFER_ID);

                            if (offer.kind === 'joker') {
                              const spec = JOKER_MAP[offer.jokerId];
                              const baseCard = BALATRO_CARD_MAP[offer.jokerId];
                              const tooltipKey = `tut-shop-${offer.offerId}`;
                              return (
                                <div
                                  key={offer.offerId}
                                  tabIndex={0}
                                  onMouseEnter={(e) =>
                                    openHoverTooltip(
                                      tooltipKey,
                                      { kind: 'shop_joker', jokerId: offer.jokerId, cost: offer.cost },
                                      e.currentTarget
                                    )
                                  }
                                  onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                                  onFocus={(e) =>
                                    openHoverTooltip(
                                      tooltipKey,
                                      { kind: 'shop_joker', jokerId: offer.jokerId, cost: offer.cost },
                                      e.currentTarget
                                    )
                                  }
                                  onBlur={() => closeHoverTooltip(tooltipKey)}
                                  className={`relative p-2 bg-[#161B24] text-white border outline-none transition-all ${
                                    offer.sold
                                      ? 'border-white/10 opacity-45'
                                      : isTarget
                                      ? 'border-[#FFE600] ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.35)]'
                                      : RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                                  } flex flex-col justify-between gap-1.5`}
                                >
                                  {isTarget && !offer.sold && (
                                    <div className="flex justify-center">
                                      <TutorialPointerBadge label="Compra este" direction="down" />
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between text-[10px] font-mono-num">
                                    <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                                      {spec?.rarity}
                                    </span>
                                    <span className="text-[#FBBF24] font-bold text-xs">${offer.cost}</span>
                                  </div>
                                  <div className="flex flex-col items-center text-center gap-1">
                                    {baseCard ? (
                                      <div className="w-[58px] py-0.5">
                                        <CollectibleCard
                                          card={baseCard}
                                          finishId={EDITION_SPECS.base.finishId}
                                          serial={spec?.number ?? 1}
                                          interactiveTilt
                                          enableWebGL={false}
                                          fluidSize
                                          eager
                                        />
                                      </div>
                                    ) : (
                                      <ResilientImage
                                        src={spec?.imageUrl}
                                        alt={spec?.name}
                                        className="w-10 h-12 object-contain"
                                      />
                                    )}
                                    <div className="text-xs font-bold leading-tight truncate w-full">
                                      {spec?.name}
                                    </div>
                                  </div>
                                  <TacticalButton
                                    variant="hazard"
                                    size="sm"
                                    disabled={offer.sold}
                                    onClick={() => handleBuyShopOffer(offer.offerId, 'keep')}
                                  >
                                    {offer.sold ? 'Comprado' : `Comprar ${spec?.name} $${offer.cost}`}
                                  </TacticalButton>
                                </div>
                              );
                            }

                            if (offer.kind !== 'planet' && offer.kind !== 'tarot') return null;
                            const isPlanet = offer.kind === 'planet';
                            const pSpec = isPlanet ? PLANET_MAP[offer.planetId] : null;
                            const tSpec = offer.kind === 'tarot' ? TAROT_MAP[offer.tarotId] : null;
                            const name = pSpec?.name ?? tSpec?.name ?? '';
                            const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                            const tooltipKey = `tut-shop-${offer.offerId}`;
                            const tooltipTarget: TutorialHoverTarget = isPlanet
                              ? {
                                  kind: 'planet',
                                  planetId: offer.planetId,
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
                                className={`relative p-2 bg-[#161B24] text-white border outline-none transition-all ${
                                  offer.sold
                                    ? 'border-white/10 opacity-45'
                                    : isTarget
                                    ? 'border-[#FFE600] ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.35)]'
                                    : 'border-white/15 opacity-80'
                                } flex flex-col justify-between gap-1.5`}
                              >
                                {isTarget && !offer.sold && (
                                  <div className="flex justify-center">
                                    <TutorialPointerBadge label="Planeta aquí" direction="down" />
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-[10px] font-mono-num">
                                  <span className={isPlanet ? 'text-[#38BDF8]' : 'text-[#C084FC]'}>
                                    {isPlanet ? 'Planeta' : 'Tarot'}
                                  </span>
                                  <span className="text-[#FBBF24] font-bold text-xs">${offer.cost}</span>
                                </div>
                                <div className="flex flex-col items-center text-center gap-0.5">
                                  <ResilientImage
                                    src={imgUrl}
                                    alt={name}
                                    className="w-11 h-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                                  />
                                  <div className="text-xs font-bold leading-tight">{name}</div>
                                </div>
                                <div className="flex gap-1">
                                  {isPlanet && (
                                    <button
                                      type="button"
                                      disabled={offer.sold}
                                      onClick={() => handleBuyShopOffer(offer.offerId, 'buy_and_use')}
                                      className="flex-1 py-1 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold hover:bg-white disabled:opacity-40 cursor-pointer"
                                    >
                                      {offer.sold ? 'Vendido' : 'Usar'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={offer.sold}
                                    onClick={() => handleBuyShopOffer(offer.offerId, 'keep')}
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

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                          Sobres de Tienda (Booster Packs)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {run.shopPacks.map((slot) => {
                            const spec = BOOSTER_PACK_MAP[slot.packId];
                            const cost = getPackCost(slot.packId, run.jokers);
                            const tooltipKey = `tut-pack-${slot.slotId}`;
                            return (
                              <div
                                key={slot.slotId}
                                tabIndex={0}
                                onMouseEnter={(e) =>
                                  openHoverTooltip(
                                    tooltipKey,
                                    { kind: 'pack', packId: slot.packId, cost },
                                    e.currentTarget
                                  )
                                }
                                onMouseLeave={() => closeHoverTooltip(tooltipKey)}
                                onFocus={(e) =>
                                  openHoverTooltip(
                                    tooltipKey,
                                    { kind: 'pack', packId: slot.packId, cost },
                                    e.currentTarget
                                  )
                                }
                                onBlur={() => closeHoverTooltip(tooltipKey)}
                                className="p-2 bg-[#161B24] text-white border border-white/15 opacity-85 flex flex-col justify-between gap-1.5 outline-none"
                              >
                                <div className="flex items-center justify-between text-[10px] font-mono-num">
                                  <span className="text-[#FFE600] font-bold">{spec.kind}</span>
                                  <span className="text-[#FBBF24] font-bold text-xs">${cost}</span>
                                </div>
                                <div className="flex flex-col items-center text-center gap-0.5">
                                  <ResilientImage
                                    src={spec.imageUrl}
                                    alt={spec.name}
                                    className="w-11 h-14 object-contain"
                                  />
                                  <div className="text-xs font-bold leading-tight">{spec.name}</div>
                                </div>
                                <span className="text-[10px] font-mono-num text-center text-white/55 py-1 border border-white/10">
                                  Disponible en partida real
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TUTORIAL BOSS VICTORY BANNER */}
                {!scoringPlayback && stepId === 'tutorial_complete' && (
                  <div className="animate-daglatro-stage-enter flex-1 flex flex-col items-center justify-center py-2">
                    <div className="w-full max-w-md bg-[#161B24] text-white border-2 border-[#FFE600] p-4 sm:p-5 text-center space-y-3">
                      <div className="flex justify-center">
                        <Trophy className="w-11 h-11 text-[#FFE600]" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-xl font-bold text-white">
                        ¡Boss Blind «The Club» derrotado!
                      </h3>
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono-num bg-[#10141C] p-3 border border-white/10">
                        <div>
                          <div className="text-white/55">Puntuación Boss</div>
                          <div className="text-base font-bold text-[#4ADE80]">
                            {run.roundScore.toLocaleString()} / {run.targetScore.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-white/55">Mejor mano</div>
                          <div className="text-base font-bold text-[#FFE600]">
                            {run.bestHandScore.toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <TacticalButton
                        variant="hazard"
                        className="w-full"
                        onClick={handleFinishTutorial}
                      >
                        ¡Entrar a DAGlatro!
                      </TacticalButton>
                    </div>
                  </div>
                )}
              </ChamferPanel>
            )}

            {/* BOTTOM HAND ROW & CONTROLS */}
            {vis.showHand && run.phase === 'playing' && (
              <ChamferPanel variant="light" cut="md" innerClassName="daglatro-landscape-hand p-2.5 sm:p-3 space-y-2">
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
                      disabled={Boolean(scoringPlayback)}
                      aria-pressed={handSortMode === 'rank'}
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
                      disabled={Boolean(scoringPlayback)}
                      aria-pressed={handSortMode === 'suit'}
                      onClick={() => handleToggleSort('suit')}
                      className={`px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                        handSortMode === 'suit'
                          ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                          : 'border-[#CBD2D9] dark:border-[#343D4B] bg-[#F8FAFC] dark:bg-[#1E242E] hover:border-[#111316] dark:hover:border-[#FFE600]'
                      }`}
                    >
                      Ordenar: Palo {handSortMode === 'suit' ? 'ON' : ''}
                    </button>
                  </div>
                </div>

                <div className="daglatro-landscape-hand-strip pt-3.5 pb-1 overflow-x-auto tactical-scroll">
                  <div className="flex items-end justify-start sm:justify-center gap-1.5 sm:gap-2 min-w-max px-1 sm:px-2">
                    {run.hand.map((c, idx) => {
                      const isSel = selectedCardIds.includes(c.id);
                      const debuffed = isCardDebuffed(c, run);
                      const recommended =
                        (stepId === 'hand_discard' && c.suit !== 'Spades') ||
                        (stepId === 'play_small_blind' && suggestedRound1Set.has(c.id)) ||
                        (stepId === 'boss_play_and_win' && suggestedBossSet.has(c.id));

                      const isBeingDragged = handDrag?.activeId === c.id;
                      let siblingShiftPx = 0;
                      if (handDrag && !isBeingDragged) {
                        const { fromIndex, targetIndex, stepPx } = handDrag;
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
                        ? `translate3d(${handDrag.dx}px, ${Math.max(-20, Math.min(20, handDrag.dy * 0.4)) - 8}px, 0) scale(1.06)`
                        : siblingShiftPx !== 0
                        ? `translate3d(${siblingShiftPx}px, 0, 0)`
                        : undefined;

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
                            transition: isBeingDragged
                              ? 'none'
                              : 'transform 180ms cubic-bezier(0.2, 0.9, 0.25, 1)',
                          }}
                          className="flex flex-col items-center"
                        >
                          <TutorialPlayingCardTile
                            card={c}
                            selected={isSel}
                            debuffed={debuffed}
                            recommended={recommended}
                            isDragging={isBeingDragged}
                            onClick={() => toggleSelectCard(c.id)}
                            onPointerDown={(e) => startHandCardPointerDown(e, c.id, idx)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="daglatro-landscape-actions flex flex-wrap items-center justify-center gap-3 pt-0.5">
                  {vis.showPlayBtn && (
                    <div className="relative flex flex-col items-center gap-1">
                      {activeArrow === 'play_button' && (
                        <TutorialPointerBadge
                          label={
                            orderedSelectedIds.length >= 5
                              ? '¡Pulsa Jugar mano!'
                              : 'Elige 5 ★ y juega'
                          }
                          direction="down"
                        />
                      )}
                      <TacticalButton
                        variant="primary"
                        size={isCompactLandscape ? 'sm' : 'md'}
                        disabled={
                          Boolean(scoringPlayback) ||
                          orderedSelectedIds.length === 0 ||
                          run.handsLeft <= 0 ||
                          !playGuard.ok
                        }
                        title={!playGuard.ok ? playGuard.reason : undefined}
                        onClick={handlePlayHand}
                        className={`min-w-[140px] sm:min-w-[170px] ${
                          activeArrow === 'play_button' && orderedSelectedIds.length > 0
                            ? 'ring-2 ring-[#FFE600]'
                            : ''
                        }`}
                      >
                        Jugar mano ({orderedSelectedIds.length})
                      </TacticalButton>
                    </div>
                  )}

                  {vis.showDiscardBtn && (
                    <div className="relative flex flex-col items-center gap-1">
                      {activeArrow === 'discard_button' && (
                        <TutorialPointerBadge label="Elige una ★ y descarta" direction="down" />
                      )}
                      <TacticalButton
                        variant="danger"
                        size={isCompactLandscape ? 'sm' : 'md'}
                        disabled={
                          Boolean(scoringPlayback) ||
                          orderedSelectedIds.length === 0 ||
                          run.discardsLeft <= 0 ||
                          (waitingForBossContinue && !discardGuard.ok)
                        }
                        title={waitingForBossContinue ? discardGuard.reason : undefined}
                        onClick={handleDiscard}
                        className={`min-w-[140px] sm:min-w-[170px] ${
                          activeArrow === 'discard_button' && orderedSelectedIds.length > 0
                            ? 'ring-2 ring-[#FFE600]'
                            : ''
                        }`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        Descartar ({orderedSelectedIds.length})
                      </TacticalButton>
                    </div>
                  )}
                </div>
              </ChamferPanel>
            )}
          </div>
        </div>
      )}

      {/* HOVER / FOCUS TOOLTIPS MATCHING MODERN DAGLATRO */}
      {hoveredTooltip && (() => {
        const tooltipWidth = 264;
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
                  {spec?.name ?? hoveredJokerData.jokerId}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${sellValue}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                  {spec?.rarity}
                </span>
                {liveBadge && (
                  <span className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-bold">
                    {liveBadge}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText text={liveDesc.text} liveHighlights={liveDesc.liveHighlights} />
              </p>
              <div className="pt-1 border-t border-white/10 text-[10px] font-mono-num text-white/55">
                Arrastra (o ← →) para reordenar
              </div>
            </div>
          );
        }

        if (target.kind === 'shop_joker') {
          const spec = getAnyJokerSpec(target.jokerId);
          if (!spec) return null;
          const liveDesc = getLiveJokerDescription(target.jokerId, undefined, run);
          return (
            <div
              role="tooltip"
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
              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText text={liveDesc.text} liveHighlights={liveDesc.liveHighlights} />
              </p>
            </div>
          );
        }

        if (target.kind === 'pack') {
          const spec = BOOSTER_PACK_MAP[target.packId];
          if (!spec) return null;
          return (
            <div
              role="tooltip"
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
              <p className="text-xs text-white/85 leading-snug">{spec.descriptionEs}</p>
            </div>
          );
        }

        if (target.kind === 'planet') {
          const pSpec = PLANET_MAP[target.planetId];
          if (!pSpec) return null;
          const currLevel = run.handLevels[pSpec.handName]?.level ?? 1;
          return (
            <div
              role="tooltip"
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
                <span className="px-1.5 py-0.5 font-bold bg-[#0284C7] text-white">Planeta</span>
                <span className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-bold">
                  {pSpec.handName} (Nv.{currLevel})
                </span>
              </div>
              <p className="text-xs text-white/90 leading-snug">
                Sube de nivel <strong>{pSpec.handName}</strong>:{' '}
                <span className="text-[#38BDF8] font-bold">+{pSpec.chipsBonus} Chips</span> y{' '}
                <span className="text-[#FB7185] font-bold">+{pSpec.multBonus} Mult</span>.
              </p>
            </div>
          );
        }

        if (target.kind === 'tarot') {
          const tSpec = TAROT_MAP[target.tarotId];
          if (!tSpec) return null;
          const desc = getEffectiveConsumableTooltipText(
            'tarot',
            target.tarotId,
            tSpec.descriptionEs,
            run
          );
          return (
            <div
              role="tooltip"
              style={tooltipStyle}
              className="fixed z-50 pointer-events-none bg-[#10141C] text-white border border-[#C084FC] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-3 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1.5">
                <span className="font-display text-sm font-bold text-[#E9D5FF] leading-tight">
                  {tSpec.name}
                </span>
                <span className="font-mono-num text-sm font-bold text-[#FBBF24] shrink-0">
                  ${target.price}
                </span>
              </div>
              <p className="text-xs text-white/90 leading-snug">
                <StyledEffectText text={desc.text} liveHighlights={desc.liveHighlights} />
              </p>
            </div>
          );
        }

        return null;
      })()}

      {runInfoOpen && (
        <DaglatroRunInfoModal run={run} onClose={() => setRunInfoOpen(false)} />
      )}
    </div>
  );
}
