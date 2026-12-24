import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Gift,
  Heart,
  Layers,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Stamp,
  Trash2,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { CardSearchInput } from './CardSearchInput';
import type { OwnedCardInstance, PlayerProfileState } from '../types/cards';
import type { SocialConnectionStatus } from '../hooks/useSocialPresence';
import type { FriendRecord } from '../utils/socialLogic';
import {
  canSendGiftToFriendToday,
  FRIEND_GIFT_MOTIF_MAP,
  FRIEND_GIFT_SERIES_OPTIONS,
  FRIENDSHIP_MISSIONS,
  FRIENDSHIP_SEALS,
  generateCoopBoardId,
  getDisplayFriendStreak,
  getMissionProgress,
  getTotalFriendshipSeals,
  HIT_REACTIONS,
  MAX_COOP_CARDS_PER_MEMBER,
  MAX_COOP_MEMBERS,
  normalizeCoopBoardId,
  resolveStreakFlameTier,
  STREAK_FLAME_TIERS,
  type CoopBoardInvite,
  type CoopBoardView,
  type CoopCardItem,
  type FriendGiftPayload,
  type FriendGiftStreakEntry,
  type FriendshipMissionDef,
  type FriendshipWeeklyCounters,
  type HitEventPayload,
  type HitKind,
  type HitReactionId,
} from '../utils/friendshipHubLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { StreakFlame } from './StreakFlame';
import { ChamferPanel, TacticalButton } from './TacticalUI';

type CommunitySubTab = 'gifts' | 'hits' | 'coop' | 'missions';

export interface FriendshipHubPanelProps {
  profile: PlayerProfileState;
  ownedCards: OwnedCardInstance[];
  friends: FriendRecord[];
  socialStatus: SocialConnectionStatus;
  pendingFriendGifts: FriendGiftPayload[];
  hitsFeed: HitEventPayload[];
  hitReactionsByHit: Record<string, Record<string, HitReactionId[]>>;
  coopBoards: Record<string, CoopBoardView>;
  coopInvites: CoopBoardInvite[];
  giftStreakByFriend: Record<string, FriendGiftStreakEntry>;
  weeklyMissionCounters: FriendshipWeeklyCounters;
  claimedMissionKeys: string[];
  onOpenGiftChatWithFriend?: (friend: FriendRecord) => void;
  onOpenFriendGift: (gift: FriendGiftPayload) => void;
  onPublishHit: (kind: HitKind, headline: string, cardId?: string, finishId?: OwnedCardInstance['finishId']) => Promise<void>;
  onToggleHitReaction: (hitId: string, rxId: HitReactionId) => Promise<void>;
  onLoadHitReactions: (hitId: string) => Promise<void>;
  onCreateOrUpdateCoopBoard: (boardId: string, boardTitle: string, cards: CoopCardItem[]) => Promise<boolean>;
  onJoinOrRefreshCoopBoard: (rawBoardId: string) => Promise<CoopBoardView | null>;
  onInviteFriendToCoopBoard: (targetCode: string, boardId: string, boardTitle: string) => Promise<boolean>;
  onDismissCoopInvite: (boardId: string) => void;
  onRemoveCoopBoard: (boardId: string) => void;
  onClaimMission: (def: FriendshipMissionDef, claimKey: string) => void;
  onOpenStamping?: () => void;
  onInspectCard?: (card: OwnedCardInstance) => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'ahora mismo';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `hace ${days} d`;
}

export function FriendshipHubPanel({
  profile,
  ownedCards,
  friends,
  socialStatus,
  pendingFriendGifts,
  hitsFeed,
  hitReactionsByHit,
  coopBoards,
  coopInvites,
  giftStreakByFriend,
  weeklyMissionCounters,
  claimedMissionKeys,
  onOpenGiftChatWithFriend,
  onOpenFriendGift,
  onPublishHit,
  onToggleHitReaction,
  onLoadHitReactions,
  onCreateOrUpdateCoopBoard,
  onJoinOrRefreshCoopBoard,
  onInviteFriendToCoopBoard,
  onDismissCoopInvite,
  onRemoveCoopBoard,
  onClaimMission,
  onOpenStamping,
  onInspectCard,
}: FriendshipHubPanelProps) {
  const [subTab, setSubTab] = useState<CommunitySubTab>('gifts');

  // --- Hits wall composer ---
  const [milestoneText, setMilestoneText] = useState('');
  const [refreshingHitId, setRefreshingHitId] = useState<string | null>(null);

  // --- Co-op showcase state ---
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [coopFeedback, setCoopFeedback] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null);
  const [editingBoardCards, setEditingBoardCards] = useState(false);
  const [coopCardSearch, setCoopCardSearch] = useState('');
  const [inviteFriendId, setInviteFriendId] = useState<string>('');
  const [copiedBoardId, setCopiedBoardId] = useState<string | null>(null);

  const isOnline = socialStatus === 'online';

  // Compute global best flame streak across profile & friends
  const bestStreak = useMemo(() => {
    let max = Math.max(0, profile.friendGiftStreak ?? 0);
    for (const entry of Object.values(giftStreakByFriend)) {
      const s = getDisplayFriendStreak(entry);
      if (s > max) max = s;
    }
    return max;
  }, [profile.friendGiftStreak, giftStreakByFriend]);

  const globalTierInfo = useMemo(() => resolveStreakFlameTier(bestStreak), [bestStreak]);

  const sentTodayCount = useMemo(() => {
    return friends.filter((f) => !canSendGiftToFriendToday(giftStreakByFriend, f.playerId)).length;
  }, [friends, giftStreakByFriend]);

  const sortedFriendsForChecklist = useMemo(() => {
    return [...friends].sort((a, b) => {
      const aCan = canSendGiftToFriendToday(giftStreakByFriend, a.playerId);
      const bCan = canSendGiftToFriendToday(giftStreakByFriend, b.playerId);
      if (aCan !== bCan) return aCan ? -1 : 1; // Pending friends first
      const aStreak = getDisplayFriendStreak(giftStreakByFriend[a.playerId]);
      const bStreak = getDisplayFriendStreak(giftStreakByFriend[b.playerId]);
      if (aStreak !== bStreak) return bStreak - aStreak;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.profile.username.localeCompare(b.profile.username, 'es');
    });
  }, [friends, giftStreakByFriend]);

  const sortedOwnedCards = useMemo(() => {
    return [...ownedCards]
      .filter((c) => Boolean(CARD_MAP[c.cardId]))
      .sort((a, b) => (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0));
  }, [ownedCards]);

  const boardList = useMemo(
    () => Object.values(coopBoards).sort((a, b) => b.updatedAt - a.updatedAt),
    [coopBoards]
  );

  const activeBoard: CoopBoardView | null = useMemo(() => {
    if (selectedBoardId && coopBoards[selectedBoardId]) return coopBoards[selectedBoardId];
    return boardList[0] ?? null;
  }, [selectedBoardId, coopBoards, boardList]);

  const myCoopCardCount = useMemo(() => {
    let count = 0;
    for (const b of boardList) {
      count += b.members[profile.playerId]?.cards.length ?? 0;
    }
    return count;
  }, [boardList, profile.playerId]);

  const missionContext = useMemo(
    () => ({
      weekly: weeklyMissionCounters,
      friendsCount: friends.length,
      coopCardsContributed: myCoopCardCount,
      giftStreak: bestStreak,
      guestbookNotesSent: profile.guestbookNotesSent ?? 0,
      claimedIds: claimedMissionKeys,
    }),
    [weeklyMissionCounters, friends.length, myCoopCardCount, bestStreak, profile.guestbookNotesSent, claimedMissionKeys]
  );

  const claimableMissionsCount = useMemo(() => {
    return FRIENDSHIP_MISSIONS.filter((m) => {
      const p = getMissionProgress(m, missionContext);
      return p.completed && !p.claimed;
    }).length;
  }, [missionContext]);

  const totalSeals = useMemo(
    () => getTotalFriendshipSeals(profile.friendshipSeals),
    [profile.friendshipSeals]
  );

  const filteredCoopCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(coopCardSearch);
    const q = parsed.textQuery.toLowerCase();
    return sortedOwnedCards
      .filter((c) => {
        const def = CARD_MAP[c.cardId];
        if (!def) return false;
        if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
        if (!q) return true;
        const fin = FINISH_MAP[c.finishId];
        return (
          def.title.toLowerCase().includes(q) ||
          def.series.toLowerCase().includes(q) ||
          (fin?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 60);
  }, [sortedOwnedCards, coopCardSearch]);

  const subTabs: Array<{
    id: CommunitySubTab;
    label: string;
    subtitle: string;
    icon: typeof Gift;
    badge?: number;
    accent: string;
  }> = [
    {
      id: 'gifts',
      label: 'Sobres diarios',
      subtitle: `${sentTodayCount}/${friends.length || 0} enviados hoy`,
      icon: Gift,
      badge: pendingFriendGifts.length,
      accent: 'from-rose-500 to-orange-500',
    },
    {
      id: 'hits',
      label: 'Muro de hits',
      subtitle: `${hitsFeed.length} momentos`,
      icon: Flame,
      accent: 'from-orange-500 to-amber-400',
    },
    {
      id: 'coop',
      label: 'Vitrina Co-op',
      subtitle: `${boardList.length} sala${boardList.length === 1 ? '' : 's'}`,
      icon: Layers,
      badge: coopInvites.length,
      accent: 'from-sky-500 to-indigo-500',
    },
    {
      id: 'missions',
      label: 'Misiones',
      subtitle: claimableMissionsCount > 0 ? `${claimableMissionsCount} lista${claimableMissionsCount > 1 ? 's' : ''}` : 'Premios exclusivos',
      icon: Trophy,
      badge: claimableMissionsCount,
      accent: 'from-emerald-500 to-teal-400',
    },
  ];

  const handleCreateBoard = async () => {
    const boardId = generateCoopBoardId();
    const title = newBoardTitle.trim() || `Vitrina de ${profile.username}`;
    const ok = await onCreateOrUpdateCoopBoard(boardId, title, []);
    if (ok) {
      soundEngine.playCardSnap();
      setNewBoardTitle('');
      setSelectedBoardId(boardId);
      setCoopFeedback(`Vitrina creada: ${boardId}`);
    }
  };

  const handleJoinBoard = async () => {
    const clean = normalizeCoopBoardId(joinCodeInput);
    if (!clean) {
      setCoopFeedback('Introduce un código válido tipo COOP-XXXXXX.');
      return;
    }
    const found = await onJoinOrRefreshCoopBoard(clean);
    if (found) {
      soundEngine.playCardSnap();
      setSelectedBoardId(found.boardId);
      setJoinCodeInput('');
      setCoopFeedback(`Conectado a «${found.title}».`);
    } else {
      await onCreateOrUpdateCoopBoard(clean, `Vitrina ${clean}`, []);
      setSelectedBoardId(clean);
      setJoinCodeInput('');
      setCoopFeedback(`Vitrina ${clean} lista. Cuando tu amigo suba cartas aparecerán aquí.`);
    }
  };

  const handleToggleCardInBoard = async (board: CoopBoardView, card: OwnedCardInstance) => {
    const myEntry = board.members[profile.playerId];
    const currentCards = myEntry?.cards ?? [];
    const exists = currentCards.some((c) => c.instanceId === card.instanceId);
    let nextCards: CoopCardItem[];
    if (exists) {
      nextCards = currentCards.filter((c) => c.instanceId !== card.instanceId);
    } else {
      if (currentCards.length >= MAX_COOP_CARDS_PER_MEMBER) {
        setCoopFeedback(`Máximo ${MAX_COOP_CARDS_PER_MEMBER} cartas por persona en cada vitrina.`);
        return;
      }
      nextCards = [
        ...currentCards,
        {
          instanceId: card.instanceId,
          cardId: card.cardId,
          finishId: card.finishId,
          serial: card.serial,
        },
      ];
    }
    soundEngine.playCardSnap();
    await onCreateOrUpdateCoopBoard(board.boardId, board.title, nextCards);
  };

  const handleCopyBoardCode = async (boardId: string) => {
    try {
      await navigator.clipboard.writeText(boardId);
      soundEngine.playCardSnap();
      setCopiedBoardId(boardId);
      window.setTimeout(() => setCopiedBoardId(null), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5" data-testid="profile-community-tab-panel">
      {/* Community Hero Banner with Global Evolving Streak Flame */}
      <div className="relative overflow-hidden chamfer-lg border border-white/15 bg-gradient-to-br from-[#0F172A] via-[#1A1333] to-[#111827] text-white shadow-xl p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 w-52 h-52 rounded-full blur-3xl opacity-35"
          style={{ backgroundColor: globalTierInfo.current.primaryColor }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -bottom-10 w-40 h-40 rounded-full blur-3xl opacity-20 bg-[#FFE600]"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <StreakFlame days={bestStreak} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#CBD5E1]">
                  Mejor racha de amistad
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-white/20 bg-white/10"
                  style={{ color: globalTierInfo.current.secondaryColor }}
                >
                  {globalTierInfo.current.name}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {bestStreak} {bestStreak === 1 ? 'día' : 'días'}
                </span>
                {globalTierInfo.next && (
                  <span className="text-[11px] text-[#94A3B8]">
                    → {globalTierInfo.next.name} a los {globalTierInfo.next.minDays}d
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full max-w-xs rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${globalTierInfo.progressPct}%`,
                    background: `linear-gradient(90deg, ${globalTierInfo.current.primaryColor}, ${globalTierInfo.current.secondaryColor})`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold">
              <span
                className={`w-2 h-2 rounded-full ${isOnline ? 'bg-[#22C55E] shadow-[0_0_8px_#22C55E]' : 'bg-amber-400'}`}
                aria-hidden="true"
              />
              <span>{isOnline ? 'Red activa' : 'Sin conexión'}</span>
            </div>
            <div className="text-[10.5px] font-mono-num text-[#CBD5E1]">
              {sentTodayCount}/{friends.length} sobres enviados hoy
            </div>
          </div>
        </div>

        {/* Mini flame evolution roadmap */}
        <div className="relative z-10 mt-4 pt-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {STREAK_FLAME_TIERS.slice(1).map((tier) => {
            const reached = bestStreak >= tier.minDays;
            return (
              <div
                key={tier.id}
                title={`${tier.name} (${tier.minDays}+ días)`}
                className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-mono-num transition-all ${
                  reached
                    ? 'bg-white/15 border-white/35 text-white font-bold'
                    : 'bg-black/25 border-white/10 text-[#64748B] opacity-70'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tier.primaryColor }}
                  aria-hidden="true"
                />
                <span>{tier.minDays}d</span>
                <span className="hidden sm:inline">{tier.shortTag}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stylish Card Sub-navigation */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`community-subtab-${t.id}`}
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setSubTab(t.id);
              }}
              className={`relative overflow-hidden p-3 chamfer-md border text-left transition-all cursor-pointer group ${
                active
                  ? 'bg-[#111316] dark:bg-[#192233] text-white border-[#FFE600] shadow-[0_8px_24px_rgba(0,0,0,0.28)] -translate-y-0.5'
                  : 'bg-white dark:bg-[#151B27] text-[#334155] dark:text-[#CBD5E1] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/60'
              }`}
            >
              {active && (
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.accent}`}
                />
              )}
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-8 h-8 chamfer-sm bg-gradient-to-br ${t.accent} text-white flex items-center justify-center shadow-sm shrink-0`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                {Boolean(t.badge && t.badge > 0) && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono-num text-[10px] font-bold leading-none shadow">
                    {t.badge}
                  </span>
                )}
              </div>
              <div className="mt-2">
                <div className="font-display text-xs sm:text-sm font-bold leading-tight truncate">
                  {t.label}
                </div>
                <div
                  className={`text-[10.5px] font-mono-num truncate mt-0.5 ${
                    active ? 'text-[#CBD5E1]' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {t.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 1. SOBRES DIARIOS (Inbox + Checklist con racha por amigo → abre chat) */}
      {subTab === 'gifts' && (
        <div className="space-y-4">
          {/* Pending Inbox */}
          {pendingFriendGifts.length > 0 && (
            <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                  <h4 className="font-display text-sm font-bold text-white">
                    ¡Tienes {pendingFriendGifts.length} sobre{pendingFriendGifts.length === 1 ? '' : 's'} por abrir!
                  </h4>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {pendingFriendGifts.map((gift) => {
                  const motif = FRIEND_GIFT_MOTIF_MAP[gift.motif] ?? FRIEND_GIFT_MOTIF_MAP.estrellas;
                  const seriesLabel =
                    FRIEND_GIFT_SERIES_OPTIONS.find((s) => s.id === gift.series)?.label ?? gift.series;
                  return (
                    <div
                      key={gift.id}
                      className="relative overflow-hidden p-4 chamfer-md border-2 border-white/30 text-white flex flex-col justify-between gap-3 shadow-lg"
                      style={{ background: motif.gradientCss }}
                    >
                      <div className="space-y-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold truncate">
                            {motif.emoji} De {gift.fromName}
                          </span>
                          <span className="font-mono-num text-[9.5px] bg-black/35 px-1.5 py-0.5 rounded-full">
                            {formatRelativeTime(gift.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/95">
                          Serie: <strong>{seriesLabel}</strong> · 3 cartas gratis
                        </p>
                        {gift.note && (
                          <p className="text-[11px] italic bg-black/30 px-2.5 py-1 rounded">
                            «{gift.note}»
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        data-testid={`open-friend-gift-${gift.id}`}
                        onClick={() => {
                          soundEngine.playRarityChime('Rara');
                          onOpenFriendGift(gift);
                        }}
                        className="w-full py-2 chamfer-sm bg-black/70 hover:bg-black/90 border border-white/45 text-[#FFE600] font-display text-xs font-bold cursor-pointer transition-all hover:scale-[1.01]"
                      >
                        Abrir sobre gratis
                      </button>
                    </div>
                  );
                })}
              </div>
            </ChamferPanel>
          )}

          {/* Checklist of Friends with evolving individual Streak Flames */}
          <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-3">
              <div>
                <h4 className="font-display text-sm sm:text-base font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>Checklist diario de sobres</span>
                </h4>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Comprueba a quién le has enviado hoy su sobre gratis. Pulsa un amigo pendiente para abrir su chat con el menú rápido de regalo.
                </p>
              </div>
              <div className="px-3 py-1.5 chamfer-sm bg-[#F1F5F9] dark:bg-[#1E2738] border border-[#CBD5E1] dark:border-[#334155] font-mono-num text-xs font-bold">
                {sentTodayCount} / {friends.length} hoy
              </div>
            </div>

            {friends.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-md">
                <Gift className="w-8 h-8 mx-auto text-[#94A3B8]" aria-hidden="true" />
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                  Añade amigos en la pestaña <strong>Amigos</strong> para empezar tu checklist diario y encender vuestras llamas de racha.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="daily-gift-checklist">
                {sortedFriendsForChecklist.map((friend) => {
                  const canSend = canSendGiftToFriendToday(giftStreakByFriend, friend.playerId);
                  const streakDays = getDisplayFriendStreak(giftStreakByFriend[friend.playerId]);
                  const tierInfo = resolveStreakFlameTier(streakDays);
                  const rawAvatar = friend.profile.avatar?.card ?? null;
                  const avatarCard =
                    rawAvatar && CARD_MAP[rawAvatar.cardId] && FINISH_MAP[rawAvatar.finishId]
                      ? rawAvatar
                      : null;

                  return (
                    <div
                      key={friend.playerId}
                      data-testid={`gift-checklist-row-${friend.playerId}`}
                      className={`p-3 chamfer-md border transition-all flex items-center justify-between gap-3 ${
                        !canSend
                          ? 'bg-emerald-50/75 dark:bg-emerald-950/25 border-emerald-400/60'
                          : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <ProfileAvatarCrop
                            avatar={friend.profile.avatar?.config ?? null}
                            card={avatarCard}
                            username={friend.profile.username}
                            sizeClass="w-11 h-11"
                            shape="circle"
                            compact
                          />
                          <span
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-[#151B27] ${
                              friend.online ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold truncate">
                            {friend.profile.username}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <StreakFlame days={streakDays} size="sm" />
                            <span className={`font-mono-num text-[10.5px] font-bold truncate ${tierInfo.current.textColorClass}`}>
                              {streakDays}d · {tierInfo.current.shortTag}
                            </span>
                          </div>
                        </div>
                      </div>

                      {!canSend ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 text-[11px] font-bold shrink-0">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Enviado</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiSwitch('select');
                            onOpenGiftChatWithFriend?.(friend);
                          }}
                          data-testid={`gift-checklist-send-chat-${friend.playerId}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-gradient-to-r from-rose-500 to-orange-500 text-white text-[11px] font-bold hover:brightness-110 shadow-sm cursor-pointer shrink-0 transition-transform active:scale-95"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mandar</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ChamferPanel>
        </div>
      )}

      {/* 2. MURO DE HITS */}
      {subTab === 'hits' && (
        <div className="space-y-4">
          <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 chamfer-sm bg-gradient-to-br from-orange-500 to-amber-400 text-white flex items-center justify-center shadow-sm">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="font-display text-sm sm:text-base font-bold leading-tight">
                    Muro de hits
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Pulls míticos, lenticulares y sets completados en tiempo real
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = milestoneText.trim();
                if (!clean) return;
                soundEngine.playCardSnap();
                void onPublishHit('milestone', `${profile.username}: ${clean}`);
                setMilestoneText('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                maxLength={100}
                value={milestoneText}
                onChange={(e) => setMilestoneText(e.target.value)}
                placeholder="Anuncia un logro o una carta épica en el muro..."
                className="flex-1 px-3.5 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] text-xs focus:outline-none focus:border-[#FFE600]"
              />
              <TacticalButton type="submit" variant="hazard" size="sm" disabled={!milestoneText.trim()}>
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Publicar</span>
              </TacticalButton>
            </form>

            {hitsFeed.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-md">
                <Flame className="w-8 h-8 mx-auto text-orange-400/70" aria-hidden="true" />
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                  Aún no hay hits en el muro. ¡Abre sobres o comparte tu primer logro arriba!
                </p>
              </div>
            ) : (
              <div className="space-y-3" data-testid="hits-feed-list">
                {hitsFeed.map((hit) => {
                  const def = hit.cardId ? CARD_MAP[hit.cardId] : null;
                  const fin = hit.finishId ? FINISH_MAP[hit.finishId] : null;
                  const rxMap = hitReactionsByHit[hit.id] ?? {};
                  const myRx = rxMap[profile.playerId] ?? [];
                  const counts: Record<HitReactionId, number> = { clap: 0, fire: 0, envy: 0 };
                  for (const list of Object.values(rxMap)) {
                    for (const r of list) {
                      if (r in counts) counts[r] += 1;
                    }
                  }
                  const isMine = hit.playerId === profile.playerId;

                  return (
                    <div
                      key={hit.id}
                      className="relative overflow-hidden p-3.5 chamfer-md bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] hover:border-[#FFE600]/70 transition-colors flex items-start gap-3.5 shadow-sm"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-1"
                        style={{
                          background: fin?.edgeColor ?? (hit.kind === 'set_complete' ? '#10B981' : '#F59E0B'),
                        }}
                      />
                      {def?.imageUrl ? (
                        <img
                          src={def.imageUrl}
                          alt={def.title}
                          className="w-12 h-16 object-cover rounded-[4px] border border-[#CBD5E1] dark:border-[#334155] shrink-0 shadow"
                          style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center font-display font-bold text-sm shrink-0 shadow">
                          {hit.username.slice(0, 1).toUpperCase()}
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-xs sm:text-sm font-bold flex flex-wrap items-center gap-1.5">
                            <span>{isMine ? 'Tú' : hit.username}</span>
                            {hit.kind === 'set_complete' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[9.5px] font-mono-num">
                                SET COMPLETADO
                              </span>
                            )}
                            {hit.kind === 'pull' && fin && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[9.5px] font-mono-num font-bold border"
                                style={{
                                  borderColor: `${fin.edgeColor}88`,
                                  backgroundColor: `${fin.edgeColor}22`,
                                }}
                              >
                                {fin.name}
                              </span>
                            )}
                          </span>
                          <span className="font-mono-num text-[10px] text-[#94A3B8]">
                            {formatRelativeTime(hit.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#334155] dark:text-[#E2E8F0] leading-relaxed">
                          {hit.headline}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {HIT_REACTIONS.map((rx) => {
                            const active = myRx.includes(rx.id);
                            return (
                              <button
                                key={rx.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiSwitch('select');
                                  void onToggleHitReaction(hit.id, rx.id);
                                }}
                                title={rx.label}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border text-[11px] font-mono-num cursor-pointer transition-all ${
                                  active
                                    ? 'bg-[#FFE600] text-[#111316] border-[#111316] font-bold shadow-sm scale-[1.03]'
                                    : 'bg-[#F1F5F9] dark:bg-[#0F141D] text-[#475569] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#FFE600]'
                                }`}
                              >
                                <span>{rx.emoji}</span>
                                <span>{counts[rx.id]}</span>
                              </button>
                            );
                          })}
                          {isOnline && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefreshingHitId(hit.id);
                                void onLoadHitReactions(hit.id).finally(() =>
                                  setRefreshingHitId((prev) => (prev === hit.id ? null : prev))
                                );
                              }}
                              title="Actualizar reacciones"
                              className="p-1.5 rounded-full text-[#94A3B8] hover:text-[#111316] dark:hover:text-[#FFE600] cursor-pointer"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${refreshingHitId === hit.id ? 'animate-spin' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ChamferPanel>
        </div>
      )}

      {/* 3. VITRINA COOPERATIVA */}
      {subTab === 'coop' && (
        <div className="space-y-4">
          {coopInvites.length > 0 && (
            <div className="space-y-2">
              {coopInvites.map((inv) => (
                <div
                  key={inv.boardId}
                  className="p-3.5 chamfer-md bg-gradient-to-r from-[#1E1B4B] to-[#312E81] border border-[#818CF8] text-white flex flex-wrap items-center justify-between gap-2 shadow-lg"
                >
                  <div className="text-xs">
                    <strong>{inv.fromName}</strong> te invita a la galería cooperativa{' '}
                    <strong className="text-[#FFE600]">«{inv.boardTitle}»</strong> ({inv.boardId}).
                  </div>
                  <div className="flex items-center gap-2">
                    <TacticalButton
                      type="button"
                      variant="hazard"
                      size="sm"
                      onClick={() => {
                        soundEngine.playCardSnap();
                        void onJoinOrRefreshCoopBoard(inv.boardId).then(() => {
                          setSelectedBoardId(inv.boardId);
                        });
                      }}
                    >
                      Unirse
                    </TacticalButton>
                    <button
                      type="button"
                      onClick={() => onDismissCoopInvite(inv.boardId)}
                      className="p-1 text-white/70 hover:text-rose-300 cursor-pointer"
                      aria-label="Descartar invitación"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ChamferPanel variant="light" cut="md" innerClassName="p-4 space-y-2">
              <div className="text-xs font-display font-bold flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
                <span>Crear nueva vitrina compartida</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={38}
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  placeholder="Ej. Muro Legendario..."
                  className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] text-xs"
                />
                <TacticalButton type="button" variant="hazard" size="sm" onClick={() => void handleCreateBoard()}>
                  Crear
                </TacticalButton>
              </div>
            </ChamferPanel>

            <ChamferPanel variant="light" cut="md" innerClassName="p-4 space-y-2">
              <div className="text-xs font-display font-bold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                <span>Unirse por código</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={12}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="COOP-XXXXXX"
                  className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] font-mono-num text-xs uppercase"
                />
                <TacticalButton type="button" variant="primary" size="sm" onClick={() => void handleJoinBoard()}>
                  Unirse
                </TacticalButton>
              </div>
            </ChamferPanel>
          </div>
          {coopFeedback && (
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 px-1">{coopFeedback}</p>
          )}

          {boardList.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {boardList.map((b) => {
                const selected = activeBoard?.boardId === b.boardId;
                return (
                  <button
                    key={b.boardId}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      setSelectedBoardId(b.boardId);
                      setEditingBoardCards(false);
                    }}
                    className={`px-3 py-1.5 chamfer-sm border text-xs font-display font-bold cursor-pointer transition-all ${
                      selected
                        ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-sm'
                        : 'bg-white dark:bg-[#151B27] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#FFE600]'
                    }`}
                  >
                    {b.title} <span className="font-mono-num text-[10px] opacity-70">({b.boardId})</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeBoard ? (
            <ChamferPanel
              variant="dark"
              cut="lg"
              showMarks
              innerClassName="relative overflow-hidden p-4 sm:p-6 space-y-4 bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#1E1B4B]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="min-w-0">
                  <h4 className="font-display text-lg font-bold text-white truncate">
                    {activeBoard.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {Object.values(activeBoard.members).map((m) => (
                      <span
                        key={m.playerId}
                        className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-[10.5px] font-semibold text-white"
                      >
                        {m.playerId === profile.playerId ? 'Tú' : m.username} · {m.cards.length}/{MAX_COOP_CARDS_PER_MEMBER}
                      </span>
                    ))}
                    <span className="text-[10px] font-mono-num text-[#94A3B8]">
                      (máx. {MAX_COOP_MEMBERS} amigos)
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyBoardCode(activeBoard.boardId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 chamfer-sm bg-white/10 hover:bg-white/20 text-white font-mono-num text-[10.5px] font-bold cursor-pointer"
                  >
                    {copiedBoardId === activeBoard.boardId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{activeBoard.boardId}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onJoinOrRefreshCoopBoard(activeBoard.boardId)}
                    title="Actualizar vitrina"
                    className="p-1.5 chamfer-sm bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBoardCards((v) => !v)}
                    className="px-3 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] text-[11px] font-bold cursor-pointer hover:brightness-105"
                  >
                    {editingBoardCards ? 'Listo' : 'Mis cartas'}
                  </button>
                  <button
                    type="button"
                    title="Salir de esta vitrina"
                    onClick={() => {
                      onRemoveCoopBoard(activeBoard.boardId);
                      setSelectedBoardId(null);
                    }}
                    className="p-1.5 chamfer-sm bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {friends.length > 0 && isOnline && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={inviteFriendId || friends[0]?.playerId || ''}
                    onChange={(e) => setInviteFriendId(e.target.value)}
                    className="px-2.5 py-1.5 chamfer-sm bg-[#0A0E15] border border-white/20 text-white text-xs"
                  >
                    {friends.map((f) => (
                      <option key={f.playerId} value={f.playerId}>
                        {f.profile.username} ({f.playerId})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const target = inviteFriendId || friends[0]?.playerId;
                      if (!target) return;
                      void onInviteFriendToCoopBoard(target, activeBoard.boardId, activeBoard.title).then(
                        (ok) => {
                          if (ok) {
                            soundEngine.playCardSnap();
                            setCoopFeedback('Invitación enviada.');
                          }
                        }
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-indigo-500/35 hover:bg-indigo-500/55 border border-indigo-400/50 text-white text-xs font-semibold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Invitar amigo</span>
                  </button>
                </div>
              )}

              {editingBoardCards && (
                <div className="p-3 chamfer-sm bg-[#0A0E15] border border-[#FFE600]/45 space-y-2.5">
                  <CardSearchInput
                    value={coopCardSearch}
                    onChange={setCoopCardSearch}
                    variant="dark"
                    placeholder={`Elige hasta ${MAX_COOP_CARDS_PER_MEMBER} cartas o escribe Serie:...`}
                  />
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-56 overflow-y-auto">
                    {filteredCoopCards.map((c) => {
                      const def = CARD_MAP[c.cardId];
                      const chosen = (activeBoard.members[profile.playerId]?.cards ?? []).some(
                        (x) => x.instanceId === c.instanceId
                      );
                      return (
                        <button
                          key={c.instanceId}
                          type="button"
                          onClick={() => void handleToggleCardInBoard(activeBoard, c)}
                          className={`p-1 chamfer-sm border text-left cursor-pointer transition-colors ${
                            chosen
                              ? 'border-[#FFE600] bg-[#FFE600]/20 text-[#FFE600]'
                              : 'border-white/15 hover:border-white/40 text-white'
                          }`}
                        >
                          <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#151B27]">
                            {def.imageUrl ? (
                              <img
                                src={def.imageUrl}
                                alt={def.title}
                                className="w-full h-full object-cover"
                                style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                                loading="lazy"
                              />
                            ) : null}
                          </div>
                          <div className="text-[9.5px] font-bold truncate mt-1">{def.title}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(() => {
                const wallItems = Object.values(activeBoard.members).flatMap((m) =>
                  m.cards.map((card) => ({ member: m, card }))
                );
                if (wallItems.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-[#94A3B8] border border-dashed border-white/20 chamfer-md">
                      La pared está vacía. Pulsa <strong>«Mis cartas»</strong> para exponer tus joyas e invita a tus amigos.
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {wallItems.map(({ member, card }) => {
                      const def = CARD_MAP[card.cardId];
                      if (!def) return null;
                      return (
                        <div
                          key={`${member.playerId}_${card.instanceId}`}
                          className="flex flex-col items-center gap-2 p-2.5 chamfer-md bg-white/5 border border-white/10"
                        >
                          <div
                            className="w-full max-w-[160px] cursor-pointer"
                            onClick={() => {
                              if (member.playerId === profile.playerId && onInspectCard) {
                                const inst = ownedCards.find((o) => o.instanceId === card.instanceId);
                                if (inst) onInspectCard(inst);
                              }
                            }}
                          >
                            <CollectibleCard
                              card={def}
                              finishId={card.finishId}
                              serial={card.serial}
                              interactiveTilt
                              fluidSize
                              size="sm"
                            />
                          </div>
                          <div className="text-center w-full">
                            <p className="text-[11px] font-display font-bold text-white truncate">
                              {def.title}
                            </p>
                            <p className="text-[9.5px] font-mono-num text-[#FFE600] truncate">
                              {member.playerId === profile.playerId ? 'Tú' : member.username}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </ChamferPanel>
          ) : (
            <div className="py-12 text-center space-y-2 text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-md">
              <Layers className="w-8 h-8 mx-auto text-indigo-400/70" aria-hidden="true" />
              <p>Crea una Vitrina Cooperativa para exponer tus mejores cartas junto a 2–4 amigos con vuestros nombres.</p>
            </div>
          )}
        </div>
      )}

      {/* 4. MISIONES DE AMISTAD */}
      {subTab === 'missions' && (
        <div className="space-y-4">
          <ChamferPanel
            variant="dark"
            cut="md"
            showMarks
            innerClassName="p-4 sm:p-5 space-y-4 border border-rose-400/50 bg-gradient-to-br from-[#211021] via-[#1B1325] to-[#111927]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-500/25 border border-rose-300/50 flex items-center justify-center shrink-0">
                  <Stamp className="w-5 h-5 text-rose-200" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="font-display text-sm sm:text-base font-bold text-white">
                    Sellos de Amistad ({totalSeals})
                  </h4>
                  <p className="text-[11px] text-rose-100/80">
                    Las misiones te otorgan sellos. Estámpalos en <strong>Fusión → Sellado de cartas</strong> para sustituir el acabado de cualquier carta.
                  </p>
                </div>
              </div>
              {onOpenStamping && (
                <TacticalButton
                  type="button"
                  variant="hazard"
                  size="sm"
                  data-testid="friendship-open-stamping-btn"
                  onClick={() => {
                    soundEngine.playCardSnap();
                    onOpenStamping();
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ir a Sellado de cartas</span>
                </TacticalButton>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {FRIENDSHIP_SEALS.map((seal) => {
                const count = Math.max(0, Math.floor(profile.friendshipSeals?.[seal.id] ?? 0));
                const targetFinish = FINISH_MAP[seal.finishId];
                return (
                  <div
                    key={seal.id}
                    className={`p-3 chamfer-sm border flex flex-col justify-between gap-2 transition-colors ${
                      count > 0
                        ? 'bg-white/10 border-white/30'
                        : 'bg-black/25 border-white/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center border border-white/40 shadow-inner shrink-0"
                        style={{
                          background: `radial-gradient(circle at 35% 30%, ${seal.glowHex}, ${seal.waxTo} 42%, ${seal.waxFrom})`,
                        }}
                      >
                        {seal.symbol === 'heart' ? (
                          <Heart className="w-4 h-4 text-white fill-white/90" aria-hidden="true" />
                        ) : seal.symbol === 'star' ? (
                          <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
                        ) : (
                          <Stamp className="w-4 h-4 text-white" aria-hidden="true" />
                        )}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono-num font-bold ${
                          count > 0
                            ? 'bg-[#FFE600] text-[#111316]'
                            : 'bg-white/10 text-white/60'
                        }`}
                      >
                        ×{count}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-xs font-display font-bold text-white leading-tight">
                        {seal.name}
                      </div>
                      <div className="text-[10px] text-white/75 truncate">
                        {targetFinish?.name}
                      </div>
                      <div
                        className="text-[9.5px] font-mono-num font-semibold"
                        style={{ color: seal.glowHex }}
                      >
                        {seal.rarity}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ChamferPanel>

          {(['weekly', 'milestone'] as const).map((scope) => {
            const list = FRIENDSHIP_MISSIONS.filter((m) => m.scope === scope);
            return (
              <ChamferPanel key={scope} variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
                <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2 flex items-center justify-between gap-2">
                  <h4 className="font-display text-sm sm:text-base font-bold flex items-center gap-2">
                    <Trophy
                      className={`w-4 h-4 ${scope === 'weekly' ? 'text-emerald-500' : 'text-amber-500'}`}
                      aria-hidden="true"
                    />
                    <span>{scope === 'weekly' ? 'Misiones semanales' : 'Retos de amistad'}</span>
                  </h4>
                  {scope === 'weekly' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono-num text-[10px] font-bold">
                      {weeklyMissionCounters.weekKey}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {list.map((m) => {
                    const st = getMissionProgress(m, missionContext);
                    const pct = Math.min(100, Math.round((st.progress / m.target) * 100));
                    return (
                      <div
                        key={m.id}
                        className={`p-3.5 chamfer-md border flex flex-col justify-between gap-3 transition-all ${
                          st.claimed
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-400/50'
                            : st.completed
                            ? 'bg-gradient-to-br from-[#FEFCE8] to-[#FEF3C7] dark:from-[#292209] dark:to-[#1F1A06] border-[#EAB308] shadow-md'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="font-display text-xs sm:text-sm font-bold">{m.title}</h5>
                            <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 font-mono-num text-[10px] font-bold shrink-0">
                              {st.progress}/{m.target}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">{m.description}</p>
                          <div className="h-2 w-full rounded-full bg-[#E2E8F0] dark:bg-[#242C3A] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                st.claimed
                                  ? 'bg-emerald-500'
                                  : st.completed
                                  ? 'bg-gradient-to-r from-[#FACC15] to-[#F97316]'
                                  : 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <span className="text-[10.5px] font-semibold text-[#B45309] dark:text-[#FFE600]">
                            {m.reward.label}
                          </span>
                          {st.claimed ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Reclamada
                            </span>
                          ) : st.completed ? (
                            <TacticalButton
                              type="button"
                              variant="hazard"
                              size="sm"
                              data-testid={`claim-mission-${m.id}`}
                              onClick={() => {
                                soundEngine.playRarityChime('Ultra Rara');
                                onClaimMission(m, st.claimKey);
                              }}
                            >
                              Reclamar
                            </TacticalButton>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ChamferPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
