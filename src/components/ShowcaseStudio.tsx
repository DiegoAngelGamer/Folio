import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Grid,
  HelpCircle,
  Layers,
  LayoutGrid,
  Lightbulb,
  Maximize2,
  Move,
  Palette,
  PanelBottom,
  PanelRight,
  Pin,
  Rows3,
  Search,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type {
  OwnedCardInstance,
  ShowcaseBoardConfig,
  ShowcaseCardItem,
  ShowcaseCaseStyle,
  ShowcaseFastenerStyle,
  ShowcaseNoteColorId,
  ShowcaseStickerItem,
} from '../types/cards';
import {
  autoArrangeCorkboardItems,
  createShowcaseStickerId,
  getAutoCardPosition,
  MAX_SHOWCASE_CARDS,
  MAX_SHOWCASE_STICKERS,
  SHOWCASE_CASE_STYLES,
  SHOWCASE_FASTENERS,
  SHOWCASE_LIGHT_COLORS,
  SHOWCASE_NOTE_COLORS,
  SHOWCASE_PEDESTALS,
  SHOWCASE_STICKERS,
  SHOWCASE_THEMES,
  snapCoord,
} from '../utils/showcaseLogic';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { soundEngine } from '../utils/soundEngine';
import { CardSearchInput } from './CardSearchInput';
import { CollectibleCard } from './CollectibleCard';
import { LowResCardThumb } from './LowResCardThumb';
import { ShowcaseDisplay, ShowcaseStickerVisual, type ShowcaseSelection } from './ShowcaseDisplay';
import { ShowcaseTutorialOverlay } from './ShowcaseTutorialOverlay';
import { ChamferPanel, TacticalButton } from './TacticalUI';

type CraftTray = 'cards' | 'stickers' | 'style';
type CardViewMode = 'large' | 'small' | 'full';

const SHOWCASE_TUTORIAL_KEY = 'folio_showcase_tutorial_done_v1';
const SHOWCASE_INSPECTOR_DOCK_KEY = 'folio_showcase_inspector_dock_v1';

const PAGE_SIZE_BY_VIEW: Record<CardViewMode, number> = {
  large: 8,
  small: 18,
  full: 2,
};

interface ShowcaseStudioProps {
  config: ShowcaseBoardConfig;
  cards: OwnedCardInstance[];
  onChangeConfig: (next: ShowcaseBoardConfig) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
}

export const ShowcaseStudio = memo(function ShowcaseStudio({
  config,
  cards,
  onChangeConfig,
  onInspectCard,
}: ShowcaseStudioProps) {
  const [boxOpen, setBoxOpen] = useState(false);
  const [activeTray, setActiveTray] = useState<CraftTray>('cards');
  const [cardViewMode, setCardViewMode] = useState<CardViewMode>('large');
  const [cardPage, setCardPage] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [selected, setSelected] = useState<ShowcaseSelection>(null);
  const [cardSearch, setCardSearch] = useState('');
  const [defaultCase, setDefaultCase] = useState<ShowcaseCaseStyle>('onetouch');
  const [defaultFastener, setDefaultFastener] = useState<ShowcaseFastenerStyle>('pin-red');
  const [noteColor, setNoteColor] = useState<ShowcaseNoteColorId>('butter');
  const [undoStack, setUndoStack] = useState<ShowcaseBoardConfig[]>([]);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SHOWCASE_TUTORIAL_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [inspectorDock, setInspectorDock] = useState<'sidebar' | 'bottom'>(() => {
    try {
      return window.localStorage.getItem(SHOWCASE_INSPECTOR_DOCK_KEY) === 'bottom'
        ? 'bottom'
        : 'sidebar';
    } catch {
      return 'sidebar';
    }
  });
  const toggleInspectorDock = useCallback(() => {
    soundEngine.playUiSwitch('tab');
    setInspectorDock((prev) => {
      const next = prev === 'sidebar' ? 'bottom' : 'sidebar';
      try {
        window.localStorage.setItem(SHOWCASE_INSPECTOR_DOCK_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const lightPadRef = useRef<HTMLDivElement | null>(null);
  const lightDragRef = useRef(false);

  const handleCloseTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem(SHOWCASE_TUTORIAL_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const commit = useCallback(
    (updater: (prev: ShowcaseBoardConfig) => ShowcaseBoardConfig, recordUndo = true) => {
      if (recordUndo) {
        setUndoStack((prev) => [...prev.slice(-14), config]);
      }
      onChangeConfig(updater(config));
    },
    [config, onChangeConfig]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    onChangeConfig(last);
    soundEngine.playCardSnap();
  };

  const placedIds = useMemo(
    () => new Set(config.items.map((it) => it.instanceId)),
    [config.items]
  );

  const availableCards = useMemo(
    () => cards.filter((c) => !placedIds.has(c.instanceId)),
    [cards, placedIds]
  );

  const filteredAvailable = useMemo(() => {
    const parsed = parseSeriesSearchQuery(cardSearch);
    const q = parsed.textQuery.toLowerCase();
    return availableCards.filter((item) => {
      const def = CARD_MAP[item.cardId];
      if (!def) return false;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
      if (!q) return true;
      const finishName = FINISH_MAP[item.finishId]?.name.toLowerCase() ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        def.setNumber.toLowerCase().includes(q) ||
        finishName.includes(q) ||
        String(item.serial).includes(q)
      );
    });
  }, [availableCards, cardSearch]);

  const pageSize = PAGE_SIZE_BY_VIEW[cardViewMode];
  const totalCardPages = Math.max(1, Math.ceil(filteredAvailable.length / pageSize));
  const safeCardPage = Math.min(cardPage, totalCardPages - 1);
  const pagedAvailable = useMemo(() => {
    const start = safeCardPage * pageSize;
    return filteredAvailable.slice(start, start + pageSize);
  }, [filteredAvailable, safeCardPage, pageSize]);

  useEffect(() => {
    setCardPage(0);
  }, [cardSearch, cardViewMode]);

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    cards.forEach((c) => map.set(c.instanceId, c));
    return map;
  }, [cards]);

  const selectedCardItem = useMemo(() => {
    if (selected?.kind !== 'card') return null;
    return config.items.find((it) => it.instanceId === selected.id) ?? null;
  }, [selected, config.items]);

  const selectedStickerItem = useMemo(() => {
    if (selected?.kind !== 'sticker') return null;
    return config.stickers.find((s) => s.id === selected.id) ?? null;
  }, [selected, config.stickers]);

  const addCardToBoard = (instanceId: string, dropX?: number, dropY?: number) => {
    if (placedIds.has(instanceId) || config.items.length >= MAX_SHOWCASE_CARDS) return;
    soundEngine.playCardSnap();
    const maxZ = config.items.reduce((m, it) => Math.max(m, it.zIndex), 0);
    const pos = getAutoCardPosition(config.items.length, config.items.length + 1);
    const nextItem: ShowcaseCardItem = {
      instanceId,
      caseStyle: defaultCase,
      fastener: config.mode === 'corkboard' ? defaultFastener : 'none',
      x: typeof dropX === 'number' ? Math.max(10, Math.min(90, snapCoord(dropX, config.snapToGrid))) : pos.x,
      y: typeof dropY === 'number' ? Math.max(14, Math.min(86, snapCoord(dropY, config.snapToGrid))) : pos.y,
      rotate: config.mode === 'corkboard' ? pos.rotate : 0,
      scale: 1,
      tiltX: 0,
      tiltY: 0,
      zIndex: maxZ + 1,
      caption: '',
    };
    commit((prev) => ({ ...prev, items: [...prev.items, nextItem] }));
    setSelected({ kind: 'card', id: instanceId });
  };

  const updateSelectedCard = (patch: Partial<ShowcaseCardItem>, recordUndo = false) => {
    if (!selectedCardItem) return;
    commit(
      (prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.instanceId === selectedCardItem.instanceId ? { ...it, ...patch } : it
        ),
      }),
      recordUndo
    );
  };

  const removeSelectedCard = () => {
    if (!selectedCardItem) return;
    soundEngine.playCardSnap();
    const targetId = selectedCardItem.instanceId;
    commit((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.instanceId !== targetId),
    }));
    setSelected(null);
  };

  const addStickerToBoard = (stickerId: string) => {
    if (config.stickers.length >= MAX_SHOWCASE_STICKERS) return;
    soundEngine.playCardSnap();
    const maxZ = Math.max(
      20,
      config.stickers.reduce((m, s) => Math.max(m, s.zIndex), 0)
    );
    const jitterX = 24 + ((config.stickers.length * 17) % 52);
    const jitterY = 22 + ((config.stickers.length * 13) % 54);
    const newStk: ShowcaseStickerItem = {
      id: createShowcaseStickerId(),
      stickerId,
      x: jitterX,
      y: jitterY,
      rotate: stickerId === 'note' ? ((config.stickers.length % 2 === 0 ? -1 : 1) * 4) : ((config.stickers.length % 3) - 1) * 8,
      scale: 1,
      zIndex: maxZ + 1,
      text: stickerId === 'note' ? 'Recuerdo' : undefined,
      color: noteColor,
    };
    commit((prev) => ({ ...prev, stickers: [...prev.stickers, newStk] }));
    setSelected({ kind: 'sticker', id: newStk.id });
  };

  const updateSelectedSticker = (patch: Partial<ShowcaseStickerItem>, recordUndo = false) => {
    if (!selectedStickerItem) return;
    commit(
      (prev) => ({
        ...prev,
        stickers: prev.stickers.map((s) =>
          s.id === selectedStickerItem.id ? { ...s, ...patch } : s
        ),
      }),
      recordUndo
    );
  };

  const duplicateSelectedSticker = () => {
    if (!selectedStickerItem || config.stickers.length >= MAX_SHOWCASE_STICKERS) return;
    const copy: ShowcaseStickerItem = {
      ...selectedStickerItem,
      id: createShowcaseStickerId(),
      x: Math.min(92, selectedStickerItem.x + 6),
      y: Math.min(92, selectedStickerItem.y + 6),
      zIndex: selectedStickerItem.zIndex + 1,
    };
    commit((prev) => ({ ...prev, stickers: [...prev.stickers, copy] }));
    setSelected({ kind: 'sticker', id: copy.id });
  };

  const removeSelectedSticker = () => {
    if (!selectedStickerItem) return;
    const targetId = selectedStickerItem.id;
    commit((prev) => ({
      ...prev,
      stickers: prev.stickers.filter((s) => s.id !== targetId),
    }));
    setSelected(null);
  };

  const handleSwitchMode = (nextMode: 'gallery' | 'corkboard') => {
    if (config.mode === nextMode) return;
    soundEngine.playPageTurn();
    commit((prev) => {
      if (nextMode === 'corkboard') {
        const nextItems = prev.items.map((it, idx) => {
          const pos = getAutoCardPosition(idx, prev.items.length);
          return {
            ...it,
            x: it.x === 50 && it.y === 50 ? pos.x : it.x,
            y: it.x === 50 && it.y === 50 ? pos.y : it.y,
            rotate: it.rotate === 0 ? pos.rotate : it.rotate,
            fastener: it.fastener === 'none' ? defaultFastener : it.fastener,
          };
        });
        return {
          ...prev,
          mode: 'corkboard',
          theme: prev.theme === 'obsidian-vault' ? 'cork-oak' : prev.theme,
          items: nextItems,
        };
      }
      return {
        ...prev,
        mode: 'gallery',
        items: prev.items.map((it) => ({ ...it, rotate: 0, fastener: 'none' })),
      };
    });
  };

  const updateLightFromPointer = (clientX: number, clientY: number) => {
    const rect = lightPadRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(0, Math.min(100, Math.round(((clientY - rect.top) / rect.height) * 100)));
    onChangeConfig({
      ...config,
      lighting: { ...config.lighting, x, y, lightsOff: false },
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Studio Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switch: larger stylized Vitrina 3D vs Tablón de corcho */}
          <div
            data-tutorial-target="showcase-mode-switch"
            className="grid grid-cols-2 gap-2.5 w-full sm:w-auto"
          >
            <button
              type="button"
              data-testid="showcase-mode-gallery"
              onClick={() => handleSwitchMode('gallery')}
              className={`group relative overflow-hidden chamfer-md px-4 sm:px-5 py-3 text-left flex items-center gap-3 border-2 cursor-pointer transition-all min-w-[168px] sm:min-w-[205px] ${
                config.mode === 'gallery'
                  ? 'bg-gradient-to-br from-[#161B26] via-[#1F2736] to-[#0E121A] text-white border-[#FFE600] shadow-[0_8px_24px_rgba(255,230,0,0.22)] -translate-y-0.5'
                  : 'bg-white/90 dark:bg-[#171C26] text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#343D4B] hover:border-[#111316] dark:hover:border-[#FFE600]/65'
              }`}
            >
              <span
                className={`w-10 h-10 chamfer-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                  config.mode === 'gallery'
                    ? 'bg-[#FFE600] text-[#111316] shadow-[0_0_16px_rgba(255,230,0,0.45)]'
                    : 'bg-[#E2E8F0] dark:bg-white/10 text-[#334155] dark:text-[#CBD5E1]'
                }`}
              >
                <LayoutGrid className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold tracking-tight leading-tight">
                  Vitrina 3D
                </span>
                <span
                  className={`block text-[10.5px] leading-tight truncate ${
                    config.mode === 'gallery' ? 'text-[#FFE600]/90' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Estantería con focos
                </span>
              </span>
            </button>

            <button
              type="button"
              data-testid="showcase-mode-corkboard"
              onClick={() => handleSwitchMode('corkboard')}
              className={`group relative overflow-hidden chamfer-md px-4 sm:px-5 py-3 text-left flex items-center gap-3 border-2 cursor-pointer transition-all min-w-[168px] sm:min-w-[205px] ${
                config.mode === 'corkboard'
                  ? 'bg-gradient-to-br from-[#6D4625] via-[#8D5B32] to-[#4A2E16] text-[#FFF8EB] border-[#FFE600] shadow-[0_8px_24px_rgba(141,91,50,0.42)] -translate-y-0.5'
                  : 'bg-white/90 dark:bg-[#171C26] text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#343D4B] hover:border-[#8D5B32] dark:hover:border-[#FFE600]/65'
              }`}
            >
              <span
                className={`w-10 h-10 chamfer-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                  config.mode === 'corkboard'
                    ? 'bg-[#FFE600] text-[#111316] shadow-[0_0_16px_rgba(255,230,0,0.45)]'
                    : 'bg-[#F5E6CE] dark:bg-[#3A2818] text-[#6D4625] dark:text-[#FDE68A]'
                }`}
              >
                <Pin className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold tracking-tight leading-tight">
                  Tablón de corcho
                </span>
                <span
                  className={`block text-[10.5px] leading-tight truncate ${
                    config.mode === 'corkboard' ? 'text-[#FDE68A]' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Chinchetas y notas
                </span>
              </span>
            </button>
          </div>

          <TacticalButton
            type="button"
            variant={config.lighting.lightsOff ? 'hazard' : 'outline'}
            size="sm"
            onClick={() =>
              commit((prev) => ({
                ...prev,
                lighting: { ...prev.lighting, lightsOff: !prev.lighting.lightsOff },
              }))
            }
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{config.lighting.lightsOff ? 'Encender sala' : 'Apagar la luz'}</span>
          </TacticalButton>

          {config.mode === 'corkboard' && config.items.length >= 2 && (
            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                soundEngine.playCardSnap();
                commit((prev) => ({ ...prev, items: autoArrangeCorkboardItems(prev.items) }));
              }}
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Auto-ordenar</span>
            </TacticalButton>
          )}

          {undoStack.length > 0 && (
            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUndo}
              title="Deshacer último cambio"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Deshacer</span>
            </TacticalButton>
          )}
        </div>

        <div className="flex items-center gap-2">
          <TacticalButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTutorialOpen(true)}
            title="Ver tutorial de Vitrina 3D"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tutorial</span>
          </TacticalButton>
          <span data-tutorial-target="showcase-preview-btn" className="inline-flex">
            <TacticalButton
              type="button"
              variant={previewMode ? 'hazard' : 'outline'}
              size="sm"
              onClick={() => {
                setPreviewMode((v) => !v);
                setSelected(null);
              }}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{previewMode ? 'Seguir editando' : 'Vista previa'}</span>
            </TacticalButton>
          </span>
        </div>
      </div>

      {/* Prominent Full-Width Craft Supply Box CTA */}
      {!previewMode && (
        <button
          type="button"
          data-testid="add-showcase-btn"
          data-tutorial-target="showcase-craft-box"
          onClick={() => {
            soundEngine.playPageTurn();
            setBoxOpen((v) => !v);
          }}
          className={`w-full chamfer-lg border-2 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-left cursor-pointer transition-all shadow-lg ${
            boxOpen
              ? 'border-[#FFE600] bg-gradient-to-r from-[#5A381D] via-[#7A4E29] to-[#5A381D] text-[#FFF8EB] shadow-[0_10px_28px_rgba(0,0,0,0.28)]'
              : 'border-[#8D5B32] dark:border-[#FFE600]/80 bg-gradient-to-r from-[#6D4625] via-[#9C6A3D] to-[#6D4625] dark:from-[#2F2114] dark:via-[#4A3420] dark:to-[#2F2114] text-[#FFF8EB] hover:brightness-110 hover:-translate-y-0.5 shadow-[0_12px_28px_rgba(0,0,0,0.24)]'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 chamfer-md bg-[#FFE600] text-[#111316] border-2 border-[#111316] flex items-center justify-center shrink-0 shadow-md">
              <Box className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base sm:text-lg font-black uppercase tracking-wide text-[#FFE600] truncate">
                {boxOpen ? 'Cerrar Cajita de Manualidades' : 'Abrir Cajita de Manualidades'}
              </p>
              <p className="text-xs sm:text-[13px] text-[#FFF8EB]/90 truncate">
                Cartas de tu colección · Pegatinas y notas · Temas, luz 2D y placa grabada
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 ml-auto">
            <div className="hidden sm:flex flex-col items-end font-mono-num text-[11px] leading-tight">
              <span className="text-[#FFE600] font-bold">
                {config.items.length}/{MAX_SHOWCASE_CARDS} CARTAS
              </span>
              <span className="text-[#FDE68A]/85">
                {config.stickers.length}/{MAX_SHOWCASE_STICKERS} ADORNOS
              </span>
            </div>
            <span className="chamfer-sm px-3.5 py-2 bg-[#FFE600] text-[#111316] font-display text-xs font-extrabold uppercase tracking-wider shadow">
              {boxOpen ? 'Guardar' : 'Abrir'}
            </span>
          </div>
        </button>
      )}

      {/* Stylized Hinged Craft Supply Box ("Cajita de Manualidades") */}
      {boxOpen && !previewMode && (
        <div
          className="relative overflow-hidden chamfer-lg border-2 border-[#8D5B32] dark:border-[#C8942E]/75 bg-gradient-to-b from-[#F5E6CE] via-[#EAD4B2] to-[#DEC297] dark:from-[#261D14] dark:via-[#1E1710] dark:to-[#16110C] shadow-[0_18px_40px_rgba(0,0,0,0.28)]"
          style={{ perspective: '900px' }}
        >
          {/* Animated open craft-box lid lip */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 bg-gradient-to-r from-[#6D4625] via-[#8D5B32] to-[#6D4625] dark:from-[#3A2818] dark:via-[#4E3620] dark:to-[#3A2818] border-b-2 border-[#4A2E16] text-[#FFF8EB]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-sm bg-[#FFE600] text-[#111316] flex items-center justify-center shadow-sm shrink-0">
                <Box className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold tracking-wide uppercase truncate">
                  Cajita de Manualidades
                </h3>
                <p className="text-[10px] text-[#FDE68A]/90 truncate">
                  {config.items.length}/{MAX_SHOWCASE_CARDS} cartas · {config.stickers.length}/{MAX_SHOWCASE_STICKERS} adornos
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex bg-black/25 p-0.5 rounded-sm border border-white/15">
                <button
                  type="button"
                  onClick={() => setActiveTray('cards')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                    activeTray === 'cards'
                      ? 'bg-[#FFE600] text-[#111316]'
                      : 'text-[#FFF8EB]/80 hover:text-white'
                  }`}
                >
                  <Layers className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Cartas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTray('stickers')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                    activeTray === 'stickers'
                      ? 'bg-[#FFE600] text-[#111316]'
                      : 'text-[#FFF8EB]/80 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Pegatinas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTray('style')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                    activeTray === 'style'
                      ? 'bg-[#FFE600] text-[#111316]'
                      : 'text-[#FFF8EB]/80 hover:text-white'
                  }`}
                >
                  <Palette className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Estilo y luz</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBoxOpen(false)}
                aria-label="Cerrar cajita"
                className="p-1 text-[#FFF8EB]/80 hover:text-[#FFE600] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Inner Wooden/Felt Compartments */}
          <div className="p-4 sm:p-5 space-y-3">
            {/* TRAY 1: CARDS */}
            {activeTray === 'cards' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <CardSearchInput
                    value={cardSearch}
                    onChange={setCardSearch}
                    variant="wood"
                    placeholder="Buscar por nombre, acabado, #serie o Serie:..."
                    testId="showcase-search-input"
                    className="flex-1 min-w-[210px] max-w-md"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {/* 3 Card View Mode Switcher: Grande (default), Pequeña, Completa */}
                    <div className="inline-flex bg-white/75 dark:bg-[#1B1713] p-0.5 rounded-sm border border-[#B89870]/70 dark:border-[#4A3B2C]">
                      <button
                        type="button"
                        onClick={() => setCardViewMode('large')}
                        title="Vista grande (carta y acabado, clic o arrastrar)"
                        className={`px-2 py-1 text-[10px] font-bold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                          cardViewMode === 'large'
                            ? 'bg-[#111316] text-[#FFE600]'
                            : 'text-[#5C3D1E] dark:text-[#E7D3B7] hover:bg-black/5'
                        }`}
                      >
                        <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                        <span>Grande</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardViewMode('small')}
                        title="Vista compacta"
                        className={`px-2 py-1 text-[10px] font-bold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                          cardViewMode === 'small'
                            ? 'bg-[#111316] text-[#FFE600]'
                            : 'text-[#5C3D1E] dark:text-[#E7D3B7] hover:bg-black/5'
                        }`}
                      >
                        <Rows3 className="w-3 h-3" aria-hidden="true" />
                        <span>Pequeña</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardViewMode('full')}
                        title="Vista completa con detalles y botón colocar"
                        className={`px-2 py-1 text-[10px] font-bold rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors ${
                          cardViewMode === 'full'
                            ? 'bg-[#111316] text-[#FFE600]'
                            : 'text-[#5C3D1E] dark:text-[#E7D3B7] hover:bg-black/5'
                        }`}
                      >
                        <Maximize2 className="w-3 h-3" aria-hidden="true" />
                        <span>Completa</span>
                      </button>
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-[#5C3D1E] dark:text-[#E7D3B7]">
                      {config.items.length}/{MAX_SHOWCASE_CARDS}
                    </span>
                  </div>
                </div>

                {/* Default case / fastener pickers inside box */}
                <div className="flex flex-wrap items-center gap-2 text-[10px]">
                  <span className="font-semibold text-[#5C3D1E] dark:text-[#E7D3B7] uppercase tracking-wider">
                    Carcasa al colocar:
                  </span>
                  {SHOWCASE_CASE_STYLES.map((cs) => (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => setDefaultCase(cs.id)}
                      className={`px-2 py-0.5 rounded-sm border cursor-pointer transition-colors ${
                        defaultCase === cs.id
                          ? 'bg-[#111316] text-[#FFE600] border-[#111316] dark:bg-[#FFE600] dark:text-[#111316]'
                          : 'bg-white/75 dark:bg-[#1E1A16] text-[#4A2E16] dark:text-[#E7D3B7] border-[#B89870]/60 dark:border-[#4A3B2C]'
                      }`}
                    >
                      {cs.name}
                    </button>
                  ))}
                  {config.mode === 'corkboard' && (
                    <>
                      <span className="ml-1 font-semibold text-[#5C3D1E] dark:text-[#E7D3B7] uppercase tracking-wider">
                        Fijación:
                      </span>
                      {SHOWCASE_FASTENERS.slice(0, 6).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setDefaultFastener(f.id)}
                          title={f.name}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border cursor-pointer transition-colors ${
                            defaultFastener === f.id
                              ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                              : 'bg-white/75 dark:bg-[#1E1A16] text-[#4A2E16] dark:text-[#E7D3B7] border-[#B89870]/60'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/25"
                            style={{ backgroundColor: f.swatch }}
                          />
                          <span className="hidden sm:inline">{f.name.replace('Chincheta ', '').replace('Washi ', 'W. ')}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>

                {config.items.length >= MAX_SHOWCASE_CARDS ? (
                  <p className="py-4 text-center text-xs text-[#5C3D1E] dark:text-[#E7D3B7]">
                    Ya tienes {MAX_SHOWCASE_CARDS}/{MAX_SHOWCASE_CARDS} cartas colocadas. Retira alguna para añadir otra.
                  </p>
                ) : filteredAvailable.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#5C3D1E] dark:text-[#E7D3B7]">
                    No se encontraron cartas disponibles con ese filtro.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {/* VIEW 1: GRANDE (structured grid: card + finish only, click or drag — NO extra buttons) */}
                    {cardViewMode === 'large' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 justify-items-center">
                        {pagedAvailable.map((item) => {
                          const def = CARD_MAP[item.cardId];
                          if (!def) return null;
                          return (
                            <div
                              key={item.instanceId}
                              role="button"
                              tabIndex={0}
                              draggable
                              title={`Arrastra o haz clic para colocar ${def.title}`}
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/folio-card', item.instanceId);
                                e.dataTransfer.effectAllowed = 'copy';
                              }}
                              onClick={() => addCardToBoard(item.instanceId)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  addCardToBoard(item.instanceId);
                                }
                              }}
                              className="group w-full max-w-[168px] flex flex-col items-center gap-1.5 cursor-grab active:cursor-grabbing select-none focus:outline-none"
                            >
                              <div className="w-full pointer-events-none transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-[1.03]">
                                <CollectibleCard
                                  card={def}
                                  finishId={item.finishId}
                                  serial={item.serial}
                                  pulledAt={item.pulledAt}
                                  size="sm"
                                  fluidSize
                                  interactiveTilt={false}
                                />
                              </div>
                              <span className="text-[11px] font-display font-bold text-[#4A2E16] dark:text-[#FDE68A] text-center truncate w-full px-1">
                                {FINISH_MAP[item.finishId].name}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* VIEW 2: PEQUEÑA (compact — ultra-tiny 88px cached thumbs, 18 per page) */}
                    {cardViewMode === 'small' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                        {pagedAvailable.map((item) => {
                          const def = CARD_MAP[item.cardId];
                          if (!def) return null;
                          return (
                            <button
                              key={item.instanceId}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/folio-card', item.instanceId);
                                e.dataTransfer.effectAllowed = 'copy';
                              }}
                              onClick={() => addCardToBoard(item.instanceId)}
                              className="group chamfer-sm border border-[#B89870] dark:border-[#4A3B2C] bg-white/90 dark:bg-[#1B1713] p-2 text-left hover:border-[#111316] dark:hover:border-[#FFE600] hover:-translate-y-0.5 cursor-pointer transition-all shadow-sm flex items-center gap-2"
                            >
                              <LowResCardThumb
                                src={def.imageUrl}
                                accentHex={def.accentHex}
                                paperHex={def.paperHex}
                                objectPosition={def.imagePosition}
                                maxPx={88}
                                className="w-8 h-11 object-cover rounded-[2px] border border-black/15 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-[#2C1A0C] dark:text-[#F8FAFC] truncate">
                                  {def.title}
                                </p>
                                <p className="text-[9px] text-[#78593A] dark:text-[#D4A442] truncate">
                                  {FINISH_MAP[item.finishId].name}
                                </p>
                                <p className="font-mono-num text-[9px] text-[#8C7055] dark:text-[#9AA3AF]">
                                  #{String(item.serial).padStart(4, '0')}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* VIEW 3: TAMAÑO COMPLETO (only 2 cards rendered at once for maximum smoothness!) */}
                    {cardViewMode === 'full' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 place-items-center py-2">
                        {pagedAvailable.map((item) => {
                          const def = CARD_MAP[item.cardId];
                          if (!def) return null;
                          return (
                            <div
                              key={item.instanceId}
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/folio-card', item.instanceId);
                                e.dataTransfer.effectAllowed = 'copy';
                              }}
                              className="w-full max-w-[280px] chamfer-md border border-[#B89870] dark:border-[#4A3B2C] bg-white/85 dark:bg-[#1B1713] p-4 flex flex-col items-center gap-3 shadow-md"
                            >
                              <div className="w-[180px] pointer-events-none">
                                <CollectibleCard
                                  card={def}
                                  finishId={item.finishId}
                                  serial={item.serial}
                                  pulledAt={item.pulledAt}
                                  size="md"
                                  fluidSize
                                  interactiveTilt={false}
                                />
                              </div>
                              <div className="text-center w-full">
                                <p className="font-display text-sm font-bold text-[#2C1A0C] dark:text-[#F8FAFC] truncate">
                                  {def.title}
                                </p>
                                <p className="text-[11px] text-[#78593A] dark:text-[#D4A442]">
                                  {FINISH_MAP[item.finishId].name} · #{String(item.serial).padStart(4, '0')}
                                </p>
                              </div>
                              <TacticalButton
                                type="button"
                                variant="primary"
                                size="sm"
                                className="w-full"
                                onClick={() => addCardToBoard(item.instanceId)}
                              >
                                Colocar en {config.mode === 'corkboard' ? 'tablón' : 'vitrina'}
                              </TacticalButton>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Pagination Bar (ensures only a few cards are ever loaded in DOM!) */}
                    {totalCardPages > 1 && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#B89870]/45 dark:border-[#4A3B2C]">
                        <button
                          type="button"
                          disabled={safeCardPage === 0}
                          onClick={() => setCardPage((p) => Math.max(0, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold chamfer-sm border border-[#B89870] dark:border-[#4A3B2C] bg-white/80 dark:bg-[#1B1713] text-[#4A2E16] dark:text-[#FDE68A] disabled:opacity-40 cursor-pointer hover:border-[#111316]"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Anterior</span>
                        </button>
                        <span className="font-mono-num text-[11px] font-semibold text-[#5C3D1E] dark:text-[#E7D3B7]">
                          Página {safeCardPage + 1} / {totalCardPages} · {filteredAvailable.length} cartas
                        </span>
                        <button
                          type="button"
                          disabled={safeCardPage >= totalCardPages - 1}
                          onClick={() => setCardPage((p) => Math.min(totalCardPages - 1, p + 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold chamfer-sm border border-[#B89870] dark:border-[#4A3B2C] bg-white/80 dark:bg-[#1B1713] text-[#4A2E16] dark:text-[#FDE68A] disabled:opacity-40 cursor-pointer hover:border-[#111316]"
                        >
                          <span>Siguiente</span>
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TRAY 2: STICKERS & STICKY NOTES */}
            {activeTray === 'stickers' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#B89870]/50 dark:border-[#4A3B2C]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-[#4A2E16] dark:text-[#FDE68A] flex items-center gap-1">
                      <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
                      Nota adhesiva:
                    </span>
                    {(Object.keys(SHOWCASE_NOTE_COLORS) as ShowcaseNoteColorId[]).map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setNoteColor(cid)}
                        title={SHOWCASE_NOTE_COLORS[cid].name}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                          noteColor === cid ? 'scale-125 border-[#111316] dark:border-[#FFE600]' : 'border-white/70'
                        }`}
                        style={{ backgroundColor: SHOWCASE_NOTE_COLORS[cid].bg }}
                      />
                    ))}
                    <TacticalButton
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={config.stickers.length >= MAX_SHOWCASE_STICKERS}
                      onClick={() => addStickerToBoard('note')}
                    >
                      Añadir nota
                    </TacticalButton>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-[#5C3D1E] dark:text-[#E7D3B7]">
                    {config.stickers.length}/{MAX_SHOWCASE_STICKERS} adornos
                  </span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-10 gap-2 max-h-[210px] overflow-y-auto tactical-scroll pr-1">
                  {SHOWCASE_STICKERS.map((stk) => (
                    <button
                      key={stk.id}
                      type="button"
                      disabled={config.stickers.length >= MAX_SHOWCASE_STICKERS}
                      onClick={() => addStickerToBoard(stk.id)}
                      title={`Añadir ${stk.label}`}
                      className="flex flex-col items-center justify-center gap-1 p-2 rounded-sm bg-white/65 dark:bg-[#1B1713] border border-[#B89870]/60 dark:border-[#4A3B2C] hover:border-[#111316] dark:hover:border-[#FFE600] hover:-translate-y-0.5 cursor-pointer disabled:opacity-45 transition-all"
                    >
                      <ShowcaseStickerVisual stickerId={stk.id} compact />
                      <span className="text-[9px] font-medium text-[#4A2E16] dark:text-[#E7D3B7] truncate w-full text-center">
                        {stk.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TRAY 3: STYLE, LIGHTING, TILT & PLAQUE */}
            {activeTray === 'style' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Themes */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#4A2E16] dark:text-[#FDE68A]">
                    Superficie y marco
                  </h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHOWCASE_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playCardSnap();
                          commit((prev) => ({ ...prev, theme: t.id }));
                        }}
                        className={`p-2 rounded-sm border text-left cursor-pointer transition-all flex items-center gap-2 ${
                          config.theme === t.id
                            ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] shadow-md'
                            : 'bg-white/80 dark:bg-[#1B1713] text-[#2C1A0C] dark:text-[#F8FAFC] border-[#B89870]/60 dark:border-[#4A3B2C] hover:border-[#111316]'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-[2px] border border-white/50 shrink-0 shadow-inner"
                          style={{ backgroundImage: t.swatch }}
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold truncate">{t.name}</p>
                        </div>
                      </button>
                    ))}
                  </div>

                  {config.mode === 'gallery' ? (
                    <div className="pt-1 space-y-1.5">
                      <h5 className="text-[10px] font-bold uppercase tracking-wider text-[#5C3D1E] dark:text-[#E7D3B7]">
                        Material de repisa / pedestal
                      </h5>
                      <div className="flex flex-wrap gap-1.5">
                        {SHOWCASE_PEDESTALS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => commit((prev) => ({ ...prev, pedestal: p.id }))}
                            className={`px-2 py-1 text-[10px] font-semibold rounded-sm border cursor-pointer ${
                              config.pedestal === p.id
                                ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                                : 'bg-white/80 dark:bg-[#1B1713] text-[#4A2E16] dark:text-[#E7D3B7] border-[#B89870]/60'
                            }`}
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-1 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => commit((prev) => ({ ...prev, showStrings: !prev.showStrings }))}
                        className={`px-2.5 py-1 text-[10px] font-semibold rounded-sm border flex items-center gap-1.5 cursor-pointer ${
                          config.showStrings
                            ? 'bg-[#DC2626] text-white border-[#991B1B]'
                            : 'bg-white/80 dark:bg-[#1B1713] text-[#4A2E16] dark:text-[#E7D3B7] border-[#B89870]/60'
                        }`}
                      >
                        <Pin className="w-3 h-3" aria-hidden="true" />
                        <span>Hilos conectores</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => commit((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }))}
                        className={`px-2.5 py-1 text-[10px] font-semibold rounded-sm border flex items-center gap-1.5 cursor-pointer ${
                          config.snapToGrid
                            ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                            : 'bg-white/80 dark:bg-[#1B1713] text-[#4A2E16] dark:text-[#E7D3B7] border-[#B89870]/60'
                        }`}
                      >
                        <Grid className="w-3 h-3" aria-hidden="true" />
                        <span>Ajustar a rejilla</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Interactive 2D Light Source Pad */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#4A2E16] dark:text-[#FDE68A] flex items-center gap-1">
                      <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                      Dirección de la luz
                    </h4>
                    <span className="font-mono-num text-[10px] text-[#5C3D1E] dark:text-[#E7D3B7]">
                      {config.lighting.x}%, {config.lighting.y}%
                    </span>
                  </div>
                  <div
                    ref={lightPadRef}
                    onPointerDown={(e) => {
                      lightDragRef.current = true;
                      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                      updateLightFromPointer(e.clientX, e.clientY);
                    }}
                    onPointerMove={(e) => {
                      if (lightDragRef.current) updateLightFromPointer(e.clientX, e.clientY);
                    }}
                    onPointerUp={() => {
                      lightDragRef.current = false;
                    }}
                    className="relative h-24 rounded-sm border-2 border-[#8D5B32]/60 dark:border-[#4A3B2C] bg-[#161A22] cursor-crosshair overflow-hidden touch-none"
                    style={{
                      backgroundImage: `radial-gradient(circle at ${config.lighting.x}% ${config.lighting.y}%, rgba(255,230,0,0.45) 0%, transparent 58%)`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full bg-[#FFE600] border-2 border-white shadow-[0_0_12px_#FFE600] absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ left: `${config.lighting.x}%`, top: `${config.lighting.y}%` }}
                    />
                    <span className="absolute bottom-1 right-1.5 text-[9px] text-white/55 pointer-events-none">
                      Arrastra el foco
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {SHOWCASE_LIGHT_COLORS.map((lc) => (
                        <button
                          key={lc.id}
                          type="button"
                          title={`Luz ${lc.name}`}
                          onClick={() =>
                            commit((prev) => ({
                              ...prev,
                              lighting: { ...prev.lighting, color: lc.id },
                            }))
                          }
                          className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                            config.lighting.color === lc.id
                              ? 'scale-125 border-[#111316] dark:border-[#FFE600]'
                              : 'border-white/70'
                          }`}
                          style={{ backgroundColor: lc.swatch }}
                        />
                      ))}
                    </div>
                    <label className="flex items-center gap-1.5 text-[10px] text-[#5C3D1E] dark:text-[#E7D3B7]">
                      <span>Intens.</span>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={config.lighting.intensity}
                        onChange={(e) =>
                          commit(
                            (prev) => ({
                              ...prev,
                              lighting: { ...prev.lighting, intensity: Number(e.target.value) },
                            }),
                            false
                          )
                        }
                        className="w-16 accent-[#111316] dark:accent-[#FFE600]"
                      />
                    </label>
                  </div>
                </div>

                {/* Global Tilt & Engraved Plaque */}
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#4A2E16] dark:text-[#FDE68A]">
                    Inclinación global y placa
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-[10px] text-[#5C3D1E] dark:text-[#E7D3B7]">
                    <label className="space-y-0.5">
                      <span>Ángulo X ({config.globalTiltX}°)</span>
                      <input
                        type="range"
                        min={-20}
                        max={20}
                        value={config.globalTiltX}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, globalTiltX: Number(e.target.value) }), false)
                        }
                        className="w-full accent-[#111316] dark:accent-[#FFE600]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span>Ángulo Y ({config.globalTiltY}°)</span>
                      <input
                        type="range"
                        min={-20}
                        max={20}
                        value={config.globalTiltY}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, globalTiltY: Number(e.target.value) }), false)
                        }
                        className="w-full accent-[#111316] dark:accent-[#FFE600]"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#4A2E16] dark:text-[#E7D3B7] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.showPlaque}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, showPlaque: e.target.checked }))
                        }
                        className="accent-[#111316] dark:accent-[#FFE600]"
                      />
                      Mostrar placa grabada
                    </label>
                    {config.showPlaque && (
                      <div className="space-y-1">
                        <input
                          type="text"
                          maxLength={42}
                          value={config.plaqueTitle}
                          onChange={(e) =>
                            commit((prev) => ({ ...prev, plaqueTitle: e.target.value }), false)
                          }
                          placeholder="Título de tu vitrina o tablón"
                          className="w-full px-2.5 py-1 text-xs rounded-sm border border-[#B89870] dark:border-[#4A3B2C] bg-white/90 dark:bg-[#141210] text-[#2C1A0C] dark:text-[#F8FAFC]"
                        />
                        <input
                          type="text"
                          maxLength={56}
                          value={config.plaqueSubtitle}
                          onChange={(e) =>
                            commit((prev) => ({ ...prev, plaqueSubtitle: e.target.value }), false)
                          }
                          placeholder="Subtítulo opcional (ej. Favoritas 2025)"
                          className="w-full px-2.5 py-1 text-[11px] rounded-sm border border-[#B89870] dark:border-[#4A3B2C] bg-white/90 dark:bg-[#141210] text-[#2C1A0C] dark:text-[#F8FAFC]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MAIN LIVE SHOWCASE / CORKBOARD CANVAS */}
      <ShowcaseDisplay
        config={config}
        cards={cards}
        readOnly={previewMode}
        selected={selected}
        onSelect={setSelected}
        onInspectCard={onInspectCard}
        onMoveCard={(instanceId, x, y) => {
          onChangeConfig({
            ...config,
            items: config.items.map((it) =>
              it.instanceId === instanceId
                ? {
                    ...it,
                    x: Math.max(8, Math.min(92, snapCoord(x, config.snapToGrid))),
                    y: Math.max(12, Math.min(88, snapCoord(y, config.snapToGrid))),
                  }
                : it
            ),
          });
        }}
        onMoveSticker={(stickerId, x, y) => {
          onChangeConfig({
            ...config,
            stickers: config.stickers.map((s) =>
              s.id === stickerId
                ? {
                    ...s,
                    x: Math.max(4, Math.min(96, snapCoord(x, config.snapToGrid))),
                    y: Math.max(5, Math.min(95, snapCoord(y, config.snapToGrid))),
                  }
                : s
            ),
          });
        }}
        onTransformSticker={(stickerId, patch) => {
          onChangeConfig({
            ...config,
            stickers: config.stickers.map((s) =>
              s.id === stickerId ? { ...s, ...patch } : s
            ),
          });
        }}
        onExternalDropCard={addCardToBoard}
      />

      {/* Contextual Element Inspector: Vertical right sidebar OR bottom bar (user toggleable) */}
      {!previewMode && (selectedCardItem || selectedStickerItem) && (() => {
        const isSidebar = inspectorDock === 'sidebar';
        const dockToggleBtn = (
          <button
            type="button"
            data-testid="showcase-inspector-dock-toggle"
            onClick={toggleInspectorDock}
            title={isSidebar ? 'Trasladar el panel debajo del tablón' : 'Abrir opciones en sidebar lateral'}
            className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] bg-white/80 dark:bg-[#161C28] hover:border-[#111316] dark:hover:border-[#FFE600] text-[10px] font-mono-num font-bold text-[#334155] dark:text-[#E2E8F0] cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSidebar ? (
              <>
                <PanelBottom className="w-3 h-3" aria-hidden="true" />
                <span>Trasladar abajo</span>
              </>
            ) : (
              <>
                <PanelRight className="w-3 h-3" aria-hidden="true" />
                <span>Abrir en lateral</span>
              </>
            )}
          </button>
        );

        const body = selectedCardItem ? (
          <>
            <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#2E3644] pb-2 ${isSidebar ? 'shrink-0' : ''}`}>
              <div className="flex items-center gap-2 min-w-0">
                <Move className="w-3.5 h-3.5 text-[#111316] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-bold truncate">
                  {CARD_MAP[cardById.get(selectedCardItem.instanceId)?.cardId ?? '']?.title ?? 'Carta'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {dockToggleBtn}
                {isSidebar && (
                  <button
                    type="button"
                    aria-label="Cerrar panel"
                    onClick={() => setSelected(null)}
                    className="p-1 chamfer-sm text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className={isSidebar ? 'flex-1 min-h-0 overflow-y-auto tactical-scroll space-y-4 pr-0.5 text-[11px]' : 'space-y-3 text-[11px]'}>
              <div className="flex flex-wrap items-center gap-1.5">
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const inst = cardById.get(selectedCardItem.instanceId);
                    if (inst) onInspectCard(inst);
                  }}
                >
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  <span>360°</span>
                </TacticalButton>
                {config.mode === 'corkboard' && (
                  <>
                    <button
                      type="button"
                      title="Traer al frente"
                      onClick={() =>
                        updateSelectedCard({ zIndex: Math.min(55, selectedCardItem.zIndex + 2) }, true)
                      }
                      className="p-1.5 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Enviar atrás"
                      onClick={() =>
                        updateSelectedCard({ zIndex: Math.max(1, selectedCardItem.zIndex - 2) }, true)
                      }
                      className="p-1.5 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
                <TacticalButton type="button" variant="danger" size="sm" onClick={removeSelectedCard}>
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Retirar</span>
                </TacticalButton>
              </div>

              <div className={isSidebar ? 'space-y-4' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3'}>
                <div className="space-y-1.5">
                  <span className="font-semibold text-[#525866] dark:text-[#9AA3AF]">Carcasa</span>
                  <div className="flex flex-wrap gap-1">
                    {SHOWCASE_CASE_STYLES.map((cs) => (
                      <button
                        key={cs.id}
                        type="button"
                        onClick={() => updateSelectedCard({ caseStyle: cs.id }, true)}
                        className={`px-2 py-0.5 text-[10px] rounded-sm border cursor-pointer ${
                          selectedCardItem.caseStyle === cs.id
                            ? 'bg-[#111316] text-[#FFE600] border-[#111316] dark:bg-[#FFE600] dark:text-[#111316]'
                            : 'border-[#CBD2D9] dark:border-[#343D4B] text-[#525866] dark:text-[#CBD2D9]'
                        }`}
                      >
                        {cs.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="font-semibold text-[#525866] dark:text-[#9AA3AF]">Fijación</span>
                  <div className="flex flex-wrap gap-1.5">
                    {SHOWCASE_FASTENERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        title={f.name}
                        onClick={() => updateSelectedCard({ fastener: f.id }, true)}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                          selectedCardItem.fastener === f.id
                            ? 'scale-125 border-[#111316] dark:border-[#FFE600]'
                            : 'border-[#CBD2D9] dark:border-[#343D4B]'
                        }`}
                        style={{
                          backgroundColor: f.id === 'none' ? 'transparent' : f.swatch,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className={isSidebar ? 'space-y-2.5' : 'grid grid-cols-2 gap-2'}>
                  <label className="block space-y-0.5">
                    <span className="text-[#525866] dark:text-[#9AA3AF]">Inclin. X ({selectedCardItem.tiltX}°)</span>
                    <input
                      type="range"
                      min={-24}
                      max={24}
                      value={selectedCardItem.tiltX}
                      onChange={(e) => updateSelectedCard({ tiltX: Number(e.target.value) })}
                      className="w-full accent-[#111316] dark:accent-[#FFE600]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[#525866] dark:text-[#9AA3AF]">Inclin. Y ({selectedCardItem.tiltY}°)</span>
                    <input
                      type="range"
                      min={-24}
                      max={24}
                      value={selectedCardItem.tiltY}
                      onChange={(e) => updateSelectedCard({ tiltY: Number(e.target.value) })}
                      className="w-full accent-[#111316] dark:accent-[#FFE600]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[#525866] dark:text-[#9AA3AF]">Giro ({selectedCardItem.rotate}°)</span>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      value={selectedCardItem.rotate}
                      onChange={(e) => updateSelectedCard({ rotate: Number(e.target.value) })}
                      className="w-full accent-[#111316] dark:accent-[#FFE600]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[#525866] dark:text-[#9AA3AF]">Tamaño ({Math.round(selectedCardItem.scale * 100)}%)</span>
                    <input
                      type="range"
                      min={65}
                      max={135}
                      value={Math.round(selectedCardItem.scale * 100)}
                      onChange={(e) => updateSelectedCard({ scale: Number(e.target.value) / 100 })}
                      className="w-full accent-[#111316] dark:accent-[#FFE600]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#525866] dark:text-[#9AA3AF]">Etiqueta opcional</span>
                  <input
                    type="text"
                    maxLength={32}
                    value={selectedCardItem.caption ?? ''}
                    onChange={(e) => updateSelectedCard({ caption: e.target.value })}
                    placeholder="Ej. Mi carta favorita"
                    className="w-full px-2.5 py-1.5 text-xs chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#11151C]"
                  />
                </label>
              </div>
            </div>
          </>
        ) : selectedStickerItem ? (
          <>
            <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#2E3644] pb-2 ${isSidebar ? 'shrink-0' : ''}`}>
              <span className="font-display text-xs sm:text-sm font-bold flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {selectedStickerItem.stickerId === 'note' ? 'Nota adhesiva' : 'Pegatina'}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {dockToggleBtn}
                {isSidebar && (
                  <button
                    type="button"
                    aria-label="Cerrar panel"
                    onClick={() => setSelected(null)}
                    className="p-1 chamfer-sm text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className={isSidebar ? 'flex-1 min-h-0 overflow-y-auto tactical-scroll space-y-4 pr-0.5 text-[11px]' : 'space-y-3 text-[11px]'}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title="Traer al frente"
                  onClick={() =>
                    updateSelectedSticker({ zIndex: Math.min(68, selectedStickerItem.zIndex + 2) }, true)
                  }
                  className="p-1.5 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Enviar atrás"
                  onClick={() =>
                    updateSelectedSticker({ zIndex: Math.max(1, selectedStickerItem.zIndex - 2) }, true)
                  }
                  className="p-1.5 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Duplicar"
                  onClick={duplicateSelectedSticker}
                  className="p-1.5 chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <TacticalButton type="button" variant="danger" size="sm" onClick={removeSelectedSticker}>
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Quitar</span>
                </TacticalButton>
              </div>

              <div className={isSidebar ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-3 gap-3'}>
                <label className="block space-y-0.5">
                  <span className="text-[#525866] dark:text-[#9AA3AF]">Giro ({selectedStickerItem.rotate}°)</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedStickerItem.rotate}
                    onChange={(e) => updateSelectedSticker({ rotate: Number(e.target.value) })}
                    className="w-full accent-[#111316] dark:accent-[#FFE600]"
                  />
                  <span className="block text-[9px] text-[#6B7280] dark:text-[#94A3B8]">
                    Consejo: mantén clic derecho y arrastra para girar
                  </span>
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[#525866] dark:text-[#9AA3AF]">Tamaño ({Math.round(selectedStickerItem.scale * 100)}%)</span>
                  <input
                    type="range"
                    min={40}
                    max={240}
                    value={Math.round(selectedStickerItem.scale * 100)}
                    onChange={(e) => updateSelectedSticker({ scale: Number(e.target.value) / 100 })}
                    className="w-full accent-[#111316] dark:accent-[#FFE600]"
                  />
                  <span className="block text-[9px] text-[#6B7280] dark:text-[#94A3B8]">
                    O arrastra las esquinas del marco
                  </span>
                </label>
                {selectedStickerItem.stickerId === 'note' && (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      maxLength={48}
                      value={selectedStickerItem.text ?? ''}
                      onChange={(e) => updateSelectedSticker({ text: e.target.value })}
                      placeholder="Texto de la nota..."
                      className="w-full px-2.5 py-1.5 text-xs chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#11151C]"
                    />
                    <div className="flex items-center gap-1.5">
                      {(Object.keys(SHOWCASE_NOTE_COLORS) as ShowcaseNoteColorId[]).map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => updateSelectedSticker({ color: cid }, true)}
                          className={`w-4 h-4 rounded-full border-2 cursor-pointer ${
                            selectedStickerItem.color === cid
                              ? 'border-[#111316] dark:border-[#FFE600] scale-125'
                              : 'border-white/60'
                          }`}
                          style={{ backgroundColor: SHOWCASE_NOTE_COLORS[cid].bg }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null;

        if (isSidebar) {
          return (
            <aside
              data-testid="showcase-inspector-sidebar"
              aria-label="Opciones del elemento seleccionado"
              className="fixed right-3 top-20 bottom-4 z-40 w-[290px] max-w-[calc(100vw-24px)] flex flex-col"
            >
              <ChamferPanel
                variant="light"
                cut="md"
                showMarks
                className="h-full shadow-[0_20px_50px_rgba(0,0,0,0.4)]"
                innerClassName="h-full flex flex-col p-3.5 gap-3 overflow-hidden"
              >
                {body}
              </ChamferPanel>
            </aside>
          );
        }

        return (
          <div data-testid="showcase-inspector-bottom">
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-3.5 sm:p-4 space-y-3"
            >
              {body}
            </ChamferPanel>
          </div>
        );
      })()}

      {/* First-Time Interactive Tutorial Overlay */}
      <ShowcaseTutorialOverlay open={tutorialOpen} onClose={handleCloseTutorial} />
    </div>
  );
});
