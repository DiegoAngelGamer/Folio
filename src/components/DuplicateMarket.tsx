import { useMemo, useState } from 'react';
import { Archive, Coins, HelpCircle } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  type DuplicateMarketScope,
  filterDuplicateGroupsByScope,
  getBaseArchiveDuplicateSummary,
  getDuplicateGroups,
  getPinnedInstanceIds,
} from '../utils/gameLogic';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalSectionHeader } from './TacticalUI';

interface DuplicateMarketProps {
  state: CollectorState;
  deployedCardIds?: Set<string>;
  onSellInstances: (instanceIds: string[], totalCoins: number) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
}

export function DuplicateMarket({
  state,
  deployedCardIds,
  onSellInstances,
  onInspectCard,
  onOpenHelp,
}: DuplicateMarketProps) {
  const [scope, setScope] = useState<DuplicateMarketScope>('all');

  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const duplicateGroups = useMemo(
    () => getDuplicateGroups(state.cards, lockedIds),
    [state.cards, lockedIds]
  );

  const baseArchiveSummary = useMemo(
    () => getBaseArchiveDuplicateSummary(duplicateGroups),
    [duplicateGroups]
  );

  const externalGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, 'external'),
    [duplicateGroups]
  );

  const externalSellableCount = useMemo(
    () => externalGroups.reduce((s, g) => s + g.sellableInstances.length, 0),
    [externalGroups]
  );

  const visibleGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, scope),
    [duplicateGroups, scope]
  );

  const totalSellableCount = duplicateGroups.reduce((s, g) => s + g.sellableInstances.length, 0);
  const totalPayout = duplicateGroups.reduce(
    (s, g) => s + g.sellableInstances.length * g.unitValue,
    0
  );

  const handleSellAll = () => {
    if (totalSellableCount === 0) return;
    const allIds = duplicateGroups.flatMap((g) => g.sellableInstances.map((c) => c.instanceId));
    onSellInstances(allIds, totalPayout);
  };

  const handleSellBaseArchive = () => {
    if (baseArchiveSummary.count === 0) return;
    onSellInstances(baseArchiveSummary.sellableIds, baseArchiveSummary.totalCoins);
  };

  return (
    <section className="space-y-6" data-testid="duplicate-market-section">
      <TacticalSectionHeader
        title="Mercado de repetidas"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-market"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
            <TacticalButton
              type="button"
              variant={baseArchiveSummary.count > 0 ? 'primary' : 'outline'}
              size="sm"
              disabled={baseArchiveSummary.count === 0}
              onClick={handleSellBaseArchive}
              data-testid="sell-base-archive-btn"
            >
              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {baseArchiveSummary.count > 0
                  ? `Vender solo Archivo Base (${baseArchiveSummary.count}) por +${baseArchiveSummary.totalCoins}`
                  : 'Sin repetidas de Archivo Base'}
              </span>
            </TacticalButton>
            <TacticalButton
              type="button"
              variant={totalSellableCount > 0 ? 'hazard' : 'outline'}
              size="sm"
              disabled={totalSellableCount === 0}
              onClick={handleSellAll}
              data-testid="sell-all-duplicates-btn"
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {totalSellableCount > 0
                  ? `Vender todas (${totalSellableCount}) por +${totalPayout}`
                  : 'Sin copias repetidas'}
              </span>
            </TacticalButton>
          </div>
        }
      />

      {duplicateGroups.length > 0 && (
        <ChamferPanel
          variant="slate"
          cut="sm"
          innerClassName="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filtrar repetidas por serie">
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all'}
              onClick={() => setScope('all')}
              data-testid="market-scope-all"
              className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                scope === 'all'
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                  : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#272F3D]'
              }`}
            >
              Todas ({totalSellableCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'base-archive'}
              onClick={() => setScope('base-archive')}
              data-testid="market-scope-base-archive"
              className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                scope === 'base-archive'
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                  : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#272F3D]'
              }`}
            >
              Solo Archivo Base ({baseArchiveSummary.count})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'external'}
              onClick={() => setScope('external')}
              data-testid="market-scope-external"
              className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                scope === 'external'
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                  : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#272F3D]'
              }`}
            >
              Series externas ({externalSellableCount})
            </button>
          </div>

          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Conserva intactas tus series externas (Xenoblade, DDLC, Ace Attorney, HSR, Ado, Umamusume, BioShock, Pokémon) vendiendo solo Archivo Base.
          </p>
        </ChamferPanel>
      )}

      {duplicateGroups.length === 0 ? (
        <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center space-y-2">
          <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
            No hay copias repetidas disponibles para vender
          </p>
          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Abre más sobres en la mesa de apertura; cualquier copia adicional de una carta y acabado aparecerá aquí automáticamente.
          </p>
        </ChamferPanel>
      ) : visibleGroups.length === 0 ? (
        <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
            {scope === 'base-archive'
              ? 'No tienes repetidas de Archivo Base en este momento'
              : 'No tienes repetidas de series externas en este momento'}
          </p>
          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Cambia el filtro superior a «Todas» para revisar el resto de tus copias repetidas.
          </p>
        </ChamferPanel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" data-testid="duplicates-list">
          {visibleGroups.map((group, idx) => {
            const def = CARD_MAP[group.cardId];
            if (!def) return null;
            const finish = FINISH_MAP[group.finishId];
            const firstSellable = group.sellableInstances[0];
            const groupTotal = group.sellableInstances.length * group.unitValue;
            const isBaseArchive = def.series === 'Archivo Base';

            return (
              <ChamferPanel
                key={group.key}
                variant="light"
                cut="md"
                showMarks
                staggerIndex={Math.min(idx, 10)}
                innerClassName="p-5 flex items-center gap-5"
              >
                <CollectibleCard
                  card={def}
                  finishId={group.finishId}
                  serial={firstSellable.serial}
                  pulledAt={firstSellable.pulledAt}
                  size="sm"
                  onClick={() => onInspectCard(firstSellable)}
                />
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                      <span className="truncate">
                        {finish.name}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">{group.totalCount} copias totales</span>
                      </span>
                      <DiamondPips filled={Math.min(5, group.sellableInstances.length)} total={5} tone="dark" />
                    </div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                        {def.title}
                      </h3>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono-num whitespace-nowrap shrink-0 border ${
                          isBaseArchive
                            ? 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#3F4652] dark:text-[#CBD2D9] border-[#CBD2D9] dark:border-[#343D4B]'
                            : 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] font-semibold'
                        }`}
                      >
                        {def.series}
                      </span>
                    </div>
                    <p className="text-xs text-[#525866] dark:text-[#9AA3AF] font-mono-num">
                      {group.sellableInstances.length} vendibles · {group.unitValue} m./u
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <TacticalButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => onSellInstances([firstSellable.instanceId], group.unitValue)}
                    >
                      Vender 1 (+{group.unitValue})
                    </TacticalButton>
                    {group.sellableInstances.length > 1 && (
                      <TacticalButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onSellInstances(
                            group.sellableInstances.map((c) => c.instanceId),
                            groupTotal
                          )
                        }
                      >
                        Vender {group.sellableInstances.length} (+{groupTotal})
                      </TacticalButton>
                    )}
                  </div>
                </div>
              </ChamferPanel>
            );
          })}
        </div>
      )}
    </section>
  );
}
