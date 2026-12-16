import { useMemo, useState } from 'react';
import { Award, Layers, Lock, Play, Search, Sparkles, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import {
  BIG_BLIND_ICON_URL,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  JOKER_SPECS,
  PLANET_MAP,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  SEAL_SPECS,
  SMALL_BLIND_ICON_URL,
  VOUCHER_MAP,
  type DaglatroMode,
  type JokerSpec,
} from '../data/daglatroCatalog';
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
  type DaglatroRunState,
} from '../utils/daglatroEngine';
import { getLiveJokerDescription, StyledEffectText } from '../utils/daglatroJokerText';
import type { BalatroJokerRarity } from '../data/balatroCatalog';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, TacticalButton } from './TacticalUI';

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
  const baseChips = getAnteBaseChips(run.ante);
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
              { id: 'hands' as const, label: 'Manos de Póker (10)' },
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
                {POKER_HAND_ORDER.map((handName) => {
                  const spec = POKER_HAND_SPECS[handName];
                  const state = run.handLevels[handName];
                  const vals = getHandChipsAndMult(handName, state.level);
                  const planet = PLANET_MAP[spec.planetId];
                  return (
                    <div
                      key={handName}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 bg-[#161B24] border border-white/10"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 bg-white/10 text-[#FFE600] font-mono-num text-[11px] font-bold shrink-0">
                          Nv.{state.level}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-white truncate">
                            {handName}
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
                    <img
                      src={SMALL_BLIND_ICON_URL}
                      alt="Small Blind"
                      className="w-8 h-8 object-contain"
                      referrerPolicy="no-referrer"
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
                    <img
                      src={BIG_BLIND_ICON_URL}
                      alt="Big Blind"
                      className="w-8 h-8 object-contain"
                      referrerPolicy="no-referrer"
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
                        <img
                          src={activeBoss.iconUrl}
                          alt={activeBoss.name}
                          className="w-8 h-8 object-contain"
                          referrerPolicy="no-referrer"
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
                                  ed === 'ablaze'
                                    ? 'border-[#FB923C]'
                                    : ed === 'polychrome'
                                    ? 'border-[#F472B6]'
                                    : ed === 'holographic'
                                    ? 'border-[#C084FC]'
                                    : ed === 'foil'
                                    ? 'border-[#A855F7]'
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
                          <img
                            src={v.imageUrl}
                            alt={v.name}
                            referrerPolicy="no-referrer"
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
  onClose,
}: {
  discoveredJokerIds: string[];
  discoveredUmamusumeIds?: string[];
  discoveredWarframeIds?: string[];
  onClose: () => void;
}) {
  const [catalogTab, setCatalogTab] = useState<'balatro' | 'umamusume' | 'warframe'>('balatro');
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
  const activePool =
    catalogTab === 'umamusume'
      ? UMAMUSUME_JOKER_SPECS
      : catalogTab === 'warframe'
      ? WARFRAME_JOKER_SPECS
      : JOKER_SPECS;
  const activeSet =
    catalogTab === 'umamusume'
      ? discoveredUmaSet
      : catalogTab === 'warframe'
      ? discoveredWarframeSet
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
                    : `Colección de Comodines · ${activeSet.size}/${activePool.length} (${pct}%)`}
                </h3>
                <p className="text-xs text-white/65">
                  {catalogTab === 'umamusume'
                    ? 'Solo las cartas de Umamusume desbloqueadas en tu Folio del juego base aparecen en Sobres Umamusume del Modo Folio.'
                    : catalogTab === 'warframe'
                    ? 'Solo los Warframes desbloqueados en tu Folio aparecen en Sobres Warframe del Modo Folio. Los Prime son raros y siempre salen con Edición.'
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
                    <img
                      src={joker.imageUrl}
                      alt={joker.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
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
                <img
                  src={selectedJoker.imageUrl}
                  alt={selectedJoker.name}
                  referrerPolicy="no-referrer"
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

export function DaglatroModeSelectorModal({
  unlockedJokerCount,
  unlockedUmamusumeCount,
  unlockedWarframeCount = 0,
  canCancel,
  onSelectMode,
  onCancel,
}: {
  unlockedJokerCount: number;
  unlockedUmamusumeCount: number;
  unlockedWarframeCount?: number;
  canCancel: boolean;
  onSelectMode: (mode: DaglatroMode) => void;
  onCancel: () => void;
}) {
  const [folioPointer, setFolioPointer] = useState({ x: 50, y: 50 });
  const [folioTilt, setFolioTilt] = useState({ x: 4, y: -6 });
  const [folioHovering, setFolioHovering] = useState(false);

  const featuredUmaCard =
    CARD_MAP['uma-eishin-flash-zirkus'] ?? CARD_MAP['uma-eishin-flash'];

  const handleFolioPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setFolioPointer({ x: nx * 100, y: ny * 100 });
    setFolioTilt({
      x: (0.5 - ny) * 20,
      y: (nx - 0.5) * 22,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Seleccionar modo de DAGlatro"
      data-testid="daglatro-mode-selector-modal"
      onClick={() => {
        if (canCancel) onCancel();
      }}
    >
      <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          innerClassName="p-4 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
            <div>
              <div className="text-[11px] font-mono-num uppercase tracking-[0.14em] text-[#FFE600] font-bold">
                Nueva partida en DAGlatro
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                Elige el modo de juego
              </h3>
            </div>
            {canCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-8 h-8 flex items-center justify-center border border-white/20 text-white/80 hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors"
                aria-label="Cancelar"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* MODO NORMAL — diseño fiel a la interfaz táctica / Balatro del juego */}
            <button
              type="button"
              data-testid="daglatro-mode-btn-normal"
              onClick={() => onSelectMode('normal')}
              className="group relative text-left bg-[#161B24] hover:bg-[#1B2230] border-2 border-white/25 hover:border-[#FFE600] p-4 sm:p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_10px_28px_rgba(0,0,0,0.4)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 bg-[#0077CC] text-white text-[10px] font-mono-num font-bold uppercase tracking-wider">
                    Estándar
                  </span>
                  <span className="text-[11px] font-mono-num text-[#FFE600] font-bold">
                    {unlockedJokerCount}/150 Jokers
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-12 h-16 bg-[#10141C] border border-white/20 flex items-center justify-center shrink-0">
                    <Play className="w-5 h-5 text-[#FFE600]" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold text-white group-hover:text-[#FFE600] transition-colors">
                      Normal
                    </div>
                    <p className="text-xs text-white/75 leading-snug mt-0.5">
                      Experiencia Balatro clásica fiel a la baraja estándar y los 150 Comodines oficiales.
                    </p>
                  </div>
                </div>

                <ul className="space-y-1.5 text-[11px] font-mono-num text-white/70 pt-2 border-t border-white/10">
                  <li>• Pool exclusivo de Comodines de Balatro ({unlockedJokerCount} desbloqueados)</li>
                  <li>• Sobres Buffoon, Arcana, Celestial, Standard y Spectral</li>
                  <li>• Reglas clásicas y equilibrio original de Ante 1–8</li>
                </ul>
              </div>

              <div className="w-full py-2 px-3 bg-[#FFE600] text-[#111316] font-mono-num text-xs font-bold uppercase tracking-wider text-center group-hover:bg-white transition-colors">
                Jugar Modo Normal
              </div>
            </button>

            {/* MODO FOLIO — shader real de acabado de cartas WebGL + aura holográfica */}
            <button
              type="button"
              data-testid="daglatro-mode-btn-folio"
              onClick={() => onSelectMode('folio')}
              onPointerEnter={() => setFolioHovering(true)}
              onPointerLeave={() => {
                setFolioHovering(false);
                setFolioPointer({ x: 50, y: 50 });
                setFolioTilt({ x: 4, y: -6 });
              }}
              onPointerMove={handleFolioPointerMove}
              className="group relative overflow-hidden text-left bg-[#0C1418] border-2 border-[#34D399]/75 hover:border-[#FDE047] p-4 sm:p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_0_32px_rgba(16,185,129,0.28)] hover:shadow-[0_0_44px_rgba(250,204,21,0.38)]"
            >
              {/* Fondo iridiscente dinámico vinculado al puntero */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: folioHovering ? 0.92 : 0.68,
                  background: `radial-gradient(circle at ${folioPointer.x}% ${folioPointer.y}%, rgba(250,204,21,0.34), rgba(16,185,129,0.26) 38%, rgba(168,85,247,0.22) 72%, rgba(12,20,24,0.92) 100%)`,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1/2 opacity-30 group-hover:opacity-55 transition-opacity"
                style={{
                  background:
                    'conic-gradient(from 40deg at 50% 50%, rgba(52,211,153,0.45), rgba(250,204,21,0.45), rgba(244,114,182,0.45), rgba(56,189,248,0.45), rgba(52,211,153,0.45))',
                  filter: 'blur(28px)',
                }}
              />

              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 bg-gradient-to-r from-[#10B981] via-[#F59E0B] to-[#EC4899] text-white text-[10px] font-mono-num font-bold uppercase tracking-wider shadow">
                    Folio · Uma &amp; Warframe
                  </span>
                  <span className="text-[11px] font-mono-num text-[#6EE7B7] font-bold">
                    {unlockedUmamusumeCount}/38 Uma · {unlockedWarframeCount}/25 WF
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  {featuredUmaCard && (
                    <div className="w-[74px] shrink-0 drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]">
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
                  <div className="min-w-0">
                    <div className="font-display text-2xl font-bold bg-gradient-to-r from-[#6EE7B7] via-[#FDE047] to-[#F472B6] bg-clip-text text-transparent">
                      Folio
                    </div>
                    <p className="text-xs text-white/85 leading-snug mt-0.5">
                      Usa tus cartas de <strong>Umamusume</strong> y <strong>Warframe</strong> del Folio como Comodines con efectos únicos, Prime raros y la edición <strong>En Llamas</strong>.
                    </p>
                  </div>
                </div>

                <ul className="space-y-1.5 text-[11px] font-mono-num text-white/85 pt-2 border-t border-white/15">
                  <li>• Sobres Umamusume y Sobres Warframe (Normal, Jumbo y Mega) en la Tienda</li>
                  <li>• Los Warframe Prime son raros en sobres y siempre salen con Edición especial</li>
                  <li>
                    •{' '}
                    {unlockedUmamusumeCount + unlockedWarframeCount > 0
                      ? `${unlockedUmamusumeCount} Umamusume y ${unlockedWarframeCount} Warframe listos en tu pool`
                      : 'Abre sobres en Sobres del juego base para llenar tu pool Folio'}
                  </li>
                </ul>
              </div>

              <div className="relative z-10 w-full py-2 px-3 bg-gradient-to-r from-[#10B981] via-[#FACC15] to-[#EC4899] text-[#111316] font-mono-num text-xs font-bold uppercase tracking-wider text-center shadow group-hover:brightness-110 transition-all">
                Jugar Modo Folio
              </div>
            </button>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}
