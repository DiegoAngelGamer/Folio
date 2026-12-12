import { useMemo } from 'react';
import { Coins } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import { getDuplicateGroups, getPinnedInstanceIds } from '../utils/gameLogic';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalSectionHeader } from './TacticalUI';

interface DuplicateMarketProps {
  state: CollectorState;
  deployedCardIds?: Set<string>;
  onSellInstances: (instanceIds: string[], totalCoins: number) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
}

export function DuplicateMarket({
  state,
  deployedCardIds,
  onSellInstances,
  onInspectCard,
}: DuplicateMarketProps) {
  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const duplicateGroups = useMemo(
    () => getDuplicateGroups(state.cards, lockedIds),
    [state.cards, lockedIds]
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

  return (
    <section className="space-y-6">
      <TacticalSectionHeader
        title="Mercado de repetidas"
        rightSlot={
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
        }
      />

      {duplicateGroups.length === 0 ? (
        <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center space-y-2">
          <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
            No hay copias repetidas disponibles para vender
          </p>
          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Abre más sobres en la mesa de apertura; cualquier copia adicional de una carta y acabado aparecerá aquí automáticamente.
          </p>
        </ChamferPanel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" data-testid="duplicates-list">
          {duplicateGroups.map((group, idx) => {
            const def = CARD_MAP[group.cardId];
            if (!def) return null;
            const finish = FINISH_MAP[group.finishId];
            const firstSellable = group.sellableInstances[0];
            const groupTotal = group.sellableInstances.length * group.unitValue;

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
                      <span>
                        {finish.name}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">{group.totalCount} copias totales</span>
                      </span>
                      <DiamondPips filled={Math.min(5, group.sellableInstances.length)} total={5} tone="dark" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                      {def.title}
                    </h3>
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
