import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { MAX_WISHLIST_ITEMS } from '../utils/profileSocialExtras';
import type { ProfileWishlistItem } from '../types/cards';
import { soundEngine } from '../utils/soundEngine';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { CardSearchInput } from './CardSearchInput';
import { ResilientImage } from './ResilientImage';

interface WishlistPickerModalProps {
  open: boolean;
  wishlist: ProfileWishlistItem[];
  onToggleCard: (cardId: string) => void;
  onClose: () => void;
}

const ALL_CATALOG_CARDS = Object.values(CARD_MAP);

export function WishlistPickerModal({
  open,
  wishlist,
  onToggleCard,
  onClose,
}: WishlistPickerModalProps) {
  const [query, setQuery] = useState('');
  const selectedSet = useMemo(() => new Set(wishlist.map((w) => w.cardId)), [wishlist]);

  const filteredCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(query);
    const q = parsed.textQuery.toLowerCase();
    const out = [];
    for (const def of ALL_CATALOG_CARDS) {
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) continue;
      if (q) {
        const hay = `${def.title} ${def.series} ${def.setNumber} ${def.subtitle ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(def);
      if (out.length >= 90) break;
    }
    return out;
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Editar lista de deseados"
      data-testid="wishlist-picker-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[84dvh] bg-[#F7F8FA] dark:bg-[#0F141E] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#FFE600] shadow-[0_24px_80px_rgba(0,0,0,0.6)] chamfer-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-4 py-3 bg-[#111316] text-white flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="font-display text-base font-bold">Lista de deseados (Wishlist)</h3>
            <p className="font-mono-num text-[10.5px] text-[#CBD5E1]">
              Marca de 3 a {MAX_WISHLIST_ITEMS} cartas que buscas · {wishlist.length}/{MAX_WISHLIST_ITEMS}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de wishlist"
            className="w-8 h-8 chamfer-sm bg-white/10 hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="p-3 border-b border-[#DCE2EA] dark:border-[#242E40] shrink-0">
          <CardSearchInput
            autoFocus
            value={query}
            onChange={setQuery}
            variant="default"
            placeholder="Buscar carta por nombre, número o Serie:..."
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 content-start">
          {filteredCards.map((def) => {
            const isSelected = selectedSet.has(def.id);
            const isFull = !isSelected && wishlist.length >= MAX_WISHLIST_ITEMS;
            return (
              <button
                key={def.id}
                type="button"
                disabled={isFull}
                onClick={() => {
                  soundEngine.playCardSnap();
                  onToggleCard(def.id);
                }}
                className={`p-2 chamfer-sm border text-left flex items-center gap-2.5 transition-colors ${
                  isSelected
                    ? 'bg-[#FEFCE8] dark:bg-[#292209] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                    : isFull
                    ? 'bg-slate-100 dark:bg-[#111622] border-transparent opacity-50 cursor-not-allowed'
                    : 'bg-white dark:bg-[#151D2B] border-[#DCE2EA] dark:border-[#253046] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer'
                }`}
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
                    {def.series}
                  </div>
                </div>
                {isSelected && (
                  <Check className="w-4 h-4 text-[#111316] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
