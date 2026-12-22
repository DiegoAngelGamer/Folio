import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  HelpCircle,
  Layers,
  Lock,
  Play,
  Search,
  Sparkles,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { CARD_MAP } from '../data/catalog';
import {
  BALATRO_CARD_MAP,
  BIG_BLIND_ICON_URL,
  DAGLATRO_DECK_MAP,
  DAGLATRO_DECK_SPECS,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getDeckUnlockDescription,
  getUnlockedStakesForDeck,
  isDeckUnlocked,
  isStakeUnlockedForDeck,
  JOKER_SPECS,
  PLANET_MAP,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  SEAL_SPECS,
  SMALL_BLIND_ICON_URL,
  STAKE_MAP,
  STAKE_SPECS,
  VOUCHER_MAP,
  type DaglatroDeckId,
  type DaglatroMode,
  type DeckUnlockContext,
  type JokerSpec,
  type StakeId,
} from '../data/daglatroCatalog';
import { FATE_UBW_JOKER_SPECS } from '../data/fateUbwJokers';
import { HONKAI_JOKER_SPECS, HONKAI_STANDARD_JOKER_COUNT } from '../data/honkaiJokers';
import { UMAMUSUME_JOKER_SPECS } from '../data/umamusumeJokers';
import { isPrimeWarframeId, WARFRAME_JOKER_SPECS } from '../data/warframeJokers';
import {
  formatCardLabel,
  formatRankLabel,
  getActiveBossSpec,
  getAnteBaseChips,
  getBossRerollAvailability,
  getCardEnhancement,
  getCardSeal,
  getHandChipsAndMult,
  getPlayingCardEdition,
  getSuitSymbol,
  hasVoucher,
  SUITS,
  type DaglatroProfileState,
  type DaglatroRunState,
} from '../utils/daglatroEngine';
import { getLiveJokerDescription, StyledEffectText } from '../utils/daglatroJokerText';
import type { BalatroJokerRarity } from '../data/balatroCatalog';
import { CollectibleCard } from './CollectibleCard';
import { ResilientImage } from './ResilientImage';
import {
  ChamferPanel,
  DiamondPips,
  RegistrationMarks,
  TacticalButton,
  TacticalOrnamentStrip,
} from './TacticalUI';

const RARITY_STYLES: Record<BalatroJokerRarity, { badge: string; border: string }> = {
  Common: {
    badge: 'bg-[#2563EB] text-white',
    border: 'border-[#60A5FA]/50',
  },
  Uncommon: {
    badge: 'bg-[#16A34A] text-white',
    border: 'border-[#4ADE80]/55',
  },
  Rare: {
    badge: 'bg-[#DC2626] text-white',
    border: 'border-[#F87171]/60',
  },
  Legendary: {
    badge: 'bg-[#9333EA] text-[#FFE600]',
    border: 'border-[#C084FC]/70',
  },
};

export function DaglatroRunInfoModal({
  run,
  onClose,
  onRerollBoss,
}: {
  run: DaglatroRunState;
  onClose: () => void;
  onRerollBoss?: () => void;
}) {
  const [tab, setTab] = useState<'hands' | 'blinds' | 'deck' | 'vouchers'>('hands');
  const activeBoss = getActiveBossSpec({
    ante: run.ante,
    blindType: 'boss',
    anteBosses: run.anteBosses,
  });
  const baseChips = getAnteBaseChips(run.ante, run.stakeId) * (run.deckId === 'plasma' ? 2 : 1);
  const activeDeckSpec = run.deckId ? DAGLATRO_DECK_MAP[run.deckId] : DAGLATRO_DECK_MAP.standard;
  const activeStakeSpec = run.stakeId ? STAKE_MAP[run.stakeId] : STAKE_MAP.white;
  const hasBossRerollVoucher = hasVoucher(run, 'directors-cut') || hasVoucher(run, 'retcon');
  const bossRerollState = getBossRerollAvailability(run);

  const { deckCounts, stoneCards } = useMemo(() => {
    const bySuit = Object.fromEntries(SUITS.map((s) => [s, [] as typeof run.deck])) as Record<
      (typeof SUITS)[number],
      typeof run.deck
    >;
    const stones: typeof run.deck = [];
    for (const c of run.deck) {
      if (getCardEnhancement(c) === 'stone') {
        stones.push(c);
      } else {
        bySuit[c.suit].push(c);
      }
    }
    for (const s of SUITS) {
      bySuit[s].sort((a, b) => b.rank - a.rank);
    }
    return { deckCounts: bySuit, stoneCards: stones };
  }, [run.deck]);

  const drawIds = useMemo(() => new Set(run.drawPile.map((c) => c.id)), [run.drawPile]);

  const visibleHandNames = useMemo(() => {
    const unlockedSecrets = (['Flush Five', 'Flush House', 'Five of a Kind'] as const).filter(
      (name) => (run.handLevels[name]?.timesPlayed ?? 0) > 0
    );
    const standardHands = POKER_HAND_ORDER.filter((name) => !POKER_HAND_SPECS[name].isSecret);
    return [...unlockedSecrets, ...standardHands];
  }, [run.handLevels]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Run Info DAGlatro"
      onClick={onClose}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-6 flex flex-col max-h-[88vh] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#FFE600]" aria-hidden="true" />
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
                Run Info · Ante {run.ante > 8 ? `${run.ante} (Infinito)` : `${run.ante}/8`}
              </h3>
              <span
                className="px-2 py-0.5 text-[10px] font-mono-num font-bold border border-white/20 text-white"
                style={{ backgroundColor: `${activeDeckSpec.accentHex}33`, borderColor: `${activeDeckSpec.accentHex}99` }}
              >
                {activeDeckSpec.name}
              </span>
              <span
                className="px-2 py-0.5 text-[10px] font-mono-num font-bold border border-white/20 text-white inline-flex items-center gap-1"
                style={{ backgroundColor: `${activeStakeSpec.accentHex}28`, borderColor: `${activeStakeSpec.accentHex}99` }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeStakeSpec.accentHex }}
                  aria-hidden="true"
                />
                {activeStakeSpec.name}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center border border-white/20 text-white/80 hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2 py-3 border-b border-white/10">
            {[
              { id: 'hands' as const, label: `Manos de Póker (${visibleHandNames.length})` },
              { id: 'blinds' as const, label: 'Blinds del Ante' },
              { id: 'deck' as const, label: `Baraja (${run.deck.length})` },
              { id: 'vouchers' as const, label: `Vales (${run.vouchers.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                    : 'bg-white/5 text-white/80 border-white/15 hover:border-white/40'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto tactical-scroll pt-3 space-y-2">
            {tab === 'hands' && (
              <div className="space-y-1.5">
                {visibleHandNames.map((handName) => {
                  const spec = POKER_HAND_SPECS[handName];
                  const state = run.handLevels[handName];
                  const vals = getHandChipsAndMult(handName, state.level);
                  const planet = PLANET_MAP[spec.planetId];
                  return (
                    <div
                      key={handName}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 border ${
                        spec.isSecret
                          ? 'bg-[#221A2B] border-[#C084FC]/45'
                          : 'bg-[#161B24] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 bg-white/10 text-[#FFE600] font-mono-num text-[11px] font-bold shrink-0">
                          Nv.{state.level}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-white truncate flex items-center gap-1.5">
                            <span>{handName}</span>
                            {spec.isSecret && (
                              <span className="px-1.5 py-0.5 bg-[#7E22CE] text-[#FDE047] font-mono-num text-[9px] uppercase tracking-wider">
                                Secreta
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-white/55 font-mono-num truncate">
                            {spec.exampleCards} · {planet.name} (+{planet.chipsBonus}/+{planet.multBonus})
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-1 bg-[#0077CC] text-white font-mono-num text-xs font-bold min-w-[52px] text-center">
                          {vals.chips}
                        </span>
                        <span className="text-white/60 font-mono-num text-xs font-bold">×</span>
                        <span className="px-2 py-1 bg-[#D93829] text-white font-mono-num text-xs font-bold min-w-[44px] text-center">
                          {vals.mult}
                        </span>
                        <span className="text-[11px] text-white/60 font-mono-num min-w-[56px] text-right">
                          #{state.timesPlayed} jug.
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'blinds' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className={`p-3.5 border ${
                    run.blindType === 'small'
                      ? 'bg-[#1D283A] border-[#FFE600]'
                      : 'bg-[#161B24] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <ResilientImage
                      src={SMALL_BLIND_ICON_URL}
                      alt="Small Blind"
                      className="w-8 h-8 object-contain"
                    />
                    <div>
                      <div className="text-sm font-bold text-white">Small Blind</div>
                      <div className="text-[11px] font-mono-num text-[#60A5FA]">1× Base · $3</div>
                    </div>
                  </div>
                  <div className="text-lg font-mono-num font-bold text-white">
                    {baseChips.toLocaleString()} pts
                  </div>
                  <p className="text-xs text-white/65 mt-1">Sin restricción especial.</p>
                </div>

                <div
                  className={`p-3.5 border ${
                    run.blindType === 'big'
                      ? 'bg-[#1D283A] border-[#FFE600]'
                      : 'bg-[#161B24] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <ResilientImage
                      src={BIG_BLIND_ICON_URL}
                      alt="Big Blind"
                      className="w-8 h-8 object-contain"
                    />
                    <div>
                      <div className="text-sm font-bold text-white">Big Blind</div>
                      <div className="text-[11px] font-mono-num text-[#FBBF24]">1.5× Base · $4</div>
                    </div>
                  </div>
                  <div className="text-lg font-mono-num font-bold text-white">
                    {Math.round(baseChips * 1.5).toLocaleString()} pts
                  </div>
                  <p className="text-xs text-white/65 mt-1">Sin restricción especial.</p>
                </div>

                {activeBoss && (
                  <div
                    className={`p-3.5 border flex flex-col justify-between gap-2 ${
                      run.blindType === 'boss'
                        ? 'bg-[#281920] border-[#FFE600]'
                        : 'bg-[#161B24] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <ResilientImage
                          src={activeBoss.iconUrl}
                          alt={activeBoss.name}
                          className="w-8 h-8 object-contain"
                        />
                        <div>
                          <div className="text-sm font-bold text-white" data-testid="run-info-boss-name">
                            {activeBoss.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#F87171]">
                            {activeBoss.scoreMultiplier}× Base · ${activeBoss.reward}
                          </div>
                        </div>
                      </div>
                      <div className="text-lg font-mono-num font-bold text-white">
                        {Math.round(baseChips * activeBoss.scoreMultiplier).toLocaleString()} pts
                      </div>
                      <p className="text-xs text-white/75 mt-1">{activeBoss.descriptionEs}</p>
                    </div>

                    {hasBossRerollVoucher && onRerollBoss && (
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <button
                          type="button"
                          data-testid="run-info-reroll-boss-btn"
                          disabled={!bossRerollState.allowed || !bossRerollState.canAfford}
                          onClick={onRerollBoss}
                          className="w-full py-1.5 px-2.5 bg-[#3A1E29] hover:bg-[#522436] disabled:opacity-45 disabled:cursor-not-allowed text-[#FCA5A5] border border-[#F87171]/60 text-[11px] font-mono-num font-bold cursor-pointer transition-colors"
                        >
                          Cambiar Boss Blind ($10)
                        </button>
                        {bossRerollState.reason ? (
                          <p className="text-[10px] font-mono-num text-white/60 leading-tight">
                            {bossRerollState.reason}
                          </p>
                        ) : (
                          <p className="text-[10px] font-mono-num text-[#FFE600]/80 leading-tight">
                            {hasVoucher(run, 'retcon')
                              ? 'Retcon activo: cambios ilimitados'
                              : "Director's Cut: 1 cambio en este Ante"}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {tab === 'deck' && (
              <div className="space-y-3">
                <div className="text-xs text-white/70 font-mono-num flex flex-wrap gap-4">
                  <span>Total baraja: {run.deck.length}</span>
                  <span>Por robar: {run.drawPile.length}</span>
                  <span>En mano: {run.hand.length}</span>
                  <span>Descarte: {run.discardPile.length}</span>
                </div>
                {stoneCards.length > 0 && (
                  <div className="p-3 bg-[#161B24] border border-white/15 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#CBD5E1]">Stone Cards (sin rango ni palo)</span>
                      <span className="font-mono-num text-white/60">{stoneCards.length} cartas</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {stoneCards.map((c) => {
                        const inDraw = drawIds.has(c.id);
                        const ed = getPlayingCardEdition(c);
                        const seal = getCardSeal(c);
                        return (
                          <span
                            key={c.id}
                            title={formatCardLabel(c)}
                            className={`px-2 py-0.5 text-[11px] font-mono-num border inline-flex items-center gap-1 ${
                              inDraw
                                ? 'bg-[#334155] text-white border-white/60 font-bold'
                                : 'bg-white/5 text-white/45 border-white/10'
                            }`}
                          >
                            <span>STONE +50C</span>
                            {ed !== 'base' && <span>·{EDITION_SPECS[ed].shortLabel}</span>}
                            {seal !== 'none' && (
                              <span className="text-[#FDE68A]">[{SEAL_SPECS[seal].shortLabel}]</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SUITS.map((suit) => {
                    const isRed = suit === 'Hearts' || suit === 'Diamonds';
                    return (
                      <div key={suit} className="p-3 bg-[#161B24] border border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className={isRed ? 'text-[#F87171]' : 'text-[#93C5FD]'}>
                            {getSuitSymbol(suit)} {suit}
                          </span>
                          <span className="font-mono-num text-white/60">
                            {deckCounts[suit].length} cartas
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {deckCounts[suit].map((c) => {
                            const inDraw = drawIds.has(c.id);
                            const ed = getPlayingCardEdition(c);
                            const edSpec = EDITION_SPECS[ed];
                            const enh = getCardEnhancement(c);
                            const seal = getCardSeal(c);
                            const titleParts: string[] = [formatCardLabel(c)];
                            if (enh !== 'none') {
                              titleParts.push(`${ENHANCEMENT_SPECS[enh].name} (${ENHANCEMENT_SPECS[enh].effectEs})`);
                            }
                            if (ed !== 'base') titleParts.push(`${edSpec.name} (${edSpec.effectEs})`);
                            if (seal !== 'none') {
                              titleParts.push(`${SEAL_SPECS[seal].name} (${SEAL_SPECS[seal].effectEs})`);
                            }
                            if (c.extraChips > 0) titleParts.push(`+${c.extraChips} Chips extra`);
                            return (
                              <span
                                key={c.id}
                                title={titleParts.join(' · ')}
                                className={`px-1.5 py-0.5 text-[11px] font-mono-num border inline-flex items-center gap-0.5 ${
                                  ed === 'lenticular'
                                    ? 'border-[#F43F5E]'
                                    : ed === 'forjada'
                                    ? 'border-[#38BDF8]'
                                    : ed === 'ablaze'
                                    ? 'border-[#FB923C]'
                                    : ed === 'polychrome'
                                    ? 'border-[#F472B6]'
                                    : ed === 'holographic'
                                    ? 'border-[#C084FC]'
                                    : ed === 'foil'
                                    ? 'border-[#22D3EE]'
                                    : ''
                                } ${
                                  inDraw
                                    ? 'bg-white text-[#111316] border-white font-bold'
                                    : 'bg-white/5 text-white/40 border-white/10'
                                }`}
                              >
                                <span>{formatRankLabel(c.rank)}</span>
                                {c.extraChips > 0 ? `+${c.extraChips}` : ''}
                                {enh !== 'none' ? `·${ENHANCEMENT_SPECS[enh].shortLabel}` : ''}
                                {ed !== 'base' ? `·${edSpec.shortLabel}` : ''}
                                {seal !== 'none' && (
                                  <span
                                    className="inline-block w-2 h-2 rounded-full ml-0.5 border border-black/40"
                                    style={{ backgroundColor: SEAL_SPECS[seal].colorHex }}
                                  />
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'vouchers' && (
              <div className="space-y-3">
                {run.vouchers.length === 0 ? (
                  <div className="p-6 bg-[#161B24] border border-dashed border-white/15 text-center text-xs text-white/65">
                    Aún no has canjeado ningún Vale en esta partida. Cada Ante ofrece 1 Vale en la Tienda por $10 base.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {run.vouchers.map((vId) => {
                      const v = VOUCHER_MAP[vId];
                      if (!v) return null;
                      return (
                        <div
                          key={vId}
                          className="p-3 bg-[#161B24] border border-[#FFE600]/40 flex items-center gap-3"
                        >
                          <ResilientImage
                            src={v.imageUrl}
                            alt={v.name}
                            className="w-10 h-14 object-contain shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[#FFE600] truncate">
                                {v.name}
                              </span>
                              <span className="px-1.5 py-0.5 bg-white/10 text-[10px] font-mono-num text-white/75">
                                Tier {v.tier}
                              </span>
                            </div>
                            <p className="text-xs text-white/80 leading-snug mt-0.5">{v.descriptionEs}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end">
            <TacticalButton variant="hazard" size="sm" onClick={onClose}>
              Cerrar
            </TacticalButton>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}

export function DaglatroCollectionModal({
  discoveredJokerIds,
  discoveredUmamusumeIds = [],
  discoveredWarframeIds = [],
  discoveredHonkaiIds = [],
  discoveredFateUbwIds = [],
  onClose,
}: {
  discoveredJokerIds: string[];
  discoveredUmamusumeIds?: string[];
  discoveredWarframeIds?: string[];
  discoveredHonkaiIds?: string[];
  discoveredFateUbwIds?: string[];
  onClose: () => void;
}) {
  const [catalogTab, setCatalogTab] = useState<'balatro' | 'umamusume' | 'warframe' | 'honkai' | 'fate-ubw'>('balatro');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | BalatroJokerRarity>('ALL');
  const [query, setQuery] = useState('');
  const [selectedJoker, setSelectedJoker] = useState<JokerSpec | null>(null);

  const discoveredBalatroSet = useMemo(() => new Set(discoveredJokerIds), [discoveredJokerIds]);
  const discoveredUmaSet = useMemo(
    () => new Set(discoveredUmamusumeIds),
    [discoveredUmamusumeIds]
  );
  const discoveredWarframeSet = useMemo(
    () => new Set(discoveredWarframeIds),
    [discoveredWarframeIds]
  );
  const discoveredHonkaiSet = useMemo(
    () => new Set(discoveredHonkaiIds),
    [discoveredHonkaiIds]
  );
  const discoveredFateSet = useMemo(
    () => new Set(discoveredFateUbwIds),
    [discoveredFateUbwIds]
  );
  const activePool =
    catalogTab === 'umamusume'
      ? UMAMUSUME_JOKER_SPECS
      : catalogTab === 'warframe'
      ? WARFRAME_JOKER_SPECS
      : catalogTab === 'honkai'
      ? HONKAI_JOKER_SPECS
      : catalogTab === 'fate-ubw'
      ? FATE_UBW_JOKER_SPECS
      : JOKER_SPECS;
  const activeSet =
    catalogTab === 'umamusume'
      ? discoveredUmaSet
      : catalogTab === 'warframe'
      ? discoveredWarframeSet
      : catalogTab === 'honkai'
      ? discoveredHonkaiSet
      : catalogTab === 'fate-ubw'
      ? discoveredFateSet
      : discoveredBalatroSet;
  const pct = Math.round((activeSet.size / activePool.length) * 100);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activePool.filter((j) => {
      if (rarityFilter !== 'ALL' && j.rarity !== rarityFilter) return false;
      if (!q) return true;
      const isFound = activeSet.has(j.id);
      if (!isFound) return `#${String(j.number).padStart(3, '0')}`.includes(q);
      return (
        j.name.toLowerCase().includes(q) ||
        j.effectText.toLowerCase().includes(q) ||
        `#${String(j.number).padStart(3, '0')}`.includes(q)
      );
    });
  }, [activePool, activeSet, rarityFilter, query]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Colección de Comodines DAGlatro"
      onClick={onClose}
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-6 flex flex-col max-h-[90vh] overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/15">
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#FFE600]" aria-hidden="true" />
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  {catalogTab === 'umamusume'
                    ? `Comodines Umamusume (Modo Folio) · ${activeSet.size}/${activePool.length} (${pct}%)`
                    : catalogTab === 'warframe'
                    ? `Comodines Warframe (Modo Folio) · ${activeSet.size}/${activePool.length} (${pct}%)`
                    : catalogTab === 'honkai'
                    ? `Comodines Honkai: Star Rail (Modo Folio) · ${activeSet.size}/${activePool.length} (${pct}%)`
                    : catalogTab === 'fate-ubw'
                    ? `Comodines Fate: UBW (Modo Folio) · ${activeSet.size}/${activePool.length} (${pct}%)`
                    : `Colección de Comodines · ${activeSet.size}/${activePool.length} (${pct}%)`}
                </h3>
                <p className="text-xs text-white/65">
                  {catalogTab === 'umamusume'
                    ? 'Solo las cartas de Umamusume desbloqueadas en tu Folio del juego base aparecen en Sobres Umamusume del Modo Folio.'
                    : catalogTab === 'warframe'
                    ? 'Solo los Warframes desbloqueados en tu Folio aparecen en Sobres Warframe del Modo Folio. Los Prime son raros y siempre salen con Edición.'
                    : catalogTab === 'honkai'
                    ? 'Las cartas de Honkai: Star Rail desbloqueadas en tu Folio aparecen en Sobres Honkai del Modo Folio (con la sorpresa secreta 22 de Marzo Lenticular).'
                    : catalogTab === 'fate-ubw'
                    ? 'Las cartas de Fate: Unlimited Blade Works desbloqueadas en tu Folio aparecen en Sobres Fate: UBW del Modo Folio, junto a Forjada y Sello de Mando.'
                    : 'Solo los Comodines que hayas conseguido en Sobres de Balatro (juego base) aparecen en Buffoon Packs y Tienda.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center border border-white/20 text-white/80 hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors"
              aria-label="Cerrar colección"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="py-2.5 border-b border-white/10 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCatalogTab('balatro');
                setSelectedJoker(null);
              }}
              className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer transition-colors ${
                catalogTab === 'balatro'
                  ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                  : 'bg-white/5 text-white/75 border-white/15 hover:border-white/40'
              }`}
            >
              Balatro ({discoveredBalatroSet.size}/150)
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogTab('umamusume');
                setSelectedJoker(null);
              }}
              className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer transition-colors ${
                catalogTab === 'umamusume'
                  ? 'bg-[#10B981] text-[#052E16] border-[#34D399]'
                  : 'bg-white/5 text-white/75 border-white/15 hover:border-[#34D399]/60'
              }`}
            >
              Umamusume Folio ({discoveredUmaSet.size}/{UMAMUSUME_JOKER_SPECS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogTab('warframe');
                setSelectedJoker(null);
              }}
              className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer transition-colors ${
                catalogTab === 'warframe'
                  ? 'bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#0891B2] text-white border-[#FDE047]'
                  : 'bg-white/5 text-white/75 border-white/15 hover:border-[#F59E0B]/70'
              }`}
            >
              Warframe Folio ({discoveredWarframeSet.size}/{WARFRAME_JOKER_SPECS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogTab('honkai');
                setSelectedJoker(null);
              }}
              className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer transition-colors ${
                catalogTab === 'honkai'
                  ? 'bg-gradient-to-r from-[#7E22CE] via-[#A855F7] to-[#EAB308] text-white border-[#FACC15]'
                  : 'bg-white/5 text-white/75 border-white/15 hover:border-[#A855F7]/70'
              }`}
            >
              Honkai Folio ({discoveredHonkaiSet.size}/{HONKAI_JOKER_SPECS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogTab('fate-ubw');
                setSelectedJoker(null);
              }}
              className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer transition-colors ${
                catalogTab === 'fate-ubw'
                  ? 'bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F59E0B] text-white border-[#FDE047]'
                  : 'bg-white/5 text-white/75 border-white/15 hover:border-[#EA580C]/70'
              }`}
            >
              Fate: UBW ({discoveredFateSet.size}/{FATE_UBW_JOKER_SPECS.length})
            </button>
          </div>

          <div className="py-3 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'Common', 'Uncommon', 'Rare', 'Legendary'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarityFilter(r)}
                  className={`px-2.5 py-1 text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                    rarityFilter === r
                      ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                      : 'bg-white/5 text-white/75 border-white/15 hover:border-white/35'
                  }`}
                >
                  {r === 'ALL' ? `Todos (${activePool.length})` : r}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-56">
              <Search
                className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar # o nombre..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#161B24] border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#FFE600]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto tactical-scroll pt-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
            {filtered.map((joker) => {
              const found = activeSet.has(joker.id);
              const style = RARITY_STYLES[joker.rarity];
              if (!found) {
                return (
                  <div
                    key={joker.id}
                    className="p-2.5 bg-[#12161E] border border-white/10 flex flex-col items-center justify-center text-center min-h-[138px]"
                  >
                    <div className="w-12 h-14 bg-[#1B202C] border border-dashed border-white/20 flex items-center justify-center mb-2">
                      <Lock className="w-4 h-4 text-white/35" aria-hidden="true" />
                    </div>
                    <div className="font-mono-num text-xs font-bold text-white/45">???</div>
                    <div className="font-mono-num text-[10px] text-white/30">
                      #{String(joker.number).padStart(3, '0')} · {joker.rarity}
                    </div>
                  </div>
                );
              }
              return (
                <button
                  key={joker.id}
                  type="button"
                  onClick={() => setSelectedJoker(joker)}
                  className={`p-2 bg-[#161C26] border ${style.border} hover:border-[#FFE600] text-left flex flex-col items-center transition-colors cursor-pointer`}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-mono-num mb-1">
                    <span className="text-white/55">#{String(joker.number).padStart(3, '0')}</span>
                    <span className="text-[#FBBF24] font-bold">${joker.cost}</span>
                  </div>
                  <div className="w-16 h-20 flex items-center justify-center mb-1.5">
                    <ResilientImage
                      src={joker.imageUrl}
                      alt={joker.name}
                      loading="lazy"
                      className="max-w-full max-h-full object-contain drop-shadow"
                    />
                  </div>
                  <div className="text-[11px] font-bold text-white text-center leading-tight line-clamp-1 w-full">
                    {joker.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                    <span className={`px-1.5 py-0.5 text-[9px] font-mono-num font-bold ${style.badge}`}>
                      {joker.rarity}
                    </span>
                    {isPrimeWarframeId(joker.id) && (
                      <span className="px-1 py-0.5 text-[9px] font-mono-num font-bold bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#111316]">
                        PRIME
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedJoker && (
            <div className="mt-3 p-3 bg-[#10141C] border border-[#FFE600]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ResilientImage
                  src={selectedJoker.imageUrl}
                  alt={selectedJoker.name}
                  className="w-12 h-16 object-contain shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {selectedJoker.name}
                    </span>
                    {isPrimeWarframeId(selectedJoker.id) && (
                      <span className="px-1.5 py-0.5 bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#111316] text-[10px] font-mono-num font-bold">
                        Prime · Edición garantizada
                      </span>
                    )}
                    <span className="text-xs font-mono-num text-[#FBBF24]">
                      Tienda ${selectedJoker.cost} · Venta ${selectedJoker.sellValue}
                    </span>
                  </div>
                  <p className="text-xs text-white/85">
                    <StyledEffectText text={getLiveJokerDescription(selectedJoker.id).text} />
                  </p>
                  {selectedJoker.mvpNote && (
                    <p className="text-[11px] text-[#67E8F9]">{selectedJoker.mvpNote}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJoker(null)}
                className="text-xs font-mono-num text-white/60 hover:text-white cursor-pointer shrink-0"
              >
                Ocultar detalle
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-white/60 font-mono-num">
              <Layers className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
              <span>Progreso guardado automáticamente</span>
            </div>
            <TacticalButton variant="hazard" size="sm" onClick={onClose}>
              Volver al tablero
            </TacticalButton>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}

export function DeckArtworkCard({
  deckId,
  locked = false,
  className = '',
  size = 'md',
}: {
  deckId: DaglatroDeckId;
  locked?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = DAGLATRO_DECK_MAP[deckId] ?? DAGLATRO_DECK_MAP.standard;

  useEffect(() => {
    setImgFailed(false);
  }, [deckId, locked]);

  const dimCls =
    size === 'sm'
      ? 'w-9 h-[50px]'
      : size === 'lg'
      ? 'w-[126px] sm:w-[154px] h-[176px] sm:h-[214px]'
      : 'w-14 h-[78px]';

  if (locked) {
    return (
      <div
        className={`${dimCls} relative shrink-0 rounded-[6px] border-2 border-white/25 bg-[#12161E] flex flex-col items-center justify-center overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.55)] ${className}`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 6px, transparent 6px, transparent 12px)',
        }}
      >
        <div className="absolute inset-1 border border-dashed border-white/20 rounded-[4px]" />
        <span
          className={`font-display font-black tracking-tight text-white/75 select-none ${
            size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-4xl' : 'text-lg'
          }`}
        >
          ???
        </span>
      </div>
    );
  }

  // Bespoke classic luxury design for Baraja Estándar
  if (deckId === 'standard') {
    return (
      <div
        data-testid={`deck-artwork-${deckId}`}
        className={`${dimCls} relative shrink-0 rounded-[7px] overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.65)] border border-[#EAB308]/80 bg-[#0D1B2A] flex items-center justify-center ${className}`}
      >
        {/* Inner antique ivory/gold double border */}
        <div className="absolute inset-[3px] rounded-[4px] border border-[#FDE68A]/55 pointer-events-none" />
        {/* Classic diagonal card-back lattice */}
        <div
          aria-hidden="true"
          className="absolute inset-[5px] rounded-[3px] opacity-40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(234,179,8,0.45) 0px, rgba(234,179,8,0.45) 1px, transparent 1px, transparent 7px), repeating-linear-gradient(-45deg, rgba(234,179,8,0.45) 0px, rgba(234,179,8,0.45) 1px, transparent 1px, transparent 7px)',
          }}
        />
        {/* Radial vignette depth */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(30,58,138,0.35) 0%, rgba(13,27,42,0.55) 68%, rgba(7,12,22,0.9) 100%)',
          }}
        />
        {/* Corner diamond pips */}
        {size !== 'sm' && (
          <>
            <span className="absolute top-[7px] left-[7px] w-1.5 h-1.5 rotate-45 bg-[#FDE68A]/85" />
            <span className="absolute top-[7px] right-[7px] w-1.5 h-1.5 rotate-45 bg-[#FDE68A]/85" />
            <span className="absolute bottom-[7px] left-[7px] w-1.5 h-1.5 rotate-45 bg-[#FDE68A]/85" />
            <span className="absolute bottom-[7px] right-[7px] w-1.5 h-1.5 rotate-45 bg-[#FDE68A]/85" />
          </>
        )}
        {/* Center gilded medallion */}
        <div
          className={`relative z-10 rounded-full border border-[#FDE68A]/90 bg-gradient-to-br from-[#1E3A5F] via-[#0F1E33] to-[#091220] flex flex-col items-center justify-center shadow-[0_0_16px_rgba(234,179,8,0.32)] ${
            size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-8 h-8'
          }`}
        >
          <span
            className={`font-display font-black text-[#FDE68A] tracking-tighter leading-none select-none ${
              size === 'sm' ? 'text-[7px]' : size === 'lg' ? 'text-xl sm:text-2xl' : 'text-[10px]'
            }`}
          >
            DAG
          </span>
          {size === 'lg' && (
            <span className="font-mono-num text-[7.5px] uppercase tracking-[0.2em] text-[#EAB308]/85 mt-0.5 select-none">
              CLÁSICA
            </span>
          )}
        </div>
      </div>
    );
  }

  // Bespoke artwork for Baraja Folio (Folio exclusive)
  if (deckId === 'folio') {
    return (
      <div
        data-testid={`deck-artwork-${deckId}`}
        className={`${dimCls} relative shrink-0 rounded-[7px] overflow-hidden shadow-[0_12px_28px_rgba(16,185,129,0.4)] border border-[#34D399]/80 flex items-center justify-center ${className}`}
        style={{
          background:
            'linear-gradient(155deg, #064E3B 0%, #0B1922 48%, #3B0764 100%)',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-[#10B981]/20 via-[#FACC15]/15 to-[#EC4899]/20 pointer-events-none" />
        <div className="absolute inset-[3px] rounded-[4px] border border-[#6EE7B7]/60 pointer-events-none" />
        <div
          aria-hidden="true"
          className="absolute inset-[5px] rounded-[3px] opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(250,204,21,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.5) 1px, transparent 1px)',
            backgroundSize: size === 'sm' ? '6px 6px' : '11px 11px',
          }}
        />
        <div className="relative z-10 flex flex-col items-center justify-center gap-1">
          <div className={`flex items-center ${size === 'sm' ? 'gap-0.5' : 'gap-1.5'}`}>
            <span className={`${size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-3 h-3' : 'w-2 h-2'} rotate-45 bg-[#34D399] shadow-[0_0_8px_#34D399]`} />
            <span className={`${size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} rotate-45 bg-[#FACC15] shadow-[0_0_8px_#FACC15]`} />
            <span className={`${size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-3 h-3' : 'w-2 h-2'} rotate-45 bg-[#F472B6] shadow-[0_0_8px_#F472B6]`} />
          </div>
          {size !== 'sm' && (
            <span
              className={`font-display font-black uppercase tracking-wider bg-gradient-to-r from-[#6EE7B7] via-[#FDE047] to-[#F472B6] bg-clip-text text-transparent select-none ${
                size === 'lg' ? 'text-base sm:text-lg mt-1' : 'text-[8px]'
              }`}
            >
              FOLIO
            </span>
          )}
          {size === 'lg' && (
            <span className="font-mono-num text-[7.5px] uppercase tracking-[0.2em] text-white/75 select-none">
              EXCLUSIVA
            </span>
          )}
        </div>
      </div>
    );
  }

  // Bespoke animated optical ribbon artwork for Baraja Lenticular (Folio exclusive)
  if (deckId === 'lenticular') {
    return (
      <div
        data-testid={`deck-artwork-${deckId}`}
        className={`${dimCls} relative shrink-0 rounded-[7px] overflow-hidden shadow-[0_12px_28px_rgba(244,63,94,0.45)] border border-[#F472B6]/85 flex items-center justify-center animate-lenticular-card-shimmer ${className}`}
        style={{
          backgroundImage:
            'linear-gradient(125deg, #1E1B4B 0%, #9D174D 28%, #0E7490 56%, #7E22CE 80%, #1E1B4B 100%)',
        }}
      >
        {/* Vertical lenticular ridge grooves */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-45 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 4px)',
          }}
        />
        <div className="absolute inset-[3px] rounded-[4px] border border-white/55 pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center justify-center">
          <div
            className={`rotate-45 border-2 border-white/90 bg-black/35 backdrop-blur-[1px] flex items-center justify-center shadow-[0_0_16px_rgba(244,114,182,0.75)] ${
              size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-6 h-6'
            }`}
          >
            <Sparkles
              className={`-rotate-45 text-[#FDE047] ${
                size === 'sm' ? 'w-2.5 h-2.5' : size === 'lg' ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-3.5 h-3.5'
              }`}
              aria-hidden="true"
            />
          </div>
          {size === 'lg' && (
            <span className="font-mono-num text-[7.5px] font-black uppercase tracking-[0.2em] text-white mt-3 drop-shadow select-none">
              LENTICULAR
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={`deck-artwork-${deckId}`}
      className={`${dimCls} relative shrink-0 rounded-[6px] overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.55)] flex items-center justify-center border border-white/25 ${className}`}
      style={{
        background: `linear-gradient(145deg, ${spec.accentHex}CC 0%, #141923 100%)`,
      }}
    >
      {!imgFailed && spec.imageUrl ? (
        <img
          src={spec.imageUrl}
          alt={spec.name}
          onError={() => setImgFailed(true)}
          draggable={false}
          className="w-full h-full object-contain select-none pointer-events-none"
        />
      ) : (
        <div className="absolute inset-1 border border-white/35 rounded-[4px] flex flex-col items-center justify-center gap-1 px-1 text-center">
          <Layers className={size === 'sm' ? 'w-3.5 h-3.5 text-white' : size === 'lg' ? 'w-8 h-8 text-white' : 'w-5 h-5 text-white'} />
          {size === 'lg' && (
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-white/90">
              {spec.name}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function StakeChipArtwork({
  stakeId,
  locked = false,
  className = '',
  size = 'md',
}: {
  stakeId: StakeId;
  locked?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = STAKE_MAP[stakeId] ?? STAKE_MAP.white;

  useEffect(() => {
    setImgFailed(false);
  }, [stakeId]);

  const dimCls =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'lg'
      ? 'w-14 h-14'
      : 'w-10 h-10';

  if (!imgFailed && !locked) {
    return (
      <div className={`${dimCls} relative shrink-0 flex items-center justify-center ${className}`}>
        <img
          src={spec.imageUrl}
          alt={spec.name}
          onError={() => setImgFailed(true)}
          draggable={false}
          className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dimCls} relative shrink-0 rounded-full border-[3px] border-dashed flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.5)] ${
        locked ? 'opacity-45 grayscale' : ''
      } ${className}`}
      style={{
        backgroundColor: spec.accentHex,
        borderColor: stakeId === 'white' ? '#64748B' : 'rgba(255,255,255,0.75)',
      }}
    >
      <div
        className="w-[64%] h-[64%] rounded-full border border-black/30 flex items-center justify-center bg-[#12161E]/25"
      >
        {locked ? (
          <Lock className="w-3.5 h-3.5 text-white" aria-hidden="true" />
        ) : (
          <span className="font-mono-num text-[9px] font-black text-white drop-shadow">
            {spec.order}
          </span>
        )}
      </div>
    </div>
  );
}

function DaglatroDeckCarouselModal({
  selectedDeckId,
  unlockCtx,
  onSelectDeck,
  onClose,
}: {
  selectedDeckId: DaglatroDeckId;
  unlockCtx: DeckUnlockContext;
  onSelectDeck: (deckId: DaglatroDeckId) => void;
  onClose: () => void;
}) {
  const [deckFilter, setDeckFilter] = useState<'all' | 'classic' | 'folio'>('all');

  const visibleDecks = useMemo(() => {
    if (deckFilter === 'folio') return DAGLATRO_DECK_SPECS.filter((d) => Boolean(d.folioOnly));
    if (deckFilter === 'classic') return DAGLATRO_DECK_SPECS.filter((d) => !d.folioOnly);
    return DAGLATRO_DECK_SPECS;
  }, [deckFilter]);

  const count = visibleDecks.length;
  const wrapIdx = (i: number, len = count) => (len <= 0 ? 0 : ((i % len) + len) % len);

  const initialPos = Math.max(
    0,
    visibleDecks.findIndex((d) => d.id === selectedDeckId)
  );
  // Continuous float carousel position (e.g. 2.35 means between index 2 and 3)
  const [pos, setPos] = useState<number>(initialPos);
  const [turboState, setTurboState] = useState<{ active: boolean; dir: -1 | 1; intensity: number }>({
    active: false,
    dir: 1,
    intensity: 0,
  });
  const [justLanded, setJustLanded] = useState(false);

  const posRef = useRef<number>(initialPos);
  const velRef = useRef<number>(0); // cards per second
  const targetPosRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef<number>(0);
  const dragStartPosRef = useRef<number>(0);
  const samplesRef = useRef<Array<{ x: number; t: number }>>([]);
  const landTimerRef = useRef<number | null>(null);
  const turboTimerRef = useRef<number | null>(null);
  const turboRef = useRef<{ active: boolean; dir: -1 | 1 }>({ active: false, dir: 1 });
  const countRef = useRef<number>(count);
  countRef.current = count;

  const stopAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (turboTimerRef.current !== null) {
      window.clearTimeout(turboTimerRef.current);
      turboTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopAnim();
      if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
    };
  }, []);

  // Reset position cleanly when switching filter tabs
  const switchFilter = (next: 'all' | 'classic' | 'folio') => {
    if (next === deckFilter) return;
    stopAnim();
    turboRef.current = { active: false, dir: 1 };
    setTurboState({ active: false, dir: 1, intensity: 0 });
    setJustLanded(false);
    setDeckFilter(next);
    const nextList =
      next === 'folio'
        ? DAGLATRO_DECK_SPECS.filter((d) => Boolean(d.folioOnly))
        : next === 'classic'
        ? DAGLATRO_DECK_SPECS.filter((d) => !d.folioOnly)
        : DAGLATRO_DECK_SPECS;
    const found = nextList.findIndex((d) => d.id === selectedDeckId);
    const startIdx = found >= 0 ? found : 0;
    posRef.current = startIdx;
    velRef.current = 0;
    targetPosRef.current = null;
    setPos(startIdx);
  };

  const triggerLandPop = () => {
    setJustLanded(true);
    if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
    landTimerRef.current = window.setTimeout(() => setJustLanded(false), 450);
  };

  const runPhysicsLoop = () => {
    stopAnim();
    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;
      const len = countRef.current;

      if (targetPosRef.current !== null) {
        // Spring settle toward target slot
        const diff = targetPosRef.current - posRef.current;
        if (Math.abs(diff) < 0.003) {
          const snapped = wrapIdx(Math.round(targetPosRef.current), len);
          posRef.current = snapped;
          targetPosRef.current = null;
          velRef.current = 0;
          setPos(snapped);
          if (turboRef.current.active) {
            turboRef.current = { active: false, dir: 1 };
            setTurboState({ active: false, dir: 1, intensity: 0 });
            triggerLandPop();
            soundEngine.playCardSnap();
          }
          rafRef.current = null;
          return;
        }
        const stiffness = turboRef.current.active ? 7.5 : 14;
        posRef.current += diff * Math.min(1, stiffness * dt);
        setPos(posRef.current);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      // Free inertia phase
      const speed = Math.abs(velRef.current);
      if (speed > 0.28) {
        posRef.current += velRef.current * dt;
        const friction = turboRef.current.active ? 0.968 : 0.915;
        velRef.current *= Math.pow(friction, dt * 60);
        setPos(posRef.current);

        if (turboRef.current.active) {
          const intensity = Math.min(1.5, speed / 9);
          setTurboState({
            active: speed > 2.2,
            dir: velRef.current >= 0 ? 1 : -1,
            intensity,
          });
          if (speed <= 2.4) {
            // Pick landing index near current spot (preferring unlocked if available)
            const baseIdx = Math.round(posRef.current);
            const dir = velRef.current >= 0 ? 1 : -1;
            targetPosRef.current = baseIdx + dir;
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      } else {
        // Snap smoothly to nearest slot
        targetPosRef.current = Math.round(posRef.current);
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const stepCarousel = (delta: number) => {
    stopAnim();
    turboRef.current = { active: false, dir: delta >= 0 ? 1 : -1 };
    setTurboState({ active: false, dir: delta >= 0 ? 1 : -1, intensity: 0 });
    velRef.current = 0;
    const base = targetPosRef.current !== null ? Math.round(targetPosRef.current) : Math.round(posRef.current);
    targetPosRef.current = base + delta;
    soundEngine.playCardSlide();
    runPhysicsLoop();
  };

  const launchTurboRandom = (dir: -1 | 1 = 1) => {
    if (count <= 1) return;
    stopAnim();
    const minSpins = Math.max(count, 10);
    const randomOffset = Math.floor(Math.random() * count);
    const target = Math.round(posRef.current) + dir * (minSpins + randomOffset);
    turboRef.current = { active: true, dir };
    setTurboState({ active: true, dir, intensity: 1.4 });
    velRef.current = dir * 24;
    targetPosRef.current = null;
    soundEngine.playCarouselWhoosh(1.45);
    // Direct physics: spin freely for a moment then settle smoothly onto target
    runPhysicsLoop();
    const snapIdx = target;
    turboTimerRef.current = window.setTimeout(() => {
      turboTimerRef.current = null;
      if (turboRef.current.active && !isDraggingRef.current) {
        targetPosRef.current = snapIdx;
      }
    }, 360);
  };

  const activeIdx = wrapIdx(Math.round(pos));
  const activeDeck = visibleDecks[activeIdx] ?? visibleDecks[0] ?? DAGLATRO_DECK_SPECS[0];
  const activeUnlocked = isDeckUnlocked(activeDeck.id, unlockCtx);
  const activeDesc = getDeckUnlockDescription(activeDeck.id, unlockCtx);
  const unlockedCount = DAGLATRO_DECK_SPECS.filter((d) => isDeckUnlocked(d.id, unlockCtx)).length;
  const folioOnlyCount = DAGLATRO_DECK_SPECS.filter((d) => Boolean(d.folioOnly)).length;
  const classicCount = DAGLATRO_DECK_SPECS.length - folioOnlyCount;
  const activeStakes = getUnlockedStakesForDeck(activeDeck.id, unlockCtx.deckWins);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCarousel(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCarousel(1);
      } else if (e.key === 'Enter') {
        if (activeDeck && isDeckUnlocked(activeDeck.id, unlockCtx)) {
          e.preventDefault();
          onSelectDeck(activeDeck.id);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDeck, unlockCtx, onSelectDeck, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stopAnim();
    turboRef.current = { active: false, dir: 1 };
    setTurboState({ active: false, dir: 1, intensity: 0 });
    setJustLanded(false);
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartPosRef.current = posRef.current;
    samplesRef.current = [{ x: e.clientX, t: performance.now() }];
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const now = performance.now();
    const dx = e.clientX - dragStartXRef.current;
    // 195px drag advances ~1 full deck smoothly
    const nextPos = dragStartPosRef.current - dx / 195;
    posRef.current = nextPos;
    setPos(nextPos);

    samplesRef.current.push({ x: e.clientX, t: now });
    // Keep last ~120ms of pointer history for accurate flick velocity
    while (samplesRef.current.length > 2 && now - samplesRef.current[0].t > 120) {
      samplesRef.current.shift();
    }
  };

  const finishDrag = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    const samples = samplesRef.current;
    let vxPxMs = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dtMs = Math.max(10, last.t - first.t);
      vxPxMs = (last.x - first.x) / dtMs;
    }

    // Convert px/ms -> cards/second (drag left = positive index velocity)
    const cardVel = (-vxPxMs * 1000) / 195;
    const absVel = Math.abs(cardVel);
    const totalDx = posRef.current - dragStartPosRef.current;

    if (absVel >= 9.5 && count > 1) {
      // ULTRA-FAST FLICK -> TURBO WIND LAUNCH to a random deck!
      const dir: -1 | 1 = cardVel >= 0 ? 1 : -1;
      turboRef.current = { active: true, dir };
      setTurboState({ active: true, dir, intensity: Math.min(1.6, absVel / 9.5) });
      velRef.current = Math.sign(cardVel) * Math.min(34, absVel * 1.45);
      targetPosRef.current = null;
      soundEngine.playCarouselWhoosh(Math.min(1.6, absVel / 9));
      runPhysicsLoop();
    } else if (absVel >= 2.2) {
      // FAST FLICK -> smooth kinetic inertia coast across multiple cards
      const dir: -1 | 1 = cardVel >= 0 ? 1 : -1;
      turboRef.current = { active: false, dir };
      setTurboState({ active: false, dir, intensity: 0 });
      velRef.current = cardVel;
      targetPosRef.current = null;
      soundEngine.playCarouselWhoosh(Math.min(0.95, absVel / 8));
      runPhysicsLoop();
    } else {
      // Gentle drag -> snap to neighbor if moved enough, else return to nearest
      if (Math.abs(totalDx) >= 0.22 && Math.round(posRef.current) === Math.round(dragStartPosRef.current)) {
        targetPosRef.current = Math.round(dragStartPosRef.current) + (totalDx > 0 ? 1 : -1);
      } else {
        targetPosRef.current = Math.round(posRef.current);
      }
      runPhysicsLoop();
    }
  };

  // Render 5 neighboring deck slots smoothly relative to continuous float `pos`
  const renderOffsets = [-2, -1, 0, 1, 2];
  const baseFloor = Math.round(pos);
  const speedBlur = turboState.active ? Math.min(3.5, turboState.intensity * 1.8) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Selector de Baraja"
      data-testid="daglatro-deck-carousel-modal"
      onClick={onClose}
    >
      <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-6 space-y-4 relative overflow-hidden"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Layers className="w-5 h-5 text-[#FFE600] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight text-white">
                  Baraja
                </h3>
                <p className="text-[11px] font-mono-num text-white/60">
                  {unlockedCount}/{DAGLATRO_DECK_SPECS.length} desbloqueadas · Arrastra rápido para girar con viento
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar selector de baraja"
              className="p-1.5 border border-white/20 text-white/75 hover:text-white hover:border-[#FFE600] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Filter Tabs: Todas / Clásicas / Exclusivas Folio */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filtrar barajas">
              <button
                type="button"
                role="tab"
                aria-selected={deckFilter === 'all'}
                data-testid="daglatro-deck-filter-all"
                onClick={() => switchFilter('all')}
                className={`px-3 py-1.5 text-[11px] font-mono-num font-bold border cursor-pointer transition-colors ${
                  deckFilter === 'all'
                    ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                    : 'bg-[#141923] text-white/75 border-white/15 hover:border-white/45'
                }`}
              >
                Todas ({DAGLATRO_DECK_SPECS.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deckFilter === 'classic'}
                data-testid="daglatro-deck-filter-classic"
                onClick={() => switchFilter('classic')}
                className={`px-3 py-1.5 text-[11px] font-mono-num font-bold border cursor-pointer transition-colors ${
                  deckFilter === 'classic'
                    ? 'bg-[#38BDF8] text-[#0B1218] border-[#7DD3FC]'
                    : 'bg-[#141923] text-white/75 border-white/15 hover:border-[#38BDF8]/60'
                }`}
              >
                Clásicas ({classicCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deckFilter === 'folio'}
                data-testid="daglatro-deck-filter-folio"
                onClick={() => switchFilter('folio')}
                className={`px-3 py-1.5 text-[11px] font-mono-num font-bold border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  deckFilter === 'folio'
                    ? 'bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] border-[#FDE047]'
                    : 'bg-[#141923] text-[#6EE7B7] border-[#34D399]/35 hover:border-[#34D399]'
                }`}
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Exclusivas Folio ({folioOnlyCount})
              </button>
            </div>

            <button
              type="button"
              data-testid="daglatro-deck-turbo-btn"
              onClick={() => launchTurboRandom(Math.random() < 0.5 ? 1 : -1)}
              className="px-2.5 py-1.5 text-[10.5px] font-mono-num font-bold uppercase tracking-wider bg-[#18202C] border border-[#38BDF8]/50 text-[#7DD3FC] hover:bg-[#38BDF8]/15 hover:border-[#FFE600] hover:text-[#FFE600] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>¡Impulso aleatorio!</span>
            </button>
          </div>

          {/* Main Carousel + Info Side-by-Side */}
          <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-5 items-center">
            {/* Draggable Kinetic Carousel Stage */}
            <div
              data-testid="daglatro-deck-carousel-track"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className={`relative h-[250px] sm:h-[285px] flex items-center justify-center bg-[#0B0F16] border overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing transition-colors ${
                turboState.active
                  ? 'border-[#38BDF8] shadow-[inset_0_0_55px_rgba(56,189,248,0.28)] animate-carousel-turbo-shake'
                  : 'border-white/15'
              }`}
            >
              {/* Ambient deck accent halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  background: turboState.active
                    ? 'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.34), rgba(244,63,94,0.18) 45%, transparent 75%)'
                    : `radial-gradient(circle at 50% 50%, ${activeUnlocked ? activeDeck.accentHex : '#64748B'}28, transparent 66%)`,
                }}
              />

              {/* Wind speed lines overlay during Turbo Launch */}
              {turboState.active && (
                <div
                  aria-hidden="true"
                  data-testid="daglatro-carousel-wind-fx"
                  className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                >
                  {[
                    { top: '12%', h: 2, dur: '0.26s', delay: '0s', col: 'rgba(125,211,252,0.85)' },
                    { top: '24%', h: 3, dur: '0.22s', delay: '0.06s', col: 'rgba(255,255,255,0.75)' },
                    { top: '38%', h: 2, dur: '0.29s', delay: '0.03s', col: 'rgba(253,224,71,0.7)' },
                    { top: '51%', h: 4, dur: '0.21s', delay: '0.09s', col: 'rgba(56,189,248,0.9)' },
                    { top: '65%', h: 2, dur: '0.27s', delay: '0.04s', col: 'rgba(255,255,255,0.8)' },
                    { top: '79%', h: 3, dur: '0.24s', delay: '0.11s', col: 'rgba(244,114,182,0.78)' },
                    { top: '89%', h: 2, dur: '0.3s', delay: '0.02s', col: 'rgba(125,211,252,0.8)' },
                  ].map((line, i) => (
                    <span
                      key={i}
                      className={`block absolute left-0 right-0 rounded-full ${
                        turboState.dir >= 0 ? 'animate-carousel-wind-left' : 'animate-carousel-wind-right'
                      }`}
                      style={
                        {
                          top: line.top,
                          height: `${line.h}px`,
                          background: `linear-gradient(90deg, transparent 0%, ${line.col} 50%, transparent 100%)`,
                          '--dur': line.dur,
                          '--delay': line.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-[#0F172A]/85 border border-[#38BDF8]/70 text-[#7DD3FC] font-mono-num text-[10px] font-black uppercase tracking-[0.2em] inline-flex items-center gap-1">
                    <Wind className="w-3 h-3" aria-hidden="true" />
                    TURBO
                  </div>
                </div>
              )}

              {/* Left Prev Button */}
              <button
                type="button"
                aria-label="Baraja anterior"
                data-testid="daglatro-deck-carousel-prev"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  stepCarousel(-1);
                }}
                className="absolute left-3 z-20 p-2 bg-[#141923]/90 border border-white/20 hover:border-[#FFE600] text-white cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Continuous Kinetic Deck Stack */}
              <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                {renderOffsets.map((offsetSlot) => {
                  const virtualIdx = baseFloor + offsetSlot;
                  const delta = virtualIdx - pos; // 0 = dead center, -1 = left, +1 = right
                  const absD = Math.abs(delta);
                  if (count === 1 && offsetSlot !== 0) return null;
                  if (absD > 2.2) return null;
                  const deck = visibleDecks[wrapIdx(virtualIdx)];
                  const unlocked = isDeckUnlocked(deck.id, unlockCtx);
                  const tx = delta * 152;
                  const scale = Math.max(0.56, 1 - absD * 0.26);
                  const opacity = Math.max(0, 1 - absD * 0.56);
                  const rotate = delta * -10;
                  const isCenter = Math.abs(delta) < 0.35;
                  const zIndex = Math.round(20 - absD * 5);

                  return (
                    <div
                      key={`${offsetSlot}-${virtualIdx}`}
                      data-testid={isCenter ? 'daglatro-deck-carousel-active-card' : undefined}
                      className={`absolute will-change-transform ${
                        isCenter && justLanded ? 'animate-carousel-land-pop' : ''
                      }`}
                      style={{
                        transform: `translate3d(${tx}px, ${Math.abs(delta) * 6}px, 0) scale(${scale}) rotate(${rotate}deg)`,
                        opacity,
                        zIndex,
                        filter:
                          speedBlur > 0.4
                            ? `blur(${speedBlur * (0.4 + absD * 0.3)}px) drop-shadow(0 18px 34px rgba(0,0,0,0.85))`
                            : 'drop-shadow(0 18px 34px rgba(0,0,0,0.85))',
                      }}
                    >
                      <div className="relative">
                        <DeckArtworkCard deckId={deck.id} locked={!unlocked} size="lg" />
                        {unlocked && deck.id === selectedDeckId && (
                          <span className="absolute -top-2 -right-2 px-1.5 py-0.5 bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-black uppercase tracking-wider border border-[#111316]">
                            Activa
                          </span>
                        )}
                        {unlocked && deck.folioOnly && (
                          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] font-mono-num text-[8.5px] font-black uppercase tracking-wider border border-[#111316]">
                            Solo Folio
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Next Button */}
              <button
                type="button"
                aria-label="Siguiente baraja"
                data-testid="daglatro-deck-carousel-next"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  stepCarousel(1);
                }}
                className="absolute right-3 z-20 p-2 bg-[#141923]/90 border border-white/20 hover:border-[#FFE600] text-white cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Name & Description beside Carousel */}
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-[10px] uppercase tracking-[0.16em] text-white/55">
                    {activeIdx + 1} / {count}
                  </span>
                  {activeUnlocked ? (
                    <>
                      <span
                        className="px-2 py-0.5 text-[10px] font-mono-num font-bold border text-white"
                        style={{
                          backgroundColor: `${activeDeck.accentHex}28`,
                          borderColor: `${activeDeck.accentHex}AA`,
                        }}
                      >
                        {activeDeck.summaryTag}
                      </span>
                      {activeDeck.folioOnly && (
                        <span className="px-2 py-0.5 text-[10px] font-mono-num font-black uppercase tracking-wider bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316]">
                          Exclusiva Folio
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold border border-white/25 bg-white/10 text-white/75 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" aria-hidden="true" /> Bloqueada
                    </span>
                  )}
                </div>

                <h4
                  data-testid="daglatro-carousel-deck-name"
                  className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-white"
                >
                  {activeUnlocked ? activeDeck.name : '???'}
                </h4>

                <p
                  data-testid="daglatro-carousel-deck-desc"
                  className={`text-sm leading-relaxed ${
                    activeUnlocked ? 'text-white/85' : 'text-[#FDE047]/90 italic'
                  }`}
                >
                  {activeDesc}
                </p>
              </div>

              {activeUnlocked && (
                <div className="px-3 py-2 bg-[#141923] border border-white/10 flex items-center justify-between text-xs font-mono-num">
                  <span className="text-white/60">Stakes desbloqueadas</span>
                  <span className="text-[#FFE600] font-bold">
                    {activeStakes.length} / {STAKE_SPECS.length}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <TacticalButton
                  variant={activeUnlocked ? 'hazard' : 'outline'}
                  size="md"
                  disabled={!activeUnlocked}
                  data-testid="daglatro-carousel-confirm-btn"
                  className="flex-1"
                  onClick={() => {
                    if (!activeUnlocked) return;
                    onSelectDeck(activeDeck.id);
                    onClose();
                  }}
                >
                  {activeUnlocked ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {activeDeck.id === selectedDeckId ? 'Baraja seleccionada' : 'Seleccionar baraja'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>Bloqueada</span>
                    </>
                  )}
                </TacticalButton>
              </div>
            </div>
          </div>

          {/* Bottom Indicator Dots */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-white/10">
            {visibleDecks.map((deck, idx) => {
              const unlocked = isDeckUnlocked(deck.id, unlockCtx);
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={deck.id}
                  type="button"
                  aria-label={unlocked ? deck.name : 'Baraja bloqueada'}
                  onClick={() => {
                    stopAnim();
                    velRef.current = 0;
                    targetPosRef.current = idx;
                    runPhysicsLoop();
                  }}
                  className={`h-2 transition-all cursor-pointer border ${
                    isCurrent
                      ? 'w-7 border-[#FFE600]'
                      : deck.folioOnly
                      ? 'w-3 border-[#34D399]/70 hover:border-[#FDE047]'
                      : 'w-2.5 border-white/25 hover:border-white/70'
                  }`}
                  style={{
                    backgroundColor: unlocked
                      ? isCurrent
                        ? deck.accentHex
                        : `${deck.accentHex}88`
                      : '#1E242E',
                  }}
                />
              );
            })}
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}

function DaglatroStakeSelectorModal({
  deckId,
  selectedStakeId,
  deckWins,
  onSelectStake,
  onClose,
}: {
  deckId: DaglatroDeckId;
  selectedStakeId: StakeId;
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>;
  onSelectStake: (stakeId: StakeId) => void;
  onClose: () => void;
}) {
  const deckSpec = DAGLATRO_DECK_MAP[deckId] ?? DAGLATRO_DECK_MAP.standard;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Selector de Stake"
      data-testid="daglatro-stake-selector-modal"
      onClick={onClose}
    >
      <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight text-white">
                Stake · {deckSpec.name}
              </h3>
              <p className="text-[11px] font-mono-num text-white/60">
                Gana una Stake con esta baraja para desbloquear la siguiente.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar selector de Stake"
              className="p-1.5 border border-white/20 text-white/75 hover:text-white hover:border-[#FFE600] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[65vh] overflow-y-auto tactical-scroll pr-1">
            {STAKE_SPECS.map((stake) => {
              const unlocked = isStakeUnlockedForDeck(deckId, stake.id, deckWins);
              const won = (deckWins?.[deckId] ?? []).includes(stake.id);
              const active = stake.id === selectedStakeId;
              return (
                <button
                  key={stake.id}
                  type="button"
                  disabled={!unlocked}
                  data-testid={`daglatro-stake-option-${stake.id}`}
                  onClick={() => {
                    if (!unlocked) return;
                    onSelectStake(stake.id);
                    onClose();
                  }}
                  className={`text-left p-3 border transition-colors flex items-start gap-3 ${
                    !unlocked
                      ? 'bg-[#10141C] border-white/10 opacity-55 cursor-not-allowed'
                      : active
                      ? 'bg-white/12 border-[#FFE600] cursor-pointer shadow-[0_0_16px_rgba(255,230,0,0.2)]'
                      : 'bg-[#141923] border-white/15 hover:border-white/50 cursor-pointer'
                  }`}
                >
                  <StakeChipArtwork stakeId={stake.id} locked={!unlocked} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {stake.name}
                      </span>
                      {won ? (
                        <span className="px-1.5 py-0.5 bg-[#10B981]/25 border border-[#34D399]/60 text-[#6EE7B7] font-mono-num text-[9px] font-bold uppercase shrink-0">
                          Superada
                        </span>
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-white/55 shrink-0" aria-hidden="true" />
                      ) : active ? (
                        <Check className="w-3.5 h-3.5 text-[#FFE600] shrink-0" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="text-[11px] font-mono-num text-white/65 leading-snug">
                      {unlocked
                        ? stake.descriptionEs
                        : `Gana la Stake anterior con ${deckSpec.name} para desbloquear.`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}

export function DaglatroModeScreen({
  unlockedJokerCount,
  unlockedUmamusumeCount,
  unlockedWarframeCount = 0,
  unlockedHonkaiCount = 0,
  unlockedFateUbwCount = 0,
  profile,
  canCancel,
  onSelectMode,
  onCancel,
  onOpenCollection,
  onOpenHelp,
  onReplayTutorial,
}: {
  unlockedJokerCount: number;
  unlockedUmamusumeCount: number;
  unlockedWarframeCount?: number;
  unlockedHonkaiCount?: number;
  unlockedFateUbwCount?: number;
  profile?: DaglatroProfileState;
  canCancel: boolean;
  onSelectMode: (mode: DaglatroMode, deckId?: DaglatroDeckId, stakeId?: StakeId) => void;
  onCancel: () => void;
  onOpenCollection?: () => void;
  onOpenHelp?: () => void;
  onReplayTutorial?: () => void;
}) {
  const [selectedDeckId, setSelectedDeckId] = useState<DaglatroDeckId>('standard');
  const [selectedStakeId, setSelectedStakeId] = useState<StakeId>('white');
  const [deckCarouselOpen, setDeckCarouselOpen] = useState(false);
  const [stakeModalOpen, setStakeModalOpen] = useState(false);
  const [normalPointer, setNormalPointer] = useState({ x: 50, y: 50 });
  const [normalTilt, setNormalTilt] = useState({ x: 3, y: 6 });
  const [folioPointer, setFolioPointer] = useState({ x: 50, y: 50 });
  const [folioTilt, setFolioTilt] = useState({ x: 4, y: -6 });
  const [folioHovering, setFolioHovering] = useState(false);

  const unlockCtx: DeckUnlockContext = useMemo(
    () => ({
      discoveredCount:
        unlockedJokerCount +
        unlockedUmamusumeCount +
        unlockedWarframeCount +
        unlockedHonkaiCount +
        unlockedFateUbwCount,
      deckWins: profile?.deckWins,
    }),
    [
      unlockedJokerCount,
      unlockedUmamusumeCount,
      unlockedWarframeCount,
      unlockedHonkaiCount,
      unlockedFateUbwCount,
      profile?.deckWins,
    ]
  );

  const safeSelectedDeckId: DaglatroDeckId = isDeckUnlocked(selectedDeckId, unlockCtx)
    ? selectedDeckId
    : 'standard';
  const selectedDeck = DAGLATRO_DECK_MAP[safeSelectedDeckId] ?? DAGLATRO_DECK_MAP.standard;

  const unlockedStakes = useMemo(
    () => getUnlockedStakesForDeck(safeSelectedDeckId, profile?.deckWins),
    [safeSelectedDeckId, profile?.deckWins]
  );
  const safeSelectedStakeId: StakeId = isStakeUnlockedForDeck(
    safeSelectedDeckId,
    selectedStakeId,
    profile?.deckWins
  )
    ? selectedStakeId
    : unlockedStakes[0] ?? 'white';
  const selectedStake = STAKE_MAP[safeSelectedStakeId] ?? STAKE_MAP.white;

  const featuredBalatroCard =
    BALATRO_CARD_MAP['joker'] ?? BALATRO_CARD_MAP['blueprint'] ?? JOKER_SPECS[0];
  const balatroCollectible = BALATRO_CARD_MAP['joker'] ?? BALATRO_CARD_MAP['blueprint'];
  const featuredUmaCard =
    CARD_MAP['uma-eishin-flash-zirkus'] ?? CARD_MAP['uma-eishin-flash'];
  const featuredWarframeCard =
    CARD_MAP['wf-valkyr-prime'] ?? CARD_MAP['wf-excalibur'] ?? CARD_MAP['wf-uriel'];

  const handleNormalPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setNormalPointer({ x: nx * 100, y: ny * 100 });
    setNormalTilt({ x: (0.5 - ny) * 16, y: (nx - 0.5) * 18 });
  };

  const handleFolioPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setFolioPointer({ x: nx * 100, y: ny * 100 });
    setFolioTilt({ x: (0.5 - ny) * 20, y: (nx - 0.5) * 22 });
  };

  const handlePickDeck = (deckId: DaglatroDeckId) => {
    setSelectedDeckId(deckId);
    if (!isStakeUnlockedForDeck(deckId, selectedStakeId, profile?.deckWins)) {
      setSelectedStakeId('white');
    }
  };

  return (
    <div
      data-testid="daglatro-mode-screen"
      className="w-full space-y-3 animate-tactical-enter"
    >
      {/* Endfield Command Header Deck */}
      <ChamferPanel
        variant="dark"
        cut="lg"
        showMarks
        innerClassName="p-4 sm:p-6 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/3 opacity-25"
          style={{
            background:
              'radial-gradient(circle at 80% 35%, rgba(255,230,0,0.22), transparent 65%)',
          }}
        />

        <div className="relative z-10 space-y-4">
          <TacticalOrnamentStrip tone="light" pips={4} totalPips={6} />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-mono-num text-[10px] font-black uppercase tracking-[0.18em]">
                  SYS // DAGLATRO-08
                </span>
                <span className="font-mono-num text-[11px] uppercase tracking-[0.16em] text-white/60">
                  Selector de Operación Táctica
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-white uppercase">
                Elige el modo de partida
              </h2>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl leading-relaxed">
                Cada Boss Blind superado y cada victoria en Ante 8 otorga{' '}
                <span className="text-[#FFE600] font-semibold">Monedas del juego base</span>{' '}
                progresivas para seguir abriendo sobres en tu Folio.
              </p>
            </div>

            {/* Right Telemetry & Utility Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenCollection && (
                <TacticalButton variant="outline" size="sm" onClick={onOpenCollection}>
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  Colección ({unlockedJokerCount}/150)
                </TacticalButton>
              )}
              {onReplayTutorial && (
                <TacticalButton variant="outline" size="sm" onClick={onReplayTutorial}>
                  <Sparkles className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                  Jimbo
                </TacticalButton>
              )}
              {onOpenHelp && (
                <TacticalButton variant="outline" size="sm" onClick={onOpenHelp}>
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Guía
                </TacticalButton>
              )}
              {canCancel && (
                <TacticalButton
                  variant="hazard"
                  size="sm"
                  data-testid="daglatro-mode-resume-btn"
                  onClick={onCancel}
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Volver a partida
                </TacticalButton>
              )}
            </div>
          </div>

          {/* Live Telemetry Readout Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10">
            <div className="px-3 py-2 bg-[#141923] border border-white/10 flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-num uppercase text-white/55">Mejor Mano</span>
              <span className="font-mono-num text-sm font-bold text-[#38BDF8]">
                {(profile?.bestScore ?? 0).toLocaleString()}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141923] border border-white/10 flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-num uppercase text-white/55">Mejor Ante</span>
              <span className="font-mono-num text-sm font-bold text-[#FFE600]">
                Ante {profile?.highestAnte ?? 1}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141923] border border-white/10 flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-num uppercase text-white/55 flex items-center gap-1">
                <Trophy className="w-3 h-3 text-[#4ADE80]" aria-hidden="true" /> Victorias
              </span>
              <span className="font-mono-num text-sm font-bold text-[#4ADE80]">
                {profile?.runsWon ?? 0} / {profile?.runsPlayed ?? 0}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141923] border border-[#FFE600]/30 flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-num uppercase text-white/65 flex items-center gap-1">
                <Coins className="w-3 h-3 text-[#FFE600]" aria-hidden="true" /> Boss Coins
              </span>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#FFE600]">
                200 → 1600+
              </span>
            </div>
          </div>
        </div>
      </ChamferPanel>

      {/* Two Endfield Mode Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        {/* MODO NORMAL — Endfield Tactical Industrial Slate */}
        <div
          onPointerMove={handleNormalPointerMove}
          onPointerLeave={() => {
            setNormalPointer({ x: 50, y: 50 });
            setNormalTilt({ x: 3, y: 6 });
          }}
          className="group p-[1px] chamfer-lg bg-[#3A4352] hover:bg-[#FFE600] transition-colors shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
        >
          <div className="relative h-full chamfer-lg bg-[#12161E] text-white p-5 sm:p-6 flex flex-col justify-between gap-5 overflow-hidden">
            <RegistrationMarks tone="light" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-1 tactical-hatch opacity-70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-40 group-hover:opacity-75 transition-opacity"
              style={{
                background: `radial-gradient(circle at ${normalPointer.x}% ${normalPointer.y}%, rgba(56,189,248,0.20), rgba(255,230,0,0.08) 42%, transparent 72%)`,
              }}
            />

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#38BDF8] shrink-0" />
                  <span className="font-mono-num text-[11px] font-bold uppercase tracking-[0.16em] text-[#7DD3FC]">
                    Protocolo 01 · Estándar
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <DiamondPips filled={3} total={5} tone="light" />
                  <span className="px-2 py-0.5 bg-white/10 border border-white/15 text-[11px] font-mono-num text-[#FFE600] font-bold">
                    {unlockedJokerCount}/150 Jokers
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:gap-5">
                <div className="w-[82px] sm:w-[92px] shrink-0 drop-shadow-[0_12px_22px_rgba(0,0,0,0.75)]">
                  {balatroCollectible ? (
                    <CollectibleCard
                      card={balatroCollectible}
                      finishId="metallic-foil"
                      serial={1}
                      interactiveTilt={false}
                      externalTilt={normalTilt}
                      externalPointer={normalPointer}
                      enableWebGL
                      fluidSize
                      eager
                    />
                  ) : featuredBalatroCard ? (
                    <ResilientImage
                      src={featuredBalatroCard.imageUrl}
                      alt={featuredBalatroCard.title}
                      className="w-full aspect-[63/88] object-contain"
                    />
                  ) : null}
                </div>

                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white group-hover:text-[#FFE600] transition-colors uppercase">
                    Modo Normal
                  </h3>
                  <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                    Experiencia Balatro pura con baraja clásica de 52 cartas, Blind Bosses y el catálogo oficial de 150 Comodines.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] font-mono-num text-white/75">
                <div className="p-2 bg-[#171D28] border border-white/10">
                  <span className="text-[#FFE600] font-bold block">POOL BALATRO</span>
                  {unlockedJokerCount} comodines desbloqueados activos
                </div>
                <div className="p-2 bg-[#171D28] border border-white/10">
                  <span className="text-[#38BDF8] font-bold block">SOBRES CLÁSICOS</span>
                  Buffoon, Arcana, Celestial, Standard y Spectral
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-1">
              <TacticalButton
                variant={selectedDeck.folioOnly ? 'outline' : 'hazard'}
                size="md"
                disabled={Boolean(selectedDeck.folioOnly)}
                data-testid="daglatro-mode-btn-normal"
                onClick={() => {
                  if (selectedDeck.folioOnly) return;
                  onSelectMode('normal', safeSelectedDeckId, safeSelectedStakeId);
                }}
                className="w-full"
              >
                {selectedDeck.folioOnly ? (
                  <>
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>{selectedDeck.name} es exclusiva de Modo Folio</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Desplegar Modo Normal</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </TacticalButton>
            </div>
          </div>
        </div>

        {/* MODO FOLIO — Endfield Prismatic Extended Console */}
        <div
          onPointerEnter={() => setFolioHovering(true)}
          onPointerLeave={() => {
            setFolioHovering(false);
            setFolioPointer({ x: 50, y: 50 });
            setFolioTilt({ x: 4, y: -6 });
          }}
          onPointerMove={handleFolioPointerMove}
          className="group p-[1px] chamfer-lg bg-[#34D399]/80 hover:bg-[#FFE600] transition-colors shadow-[0_14px_38px_rgba(16,185,129,0.22)]"
        >
          <div className="relative h-full chamfer-lg bg-[#0B1218] text-white p-5 sm:p-6 flex flex-col justify-between gap-5 overflow-hidden">
            <RegistrationMarks tone="light" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#10B981] via-[#FFE600] to-[#EC4899]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: folioHovering ? 0.92 : 0.62,
                background: `radial-gradient(circle at ${folioPointer.x}% ${folioPointer.y}%, rgba(250,204,21,0.28), rgba(16,185,129,0.22) 38%, rgba(168,85,247,0.18) 70%, rgba(11,18,24,0.94) 100%)`,
              }}
            />

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-gradient-to-br from-[#34D399] to-[#FACC15] shrink-0" />
                  <span className="font-mono-num text-[11px] font-bold uppercase tracking-[0.16em] text-[#6EE7B7]">
                    Protocolo 02 · Folio Crossover
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 bg-[#10B981]/20 border border-[#34D399]/50 text-[10px] sm:text-[11px] font-mono-num text-[#6EE7B7] font-bold">
                    {unlockedUmamusumeCount}/38 Uma · {unlockedWarframeCount}/25 WF · {unlockedHonkaiCount}/{HONKAI_STANDARD_JOKER_COUNT} HSR · {unlockedFateUbwCount}/10 UBW
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="relative flex items-center shrink-0">
                  {featuredUmaCard && (
                    <div className="w-[74px] sm:w-[84px] shrink-0 drop-shadow-[0_12px_22px_rgba(0,0,0,0.8)] relative z-10">
                      <CollectibleCard
                        card={featuredUmaCard}
                        finishId="starlight"
                        serial={38}
                        interactiveTilt={false}
                        externalTilt={folioTilt}
                        externalPointer={folioPointer}
                        enableWebGL
                        fluidSize
                        eager
                      />
                    </div>
                  )}
                  {featuredWarframeCard && (
                    <div className="w-[62px] sm:w-[70px] -ml-5 mt-3 shrink-0 drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)] opacity-90 group-hover:translate-x-1.5 transition-transform">
                      <CollectibleCard
                        card={featuredWarframeCard}
                        finishId="etched"
                        serial={25}
                        interactiveTilt={false}
                        externalTilt={folioTilt}
                        externalPointer={folioPointer}
                        enableWebGL={false}
                        fluidSize
                        eager
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-display text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-[#6EE7B7] via-[#FDE047] to-[#F472B6] bg-clip-text text-transparent uppercase">
                    Modo Folio
                  </h3>
                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                    Tus cartas de <strong>Umamusume</strong>, <strong>Warframe</strong>, <strong>Honkai: Star Rail</strong> y <strong>Fate: UBW</strong> se convierten en Comodines con sinergias propias, Prime con edición garantizada y ediciones <strong>En Llamas</strong>, <strong>Lenticular</strong> y <strong>Forjada</strong>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/15 text-[11px] font-mono-num text-white/80">
                <div className="p-2 bg-[#121D24]/90 border border-[#34D399]/35">
                  <span className="text-[#6EE7B7] font-bold block">SOBRES FOLIO</span>
                  Umamusume, Warframe, HSR &amp; Fate: UBW (Normal, Jumbo y Mega)
                </div>
                <div className="p-2 bg-[#121D24]/90 border border-[#F59E0B]/35">
                  <span className="text-[#FDE047] font-bold block">POOL ACTIVO</span>
                  {unlockedUmamusumeCount + unlockedWarframeCount + unlockedHonkaiCount + unlockedFateUbwCount > 0
                    ? `${unlockedUmamusumeCount} Uma + ${unlockedWarframeCount} WF + ${unlockedHonkaiCount} HSR + ${unlockedFateUbwCount} UBW`
                    : 'Abre sobres base para llenar tu pool Folio'}
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-1">
              <button
                type="button"
                data-testid="daglatro-mode-btn-folio"
                onClick={() => onSelectMode('folio', safeSelectedDeckId, safeSelectedStakeId)}
                className="chamfer-btn tactical-sweep w-full px-5 py-2.5 text-xs sm:text-sm font-bold tracking-tight inline-flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] hover:brightness-110 transition-all shadow-[0_0_24px_rgba(16,185,129,0.3)]"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Desplegar Modo Folio</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Wide Baraja & Stake Bar BELOW mode selection */}
      <ChamferPanel
        variant="dark"
        cut="md"
        showMarks
        innerClassName="p-3 sm:p-4"
      >
        <div
          data-testid="daglatro-deck-stake-bar"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {/* Left: [Imagen de la baraja] Baraja · Nombre de la baraja */}
          <button
            type="button"
            data-testid="daglatro-open-deck-carousel-btn"
            onClick={() => setDeckCarouselOpen(true)}
            className="group w-full flex items-center justify-between gap-4 text-left px-4 sm:px-5 py-3 bg-[#141923] border border-white/15 hover:border-[#FFE600] hover:bg-[#19202D] transition-colors cursor-pointer min-w-0"
          >
            <div className="flex items-center gap-4 min-w-0">
              <DeckArtworkCard deckId={safeSelectedDeckId} size="md" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-mono-num uppercase tracking-[0.16em] text-[#FFE600] font-bold">
                    Baraja
                  </span>
                  {selectedDeck.folioOnly && (
                    <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-black uppercase bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316]">
                      Solo Folio
                    </span>
                  )}
                </div>
                <div
                  data-testid="daglatro-selected-deck-name"
                  className="font-display text-base sm:text-lg font-black text-white group-hover:text-[#FFE600] transition-colors truncate"
                >
                  {selectedDeck.name}
                </div>
                <div
                  data-testid="daglatro-selected-deck-desc"
                  className="text-[11px] font-mono-num text-white/65 truncate"
                >
                  {selectedDeck.summaryTag}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-white/40 group-hover:text-[#FFE600] shrink-0 transition-colors" aria-hidden="true" />
          </button>

          {/* Right: Nombre de la Stake [Imagen de la Stake] */}
          <button
            type="button"
            data-testid="daglatro-open-stake-selector-btn"
            onClick={() => setStakeModalOpen(true)}
            className="group w-full flex items-center justify-between gap-4 text-right px-4 sm:px-5 py-3 bg-[#141923] border border-white/15 hover:border-[#FFE600] hover:bg-[#19202D] transition-colors cursor-pointer min-w-0"
          >
            <ChevronLeft className="w-5 h-5 text-white/40 group-hover:text-[#FFE600] shrink-0 transition-colors" aria-hidden="true" />
            <div className="flex items-center justify-end gap-4 min-w-0">
              <div className="min-w-0 space-y-0.5">
                <div className="text-[10.5px] font-mono-num uppercase tracking-[0.16em] text-white/65 font-bold">
                  Stake ({unlockedStakes.length}/{STAKE_SPECS.length})
                </div>
                <div
                  data-testid="daglatro-selected-stake-name"
                  className="font-display text-base sm:text-lg font-black text-white group-hover:text-[#FFE600] transition-colors truncate"
                >
                  {selectedStake.name}
                </div>
                <div className="text-[11px] font-mono-num text-white/65 truncate">
                  {selectedStake.shortRuleEs}
                </div>
              </div>
              <StakeChipArtwork stakeId={safeSelectedStakeId} size="lg" />
            </div>
          </button>
        </div>
      </ChamferPanel>

      {deckCarouselOpen && (
        <DaglatroDeckCarouselModal
          selectedDeckId={safeSelectedDeckId}
          unlockCtx={unlockCtx}
          onSelectDeck={handlePickDeck}
          onClose={() => setDeckCarouselOpen(false)}
        />
      )}

      {stakeModalOpen && (
        <DaglatroStakeSelectorModal
          deckId={safeSelectedDeckId}
          selectedStakeId={safeSelectedStakeId}
          deckWins={profile?.deckWins}
          onSelectStake={setSelectedStakeId}
          onClose={() => setStakeModalOpen(false)}
        />
      )}
    </div>
  );
}

export function DaglatroModeSelectorModal({
  unlockedJokerCount,
  unlockedUmamusumeCount,
  unlockedWarframeCount = 0,
  unlockedHonkaiCount = 0,
  canCancel,
  onSelectMode,
  onCancel,
}: {
  unlockedJokerCount: number;
  unlockedUmamusumeCount: number;
  unlockedWarframeCount?: number;
  unlockedHonkaiCount?: number;
  canCancel: boolean;
  onSelectMode: (mode: DaglatroMode, deckId?: DaglatroDeckId, stakeId?: StakeId) => void;
  onCancel: () => void;
}) {
  return (
    <DaglatroModeScreen
      unlockedJokerCount={unlockedJokerCount}
      unlockedUmamusumeCount={unlockedUmamusumeCount}
      unlockedWarframeCount={unlockedWarframeCount}
      unlockedHonkaiCount={unlockedHonkaiCount}
      canCancel={canCancel}
      onSelectMode={onSelectMode}
      onCancel={onCancel}
    />
  );
}
