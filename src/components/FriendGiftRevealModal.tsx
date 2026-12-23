import { Gift, Heart, Sparkles, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import {
  FRIEND_GIFT_MOTIF_MAP,
  FRIEND_GIFT_SERIES_OPTIONS,
  type FriendGiftPayload,
} from '../utils/friendshipHubLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, TacticalButton } from './TacticalUI';

interface FriendGiftRevealModalProps {
  gift: FriendGiftPayload | null;
  cards: OwnedCardInstance[];
  openedByName?: string | null;
  onClose: () => void;
  onInspectCard?: (card: OwnedCardInstance) => void;
}

export function FriendGiftRevealModal({
  gift,
  cards,
  openedByName,
  onClose,
  onInspectCard,
}: FriendGiftRevealModalProps) {
  if (!gift) return null;

  const isViewingFriendPulls = Boolean(openedByName);
  const motif = FRIEND_GIFT_MOTIF_MAP[gift.motif] ?? FRIEND_GIFT_MOTIF_MAP.estrellas;
  const seriesLabel =
    FRIEND_GIFT_SERIES_OPTIONS.find((s) => s.id === gift.series)?.label ?? gift.series;
  const pulledHeart = cards.some((c) => c.finishId === 'corazones');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={
        isViewingFriendPulls
          ? `Cartas que le salieron a ${openedByName}`
          : `Sobre de amigo de ${gift.fromName}`
      }
      data-testid="friend-gift-reveal-modal"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto chamfer-lg border-2 shadow-2xl bg-[#0F131A] text-white"
        style={{ borderColor: motif.borderHex }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Motif Header */}
        <div
          className="relative px-5 sm:px-7 py-5 flex items-start justify-between gap-4 border-b border-white/15"
          style={{ background: motif.gradientCss }}
        >
          <div className="min-w-0 space-y-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/35 border border-white/25 text-[10px] font-mono-num font-bold uppercase tracking-widest">
              <Gift className="w-3 h-3" aria-hidden="true" />
              <span>
                {isViewingFriendPulls
                  ? `Sobre diario abierto · ${motif.emoji} ${motif.label}`
                  : `Sobre diario de amigo · ${motif.emoji} ${motif.label}`}
              </span>
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              {isViewingFriendPulls
                ? `Cartas que le salieron a ${openedByName}`
                : `¡Regalo de ${gift.fromName}!`}
            </h3>
            <p className="text-xs text-white/90 font-medium">
              Serie elegida: <strong>{seriesLabel}</strong>
            </p>
            {gift.note && (
              <blockquote className="mt-2 px-3 py-1.5 chamfer-sm bg-black/35 border border-white/20 text-xs italic text-white">
                «{gift.note}»
              </blockquote>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSwitch('tab');
              onClose();
            }}
            aria-label="Cerrar sobre de amigo"
            className="w-9 h-9 chamfer-sm bg-black/40 border border-white/30 hover:bg-black/65 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 text-white" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 space-y-5">
          {pulledHeart && (
            <div className="flex items-center justify-center gap-2 px-4 py-2 chamfer-sm bg-rose-500/20 border border-rose-400/70 text-rose-200 text-xs font-bold">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-400" aria-hidden="true" />
              <span>
                {isViewingFriendPulls
                  ? `¡Suerte de amistad! A ${openedByName} le tocó el acabado especial «Corazones de Amistad».`
                  : '¡Suerte de amistad! Has sacado el acabado especial «Corazones de Amistad».'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {cards.map((inst) => {
              const def = CARD_MAP[inst.cardId];
              const fin = FINISH_MAP[inst.finishId];
              if (!def) return null;
              const isHeart = inst.finishId === 'corazones';
              return (
                <ChamferPanel
                  key={inst.instanceId}
                  variant="dark"
                  cut="md"
                  innerClassName={`p-3 flex flex-col items-center gap-2.5 h-full ${
                    isHeart ? 'ring-2 ring-rose-400/80' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectCard?.(inst)}
                    className="w-full max-w-[190px] cursor-pointer focus:outline-none"
                    title={`Inspeccionar ${def.title}`}
                  >
                    <CollectibleCard
                      card={def}
                      finishId={inst.finishId}
                      serial={inst.serial}
                      interactiveTilt
                      fluidSize
                      size="sm"
                    />
                  </button>
                  <div className="text-center min-w-0 w-full">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {def.title}
                    </p>
                    <p className="text-[10.5px] font-mono-num text-[#CBD5E1] truncate">
                      {def.series} · #{String(inst.serial).padStart(4, '0')}
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isHeart
                          ? 'bg-rose-500/25 text-rose-200 border border-rose-400/60'
                          : 'bg-[#FFE600]/15 text-[#FFE600] border border-[#FFE600]/35'
                      }`}
                    >
                      {isHeart ? (
                        <Heart className="w-2.5 h-2.5 fill-rose-300" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                      )}
                      {fin?.name ?? inst.finishId}
                    </span>
                  </div>
                </ChamferPanel>
              );
            })}
          </div>

          <div className="flex items-center justify-center pt-1">
            <TacticalButton
              type="button"
              variant="hazard"
              size="md"
              data-testid="friend-gift-claim-close-btn"
              onClick={() => {
                soundEngine.playAlbumPlace();
                onClose();
              }}
            >
              <CheckIcon />
              <span>
                {isViewingFriendPulls ? 'Cerrar' : '¡Añadidas a mi colección! Cerrar'}
              </span>
            </TacticalButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckIcon() {
  return <Sparkles className="w-4 h-4" aria-hidden="true" />;
}
