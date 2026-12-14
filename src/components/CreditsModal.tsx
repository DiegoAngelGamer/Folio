import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Search, Trash2, X } from 'lucide-react';
import { ALL_COLLECTIBLE_CARDS, WILDCARD_CARD } from '../data/catalog';
import type { CardArtistCredit, CardDefinition } from '../types/cards';
import { soundEngine } from '../utils/soundEngine';

interface CreditsModalProps {
  open: boolean;
  balatroUnlocked?: boolean;
  onClose: () => void;
  onResetAllData?: () => void;
}

type SeriesFilter = 'Todas' | CardDefinition['series'];

interface ContributionRow {
  key: string;
  card: CardDefinition;
  artist: CardArtistCredit;
}

const ALL_CATALOG_CARDS: CardDefinition[] = [...ALL_COLLECTIBLE_CARDS, WILDCARD_CARD];

const SERIES_FILTERS: SeriesFilter[] = [
  'Todas',
  'Xenoblade',
  'DDLC',
  'Ace Attorney',
  'Honkai: Star Rail',
  'Ado',
  'Umamusume',
  'BioShock',
  'Pokémon',
  'Balatro',
  'Prodigioso',
  'Especial',
  'Archivo Base',
  'Comodín',
];

function formatProfileHost(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'x.com' || host === 'twitter.com') {
      const handle = parsed.pathname.split('/').filter(Boolean)[0];
      return handle ? `x.com/${handle}` : host;
    }
    return host;
  } catch {
    return 'Perfil';
  }
}

export const CreditsModal: React.FC<CreditsModalProps> = ({
  open,
  balatroUnlocked = false,
  onClose,
  onResetAllData,
}) => {
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    if (!open) {
      setConfirmStep(0);
      return;
    }
    soundEngine.preloadTradeSounds();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmStep > 0) {
          setConfirmStep(0);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmStep, onClose]);

  const visibleCatalogCards = useMemo(
    () => ALL_CATALOG_CARDS.filter((card) => balatroUnlocked || card.series !== 'Balatro'),
    [balatroUnlocked]
  );

  const allContributions = useMemo<ContributionRow[]>(() => {
    const rows: ContributionRow[] = [];
    for (const card of visibleCatalogCards) {
      for (let i = 0; i < card.artists.length; i++) {
        rows.push({
          key: `${card.id}-${i}`,
          card,
          artist: card.artists[i],
        });
      }
    }
    return rows;
  }, [visibleCatalogCards]);

  const filteredContributions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allContributions.filter(({ card, artist }) => {
      if (seriesFilter !== 'Todas' && card.series !== seriesFilter) return false;
      if (!q) return true;
      return (
        card.title.toLowerCase().includes(q) ||
        card.setNumber.toLowerCase().includes(q) ||
        card.series.toLowerCase().includes(q) ||
        artist.name.toLowerCase().includes(q) ||
        (artist.role ?? '').toLowerCase().includes(q)
      );
    });
  }, [allContributions, seriesFilter, searchQuery]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      onClick={onClose}
      data-testid="credits-modal"
    >
      <div
        className="w-full max-w-5xl max-h-[90dvh] flex flex-col bg-white dark:bg-[#141820] text-[#111316] dark:text-[#F1F5F9] border border-[#CBD2D9] dark:border-[#2D3542] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#DCE1E7] dark:border-[#2D3542] flex items-center justify-between gap-4 shrink-0 bg-[#F7F8FA] dark:bg-[#10141B]">
          <div className="min-w-0">
            <h2
              id="credits-modal-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight"
            >
              Créditos
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#94A3B8] mt-0.5 tabular-nums">
              {visibleCatalogCards.length} cartas en archivo · {allContributions.length} contribuciones registradas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar créditos"
            data-testid="credits-close-btn"
            className="w-9 h-9 inline-flex items-center justify-center border border-[#CBD2D9] dark:border-[#2D3542] text-[#525866] dark:text-[#CBD2D9] hover:border-[#111316] dark:hover:border-[#FFE600] hover:text-[#111316] dark:hover:text-[#FFE600] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
          {/* Creator Credit Section — DAG */}
          <section
            aria-label="Autoría de la página"
            data-testid="credits-creator-section"
            className="border border-[#111316] dark:border-[#FFE600]/60 bg-[#1A1D23] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#FFE600]">
                Autoría del proyecto
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Creado y diseñado por DAG
              </h3>
              <p className="text-sm text-[#CBD2D9] max-w-2xl leading-relaxed">
                Folio ha sido concebido, curado y desarrollado por <strong className="text-white">DAG</strong>: diseño del estudio de coleccionismo, sistema de 21 acabados físicos y shaders 3D, apertura de sobres, libro de colección, expediciones e intercambio en tiempo real.
              </p>
            </div>
            <div className="shrink-0 text-left sm:text-right border-t sm:border-t-0 sm:border-l border-[#343A46] pt-3 sm:pt-0 sm:pl-5">
              <div className="font-display text-3xl font-bold tracking-tight text-[#FFE600]">DAG</div>
              <div className="text-xs text-[#9AA3AF] tabular-nums">Dirección y desarrollo</div>
            </div>
          </section>

          {/* Filter & Search Toolbar */}
          <section className="space-y-3" aria-label="Filtros de contribuciones">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold tracking-tight">
                  Todas las contribuciones por carta
                </h3>
                <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                  Listado completo con cada aportación artística y el enlace al perfil correspondiente.
                </p>
              </div>
              <div className="relative w-full sm:w-72 shrink-0">
                <Search
                  className="w-3.5 h-3.5 text-[#7A8494] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar carta, código o artista..."
                  aria-label="Buscar carta, código o artista"
                  data-testid="credits-search-input"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F8FA] dark:bg-[#0D1016] border border-[#CBD2D9] dark:border-[#2D3542] text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#7A8494] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por serie">
              {SERIES_FILTERS.filter((s) => s !== 'Balatro' || balatroUnlocked).map((series) => {
                const active = seriesFilter === series;
                return (
                  <button
                    key={series}
                    type="button"
                    onClick={() => setSeriesFilter(series)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-[#FFE600] text-[#111316] border-[#111316] font-semibold'
                        : 'bg-[#F7F8FA] dark:bg-[#1B212C] text-[#525866] dark:text-[#CBD2D9] border-[#DCE1E7] dark:border-[#2D3542] hover:text-[#111316] dark:hover:text-white'
                    }`}
                  >
                    {series}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Exhaustive Contributions List */}
          <section aria-label="Lista completa de contribuciones" data-testid="credits-contributions-list">
            {filteredContributions.length === 0 ? (
              <div className="border border-[#DCE1E7] dark:border-[#2D3542] p-8 text-center text-sm text-[#525866] dark:text-[#94A3B8]">
                No hay contribuciones que coincidan con «{searchQuery}».
              </div>
            ) : (
              <div className="border border-[#DCE1E7] dark:border-[#2D3542] divide-y divide-[#DCE1E7] dark:divide-[#2D3542]">
                {filteredContributions.map(({ key, card, artist }) => (
                  <div
                    key={key}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 hover:bg-[#F7F8FA] dark:hover:bg-[#191F2A] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono-num text-xs font-semibold text-[#525866] dark:text-[#FFE600] tabular-nums">
                          {card.setNumber}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#3A4352]">
                          ·
                        </span>
                        <span className="font-semibold text-[#111316] dark:text-white">
                          {card.title}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#3A4352]">
                          ·
                        </span>
                        <span className="text-xs text-[#525866] dark:text-[#94A3B8]">
                          {card.series}
                        </span>
                      </div>
                      <div className="text-xs text-[#525866] dark:text-[#94A3B8]">
                        {artist.role || 'Ilustración'}
                        <span aria-hidden="true"> · </span>
                        <span className="font-medium text-[#111316] dark:text-[#E2E8F0]">
                          {artist.name}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {artist.profileUrl ? (
                        <a
                          href={artist.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono-num text-[#111316] dark:text-[#FFE600] hover:underline underline-offset-4 whitespace-nowrap"
                        >
                          <span>{formatProfileHost(artist.profileUrl)}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs font-mono-num text-[#525866] dark:text-[#94A3B8]">
                          Autor de Folio
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {onResetAllData && (
            <section
              aria-label="Zona de peligro: borrar todos los datos"
              className="border border-[#DC2626]/55 bg-[#FEF2F2] dark:bg-[#241214] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono-num font-bold uppercase tracking-wider text-[#B91C1C] dark:text-[#FCA5A5]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Reiniciar aplicación</span>
                </div>
                <p className="text-xs text-[#7F1D1D] dark:text-[#FECACA]/85">
                  Elimina cartas, monedas, álbumes, logros, expediciones y todo tu progreso guardado de DAGlatro.
                </p>
              </div>
              <button
                type="button"
                data-testid="credits-reset-all-btn"
                onClick={() => {
                  soundEngine.playTradeConfirmPrompt();
                  setConfirmStep(1);
                }}
                className="px-4 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Borrar todos los datos</span>
              </button>
            </section>
          )}
        </div>
      </div>

      {/* 3-Step Confirmation Windows */}
      {confirmStep > 0 && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          role="alertdialog"
          aria-modal="true"
          data-testid={`reset-confirm-step-${confirmStep}`}
          onClick={() => setConfirmStep(0)}
        >
          <div
            className={`w-full max-w-md bg-[#161215] text-white p-6 border-2 shadow-2xl space-y-4 ${
              confirmStep === 3
                ? 'border-[#EF4444] shadow-[0_0_40px_rgba(239,68,68,0.4)]'
                : confirmStep === 2
                ? 'border-[#DC2626]'
                : 'border-[#B91C1C]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
              <div className="flex items-center gap-2 text-[#F87171]">
                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-mono-num text-xs font-bold uppercase tracking-wider">
                  Confirmación {confirmStep}/3
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmStep(0)}
                aria-label="Cancelar borrado"
                className="w-7 h-7 flex items-center justify-center border border-white/20 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FCA5A5]">
                {confirmStep === 1 && '¿Seguro que quieres?'}
                {confirmStep === 2 && '¿SEGURO que quieres?'}
                {confirmStep === 3 && '¿SEGURO QUE QUIERES?'}
              </h3>
              <p className="text-sm text-white/80 leading-relaxed">
                {confirmStep === 1 &&
                  'Vas a borrar todos los datos guardados en Folio, incluyendo tus cartas, álbumes, logros y avances en DAGlatro.'}
                {confirmStep === 2 &&
                  'Todos tus sobres abiertos, fusiones, monedas y Comodines descubiertos desaparecerán para siempre. No habrá marcha atrás.'}
                {confirmStep === 3 &&
                  'Último aviso: al confirmar se eliminará absolutamente todo tu progreso de forma irreversible.'}
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="reset-confirm-cancel"
                onClick={() => setConfirmStep(0)}
                className="px-4 py-2 border border-white/25 bg-white/5 hover:bg-white/15 text-xs sm:text-sm font-medium text-white cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="reset-confirm-proceed"
                onClick={() => {
                  if (confirmStep === 1) {
                    soundEngine.playTradeConfirmPrompt();
                    setConfirmStep(2);
                  } else if (confirmStep === 2) {
                    soundEngine.playTradeConfirmPrompt();
                    setConfirmStep(3);
                  } else {
                    soundEngine.playTradeCompleted();
                    setConfirmStep(0);
                    onResetAllData?.();
                  }
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold text-white cursor-pointer transition-colors ${
                  confirmStep === 3
                    ? 'bg-[#EF4444] hover:bg-[#DC2626]'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                }`}
              >
                {confirmStep === 1 && 'Sí, continuar'}
                {confirmStep === 2 && 'SEGURO, continuar'}
                {confirmStep === 3 && 'ACEPTAR Y BORRAR TODO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

