import { useMemo, useState } from 'react';
import { Award, Check, Compass, Grid, HelpCircle } from 'lucide-react';
import { ACHIEVEMENTS, CARD_MAP, WILDCARD_CARD } from '../data/catalog';
import { FINISHES, FINISH_MAP, LIMITED_FINISHES } from '../data/finishes';
import type { CollectorState, FinishId, OwnedCardInstance, RarityTier } from '../types/cards';
import {
  computeCollectionStats,
  getAchievementProgress,
  getUnclaimedAchievements,
  isChristmasEventActive,
  isDaglatroUnlocked,
} from '../utils/gameLogic';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalOrnamentStrip, TacticalSectionHeader } from './TacticalUI';

interface CollectionHubProps {
  state: CollectorState;
  initialTab?: 'cards' | 'wildcard' | 'stats';
  onInspectCard: (card: OwnedCardInstance) => void;
  onInspectWildcard: (finishId: FinishId) => void;
  onClaimAchievement: (achievementId: string) => void;
  onOpenHelp?: () => void;
}

const TIER_FILTERS: Array<
  'Todas' | RarityTier | 'Xenoblade' | 'DDLC' | 'Ace Attorney' | 'Honkai: Star Rail' | 'Ado' | 'Umamusume' | 'BioShock' | 'Warframe' | 'Pokémon' | 'Balatro' | 'Matemáticas' | 'Prodigioso'
> = [
  'Todas',
  'Xenoblade',
  'DDLC',
  'Ace Attorney',
  'Honkai: Star Rail',
  'Ado',
  'Umamusume',
  'BioShock',
  'Warframe',
  'Pokémon',
  'Balatro',
  'Matemáticas',
  'Prodigioso',
  'Estándar',
  'Especial',
  'Rara',
  'Ultra Rara',
  'Mítica',
];

export function CollectionHub({
  state,
  initialTab = 'cards',
  onInspectCard,
  onInspectWildcard,
  onClaimAchievement,
  onOpenHelp,
}: CollectionHubProps) {
  const [tab, setTab] = useState<'cards' | 'wildcard' | 'stats'>(initialTab);
  const [filter, setFilter] = useState<
    'Todas' | RarityTier | 'Xenoblade' | 'DDLC' | 'Ace Attorney' | 'Honkai: Star Rail' | 'Ado' | 'Umamusume' | 'BioShock' | 'Warframe' | 'Pokémon' | 'Balatro' | 'Matemáticas' | 'Prodigioso'
  >('Todas');

  const stats = useMemo(() => computeCollectionStats(state.cards), [state.cards]);
  const isBalatroUnlocked = useMemo(
    () =>
      Boolean(
        state.balatroUnlocked ||
          stats.balatroCount > 0 ||
          state.unlockedAchievements.includes('ach-balatro-jimbo')
      ),
    [state.balatroUnlocked, stats.balatroCount, state.unlockedAchievements]
  );
  const isDaglatroAchUnlocked = useMemo(() => isDaglatroUnlocked(state), [state]);

  const filteredCards = useMemo(() => {
    const sorted = [...state.cards].sort(
      (a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order
    );
    if (filter === 'Todas') return sorted;
    if (filter === 'Xenoblade') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Xenoblade');
    }
    if (filter === 'DDLC') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'DDLC');
    }
    if (filter === 'Ace Attorney') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Ace Attorney');
    }
    if (filter === 'Honkai: Star Rail') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Honkai: Star Rail');
    }
    if (filter === 'Ado') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Ado');
    }
    if (filter === 'Umamusume') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Umamusume');
    }
    if (filter === 'BioShock') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'BioShock');
    }
    if (filter === 'Warframe') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Warframe');
    }
    if (filter === 'Pokémon') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Pokémon');
    }
    if (filter === 'Balatro') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Balatro');
    }
    if (filter === 'Matemáticas') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.series === 'Matemáticas');
    }
    if (filter === 'Prodigioso') {
      return sorted.filter((c) => CARD_MAP[c.cardId]?.isProdigious);
    }
    if (filter === 'Especial') {
      return sorted.filter(
        (c) => FINISH_MAP[c.finishId].tier === 'Especial' || CARD_MAP[c.cardId]?.series === 'Especial'
      );
    }
    return sorted.filter((c) => FINISH_MAP[c.finishId].tier === filter);
  }, [state.cards, filter]);

  const ownedFinishSet = useMemo(() => new Set(state.cards.map((c) => c.finishId)), [state.cards]);
  const unclaimedAchievementIds = useMemo(() => getUnclaimedAchievements(state), [state]);
  const unclaimedAchievementSet = useMemo(
    () => new Set(unclaimedAchievementIds),
    [unclaimedAchievementIds]
  );

  const sortedAchievements = useMemo(() => {
    const rank = (achId: string) => {
      if (unclaimedAchievementSet.has(achId)) return 0;
      if (state.claimedAchievements.includes(achId)) return 2;
      const isUnlocked = state.unlockedAchievements.includes(achId);
      const isHiddenMystery =
        (achId.startsWith('ach-balatro-') && !isBalatroUnlocked && !isUnlocked) ||
        (achId.startsWith('ach-daglatro-') && !isDaglatroAchUnlocked && !isUnlocked);
      if (isHiddenMystery) return 3;
      return 1;
    };
    return [...ACHIEVEMENTS].sort((a, b) => rank(a.id) - rank(b.id));
  }, [
    unclaimedAchievementSet,
    state.claimedAchievements,
    state.unlockedAchievements,
    isBalatroUnlocked,
    isDaglatroAchUnlocked,
  ]);

  return (
    <section className="space-y-6">
      <TacticalSectionHeader
        title="Colección y Archivo"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-collection"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
            <ChamferPanel variant="slate" cut="sm" className="w-full sm:w-auto" innerClassName="p-1 flex sm:inline-flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x">
              <button
                type="button"
                onClick={() => setTab('cards')}
                data-testid="subtab-cards"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'cards'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mis cartas ({state.cards.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('wildcard')}
                data-testid="subtab-wildcard"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'wildcard'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Comodín</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('stats')}
                data-testid="subtab-stats"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'stats'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Estadísticas y Logros</span>
                {unclaimedAchievementIds.length > 0 && (
                  <span
                    data-testid="subtab-stats-alert"
                    title={`${unclaimedAchievementIds.length} logro(s) pendiente(s) por reclamar`}
                    aria-label={`${unclaimedAchievementIds.length} logros pendientes`}
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none shrink-0"
                  >
                    !
                  </span>
                )}
              </button>
            </ChamferPanel>
          </div>
        }
      />

      {/* TAB 1: OWNED CARDS */}
      {tab === 'cards' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {TIER_FILTERS.filter((item) => item !== 'Balatro' || isBalatroUnlocked).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  filter === item
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {filteredCards.length === 0 ? (
            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center text-sm text-[#525866] dark:text-[#9AA3AF]">
              No tienes cartas en esta categoría todavía. Abre más sobres para completar el archivo.
            </ChamferPanel>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6">
              {filteredCards.map((card, idx) => {
                const def = CARD_MAP[card.cardId];
                if (!def) return null;
                return (
                  <div
                    key={card.instanceId}
                    style={{ '--stagger-i': Math.min(idx, 10) } as React.CSSProperties}
                    className="animate-tactical-enter flex flex-col items-center gap-2"
                  >
                    <CollectibleCard
                      card={def}
                      finishId={card.finishId}
                      serial={card.serial}
                      pulledAt={card.pulledAt}
                      size="md"
                      onClick={() => onInspectCard(card)}
                    />
                    <div className="text-center">
                      <p className="text-xs font-medium text-[#111316] dark:text-[#F1F5F9]">{def.title}</p>
                      <p className="text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                        {FINISH_MAP[card.finishId].name}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">#{String(card.serial).padStart(4, '0')}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WILDCARD INSPECTOR OF ALL 21 FINISHES */}
      {tab === 'wildcard' && (
        <div className="space-y-6" data-testid="wildcard-gallery">
          <ChamferPanel
            variant="light"
            cut="md"
            staggerIndex={0}
            innerClassName="px-5 py-3.5 flex items-center justify-between gap-4"
          >
            <TacticalOrnamentStrip tone="dark" pips={5} totalPips={5} className="flex-1" />
            <TacticalButton
              type="button"
              variant="hazard"
              size="sm"
              onClick={() => onInspectWildcard('lenticular')}
              data-testid="open-wildcard-360"
              className="shrink-0"
            >
              Abrir inspector universal
            </TacticalButton>
          </ChamferPanel>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FINISHES.map((finish, idx) => {
              const discovered = ownedFinishSet.has(finish.id);
              const pips = Math.max(1, Math.ceil((finish.order / 21) * 5));
              return (
                <ChamferPanel
                  key={finish.id}
                  variant="light"
                  cut="md"
                  showMarks
                  staggerIndex={Math.min(idx, 10)}
                  innerClassName="p-5 flex gap-4 items-center"
                >
                  <CollectibleCard
                    card={WILDCARD_CARD}
                    finishId={finish.id}
                    serial={finish.order}
                    size="sm"
                    onClick={() => onInspectWildcard(finish.id)}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                      <div>
                        <span className="font-mono-num text-[#111316] dark:text-[#FFE600] font-semibold">
                          {String(finish.order).padStart(2, '0')}/21
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{finish.tier}</span>
                      </div>
                      <DiamondPips filled={pips} total={5} tone="dark" />
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                      {finish.name}
                    </h4>
                    <p className="text-xs text-[#525866] dark:text-[#9AA3AF] leading-relaxed line-clamp-3">
                      {finish.description}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`text-[10.5px] font-mono-num px-1.5 py-0.5 ${
                          discovered
                            ? 'bg-[#FFE600] text-[#111316] font-semibold'
                            : 'bg-[#F4F6F8] dark:bg-[#222834] text-[#525866] dark:text-[#9AA3AF]'
                        }`}
                      >
                        {discovered ? 'OBTENIDO' : 'SIN DESCUBRIR'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectWildcard(finish.id)}
                        className="text-xs font-medium text-[#111316] dark:text-[#E2E8F0] underline underline-offset-4 hover:text-[#525866] dark:hover:text-[#FFE600] cursor-pointer"
                      >
                        Inspeccionar
                      </button>
                    </div>
                  </div>
                </ChamferPanel>
              );
            })}
          </div>

          {/* LIMITED EDITIONS SECTION */}
          {(() => {
            const christmasActive = isChristmasEventActive();
            const unlockedLimitedCount = LIMITED_FINISHES.filter((f) =>
              ownedFinishSet.has(f.id)
            ).length;
            return (
              <div className="space-y-4 pt-2" data-testid="limited-editions-section">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`w-2 h-2 shrink-0 ${
                      christmasActive ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    Ediciones Limitadas
                  </h3>
                  <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">
                    {unlockedLimitedCount}/{LIMITED_FINISHES.length} descubiertas
                  </span>
                  {christmasActive && (
                    <span className="chamfer-sm px-2 py-0.5 text-[10px] font-mono-num font-semibold uppercase tracking-[0.08em] bg-[#064E3B] text-[#FDE68A] border border-[#10B981]/50">
                      Evento Navideño · 18 dic – 6 ene
                    </span>
                  )}
                  <div className="flex-1 h-1.5 tactical-hatch" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
                  {LIMITED_FINISHES.map((finish, idx) => {
                    const discovered = ownedFinishSet.has(finish.id);
                    const lockedHint =
                      finish.limitedEvent === 'pirate'
                        ? 'Conseguida en un evento pirata secreto.'
                        : 'Exclusiva del Evento Navideño (18 dic – 6 ene).';
                    const pips = discovered
                      ? finish.id === 'navidena' ||
                        finish.id === 'fuegos-artificiales' ||
                        finish.id === 'oro-macizo'
                        ? 5
                        : finish.id === 'tallado-madera'
                        ? 3
                        : 4
                      : 0;
                    const eventBadgeLabel =
                      finish.limitedEvent === 'pirate' ? 'EVENTO PIRATA' : 'NAVIDAD';

                    return (
                      <ChamferPanel
                        key={finish.id}
                        variant={discovered ? 'dark' : 'light'}
                        cut="md"
                        showMarks
                        staggerIndex={Math.min(idx, 10)}
                        innerClassName="p-5 flex gap-4 items-center"
                      >
                        <CollectibleCard
                          card={WILDCARD_CARD}
                          finishId={finish.id}
                          serial={finish.order}
                          size="sm"
                          lockedMystery={!discovered}
                          onClick={() => onInspectWildcard(finish.id)}
                        />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                            <div className="truncate">
                              <span
                                className={`font-mono-num font-semibold ${
                                  discovered
                                    ? 'text-[#FFE600]'
                                    : 'text-[#111316] dark:text-[#94A3B8]'
                                }`}
                              >
                                {discovered ? eventBadgeLabel : 'LIM · ??'}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span className={discovered ? 'text-[#E2E8F0]' : ''}>
                                {discovered ? finish.tier : '???'}
                              </span>
                            </div>
                            <DiamondPips
                              filled={pips}
                              total={5}
                              tone={discovered ? 'light' : 'dark'}
                            />
                          </div>
                          <h4
                            className={`font-display text-base font-semibold truncate ${
                              discovered
                                ? 'text-white'
                                : 'text-[#111316] dark:text-[#F8FAFC]'
                            }`}
                          >
                            {discovered ? finish.name : '???'}
                          </h4>
                          <p
                            className={`text-xs leading-relaxed line-clamp-3 ${
                              discovered
                                ? 'text-[#CBD2D9]'
                                : 'text-[#525866] dark:text-[#9AA3AF]'
                            }`}
                          >
                            {discovered ? finish.description : lockedHint}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span
                              className={`text-[10.5px] font-mono-num px-1.5 py-0.5 ${
                                discovered
                                  ? 'bg-[#FFE600] text-[#111316] font-semibold'
                                  : 'bg-[#111316] text-white/85 dark:bg-[#050608] dark:text-[#E2E8F0] border border-white/15'
                              }`}
                            >
                              {discovered ? 'OBTENIDO' : 'BLOQUEADA'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onInspectWildcard(finish.id)}
                              className={`text-xs font-medium underline underline-offset-4 cursor-pointer ${
                                discovered
                                  ? 'text-[#FFE600] hover:text-white'
                                  : 'text-[#111316] dark:text-[#E2E8F0] hover:text-[#525866] dark:hover:text-[#FFE600]'
                              }`}
                            >
                              Inspeccionar
                            </button>
                          </div>
                        </div>
                      </ChamferPanel>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 3: COLLECTION STATS & ACHIEVEMENTS (NO GLOBAL RANKING) */}
      {tab === 'stats' && (
        <div className="space-y-8" data-testid="stats-and-achievements">
          {/* Dark Graphite Tabular KPI Strip */}
          <ChamferPanel variant="dark" cut="md" showMarks staggerIndex={0}>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#3B414D]">
              <div className="p-5 space-y-1.5">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Cartas únicas
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {stats.uniqueCards} / {stats.totalCatalogCards}
                </p>
              </div>
              <div className="p-5 space-y-1.5" data-testid="stats-pokemon-cards">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Cartas de Pokémon
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {stats.pokemonCount} / {stats.totalPokemonCatalogCards}
                </p>
              </div>
              <div className="p-5 space-y-1.5" data-testid="stats-balatro-cards">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  {isBalatroUnlocked ? 'Comodines Balatro' : 'Archivo ???'}
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {isBalatroUnlocked
                    ? `${stats.balatroCount} / ${stats.totalBalatroCatalogCards}`
                    : '??? / ???'}
                </p>
              </div>
              <div className="p-5 space-y-1.5">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Acabados descubiertos
                </p>
                <p className="font-mono-num text-2xl font-bold text-white">
                  {stats.uniqueFinishes} / {stats.totalFinishes}
                </p>
              </div>
              <div className="p-5 space-y-1.5">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Sobres abiertos
                </p>
                <p className="font-mono-num text-2xl font-bold text-white">{state.packsOpened}</p>
              </div>
              <div className="p-5 space-y-1.5">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Valor de archivo
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">{stats.estimatedValue} m.</p>
              </div>
            </div>
          </ChamferPanel>

          {/* Rarity Distribution */}
          <ChamferPanel variant="light" cut="md" showMarks staggerIndex={1} innerClassName="p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Desglose por categoría de rareza
              </h3>
              <DiamondPips filled={5} total={5} tone="dark" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {Object.entries(stats.tierCounts).map(([tier, count]) => (
                <ChamferPanel key={tier} variant="slate" cut="sm" innerClassName="p-4 space-y-1">
                  <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">{tier}</p>
                  <p className="font-mono-num text-xl font-semibold text-[#111316] dark:text-[#F8FAFC]">{count}</p>
                </ChamferPanel>
              ))}
            </div>
          </ChamferPanel>

          {/* Unlockable Achievements */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Logros desbloqueables
              </h3>
              <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">
                {state.claimedAchievements.length}/{ACHIEVEMENTS.length} completados
              </span>
              {unclaimedAchievementIds.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111316] dark:text-[#FFE600]">
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                  >
                    !
                  </span>
                  <span>{unclaimedAchievementIds.length} por reclamar</span>
                </span>
              )}
              <div className="flex-1 h-1.5 tactical-hatch" aria-hidden="true" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedAchievements.map((ach, idx) => {
                const progress = Math.min(ach.target, getAchievementProgress(state, ach.metric));
                const isUnlocked = state.unlockedAchievements.includes(ach.id) || progress >= ach.target;
                const isClaimed = state.claimedAchievements.includes(ach.id);
                const canClaim = isUnlocked && !isClaimed;
                const isHiddenBalatroAch =
                  ach.id.startsWith('ach-balatro-') && !isBalatroUnlocked && !isUnlocked;
                const isHiddenDaglatroAch =
                  ach.id.startsWith('ach-daglatro-') && !isDaglatroAchUnlocked && !isUnlocked;
                const isHiddenAch = isHiddenBalatroAch || isHiddenDaglatroAch;
                const pct = isHiddenAch ? 0 : Math.round((progress / ach.target) * 100);

                return (
                  <ChamferPanel
                    key={ach.id}
                    variant={canClaim ? 'slate' : 'light'}
                    cut="sm"
                    staggerIndex={Math.min(idx + 2, 10)}
                    innerClassName="p-5 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {canClaim && (
                            <span
                              data-testid={`ach-alert-${ach.id}`}
                              aria-label="Logro listo para reclamar"
                              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none shrink-0"
                            >
                              !
                            </span>
                          )}
                          <h4 className="font-display text-sm font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                            {isHiddenAch ? '???' : ach.title}
                          </h4>
                        </div>
                        <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF] shrink-0">
                          {isHiddenAch ? '?/???' : `${progress}/${ach.target}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                        {isHiddenAch
                          ? 'Logro oculto. Sigue explorando y abriendo sobres para descubrir su origen.'
                          : ach.id === 'ach-triple-baka' && isUnlocked
                          ? 'Descubriste la aparición secreta de Tung Tung Tung Sahur Tsundere.'
                          : ach.description}
                      </p>
                      <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#252B37] tactical-hatch border border-[#CBD2D9] dark:border-[#343D4B]">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isUnlocked ? 'bg-[#FFE600]' : 'bg-[#111316] dark:bg-[#94A3B8]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {isClaimed ? (
                      <span className="text-xs font-mono-num text-[#111316] dark:text-[#E2E8F0] bg-[#F4F6F8] dark:bg-[#222834] border border-[#CBD2D9] dark:border-[#343D4B] px-2.5 py-1.5 flex items-center gap-1 whitespace-nowrap shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reclamado</span>
                      </span>
                    ) : (
                      <TacticalButton
                        type="button"
                        variant={isUnlocked ? 'hazard' : 'outline'}
                        size="sm"
                        disabled={!isUnlocked}
                        onClick={() => onClaimAchievement(ach.id)}
                        className="shrink-0"
                      >
                        +{ach.rewardCoins} monedas
                      </TacticalButton>
                    )}
                  </ChamferPanel>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
