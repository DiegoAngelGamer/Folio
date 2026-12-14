import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Coins,
  FastForward,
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
import {
  BOOSTER_PACK_MAP,
  JOKER_MAP,
  JOKER_SPECS,
  PLANET_MAP,
  TAROT_MAP,
} from '../data/daglatroCatalog';
import {
  loadDaglatroProfile,
  loadDaglatroRun,
  saveDaglatroProfile,
  saveDaglatroRun,
} from '../services/storageService';
import {
  buyShopOffer,
  createDefaultDaglatroProfile,
  createNewRun,
  discardCards,
  enterShopFromCashOut,
  formatRankLabel,
  getActiveBossSpec,
  getBlindPreview,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getPackCost,
  getSuitSymbol,
  isCardDebuffed,
  leaveShopAndStartNextBlind,
  MAX_CONSUMABLE_SLOTS,
  MAX_JOKER_SLOTS,
  openShopBoosterPack,
  pickBoosterOption,
  playHand,
  previewSelectedHand,
  reorderHandCards,
  reorderJokers,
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
} from '../utils/daglatroEngine';
import { soundEngine } from '../utils/soundEngine';
import { getDaglatroScoringStepAudio } from '../utils/soundPresets';
import { DaglatroCollectionModal, DaglatroRunInfoModal } from './DaglatroModals';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';

interface DaglatroCenterProps {
  unlockedJokerIds?: string[];
  onOpenHelp?: () => void;
}

interface ScoringPlaybackState {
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

function PlayingCardTile({
  card,
  selected,
  debuffed,
  forced,
  scoringHighlight,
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
  floatBadge?: { text: string; tone: ScoringStepEvent['tone'] } | null;
  onClick?: () => void;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  compact?: boolean;
}) {
  const isRed = card.suit === 'Hearts' || card.suit === 'Diamonds';
  const symbol = getSuitSymbol(card.suit);
  const rankStr = formatRankLabel(card.rank);
  const widthCls = compact ? 'w-[74px] h-[106px] sm:w-[84px] sm:h-[120px]' : 'w-[72px] h-[106px] sm:w-[88px] sm:h-[126px]';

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
          className={`${widthCls} rounded-md border-2 ${
            selected
              ? 'border-[#FFE600] -translate-y-3 shadow-[0_12px_24px_rgba(255,230,0,0.3)]'
              : forced
              ? 'border-[#38BDF8] -translate-y-2'
              : 'border-[#475569] hover:-translate-y-1'
          } bg-[#182235] text-white flex flex-col items-center justify-center relative overflow-hidden transition-transform cursor-pointer select-none`}
          title="Carta boca abajo (efecto de Boss Blind)"
        >
          <div className="absolute inset-1.5 border border-[#FFE600]/35 tactical-hatch pointer-events-none" />
          <span className="font-display text-2xl font-bold text-[#FFE600]">?</span>
          {forced && (
            <span className="mt-1 px-1 py-0.5 bg-[#0284C7] text-[9px] font-mono-num font-bold">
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

  return (
    <div className={`relative shrink-0 ${scoringHighlight ? 'animate-daglatro-card-pop' : ''}`}>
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
        className={`${widthCls} rounded-md border-2 ${
          scoringHighlight
            ? 'border-[#FFE600] ring-2 ring-[#FFE600]/60 shadow-[0_10px_24px_rgba(255,230,0,0.35)]'
            : selected
            ? 'border-[#FFE600] -translate-y-3.5 shadow-[0_12px_22px_rgba(0,0,0,0.35)] ring-2 ring-[#FFE600]/70'
            : forced
            ? 'border-[#38BDF8] -translate-y-2'
            : 'border-[#CBD2D9] hover:-translate-y-1.5 shadow-sm'
        } bg-white text-[#111316] flex flex-col justify-between p-1.5 sm:p-2 relative overflow-hidden transition-transform cursor-pointer select-none`}
      >
        <div className="flex items-start justify-between w-full leading-none">
          <div className={`flex flex-col items-center font-mono-num font-bold ${isRed ? 'text-[#DC2626]' : 'text-[#111316]'}`}>
            <span className="text-sm sm:text-base leading-none">{rankStr}</span>
            <span className="text-xs leading-none mt-0.5">{symbol}</span>
          </div>
          {card.extraChips > 0 && (
            <span className="px-1 py-0.5 bg-[#0077CC] text-white font-mono-num text-[9px] font-bold leading-none">
              +{card.extraChips}
            </span>
          )}
        </div>

        <div
          className={`text-2xl sm:text-3xl leading-none self-center ${
            isRed ? 'text-[#DC2626]' : 'text-[#111316]'
          }`}
        >
          {symbol}
        </div>

        <div className="flex items-end justify-between w-full leading-none">
          {forced ? (
            <span className="px-1 py-0.5 bg-[#0284C7] text-white font-mono-num text-[8px] font-bold">
              BELL
            </span>
          ) : (
            <span />
          )}
          <span
            className={`text-xs font-mono-num font-bold rotate-180 ${
              isRed ? 'text-[#DC2626]' : 'text-[#111316]'
            }`}
          >
            {rankStr}
          </span>
        </div>

        {debuffed && (
          <div
            className="absolute inset-0 bg-[#111316]/65 flex flex-col items-center justify-center text-white"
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

export function DaglatroCenter({ unlockedJokerIds = [], onOpenHelp }: DaglatroCenterProps) {
  const [profile, setProfile] = useState<DaglatroProfileState>(() =>
    loadDaglatroProfile(createDefaultDaglatroProfile)
  );
  const [run, setRun] = useState<DaglatroRunState>(() => {
    const saved = loadDaglatroRun<DaglatroRunState>();
    if (saved && saved.runId && Array.isArray(saved.hand)) {
      return saved;
    }
    return createNewRun();
  });

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(() =>
    run.forcedCardId ? [run.forcedCardId] : []
  );
  const [focusedJokerId, setFocusedJokerId] = useState<string | null>(null);
  const [armedTarotId, setArmedTarotId] = useState<string | null>(null);
  const [runInfoOpen, setRunInfoOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<'1x' | '2x' | 'instant'>('1x');
  const [scoringPlayback, setScoringPlayback] = useState<ScoringPlaybackState | null>(null);

  const dragCardIdRef = useRef<string | null>(null);
  const dragJokerIdRef = useRef<string | null>(null);

  // Preload DAGlatro sound assets (cardselect, chips1, multhit1) on mount
  useEffect(() => {
    soundEngine.preloadDaglatroSounds();
  }, []);

  // Sync persistence
  useEffect(() => {
    saveDaglatroProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveDaglatroRun(run);
  }, [run]);

  // Keep Cerulean Bell forced card selected while in playing phase
  useEffect(() => {
    if (run.phase !== 'playing') {
      setSelectedCardIds([]);
      setArmedTarotId(null);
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

  useEffect(() => {
    if (!scoringPlayback) return;
    const stepDelay = playbackSpeed === '2x' ? 190 : 380;
    const currEvent = scoringPlayback.events[scoringPlayback.stepIndex];
    if (!currEvent) {
      const doneTimer = window.setTimeout(() => {
        finishPlaybackNow(scoringPlayback);
      }, stepDelay);
      return () => window.clearTimeout(doneTimer);
    }

    const cue = getDaglatroScoringStepAudio(scoringPlayback.events, scoringPlayback.stepIndex);
    if (cue.kind === 'chips') {
      soundEngine.playDaglatroChipBlip(cue.streakIndex);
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
  }, [scoringPlayback, playbackSpeed, finishPlaybackNow]);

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

  const toggleSelectCard = (cardId: string) => {
    if (scoringPlayback || run.phase !== 'playing') return;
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

  const handlePlayHand = () => {
    if (scoringPlayback || run.phase !== 'playing' || orderedSelectedIds.length === 0 || run.handsLeft <= 0) {
      return;
    }
    const snapshotCards = run.hand.filter((c) => orderedSelectedIds.includes(c.id));
    const res = playHand(run, orderedSelectedIds);
    // Record any Jokers added via Riff-Raff etc. if desired? Wait: Riff-Raff happens at startBlind, let's keep discovered strict to Buffoon Packs per rule!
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
    setScoringPlayback({
      playedCards: snapshotCards,
      events: res.events,
      stepIndex: 0,
      handScore: res.handScore,
      nextRun: res.run,
    });
  };

  const handleDiscard = () => {
    if (scoringPlayback || run.phase !== 'playing' || orderedSelectedIds.length === 0 || run.discardsLeft <= 0) {
      return;
    }
    soundEngine.playCardFling(0.8, 1);
    const next = discardCards(run, orderedSelectedIds);
    setRun(next);
    setSelectedCardIds(next.forcedCardId ? [next.forcedCardId] : []);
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

  const handleMoveJoker = (instanceId: string, dir: -1 | 1) => {
    const idx = run.jokers.findIndex((j) => j.instanceId === instanceId);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= run.jokers.length) return;
    const ids = run.jokers.map((j) => j.instanceId);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    soundEngine.playUiSwitch('tab');
    setRun((prev) => reorderJokers(prev, ids));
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
    if (item.kind === 'tarot') {
      const spec = TAROT_MAP[item.tarotId];
      if (spec.maxSelect > 0) {
        if (
          orderedSelectedIds.length < spec.minSelect ||
          orderedSelectedIds.length > spec.maxSelect
        ) {
          setArmedTarotId(item.instanceId);
          soundEngine.playUiSwitch('tab');
          return;
        }
      }
    }
    const res = useConsumableFromSlot(run, item.instanceId, orderedSelectedIds);
    if (res.ok) {
      soundEngine.playDaglatroConsumable();
      setArmedTarotId(null);
      setRun(res.run);
      setSelectedCardIds([]);
    }
  };

  const handleStartNewRun = () => {
    soundEngine.playUiSwitch('confirm');
    setScoringPlayback(null);
    setSelectedCardIds([]);
    setArmedTarotId(null);
    setFocusedJokerId(null);
    setRun(createNewRun());
  };

  const focusedJoker = useMemo(
    () => run.jokers.find((j) => j.instanceId === focusedJokerId) ?? null,
    [run.jokers, focusedJokerId]
  );

  const armedTarot = useMemo(
    () => run.consumables.find((c) => c.instanceId === armedTarotId && c.kind === 'tarot') ?? null,
    [run.consumables, armedTarotId]
  );

  const discoveredPct = Math.round((unlockedJokerIds.length / JOKER_SPECS.length) * 100);

  return (
    <div className="w-full space-y-4">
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

            {/* Blind Rule Description */}
            <div
              className="p-2.5 text-xs border leading-snug"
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
              {handPreview.blockedReason && !scoringPlayback && (
                <div className="text-[11px] font-semibold text-[#FCA5A5] leading-tight">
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

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <div className="text-[11px] font-mono-num text-white/60">
                Colección: <span className="text-[#FFE600] font-bold">{discoveredPct}%</span>
              </div>
              <button
                type="button"
                onClick={handleStartNewRun}
                className="text-[11px] font-mono-num text-white/75 hover:text-[#FFE600] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Nueva partida
              </button>
            </div>
          </ChamferPanel>
        </aside>

        {/* MAIN PLAY AREA */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* TOP ROW: JOKERS (5) + CONSUMABLES (2) */}
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-3">
            {/* Equipped Jokers */}
            <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold tracking-tight">
                    Comodines equipados ({run.jokers.length}/{MAX_JOKER_SLOTS})
                  </h3>
                </div>
                <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                  Orden izq. → der. · Arrastra o usa ← →
                </span>
              </div>

              {run.jokers.length === 0 ? (
                <div className="h-[118px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-4">
                  Sin Comodines equipados. Supera el Blind y abre un Buffoon Pack en la Tienda para descubrir y equipar Comodines.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2.5 items-stretch">
                  {run.jokers.map((j, idx) => {
                    const spec = JOKER_MAP[j.jokerId];
                    const liveBadge = getJokerLiveBadge(j, run);
                    const isFocused = focusedJokerId === j.instanceId;
                    const isActiveStep =
                      activePlaybackEvent?.targetType === 'joker' &&
                      activePlaybackEvent.targetId === j.instanceId;
                    const borderCls = RARITY_BORDER_CLS[spec?.rarity ?? 'Common'];

                    return (
                      <div
                        key={j.instanceId}
                        draggable={!scoringPlayback}
                        onDragStart={() => {
                          dragJokerIdRef.current = j.instanceId;
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropJoker(j.instanceId)}
                        className={`relative w-[108px] sm:w-[116px] p-2 border bg-[#161B24] text-white flex flex-col items-center justify-between transition-all ${
                          isActiveStep
                            ? 'border-[#FFE600] ring-2 ring-[#FFE600] animate-daglatro-joker-pulse'
                            : isFocused
                            ? 'border-[#FFE600]'
                            : j.disabledForHand
                            ? 'border-[#EF4444]/70 opacity-60'
                            : `${borderCls} hover:border-[#FFE600]`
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

                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiSwitch('tab');
                            setFocusedJokerId(isFocused ? null : j.instanceId);
                          }}
                          className="w-full flex flex-col items-center cursor-pointer py-1"
                          title={spec?.effectText}
                        >
                          {j.faceDown ? (
                            <div className="w-12 h-16 bg-[#241B14] border border-[#D97706]/50 flex items-center justify-center text-[#FFE600] font-display text-xl font-bold">
                              ?
                            </div>
                          ) : (
                            <div className="w-14 h-16 flex items-center justify-center">
                              <img
                                src={spec?.imageUrl}
                                alt={spec?.name ?? j.jokerId}
                                referrerPolicy="no-referrer"
                                className="max-w-full max-h-full object-contain drop-shadow"
                              />
                            </div>
                          )}
                          <div className="mt-1 text-[11px] font-bold text-center leading-tight line-clamp-1 w-full">
                            {j.faceDown ? 'Amber Acorn' : spec?.name}
                          </div>
                        </button>

                        {liveBadge && !j.faceDown && (
                          <div className="px-1.5 py-0.5 bg-white/10 text-[#FFE600] font-mono-num text-[10px] font-bold text-center w-full truncate">
                            {liveBadge}
                          </div>
                        )}

                        {j.disabledForHand && (
                          <div className="text-[9px] font-mono-num text-[#FCA5A5] font-bold">
                            ANULADO
                          </div>
                        )}

                        <div className="w-full flex items-center justify-between gap-1 pt-1 mt-1 border-t border-white/10">
                          <button
                            type="button"
                            disabled={idx === 0 || Boolean(scoringPlayback)}
                            onClick={() => handleMoveJoker(j.instanceId, -1)}
                            className="p-0.5 text-white/70 hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                            title="Mover izquierda"
                            aria-label="Mover Comodín a la izquierda"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(scoringPlayback)}
                            onClick={() => {
                              const res = sellJoker(run, j.instanceId);
                              if (res.ok) {
                                soundEngine.playDaglatroCashOut();
                                setRun(res.run);
                                if (focusedJokerId === j.instanceId) setFocusedJokerId(null);
                              }
                            }}
                            className="px-1.5 py-0.5 bg-[#991B1B]/80 hover:bg-[#DC2626] text-[10px] font-mono-num font-bold cursor-pointer"
                            title={`Vender por $${getJokerEffectiveSellValue(j)}`}
                          >
                            Vender
                          </button>
                          <button
                            type="button"
                            disabled={idx === run.jokers.length - 1 || Boolean(scoringPlayback)}
                            onClick={() => handleMoveJoker(j.instanceId, 1)}
                            className="p-0.5 text-white/70 hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                            title="Mover derecha"
                            aria-label="Mover Comodín a la derecha"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {focusedJoker && (
                <div className="p-2.5 bg-[#12161E] text-white border border-[#FFE600]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-[#FFE600]">
                        {focusedJoker.faceDown ? 'Comodín volteado' : JOKER_MAP[focusedJoker.jokerId]?.name}
                      </span>
                      {!focusedJoker.faceDown && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold ${
                            RARITY_BADGE_CLS[JOKER_MAP[focusedJoker.jokerId]?.rarity ?? 'Common']
                          }`}
                        >
                          {JOKER_MAP[focusedJoker.jokerId]?.rarity}
                        </span>
                      )}
                    </div>
                    {!focusedJoker.faceDown && (
                      <>
                        <p className="text-white/85">{JOKER_MAP[focusedJoker.jokerId]?.effectText}</p>
                        {JOKER_MAP[focusedJoker.jokerId]?.mvpNote && (
                          <p className="text-[11px] text-[#67E8F9]">
                            {JOKER_MAP[focusedJoker.jokerId]?.mvpNote}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedJokerId(null)}
                    className="text-[11px] font-mono-num text-white/65 hover:text-white cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              )}
            </ChamferPanel>

            {/* Consumables (Planetas & Tarot) */}
            <ChamferPanel variant="light" cut="md" innerClassName="p-3 sm:p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold tracking-tight">
                  Consumibles ({run.consumables.filter((c) => !c.negativeCopy).length}/{MAX_CONSUMABLE_SLOTS})
                </h3>
              </div>

              {run.consumables.length === 0 ? (
                <div className="h-[118px] border border-dashed border-[#CBD2D9] dark:border-[#343D4B] flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8] text-center px-3">
                  Sin Planetas o Tarot guardados.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {run.consumables.map((c) => {
                    const isPlanet = c.kind === 'planet';
                    const pSpec = isPlanet ? PLANET_MAP[c.planetId] : null;
                    const tSpec = !isPlanet ? TAROT_MAP[c.tarotId] : null;
                    const name = pSpec?.name ?? tSpec?.name ?? '';
                    const desc = pSpec
                      ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                      : tSpec?.descriptionEs ?? '';
                    const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';
                    const sellVal = Math.max(
                      1,
                      (pSpec?.sellValue ?? tSpec?.sellValue ?? 1) + c.sellBonus
                    );
                    const isArmed = armedTarotId === c.instanceId;

                    return (
                      <div
                        key={c.instanceId}
                        title={desc}
                        className={`p-2 bg-[#161B24] text-white border ${
                          isArmed ? 'border-[#FFE600] ring-1 ring-[#FFE600]' : 'border-white/15'
                        } flex flex-col items-center justify-between gap-1`}
                      >
                        <div className="w-full flex items-center justify-between text-[9px] font-mono-num">
                          <span className={isPlanet ? 'text-[#38BDF8]' : 'text-[#C084FC]'}>
                            {isPlanet ? 'Planeta' : 'Tarot'}
                          </span>
                          <span className="text-[#FBBF24]">${sellVal}</span>
                        </div>
                        <img
                          src={imgUrl}
                          alt={name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-14 object-contain"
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
              <div className="text-xs font-mono-num font-semibold text-[#111316] dark:text-[#FFE600]">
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
              <div className="flex-1 flex flex-col items-center justify-center gap-4 py-2">
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  {scoringPlayback.playedCards.map((c) => {
                    const isCardActive =
                      activePlaybackEvent?.targetType === 'card' &&
                      activePlaybackEvent.targetId === c.id;
                    return (
                      <PlayingCardTile
                        key={c.id}
                        card={{ ...c, faceDown: false }}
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

            {/* PHASE 2: ACTIVE PLAYING STAGE (IDLE) */}
            {!scoringPlayback && run.phase === 'playing' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-2">
                {armedTarot && armedTarot.kind === 'tarot' ? (
                  <div className="p-3 bg-[#1E1B2E] text-white border border-[#C084FC] max-w-lg w-full space-y-2">
                    <div className="font-display text-sm font-bold text-[#E9D5FF]">
                      Tarot armado: {TAROT_MAP[armedTarot.tarotId].name}
                    </div>
                    <p className="text-xs text-white/80">
                      {TAROT_MAP[armedTarot.tarotId].descriptionEs}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <TacticalButton
                        variant="hazard"
                        size="sm"
                        disabled={
                          orderedSelectedIds.length < TAROT_MAP[armedTarot.tarotId].minSelect ||
                          orderedSelectedIds.length > TAROT_MAP[armedTarot.tarotId].maxSelect
                        }
                        onClick={() => handleUseConsumable(armedTarot)}
                      >
                        Aplicar ({orderedSelectedIds.length}/
                        {TAROT_MAP[armedTarot.tarotId].maxSelect})
                      </TacticalButton>
                      <TacticalButton
                        variant="outline"
                        size="sm"
                        onClick={() => setArmedTarotId(null)}
                      >
                        Cancelar
                      </TacticalButton>
                    </div>
                  </div>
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
                      setRun((prev) => enterShopFromCashOut(prev, unlockedJokerIds));
                    }}
                  >
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    Cobrar y entrar en la Tienda
                  </TacticalButton>
                </div>
              </div>
            )}

            {/* PHASE 4: SHOP */}
            {!scoringPlayback && run.phase === 'shop' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="font-display text-base font-bold text-[#111316] dark:text-white">
                      Tienda · Ante {run.ante}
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Individual Card Offers */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Cartas individuales
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {run.shopOffers.map((offer) => {
                        if (offer.kind === 'joker') {
                          const spec = JOKER_MAP[offer.jokerId];
                          return (
                            <div
                              key={offer.offerId}
                              className={`p-2.5 bg-[#161B24] text-white border ${
                                offer.sold
                                  ? 'border-white/10 opacity-45'
                                  : RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                              } flex flex-col justify-between gap-2`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono-num">
                                <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                                  {spec?.rarity}
                                </span>
                                <span className="text-[#FBBF24] font-bold text-xs">${offer.cost}</span>
                              </div>
                              <div className="flex flex-col items-center text-center gap-1">
                                <img
                                  src={spec?.imageUrl}
                                  alt={spec?.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-16 object-contain"
                                />
                                <div className="text-xs font-bold leading-tight">{spec?.name}</div>
                                <p className="text-[10px] text-white/70 line-clamp-2">
                                  {spec?.effectText}
                                </p>
                              </div>
                              <TacticalButton
                                variant="hazard"
                                size="sm"
                                disabled={offer.sold}
                                onClick={() => {
                                  const res = buyShopOffer(run, offer.offerId, 'keep');
                                  if (res.ok) {
                                    soundEngine.playDaglatroCashOut();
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
                                    const res = buyShopOffer(run, offer.offerId, 'buy_and_use');
                                    if (res.ok) {
                                      soundEngine.playDaglatroConsumable();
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
                                  const res = buyShopOffer(run, offer.offerId, 'keep');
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

                  {/* Booster Packs */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Sobres (Booster Packs)
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {run.shopPacks.map((slot) => {
                        const spec = BOOSTER_PACK_MAP[slot.packId];
                        const cost = getPackCost(slot.packId, run.jokers);
                        return (
                          <div
                            key={slot.slotId}
                            className={`p-2.5 bg-[#161B24] text-white border ${
                              slot.opened
                                ? 'border-white/10 opacity-45'
                                : spec.kind === 'buffoon'
                                ? 'border-[#FFE600]/65'
                                : 'border-white/20'
                            } flex flex-col justify-between gap-2`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono-num">
                              <span
                                className={
                                  spec.kind === 'buffoon'
                                    ? 'text-[#FFE600] font-bold'
                                    : spec.kind === 'celestial'
                                    ? 'text-[#38BDF8]'
                                    : 'text-[#C084FC]'
                                }
                              >
                                {spec.kind === 'buffoon' ? `${unlockedJokerIds.length}/150 Jokers` : spec.kind}
                              </span>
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
                              variant={spec.kind === 'buffoon' ? 'hazard' : 'primary'}
                              size="sm"
                              disabled={slot.opened || (spec.kind === 'buffoon' && unlockedJokerIds.length === 0)}
                              onClick={() => {
                                const res = openShopBoosterPack(
                                  run,
                                  slot.slotId,
                                  unlockedJokerIds
                                );
                                if (res.ok) {
                                  soundEngine.playFoilTear();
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
            {!scoringPlayback && run.phase === 'booster_open' && run.openedBooster && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#111316] dark:text-white">
                      {BOOSTER_PACK_MAP[run.openedBooster.packId].name}
                    </h3>
                    <p className="text-xs font-mono-num text-[#525866] dark:text-[#94A3B8]">
                      Elige {run.openedBooster.picksRemaining} carta(s) de tu pool desbloqueado en Sobres ({unlockedJokerIds.length}/150)
                    </p>
                  </div>
                  <TacticalButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      setRun((prev) => skipBoosterPack(prev));
                    }}
                  >
                    Saltar sobre
                  </TacticalButton>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {run.openedBooster.options.map((opt) => {
                    if (opt.kind === 'joker') {
                      const spec = JOKER_MAP[opt.jokerId];
                      return (
                        <div
                          key={opt.optionId}
                          className={`p-3 bg-[#161B24] text-white border ${
                            RARITY_BORDER_CLS[spec?.rarity ?? 'Common']
                          } flex flex-col justify-between gap-2`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono-num">
                            <span className={`px-1.5 py-0.5 font-bold ${RARITY_BADGE_CLS[spec?.rarity ?? 'Common']}`}>
                              {spec?.rarity}
                            </span>
                            <span className="text-white/60">#{String(spec?.number ?? 0).padStart(3, '0')}</span>
                          </div>
                          <div className="flex flex-col items-center text-center gap-1.5">
                            <img
                              src={spec?.imageUrl}
                              alt={spec?.name}
                              referrerPolicy="no-referrer"
                              className="w-16 h-20 object-contain drop-shadow"
                            />
                            <div className="text-xs font-bold leading-tight">{spec?.name}</div>
                            <p className="text-[11px] text-white/75 leading-snug">
                              {spec?.effectText}
                            </p>
                          </div>
                          <TacticalButton
                            variant="hazard"
                            size="sm"
                            onClick={() => {
                              const res = pickBoosterOption(run, opt.optionId);
                              if (res.ok) {
                                soundEngine.playDaglatroCardSelect(true);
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

                    const isPlanet = opt.kind === 'planet';
                    const pSpec = isPlanet ? PLANET_MAP[opt.planetId] : null;
                    const tSpec = !isPlanet ? TAROT_MAP[opt.tarotId] : null;
                    const name = pSpec?.name ?? tSpec?.name ?? '';
                    const desc = pSpec
                      ? `Sube ${pSpec.handName} (+${pSpec.chipsBonus}C / +${pSpec.multBonus}M)`
                      : tSpec?.descriptionEs ?? '';
                    const imgUrl = pSpec?.imageUrl ?? tSpec?.imageUrl ?? '';

                    return (
                      <div
                        key={opt.optionId}
                        className="p-3 bg-[#161B24] text-white border border-white/20 flex flex-col justify-between gap-2"
                      >
                        <div className="text-[10px] font-mono-num">
                          <span className={isPlanet ? 'text-[#38BDF8]' : 'text-[#C084FC]'}>
                            {isPlanet ? 'Planeta' : 'Tarot'}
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
                          variant="hazard"
                          size="sm"
                          onClick={() => {
                            const res = pickBoosterOption(run, opt.optionId);
                            if (res.ok) {
                              soundEngine.playDaglatroConsumable();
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
                  })}
                </div>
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
                    const debuffed = isCardDebuffed(c, run);
                    const forced = run.forcedCardId === c.id;
                    return (
                      <div key={c.id} className="flex flex-col items-center gap-1">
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
                            disabled={idx === 0 || Boolean(scoringPlayback)}
                            onClick={() => handleMoveHandCard(c.id, -1)}
                            className="p-0.5 text-[#64748B] hover:text-[#111316] dark:hover:text-[#FFE600] disabled:opacity-25 cursor-pointer"
                            title="Mover carta a la izquierda"
                            aria-label="Mover carta a la izquierda"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === run.hand.length - 1 || Boolean(scoringPlayback)}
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

      {runInfoOpen && (
        <DaglatroRunInfoModal run={run} onClose={() => setRunInfoOpen(false)} />
      )}
      {collectionOpen && (
        <DaglatroCollectionModal
          discoveredJokerIds={unlockedJokerIds}
          onClose={() => setCollectionOpen(false)}
        />
      )}
    </div>
  );
}
