import { useMemo, useState } from 'react';
import { Archive, Coins, HelpCircle, Lock, Unlock } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  type DuplicateMarketScope,
  filterDuplicateGroupsByScope,
  getBaseArchiveDuplicateSummary,
  getDuplicateGroups,
  getMarketBulkSellSummary,
  getPinnedInstanceIds,
} from '../utils/gameLogic';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalSectionHeader } from './TacticalUI';

interface DuplicateMarketProps {
  state: CollectorState;
  deployedCardIds?: Set<string>;
  onSellInstances: (instanceIds: string[], totalCoins: number) => void;
  onToggleLockGroup: (groupKey: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
}

export function DuplicateMarket({
  state,
  deployedCardIds,
  onSellInstances,
  onToggleLockGroup,
  onInspectCard,
  onOpenHelp,
}: DuplicateMarketProps) {
  const [scope, setScope] = useState<DuplicateMarketScope>('all');

  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const marketLockedKeySet = useMemo(
    () => new Set(state.marketLockedKeys ?? []),
    [state.marketLockedKeys]
  );

  const duplicateGroups = useMemo(
    () => getDuplicateGroups(state.cards, lockedIds),
    [state.cards, lockedIds]
  );

  const allBulkSummary = useMemo(
    () => getMarketBulkSellSummary(duplicateGroups, marketLockedKeySet, 'all'),
    [duplicateGroups, marketLockedKeySet]
  );

  const baseArchiveSummary = useMemo(
    () => getBaseArchiveDuplicateSummary(duplicateGroups, marketLockedKeySet),
    [duplicateGroups, marketLockedKeySet]
  );

  const totalBaseArchiveGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, 'base-archive'),
    [duplicateGroups]
  );

  const externalGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, 'external'),
    [duplicateGroups]
  );

  const lockedGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, 'locked', marketLockedKeySet),
    [duplicateGroups, marketLockedKeySet]
  );

  const totalSellableCount = duplicateGroups.reduce((s, g) => s + g.sellableInstances.length, 0);
  const externalSellableCount = useMemo(
    () => externalGroups.reduce((s, g) => s + g.sellableInstances.length, 0),
    [externalGroups]
  );
  const lockedSellableCount = useMemo(
    () => lockedGroups.reduce((s, g) => s + g.sellableInstances.length, 0),
    [lockedGroups]
  );

  const visibleGroups = useMemo(
    () => filterDuplicateGroupsByScope(duplicateGroups, scope, marketLockedKeySet),
    [duplicateGroups, scope, marketLockedKeySet]
  );

  const handleSellAll = () => {
    if (allBulkSummary.count === 0) return;
    onSellInstances(allBulkSummary.sellableIds, allBulkSummary.totalCoins);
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
                  : totalBaseArchiveGroups.length > 0
                  ? 'Archivo Base bloqueado'
                  : 'Sin repetidas de Archivo Base'}
              </span>
            </TacticalButton>
            <TacticalButton
              type="button"
              variant={allBulkSummary.count > 0 ? 'hazard' : 'outline'}
              size="sm"
              disabled={allBulkSummary.count === 0}
              onClick={handleSellAll}
              data-testid="sell-all-duplicates-btn"
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {allBulkSummary.count > 0
                  ? `Vender todas (${allBulkSummary.count}) por +${allBulkSummary.totalCoins}`
                  : duplicateGroups.length > 0
                  ? 'Todas bloqueadas (0 vendibles)'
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
          innerClassName="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x pb-0.5 sm:pb-0 sm:flex-wrap" role="tablist" aria-label="Filtrar repetidas por serie">
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all'}
              onClick={() => setScope('all')}
              data-testid="market-scope-all"
              className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
              className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
              className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                scope === 'external'
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                  : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#272F3D]'
              }`}
            >
              Series externas ({externalSellableCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'locked'}
              onClick={() => setScope('locked')}
              data-testid="market-scope-locked"
              className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                scope === 'locked'
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                  : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#272F3D]'
              }`}
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Bloqueadas ({lockedSellableCount})</span>
            </button>
          </div>

          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Activa el candado en cualquier carta para protegerla de «Vender todas» y «Vender solo Archivo Base».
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
              : scope === 'locked'
              ? 'No tienes cartas bloqueadas en el mercado'
              : 'No tienes repetidas de series externas en este momento'}
          </p>
          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            {scope === 'locked'
              ? 'Pulsa «Bloquear» en cualquier carta repetida para evitar que se venda al usar «Vender todas».'
              : 'Cambia el filtro superior a «Todas» para revisar el resto de tus copias repetidas.'}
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
            const isLocked = marketLockedKeySet.has(group.key);

            return (
              <ChamferPanel
                key={group.key}
                variant="light"
                cut="md"
                showMarks
                staggerIndex={Math.min(idx, 10)}
                innerClassName="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5"
                data-testid={`market-card-${group.cardId}-${group.finishId}`}
              >
                <div className="mx-auto sm:mx-0 shrink-0">
                  <CollectibleCard
                    card={def}
                    finishId={group.finishId}
                    serial={firstSellable.serial}
                    pulledAt={firstSellable.pulledAt}
                    size="sm"
                    onClick={() => onInspectCard(firstSellable)}
                  />
                </div>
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
                    {isLocked && (
                      <p className="text-[11px] font-medium text-[#92400E] dark:text-[#FFE600] flex items-center gap-1.5 pt-0.5">
                        <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Protegida de venta masiva</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                    <button
                      type="button"
                      onClick={() => onToggleLockGroup(group.key)}
                      aria-pressed={isLocked}
                      aria-label={
                        isLocked
                          ? `Desbloquear ${def.title} (${finish.name}) para Vender todas`
                          : `Bloquear ${def.title} (${finish.name}) contra Vender todas`
                      }
                      data-testid={`market-lock-${group.cardId}-${group.finishId}`}
                      className={`chamfer-btn min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        isLocked
                          ? 'bg-[#FEF3C7] dark:bg-[#FFE600]/20 text-[#92400E] dark:text-[#FFE600] border-[#D97706] dark:border-[#FFE600] hover:bg-[#FDE68A] dark:hover:bg-[#FFE600]/30 font-semibold'
                          : 'bg-white dark:bg-[#1A1F29] text-[#3F4652] dark:text-[#E2E8F0] border-[#B4BDC7] dark:border-[#343D4B] hover:border-[#111316] dark:hover:border-[#FFE600] hover:text-[#111316] dark:hover:text-[#FFE600]'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Bloqueada</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Bloquear</span>
                        </>
                      )}
                    </button>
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
