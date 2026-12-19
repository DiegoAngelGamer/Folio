import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Camera,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  HardDrive,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  Move,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type {
  CollectorState,
  OwnedCardInstance,
  PlayerProfileState,
  ProfileAvatarConfig,
  ProfileStatKey,
} from '../types/cards';
import type { DaglatroProfileState } from '../utils/daglatroEngine';
import type { CollectionStats } from '../utils/gameLogic';
import {
  buildProfileStatEntry,
  clampAvatarConfig,
  DAGLATRO_STAT_KEYS,
  hasPlayedDaglatro,
  PROFILE_STAT_DEFS,
  resolveAvatarCard,
} from '../utils/profileLogic';
import {
  getEquippedBadges,
  getUnlockedBadgeIds,
  MAX_EQUIPPED_BADGES,
  PROFILE_BADGES,
  PROFILE_BADGE_CATEGORY_LABELS,
  PROFILE_BADGE_MAP,
  type BadgeCategory,
  type ProfileBadgeDef,
} from '../utils/badgeLogic';
import {
  formatLastSeenLabel,
  type FriendRecord,
} from '../utils/socialLogic';
import type { SocialConnectionStatus } from '../hooks/useSocialPresence';
import { ensureShowcaseConfig, MAX_SHOWCASE_CARDS } from '../utils/showcaseLogic';
import type { FullGameSavePayload } from '../utils/saveCodec';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ProfileBadgeIcon, ProfileBadgesRow } from './ProfileBadgeIcon';
import { SaveLoadModal } from './SaveLoadModal';
import { ShowcaseDisplay } from './ShowcaseDisplay';
import { ChamferPanel, RegistrationMarks, TacticalButton } from './TacticalUI';

export type ProfileTab = 'profile' | 'friends' | 'badges' | 'avatar' | 'settings' | 'save';

interface ProfileModalProps {
  open: boolean;
  initialTab?: ProfileTab;
  collector: CollectorState;
  profile: PlayerProfileState;
  stats: CollectionStats;
  optimalCardsCount: number;
  daglatroProfile: DaglatroProfileState;
  socialStatus?: SocialConnectionStatus;
  friends?: FriendRecord[];
  isAddingFriend?: boolean;
  socialError?: string;
  socialSuccess?: string;
  onAddFriend?: (code: string) => boolean;
  onRemoveFriend?: (playerId: string) => void;
  onOpenFriendProfile?: (friend: FriendRecord) => void;
  onInviteFriendToTrade?: (friend: FriendRecord) => void;
  onOpenChatWithFriend?: (friend?: FriendRecord) => void;
  unreadByFriend?: Record<string, number>;
  totalUnreadChat?: number;
  onClearSocialFeedback?: () => void;
  onUpdateProfile: (next: PlayerProfileState) => void;
  onToggleFavorite: (instanceId: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onCaptureSaveData: () => FullGameSavePayload;
  onRestoreSaveData: (payload: FullGameSavePayload) => void;
  onActivateGoldenEvent?: () => void;
  onActivateChristmasTokenEvent?: () => void;
  onResetAllData: () => void;
  onOpenShowcase?: () => void;
  onClose: () => void;
}

export function ProfileModal({
  open,
  initialTab = 'profile',
  collector,
  profile,
  stats,
  optimalCardsCount,
  daglatroProfile,
  socialStatus = 'offline',
  friends = [],
  isAddingFriend = false,
  socialError = '',
  socialSuccess = '',
  onAddFriend,
  onRemoveFriend,
  onOpenFriendProfile,
  onInviteFriendToTrade,
  onOpenChatWithFriend,
  unreadByFriend = {},
  totalUnreadChat = 0,
  onClearSocialFeedback,
  onUpdateProfile,
  onToggleFavorite,
  onInspectCard,
  onCaptureSaveData,
  onRestoreSaveData,
  onActivateGoldenEvent,
  onActivateChristmasTokenEvent,
  onResetAllData,
  onOpenShowcase,
  onClose,
}: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [isPublicPreview, setIsPublicPreview] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedFriendCode, setCopiedFriendCode] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Username & Bio editing
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftUsername, setDraftUsername] = useState(profile.username);
  const [draftBio, setDraftBio] = useState(profile.bio);

  // Featured card picker modal inside Profile tab
  const [pickingFeatured, setPickingFeatured] = useState(false);
  const [featuredSearch, setFeaturedSearch] = useState('');

  // Avatar Studio state
  const [avatarSearch, setAvatarSearch] = useState('');
  const [avatarDragMode, setAvatarDragMode] = useState<'camera' | 'tilt'>('camera');
  const [avatarDraft, setAvatarDraft] = useState<ProfileAvatarConfig | null>(profile.avatar);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    basePanX: number;
    basePanY: number;
    baseTiltX: number;
    baseTiltY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    baseTiltX: 0,
    baseTiltY: 0,
  });

  useEffect(() => {
    if (!open) return;
    setDraftUsername(profile.username);
    setDraftBio(profile.bio);
    setAvatarDraft(profile.avatar);
    setEditingIdentity(false);
    setPickingFeatured(false);
    setConfirmRemoveId(null);
    setActiveTab(initialTab);
  }, [open, initialTab, profile.username, profile.bio, profile.avatar]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pickingFeatured) {
          setPickingFeatured(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pickingFeatured, onClose]);

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    for (const c of collector.cards) {
      map.set(c.instanceId, c);
    }
    return map;
  }, [collector.cards]);

  const daglatroPlayed = useMemo(
    () => hasPlayedDaglatro(daglatroProfile, collector),
    [daglatroProfile, collector]
  );

  const resolvedAvatarCard = useMemo(
    () => resolveAvatarCard(profile, collector.cards),
    [profile, collector.cards]
  );

  const draftAvatarCard = useMemo(() => {
    if (!avatarDraft) return null;
    return (
      cardById.get(avatarDraft.instanceId) ??
      collector.cards.find((c) => c.cardId === avatarDraft.cardId) ??
      null
    );
  }, [avatarDraft, cardById, collector.cards]);

  const featuredCard = useMemo(() => {
    if (!profile.featuredCardInstanceId) return null;
    return cardById.get(profile.featuredCardInstanceId) ?? null;
  }, [profile.featuredCardInstanceId, cardById]);

  const favoriteCards = useMemo(() => {
    const ids = collector.favoriteCardInstanceIds ?? [];
    const seen = new Set<string>();
    const list: OwnedCardInstance[] = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      const inst = cardById.get(id);
      if (inst && CARD_MAP[inst.cardId]) {
        seen.add(id);
        list.push(inst);
      }
    }
    return list;
  }, [collector.favoriteCardInstanceIds, cardById]);

  const showcaseConfig = useMemo(
    () => ensureShowcaseConfig(collector),
    [collector]
  );

  const unlockedBadgeIds = useMemo(
    () => getUnlockedBadgeIds(collector, profile),
    [collector, profile]
  );

  const equippedBadges = useMemo(
    () => getEquippedBadges(profile, unlockedBadgeIds),
    [profile, unlockedBadgeIds]
  );

  const allSortedCards = useMemo(() => {
    return [...collector.cards]
      .filter((c) => Boolean(CARD_MAP[c.cardId]))
      .sort((a, b) => (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0));
  }, [collector.cards]);

  const filteredAvatarCards = useMemo(() => {
    const q = avatarSearch.trim().toLowerCase();
    if (!q) return allSortedCards;
    return allSortedCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      const finishName = FINISH_MAP[c.finishId]?.name ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        def.setNumber.toLowerCase().includes(q) ||
        finishName.toLowerCase().includes(q)
      );
    });
  }, [allSortedCards, avatarSearch]);

  const filteredFeaturedCards = useMemo(() => {
    const q = featuredSearch.trim().toLowerCase();
    if (!q) return allSortedCards;
    return allSortedCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      const finishName = FINISH_MAP[c.finishId]?.name ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        finishName.toLowerCase().includes(q)
      );
    });
  }, [allSortedCards, featuredSearch]);

  const statEntries = useMemo(() => {
    return PROFILE_STAT_DEFS.map((def) =>
      buildProfileStatEntry(
        def.key,
        collector,
        stats,
        daglatroProfile,
        daglatroPlayed,
        optimalCardsCount
      )
    );
  }, [collector, stats, daglatroProfile, daglatroPlayed, optimalCardsCount]);

  const visibleStatEntries = useMemo(() => {
    return statEntries.filter((entry) => Boolean(profile.visibility.visibleStats[entry.key]));
  }, [statEntries, profile.visibility.visibleStats]);

  const saveIdentity = useCallback(() => {
    soundEngine.playCardSnap();
    const cleanName = draftUsername.trim().slice(0, 24) || 'Coleccionista';
    const cleanBio = draftBio.slice(0, 200);
    onUpdateProfile({
      ...profile,
      username: cleanName,
      bio: cleanBio,
    });
    setEditingIdentity(false);
  }, [draftUsername, draftBio, onUpdateProfile, profile]);

  const selectAvatarCard = (card: OwnedCardInstance) => {
    soundEngine.playCardSnap();
    setAvatarDraft(
      clampAvatarConfig({
        instanceId: card.instanceId,
        cardId: card.cardId,
        finishId: card.finishId,
        tiltX: 0,
        tiltY: 0,
        rotateZ: 0,
        zoom: 1.35,
        panX: 0,
        panY: 8,
      })
    );
  };

  const handleAvatarStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!avatarDraft) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: avatarDraft.panX,
      basePanY: avatarDraft.panY,
      baseTiltX: avatarDraft.tiltX,
      baseTiltY: avatarDraft.tiltY,
    };
  };

  const handleAvatarStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !avatarDraft) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (avatarDragMode === 'camera') {
      setAvatarDraft((prev) =>
        prev
          ? clampAvatarConfig({
              ...prev,
              panX: dragStateRef.current.basePanX + dx * 0.35,
              panY: dragStateRef.current.basePanY + dy * 0.35,
            })
          : prev
      );
    } else {
      setAvatarDraft((prev) =>
        prev
          ? clampAvatarConfig({
              ...prev,
              tiltY: dragStateRef.current.baseTiltY + dx * 0.25,
              tiltX: dragStateRef.current.baseTiltX - dy * 0.25,
            })
          : prev
      );
    }
  };

  const handleAvatarStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSaveAvatar = () => {
    if (!avatarDraft) return;
    soundEngine.playAlbumPlace();
    onUpdateProfile({
      ...profile,
      avatar: clampAvatarConfig(avatarDraft),
    });
    setActiveTab('profile');
  };

  const toggleStatVisibility = (key: ProfileStatKey) => {
    soundEngine.playUiSwitch('select');
    onUpdateProfile({
      ...profile,
      visibility: {
        ...profile.visibility,
        visibleStats: {
          ...profile.visibility.visibleStats,
          [key]: !profile.visibility.visibleStats[key],
        },
      },
    });
  };

  const toggleSectionVisibility = (
    field: 'showBio' | 'showFeaturedCard' | 'showFavorites' | 'showShowcase' | 'showBadges'
  ) => {
    soundEngine.playUiSwitch('select');
    const current = field === 'showBadges' ? profile.visibility.showBadges !== false : profile.visibility[field];
    onUpdateProfile({
      ...profile,
      visibility: {
        ...profile.visibility,
        [field]: !current,
      },
    });
  };

  const toggleEquipBadge = (badgeId: string) => {
    if (!unlockedBadgeIds.has(badgeId)) return;
    soundEngine.playUiSwitch('select');
    const current = Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [];
    const exists = current.includes(badgeId);
    let next: string[];
    if (exists) {
      next = current.filter((id) => id !== badgeId);
    } else if (current.length >= MAX_EQUIPPED_BADGES) {
      return;
    } else {
      next = [...current, badgeId];
    }
    onUpdateProfile({
      ...profile,
      equippedBadgeIds: next,
    });
  };

  const moveEquippedBadge = (badgeId: string, dir: -1 | 1) => {
    const current = Array.isArray(profile.equippedBadgeIds) ? [...profile.equippedBadgeIds] : [];
    const idx = current.indexOf(badgeId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= current.length) return;
    soundEngine.playCardSnap();
    const tmp = current[idx];
    current[idx] = current[targetIdx];
    current[targetIdx] = tmp;
    onUpdateProfile({
      ...profile,
      equippedBadgeIds: current,
    });
  };

  const handleActivateDevBadge = () => {
    const current = Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [];
    const nextEquipped = current.includes('badge-developer')
      ? current
      : ['badge-developer', ...current].slice(0, MAX_EQUIPPED_BADGES);
    onUpdateProfile({
      ...profile,
      developerBadgeUnlocked: true,
      equippedBadgeIds: nextEquipped,
      visibility: {
        ...profile.visibility,
        showBadges: true,
      },
    });
    setActiveTab('profile');
  };

  if (!open) return null;

  const createdDateLabel = (() => {
    const d = new Date(profile.createdAt);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  })();

  const handleCopyOwnFriendCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.playerId);
      soundEngine.playCardSnap();
      setCopiedFriendCode(true);
      window.setTimeout(() => setCopiedFriendCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const onlineFriendsCount = friends.filter((f) => f.online).length;

  const navTabs: Array<{ id: ProfileTab; label: string; icon: typeof User; pill?: string }> = [
    { id: 'profile', label: 'Perfil', icon: User },
    {
      id: 'friends',
      label: 'Amigos',
      icon: Users,
      pill:
        totalUnreadChat > 0
          ? String(totalUnreadChat)
          : onlineFriendsCount > 0
          ? String(onlineFriendsCount)
          : undefined,
    },
    { id: 'badges', label: 'Insignias', icon: Award },
    { id: 'avatar', label: 'Foto de perfil', icon: Camera },
    { id: 'settings', label: 'Ajustes', icon: Settings },
    { id: 'save', label: 'Partida', icon: HardDrive },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      data-testid="profile-modal"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92dvh] bg-[#EEF2F6] dark:bg-[#0D1017] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#333C4D] shadow-[0_24px_80px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden chamfer-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Endfield Hazard Accent Bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-[#FFE600] via-[#FACC15] to-[#111316] dark:to-[#334155] shrink-0"
        />

        {/* Header */}
        <header className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-[#CBD5E1] dark:border-[#242C3A] bg-white/90 dark:bg-[#111622] flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-2.5 h-8 bg-[#FFE600] border border-[#111316] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#525866] dark:text-[#94A3B8]">
                  EXPEDIENTE DE OPERADOR · {profile.playerId}
                </span>
              </div>
              <h2
                id="profile-modal-title"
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
            aria-label="Cerrar perfil"
            data-testid="profile-close-btn"
            className="w-9 h-9 chamfer-sm border border-[#111316] dark:border-[#333C4D] bg-white dark:bg-[#1A202C] hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-nav Tabs */}
        <nav className="shrink-0 px-3 sm:px-6 border-b border-[#CBD5E1] dark:border-[#242C3A] bg-[#F7F8FA] dark:bg-[#0F141D] flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`profile-tab-${tab.id}`}
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setActiveTab(tab.id);
                }}
                className={`relative px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-display font-bold tracking-wide inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#111316] dark:text-[#FFE600] bg-white dark:bg-[#161C28]'
                    : 'text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.pill && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border border-[#22C55E]/40 font-mono-num text-[10px] font-bold leading-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
                    {tab.pill}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[#FFE600]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* TAB 1: PROFILE DOSSIER */}
          {activeTab === 'profile' && (
            <div className="p-4 sm:p-6 space-y-6">
              {/* Top Dossier Identity Hero */}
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
                  {/* Clickable Framed Avatar */}
                  <button
                    type="button"
                    data-testid="profile-avatar-edit-trigger"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      setAvatarDraft(profile.avatar);
                      setActiveTab('avatar');
                    }}
                    title="Cambiar foto de perfil"
                    className="group relative self-center sm:self-start cursor-pointer focus:outline-none"
                  >
                    <ProfileAvatarCrop
                      avatar={profile.avatar}
                      card={resolvedAvatarCard}
                      username={profile.username}
                      sizeClass="w-28 h-28 sm:w-32 sm:h-32"
                      className="shadow-[0_12px_32px_rgba(0,0,0,0.45)] group-hover:border-[#FFE600] transition-colors"
                    />
                    {!isPublicPreview && (
                      <span className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#FFE600] text-[#111316] border-2 border-[#111316] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Identity Info */}
                  <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        data-testid="profile-player-id"
                        onClick={() => void handleCopyOwnFriendCode()}
                        title="Copiar tu clave de amigo"
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 chamfer-sm bg-[#FFE600] text-[#111316] font-mono-num text-[11px] font-bold tracking-wider hover:brightness-105 cursor-pointer transition-all"
                      >
                        <span>ID · {profile.playerId}</span>
                        {copiedFriendCode ? (
                          <Check className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                      </button>
                      <span className="px-2 py-0.5 chamfer-sm bg-white/10 text-[#CBD5E1] font-mono-num text-[10px]">
                        Desde {createdDateLabel}
                      </span>
                    </div>

                    {editingIdentity && !isPublicPreview ? (
                      <div className="space-y-2.5 max-w-md mx-auto sm:mx-0">
                        <div>
                          <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1">
                            Nombre de usuario
                          </label>
                          <input
                            type="text"
                            maxLength={24}
                            value={draftUsername}
                            data-testid="profile-username-input"
                            onChange={(e) => setDraftUsername(e.target.value)}
                            placeholder="Tu nombre de coleccionista"
                            className="w-full px-3 py-2 chamfer-sm bg-[#0A0E15] border border-[#FFE600]/80 text-white text-sm font-display font-bold focus:outline-none focus:ring-2 focus:ring-[#FFE600]/50"
                          />
                        </div>
                        <div>
                          <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1">
                            Descripción ({draftBio.length}/200)
                          </label>
                          <textarea
                            rows={2}
                            maxLength={200}
                            value={draftBio}
                            data-testid="profile-bio-input"
                            onChange={(e) => setDraftBio(e.target.value)}
                            placeholder="Escribe una breve bio para tu expediente..."
                            className="w-full px-3 py-2 chamfer-sm bg-[#0A0E15] border border-[#334155] focus:border-[#FFE600] text-white text-xs leading-relaxed resize-none focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-2">
                          <TacticalButton
                            type="button"
                            variant="hazard"
                            size="sm"
                            data-testid="profile-save-identity-btn"
                            onClick={saveIdentity}
                          >
                            <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            Guardar
                          </TacticalButton>
                          <TacticalButton
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDraftUsername(profile.username);
                              setDraftBio(profile.bio);
                              setEditingIdentity(false);
                            }}
                          >
                            Cancelar
                          </TacticalButton>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate max-w-full">
                            {profile.username}
                          </h3>
                          {profile.visibility.showBadges !== false && equippedBadges.length > 0 && (
                            <ProfileBadgesRow badges={equippedBadges} size="sm" />
                          )}
                          {!isPublicPreview && equippedBadges.length === 0 && unlockedBadgeIds.size > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('tab');
                                setActiveTab('badges');
                              }}
                              className="px-2 py-0.5 rounded-full border border-dashed border-[#FFE600]/65 text-[10px] font-semibold text-[#FFE600] hover:bg-[#FFE600]/15 cursor-pointer transition-colors"
                            >
                              + Insignias
                            </button>
                          )}
                        </div>
                        {(profile.visibility.showBio || !isPublicPreview) && (
                          <p
                            data-testid="profile-bio-display"
                            className={`text-sm leading-relaxed max-w-xl mx-auto sm:mx-0 ${
                              profile.bio
                                ? 'text-[#CBD5E1]'
                                : 'text-[#64748B] italic'
                            }`}
                          >
                            {profile.bio
                              ? profile.bio
                              : isPublicPreview
                              ? ''
                              : 'Sin descripción todavía. Pulsa "Editar perfil" para añadir una.'}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex sm:flex-col items-center justify-center gap-2 shrink-0">
                    {!isPublicPreview && !editingIdentity && (
                      <button
                        type="button"
                        data-testid="profile-edit-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          setEditingIdentity(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] font-display text-xs font-bold hover:brightness-105 cursor-pointer transition-all w-full justify-center"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar perfil</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="profile-preview-toggle-btn"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        setEditingIdentity(false);
                        setIsPublicPreview((p) => !p);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 chamfer-sm border font-mono-num text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors w-full justify-center ${
                        isPublicPreview
                          ? 'bg-[#38BDF8] text-[#082F49] border-[#38BDF8]'
                          : 'bg-white/10 text-[#E2E8F0] border-white/20 hover:border-[#FFE600]'
                      }`}
                    >
                      {isPublicPreview ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isPublicPreview ? 'Salir vista' : 'Vista pública'}</span>
                    </button>
                  </div>
                </div>
              </ChamferPanel>

              {/* Main 2-column body: Featured Card + Stats */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Featured Favorite Card */}
                {profile.visibility.showFeaturedCard && (
                  <ChamferPanel
                    variant="light"
                    cut="md"
                    showMarks
                    innerClassName="p-4 sm:p-5 flex flex-col gap-3 h-full"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                      <div className="flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                        <h4 className="font-display text-sm font-bold">Carta favorita</h4>
                      </div>
                      {!isPublicPreview && (
                        <button
                          type="button"
                          data-testid="profile-pick-featured-btn"
                          onClick={() => {
                            soundEngine.playUiSwitch('select');
                            setFeaturedSearch('');
                            setPickingFeatured(true);
                          }}
                          className="font-mono-num text-[10px] font-bold uppercase tracking-wider px-2 py-1 chamfer-sm border border-[#111316] dark:border-[#FFE600]/60 text-[#111316] dark:text-[#FFE600] hover:bg-[#FFE600] hover:text-[#111316] transition-colors cursor-pointer"
                        >
                          Elegir
                        </button>
                      )}
                    </div>

                    {featuredCard && CARD_MAP[featuredCard.cardId] ? (
                      <button
                        type="button"
                        onClick={() => onInspectCard(featuredCard)}
                        className="flex-1 flex flex-col items-center justify-center gap-2.5 group cursor-pointer"
                      >
                        <div className="w-44 transition-transform duration-300 group-hover:scale-[1.03]">
                          <CollectibleCard
                            card={CARD_MAP[featuredCard.cardId]}
                            finishId={featuredCard.finishId}
                            serial={featuredCard.serial}
                            interactiveTilt={false}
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
                      </button>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-2 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                        <Sparkles className="w-6 h-6 text-[#94A3B8]" aria-hidden="true" />
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-[14rem]">
                          Aún no has destacado ninguna carta favorita.
                        </p>
                      </div>
                    )}
                  </ChamferPanel>
                )}

                {/* Collector Stats Grid */}
                <div
                  className={
                    profile.visibility.showFeaturedCard ? 'lg:col-span-2' : 'lg:col-span-3'
                  }
                >
                  <ChamferPanel
                    variant="light"
                    cut="md"
                    showMarks
                    innerClassName="p-4 sm:p-5 space-y-3 h-full"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
                        <h4 className="font-display text-sm font-bold">
                          Estadísticas del perfil
                        </h4>
                      </div>
                      {!isPublicPreview && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('settings')}
                          className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-[#FFE600] cursor-pointer"
                        >
                          Configurar →
                        </button>
                      )}
                    </div>

                    {visibleStatEntries.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                        No hay estadísticas visibles. Puedes activarlas en la pestaña Ajustes.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {visibleStatEntries.map((entry) => (
                          <div
                            key={entry.key}
                            data-testid={`profile-stat-${entry.key}`}
                            data-masked={entry.masked ? 'true' : 'false'}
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
                                  ? 'text-[#64748B] dark:text-[#64748B]'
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

              {/* Customized 3D Showcase / Craft Corkboard Section (ON by default!) */}
              {profile.visibility.showShowcase && (
                <ChamferPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  innerClassName="p-4 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                      <h4 className="font-display text-base font-bold text-white">
                        {showcaseConfig.mode === 'corkboard' ? 'Tablón de exposición' : 'Vitrina 3D'}
                      </h4>
                      <span className="font-mono-num text-[10px] text-[#94A3B8]">
                        ({showcaseConfig.items.length}/{MAX_SHOWCASE_CARDS})
                      </span>
                    </div>
                    {!isPublicPreview && onOpenShowcase && (
                      <TacticalButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onOpenShowcase();
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Decorar vitrina</span>
                      </TacticalButton>
                    )}
                  </div>

                  <ShowcaseDisplay
                    config={showcaseConfig}
                    cards={collector.cards}
                    readOnly
                    compact
                    onInspectCard={onInspectCard}
                  />
                </ChamferPanel>
              )}

              {/* Favorites List (hearted from 360° Inspector) */}
              {profile.visibility.showFavorites && (
                <ChamferPanel
                  variant="light"
                  cut="md"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                    <div className="flex items-center gap-2">
                      <Heart className="w-4 h-4 text-[#F43F5E] fill-[#F43F5E]" aria-hidden="true" />
                      <h4 className="font-display text-sm font-bold">
                        Lista de cartas favoritas
                      </h4>
                      <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                        ({favoriteCards.length})
                      </span>
                    </div>
                  </div>

                  {favoriteCards.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                      Abre cualquier carta en el Inspector 360° y pulsa el corazón circular para añadirla a tu lista de favoritos.
                    </div>
                  ) : (
                    <div
                      data-testid="profile-favorites-list"
                      className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
                    >
                      {favoriteCards.map((inst) => {
                        const def = CARD_MAP[inst.cardId];
                        return (
                          <div
                            key={inst.instanceId}
                            className="relative group bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] p-2 chamfer-sm transition-colors flex flex-col gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => onInspectCard(inst)}
                              className="cursor-pointer w-full flex flex-col items-center gap-1.5"
                            >
                              <div className="w-full">
                                <CollectibleCard
                                  card={def}
                                  finishId={inst.finishId}
                                  serial={inst.serial}
                                  interactiveTilt={false}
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
                            </button>

                            {!isPublicPreview && (
                              <div className="flex items-center justify-center gap-1 pt-0.5 border-t border-[#E2E8F0] dark:border-white/10">
                                <button
                                  type="button"
                                  title="Destacar como carta favorita"
                                  onClick={() => {
                                    soundEngine.playCardSnap();
                                    onUpdateProfile({
                                      ...profile,
                                      featuredCardInstanceId: inst.instanceId,
                                    });
                                  }}
                                  className={`p-1 rounded-full cursor-pointer transition-colors ${
                                    profile.featuredCardInstanceId === inst.instanceId
                                      ? 'text-[#B45309] dark:text-[#FFE600]'
                                      : 'text-[#94A3B8] hover:text-[#B45309] dark:hover:text-[#FFE600]'
                                  }`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${
                                      profile.featuredCardInstanceId === inst.instanceId
                                        ? 'fill-current'
                                        : ''
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  title="Quitar de favoritos"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('select');
                                    onToggleFavorite(inst.instanceId);
                                  }}
                                  className="p-1 rounded-full text-[#F43F5E] hover:bg-[#F43F5E]/10 cursor-pointer transition-colors"
                                >
                                  <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ChamferPanel>
              )}
            </div>
          )}

          {/* TAB: AMIGOS ONLINE */}
          {activeTab === 'friends' && (
            <div className="p-4 sm:p-6 space-y-5" data-testid="profile-friends-tab-panel">
              {/* Own Friend Code Banner */}
              <ChamferPanel
                variant="dark"
                cut="md"
                showMarks
                innerClassName="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        socialStatus === 'online'
                          ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                          : socialStatus === 'connecting'
                            ? 'bg-[#FFE600] animate-pulse'
                            : 'bg-[#64748B]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#CBD5E1]">
                      {socialStatus === 'online'
                        ? 'En línea · Red de amigos activa'
                        : socialStatus === 'connecting'
                          ? 'Conectando a la red de amigos...'
                          : socialStatus === 'unsupported'
                            ? 'Red no disponible en este navegador'
                            : 'Reconectando con la red de amigos...'}
                    </span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    Tu clave de amigo
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    Comparte tu identificador único para que otros coleccionistas vean tu perfil público y te inviten a intercambiar. Sin registro ni inicio de sesión.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <code
                    data-testid="own-friend-code-display"
                    className="px-3.5 py-2 chamfer-sm bg-[#0A0E15] border border-[#FFE600]/80 text-[#FFE600] font-mono-num text-sm sm:text-base font-bold tracking-[0.12em]"
                  >
                    {profile.playerId}
                  </code>
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    data-testid="copy-own-friend-code-btn"
                    onClick={() => void handleCopyOwnFriendCode()}
                  >
                    {copiedFriendCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiar</span>
                      </>
                    )}
                  </TacticalButton>
                </div>
              </ChamferPanel>

              {/* Add Friend Form */}
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
                <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <h4 className="font-display text-sm font-bold flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <span>Agregar amigo por clave</span>
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Introduce la clave única (formato FL-XXXX-XXXX) que te haya compartido otra persona.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!onAddFriend) return;
                    const ok = onAddFriend(friendCodeInput);
                    if (ok) {
                      soundEngine.playCardSnap();
                      setFriendCodeInput('');
                    }
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={friendCodeInput}
                    onChange={(e) => {
                      setFriendCodeInput(e.target.value.toUpperCase());
                      if (socialError || socialSuccess) onClearSocialFeedback?.();
                    }}
                    placeholder="FL-ABCD-EFGH"
                    maxLength={14}
                    data-testid="add-friend-code-input"
                    className="flex-1 px-3.5 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] font-mono-num text-sm tracking-wider uppercase focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                  />
                  <TacticalButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={isAddingFriend || !friendCodeInput.trim()}
                    data-testid="add-friend-submit-btn"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAddingFriend ? 'Buscando...' : 'Agregar amigo'}</span>
                  </TacticalButton>
                </form>

                {socialError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {socialError}
                  </p>
                )}
                {socialSuccess && (
                  <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {socialSuccess}
                  </p>
                )}
              </ChamferPanel>

              {/* Friends List */}
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#111316] dark:text-[#FFE600]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold">Lista de amigos</h4>
                    <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                      ({onlineFriendsCount} en línea · {friends.length} total)
                    </span>
                  </div>
                  {onOpenChatWithFriend && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        onOpenChatWithFriend();
                      }}
                      data-testid="friends-tab-open-chat-btn"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] text-[11px] font-bold hover:brightness-110 transition-all cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Abrir chat</span>
                      {totalUnreadChat > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white font-mono-num text-[9.5px] leading-none">
                          {totalUnreadChat > 99 ? '99+' : totalUnreadChat}
                        </span>
                      )}
                    </button>
                  )}
                </div>

                {friends.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                    <Users className="w-7 h-7 mx-auto text-[#94A3B8]" aria-hidden="true" />
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                      Todavía no has agregado ningún amigo. Comparte tu clave <strong>{profile.playerId}</strong> o introduce la suya arriba.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="friends-list-grid">
                    {friends.map((friend) => {
                      const rawAvatarCard = friend.profile.avatar?.card ?? null;
                      const avatarCard =
                        rawAvatarCard && CARD_MAP[rawAvatarCard.cardId] && FINISH_MAP[rawAvatarCard.finishId]
                          ? rawAvatarCard
                          : null;
                      const badges: ProfileBadgeDef[] = friend.profile.showBadges
                        ? friend.profile.equippedBadgeIds
                            .map((id) => PROFILE_BADGE_MAP[id])
                            .filter((b): b is ProfileBadgeDef => Boolean(b))
                        : [];
                      const statusText = formatLastSeenLabel(friend.online, friend.lastSeenAt);

                      return (
                        <div
                          key={friend.playerId}
                          data-testid={`friend-card-${friend.playerId}`}
                          className="p-3 chamfer-sm bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] transition-colors flex flex-col gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Avatar with classic green online dot at bottom-right */}
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('tab');
                                onOpenFriendProfile?.(friend);
                              }}
                              className="relative shrink-0 cursor-pointer focus:outline-none"
                              title={`Ver perfil de ${friend.profile.username}`}
                            >
                              <ProfileAvatarCrop
                                avatar={friend.profile.avatar?.config ?? null}
                                card={avatarCard}
                                username={friend.profile.username}
                                sizeClass="w-14 h-14"
                                shape="circle"
                                compact
                              />
                              <span
                                data-testid={`friend-presence-dot-${friend.playerId}`}
                                data-online={friend.online ? 'true' : 'false'}
                                title={statusText}
                                aria-label={statusText}
                                className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white dark:border-[#151B27] ${
                                  friend.online
                                    ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.75)]'
                                    : 'bg-[#94A3B8] dark:bg-[#475569]'
                                }`}
                              />
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('tab');
                                    onOpenFriendProfile?.(friend);
                                  }}
                                  className="font-display text-sm font-bold truncate max-w-[11rem] hover:underline cursor-pointer"
                                >
                                  {friend.profile.username}
                                </button>
                                {badges.length > 0 && <ProfileBadgesRow badges={badges} size="xs" />}
                              </div>
                              <div className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                {friend.playerId}
                              </div>
                              <div
                                className={`text-[11px] font-medium mt-0.5 ${
                                  friend.online
                                    ? 'text-emerald-700 dark:text-[#4ADE80]'
                                    : 'text-[#64748B] dark:text-[#94A3B8]'
                                }`}
                              >
                                {statusText}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('tab');
                                onOpenFriendProfile?.(friend);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[11px] font-semibold hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Ver perfil</span>
                            </button>

                            {onOpenChatWithFriend && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiSwitch('select');
                                  onOpenChatWithFriend(friend);
                                }}
                                data-testid={`friend-chat-btn-${friend.playerId}`}
                                className="relative flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-[#111316] dark:bg-[#1E2636] text-white border border-[#111316] dark:border-[#3A4863] hover:border-[#FFE600] hover:text-[#FFE600] text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Chat</span>
                                {(unreadByFriend[friend.playerId] ?? 0) > 0 && (
                                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white font-mono-num text-[9.5px] leading-none">
                                    {(unreadByFriend[friend.playerId] ?? 0) > 99
                                      ? '99+'
                                      : unreadByFriend[friend.playerId]}
                                  </span>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={!friend.online}
                              title={
                                friend.online
                                  ? `Enviar invitación de intercambio a ${friend.profile.username}`
                                  : 'Desconectado: solo puedes invitar en directo a amigos en línea'
                              }
                              onClick={() => {
                                soundEngine.playUiSwitch('select');
                                onInviteFriendToTrade?.(friend);
                              }}
                              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm text-[11px] font-bold transition-colors ${
                                friend.online
                                  ? 'bg-[#FFE600] text-[#111316] border border-[#111316] hover:brightness-105 cursor-pointer'
                                  : 'bg-[#E2E8F0] dark:bg-[#1E2532] text-[#94A3B8] border border-transparent cursor-not-allowed'
                              }`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Intercambiar</span>
                            </button>

                            {confirmRemoveId === friend.playerId ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiSwitch('toggle');
                                  onRemoveFriend?.(friend.playerId);
                                  setConfirmRemoveId(null);
                                }}
                                className="px-2 py-1.5 chamfer-sm bg-rose-600 text-white text-[10px] font-bold cursor-pointer hover:bg-rose-500"
                              >
                                Quitar
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Eliminar amigo"
                                aria-label={`Eliminar a ${friend.profile.username}`}
                                onClick={() => setConfirmRemoveId(friend.playerId)}
                                className="p-1.5 chamfer-sm text-[#64748B] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ChamferPanel>
            </div>
          )}

          {/* TAB: INSIGNIAS (dedicated tab separated from Ajustes) */}
          {activeTab === 'badges' && (
            <div className="p-4 sm:p-6 space-y-5" data-testid="profile-badges-tab-panel">
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div>
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                      <span>Insignias junto a tu nombre</span>
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Elige hasta {MAX_EQUIPPED_BADGES} insignias desbloqueadas para lucir en tu perfil público y ante tus amigos.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] font-bold px-2.5 py-1 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A]">
                      {unlockedBadgeIds.size} desbloqueadas
                    </span>
                    <span className="font-mono-num text-xs font-bold px-2.5 py-1 chamfer-sm bg-[#111316] text-[#FFE600]">
                      {equippedBadges.length}/{MAX_EQUIPPED_BADGES}
                    </span>
                  </div>
                </div>

                {/* Live Preview */}
                <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 chamfer-sm bg-[#11151D] border border-[#2D3748]">
                  <span className="font-display text-lg font-bold text-white">{profile.username}</span>
                  {equippedBadges.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {equippedBadges.map((b, idx) => (
                        <div
                          key={b.id}
                          className="inline-flex items-center gap-1 pl-1 pr-1.5 py-0.5 rounded-full bg-white/10 border border-white/20"
                        >
                          <ProfileBadgeIcon badge={b} size="xs" />
                          <button
                            type="button"
                            title="Mover a la izquierda"
                            disabled={idx === 0}
                            onClick={() => moveEquippedBadge(b.id, -1)}
                            className="text-[10px] text-white/75 hover:text-[#FFE600] disabled:opacity-30 cursor-pointer"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            title="Mover a la derecha"
                            disabled={idx === equippedBadges.length - 1}
                            onClick={() => moveEquippedBadge(b.id, 1)}
                            className="text-[10px] text-white/75 hover:text-[#FFE600] disabled:opacity-30 cursor-pointer"
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            title="Quitar insignia"
                            onClick={() => toggleEquipBadge(b.id)}
                            className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#94A3B8] italic">
                      Sin insignias equipadas
                    </span>
                  )}
                </div>

                {/* Available badges grouped by category */}
                <div className="space-y-4">
                  {(['especial', 'acabados', 'coleccion', 'series', 'modos', 'perfil'] as BadgeCategory[]).map((cat) => {
                    const catBadges = PROFILE_BADGES.filter(
                      (b) => b.category === cat && (!b.isDeveloperSecret || unlockedBadgeIds.has(b.id))
                    );
                    if (catBadges.length === 0) return null;
                    return (
                      <div key={cat} className="space-y-2">
                        <h4 className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                          {PROFILE_BADGE_CATEGORY_LABELS[cat]}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {catBadges.map((badge) => {
                            const isUnlocked = unlockedBadgeIds.has(badge.id);
                            const isEquipped = equippedBadges.some((e) => e.id === badge.id);
                            const disableAdd = !isEquipped && equippedBadges.length >= MAX_EQUIPPED_BADGES;
                            return (
                              <button
                                key={badge.id}
                                type="button"
                                disabled={!isUnlocked || disableAdd}
                                onClick={() => toggleEquipBadge(badge.id)}
                                className={`flex items-center gap-2.5 p-2.5 chamfer-sm border text-left transition-colors ${
                                  isEquipped
                                    ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                                    : isUnlocked
                                      ? 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer disabled:opacity-50'
                                      : 'bg-slate-100/70 dark:bg-[#0F131B] border-[#E2E8F0] dark:border-[#1E2532] opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <ProfileBadgeIcon badge={badge} size="sm" locked={!isUnlocked} showTooltip={false} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-display text-xs font-bold truncate">
                                      {badge.name}
                                    </span>
                                    {isEquipped && (
                                      <Check className="w-3.5 h-3.5 text-[#111316] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                    {badge.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ChamferPanel>
            </div>
          )}

          {/* TAB: INTERACTIVE AVATAR STUDIO (Camera pan/zoom + card tilt!) */}
          {activeTab === 'avatar' && (
            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Live Framing & Tilt Studio */}
              <div className="lg:col-span-5 space-y-4">
                <ChamferPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                      <span>Encuadre y ángulo 3D</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        if (!avatarDraft) return;
                        setAvatarDraft({
                          ...avatarDraft,
                          tiltX: 0,
                          tiltY: 0,
                          rotateZ: 0,
                          zoom: 1.35,
                          panX: 0,
                          panY: 8,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-white/20 text-[10px] font-mono-num text-[#CBD5E1] hover:border-[#FFE600] hover:text-[#FFE600] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Centrar</span>
                    </button>
                  </div>

                  {/* Interactive Drag Preview */}
                  <div className="flex flex-col items-center gap-3">
                    <div
                      data-testid="avatar-editor-stage"
                      onPointerDown={handleAvatarStagePointerDown}
                      onPointerMove={handleAvatarStagePointerMove}
                      onPointerUp={handleAvatarStagePointerUp}
                      onPointerCancel={handleAvatarStagePointerUp}
                      className={`relative p-2 rounded-lg border-2 border-dashed border-[#FFE600]/60 touch-none select-none ${
                        avatarDraft ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                      }`}
                    >
                      <ProfileAvatarCrop
                        avatar={avatarDraft}
                        card={draftAvatarCard}
                        username={profile.username}
                        sizeClass="w-48 h-48 sm:w-52 sm:h-52"
                      />
                    </div>

                    {/* Drag Mode Switcher */}
                    <div className="inline-flex p-0.5 chamfer-sm bg-[#0A0E15] border border-white/15">
                      <button
                        type="button"
                        data-testid="avatar-mode-camera"
                        onClick={() => setAvatarDragMode('camera')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm text-[11px] font-bold transition-colors cursor-pointer ${
                          avatarDragMode === 'camera'
                            ? 'bg-[#FFE600] text-[#111316]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mover cámara</span>
                      </button>
                      <button
                        type="button"
                        data-testid="avatar-mode-tilt"
                        onClick={() => setAvatarDragMode('tilt')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm text-[11px] font-bold transition-colors cursor-pointer ${
                          avatarDragMode === 'tilt'
                            ? 'bg-[#FFE600] text-[#111316]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inclinar carta</span>
                      </button>
                    </div>
                  </div>

                  {/* Fine Sliders */}
                  {avatarDraft ? (
                    <div className="space-y-2.5 text-[11px] font-mono-num text-[#CBD5E1]">
                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Zoom</span>
                          <span className="text-[#FFE600]">{avatarDraft.zoom.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.8}
                          step={0.05}
                          value={avatarDraft.zoom}
                          onChange={(e) =>
                            setAvatarDraft(
                              clampAvatarConfig({ ...avatarDraft, zoom: Number(e.target.value) })
                            )
                          }
                          className="w-full accent-[#FFE600]"
                        />
                      </label>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Cámara X</span>
                            <span className="text-[#FFE600]">{avatarDraft.panX.toFixed(0)}%</span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={avatarDraft.panX}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, panX: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Cámara Y</span>
                            <span className="text-[#FFE600]">{avatarDraft.panY.toFixed(0)}%</span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={avatarDraft.panY}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, panY: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Inclinación X</span>
                            <span className="text-[#FFE600]">{avatarDraft.tiltX.toFixed(0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-28}
                            max={28}
                            step={1}
                            value={avatarDraft.tiltX}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, tiltX: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Inclinación Y</span>
                            <span className="text-[#FFE600]">{avatarDraft.tiltY.toFixed(0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-28}
                            max={28}
                            step={1}
                            value={avatarDraft.tiltY}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, tiltY: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Rotación</span>
                          <span className="text-[#FFE600]">{avatarDraft.rotateZ.toFixed(0)}°</span>
                        </div>
                        <input
                          type="range"
                          min={-20}
                          max={20}
                          step={1}
                          value={avatarDraft.rotateZ}
                          onChange={(e) =>
                            setAvatarDraft(
                              clampAvatarConfig({ ...avatarDraft, rotateZ: Number(e.target.value) })
                            )
                          }
                          className="w-full accent-[#FFE600]"
                        />
                      </label>

                      <div className="pt-2 flex items-center gap-2">
                        <TacticalButton
                          type="button"
                          variant="hazard"
                          size="sm"
                          className="flex-1"
                          data-testid="avatar-save-btn"
                          onClick={handleSaveAvatar}
                        >
                          <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          Guardar avatar
                        </TacticalButton>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#94A3B8] text-center">
                      Selecciona cualquier carta de tu colección a la derecha para encuadrarla.
                    </p>
                  )}
                </ChamferPanel>
              </div>

              {/* Right: Collection Browser */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={avatarSearch}
                      onChange={(e) => setAvatarSearch(e.target.value)}
                      placeholder="Buscar carta por nombre, serie o acabado..."
                      data-testid="avatar-collection-search"
                      className="w-full pl-9 pr-3 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] text-xs sm:text-sm focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                    />
                  </div>
                  <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                    {filteredAvatarCards.length} cartas
                  </span>
                </div>

                <div className="max-h-[28rem] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pr-1">
                  {filteredAvatarCards.map((card) => {
                    const def = CARD_MAP[card.cardId];
                    const isPicked = avatarDraft?.instanceId === card.instanceId;
                    return (
                      <button
                        key={card.instanceId}
                        type="button"
                        data-testid={`avatar-pick-${card.cardId}`}
                        onClick={() => selectAvatarCard(card)}
                        className={`p-2 chamfer-sm border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                          isPicked
                            ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.45)]'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]'
                        }`}
                      >
                        <div className="aspect-[2.5/3.5] w-full overflow-hidden rounded-[3px] bg-[#0D1017]">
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
                              className="w-full h-full flex items-center justify-center p-1 text-center text-[10px] font-bold text-white"
                              style={{
                                background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                              }}
                            >
                              {def.title}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-[11px] font-bold truncate">
                            {def.title}
                          </div>
                          <div
                            className={`font-mono-num text-[9px] truncate ${
                              isPicked ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {FINISH_MAP[card.finishId]?.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRIVACY & VISIBILITY SETTINGS */}
          {activeTab === 'settings' && (
            <div className="p-4 sm:p-6 space-y-5">
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <h3 className="font-display text-base font-bold">
                    Secciones visibles del perfil
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Elige qué elementos aparecen en tu expediente público.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { key: 'showBadges', label: 'Insignias junto al nombre', desc: 'Mini iconitos ganados por tus logros destacados.' },
                      { key: 'showShowcase', label: 'Vitrina 3D', desc: 'Expone tus 8 cartas y adornos.' },
                      { key: 'showFavorites', label: 'Lista de cartas favoritas', desc: 'Cartas marcadas con ♥ en el Inspector 360°.' },
                      { key: 'showFeaturedCard', label: 'Carta favorita destacada', desc: 'Carta principal en grande.' },
                      { key: 'showBio', label: 'Descripción', desc: 'Texto personal bajo tu nombre.' },
                    ] as const
                  ).map((item) => {
                    const enabled = item.key === 'showBadges'
                      ? profile.visibility.showBadges !== false
                      : profile.visibility[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        data-testid={`profile-setting-${item.key}`}
                        onClick={() => toggleSectionVisibility(item.key)}
                        className={`text-left flex items-center justify-between gap-3 p-3 chamfer-sm border transition-colors cursor-pointer ${
                          enabled
                            ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600]'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs sm:text-sm font-bold">{item.label}</div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.desc}</div>
                        </div>
                        <span
                          className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                            enabled
                              ? 'bg-[#111316] dark:bg-[#FFE600] justify-end'
                              : 'bg-[#CBD5E1] dark:bg-[#334155] justify-start'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full ${
                              enabled ? 'bg-[#FFE600] dark:bg-[#111316]' : 'bg-white'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ChamferPanel>

              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Estadísticas mostradas
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Activa o desactiva cada métrica individualmente.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('select');
                        const nextVis = { ...profile.visibility.visibleStats };
                        for (const def of PROFILE_STAT_DEFS) nextVis[def.key] = true;
                        onUpdateProfile({
                          ...profile,
                          visibility: { ...profile.visibility, visibleStats: nextVis },
                        });
                      }}
                      className="px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[10px] font-mono-num font-bold hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('select');
                        const nextVis = { ...profile.visibility.visibleStats };
                        for (const def of PROFILE_STAT_DEFS) {
                          nextVis[def.key] =
                            def.key === 'uniqueCards' ||
                            def.key === 'packsOpened' ||
                            def.key === 'normalBookPct';
                        }
                        onUpdateProfile({
                          ...profile,
                          visibility: { ...profile.visibility, visibleStats: nextVis },
                        });
                      }}
                      className="px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[10px] font-mono-num font-bold hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      Esenciales
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {PROFILE_STAT_DEFS.map((def) => {
                    const isMasked = DAGLATRO_STAT_KEYS.has(def.key) && !daglatroPlayed;
                    const enabled = Boolean(profile.visibility.visibleStats[def.key]);
                    return (
                      <button
                        key={def.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        disabled={isMasked}
                        data-testid={`profile-stat-toggle-${def.key}`}
                        onClick={() => !isMasked && toggleStatVisibility(def.key)}
                        className={`text-left flex items-center justify-between gap-2 px-3 py-2.5 chamfer-sm border transition-colors ${
                          isMasked
                            ? 'bg-[#E2E8F0]/55 dark:bg-[#141A24] border-[#CBD5E1] dark:border-[#2B3444] opacity-70 cursor-not-allowed'
                            : enabled
                            ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] cursor-pointer'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] font-bold truncate flex items-center gap-1.5">
                          {isMasked && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                          <span>{isMasked ? '???' : def.label}</span>
                        </span>
                        <span
                          className={`w-4 h-4 chamfer-sm border flex items-center justify-center shrink-0 ${
                            isMasked
                              ? 'border-[#94A3B8] text-[#94A3B8]'
                              : enabled
                              ? 'bg-[#111316] dark:bg-[#FFE600] border-[#111316] dark:border-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                              : 'border-[#94A3B8]'
                          }`}
                        >
                          {!isMasked && enabled && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ChamferPanel>

              <ChamferPanel className="bg-white dark:bg-[#0F131A] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Award className="w-4 h-4 text-[#B45309] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    Las insignias tienen ahora su propia pestaña para equiparlas y reordenarlas con comodidad.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setActiveTab('badges');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#B45309] dark:text-[#FFE600] hover:underline cursor-pointer shrink-0"
                >
                  <span>Abrir pestaña Insignias →</span>
                </button>
              </ChamferPanel>
            </div>
          )}

          {/* TAB 4: PARTIDA (embedded legacy Save/Load manager) */}
          {activeTab === 'save' && (
            <div data-testid="profile-save-tab-panel">
              <SaveLoadModal
                open={open && activeTab === 'save'}
                embedded
                onCaptureSaveData={onCaptureSaveData}
                onRestoreSaveData={onRestoreSaveData}
                onActivateGoldenEvent={onActivateGoldenEvent}
                onActivateChristmasTokenEvent={onActivateChristmasTokenEvent}
                onActivateDevBadge={handleActivateDevBadge}
                onResetAllData={onResetAllData}
                onClose={onClose}
              />
            </div>
          )}
        </div>

        {/* Featured Card Picker Sub-Modal */}
        {pickingFeatured && (
          <div
            className="absolute inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPickingFeatured(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] bg-[#FAFAFC] dark:bg-[#131720] border-2 border-[#111316] dark:border-[#FFE600]/80 chamfer-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold">Elegir carta favorita destacada</h4>
                <button
                  type="button"
                  onClick={() => setPickingFeatured(false)}
                  className="p-1 text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 border-b border-[#DCE2EA] dark:border-[#283244]">
                <input
                  type="text"
                  value={featuredSearch}
                  onChange={(e) => setFeaturedSearch(e.target.value)}
                  placeholder="Buscar en tu colección..."
                  className="w-full px-3 py-2 chamfer-sm bg-white dark:bg-[#0D1017] border border-[#CBD5E1] dark:border-[#334155] text-xs focus:outline-none focus:border-[#FFE600]"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredFeaturedCards.map((c) => {
                  const def = CARD_MAP[c.cardId];
                  const isCurrent = profile.featuredCardInstanceId === c.instanceId;
                  return (
                    <button
                      key={c.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playAlbumPlace();
                        onUpdateProfile({ ...profile, featuredCardInstanceId: c.instanceId });
                        setPickingFeatured(false);
                      }}
                      className={`p-1.5 chamfer-sm border text-left cursor-pointer transition-colors ${
                        isCurrent
                          ? 'border-[#111316] bg-[#FFE600] text-[#111316]'
                          : 'border-[#DCE2EA] dark:border-[#283244] hover:border-[#FFE600]'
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
                            style={{
                              background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                            }}
                          />
                        )}
                      </div>
                      <div className="text-[10px] font-bold truncate mt-1">{def.title}</div>
                    </button>
                  );
                })}
              </div>
              <div className="px-4 py-2 border-t border-[#DCE2EA] dark:border-[#283244] flex justify-end">
                {profile.featuredCardInstanceId && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProfile({ ...profile, featuredCardInstanceId: null });
                      setPickingFeatured(false);
                    }}
                    className="text-xs font-mono-num text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Quitar destacada
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <RegistrationMarks tone="dark" />
      </div>
    </div>
  );
}
