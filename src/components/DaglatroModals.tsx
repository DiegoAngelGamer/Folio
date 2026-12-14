import { useMemo, useState } from 'react';
import { Award, Layers, Lock, Search, Sparkles, X } from 'lucide-react';
import {
  ANTE_BASE_CHIPS,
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
  type JokerSpec,
} from '../data/daglatroCatalog';
import {
  formatCardLabel,
  formatRankLabel,
  getActiveBossSpec,
  getCardEnhancement,
  getCardSeal,
  getHandChipsAndMult,
  getPlayingCardEdition,
  getSuitSymbol,
  SUITS,
  type DaglatroRunState,
} from '../utils/daglatroEngine';
import type { BalatroJokerRarity } from '../data/balatroCatalog';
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
}: {
  run: DaglatroRunState;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'hands' | 'blinds' | 'deck' | 'vouchers'>('hands');
  const activeBoss = getActiveBossSpec({
    ante: run.ante,
    blindType: 'boss',
    anteBosses: run.anteBosses,
  });
  const baseChips = ANTE_BASE_CHIPS[Math.min(ANTE_BASE_CHIPS.length - 1, Math.max(0, run.ante - 1))];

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
                Run Info · Ante {run.ante}/8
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
                    className={`p-3.5 border ${
                      run.blindType === 'boss'
                        ? 'bg-[#281920] border-[#FFE600]'
                        : 'bg-[#161B24] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <img
                        src={activeBoss.iconUrl}
                        alt={activeBoss.name}
                        className="w-8 h-8 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <div className="text-sm font-bold text-white">{activeBoss.name}</div>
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
                                  ed === 'polychrome'
                                    ? 'border-[#F472B6]'
                                    : ed === 'holographic'
                                    ? 'border-[#C084FC]'
                                    : ed === 'foil'
                                    ? 'border-[#38BDF8]'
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
  onClose,
}: {
  discoveredJokerIds: string[];
  onClose: () => void;
}) {
  const [rarityFilter, setRarityFilter] = useState<'ALL' | BalatroJokerRarity>('ALL');
  const [query, setQuery] = useState('');
  const [selectedJoker, setSelectedJoker] = useState<JokerSpec | null>(null);

  const discoveredSet = useMemo(() => new Set(discoveredJokerIds), [discoveredJokerIds]);
  const pct = Math.round((discoveredSet.size / JOKER_SPECS.length) * 100);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return JOKER_SPECS.filter((j) => {
      if (rarityFilter !== 'ALL' && j.rarity !== rarityFilter) return false;
      if (!q) return true;
      const isFound = discoveredSet.has(j.id);
      if (!isFound) return `#${String(j.number).padStart(3, '0')}`.includes(q);
      return (
        j.name.toLowerCase().includes(q) ||
        j.effectText.toLowerCase().includes(q) ||
        `#${String(j.number).padStart(3, '0')}`.includes(q)
      );
    });
  }, [rarityFilter, query, discoveredSet]);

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
                  Colección de Comodines · {discoveredSet.size}/150 ({pct}%)
                </h3>
                <p className="text-xs text-white/65">
                  Solo los Comodines que hayas conseguido en Sobres de Balatro (juego base) aparecen en Buffoon Packs y Tienda.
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
                  {r === 'ALL' ? 'Todos (150)' : r}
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
              const found = discoveredSet.has(joker.id);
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
                  <span className={`mt-1 px-1.5 py-0.5 text-[9px] font-mono-num font-bold ${style.badge}`}>
                    {joker.rarity}
                  </span>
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
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {selectedJoker.name}
                    </span>
                    <span className="text-xs font-mono-num text-[#FBBF24]">
                      Tienda ${selectedJoker.cost} · Venta ${selectedJoker.sellValue}
                    </span>
                  </div>
                  <p className="text-xs text-white/85">{selectedJoker.effectText}</p>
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
