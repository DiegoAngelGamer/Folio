import React, { useEffect, useMemo, useState } from 'react';
import { Clock, FastForward, Layers, Sparkles, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance, PackSpec, PackTokenDrop, RarityTier } from '../types/cards';
import type { MultiPackRollOutcome } from '../utils/gameLogic';
import { getPackMaxRaritySummary, getPackRarityGlow } from '../utils/packPhysics';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';

interface MultiPackBurstProps {
  pack: PackSpec;
  outcome: MultiPackRollOutcome;
  onComplete: () => void;
}

const FAN_PACK_INDICES = Array.from({ length: 5 }, (_, i) => i);
const BURST_SHARDS = Array.from({ length: 28 }, (_, i) => {
  const angleDeg = (360 / 28) * i + (i % 2 === 0 ? 5 : -5);
  const rad = (angleDeg * Math.PI) / 180;
  const dist = 140 + (i % 4) * 75;
  return {
    id: i,
    tx: Math.round(Math.cos(rad) * dist),
    ty: Math.round(Math.sin(rad) * dist),
    rot: angleDeg + 90,
    delay: (i % 7) * 28,
    size: i % 3 === 0 ? 11 : 7,
  };
});

/**
 * Rapid 5-pack choreographed detonation:
 * 1) 5 foil packs snap into a kinetic fan around a glowing rarity core.
 * 2) Domino tear cascade rips through all 5 packs (live 1/5 → 5/5 counter).
 * 3) Chromatic blast tuned to the highest finish pulled in the entire batch.
 */
export function MultiPackBurstStage({ pack, outcome, onComplete }: MultiPackBurstProps) {
  const [rippedCount, setRippedCount] = useState(0);
  const [detonating, setDetonating] = useState(false);

  const summary = useMemo(() => getPackMaxRaritySummary(outcome.allCards), [outcome.allCards]);
  const glow = useMemo(
    () => getPackRarityGlow(summary.maxTier, summary.hasLenticular),
    [summary]
  );

  useEffect(() => {
    const timers: number[] = [];
    const startDelay = 280;
    const perPackMs = 95;

    for (let i = 0; i < outcome.count; i++) {
      const t = window.setTimeout(() => {
        setRippedCount(i + 1);
        soundEngine.playFoilTear();
      }, startDelay + i * perPackMs);
      timers.push(t);
    }

    const blastAt = startDelay + outcome.count * perPackMs + 90;
    timers.push(
      window.setTimeout(() => {
        setDetonating(true);
        soundEngine.playSnapImpact(summary.maxTier);
        if (summary.hasLenticular) {
          soundEngine.playLenticularGrandReveal();
        } else {
          soundEngine.playRarityChime(summary.maxTier);
        }
      }, blastAt)
    );

    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, blastAt + 470)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [outcome.count, summary.maxTier, summary.hasLenticular, onComplete]);

  return (
    <div
      data-testid="multi-pack-burst-stage"
      className="relative w-full min-h-[70vh] flex flex-col items-center justify-center overflow-hidden px-4 py-10 select-none"
    >
      {/* Dynamic rarity radial backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: detonating ? 1 : 0.45 + (rippedCount / Math.max(1, outcome.count)) * 0.4,
          background: glow.isPrismatic
            ? 'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.75) 0%, rgba(56,189,248,0.45) 22%, rgba(236,72,153,0.34) 44%, rgba(253,224,71,0.22) 60%, transparent 78%)'
            : `radial-gradient(circle at 50% 48%, rgba(255,255,255,0.55) 0%, ${glow.primaryHex}66 24%, ${glow.secondaryHex}30 48%, transparent 75%)`,
        }}
      />

      {/* Skip affordance for rapid power-openers */}
      <button
        type="button"
        onClick={onComplete}
        data-testid="skip-multi-pack-btn"
        className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-[#111316]/85 border border-white/25 text-xs font-mono-num text-white hover:border-[#FFE600] hover:text-[#FFE600] cursor-pointer transition-colors"
      >
        <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Saltar</span>
      </button>

      {/* Center Core + 10-Pack Fan */}
      <div className="relative w-full max-w-xl h-[320px] sm:h-[360px] flex items-center justify-center">
        {/* Expanding Shockwave Rings on Detonation */}
        {detonating &&
          [0, 95, 195].map((delayMs, idx) => (
            <div
              key={idx}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 w-48 h-48 rounded-full border-2 animate-multi-pack-ring"
              style={{
                borderColor: idx === 1 ? glow.secondaryHex : glow.primaryHex,
                animationDelay: `${delayMs}ms`,
              }}
            />
          ))}

        {/* Radial diamond shards blasting outward */}
        {detonating &&
          BURST_SHARDS.map((shard) => (
            <span
              key={shard.id}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 animate-multi-pack-shard"
              style={
                {
                  width: `${shard.size}px`,
                  height: `${shard.size}px`,
                  backgroundColor:
                    shard.id % 3 === 0
                      ? '#FFFFFF'
                      : shard.id % 2 === 0
                      ? glow.primaryHex
                      : glow.secondaryHex,
                  '--shard-x': `${shard.tx}px`,
                  '--shard-y': `${shard.ty}px`,
                  '--shard-rot': `${shard.rot}deg`,
                  animationDelay: `${shard.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}

        {/* 5 Foil Pack Silhouettes fanning & ripping sequentially */}
        {FAN_PACK_INDICES.slice(0, outcome.count).map((idx) => {
          const mid = (outcome.count - 1) / 2;
          const rel = idx - mid;
          const angle = rel * 16;
          const offsetX = rel * 44;
          const offsetY = Math.abs(rel) * 10;
          const isRipped = idx < rippedCount;

          return (
            <div
              key={idx}
              aria-hidden="true"
              className={`absolute left-1/2 top-1/2 w-[78px] sm:w-[96px] h-[118px] sm:h-[144px] chamfer-sm border transition-all duration-200 will-change-transform ${
                detonating
                  ? 'opacity-0 scale-125'
                  : isRipped
                  ? 'opacity-0 -translate-y-24 scale-110'
                  : 'opacity-100'
              }`}
              style={{
                zIndex: outcome.count - Math.abs(Math.round(rel)),
                backgroundColor: pack.foilColor,
                borderColor: isRipped ? '#FFFFFF' : pack.accentHex,
                boxShadow: isRipped
                  ? `0 0 28px ${glow.primaryHex}`
                  : '0 14px 28px -12px rgba(0,0,0,0.75)',
                transform: detonating
                  ? `translate(calc(-50% + ${offsetX * 2.4}px), calc(-50% - 140px)) rotate(${angle * 1.9}deg) scale(1.25)`
                  : isRipped
                  ? `translate(calc(-50% + ${offsetX * 1.35}px), calc(-50% - 108px)) rotate(${angle * 1.4}deg) scale(1.08)`
                  : `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px)) rotate(${angle}deg)`,
              }}
            >
              <div
                className="w-full h-full relative overflow-hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(130deg, rgba(255,255,255,0.28) 0%, transparent 40%, rgba(255,255,255,0.18) 70%, transparent 100%)',
                }}
              >
                <div
                  className="absolute inset-x-0 top-3 h-[3px]"
                  style={{ backgroundColor: pack.accentHex }}
                />
                <div className="absolute inset-x-2 bottom-3 text-center font-mono-num text-[9px] font-bold tracking-widest text-white/90 uppercase truncate">
                  ×{idx + 1}
                </div>
              </div>
            </div>
          );
        })}

        {/* Central Flash Core & Live Counter */}
        <div
          className={`relative z-20 flex flex-col items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 transition-transform duration-150 ${
            detonating ? 'scale-150 bg-white border-white' : 'bg-[#111316]/90 border-[#FFE600]'
          }`}
          style={{
            boxShadow: detonating
              ? `0 0 80px ${glow.primaryHex}, 0 0 120px #FFFFFF`
              : `0 0 36px ${pack.accentHex}88`,
          }}
        >
          {!detonating ? (
            <>
              <span className="font-mono-num text-3xl sm:text-4xl font-black text-[#FFE600] leading-none">
                {rippedCount}
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-white/75 mt-1">
                / {outcome.count} sobres
              </span>
            </>
          ) : (
            <Sparkles className="w-10 h-10 text-[#111316]" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Caption */}
      <div className="relative z-20 text-center space-y-1 mt-4">
        <p className="font-mono-num text-xs font-bold uppercase tracking-[0.2em] text-[#FFE600]">
          {detonating ? `¡${outcome.allCards.length} cartas reveladas!` : `Ráfaga ×${outcome.count} · ${pack.name}`}
        </p>
        <p className="text-xs text-[#CBD2D9]">
          Mejor rareza detectada:{' '}
          <strong className="text-white" style={{ color: glow.primaryHex }}>
            {summary.hasLenticular ? 'Lenticular Prismática' : glow.label}
          </strong>
        </p>
      </div>
    </div>
  );
}

interface MultiPackSummaryGridProps {
  pack: PackSpec;
  outcome: MultiPackRollOutcome;
  coins: number;
  effectiveUnitCost: number;
  canAffordTenMore: boolean;
  canAffordOneMore: boolean;
  cooldownRemainingSec?: number;
  isSantaEventActive: boolean;
  isGoldenEventActive: boolean;
  onOpenTenMore: () => void;
  onOpenOneMore: () => void;
  onBackToSelect: () => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onClaimTokenPreview?: (token: PackTokenDrop) => void;
}

const HIGHLIGHT_TIERS = new Set<RarityTier>(['Rara', 'Ultra Rara', 'Mítica']);

/**
 * Balanced full-width reveal bench designed to display all 25 cards cleanly
 * in a symmetric 5×5 wall on desktop/tablet and 3 cols on mobile.
 */
export function MultiPackSummaryGrid({
  pack,
  outcome,
  coins,
  effectiveUnitCost,
  canAffordTenMore,
  canAffordOneMore,
  cooldownRemainingSec = 0,
  isSantaEventActive,
  isGoldenEventActive,
  onOpenTenMore,
  onOpenOneMore,
  onBackToSelect,
  onInspectCard,
  onClaimTokenPreview,
}: MultiPackSummaryGridProps) {
  const [sortMode, setSortMode] = useState<'rarity' | 'order'>('rarity');
  const [highlightsOnly, setHighlightsOnly] = useState(false);

  const displayedCards = useMemo(() => {
    const base = highlightsOnly
      ? outcome.allCards.filter((c) => {
          const fin = FINISH_MAP[c.finishId];
          const def = CARD_MAP[c.cardId];
          return HIGHLIGHT_TIERS.has(fin.tier) || def?.defaultFinishId === c.finishId || c.finishId === 'lenticular';
        })
      : outcome.allCards;

    if (sortMode === 'rarity') {
      return [...base].sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order);
    }
    return base;
  }, [outcome.allCards, sortMode, highlightsOnly]);

  const highlightCount = useMemo(
    () =>
      outcome.allCards.filter((c) => {
        const fin = FINISH_MAP[c.finishId];
        const def = CARD_MAP[c.cardId];
        return HIGHLIGHT_TIERS.has(fin.tier) || def?.defaultFinishId === c.finishId || c.finishId === 'lenticular';
      }).length,
    [outcome.allCards]
  );

  const batchCost = effectiveUnitCost * outcome.count;
  const isOnCooldown = cooldownRemainingSec > 0;

  return (
    <div
      data-testid="multi-pack-summary"
      className="w-full space-y-3 sm:space-y-4 animate-tactical-enter"
    >
      {/* Compact Command Header */}
      <ChamferPanel
        variant="dark"
        cut="md"
        showMarks
        innerClassName="p-3.5 sm:px-5 sm:py-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-6 h-6 bg-[#FFE600] text-[#111316] flex items-center justify-center shrink-0">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base sm:text-xl font-bold text-white truncate">
                Apertura ×{outcome.count} · {pack.name}
              </h2>
              <DiamondPips filled={Math.min(5, Math.max(1, Math.ceil(highlightCount / 2)))} total={5} tone="light" />
            </div>
            <p className="text-[11px] sm:text-xs text-[#CBD2D9] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                <strong className="font-mono-num text-white">{outcome.allCards.length}</strong> cartas
              </span>
              {outcome.bestCard && CARD_MAP[outcome.bestCard.cardId] && (
                <>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span>
                    Top:{' '}
                    <strong className="text-[#FFE600]">
                      {CARD_MAP[outcome.bestCard.cardId].title}
                    </strong>{' '}
                    ({FINISH_MAP[outcome.bestCard.finishId].name})
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-white/30">·</span>
              <span>
                Valor: <strong className="font-mono-num text-white">{outcome.totalValue} m.</strong>
              </span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span>
                Saldo: <strong className="font-mono-num text-[#FFE600]">{coins} m.</strong>
              </span>
              {outcome.totalRefundCoins > 0 && (
                <>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="font-mono-num font-bold text-[#6EE7B7]">
                    TOKEN +{outcome.totalRefundCoins} m.
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <TacticalButton
              type="button"
              variant={canAffordTenMore && !isOnCooldown ? 'hazard' : 'outline'}
              size="sm"
              disabled={!canAffordTenMore || isOnCooldown}
              onClick={onOpenTenMore}
              data-testid="multi-open-again-5x-btn"
              className="flex-1 sm:flex-none"
            >
              {isOnCooldown ? (
                <>
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-mono-num">Espera {cooldownRemainingSec}s</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isSantaEventActive
                      ? `Abrir ×${outcome.count} GRATIS`
                      : `Abrir ×${outcome.count} (${batchCost})`}
                  </span>
                </>
              )}
            </TacticalButton>
            <TacticalButton
              type="button"
              variant="primary"
              size="sm"
              disabled={!canAffordOneMore || isOnCooldown}
              onClick={onOpenOneMore}
              data-testid="multi-open-single-btn"
              className="flex-1 sm:flex-none"
            >
              {isOnCooldown ? (
                <>
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-mono-num">Espera {cooldownRemainingSec}s</span>
                </>
              ) : (
                <>
                  <span>Abrir 1</span>
                  <span className="hidden sm:inline-flex items-center px-1 py-0 text-[10px] font-mono-num border border-current/40 opacity-80 leading-tight">
                    P
                  </span>
                </>
              )}
            </TacticalButton>
            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onBackToSelect}
              data-testid="multi-back-to-packs-btn"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver</span>
            </TacticalButton>
          </div>
        </div>

        {/* Sort & Highlight Controls + Token Drops */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setSortMode('rarity');
              }}
              className={`min-h-[36px] sm:min-h-[30px] px-2.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
                sortMode === 'rarity'
                  ? 'bg-[#FFE600] text-[#111316] border-[#FFE600] font-bold'
                  : 'bg-[#171B24] text-[#CBD2D9] border-white/20 hover:border-[#FFE600]'
              }`}
            >
              Por rareza
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setSortMode('order');
              }}
              className={`min-h-[36px] sm:min-h-[30px] px-2.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
                sortMode === 'order'
                  ? 'bg-[#FFE600] text-[#111316] border-[#FFE600] font-bold'
                  : 'bg-[#171B24] text-[#CBD2D9] border-white/20 hover:border-[#FFE600]'
              }`}
            >
              Orden tirada
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('toggle');
                setHighlightsOnly((v) => !v);
              }}
              data-testid="multi-highlights-toggle"
              className={`min-h-[36px] sm:min-h-[30px] px-2.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
                highlightsOnly
                  ? 'bg-[#064E3B] text-[#FDE68A] border-[#10B981] font-bold'
                  : 'bg-[#171B24] text-[#CBD2D9] border-white/20 hover:border-[#10B981]'
              }`}
            >
              {highlightsOnly ? `Destacadas (${highlightCount})` : `Filtrar destacadas (${highlightCount})`}
            </button>
          </div>

          {outcome.tokenDrops.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {outcome.tokenDrops.map((tok) => (
                <button
                  key={tok.id}
                  type="button"
                  onClick={() => onClaimTokenPreview?.(tok)}
                  className="min-h-[34px] px-2.5 text-[11px] font-mono-num font-bold bg-[#FEF3C7] text-[#78350F] border border-[#F59E0B] cursor-pointer hover:bg-[#FFE600]"
                >
                  ★ {tok.tokenKind === 'christmas' ? 'Christmas TOKEN' : 'Pirate TOKEN'} (+{tok.refundCoins}m)
                </button>
              ))}
            </div>
          )}
        </div>
      </ChamferPanel>

      {/* Full-fill responsive 25-card wall (5×5 on sm+) */}
      {displayedCards.length === 0 ? (
        <ChamferPanel variant="slate" cut="md" innerClassName="p-8 text-center">
          <p className="text-sm text-[#525866] dark:text-[#94A3B8]">
            Ninguna carta de esta tirada coincide con el filtro de destacadas.
          </p>
        </ChamferPanel>
      ) : (
        <div
          data-testid="multi-pack-card-grid"
          className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-2.5 w-full"
        >
          {displayedCards.map((card, idx) => {
            const def = CARD_MAP[card.cardId];
            if (!def) return null;
            const fin = FINISH_MAP[card.finishId];
            const isOptimal = def.defaultFinishId === card.finishId;
            const isTopHit = fin.tier === 'Mítica' || card.finishId === 'lenticular';
            const isEpic = fin.tier === 'Ultra Rara';
            const isRare = fin.tier === 'Rara';

            return (
              <div
                key={card.instanceId}
                style={{ animationDelay: `${Math.min(idx * 16, 480)}ms` }}
                className={`animate-multi-pack-card-in flex flex-col gap-1 p-1 sm:p-1.5 border transition-transform duration-150 hover:scale-[1.04] hover:z-20 cursor-pointer ${
                  isTopHit
                    ? 'bg-[#1D1206] border-[#FACC15] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : isEpic
                    ? 'bg-[#1A1026] border-[#C084FC]/90 shadow-[0_0_12px_rgba(192,132,252,0.3)]'
                    : isRare
                    ? 'bg-[#0C1D2E] border-[#38BDF8]/80'
                    : 'bg-white dark:bg-[#161A22] border-[#CBD2D9] dark:border-[#2E3644]'
                }`}
                onClick={() => onInspectCard(card)}
              >
                <div className="w-full">
                  <CollectibleCard
                    card={def}
                    finishId={card.finishId}
                    serial={card.serial}
                    pulledAt={card.pulledAt}
                    fluidSize
                    enableWebGL={false}
                    interactiveTilt={false}
                  />
                </div>
                <div className="px-0.5 min-w-0 leading-tight">
                  <p
                    className={`text-[10px] sm:text-[10.5px] font-semibold truncate ${
                      isTopHit || isEpic || isRare
                        ? 'text-white'
                        : 'text-[#111316] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {isOptimal ? '★ ' : ''}
                    {def.title}
                  </p>
                  <p
                    className={`text-[9.5px] font-mono-num truncate ${
                      isTopHit
                        ? 'text-[#FDE047]'
                        : isEpic
                        ? 'text-[#E9D5FF]'
                        : isRare
                        ? 'text-[#7DD3FC]'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {fin.name}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
