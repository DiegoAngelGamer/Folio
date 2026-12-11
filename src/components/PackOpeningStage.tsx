import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, RotateCw, Scissors, Sparkles } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP, PACKS } from '../data/finishes';
import type { OwnedCardInstance, PackSpec, PackTypeId } from '../types/cards';
import { loadCardImage } from '../utils/cardCanvasTexture';
import { getDailyRewardStatus, rollPack } from '../utils/gameLogic';
import {
  computeCardSwipePhysics,
  computePackTearingPhase,
  computeTearKinematics,
  getPackBurstProfile,
  type PackBurstPhase,
} from '../utils/packPhysics';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { Pack3DWrapperCanvas } from './Pack3DWrapperCanvas';
import {
  ChamferPanel,
  DiamondPips,
  TacticalButton,
  TacticalOrnamentStrip,
  TacticalSectionHeader,
} from './TacticalUI';

interface PackOpeningStageProps {
  coins: number;
  lastDailyClaim: string;
  dailyStreak: number;
  onClaimDaily: () => void;
  onPackOpened: (pack: PackSpec, cards: OwnedCardInstance[]) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
}

type RitualStage = 'select' | 'ready' | 'tearing' | 'stack' | 'summary';

interface ExitingCardFlight {
  card: OwnedCardInstance;
  direction: -1 | 1;
  active: boolean;
}

const INITIAL_BURST_PHASE: PackBurstPhase = {
  hitstopActive: false,
  slitFlashT: 0,
  capFlyT: 0,
  wrapperDropT: 0,
  cardsRiseT: 0,
  isComplete: false,
};

export function PackOpeningStage({
  coins,
  lastDailyClaim,
  dailyStreak,
  onClaimDaily,
  onPackOpened,
  onInspectCard,
}: PackOpeningStageProps) {
  const [selectedPackId, setSelectedPackId] = useState<PackTypeId>('standard');
  const [hoveredSelectPack, setHoveredSelectPack] = useState<{
    id: PackTypeId;
    rx: number;
    ry: number;
    lx: number;
  } | null>(null);

  const [stage, setStage] = useState<RitualStage>('select');
  const [packFlipped, setPackFlipped] = useState(false);
  const [packTilt, setPackTilt] = useState({ x: 0, y: 0 });
  const [packDragRotY, setPackDragRotY] = useState(0);
  const [tearProgress, setTearProgress] = useState(0); // 0..100
  const [tremorIntensity, setTremorIntensity] = useState(0);
  const [burstPhase, setBurstPhase] = useState<PackBurstPhase>(INITIAL_BURST_PHASE);

  const [pendingCards, setPendingCards] = useState<OwnedCardInstance[]>([]);
  const [stackIndex, setStackIndex] = useState(0);
  const [cardDragX, setCardDragX] = useState(0);
  const [exitingFlight, setExitingFlight] = useState<ExitingCardFlight | null>(null);
  const [revealPulseKey, setRevealPulseKey] = useState(0);

  const tearDraggingRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    lastTime: number;
    lastCrinkleX: number;
    velocityX: number;
  }>({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    lastCrinkleX: 0,
    velocityX: 0,
  });

  const bodyOrbitRef = useRef<{ active: boolean; startX: number }>({
    active: false,
    startX: 0,
  });

  const cardDragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
  }>({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
  });

  const humPlayedRef = useRef(false);
  const tearSpringRafRef = useRef<number>(0);
  const burstRafRef = useRef<number>(0);
  const exitTimeoutRef = useRef<number>(0);

  const selectedPack = PACKS.find((p) => p.id === selectedPackId) ?? PACKS[0];
  const dailyStatus = useMemo(
    () => getDailyRewardStatus(lastDailyClaim, dailyStreak),
    [lastDailyClaim, dailyStreak]
  );

  // Highest rarity card in current pack drives light leak, tremor, and burst scale
  const topCardInPack = pendingCards[pendingCards.length - 1];
  const topFinish = topCardInPack ? FINISH_MAP[topCardInPack.finishId] : FINISH_MAP.matte;
  const isHeavyPull = topFinish.order >= 13;
  const burstProfile = useMemo(() => getPackBurstProfile(topFinish.tier), [topFinish.tier]);

  // Cleanup active RAFs/timers on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(tearSpringRafRef.current);
      cancelAnimationFrame(burstRafRef.current);
      clearTimeout(exitTimeoutRef.current);
    };
  }, []);

  const beginPackRitual = (pack: PackSpec) => {
    if (coins < pack.cost) return;
    cancelAnimationFrame(tearSpringRafRef.current);
    cancelAnimationFrame(burstRafRef.current);
    clearTimeout(exitTimeoutRef.current);

    const rolled = rollPack(pack.id);
    rolled.forEach((inst) => {
      const def = CARD_MAP[inst.cardId];
      if (def?.imageUrl) {
        loadCardImage(def.imageUrl, () => {});
      }
    });
    setSelectedPackId(pack.id);
    setPendingCards(rolled);
    setTearProgress(0);
    setTremorIntensity(0);
    setPackFlipped(false);
    setPackDragRotY(0);
    setBurstPhase(INITIAL_BURST_PHASE);
    setStackIndex(0);
    setCardDragX(0);
    setExitingFlight(null);
    setRevealPulseKey(0);
    humPlayedRef.current = false;
    setStage('ready');
    onPackOpened(pack, rolled);
  };

  const completeTear = useCallback(() => {
    if (stage !== 'ready') return;
    cancelAnimationFrame(tearSpringRafRef.current);
    tearDraggingRef.current.active = false;
    soundEngine.playFoilTear();
    setTearProgress(100);
    setTremorIntensity(0);
    setStage('tearing');

    const startTime = performance.now();
    let snapSoundPlayed = false;
    let riseSoundPlayed = false;

    const stepBurst = (now: number) => {
      const elapsed = now - startTime;
      const phase = computePackTearingPhase(elapsed, burstProfile);
      setBurstPhase(phase);

      if (!phase.hitstopActive && !snapSoundPlayed) {
        snapSoundPlayed = true;
        soundEngine.playSnapImpact(topFinish.tier);
      }
      if (phase.cardsRiseT > 0.08 && !riseSoundPlayed) {
        riseSoundPlayed = true;
        soundEngine.playCardsRise();
      }

      if (phase.isComplete) {
        setStage('stack');
        setRevealPulseKey((k) => k + 1);
        const firstCard = pendingCards[0];
        if (firstCard) {
          soundEngine.playCardSnap();
          soundEngine.playRarityChime(FINISH_MAP[firstCard.finishId].tier);
        }
        return;
      }
      burstRafRef.current = requestAnimationFrame(stepBurst);
    };

    burstRafRef.current = requestAnimationFrame(stepBurst);
  }, [stage, burstProfile, topFinish.tier, pendingCards]);

  // Smooth spring return if user releases tear strip before snap threshold
  const springBackTear = (startPct: number) => {
    cancelAnimationFrame(tearSpringRafRef.current);
    let current = startPct;
    const step = () => {
      current *= 0.8;
      if (current < 0.8) {
        setTearProgress(0);
        setTremorIntensity(0);
        return;
      }
      setTearProgress(current);
      setTremorIntensity((t) => t * 0.78);
      tearSpringRafRef.current = requestAnimationFrame(step);
    };
    tearSpringRafRef.current = requestAnimationFrame(step);
  };

  const handlePackHoverMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setPackTilt({
      x: -ny * 20,
      y: nx * 24,
    });
    if (bodyOrbitRef.current.active) {
      const dx = e.clientX - bodyOrbitRef.current.startX;
      setPackDragRotY(Math.max(-145, Math.min(145, dx * 0.65)));
    }
  };

  const handleBodyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'ready') return;
    bodyOrbitRef.current = { active: true, startX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleBodyPointerUp = () => {
    if (!bodyOrbitRef.current.active) return;
    bodyOrbitRef.current.active = false;
    if (Math.abs(packDragRotY) > 105) {
      setPackFlipped((f) => !f);
    }
    setPackDragRotY(0);
  };

  const handleTearDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'ready') return;
    e.stopPropagation();
    cancelAnimationFrame(tearSpringRafRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    tearDraggingRef.current = {
      active: true,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: now,
      lastCrinkleX: e.clientX,
      velocityX: 0,
    };
    soundEngine.playFoilCrinkle(0.65);
  };

  const handleTearMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tearDraggingRef.current.active || stage !== 'ready') return;
    e.stopPropagation();
    const now = performance.now();
    const dt = Math.max(8, now - tearDraggingRef.current.lastTime);
    const vel = (e.clientX - tearDraggingRef.current.lastX) / dt;
    tearDraggingRef.current.lastX = e.clientX;
    tearDraggingRef.current.lastTime = now;
    tearDraggingRef.current.velocityX = vel;

    const stripWidth = Math.max(160, e.currentTarget.getBoundingClientRect().width - 28);
    const deltaX = Math.max(0, e.clientX - tearDraggingRef.current.startX);

    const kin = computeTearKinematics({
      deltaX,
      stripWidth,
      velocityX: vel,
      prevProgress: tearProgress,
      isHeavyPull,
    });

    setTearProgress(kin.progress);
    setTremorIntensity(kin.tremorIntensity);

    if (Math.abs(e.clientX - tearDraggingRef.current.lastCrinkleX) > 16) {
      tearDraggingRef.current.lastCrinkleX = e.clientX;
      soundEngine.playFoilCrinkle(kin.progress / 100);
    }

    if (kin.progress >= 26 && !humPlayedRef.current) {
      humPlayedRef.current = true;
      soundEngine.playLightHum(isHeavyPull);
    }

    if (kin.shouldSnapOpen) {
      completeTear();
    }
  };

  const handleTearUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tearDraggingRef.current.active || stage !== 'ready') return;
    e.stopPropagation();
    tearDraggingRef.current.active = false;
    if (tearProgress >= 66 || (tearProgress >= 48 && tearDraggingRef.current.velocityX > 0.45)) {
      completeTear();
    } else {
      springBackTear(tearProgress);
    }
  };

  const advanceStackCard = useCallback(
    (direction: -1 | 1 = 1, velocityNorm = 0.65) => {
      if (stage !== 'stack') return;
      const current = pendingCards[stackIndex];
      if (!current) return;

      clearTimeout(exitTimeoutRef.current);
      setExitingFlight({ card: current, direction, active: false });
      requestAnimationFrame(() => {
        setExitingFlight((prev) => (prev ? { ...prev, active: true } : null));
      });
      exitTimeoutRef.current = window.setTimeout(() => {
        setExitingFlight(null);
      }, 240);

      soundEngine.playCardFling(velocityNorm);
      setCardDragX(0);

      if (stackIndex + 1 >= pendingCards.length) {
        soundEngine.playRarityChime(topFinish.tier);
        setStage('summary');
      } else {
        const nextCard = pendingCards[stackIndex + 1];
        setStackIndex((i) => i + 1);
        setRevealPulseKey((k) => k + 1);
        soundEngine.playCardSnap();
        if (nextCard) {
          soundEngine.playRarityChime(FINISH_MAP[nextCard.finishId].tier);
        }
      }
    },
    [stage, pendingCards, stackIndex, topFinish.tier]
  );

  const revealRemainingCards = () => {
    if (stage !== 'stack') return;
    soundEngine.playCardsRise();
    soundEngine.playRarityChime(topFinish.tier);
    setCardDragX(0);
    setExitingFlight(null);
    setStage('summary');
  };

  // Keyboard shortcuts during ready & stack rituals
  useEffect(() => {
    if (stage !== 'ready' && stage !== 'stack') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      if (stage === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        completeTear();
      } else if (stage === 'stack' && (e.key === 'ArrowRight' || e.key === ' ')) {
        e.preventDefault();
        advanceStackCard(1, 0.75);
      } else if (stage === 'stack' && e.key === 'ArrowLeft') {
        e.preventDefault();
        advanceStackCard(-1, 0.75);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, completeTear, advanceStackCard]);

  const handleTopCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    cardDragRef.current = {
      active: true,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: now,
      velocityX: 0,
    };
  };

  const handleTopCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardDragRef.current.active) return;
    const now = performance.now();
    const dt = Math.max(8, now - cardDragRef.current.lastTime);
    cardDragRef.current.velocityX = (e.clientX - cardDragRef.current.lastX) / dt;
    cardDragRef.current.lastX = e.clientX;
    cardDragRef.current.lastTime = now;
    setCardDragX(e.clientX - cardDragRef.current.startX);
  };

  const handleTopCardPointerUp = () => {
    if (!cardDragRef.current.active) return;
    cardDragRef.current.active = false;
    const swipe = computeCardSwipePhysics(cardDragX, cardDragRef.current.velocityX, 88);
    if (swipe.shouldCommit) {
      advanceStackCard(
        swipe.commitDirection,
        Math.max(0.55, Math.abs(cardDragRef.current.velocityX) * 1.15)
      );
    } else {
      setCardDragX(0);
    }
  };

  const currentTopCard = pendingCards[stackIndex];
  const currentTopFinish = currentTopCard ? FINISH_MAP[currentTopCard.finishId] : null;
  const swipePhysics = computeCardSwipePhysics(cardDragX, 0, 88);
  const upcomingStack = pendingCards.slice(stackIndex + 1, stackIndex + 4);
  const revealedCards = stage === 'summary' ? pendingCards : pendingCards.slice(0, stackIndex);

  const bestSummaryCard = useMemo(() => {
    if (pendingCards.length === 0) return null;
    return pendingCards.reduce((best, c) =>
      FINISH_MAP[c.finishId].order > FINISH_MAP[best.finishId].order ? c : best
    );
  }, [pendingCards]);

  const totalPackValue = useMemo(
    () => pendingCards.reduce((sum, c) => sum + FINISH_MAP[c.finishId].sellValue, 0),
    [pendingCards]
  );

  const stageTremorActive =
    (stage === 'ready' && tremorIntensity > 0.35 && isHeavyPull) ||
    (stage === 'tearing' && burstPhase.hitstopActive && isHeavyPull);

  const spotlightOpacity =
    stage === 'tearing' ? burstProfile.spotlightDim * (1 - burstPhase.wrapperDropT * 0.45) : 0;

  return (
    <section className="space-y-8">
      {/* Daily Reward Bar */}
      <ChamferPanel variant="light" cut="md" showMarks staggerIndex={0} innerClassName="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-7 h-7 bg-[#FFE600] border border-[#111316] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4 text-[#111316]" aria-hidden="true" />
          </span>
          <div className="text-sm">
            <span className="font-semibold text-[#111316]">Recompensa diaria</span>
            <span aria-hidden="true" className="text-[#9AA3AF]"> · </span>
            <span className="text-[#525866]">
              Racha de <span className="font-mono-num font-semibold text-[#111316]">{dailyStreak}</span> días
            </span>
            <span aria-hidden="true" className="text-[#9AA3AF]"> · </span>
            <span className="text-[#525866]">{dailyStatus.reward.label}</span>
          </div>
          <div className="hidden md:flex items-center pl-1">
            <DiamondPips filled={Math.max(1, dailyStreak % 7 || (dailyStreak > 0 ? 7 : 0))} total={7} tone="dark" />
          </div>
        </div>
        <TacticalButton
          type="button"
          variant={dailyStatus.canClaim ? 'hazard' : 'outline'}
          size="sm"
          onClick={onClaimDaily}
          disabled={!dailyStatus.canClaim}
          data-testid="claim-daily-btn"
          className="shrink-0"
        >
          {dailyStatus.canClaim ? 'Reclamar hoy' : 'Reclamada hoy'}
        </TacticalButton>
      </ChamferPanel>

      {/* STAGE 1: PACK SELECTION */}
      {stage === 'select' && (
        <div className="space-y-6">
          <TacticalSectionHeader
            title="Mesa de apertura"
            rightSlot={
              <div aria-hidden="true" className="hidden sm:flex items-center gap-2.5">
                <span className="w-16 h-2 tactical-hatch" />
                <DiamondPips filled={3} total={5} tone="dark" />
              </div>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PACKS.map((pack, idx) => {
              const affordable = coins >= pack.cost;
              const isHov = hoveredSelectPack?.id === pack.id ? hoveredSelectPack : null;
              const tierPips = pack.id === 'aegis' ? 5 : pack.id === 'collector' ? 3 : 2;
              return (
                <ChamferPanel
                  key={pack.id}
                  variant="light"
                  cut="md"
                  showMarks
                  staggerIndex={idx + 1}
                  innerClassName="p-6 flex flex-col justify-between gap-6"
                >
                  <div className="space-y-4">
                    <TacticalOrnamentStrip tone="dark" pips={tierPips} totalPips={5} />

                    {/* Interactive Tactile Foil Silhouette */}
                    <div
                      onPointerMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const px = ((e.clientX - rect.left) / rect.width) * 100;
                        const py = ((e.clientY - rect.top) / rect.height) * 100;
                        setHoveredSelectPack({
                          id: pack.id,
                          rx: -((py - 50) / 50) * 10,
                          ry: ((px - 50) / 50) * 12,
                          lx: px,
                        });
                      }}
                      onPointerLeave={() => setHoveredSelectPack(null)}
                      className="card-perspective w-full h-44"
                    >
                      <div
                        className="w-full h-full chamfer-sm border border-[#111316]/15 flex flex-col items-center justify-between p-4 relative overflow-hidden transition-transform duration-200 ease-out"
                        style={{
                          backgroundColor: pack.foilColor,
                          transform: isHov
                            ? `rotateX(${isHov.rx}deg) rotateY(${isHov.ry}deg) scale3d(1.02,1.02,1)`
                            : 'rotateX(0deg) rotateY(0deg)',
                        }}
                      >
                        {/* Top Foil Crimp & Specular Sweep */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none opacity-45"
                          style={{
                            backgroundImage: `linear-gradient(${
                              115 + ((isHov?.lx ?? 50) - 50) * 0.8
                            }deg, transparent 22%, rgba(255,255,255,0.42) ${isHov?.lx ?? 50}%, transparent 78%)`,
                          }}
                        />
                        <div className="w-full h-2 border-b border-dashed border-white/35 relative z-10" />
                        <div className="flex flex-col items-center gap-2 text-white relative z-10" aria-hidden="true">
                          <span className="w-6 h-6 border border-[#FFE600]/80 rotate-45 flex items-center justify-center">
                            <span className="w-2 h-2 bg-[#FFE600]" />
                          </span>
                          <span className="w-12 h-[1px] bg-white/35" />
                        </div>
                        <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-white/80 relative z-10">
                          <span>{pack.cardCount} CARTAS</span>
                          <span>{pack.cost} M.</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-display text-lg font-semibold text-[#111316]">{pack.name}</h3>
                      <p className="text-xs text-[#525866] leading-relaxed">{pack.subtitle}</p>
                    </div>
                  </div>

                  <TacticalButton
                    type="button"
                    variant={affordable ? 'primary' : 'outline'}
                    disabled={!affordable}
                    onClick={() => beginPackRitual(pack)}
                    data-testid={`buy-pack-${pack.id}`}
                    className="w-full"
                  >
                    {affordable ? `Preparar sobre (${pack.cost})` : 'Saldo insuficiente'}
                  </TacticalButton>
                </ChamferPanel>
              );
            })}
          </div>
        </div>
      )}

      {/* STAGE 2 & 2.5: 3D WEBGL FOIL WRAPPER + INTERACTIVE TEAR + PARTICLE BURST */}
      {(stage === 'ready' || stage === 'tearing') && (
        <ChamferPanel
          variant="light"
          cut="lg"
          showMarks
          data-testid="pack-tear-stage"
          className={stageTremorActive ? 'animate-pack-tremor' : ''}
          innerClassName="p-6 md:p-10 flex flex-col items-center justify-between min-h-[590px] gap-6 relative overflow-hidden"
        >
          {/* Studio Spotlight Dim Layer during high-tier bursts (pure opacity, no backdrop-filter) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#111316] pointer-events-none transition-opacity duration-200 z-10"
            style={{ opacity: spotlightOpacity }}
          />

          <div className="w-full flex flex-wrap items-center justify-between gap-4 relative z-20 border-b border-[#DCE1E7] pb-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="w-2.5 h-2.5 bg-[#FFE600] border border-[#111316] shrink-0" aria-hidden="true" />
              <strong className={`text-sm font-display font-semibold truncate ${spotlightOpacity > 0.2 ? 'text-white' : 'text-[#111316]'}`}>
                {selectedPack.name}
              </strong>
              <div className="hidden sm:block flex-1 max-w-xs h-1.5 tactical-hatch" aria-hidden="true" />
              <DiamondPips filled={3} total={5} tone={spotlightOpacity > 0.2 ? 'light' : 'dark'} />
            </div>
            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              disabled={stage === 'tearing'}
              onClick={() => setPackFlipped((f) => !f)}
              data-testid="flip-pack-btn"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{packFlipped ? 'Ver frontal' : 'Girar sobre'}</span>
            </TacticalButton>
          </div>

          {/* 3D WebGL Booster Pack Stage (wide canvas so spin, curl & burst never clip) */}
          <div
            onPointerMove={handlePackHoverMove}
            onPointerLeave={() => {
              setPackTilt({ x: 0, y: 0 });
              handleBodyPointerUp();
            }}
            onPointerDown={handleBodyPointerDown}
            onPointerUp={handleBodyPointerUp}
            className="relative w-full max-w-[540px] h-[470px] z-20 cursor-grab active:cursor-grabbing select-none"
          >
            <Pack3DWrapperCanvas
              pack={selectedPack}
              lightLeakColor={topFinish.lightLeakColor}
              topCardEdgeColor={topFinish.edgeColor}
              rarityTier={topFinish.tier}
              tearProgress={tearProgress}
              targetTiltX={packTilt.x}
              targetTiltY={packTilt.y + packDragRotY}
              flipped={packFlipped}
              isTearingBurst={stage === 'tearing'}
              slitFlashT={burstPhase.slitFlashT}
              capFlyT={burstPhase.capFlyT}
              wrapperDropT={burstPhase.wrapperDropT}
              cardsRiseT={burstPhase.cardsRiseT}
              hitstopActive={burstPhase.hitstopActive}
              tremorIntensity={tremorIntensity}
            />

            {/* Clean Transparent Interactive Tear Hitbox aligned over 3D perforation seam */}
            {stage === 'ready' && !packFlipped && (
              <div
                onPointerDown={handleTearDown}
                onPointerMove={handleTearMove}
                onPointerUp={handleTearUp}
                onPointerCancel={handleTearUp}
                data-testid="pack-tear-strip"
                role="slider"
                aria-label="Rasgar sobre por el borde superior"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(tearProgress)}
                className="absolute top-[11%] left-1/2 -translate-x-1/2 w-[268px] h-[78px] z-30 cursor-ew-resize touch-none"
              />
            )}
          </div>

          {/* Tear Progress Bar + Accessible Action */}
          <div className="w-full max-w-xs flex flex-col items-center gap-3 relative z-20">
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex-1 h-2 tactical-ruler opacity-65" aria-hidden="true" />
              <span className="font-mono-num text-[11px] font-semibold text-[#111316]">{Math.round(tearProgress)}%</span>
            </div>
            <div className="w-full h-2 bg-[#E2E6EC] tactical-hatch overflow-hidden border border-[#CBD2D9]">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${tearProgress}%`,
                  backgroundColor: tearProgress > 18 ? topFinish.lightLeakColor : '#111316',
                }}
              />
            </div>

            <TacticalButton
              type="button"
              variant="hazard"
              disabled={stage === 'tearing'}
              onClick={completeTear}
              data-testid="tear-pack-btn"
            >
              <Scissors className="w-4 h-4" aria-hidden="true" />
              <span>{stage === 'tearing' ? 'Abriendo sobre...' : 'Rasgar sobre ahora'}</span>
            </TacticalButton>
          </div>
        </ChamferPanel>
      )}

      {/* STAGE 3: LAYERED DECK STACK + KINETIC SWIPE + RARITY REVEAL CREST */}
      {stage === 'stack' && currentTopCard && currentTopFinish && (
        <ChamferPanel
          variant="light"
          cut="lg"
          showMarks
          data-testid="pack-stack-stage"
          innerClassName="p-6 md:p-10 flex flex-col items-center gap-8 min-h-[590px] relative overflow-hidden"
        >
          <div className="w-full flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] pb-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <DiamondPips filled={stackIndex + 1} total={pendingCards.length} tone="dark" />
              <span className="font-mono-num text-xs font-semibold text-[#111316]">
                {stackIndex + 1} / {pendingCards.length}
              </span>
              <div className="hidden sm:block flex-1 max-w-xs h-1.5 tactical-hatch" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2">
              {stackIndex + 1 < pendingCards.length && (
                <TacticalButton type="button" variant="outline" size="sm" onClick={revealRemainingCards}>
                  Revelar restantes
                </TacticalButton>
              )}
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => advanceStackCard(1, 0.75)}
                data-testid="next-card-btn"
              >
                {stackIndex + 1 === pendingCards.length ? 'Finalizar apertura' : 'Deslizar siguiente'}
              </TacticalButton>
            </div>
          </div>

          <div className="relative h-[400px] w-full flex items-center justify-center">
            {/* Architectural Shockwave Ring for Rara+ Reveals */}
            {currentTopFinish.order >= 9 && (
              <div
                key={`shock-${revealPulseKey}`}
                aria-hidden="true"
                className="animate-card-shockwave absolute left-1/2 top-1/2 w-[300px] h-[410px] border-2 pointer-events-none z-0"
                style={{
                  borderColor: currentTopFinish.lightLeakColor,
                }}
              />
            )}

            {/* Physical Underlying Stack Layers (Cards 2..4 underneath) */}
            {upcomingStack
              .slice()
              .reverse()
              .map((card, revIdx) => {
                const depth = upcomingStack.length - revIdx; // 1 = immediate next
                const isNext = depth === 1;
                const peekShift = isNext ? swipePhysics.nextCardProgress : 0;
                const finish = FINISH_MAP[card.finishId];
                const baseOffsetX = depth * 7 - peekShift * 7;
                const baseOffsetY = depth * 5 - peekShift * 5;
                const baseScale = 1 - depth * 0.025 + peekShift * 0.025;

                return (
                  <div
                    key={card.instanceId}
                    aria-hidden="true"
                    className="absolute transition-transform duration-150 ease-out"
                    style={{
                      zIndex: 10 - depth,
                      transform: `translate3d(${baseOffsetX}px, ${baseOffsetY}px, 0) scale(${baseScale})`,
                    }}
                  >
                    <div
                      className="w-[260px] aspect-[63/88] rounded-[4px] border-2 bg-[#141416] flex items-center justify-end pr-2"
                      style={{
                        borderColor: isNext ? finish.edgeColor : '#27272A',
                        boxShadow: isNext ? `4px 0 18px -4px ${finish.edgeColor}` : 'none',
                      }}
                    >
                      {isNext && (
                        <span
                          className="font-mono-num text-[10px] tracking-widest uppercase [writing-mode:vertical-rl]"
                          style={{ color: finish.edgeColor }}
                        >
                          {finish.tier}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

            {/* Active Top Card in Stack */}
            <div
              key={`top-${currentTopCard.instanceId}-${revealPulseKey}`}
              onPointerDown={handleTopCardPointerDown}
              onPointerMove={handleTopCardPointerMove}
              onPointerUp={handleTopCardPointerUp}
              onPointerCancel={handleTopCardPointerUp}
              className="relative z-20 touch-none cursor-grab active:cursor-grabbing"
              style={{
                transform: `translate3d(${swipePhysics.translateX}px, ${swipePhysics.translateY}px, 0) rotate(${swipePhysics.rotateDeg}deg) scale(${swipePhysics.scale})`,
                transition: cardDragRef.current.active ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div className="animate-card-snap-enter">
                <CollectibleCard
                  card={CARD_MAP[currentTopCard.cardId]}
                  finishId={currentTopCard.finishId}
                  serial={currentTopCard.serial}
                  pulledAt={currentTopCard.pulledAt}
                  size="lg"
                  enableWebGL={true}
                  onClick={() => {
                    if (Math.abs(cardDragX) < 10) {
                      onInspectCard(currentTopCard);
                    }
                  }}
                />
              </div>
            </div>

            {/* Kinetic Outgoing Card Fling Layer */}
            {exitingFlight && (
              <div
                aria-hidden="true"
                className="absolute z-30 pointer-events-none"
                style={{
                  transform: exitingFlight.active
                    ? `translate3d(${exitingFlight.direction * 340}px, -26px, 0) rotate(${
                        exitingFlight.direction * 20
                      }deg) scale(0.92)`
                    : 'translate3d(0, 0, 0) rotate(0deg) scale(1)',
                  opacity: exitingFlight.active ? 0 : 1,
                  transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 210ms ease-out',
                }}
              >
                <CollectibleCard
                  card={CARD_MAP[exitingFlight.card.cardId]}
                  finishId={exitingFlight.card.finishId}
                  serial={exitingFlight.card.serial}
                  pulledAt={exitingFlight.card.pulledAt}
                  size="lg"
                  enableWebGL={false}
                />
              </div>
            )}
          </div>

          <div className="text-center space-y-1">
            <p className="font-display text-lg font-semibold text-[#111316]">
              {CARD_MAP[currentTopCard.cardId].title}
            </p>
            <p className="text-xs text-[#525866]">
              {currentTopFinish.name}
              <span aria-hidden="true"> · </span>
              {currentTopFinish.tier}
              <span aria-hidden="true"> · </span>
              <span className="font-mono-num text-[#111316]">{currentTopFinish.sellValue} monedas</span>
            </p>
          </div>
        </ChamferPanel>
      )}

      {/* STAGE 4: GRAND SUMMARY GALLERY BENCH */}
      {(stage === 'summary' || (stage === 'stack' && revealedCards.length > 0)) && (
        <ChamferPanel
          variant="light"
          cut="md"
          showMarks
          data-testid="pack-summary-bench"
          innerClassName="p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 bg-[#FFE600] border border-[#111316] flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-[#111316]" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold text-[#111316]">
                  {stage === 'summary' ? 'Sobre completado' : 'Cartas reveladas'}
                </h3>
              </div>
              {stage === 'summary' && bestSummaryCard && (
                <p className="text-xs text-[#525866]">
                  Mejor hallazgo: <span className="font-medium text-[#111316]">{CARD_MAP[bestSummaryCard.cardId].title}</span>{' '}
                  ({FINISH_MAP[bestSummaryCard.finishId].name})
                  <span aria-hidden="true"> · </span>
                  Valor total del sobre:{' '}
                  <span className="font-mono-num font-medium text-[#111316]">{totalPackValue} monedas</span>
                </p>
              )}
            </div>
            {stage === 'summary' && (
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setStage('select')}
                data-testid="back-to-packs-btn"
              >
                Abrir otro sobre
              </TacticalButton>
            )}
          </div>

          <div className="flex flex-wrap justify-center md:justify-start gap-5">
            {revealedCards.map((card, idx) => {
              const isBest = stage === 'summary' && bestSummaryCard?.instanceId === card.instanceId;
              return (
                <div
                  key={card.instanceId}
                  style={{ animationDelay: stage === 'summary' ? `${idx * 55}ms` : '0ms' }}
                  className={stage === 'summary' ? 'animate-bench-card-in' : ''}
                >
                  <ChamferPanel
                    variant={isBest ? 'slate' : 'light'}
                    cut="sm"
                    innerClassName={`p-2.5 space-y-2 text-center ${isBest ? 'ring-1 ring-[#111316] ring-inset' : ''}`}
                  >
                    {isBest && (
                      <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.12em] bg-[#FFE600] text-[#111316] px-2 py-0.5">
                        <span>DESTACADA</span>
                        <DiamondPips filled={3} total={3} tone="dark" />
                      </div>
                    )}
                    <CollectibleCard
                      card={CARD_MAP[card.cardId]}
                      finishId={card.finishId}
                      serial={card.serial}
                      pulledAt={card.pulledAt}
                      size="sm"
                      onClick={() => onInspectCard(card)}
                    />
                    <p className="text-xs font-medium text-[#111316]">{CARD_MAP[card.cardId].title}</p>
                    <p className="text-[11px] text-[#525866]">{FINISH_MAP[card.finishId].name}</p>
                  </ChamferPanel>
                </div>
              );
            })}
          </div>
        </ChamferPanel>
      )}
    </section>
  );
}
