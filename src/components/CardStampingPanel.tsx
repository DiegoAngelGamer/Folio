import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Heart,
  HelpCircle,
  Ribbon,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type {
  FinishId,
  FriendshipSealId,
  OwnedCardInstance,
  PlayerProfileState,
} from '../types/cards';
import {
  FRIENDSHIP_SEAL_MAP,
  FRIENDSHIP_SEALS,
  getTotalFriendshipSeals,
  type FriendshipSealDef,
} from '../utils/friendshipHubLogic';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { soundEngine } from '../utils/soundEngine';
import { CardSearchInput } from './CardSearchInput';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, TacticalButton } from './TacticalUI';

interface CardStampingPanelProps {
  ownedCards: OwnedCardInstance[];
  profile: PlayerProfileState;
  lockedIds: Set<string>;
  onStampCardWithSeal: (instanceId: string, sealId: FriendshipSealId) => boolean;
  onInspectCard: (card: OwnedCardInstance) => void;
}

type StampPhase = 'idle' | 'stamping' | 'revealed';

const STAMP_BURST_PARTICLES = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = 95 + (idx % 3) * 32;
  return {
    id: idx,
    x: `${Math.round(Math.cos(angle) * dist)}px`,
    y: `${Math.round(Math.sin(angle) * dist)}px`,
    rot: `${Math.round((idx % 2 === 0 ? 1 : -1) * (110 + (idx % 4) * 35))}deg`,
    delay: `${(idx % 5) * 35}ms`,
    scale: idx % 3 === 0 ? 1 : 0.72,
  };
});

function SealSymbolIcon({
  symbol,
  className = 'w-5 h-5',
}: {
  symbol: FriendshipSealDef['symbol'];
  className?: string;
}) {
  switch (symbol) {
    case 'heart':
      return <Heart className={`${className} fill-current`} aria-hidden="true" />;
    case 'ribbon':
      return <Ribbon className={className} aria-hidden="true" />;
    case 'petal':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2.5C9.4 5.8 7 8.4 7 12.2c0 2.9 1.6 5.2 4.1 6.3l.9-2.1.9 2.1c2.5-1.1 4.1-3.4 4.1-6.3 0-3.8-2.4-6.4-5-9.7z" />
        </svg>
      );
    case 'star':
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

export function CardStampingPanel({
  ownedCards,
  profile,
  lockedIds,
  onStampCardWithSeal,
  onInspectCard,
}: CardStampingPanelProps) {
  const sealCounts = profile.friendshipSeals ?? {};
  const totalSeals = getTotalFriendshipSeals(sealCounts);

  const [selectedSealId, setSelectedSealId] = useState<FriendshipSealId>(() => {
    const owned = FRIENDSHIP_SEALS.find((s) => (sealCounts[s.id] ?? 0) > 0);
    return owned?.id ?? 'sello-corazon';
  });
  const [search, setSearch] = useState('');
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');
  const [phase, setPhase] = useState<StampPhase>('idle');
  const [rippleActive, setRippleActive] = useState(false);
  const [livePreviewFinish, setLivePreviewFinish] = useState<FinishId | null>(null);
  const [stampedResult, setStampedResult] = useState<{
    instanceId: string;
    cardId: string;
    serial: number;
    prevFinishId: FinishId;
    nextFinishId: FinishId;
    sealName: string;
  } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const selectedSeal = FRIENDSHIP_SEAL_MAP[selectedSealId];
  const selectedSealCount = Math.max(0, Math.floor(sealCounts[selectedSealId] ?? 0));
  const targetFinish = FINISH_MAP[selectedSeal.finishId];

  // Auto-switch to an available seal if current runs out while idle
  useEffect(() => {
    if (phase !== 'idle') return;
    if ((sealCounts[selectedSealId] ?? 0) > 0) return;
    const nextOwned = FRIENDSHIP_SEALS.find((s) => (sealCounts[s.id] ?? 0) > 0);
    if (nextOwned) {
      setSelectedSealId(nextOwned.id);
    }
  }, [phase, sealCounts, selectedSealId]);

  const eligibleCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(search);
    const q = parsed.textQuery.toLowerCase();
    return [...ownedCards]
      .filter((c) => {
        const def = CARD_MAP[c.cardId];
        if (!def || def.isPrivateGift) return false;
        if (c.finishId === selectedSeal.finishId) return false;
        if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) {
          return false;
        }
        if (!q) return true;
        const fin = FINISH_MAP[c.finishId];
        return (
          def.title.toLowerCase().includes(q) ||
          def.series.toLowerCase().includes(q) ||
          (fin?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        // Put lower finishes first so players naturally avoid overwriting top chases
        const orderA = FINISH_MAP[a.finishId]?.order ?? 0;
        const orderB = FINISH_MAP[b.finishId]?.order ?? 0;
        if (orderA !== orderB) return orderA - orderB;
        const timeA = Date.parse(a.pulledAt || '') || 0;
        const timeB = Date.parse(b.pulledAt || '') || 0;
        return timeB - timeA;
      });
  }, [ownedCards, search, selectedSeal.finishId]);

  const activeCard = useMemo(() => {
    if (stampedResult && phase !== 'idle') {
      return (
        ownedCards.find((c) => c.instanceId === stampedResult.instanceId) ?? {
          instanceId: stampedResult.instanceId,
          cardId: stampedResult.cardId,
          finishId: livePreviewFinish ?? stampedResult.nextFinishId,
          serial: stampedResult.serial,
          pulledAt: new Date().toISOString(),
        }
      );
    }
    return (
      eligibleCards.find((c) => c.instanceId === selectedInstanceId) ??
      eligibleCards[0] ??
      null
    );
  }, [eligibleCards, livePreviewFinish, ownedCards, phase, selectedInstanceId, stampedResult]);

  const activeDef = activeCard ? CARD_MAP[activeCard.cardId] : null;
  const activePrevFinishId =
    stampedResult && phase !== 'idle'
      ? stampedResult.prevFinishId
      : activeCard?.finishId ?? 'matte';
  const activePrevFinish = FINISH_MAP[activePrevFinishId];
  const isHighTierWarning = Boolean(
    activeCard &&
      phase === 'idle' &&
      (FINISH_MAP[activeCard.finishId]?.tier === 'Mítica' ||
        FINISH_MAP[activeCard.finishId]?.isSecret ||
        activeCard.finishId === 'lenticular')
  );
  const isPinnedOrDeployed = Boolean(
    activeCard && phase === 'idle' && lockedIds.has(activeCard.instanceId)
  );

  const displayedFinishId: FinishId =
    livePreviewFinish ?? activeCard?.finishId ?? 'matte';

  const handleSelectSeal = (sealId: FriendshipSealId) => {
    if (phase === 'stamping') return;
    clearTimers();
    setSelectedSealId(sealId);
    setPhase('idle');
    setRippleActive(false);
    setLivePreviewFinish(null);
    setStampedResult(null);
    soundEngine.playCardSnap();
  };

  const handleSelectCard = (instanceId: string) => {
    if (phase === 'stamping') return;
    clearTimers();
    setSelectedInstanceId(instanceId);
    setPhase('idle');
    setRippleActive(false);
    setLivePreviewFinish(null);
    setStampedResult(null);
    soundEngine.playCardSnap();
  };

  const handleExecuteStamp = () => {
    if (!activeCard || !activeDef || selectedSealCount <= 0 || phase === 'stamping') return;
    clearTimers();

    const instanceId = activeCard.instanceId;
    const prevFinishId = activeCard.finishId;
    const nextFinishId = selectedSeal.finishId;
    const snapshot = {
      instanceId,
      cardId: activeCard.cardId,
      serial: activeCard.serial,
      prevFinishId,
      nextFinishId,
      sealName: selectedSeal.name,
    };

    setStampedResult(snapshot);
    setLivePreviewFinish(prevFinishId);
    setRippleActive(false);
    setPhase('stamping');

    // Stage 1: Stamp hits card surface (~430ms) -> impact chime + concentric waves
    const tImpact = window.setTimeout(() => {
      setRippleActive(true);
      soundEngine.playCardSnap();
      soundEngine.playRarityChime(selectedSeal.rarity);
    }, 430);

    // Stage 2: As luminous wave sweeps across card (~590ms), swap finish LIVE!
    const tLiveSwap = window.setTimeout(() => {
      setLivePreviewFinish(nextFinishId);
    }, 590);

    // Stage 3: Commit state change & reveal transformed card (~1450ms)
    const tCommit = window.setTimeout(() => {
      const ok = onStampCardWithSeal(instanceId, selectedSeal.id);
      if (ok) {
        setPhase('revealed');
      } else {
        setPhase('idle');
        setLivePreviewFinish(null);
        setStampedResult(null);
      }
      setRippleActive(false);
    }, 1450);

    timersRef.current = [tImpact, tLiveSwap, tCommit];
  };

  const handleResetAfterReveal = () => {
    clearTimers();
    setPhase('idle');
    setRippleActive(false);
    setLivePreviewFinish(null);
    setStampedResult(null);
    setSelectedInstanceId('');
  };

  return (
    <div className="space-y-5" data-testid="card-stamping-panel">
      {/* Header + Dedicated Help Button ONLY for Sellado de cartas */}
      <ChamferPanel
        variant="dark"
        cut="md"
        showMarks
        innerClassName="p-4 sm:p-5 bg-gradient-to-r from-[#231020] via-[#171224] to-[#101926] border border-rose-400/40 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border border-white/35 shadow-lg"
            style={{
              background: `radial-gradient(circle at 35% 30%, ${selectedSeal.glowHex}, ${selectedSeal.waxTo} 42%, ${selectedSeal.waxFrom})`,
            }}
          >
            <Stamp className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-white flex flex-wrap items-center gap-2">
              <span>Sellado de cartas</span>
              <span className="px-2 py-0.5 text-[11px] font-mono-num bg-[#FFE600] text-[#111316] font-bold">
                {totalSeals} sello{totalSeals === 1 ? '' : 's'}
              </span>
            </h3>
            <p className="text-xs text-rose-100/80">
              Estampa un sello de amistad para sustituir el acabado previo por uno exclusivo con la rareza del sello.
            </p>
          </div>
        </div>

        <TacticalButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setHelpOpen(true)}
          data-testid="help-btn-stamping"
          className="border-white/30 text-white hover:bg-white/10"
        >
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ayuda · Sellado</span>
        </TacticalButton>
      </ChamferPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Seal Selector & Card Picker */}
        <div className="lg:col-span-7 space-y-5 order-2 lg:order-1">
          {/* 1. Seal Picker */}
          <ChamferPanel variant="light" cut="md" innerClassName="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
              <span className="text-xs font-mono-num uppercase tracking-[0.08em] font-bold text-[#3F4652] dark:text-[#CBD2D9]">
                1 · Elige tu sello de amistad
              </span>
              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Se ganan en misiones de amistad
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FRIENDSHIP_SEALS.map((seal) => {
                const qty = Math.max(0, Math.floor(sealCounts[seal.id] ?? 0));
                const finish = FINISH_MAP[seal.finishId];
                const isSelected = seal.id === selectedSealId;
                return (
                  <button
                    key={seal.id}
                    type="button"
                    disabled={phase === 'stamping'}
                    onClick={() => handleSelectSeal(seal.id)}
                    data-testid={`select-seal-${seal.id}`}
                    className={`chamfer-sm p-3 border text-left transition-all cursor-pointer flex flex-col gap-2 disabled:opacity-60 ${
                      isSelected
                        ? 'bg-[#111316] text-white border-[#FFE600] ring-1 ring-[#FFE600]'
                        : qty > 0
                        ? 'bg-white dark:bg-[#151B27] border-[#CBD2D9] dark:border-[#2E3644] hover:border-[#E11D48] text-[#111316] dark:text-white'
                        : 'bg-[#F1F5F9] dark:bg-[#10141D] border-[#DCE2EA] dark:border-[#232A38] text-[#64748B] dark:text-[#64748B]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center border border-white/40 shadow-md shrink-0 ${
                          qty === 0 ? 'grayscale opacity-55' : ''
                        }`}
                        style={{
                          background: `radial-gradient(circle at 35% 30%, ${seal.glowHex}, ${seal.waxTo} 42%, ${seal.waxFrom})`,
                        }}
                      >
                        <SealSymbolIcon symbol={seal.symbol} className="w-4 h-4 text-white" />
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold ${
                          qty > 0
                            ? isSelected
                              ? 'bg-[#FFE600] text-[#111316]'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-black/10 dark:bg-white/10 text-[#64748B]'
                        }`}
                      >
                        ×{qty}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-display font-bold truncate">{seal.name}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-white/80' : 'text-[#525866] dark:text-[#94A3B8]'
                        }`}
                      >
                        {finish.name}
                      </div>
                      <div
                        className="text-[10px] font-mono-num font-bold"
                        style={{ color: isSelected ? seal.glowHex : seal.accentHex }}
                      >
                        {seal.rarity}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </ChamferPanel>

          {/* 2. Card Picker */}
          <ChamferPanel variant="light" cut="md" innerClassName="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
              <span className="text-xs font-mono-num uppercase tracking-[0.08em] font-bold text-[#3F4652] dark:text-[#CBD2D9]">
                2 · Selecciona la carta a sellar ({eligibleCards.length})
              </span>
              <span className="text-[11px] text-[#B45309] dark:text-[#FCD34D] font-medium">
                Quita el acabado previo
              </span>
            </div>

            <CardSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar carta, acabado o escribe Serie:..."
            />

            {eligibleCards.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD2D9] dark:border-[#2E3644] chamfer-sm">
                No hay cartas disponibles con este filtro o todas ya tienen «{targetFinish.name}».
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[340px] overflow-y-auto tactical-scroll pr-1">
                {eligibleCards.slice(0, 120).map((card) => {
                  const def = CARD_MAP[card.cardId];
                  const fin = FINISH_MAP[card.finishId];
                  const isPicked = activeCard?.instanceId === card.instanceId && phase === 'idle';
                  const isLocked = lockedIds.has(card.instanceId);
                  return (
                    <button
                      key={card.instanceId}
                      type="button"
                      disabled={phase === 'stamping'}
                      onClick={() => handleSelectCard(card.instanceId)}
                      data-testid={`stamp-card-opt-${card.instanceId}`}
                      className={`p-1.5 chamfer-sm border text-left transition-all cursor-pointer flex flex-col gap-1 disabled:opacity-60 ${
                        isPicked
                          ? 'border-[#FFE600] bg-[#111316] text-white ring-1 ring-[#FFE600]'
                          : 'border-[#DCE2EA] dark:border-[#283244] bg-white dark:bg-[#151B27] hover:border-[#F43F5E]/70 text-[#111316] dark:text-white'
                      }`}
                    >
                      <div className="relative aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#151B27]">
                        {def.imageUrl ? (
                          <img
                            src={def.imageUrl}
                            alt={def.title}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                            loading="lazy"
                          />
                        ) : null}
                        {isLocked && (
                          <span
                            className="absolute top-1 right-1 px-1 py-0.5 text-[8px] font-mono-num font-bold bg-black/75 text-[#FFE600]"
                            title="En vitrina, álbum o expedición"
                          >
                            EN USO
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-display font-bold truncate leading-tight">
                          {def.title}
                        </div>
                        <div
                          className={`text-[9px] truncate flex items-center gap-1 ${
                            isPicked ? 'text-white/75' : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: fin.edgeColor }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{fin.name}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </ChamferPanel>
        </div>

        {/* RIGHT COLUMN: Live Stamp Stage */}
        <div className="lg:col-span-5 order-1 lg:order-2">
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            innerClassName="relative p-5 sm:p-6 overflow-hidden flex flex-col items-center gap-4 min-h-[470px] justify-between"
            style={
              {
                background: `radial-gradient(circle at 50% 38%, ${selectedSeal.waxFrom}44 0%, #12151E 58%, #0B0E14 100%)`,
              } as CSSProperties
            }
          >
            {/* Ambient decorative corners */}
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono-num z-10">
              <span className="text-white/70 uppercase tracking-[0.1em]">
                Mesa de sellado
              </span>
              <span
                className="px-2 py-0.5 font-bold"
                style={{
                  backgroundColor: `${selectedSeal.accentHex}33`,
                  color: selectedSeal.glowHex,
                  border: `1px solid ${selectedSeal.accentHex}77`,
                }}
              >
                {selectedSeal.name} · {selectedSeal.rarity}
              </span>
            </div>

            {/* Interactive Card + Stamp Animation Arena */}
            <div className="relative flex items-center justify-center w-full py-5 z-10">
              {/* Ripple rings radiating behind/over the card on impact */}
              {rippleActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                  {[0, 140, 280].map((delayMs, idx) => (
                    <span
                      key={delayMs}
                      className="animate-stamp-ripple absolute w-48 h-48 rounded-full"
                      style={
                        {
                          '--ripple-delay': `${delayMs}ms`,
                          border: `${idx === 0 ? 4 : idx === 1 ? 3 : 2}px solid ${
                            idx % 2 === 0 ? selectedSeal.glowHex : selectedSeal.accentHex
                          }`,
                          boxShadow: `0 0 28px ${selectedSeal.accentHex}, inset 0 0 18px ${selectedSeal.glowHex}`,
                        } as CSSProperties
                      }
                    />
                  ))}

                  {/* Burst symbols */}
                  {STAMP_BURST_PARTICLES.map((p) => (
                    <span
                      key={p.id}
                      className="animate-stamp-sparkle absolute left-1/2 top-1/2"
                      style={
                        {
                          '--sp-x': p.x,
                          '--sp-y': p.y,
                          '--sp-rot': p.rot,
                          '--sp-delay': p.delay,
                          color: p.id % 2 === 0 ? selectedSeal.glowHex : selectedSeal.accentHex,
                          filter: `drop-shadow(0 0 8px ${selectedSeal.accentHex})`,
                        } as CSSProperties
                      }
                    >
                      <SealSymbolIcon
                        symbol={selectedSeal.symbol}
                        className={p.scale > 0.9 ? 'w-5 h-5' : 'w-3.5 h-3.5'}
                      />
                    </span>
                  ))}
                </div>
              )}

              {/* The Card Itself */}
              {activeCard && activeDef ? (
                <div
                  key={`${activeCard.instanceId}-${phase === 'stamping' ? 'run' : 'rest'}`}
                  className={`relative w-[220px] sm:w-[244px] ${
                    phase === 'stamping' ? 'animate-stamp-impact' : ''
                  }`}
                >
                  <CollectibleCard
                    card={activeDef}
                    finishId={displayedFinishId}
                    serial={activeCard.serial}
                    interactiveTilt={phase !== 'stamping'}
                    fluidSize
                    size="md"
                  />

                  {/* Glowing sweep wave crossing card surface right as finish transforms */}
                  {rippleActive && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[6px] z-20">
                      <div
                        className="animate-stamp-sweep absolute inset-y-0 left-0 w-2/3"
                        style={{
                          background: `linear-gradient(90deg, transparent 0%, ${selectedSeal.glowHex}cc 45%, #FFFFFFee 52%, ${selectedSeal.accentHex}aa 65%, transparent 100%)`,
                          mixBlendMode: 'screen',
                        }}
                      />
                    </div>
                  )}

                  {/* Wax Seal Stamp slamming onto the card center */}
                  {phase === 'stamping' && (
                    <div
                      aria-hidden="true"
                      className="animate-stamp-slam pointer-events-none absolute left-1/2 top-1/2 z-40 flex items-center justify-center w-28 h-28 rounded-full border-4 border-white/80 shadow-2xl"
                      style={{
                        background: `radial-gradient(circle at 32% 28%, ${selectedSeal.glowHex} 0%, ${selectedSeal.waxTo} 38%, ${selectedSeal.waxFrom} 82%)`,
                        boxShadow: `0 0 42px ${selectedSeal.accentHex}, 0 18px 36px rgba(0,0,0,0.65), inset 0 2px 10px rgba(255,255,255,0.55)`,
                      }}
                    >
                      <div className="w-20 h-20 rounded-full border-2 border-white/60 flex items-center justify-center bg-black/15">
                        <SealSymbolIcon symbol={selectedSeal.symbol} className="w-10 h-10 text-white" />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-[220px] aspect-[2.5/3.5] border border-dashed border-white/25 chamfer-md flex flex-col items-center justify-center gap-2 text-white/60 text-xs p-5 text-center">
                  <Stamp className="w-8 h-8 opacity-60" aria-hidden="true" />
                  <span>Selecciona una carta de la lista para previsualizar el sellado.</span>
                </div>
              )}
            </div>

            {/* Before -> After Summary & Action Button */}
            <div className="w-full space-y-3 z-10">
              {activeCard && activeDef && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-black/45 border border-white/15 chamfer-sm text-[11px]">
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase tracking-[0.08em] text-white/55 font-mono-num">
                      {phase === 'revealed' ? 'Anterior' : 'Se quitará'}
                    </div>
                    <div className="font-semibold text-white/85 truncate line-through decoration-rose-400/80">
                      {activePrevFinish.name}
                    </div>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 shrink-0"
                    style={{ color: selectedSeal.glowHex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-right">
                    <div className="text-[9px] uppercase tracking-[0.08em] font-mono-num" style={{ color: selectedSeal.glowHex }}>
                      Nuevo acabado
                    </div>
                    <div className="font-bold text-white truncate">
                      {targetFinish.name} ({selectedSeal.rarity})
                    </div>
                  </div>
                </div>
              )}

              {(isHighTierWarning || isPinnedOrDeployed) && (
                <div className="flex items-start gap-2 px-3 py-2 bg-amber-500/15 border border-amber-400/50 chamfer-sm text-[11px] text-amber-100">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
                  <span>
                    {isHighTierWarning
                      ? `Atención: esta carta ya tiene un acabado destacado (${activePrevFinish.name}). El sellado lo reemplazará permanentemente.`
                      : 'Esta carta está en uso (vitrina, álbum o expedición). Conservará su hueco pero cambiará de acabado.'}
                  </span>
                </div>
              )}

              {phase === 'revealed' && stampedResult ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>¡Carta sellada con {targetFinish.name}!</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <TacticalButton
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-white/30 text-white hover:bg-white/10"
                      onClick={() => {
                        const updated = ownedCards.find((c) => c.instanceId === stampedResult.instanceId);
                        if (updated) onInspectCard(updated);
                      }}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Inspeccionar</span>
                    </TacticalButton>
                    <TacticalButton
                      type="button"
                      variant="hazard"
                      size="sm"
                      onClick={handleResetAfterReveal}
                    >
                      <Stamp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sellar otra</span>
                    </TacticalButton>
                  </div>
                </div>
              ) : (
                <TacticalButton
                  type="button"
                  variant="hazard"
                  className="w-full"
                  disabled={!activeCard || selectedSealCount <= 0 || phase === 'stamping'}
                  onClick={handleExecuteStamp}
                  data-testid="stamp-submit-btn"
                >
                  <Stamp className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {phase === 'stamping'
                      ? 'Estampando sello...'
                      : selectedSealCount <= 0
                      ? `Sin ${selectedSeal.name} disponibles`
                      : `Estampar ${selectedSeal.name}`}
                  </span>
                </TacticalButton>
              )}

              {selectedSealCount <= 0 && phase === 'idle' && (
                <p className="text-[10.5px] text-center text-white/65">
                  Consíguelo en <strong>Perfil → Comunidad → Misiones</strong>: {selectedSeal.sourceHint}.
                </p>
              )}
            </div>
          </ChamferPanel>
        </div>
      </div>

      {/* Dedicated Help Modal ONLY for Sellado de cartas */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stamping-help-title"
          data-testid="stamping-help-modal"
          onClick={() => setHelpOpen(false)}
        >
          <ChamferPanel
            variant="dark"
            cut="md"
            showMarks
            innerClassName="max-w-lg w-full p-5 sm:p-6 space-y-4 border border-rose-400/50 bg-[#121620] text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div className="flex items-center gap-2.5">
                <Stamp className="w-5 h-5 text-[#FFE600]" aria-hidden="true" />
                <h4 id="stamping-help-title" className="font-display text-base sm:text-lg font-bold">
                  Ayuda · Sellado de cartas
                </h4>
              </div>
              <button
                type="button"
                aria-label="Cerrar ayuda"
                onClick={() => setHelpOpen(false)}
                className="p-1 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-white/85 leading-relaxed">
              <p className="p-3 bg-rose-500/15 border border-rose-400/40 chamfer-sm">
                Cuando sellas una carta, el sello{' '}
                <strong className="text-white">QUITA por completo su acabado previo</strong> y le
                coloca el nuevo acabado exclusivo con la{' '}
                <strong className="text-[#FFE600]">rareza que el sello tenga infundida</strong>.
              </p>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-white/80">
                <li>La carta conserva su ilustración, su número de serie (#XXXX) y su sitio en el álbum o vitrina.</li>
                <li>Cada estampado consume <strong>1 sello</strong> de tu inventario.</li>
                <li>Los sellos solo se obtienen completando <strong>Misiones de amistad</strong> en tu Perfil → Comunidad.</li>
              </ul>

              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#FFE600]">
                  Sellos disponibles y rareza que infunden
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FRIENDSHIP_SEALS.map((seal) => (
                    <div
                      key={seal.id}
                      className="p-2.5 bg-white/5 border border-white/10 chamfer-sm space-y-0.5 text-[11px]"
                    >
                      <div className="font-display font-bold text-white flex items-center justify-between gap-2">
                        <span>{seal.name}</span>
                        <span style={{ color: seal.glowHex }} className="font-mono-num text-[10px]">
                          {seal.rarity}
                        </span>
                      </div>
                      <div className="text-white/75">{FINISH_MAP[seal.finishId].name}</div>
                      <div className="text-[10px] text-white/55">{seal.sourceHint}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <TacticalButton type="button" variant="hazard" size="sm" onClick={() => setHelpOpen(false)}>
                Entendido
              </TacticalButton>
            </div>
          </ChamferPanel>
        </div>
      )}
    </div>
  );
}
