import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Check,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import { PROFILE_BADGE_MAP, type ProfileBadgeDef } from '../utils/badgeLogic';
import { formatLastSeenLabel, type FriendRecord } from '../utils/socialLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ProfileBadgesRow } from './ProfileBadgeIcon';
import { ShowcaseDisplay } from './ShowcaseDisplay';
import { ChamferPanel, RegistrationMarks, TacticalButton } from './TacticalUI';

interface FriendProfileModalProps {
  friend: FriendRecord | null;
  onClose: () => void;
  onInviteToTrade: (friend: FriendRecord) => void;
  onOpenChat?: (friend: FriendRecord) => void;
  unreadCount?: number;
  onRemoveFriend: (playerId: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
}

export function FriendProfileModal({
  friend,
  onClose,
  onInviteToTrade,
  onOpenChat,
  unreadCount = 0,
  onRemoveFriend,
  onInspectCard,
}: FriendProfileModalProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setConfirmRemove(false);
    setCopiedId(false);
  }, [friend?.playerId]);

  useEffect(() => {
    if (!friend) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [friend, onClose]);

  const badges = useMemo<ProfileBadgeDef[]>(() => {
    if (!friend || !friend.profile.showBadges) return [];
    const list: ProfileBadgeDef[] = [];
    for (const id of friend.profile.equippedBadgeIds) {
      const def = PROFILE_BADGE_MAP[id];
      if (def) list.push(def);
    }
    return list;
  }, [friend]);

  const avatarCard = useMemo(() => {
    const raw = friend?.profile.avatar?.card;
    if (!raw || !CARD_MAP[raw.cardId] || !FINISH_MAP[raw.finishId]) return null;
    return raw;
  }, [friend]);

  const featuredCard = useMemo(() => {
    const raw = friend?.profile.featuredCard;
    if (!raw || !CARD_MAP[raw.cardId] || !FINISH_MAP[raw.finishId]) return null;
    return raw;
  }, [friend]);

  const favoriteCards = useMemo(() => {
    if (!friend?.profile.showFavorites) return [];
    return friend.profile.favoriteCards.filter(
      (c) => Boolean(CARD_MAP[c.cardId]) && Boolean(FINISH_MAP[c.finishId])
    );
  }, [friend]);

  const showcaseCards = useMemo(() => {
    if (!friend?.profile.showcase) return [];
    return friend.profile.showcase.cards.filter(
      (c) => Boolean(CARD_MAP[c.cardId]) && Boolean(FINISH_MAP[c.finishId])
    );
  }, [friend]);

  if (!friend) return null;

  const { profile } = friend;
  const statusLabel = formatLastSeenLabel(friend.online, friend.lastSeenAt);
  const createdDateLabel = (() => {
    const d = new Date(profile.createdAt);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  })();

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(profile.playerId);
      soundEngine.playCardSnap();
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friend-profile-modal-title"
      data-testid="friend-profile-modal"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92dvh] bg-[#EEF2F6] dark:bg-[#0D1017] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#333C4D] shadow-[0_24px_80px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden chamfer-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-[#FFE600] via-[#22C55E] to-[#111316] dark:to-[#334155] shrink-0"
        />

        {/* Header */}
        <header className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-[#CBD5E1] dark:border-[#242C3A] bg-white/90 dark:bg-[#111622] flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <div
              className={`w-2.5 h-8 border border-[#111316] shrink-0 ${
                friend.online ? 'bg-[#22C55E]' : 'bg-[#64748B]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#525866] dark:text-[#94A3B8]">
                  EXPEDIENTE DE AMIGO · {profile.playerId}
                </span>
              </div>
              <h2
                id="friend-profile-modal-title"
                className="font-display text-lg sm:text-2xl font-bold tracking-tight truncate"
              >
                Perfil de {profile.username}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSwitch('tab');
              onClose();
            }}
            aria-label="Cerrar perfil de amigo"
            data-testid="friend-profile-close-btn"
            className="w-9 h-9 chamfer-sm border border-[#111316] dark:border-[#333C4D] bg-white dark:bg-[#1A202C] hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Hero */}
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            innerClassName="relative overflow-hidden p-5 sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rotate-45 bg-[#FFE600]/8 border border-[#FFE600]/20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1 tactical-hatch opacity-45"
            />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
              {/* Avatar with online/offline dot at bottom-right */}
              <div className="relative self-center sm:self-start shrink-0">
                <ProfileAvatarCrop
                  avatar={profile.avatar?.config ?? null}
                  card={avatarCard}
                  username={profile.username}
                  sizeClass="w-28 h-28 sm:w-32 sm:h-32"
                  className="shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
                />
                <span
                  data-testid="friend-profile-presence-dot"
                  title={statusLabel}
                  aria-label={statusLabel}
                  className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-[3px] border-[#1D2026] shadow-md ${
                    friend.online
                      ? 'bg-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.8)]'
                      : 'bg-[#64748B]'
                  }`}
                />
              </div>

              {/* Identity */}
              <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    title="Copiar clave de amigo"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 chamfer-sm bg-[#FFE600] text-[#111316] font-mono-num text-[11px] font-bold tracking-wider hover:brightness-105 cursor-pointer"
                  >
                    <span>ID · {profile.playerId}</span>
                    {copiedId ? (
                      <Check className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                  </button>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 chamfer-sm font-mono-num text-[10px] font-bold ${
                      friend.online
                        ? 'bg-[#22C55E]/20 text-[#86EFAC] border border-[#22C55E]/50'
                        : 'bg-white/10 text-[#94A3B8]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        friend.online ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                      }`}
                    />
                    <span>{statusLabel}</span>
                  </span>
                  <span className="px-2 py-0.5 chamfer-sm bg-white/10 text-[#CBD5E1] font-mono-num text-[10px]">
                    Desde {createdDateLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate max-w-full">
                    {profile.username}
                  </h3>
                  {badges.length > 0 && <ProfileBadgesRow badges={badges} size="sm" />}
                </div>

                {profile.showBio && profile.bio && (
                  <p className="text-sm leading-relaxed max-w-xl mx-auto sm:mx-0 text-[#CBD5E1]">
                    {profile.bio}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex sm:flex-col items-center justify-center gap-2 shrink-0">
                {onOpenChat && (
                  <TacticalButton
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      onOpenChat(friend);
                    }}
                    data-testid="friend-profile-chat-btn"
                    className="w-full"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Chatear{unreadCount > 0 ? ` (${unreadCount > 99 ? '99+' : unreadCount})` : ''}
                    </span>
                  </TacticalButton>
                )}

                <TacticalButton
                  type="button"
                  variant={friend.online ? 'hazard' : 'outline'}
                  size="sm"
                  disabled={!friend.online}
                  title={
                    friend.online
                      ? `Invitar a ${profile.username} a una sala de intercambio`
                      : 'Solo puedes enviar invitaciones en directo cuando está en línea'
                  }
                  onClick={() => {
                    soundEngine.playUiSwitch('select');
                    onInviteToTrade(friend);
                  }}
                  data-testid="friend-profile-trade-btn"
                  className="w-full"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{friend.online ? 'Invitar a intercambio' : 'Desconectado'}</span>
                </TacticalButton>

                {confirmRemove ? (
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('toggle');
                        onRemoveFriend(friend.playerId);
                        onClose();
                      }}
                      className="flex-1 px-2.5 py-1.5 chamfer-sm bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-500 cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(false)}
                      className="px-2.5 py-1.5 chamfer-sm bg-white/10 text-white text-[11px] hover:bg-white/20 cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 chamfer-sm border border-white/20 text-[11px] font-mono-num text-[#CBD5E1] hover:border-rose-400 hover:text-rose-300 transition-colors cursor-pointer w-full"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Eliminar amigo</span>
                  </button>
                )}
              </div>
            </div>
          </ChamferPanel>

          {/* Featured Card + Shared Stats */}
          {(profile.showFeaturedCard || profile.stats.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {profile.showFeaturedCard && (
                <ChamferPanel
                  variant="light"
                  cut="md"
                  showMarks
                  innerClassName="p-4 sm:p-5 flex flex-col gap-3 h-full"
                >
                  <div className="flex items-center gap-1.5 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                    <Star className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold">Carta favorita</h4>
                  </div>

                  {featuredCard ? (
                    <div
                      data-testid="friend-featured-card-display"
                      className="flex-1 flex flex-col items-center justify-center gap-2.5 group select-none"
                    >
                      <div className="w-44 transition-transform duration-300 group-hover:scale-[1.03]">
                        <CollectibleCard
                          card={CARD_MAP[featuredCard.cardId]}
                          finishId={featuredCard.finishId}
                          serial={featuredCard.serial}
                          interactiveTilt
                          fluidSize
                          size="sm"
                        />
                      </div>
                      <div className="text-center">
                        <p className="font-display text-sm font-bold">
                          {CARD_MAP[featuredCard.cardId].title}
                        </p>
                        <p className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                          {FINISH_MAP[featuredCard.finishId]?.name} · #{String(featuredCard.serial).padStart(4, '0')}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center py-8 text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                      Sin carta destacada.
                    </div>
                  )}
                </ChamferPanel>
              )}

              <div className={profile.showFeaturedCard ? 'lg:col-span-2' : 'lg:col-span-3'}>
                <ChamferPanel
                  variant="light"
                  cut="md"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-3 h-full"
                >
                  <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                    <span className="w-2 h-2 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold">Estadísticas compartidas</h4>
                  </div>

                  {profile.stats.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Este jugador no ha compartido estadísticas públicas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {profile.stats.map((entry) => (
                        <div
                          key={entry.key}
                          className={`relative p-3 chamfer-sm border ${
                            entry.masked
                              ? 'bg-[#E2E8F0]/60 dark:bg-[#141A24] border-[#CBD5E1] dark:border-[#2B3444] opacity-85'
                              : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#64748B] dark:text-[#94A3B8] truncate">
                              {entry.label}
                            </span>
                            {entry.masked && (
                              <Lock className="w-3 h-3 text-[#64748B] shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          <div
                            className={`font-display text-lg sm:text-xl font-bold mt-1 tabular-nums ${
                              entry.masked
                                ? 'text-[#64748B]'
                                : 'text-[#111316] dark:text-[#FFE600]'
                            }`}
                          >
                            {entry.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ChamferPanel>
              </div>
            </div>
          )}

          {/* Shared Showcase */}
          {profile.showShowcase && profile.showcase && (
            <ChamferPanel
              variant="dark"
              cut="lg"
              showMarks
              innerClassName="p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
                <Layers className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                <h4 className="font-display text-base font-bold text-white">
                  {profile.showcase.config.mode === 'corkboard'
                    ? 'Tablón de exposición'
                    : 'Vitrina 3D'}
                </h4>
                <span className="font-mono-num text-[10px] text-[#94A3B8]">
                  ({showcaseCards.length})
                </span>
              </div>

              <ShowcaseDisplay
                config={profile.showcase.config}
                cards={showcaseCards}
                readOnly
                compact
                onInspectCard={onInspectCard}
              />
            </ChamferPanel>
          )}

          {/* Shared Favorites */}
          {profile.showFavorites && (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                <Heart className="w-4 h-4 text-[#F43F5E] fill-[#F43F5E]" aria-hidden="true" />
                <h4 className="font-display text-sm font-bold">Lista de cartas favoritas</h4>
                <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                  ({favoriteCards.length})
                </span>
              </div>

              {favoriteCards.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                  Este jugador aún no tiene cartas favoritas visibles.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {favoriteCards.map((inst) => {
                    const def = CARD_MAP[inst.cardId];
                    return (
                      <div
                        key={inst.instanceId}
                        data-testid={`friend-favorite-card-${inst.cardId}`}
                        className="bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] p-2 chamfer-sm transition-colors flex flex-col items-center gap-1.5 select-none"
                      >
                        <div className="w-full">
                          <CollectibleCard
                            card={def}
                            finishId={inst.finishId}
                            serial={inst.serial}
                            interactiveTilt
                            fluidSize
                            size="sm"
                          />
                        </div>
                        <div className="w-full text-center">
                          <p className="font-display text-[11px] font-bold truncate">
                            {def.title}
                          </p>
                          <p className="font-mono-num text-[9px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {FINISH_MAP[inst.finishId]?.name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChamferPanel>
          )}
        </div>

        <RegistrationMarks tone="dark" />
      </div>
    </div>
  );
}
