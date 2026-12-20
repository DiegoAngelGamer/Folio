import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  GitCompare,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  Send,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance, PlayerProfileState } from '../types/cards';
import { PROFILE_BADGE_MAP, type ProfileBadgeDef } from '../utils/badgeLogic';
import {
  buildProfileBackdropStyle,
  buildProfileLightingOverlayStyle,
  buildThemePanelBgSize,
  clampProfileLighting,
  resolveProfileFrame,
  resolveProfilePanelStyle,
  resolveProfileTheme,
} from '../utils/profileCosmetics';
import {
  appendGuestbookNote,
  buildOwnedCardSummary,
  computeWishlistMatches,
  createEmptyReactionCounts,
  getGuestbookWeekKey,
  GUESTBOOK_PRESETS,
  hasSignedInWeek,
  MAX_GUESTBOOK_TEXT_LEN,
  SHOWCASE_REACTIONS,
  type GuestbookNote,
  type ReactionCountsMap,
  type ShowcaseReactionId,
} from '../utils/profileSocialExtras';
import { formatLastSeenLabel, type FriendRecord } from '../utils/socialLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { CollectionCompareModal } from './CollectionCompareModal';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ProfileBadgesRow } from './ProfileBadgeIcon';
import { ProfileHeroBannerBackdrop } from './ProfileHeroBannerBackdrop';
import { ProfileThemeBackdrop } from './ProfileThemeBackdrop';
import { ProfileTitleTag } from './ProfileTitleTag';
import { ShowcaseDisplay } from './ShowcaseDisplay';
import { ChamferPanel, RegistrationMarks, TacticalButton } from './TacticalUI';

interface FriendProfileModalProps {
  friend: FriendRecord | null;
  myProfile?: PlayerProfileState;
  myOwnedCards?: OwnedCardInstance[];
  isFriend?: boolean;
  onAddFriend?: (code: string) => void;
  sentReactions?: ShowcaseReactionId[];
  onToggleReaction?: (targetCode: string, reactionId: ShowcaseReactionId) => Promise<ShowcaseReactionId[] | null>;
  onFetchReactions?: (targetCode: string) => Promise<Array<{ fromId: string; reactions: ShowcaseReactionId[] }>>;
  onFetchGuestbook?: (targetCode: string) => Promise<GuestbookNote[]>;
  onPostGuestbookNote?: (targetCode: string, text: string) => Promise<GuestbookNote | null>;
  sentGuestbookWeekByTarget?: Record<string, string>;
  onClose: () => void;
  onInviteToTrade: (friend: FriendRecord) => void;
  onOpenChat?: (friend: FriendRecord) => void;
  unreadCount?: number;
  onRemoveFriend: (playerId: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
}

export function FriendProfileModal({
  friend,
  myProfile,
  myOwnedCards = [],
  isFriend = true,
  onAddFriend,
  sentReactions = [],
  onToggleReaction,
  onFetchReactions,
  onFetchGuestbook,
  onPostGuestbookNote,
  sentGuestbookWeekByTarget,
  onClose,
  onInviteToTrade,
  onOpenChat,
  unreadCount = 0,
  onRemoveFriend,
  onInspectCard,
}: FriendProfileModalProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [liveReactionCounts, setLiveReactionCounts] = useState<ReactionCountsMap | null>(null);
  const [togglingRx, setTogglingRx] = useState<ShowcaseReactionId | null>(null);
  const [guestbookNotes, setGuestbookNotes] = useState<GuestbookNote[]>([]);
  const [loadingGuestbook, setLoadingGuestbook] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState('');

  useEffect(() => {
    setConfirmRemove(false);
    setCopiedId(false);
    setCompareOpen(false);
    setLiveReactionCounts(null);
    setGuestbookNotes([]);
    setNoteDraft('');
    setNoteFeedback('');
  }, [friend?.playerId]);

  useEffect(() => {
    const code = friend?.playerId;
    if (!code) return;
    let active = true;

    if (onFetchReactions) {
      void onFetchReactions(code)
        .then((rows) => {
          if (!active) return;
          const counts = createEmptyReactionCounts();
          for (const row of rows) {
            for (const r of row.reactions) {
              counts[r] += 1;
            }
          }
          setLiveReactionCounts(counts);
        })
        .catch(() => {});
    }

    if (onFetchGuestbook) {
      setLoadingGuestbook(true);
      void onFetchGuestbook(code)
        .then((notes) => {
          if (!active) return;
          setGuestbookNotes(notes);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingGuestbook(false);
        });
    }

    return () => {
      active = false;
    };
  }, [friend?.playerId, onFetchReactions, onFetchGuestbook]);

  useEffect(() => {
    if (!friend) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compareOpen) setCompareOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [friend, compareOpen, onClose]);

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

  const myOwnedSummary = useMemo(
    () => buildOwnedCardSummary(myOwnedCards),
    [myOwnedCards]
  );

  const wishlistMatches = useMemo(() => {
    if (!friend) {
      return {
        friendHasDuplicatesOfMine: [] as string[],
        friendOwnsOfMine: [] as string[],
        iHaveDuplicatesOfTheirs: [] as string[],
        iOwnOfTheirs: [] as string[],
      };
    }
    return computeWishlistMatches(
      myProfile?.wishlist ?? [],
      friend.profile.ownedCardIds ?? [],
      friend.profile.duplicateCardIds ?? [],
      friend.profile.wishlist ?? [],
      myOwnedSummary.ownedCardIds,
      myOwnedSummary.duplicateCardIds
    );
  }, [friend, myProfile?.wishlist, myOwnedSummary]);

  if (!friend) return null;

  const { profile } = friend;
  const activeTheme = resolveProfileTheme(profile.profileThemeId);
  const activeFrame = resolveProfileFrame(profile.profileFrameId);
  const activeLighting = clampProfileLighting(profile.profileLighting);
  const activePanelStyle = resolveProfilePanelStyle(profile.profilePanelStyle);
  const forceDarkForThemePanels =
    activePanelStyle === 'theme' && activeTheme.id !== 'folio-tactical' && activeTheme.isDarkTone;
  const effectiveReactions: ReactionCountsMap =
    liveReactionCounts ?? profile.reactionCounts ?? createEmptyReactionCounts();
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

  const handleToggleRx = async (rxId: ShowcaseReactionId) => {
    if (!onToggleReaction || togglingRx) return;
    soundEngine.playUiSwitch('select');
    setTogglingRx(rxId);
    const wasActive = sentReactions.includes(rxId);
    try {
      const next = await onToggleReaction(friend.playerId, rxId);
      if (next !== null) {
        setLiveReactionCounts((prev) => {
          const base = { ...(prev ?? effectiveReactions) };
          base[rxId] = Math.max(0, base[rxId] + (wasActive ? -1 : 1));
          return base;
        });
      }
    } finally {
      setTogglingRx(null);
    }
  };

  const currentWeekKey = getGuestbookWeekKey();
  const alreadySignedThisWeek =
    sentGuestbookWeekByTarget?.[friend.playerId] === currentWeekKey ||
    (myProfile ? hasSignedInWeek(guestbookNotes, myProfile.playerId, currentWeekKey) : false);

  const handleSubmitNote = async (rawText?: string) => {
    const text = (rawText ?? noteDraft).trim().slice(0, MAX_GUESTBOOK_TEXT_LEN);
    if (!text || !onPostGuestbookNote || sendingNote) return;
    if (alreadySignedThisWeek) {
      setNoteFeedback('Ya firmaste esta vitrina esta semana. Vuelve la próxima semana.');
      return;
    }
    soundEngine.playCardSnap();
    setSendingNote(true);
    setNoteFeedback('');
    try {
      const note = await onPostGuestbookNote(friend.playerId, text);
      if (note) {
        setGuestbookNotes((prev) => appendGuestbookNote(prev, note));
        if (!rawText) setNoteDraft('');
        setNoteFeedback('¡Recado dejado en la vitrina!');
      } else {
        setNoteFeedback('No se pudo enviar ahora o ya firmaste esta semana.');
      }
    } finally {
      setSendingNote(false);
    }
  };

  const friendWishlistVisible =
    profile.showWishlist !== false && (profile.wishlist?.length ?? 0) > 0;
  const hasAnyMatchBanner =
    wishlistMatches.friendHasDuplicatesOfMine.length > 0 ||
    wishlistMatches.friendOwnsOfMine.length > 0 ||
    wishlistMatches.iHaveDuplicatesOfTheirs.length > 0;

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
        data-themed={activeTheme.id !== 'folio-tactical' ? 'true' : 'false'}
        data-panel-style={activePanelStyle}
        data-theme-tone={activeTheme.isDarkTone ? 'dark' : 'light'}
        className={`profile-themed-panels relative w-full max-w-5xl max-h-[92dvh] text-[#111316] dark:text-[#F1F5F9] flex flex-col overflow-hidden chamfer-lg ${
          forceDarkForThemePanels ? 'dark text-[#F1F5F9]' : activeTheme.isDarkTone ? 'text-[#F1F5F9]' : ''
        }`}
        style={
          {
            ...buildProfileBackdropStyle(activeTheme),
            border: activeFrame.borderCss,
            boxShadow: activeFrame.boxShadow,
            '--profile-theme-accent': activeTheme.accentHex,
            '--profile-theme-border': activeTheme.borderHex,
            '--profile-theme-bg': activeTheme.backdropCss,
            '--profile-theme-bg-size': buildThemePanelBgSize(activeTheme),
          } as CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={buildProfileLightingOverlayStyle(activeLighting)}
        />
        <ProfileThemeBackdrop
          themeId={activeTheme.id}
          accentHex={activeTheme.accentHex}
          isDarkTone={activeTheme.isDarkTone}
          density="full"
          className="z-[2]"
        />
        <div
          aria-hidden="true"
          className="relative z-10 h-1.5 w-full shrink-0"
          style={{ background: activeTheme.accentBarCss }}
        />

        {/* Header */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3.5 border-b border-[#CBD5E1] dark:border-[#242C3A] bg-white/90 dark:bg-[#111622]/92 backdrop-blur-xs flex items-center justify-between gap-3">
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
                  {isFriend ? 'EXPEDIENTE DE AMIGO' : 'VITRINA EXPLORADA'}
                  {profile.showFriendCode === true ? ` · ${profile.playerId}` : ''}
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
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Hero */}
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            innerClassName="relative overflow-hidden p-5 sm:p-7"
          >
            <ProfileHeroBannerBackdrop
              themeId={profile.profileThemeId}
              bannerCardId={profile.bannerCardId}
              bannerCardOffsetY={profile.bannerCardOffsetY}
              bannerCardFlipX={profile.bannerCardFlipX}
              bannerElement={profile.bannerElement as Parameters<typeof ProfileHeroBannerBackdrop>[0]['bannerElement']}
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
                  {profile.showFriendCode === true && (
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
                  )}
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

                {profile.equippedTitleId && (
                  <div className="flex items-center justify-center sm:justify-start">
                    <ProfileTitleTag titleId={profile.equippedTitleId} size="sm" />
                  </div>
                )}

                {profile.showBio && profile.bio && (
                  <p className="text-sm leading-relaxed max-w-xl mx-auto sm:mx-0 text-[#CBD5E1]">
                    {profile.bio}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex sm:flex-col items-center justify-center gap-2 shrink-0">
                {!isFriend && onAddFriend && (
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    onClick={() => {
                      soundEngine.playCardSnap();
                      onAddFriend(friend.playerId);
                    }}
                    data-testid="friend-profile-add-btn"
                    className="w-full"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Añadir amigo</span>
                  </TacticalButton>
                )}

                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    soundEngine.playUiSwitch('select');
                    setCompareOpen(true);
                  }}
                  data-testid="friend-profile-compare-btn"
                  className="w-full"
                >
                  <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Comparar colección</span>
                </TacticalButton>

                {isFriend && onOpenChat && (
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

                {isFriend && (
                  confirmRemove ? (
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
                  )
                )}
              </div>
            </div>
          </ChamferPanel>

          {/* Wishlist Match Highlight Banner */}
          {hasAnyMatchBanner && (
            <div
              data-testid="friend-wishlist-match-banner"
              className="p-3.5 sm:p-4 chamfer-md bg-gradient-to-r from-[#064E3B] via-[#065F46] to-[#0F766E] border border-[#34D399]/70 text-white flex flex-col gap-1.5 shadow-lg"
            >
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#A7F3D0]">
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>¡Coincidencia en Lista de deseados!</span>
              </div>
              {wishlistMatches.friendHasDuplicatesOfMine.length > 0 && (
                <p className="text-xs text-white/95">
                  <strong>{profile.username}</strong> tiene repetidas de tu wishlist:{' '}
                  <span className="font-semibold text-[#FEF08A]">
                    {wishlistMatches.friendHasDuplicatesOfMine
                      .map((id) => CARD_MAP[id]?.title ?? id)
                      .join(', ')}
                  </span>
                </p>
              )}
              {wishlistMatches.friendOwnsOfMine.length > 0 && (
                <p className="text-xs text-white/90">
                  Tiene (1 copia) de tu wishlist:{' '}
                  <span className="font-semibold">
                    {wishlistMatches.friendOwnsOfMine
                      .map((id) => CARD_MAP[id]?.title ?? id)
                      .join(', ')}
                  </span>
                </p>
              )}
              {wishlistMatches.iHaveDuplicatesOfTheirs.length > 0 && (
                <p className="text-xs text-white/95">
                  Tú tienes repetidas de lo que busca:{' '}
                  <span className="font-semibold text-[#6EE7B7]">
                    {wishlistMatches.iHaveDuplicatesOfTheirs
                      .map((id) => CARD_MAP[id]?.title ?? id)
                      .join(', ')}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Featured Card + Shared Favorites List (swapped with Shared Stats) */}
          {(profile.showFeaturedCard || profile.showFavorites) && (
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

              {profile.showFavorites && (
                <div className={profile.showFeaturedCard ? 'lg:col-span-2' : 'lg:col-span-3'}>
                  <ChamferPanel
                    variant="light"
                    cut="md"
                    showMarks
                    innerClassName="p-4 sm:p-5 space-y-3 h-full flex flex-col"
                  >
                    <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                      <Heart className="w-4 h-4 text-[#F43F5E] fill-[#F43F5E]" aria-hidden="true" />
                      <h4 className="font-display text-sm font-bold">Lista de cartas favoritas</h4>
                      <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                        ({favoriteCards.length})
                      </span>
                    </div>

                    {favoriteCards.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                        Este jugador aún no tiene cartas favoritas visibles.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[24rem] overflow-y-auto pr-1">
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
                </div>
              )}
            </div>
          )}

          {/* Unified Shared Showcase + Reactions + Guestbook */}
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            innerClassName="p-4 sm:p-6 space-y-5"
          >
            {profile.showShowcase && profile.showcase && (
              <>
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
              </>
            )}

            {/* Reactions Bar + Guestbook united with the Showcase */}
            <div className={profile.showShowcase && profile.showcase ? 'pt-4 border-t border-white/10 space-y-4' : 'space-y-4'}>
              <div className="flex flex-wrap items-center gap-1.5" data-testid="friend-reactions-bar">
                <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#94A3B8] mr-1">
                  Reacciones
                </span>
                {SHOWCASE_REACTIONS.map((rx) => {
                  const active = sentReactions.includes(rx.id);
                  const count = effectiveReactions[rx.id] ?? 0;
                  return (
                    <button
                      key={rx.id}
                      type="button"
                      disabled={!onToggleReaction || togglingRx !== null}
                      onClick={() => void handleToggleRx(rx.id)}
                      title={rx.label}
                      data-testid={`friend-reaction-${rx.id}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 chamfer-sm border font-mono-num text-[11px] font-bold transition-all cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.45)]'
                          : 'bg-white/10 text-white border-white/20 hover:border-[#FFE600]/80 hover:bg-white/15'
                      }`}
                    >
                      <span>{rx.emoji}</span>
                      <span className="hidden sm:inline text-[10px] font-display">{rx.id === 'envy' ? 'Envidia sana' : rx.label}</span>
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Libro de firmas / Comentarios rápidos (máx 1/semana por persona) */}
              <div className="space-y-3 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                    <h5 className="font-display text-sm font-bold text-white">Libro de firmas</h5>
                    <span className="font-mono-num text-[10px] text-[#94A3B8]">
                      ({guestbookNotes.length})
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] text-[#94A3B8]">
                    1 firma por semana
                  </span>
                </div>

                {onPostGuestbookNote && (
                  alreadySignedThisWeek ? (
                    <div
                      data-testid="friend-guestbook-weekly-locked"
                      className="p-3 chamfer-sm bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2"
                    >
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>Ya firmaste esta vitrina esta semana · Vuelve la próxima semana</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {GUESTBOOK_PRESETS.map((phrase) => (
                          <button
                            key={phrase}
                            type="button"
                            disabled={sendingNote}
                            onClick={() => void handleSubmitNote(phrase)}
                            className="px-2.5 py-1 chamfer-sm bg-white/10 border border-white/20 text-white hover:border-[#FFE600] hover:bg-white/15 text-[10.5px] font-medium cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            {phrase}
                          </button>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSubmitNote();
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          maxLength={MAX_GUESTBOOK_TEXT_LEN}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder={`Deja un recado en la vitrina de ${profile.username}...`}
                          data-testid="friend-guestbook-input"
                          className="flex-1 px-3 py-2 chamfer-sm bg-black/35 border border-white/20 text-white placeholder:text-[#94A3B8] text-xs focus:outline-none focus:border-[#FFE600]"
                        />
                        <TacticalButton
                          type="submit"
                          variant="hazard"
                          size="sm"
                          disabled={sendingNote || !noteDraft.trim()}
                          data-testid="friend-guestbook-send-btn"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Firmar</span>
                        </TacticalButton>
                      </form>
                      {noteFeedback && (
                        <p className="text-[11px] font-medium text-emerald-300">
                          {noteFeedback}
                        </p>
                      )}
                    </div>
                  )
                )}

                {loadingGuestbook ? (
                  <p className="text-xs text-[#94A3B8] py-2">Cargando firmas...</p>
                ) : guestbookNotes.length === 0 ? (
                  <div className="py-4 text-center text-xs text-[#94A3B8] border border-dashed border-white/20 chamfer-sm bg-black/20">
                    Nadie ha firmado todavía. ¡Sé el primero!
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1" data-testid="friend-guestbook-list">
                    {guestbookNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-2.5 chamfer-sm bg-white/5 border border-white/12 space-y-0.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-xs font-bold text-white">{note.fromName}</span>
                          <span className="font-mono-num text-[9.5px] text-[#94A3B8]">
                            {note.fromId} ·{' '}
                            {new Date(note.createdAt).toLocaleDateString('es-ES', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-[#E2E8F0] break-words">
                          {note.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ChamferPanel>

          {/* Shared Stats (moved below showcase) */}
          {profile.stats.length > 0 && (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                <span className="w-2 h-2 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
                <h4 className="font-display text-sm font-bold">Estadísticas compartidas</h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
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
            </ChamferPanel>
          )}
          {/* Friend's Wishlist */}
          {friendWishlistVisible && (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                <h4 className="font-display text-sm font-bold">Wishlist de {profile.username}</h4>
                <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                  ({profile.wishlist?.length ?? 0})
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {(profile.wishlist ?? []).map((item) => {
                  const def = CARD_MAP[item.cardId];
                  if (!def) return null;
                  const iDup = wishlistMatches.iHaveDuplicatesOfTheirs.includes(item.cardId);
                  const iOwn = wishlistMatches.iOwnOfTheirs.includes(item.cardId);
                  return (
                    <div
                      key={item.cardId}
                      className={`p-1.5 chamfer-sm border flex flex-col gap-1 ${
                        iDup
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500'
                          : iOwn
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400'
                          : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                      }`}
                    >
                      <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                        {def.imageUrl ? (
                          <img
                            src={def.imageUrl}
                            alt={def.title}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{ background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})` }}
                          />
                        )}
                      </div>
                      <p className="font-display text-[10.5px] font-bold truncate text-center">
                        {def.title}
                      </p>
                      {(iDup || iOwn) && (
                        <span
                          className={`text-center font-mono-num text-[9px] font-bold ${
                            iDup
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {iDup ? 'Tienes repetida' : 'Tienes 1 copia'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </ChamferPanel>
          )}

        </div>

        <CollectionCompareModal
          open={compareOpen}
          friendName={profile.username}
          myOwnedCardIds={myOwnedSummary.ownedCardIds}
          friendOwnedCardIds={profile.ownedCardIds ?? []}
          onClose={() => setCompareOpen(false)}
        />

        <RegistrationMarks tone="dark" />
      </div>
    </div>
  );
}
