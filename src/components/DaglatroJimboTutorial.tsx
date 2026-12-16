import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Coins,
  FastForward,
  Info,
  Layers,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  BOOSTER_PACK_MAP,
  JOKER_MAP,
  PLANET_MAP,
  TAROT_MAP,
} from '../data/daglatroCatalog';
import { getPlayingCardImageUrl } from '../data/balatroPlayingCards';
import {
  buyShopOffer,
  discardCards,
  formatRankLabel,
  getActiveBossSpec,
  getBlindPreview,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getPackCost,
  getSuitSymbol,
  isCardDebuffed,
  MAX_CONSUMABLE_SLOTS,
  MAX_JOKER_SLOTS,
  playHand,
  previewSelectedHand,
  reorderJokers,
  sortHand,
  useConsumableFromSlot,
  type ConsumableInstance,
  type DaglatroRunState,
  type PlayingCard,
  type ScoringStepEvent,
} from '../utils/daglatroEngine';
import {
  canTutorialDiscardSelection,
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
import { DaglatroRunInfoModal } from './DaglatroModals';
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
  nextRun: DaglatroRunState;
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
  compact = false,
}: {
  card: PlayingCard;
  selected?: boolean;
  debuffed?: boolean;
  recommended?: boolean;
  scoringHighlight?: boolean;
  floatBadge?: { text: string; tone: ScoringStepEvent['tone'] } | null;
  onClick?: () => void;
  compact?: boolean;
}) {
  const symbol = getSuitSymbol(card.suit);
  const rankStr = formatRankLabel(card.rank);
  const cardImgUrl = getPlayingCardImageUrl(card.suit, card.rank);
  const widthCls = compact
    ? 'w-[74px] sm:w-[86px] aspect-[142/190]'
    : 'w-[74px] sm:w-[90px] aspect-[142/190]';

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
      {recommended && !selected && !scoringHighlight && (
        <div
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] text-[9px] font-mono-num font-bold leading-none pointer-events-none shadow"
          aria-hidden="true"
        >
          ★
        </div>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={`${rankStr}${symbol}${selected ? ' seleccionada' : ''}`}
        className={`${widthCls} rounded-[6px] ${
          scoringHighlight
            ? 'ring-2 ring-[#FFE600] shadow-[0_10px_24px_rgba(255,230,0,0.42)]'
            : selected
            ? '-translate-y-3.5 shadow-[0_12px_22px_rgba(0,0,0,0.38)] ring-2 ring-[#FFE600]'
            : recommended
            ? 'ring-2 ring-[#FFE600]/80 hover:-translate-y-1.5 shadow-sm'
            : 'hover:-translate-y-1.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.26)]'
        } bg-transparent relative overflow-hidden transition-transform cursor-pointer select-none p-0 border-0`}
      >
        <img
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
          ? 'w-full max-w-3xl mx-auto flex flex-col items-center justify-center gap-5 py-6 sm:py-10 px-2'
          : 'w-full flex flex-row items-center sm:items-stretch gap-2.5 sm:gap-3.5'
      }
    >
      {/* Floating Jimbo Sprite */}
      <div className="shrink-0 flex flex-col items-center justify-center">
        <div
          className={`animate-jimbo-float relative ${
            centered
              ? 'w-[136px] h-[182px] sm:w-[164px] sm:h-[220px]'
              : 'w-[58px] h-[78px] sm:w-[88px] sm:h-[118px]'
          }`}
        >
          <div
            data-testid="daglatro-tutorial-jimbo-sprite"
            data-jimbo-wobbling={isTyping ? 'true' : 'false'}
            className={`w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)] ${
              isTyping ? 'animate-jimbo-talk-wobble' : ''
            }`}
          >
            <img
              src={imgSrc}
              alt="Jimbo de Balatro"
              referrerPolicy="no-referrer"
              onError={() => {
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
          centered ? 'px-4 py-3.5 sm:px-6 sm:py-4' : 'px-3 py-2.5 sm:px-5 sm:py-3'
        }`}
        onClick={handleBoxClick}
        data-testid="daglatro-tutorial-vhs-box"
      >
        <div aria-hidden="true" className="jimbo-vhs-scanlines pointer-events-none absolute inset-0 z-10" />
        <div aria-hidden="true" className="jimbo-vhs-tracking-bar pointer-events-none inset-x-0 z-10" />

        {/* Speaker Header + Tutorial Step Progress */}
        <div
          className={`relative z-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#14171F]/15 ${
            centered ? 'pb-2 mb-2.5' : 'pb-1.5 mb-1.5'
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
              <div className="w-14 sm:w-16 h-1.5 bg-[#14171F]/15 overflow-hidden">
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
          className={`relative z-20 font-balatro leading-[1.28] text-[#14171F] ${
            centered
              ? 'min-h-[78px] text-[20px] sm:text-[24px]'
              : 'min-h-[42px] text-[16px] sm:text-[19px]'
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
            centered ? 'mt-3 pt-2' : 'mt-2 pt-1.5'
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
              className="px-3.5 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white border-2 border-[#14171F] font-mono-num text-xs font-bold inline-flex items-center gap-1.5 shadow-[2px_2px_0_#14171F] cursor-pointer transition-colors"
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
  const [runInfoOpen, setRunInfoOpen] = useState(false);
  const [scoringPlayback, setScoringPlayback] = useState<TutorialScoringPlayback | null>(null);
  const [tutorialFeedback, setTutorialFeedback] = useState<string | null>(null);

  const currentStep = DAGLATRO_TUTORIAL_STEP_MAP[stepId];
  const currentStepIndex = DAGLATRO_TUTORIAL_STEPS.findIndex((s) => s.id === stepId);
  const vis = currentStep.visibility;

  useEffect(() => {
    preloadJimboAssets();
    soundEngine.preloadDaglatroSounds();
    soundEngine.playJimboCrumple();
    return () => {
      soundEngine.stopJimboSpeech();
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stepId]);

  const orderedSelectedIds = useMemo(() => {
    const sel = new Set(selectedCardIds);
    return run.hand.filter((c) => sel.has(c.id)).map((c) => c.id);
  }, [run.hand, selectedCardIds]);

  const handPreview = useMemo(
    () => previewSelectedHand(run, orderedSelectedIds),
    [run, orderedSelectedIds]
  );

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

  const progressPct = Math.min(
    100,
    run.targetScore > 0 ? Math.round((run.roundScore / run.targetScore) * 100) : 0
  );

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
        } else if (stepId === 'boss_play_and_win') {
          setStepId('tutorial_complete');
        }
        return;
      }

      // Safety net: if player played weak hands and ran out of hands in tutorial, restore 1 hand cleanly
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
      setStepId('boss_play_and_win');
    } else if (stepId === 'tutorial_complete') {
      handleFinishTutorial();
    }
  };

  const toggleSelectCard = (cardId: string) => {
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
    const next = discardCards(run, orderedSelectedIds, () => 0.99);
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
    setTutorialFeedback(null);
    const snapshotCards = run.hand.filter((c) => orderedSelectedIds.includes(c.id));
    const res = playHand(run, orderedSelectedIds, () => 0.99);
    if (res.events.length === 0) {
      finishPlaybackNow({
        playedCards: snapshotCards,
        events: [],
        stepIndex: 0,
        handScore: res.handScore,
        nextRun: res.run,
      });
      return;
    }
    setScoringPlayback({
      playedCards: snapshotCards,
      events: res.events,
      stepIndex: 0,
      handScore: res.handScore,
      nextRun: res.run,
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
    setRun((prev) => startTutorialBossRound(prev));
    setStepId('boss_explain_and_order');
  };

  const handleMoveJoker = (instanceId: string, dir: -1 | 1) => {
    const idx = run.jokers.findIndex((j) => j.instanceId === instanceId);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= run.jokers.length) return;
    const ids = run.jokers.map((j) => j.instanceId);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    soundEngine.playUiSwitch('tab');
    setRun((prev) => reorderJokers(prev, ids));
  };

  const isEmptyCentered = stepId === 'welcome_empty';
  const showLeftHud =
    vis.showHudBlindAndTarget || vis.showHudChipsMult || vis.showHudStats || vis.showHudRunInfo;

  const suggestedRound1Set = useMemo(() => new Set<string>(TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS), []);
  const suggestedBossSet = useMemo(() => new Set<string>(TUTORIAL_SUGGESTED_BOSS_SPADE_IDS), []);

  return (
    <div
      className="w-full space-y-3"
      data-testid="daglatro-jimbo-tutorial"
      data-tutorial-step={stepId}
    >
      <div className="flex justify-end">
        <DaglatroMusicBar compact onUnmuteMasterIfNeeded={onUnmuteMasterIfNeeded} />
      </div>

      {/* JIMBO STAGE DOCK (centered on empty intro; docked neatly on top once UI appears) */}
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
          innerClassName="p-5 sm:p-8 min-h-[460px] flex flex-col items-center justify-center relative overflow-hidden"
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
        <div className="flex flex-col lg:flex-row gap-3 items-stretch">
          {/* LEFT HUD PANEL (progressively revealed) */}
          {showLeftHud && (
            <aside className="w-full lg:w-[290px] xl:w-[310px] shrink-0 flex flex-col gap-3">
              <div
                className={
                  activeArrow === 'left_hud_run_info'
                    ? 'ring-2 ring-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.3)] transition-all'
                    : ''
                }
              >
                <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-3.5 space-y-2.5">
                  {vis.showHudBlindAndTarget && (
                    <>
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/15">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 shrink-0 bg-[#12161E] border border-white/15 flex items-center justify-center p-1">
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
                            <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate">
                              {blindInfo.name}
                            </h2>
                          </div>
                        </div>
                      </div>

                      <div
                        className="p-2 text-xs border leading-snug"
                        style={{
                          borderColor: activeBoss ? '#EF4444' : `${blindInfo.accentHex}88`,
                          backgroundColor: '#121721',
                        }}
                      >
                        <p className="text-white/85">{blindInfo.descriptionEs}</p>
                      </div>

                      <div className="p-2.5 bg-[#10141C] border border-white/15 space-y-1.5">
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
                    </>
                  )}

                  {vis.showHudChipsMult && (
                    <div className="p-3 bg-[#0E1219] border border-white/15 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#FFE600] truncate">
                          {displayedHandTitle}
                        </span>
                        {scoringPlayback && (
                          <span className="font-mono-num text-xs font-bold text-[#4ADE80] shrink-0">
                            ={Math.round(displayedChips * displayedMult).toLocaleString()}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div className="py-2 px-2 bg-[#0077CC] text-white text-center font-mono-num font-bold text-lg shadow-inner">
                          {displayedChips.toLocaleString()}
                        </div>
                        <span className="font-mono-num text-base font-bold text-[#F87171]">×</span>
                        <div className="py-2 px-2 bg-[#D93829] text-white text-center font-mono-num font-bold text-lg shadow-inner">
                          {Number.isInteger(displayedMult) ? displayedMult : displayedMult.toFixed(1)}
                        </div>
                      </div>
                    </div>
                  )}

                  {vis.showHudStats && (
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
                        <span className="font-mono-num text-lg font-bold text-[#FBBF24]">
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
                  )}

                  {vis.showHudRunInfo && (
                    <div className="relative pt-1 space-y-2">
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
            </aside>
          )}

          {/* MAIN PLAY AREA */}
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            {/* TOP ROW: JOKERS & CONSUMABLES */}
            {(vis.showJokersBar || vis.showConsumablesBar) && (
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-3">
                {vis.showJokersBar && (
                  <div
                    className={
                      activeArrow === 'jokers_bar'
                        ? 'ring-2 ring-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.3)]'
                        : ''
                    }
                  >
                    <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                          <h3 className="font-display text-sm font-bold tracking-tight">
                            Comodines equipados ({run.jokers.length}/{MAX_JOKER_SLOTS})
                          </h3>
                        </div>
                        {activeArrow === 'jokers_bar' ? (
                          <TutorialPointerBadge label="Orden +Mult → ×Mult" direction="left" />
                        ) : (
                          <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                            Orden izq. → der. · Usa ← →
                          </span>
                        )}
                      </div>

                      {run.jokers.length === 0 ? (
                        <div className="h-[82px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-4">
                          Aquí se equipan tus Comodines (máx. 5). ¡Compra uno en la Tienda!
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2.5 items-stretch">
                          {run.jokers.map((j, idx) => {
                            const spec = JOKER_MAP[j.jokerId];
                            const liveBadge = getJokerLiveBadge(j, run);
                            const isActiveStep =
                              activePlaybackEvent?.targetType === 'joker' &&
                              activePlaybackEvent.targetId === j.instanceId;
                            return (
                              <div
                                key={j.instanceId}
                                className={`relative w-[108px] sm:w-[116px] p-2 border bg-[#161B24] text-white flex flex-col items-center justify-between transition-all ${
                                  isActiveStep
                                    ? 'border-[#FFE600] ring-2 ring-[#FFE600] animate-daglatro-joker-pulse'
                                    : RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                                }`}
                              >
                                {isActiveStep && activePlaybackEvent && (
                                  <div className="absolute -top-3 left-1/2 z-20 px-2 py-0.5 bg-[#FFE600] text-[#111316] text-[11px] font-mono-num font-bold whitespace-nowrap shadow animate-daglatro-float-badge">
                                    {activePlaybackEvent.deltaText}
                                  </div>
                                )}
                                <div className="w-full flex items-center justify-between text-[10px] font-mono-num">
                                  <span className="text-white/55">#{idx + 1}</span>
                                  <span className="text-[#FBBF24] font-bold">
                                    ${getJokerEffectiveSellValue(j)}
                                  </span>
                                </div>
                                <div className="w-14 h-14 flex items-center justify-center">
                                  <img
                                    src={spec?.imageUrl}
                                    alt={spec?.name ?? j.jokerId}
                                    referrerPolicy="no-referrer"
                                    className="max-w-full max-h-full object-contain"
                                  />
                                </div>
                                <div className="mt-1 text-[11px] font-bold text-center leading-tight line-clamp-1 w-full">
                                  {spec?.name}
                                </div>
                                {liveBadge && (
                                  <div className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-mono-num text-[10px] font-bold text-center w-full truncate">
                                    {liveBadge}
                                  </div>
                                )}
                                <div className="w-full flex items-center justify-between gap-1 pt-1 mt-1 border-t border-white/10">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || Boolean(scoringPlayback)}
                                    onClick={() => handleMoveJoker(j.instanceId, -1)}
                                    className="p-0.5 text-white/75 hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                                    aria-label={`Mover ${spec?.name} a la izquierda`}
                                  >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="text-[9px] font-mono-num text-white/50">ORDEN</span>
                                  <button
                                    type="button"
                                    disabled={idx === run.jokers.length - 1 || Boolean(scoringPlayback)}
                                    onClick={() => handleMoveJoker(j.instanceId, 1)}
                                    className="p-0.5 text-white/75 hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                                    aria-label={`Mover ${spec?.name} a la derecha`}
                                  >
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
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
                    <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold tracking-tight">
                          Consumibles ({run.consumables.length}/{MAX_CONSUMABLE_SLOTS})
                        </h3>
                        {activeArrow === 'consumable_use_btn' && (
                          <TutorialPointerBadge label="Úsalo aquí" direction="down" />
                        )}
                      </div>

                      {run.consumables.length === 0 ? (
                        <div className="h-[82px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-3">
                          Guarda Planetas o Tarots aquí (máx. 2).
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {run.consumables.map((c) => {
                            const isPlanet = c.kind === 'planet';
                            const pSpec = isPlanet ? PLANET_MAP[c.planetId] : null;
                            const tSpec = c.kind === 'tarot' ? TAROT_MAP[c.tarotId] : null;
                            const name = pSpec?.name ?? tSpec?.name ?? '';
                            const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                            return (
                              <div
                                key={c.instanceId}
                                className="p-2 bg-[#161B24] text-white border border-[#FFE600] flex flex-col items-center justify-between gap-1"
                              >
                                <span
                                  className={`text-[9px] font-mono-num ${
                                    isPlanet ? 'text-[#38BDF8]' : 'text-[#C084FC]'
                                  }`}
                                >
                                  {isPlanet ? 'Planeta' : 'Tarot'}
                                </span>
                                <img
                                  src={imgUrl}
                                  alt={name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-12 object-contain"
                                />
                                <div className="text-[11px] font-bold text-center leading-tight line-clamp-1">
                                  {name}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleUseTutorialConsumable(c)}
                                  className="w-full py-1 bg-[#FFE600] text-[#111316] text-[10px] font-mono-num font-bold hover:bg-white cursor-pointer"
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
                innerClassName="p-4 sm:p-5 min-h-[220px] flex flex-col justify-between gap-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
                  <div className="text-xs font-mono-num font-semibold text-[#111316] dark:text-[#FFE600]">
                    {tutorialFeedback ?? run.statusBanner}
                  </div>
                </div>

                {/* SCORING PLAYBACK */}
                {scoringPlayback && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 py-2">
                    <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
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
                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-2">
                    {orderedSelectedIds.length > 0 ? (
                      <div className="space-y-1.5">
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
                      <div className="space-y-1 max-w-md">
                        <div className="font-display text-base sm:text-lg font-bold text-[#111316] dark:text-white">
                          {stepId === 'hand_discard'
                            ? 'Marca cartas para descartar y robar mejores cartas'
                            : 'Selecciona tus cartas de mano para puntuar'}
                        </div>
                        <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                          Primero puntúan las cartas de izquierda a derecha, y después tus Comodines de izquierda a derecha.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* CASH OUT PHASE */}
                {!scoringPlayback && run.phase === 'cash_out' && run.cashOut && stepId === 'cash_out_step' && (
                  <div className="flex-1 flex flex-col items-center justify-center py-2">
                    <div className="w-full max-w-md bg-[#161B24] text-white border-2 border-[#FFE600] p-4 sm:p-5 space-y-3">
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
                          <span className="text-white/75">Interés ($1 cada $5)</span>
                          <span className="text-[#FBBF24] font-bold">+${run.cashOut.interestEarned}</span>
                        </div>
                      </div>
                      {activeArrow === 'cash_out_button' && (
                        <div className="flex justify-center pt-1">
                          <TutorialPointerBadge label="Pulsa para entrar en la Tienda" direction="down" />
                        </div>
                      )}
                      <TacticalButton
                        variant="hazard"
                        className="w-full ring-2 ring-[#FFE600]"
                        onClick={handleCashOutToShop}
                      >
                        <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                        Cobrar y entrar en la Tienda
                      </TacticalButton>
                    </div>
                  </div>
                )}

                {/* TUTORIAL SHOP PHASE */}
                {!scoringPlayback && run.phase === 'shop' && (
                  <div className="space-y-2.5">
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
                              return (
                                <div
                                  key={offer.offerId}
                                  className={`relative p-2 bg-[#161B24] text-white border transition-all ${
                                    offer.sold
                                      ? 'border-white/10 opacity-45'
                                      : isTarget
                                      ? 'border-[#FFE600] ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.35)]'
                                      : 'border-white/15 opacity-75'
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
                                  <div className="flex flex-col items-center text-center gap-0.5">
                                    <img
                                      src={spec?.imageUrl}
                                      alt={spec?.name}
                                      referrerPolicy="no-referrer"
                                      className="w-10 h-12 object-contain"
                                    />
                                    <div className="text-xs font-bold leading-tight">{spec?.name}</div>
                                    <p className="text-[10px] text-white/75 line-clamp-2">
                                      {spec?.effectText}
                                    </p>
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

                            const isPlanet = offer.kind === 'planet';
                            const pSpec = isPlanet ? PLANET_MAP[offer.planetId] : null;
                            const tSpec = offer.kind === 'tarot' ? TAROT_MAP[offer.tarotId] : null;
                            const name = pSpec?.name ?? tSpec?.name ?? '';
                            const desc = pSpec
                              ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                              : tSpec?.descriptionEs ?? '';
                            const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';

                            return (
                              <div
                                key={offer.offerId}
                                className={`relative p-2 bg-[#161B24] text-white border transition-all ${
                                  offer.sold
                                    ? 'border-white/10 opacity-45'
                                    : isTarget
                                    ? 'border-[#FFE600] ring-2 ring-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.35)]'
                                    : 'border-white/15 opacity-75'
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
                                  <img
                                    src={imgUrl}
                                    alt={name}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-12 object-contain"
                                  />
                                  <div className="text-xs font-bold leading-tight">{name}</div>
                                  <p className="text-[10px] text-white/75 line-clamp-2">{desc}</p>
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
                            return (
                              <div
                                key={slot.slotId}
                                className="p-2 bg-[#161B24] text-white border border-white/15 opacity-80 flex flex-col justify-between gap-1.5"
                              >
                                <div className="flex items-center justify-between text-[10px] font-mono-num">
                                  <span className="text-[#FFE600] font-bold">{spec.kind}</span>
                                  <span className="text-[#FBBF24] font-bold text-xs">${cost}</span>
                                </div>
                                <div className="flex flex-col items-center text-center gap-0.5">
                                  <img
                                    src={spec.imageUrl}
                                    alt={spec.name}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-12 object-contain"
                                  />
                                  <div className="text-xs font-bold leading-tight">{spec.name}</div>
                                  <p className="text-[10px] text-white/70 line-clamp-2">
                                    {spec.descriptionEs}
                                  </p>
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
                  <div className="flex-1 flex flex-col items-center justify-center py-3">
                    <div className="w-full max-w-md bg-[#161B24] text-white border-2 border-[#FFE600] p-5 text-center space-y-3">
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

            {/* BOTTOM HAND ROW (progressively revealed) */}
            {vis.showHand && run.phase === 'playing' && (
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
                  </div>
                </div>

                <div className="pt-4 pb-2 overflow-x-auto tactical-scroll">
                  <div className="flex items-end justify-start sm:justify-center gap-2 min-w-max px-2">
                    {run.hand.map((c) => {
                      const isSel = selectedCardIds.includes(c.id);
                      const debuffed = isCardDebuffed(c, run);
                      const recommended =
                        (stepId === 'hand_discard' && c.suit !== 'Spades') ||
                        (stepId === 'play_small_blind' && suggestedRound1Set.has(c.id)) ||
                        (stepId === 'boss_play_and_win' && suggestedBossSet.has(c.id));
                      return (
                        <TutorialPlayingCardTile
                          key={c.id}
                          card={c}
                          selected={isSel}
                          debuffed={debuffed}
                          recommended={recommended}
                          onClick={() => toggleSelectCard(c.id)}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                  {vis.showPlayBtn && (
                    <div className="relative flex flex-col items-center gap-1.5">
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
                        disabled={
                          Boolean(scoringPlayback) ||
                          orderedSelectedIds.length === 0 ||
                          run.handsLeft <= 0
                        }
                        onClick={handlePlayHand}
                        className={`min-w-[175px] ${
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
                    <div className="relative flex flex-col items-center gap-1.5">
                      {activeArrow === 'discard_button' && (
                        <TutorialPointerBadge label="Elige una ★ y descarta" direction="down" />
                      )}
                      <TacticalButton
                        variant="danger"
                        disabled={
                          Boolean(scoringPlayback) ||
                          orderedSelectedIds.length === 0 ||
                          run.discardsLeft <= 0
                        }
                        onClick={handleDiscard}
                        className={`min-w-[175px] ${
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

      {runInfoOpen && (
        <DaglatroRunInfoModal run={run} onClose={() => setRunInfoOpen(false)} />
      )}
    </div>
  );
}
