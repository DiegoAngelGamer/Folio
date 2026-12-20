import { useMemo, useState } from 'react';
import { GitCompare, Search, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { compareCollections } from '../utils/profileSocialExtras';
import { soundEngine } from '../utils/soundEngine';
import { ResilientImage } from './ResilientImage';
import { ChamferPanel } from './TacticalUI';

interface CollectionCompareModalProps {
  open: boolean;
  friendName: string;
  myOwnedCardIds: string[];
  friendOwnedCardIds: string[];
  onClose: () => void;
}

type CompareTab = 'friendOnly' | 'common' | 'meOnly';

export function CollectionCompareModal({
  open,
  friendName,
  myOwnedCardIds,
  friendOwnedCardIds,
  onClose,
}: CollectionCompareModalProps) {
  const [tab, setTab] = useState<CompareTab>('friendOnly');
  const [query, setQuery] = useState('');

  const result = useMemo(
    () => compareCollections(myOwnedCardIds, friendOwnedCardIds),
    [myOwnedCardIds, friendOwnedCardIds]
  );

  const visibleIds = useMemo(() => {
    const source =
      tab === 'friendOnly'
        ? result.friendOnlyIds
        : tab === 'common'
        ? result.commonIds
        : result.meOnlyIds;
    const q = query.trim().toLowerCase();
    return source
      .filter((id) => {
        const def = CARD_MAP[id];
        if (!def) return false;
        if (!q) return true;
        return `${def.title} ${def.series} ${def.setNumber}`.toLowerCase().includes(q);
      })
      .slice(0, 120);
  }, [tab, query, result]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Comparador rápido de colecciones"
      data-testid="collection-compare-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86dvh] bg-[#F7F8FA] dark:bg-[#0F141E] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#FFE600] shadow-[0_24px_80px_rgba(0,0,0,0.6)] chamfer-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-4 sm:px-5 py-3.5 bg-[#111316] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <GitCompare className="w-5 h-5 text-[#FFE600] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold truncate">
                Comparación con {friendName}
              </h3>
              <p className="font-mono-num text-[11px] text-[#CBD5E1] truncate">
                Tenéis {result.commonIds.length} cartas en común · {friendName} tiene {result.friendOnlyIds.length} que tú no tienes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comparador"
            className="w-8 h-8 chamfer-sm bg-white/10 hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="p-4 space-y-4 flex-1 min-h-0 flex flex-col">
          {/* Headline KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <ChamferPanel variant="light" cut="sm" innerClassName="p-3 text-center">
              <div className="font-mono-num text-[10px] uppercase text-[#64748B] dark:text-[#94A3B8]">
                En común
              </div>
              <div className="font-display text-2xl font-bold text-[#10B981] tabular-nums">
                {result.commonIds.length}
              </div>
            </ChamferPanel>
            <ChamferPanel variant="light" cut="sm" innerClassName="p-3 text-center">
              <div className="font-mono-num text-[10px] uppercase text-[#64748B] dark:text-[#94A3B8] truncate">
                Solo {friendName}
              </div>
              <div className="font-display text-2xl font-bold text-[#F59E0B] tabular-nums">
                {result.friendOnlyIds.length}
              </div>
            </ChamferPanel>
            <ChamferPanel variant="light" cut="sm" innerClassName="p-3 text-center">
              <div className="font-mono-num text-[10px] uppercase text-[#64748B] dark:text-[#94A3B8]">
                Solo tú
              </div>
              <div className="font-display text-2xl font-bold text-[#38BDF8] tabular-nums">
                {result.meOnlyIds.length}
              </div>
            </ChamferPanel>
            <ChamferPanel variant="light" cut="sm" innerClassName="p-3 text-center">
              <div className="font-mono-num text-[10px] uppercase text-[#64748B] dark:text-[#94A3B8]">
                Afinidad
              </div>
              <div className="font-display text-2xl font-bold text-[#111316] dark:text-[#FFE600] tabular-nums">
                {result.similarityPct}%
              </div>
            </ChamferPanel>
          </div>

          {friendOwnedCardIds.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
              Este jugador aún no ha publicado el resumen de su colección (se actualizará automáticamente la próxima vez que abra Folio).
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                <div className="flex gap-1 p-1 bg-[#E2E8F0] dark:bg-[#182132] chamfer-sm">
                  {(
                    [
                      { id: 'friendOnly', label: `Te faltan (${result.friendOnlyIds.length})` },
                      { id: 'common', label: `Comunes (${result.commonIds.length})` },
                      { id: 'meOnly', label: `Solo tuyas (${result.meOnlyIds.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        setTab(t.id);
                      }}
                      className={`px-2.5 py-1.5 chamfer-sm text-[11px] font-bold transition-colors cursor-pointer ${
                        tab === t.id
                          ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrar por nombre o serie..."
                    className="w-full h-full min-h-[34px] pl-8 pr-2.5 text-xs chamfer-sm bg-white dark:bg-[#161E2E] border border-[#CBD5E1] dark:border-[#334155] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                  />
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 content-start pr-1">
                {visibleIds.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Sin cartas en esta categoría.
                  </p>
                ) : (
                  visibleIds.map((id) => {
                    const def = CARD_MAP[id];
                    if (!def) return null;
                    return (
                      <div
                        key={id}
                        className="p-2 chamfer-sm bg-white dark:bg-[#151D2B] border border-[#DCE2EA] dark:border-[#253046] flex items-center gap-2.5"
                      >
                        <div className="w-9 h-12 rounded-[3px] overflow-hidden shrink-0 bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155]">
                          {def.imageUrl ? (
                            <ResilientImage
                              src={def.imageUrl}
                              alt={def.title}
                              quality="preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[8px] font-mono-num text-white/70">
                              {def.setNumber}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-xs font-bold truncate">{def.title}</div>
                          <div className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {def.series} · {def.setNumber}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
