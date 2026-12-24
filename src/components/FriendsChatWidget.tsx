import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Gift,
  MessageCircle,
  Plus,
  Search,
  Send,
  SmilePlus,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { CardSearchInput } from './CardSearchInput';
import type { OwnedCardInstance } from '../types/cards';
import type { SocialConnectionStatus } from '../hooks/useSocialPresence';
import {
  CHAT_EXTRA_REACTION_EMOJIS,
  CHAT_QUICK_REACTION_EMOJIS,
  MAX_CHAT_TEXT_LEN,
  formatLastSeenLabel,
  groupMessageReactions,
  type ChatMessagePayload,
  type FriendRecord,
  type PublicProfileSummary,
} from '../utils/socialLogic';
import {
  canSendGiftToFriendToday,
  FRIEND_GIFT_MOTIF_MAP,
  FRIEND_GIFT_MOTIFS,
  FRIEND_GIFT_SERIES_OPTIONS,
  getDisplayFriendStreak,
  MAX_FRIEND_GIFT_NOTE_LEN,
  resolveStreakFlameTier,
  type FriendGiftMotifId,
  type FriendGiftOpenedReceipt,
  type FriendGiftPayload,
  type FriendGiftStreakEntry,
} from '../utils/friendshipHubLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ResilientImage } from './ResilientImage';
import { StreakFlame } from './StreakFlame';

interface ChatPeerEntry {
  playerId: string;
  username: string;
  online: boolean;
  lastSeenAt: number;
  avatarCard: OwnedCardInstance | null;
  avatarConfig: PublicProfileSummary['avatar'];
  friendRecord: FriendRecord | null;
  unreadCount: number;
  lastMessage: ChatMessagePayload | null;
}

interface FriendsChatWidgetProps {
  visible: boolean;
  open: boolean;
  bubbleHidden: boolean;
  activeFriendId: string | null;
  myPlayerId: string;
  socialStatus: SocialConnectionStatus;
  friends: FriendRecord[];
  chatByFriend: Record<string, ChatMessagePayload[]>;
  unreadByFriend: Record<string, number>;
  totalUnread: number;
  ownedCards: OwnedCardInstance[];
  onToggleOpen: () => void;
  onHideBubble: () => void;
  onSelectFriend: (friendId: string | null) => void;
  onSendMessage: (
    friendId: string,
    text: string,
    card?: OwnedCardInstance | null
  ) => Promise<ChatMessagePayload | null>;
  onReactToMessage?: (
    friendId: string,
    messageId: string,
    emoji: string
  ) => Promise<boolean>;
  onOpenFriendProfile?: (friend: FriendRecord) => void;
  onInviteFriendToTrade?: (friend: FriendRecord) => void;
  onOpenFriendsMenu?: () => void;
  onOpenCommunityMenu?: () => void;
  giftStreakByFriend?: Record<string, FriendGiftStreakEntry>;
  onSendFriendGift?: (
    targetCode: string,
    series: string,
    motif: FriendGiftMotifId,
    note: string
  ) => Promise<boolean>;
  openedGiftIds?: string[];
  sentGiftOpenedByGiftId?: Record<string, FriendGiftOpenedReceipt>;
  onOpenFriendGift?: (gift: FriendGiftPayload) => void;
  onViewSentGiftCards?: (gift: FriendGiftPayload, receipt: FriendGiftOpenedReceipt) => void;
  openGiftMenuNonce?: number;
}

function formatMsgTime(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function formatPeerPreview(msg: ChatMessagePayload | null): string {
  if (!msg) return 'Sin mensajes todavía';
  if (msg.gift) {
    const motif = FRIEND_GIFT_MOTIF_MAP[msg.gift.motif] ?? FRIEND_GIFT_MOTIFS[0];
    const seriesLabel = msg.gift.series === 'any' ? 'Sorpresa' : msg.gift.series;
    return `${motif.emoji} Sobre diario · ${seriesLabel}`;
  }
  if (msg.card && msg.text) {
    const title = CARD_MAP[msg.card.cardId]?.title ?? 'Carta';
    return `${msg.text} · [${title}]`;
  }
  if (msg.card) {
    const title = CARD_MAP[msg.card.cardId]?.title ?? 'Carta';
    return `Compartió: ${title}`;
  }
  return msg.text;
}

export function FriendsChatWidget({
  visible,
  open,
  bubbleHidden,
  activeFriendId,
  myPlayerId,
  socialStatus,
  friends,
  chatByFriend,
  unreadByFriend,
  totalUnread,
  ownedCards,
  onToggleOpen,
  onHideBubble,
  onSelectFriend,
  onSendMessage,
  onReactToMessage,
  onOpenFriendProfile,
  onInviteFriendToTrade,
  onOpenFriendsMenu,
  onOpenCommunityMenu,
  giftStreakByFriend,
  onSendFriendGift,
  openedGiftIds = [],
  sentGiftOpenedByGiftId,
  onOpenFriendGift,
  onViewSentGiftCards,
  openGiftMenuNonce = 0,
}: FriendsChatWidgetProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cardSearch, setCardSearch] = useState('');
  const [selectedCard, setSelectedCard] = useState<OwnedCardInstance | null>(null);
  const [giftMenuOpen, setGiftMenuOpen] = useState(false);
  const [giftSeries, setGiftSeries] = useState('any');
  const [giftMotif, setGiftMotif] = useState<FriendGiftMotifId>('corazones');
  const [giftNote, setGiftNote] = useState('');
  const [sendingGift, setSendingGift] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [reactionPickerExpanded, setReactionPickerExpanded] = useState(false);
  const [heartBurst, setHeartBurst] = useState<{ msgId: string; nonce: number } | null>(null);

  const openedGiftSet = useMemo(() => new Set(openedGiftIds), [openedGiftIds]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const heartBurstTimerRef = useRef<number>(0);

  // Build unified peer list from friends + any sender with stored messages
  const peers = useMemo<ChatPeerEntry[]>(() => {
    const map = new Map<string, ChatPeerEntry>();

    for (const f of friends) {
      const history = chatByFriend[f.playerId] ?? [];
      const lastMessage = history.length > 0 ? history[history.length - 1] : null;
      const rawAvatar = f.profile.avatar?.card ?? null;
      const avatarCard =
        rawAvatar && CARD_MAP[rawAvatar.cardId] && FINISH_MAP[rawAvatar.finishId]
          ? rawAvatar
          : null;
      map.set(f.playerId, {
        playerId: f.playerId,
        username: f.profile.username,
        online: f.online,
        lastSeenAt: f.lastSeenAt,
        avatarCard,
        avatarConfig: avatarCard ? f.profile.avatar : null,
        friendRecord: f,
        unreadCount: unreadByFriend[f.playerId] ?? 0,
        lastMessage,
      });
    }

    for (const [peerId, history] of Object.entries(chatByFriend)) {
      if (map.has(peerId) || history.length === 0) continue;
      const lastMessage = history[history.length - 1];
      const latestWithSummary = [...history]
        .reverse()
        .find((m) => m.fromId === peerId && m.senderSummary);
      const summary = latestWithSummary?.senderSummary;
      const rawAvatar = summary?.avatar?.card ?? null;
      const avatarCard =
        rawAvatar && CARD_MAP[rawAvatar.cardId] && FINISH_MAP[rawAvatar.finishId]
          ? rawAvatar
          : null;
      map.set(peerId, {
        playerId: peerId,
        username: summary?.username ?? peerId,
        online: false,
        lastSeenAt: lastMessage.createdAt,
        avatarCard,
        avatarConfig: avatarCard ? summary?.avatar ?? null : null,
        friendRecord: null,
        unreadCount: unreadByFriend[peerId] ?? 0,
        lastMessage,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
      const aTime = a.lastMessage?.createdAt ?? 0;
      const bTime = b.lastMessage?.createdAt ?? 0;
      if (aTime !== bTime) return bTime - aTime;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.username.localeCompare(b.username, 'es');
    });
  }, [friends, chatByFriend, unreadByFriend]);

  const activePeer = useMemo(
    () => (activeFriendId ? peers.find((p) => p.playerId === activeFriendId) ?? null : null),
    [activeFriendId, peers]
  );

  const activeMessages = useMemo(() => {
    const raw = activeFriendId ? chatByFriend[activeFriendId] ?? [] : [];
    if (raw.length <= 1) return raw;
    return [...raw].sort((a, b) => (a.createdAt - b.createdAt) || a.id.localeCompare(b.id));
  }, [activeFriendId, chatByFriend]);

  // Reset picker & error when switching conversations or closing
  useEffect(() => {
    setSendError('');
    setPickerOpen(false);
    setCardSearch('');
    setSelectedCard(null);
    setGiftMenuOpen(false);
    setReactionPickerMsgId(null);
    setReactionPickerExpanded(false);
  }, [activeFriendId, open]);

  // Close emoji reaction picker on outside click or Escape
  useEffect(() => {
    if (!reactionPickerMsgId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-reaction-picker-ui="true"]')) return;
      setReactionPickerMsgId(null);
      setReactionPickerExpanded(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReactionPickerMsgId(null);
        setReactionPickerExpanded(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [reactionPickerMsgId]);

  useEffect(() => {
    return () => {
      if (heartBurstTimerRef.current) window.clearTimeout(heartBurstTimerRef.current);
    };
  }, []);

  // Allow external Checklist button to jump into chat with the gift popover open
  useEffect(() => {
    if (!open || !activeFriendId || openGiftMenuNonce <= 0) return;
    setPickerOpen(false);
    setGiftMenuOpen(true);
  }, [open, activeFriendId, openGiftMenuNonce]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (!open || !activeFriendId) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, activeFriendId, activeMessages.length]);

  useEffect(() => {
    if (pickerOpen) {
      window.setTimeout(() => searchRef.current?.focus(), 30);
    }
  }, [pickerOpen]);

  // Filter collection cards for searchable admire-only picker
  const filteredCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(cardSearch);
    const q = parsed.textQuery.toLowerCase().replace(/^#/, '');
    const results: OwnedCardInstance[] = [];
    for (let i = ownedCards.length - 1; i >= 0; i--) {
      const inst = ownedCards[i];
      const def = CARD_MAP[inst.cardId];
      const fin = FINISH_MAP[inst.finishId];
      if (!def || !fin) continue;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) continue;
      if (q) {
        const serialStr = String(inst.serial);
        const paddedSerial = serialStr.padStart(4, '0');
        const haystack = `${def.title} ${def.series} ${def.subtitle ?? ''} ${fin.name} ${serialStr} ${paddedSerial}`.toLowerCase();
        if (!haystack.includes(q)) continue;
      }
      results.push(inst);
      if (results.length >= 48) break;
    }
    return results;
  }, [ownedCards, cardSearch]);

  if (!visible) return null;
  if (!open && bubbleHidden) return null;

  const isOnlineNetwork = socialStatus === 'online';
  const canSendGiftHere =
    Boolean(activeFriendId) && canSendGiftToFriendToday(giftStreakByFriend, activeFriendId || '');
  const activeFriendStreak = activeFriendId
    ? getDisplayFriendStreak(giftStreakByFriend?.[activeFriendId])
    : 0;
  const activeStreakTier = resolveStreakFlameTier(activeFriendStreak).current;

  const handleSendQuickGift = async () => {
    if (!activeFriendId || !onSendFriendGift || !canSendGiftHere || !isOnlineNetwork || sendingGift) {
      return;
    }
    setSendingGift(true);
    setSendError('');
    try {
      const ok = await onSendFriendGift(activeFriendId, giftSeries, giftMotif, giftNote);
      if (ok) {
        soundEngine.playAlbumPlace();
        setGiftNote('');
        setGiftMenuOpen(false);
      } else {
        setSendError('No se pudo enviar el sobre diario ahora.');
      }
    } finally {
      setSendingGift(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeFriendId || sending) return;
    const cleanText = draft.trim().slice(0, MAX_CHAT_TEXT_LEN);
    if (!cleanText && !selectedCard) return;
    if (!isOnlineNetwork) {
      setSendError('Conectando con la red de amigos. Espera un momento.');
      return;
    }

    setSending(true);
    setSendError('');
    try {
      const sent = await onSendMessage(activeFriendId, cleanText, selectedCard);
      if (!sent) {
        setSendError('No se pudo enviar el mensaje. Revisa tu conexión.');
        return;
      }
      soundEngine.playUiSwitch('select');
      setDraft('');
      setSelectedCard(null);
      setPickerOpen(false);
      inputRef.current?.focus();
    } finally {
      setSending(false);
    }
  };

  const triggerHeartBurst = (msgId: string) => {
    if (heartBurstTimerRef.current) window.clearTimeout(heartBurstTimerRef.current);
    setHeartBurst({ msgId, nonce: Date.now() });
    heartBurstTimerRef.current = window.setTimeout(() => {
      setHeartBurst(null);
      heartBurstTimerRef.current = 0;
    }, 760);
  };

  const handleReactEmoji = (msg: ChatMessagePayload, emoji: string) => {
    if (!activeFriendId || !onReactToMessage) return;
    const currentMine = msg.reactions?.[myPlayerId] ?? '';
    soundEngine.playUiSwitch('select');
    if (emoji === '❤️' && currentMine !== '❤️') {
      triggerHeartBurst(msg.id);
    }
    setReactionPickerMsgId(null);
    setReactionPickerExpanded(false);
    void onReactToMessage(activeFriendId, msg.id, emoji);
  };

  const handleMessageDoubleClick = (msg: ChatMessagePayload) => {
    if (!activeFriendId || !onReactToMessage) return;
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Ignore selection clear failures
    }
    handleReactEmoji(msg, '❤️');
  };

  // Collapsed floating chat bubble (bottom-right, closable)
  if (!open) {
    return (
      <div
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[54] flex items-start"
        data-testid="friends-chat-bubble-wrap"
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiSwitch('tab');
            onToggleOpen();
          }}
          aria-label={
            totalUnread > 0
              ? `Abrir chat de amigos (${totalUnread} sin leer)`
              : 'Abrir chat de amigos'
          }
          data-testid="friends-chat-bubble-btn"
          className="group relative w-14 h-14 rounded-full bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-2 border-[#FFE600] dark:border-[#111316] shadow-[0_12px_30px_rgba(0,0,0,0.42)] hover:scale-105 active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
        >
          <MessageCircle className="w-6 h-6" aria-hidden="true" />
          {/* Network dot */}
          <span
            aria-hidden="true"
            className={`absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#111316] dark:border-[#FFE600] ${
              isOnlineNetwork ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
            }`}
          />
          {/* Unread counter */}
          {totalUnread > 0 && (
            <span
              data-testid="friends-chat-unread-badge"
              className="absolute -top-1 -left-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#E11D48] text-white border-2 border-white dark:border-[#111316] font-mono-num text-[11px] font-bold flex items-center justify-center shadow"
            >
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </button>

        {/* Subtle close/hide button for the bubble */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playUiSwitch('toggle');
            onHideBubble();
          }}
          title="Ocultar burbuja de chat (puedes abrirla desde Amigos)"
          aria-label="Ocultar burbuja de chat"
          data-testid="friends-chat-bubble-close-btn"
          className="absolute -top-2 -right-2 w-7 h-7 sm:w-6 sm:h-6 rounded-full bg-[#FFFFFF] dark:bg-[#1E2532] text-[#334155] dark:text-[#E2E8F0] border border-[#111316] dark:border-[#475569] hover:bg-[#E11D48] hover:text-white hover:border-[#E11D48] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // Expanded floating chat panel
  return (
    <aside
      aria-label="Chat de amigos"
      data-testid="friends-chat-panel"
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 sm:bottom-4 sm:right-4 z-[54] w-[calc(100vw-24px)] sm:w-[378px] h-[min(548px,calc(100dvh-88px-env(safe-area-inset-bottom)))] bg-[#F7F8FA] dark:bg-[#0F141E] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#334155] shadow-[0_24px_64px_rgba(0,0,0,0.52)] chamfer-md flex flex-col overflow-hidden"
    >
      {/* Top accent stripe */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#FFE600] via-[#22C55E] to-[#111316] dark:to-[#334155] shrink-0"
      />

      {/* Header */}
      <header className="shrink-0 px-3 py-2.5 bg-[#111316] text-white flex items-center gap-2 border-b border-white/10">
        {activePeer ? (
          <>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                onSelectFriend(null);
              }}
              aria-label="Volver a la lista de chats"
              className="w-8 h-8 sm:w-7 sm:h-7 chamfer-sm bg-white/10 hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            {activePeer.friendRecord && onOpenFriendProfile ? (
              <button
                type="button"
                data-testid="friends-chat-header-profile-btn"
                title={`Ver perfil de ${activePeer.username}`}
                aria-label={`Ver perfil de ${activePeer.username}`}
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  onOpenFriendProfile(activePeer.friendRecord!);
                }}
                className="group min-w-0 flex-1 flex items-center gap-2 px-1 -mx-1 py-0.5 rounded-sm hover:bg-white/10 transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFE600]"
              >
                <div className="relative shrink-0">
                  <ProfileAvatarCrop
                    avatar={activePeer.avatarConfig?.config ?? null}
                    card={activePeer.avatarCard}
                    username={activePeer.username}
                    sizeClass="w-8 h-8"
                    className="group-hover:border-[#FFE600] transition-colors"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111316] ${
                      activePeer.online ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-bold leading-tight truncate group-hover:text-[#FFE600] transition-colors">
                    {activePeer.username}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] leading-tight truncate ${
                      activePeer.online ? 'text-[#86EFAC]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {formatLastSeenLabel(activePeer.online, activePeer.lastSeenAt)}
                  </div>
                </div>
              </button>
            ) : (
              <div className="min-w-0 flex-1 flex items-center gap-2">
                <div className="relative shrink-0">
                  <ProfileAvatarCrop
                    avatar={activePeer.avatarConfig?.config ?? null}
                    card={activePeer.avatarCard}
                    username={activePeer.username}
                    sizeClass="w-8 h-8"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111316] ${
                      activePeer.online ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-bold leading-tight truncate">
                    {activePeer.username}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] leading-tight truncate ${
                      activePeer.online ? 'text-[#86EFAC]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {formatLastSeenLabel(activePeer.online, activePeer.lastSeenAt)}
                  </div>
                </div>
              </div>
            )}

            {onOpenCommunityMenu ? (
              <button
                type="button"
                data-testid="friends-chat-header-streak"
                title={`Racha: ${activeFriendStreak} día${activeFriendStreak === 1 ? '' : 's'} · ${activeStreakTier.name} · Ir a Comunidad`}
                aria-label={`Racha de ${activeFriendStreak} día${activeFriendStreak === 1 ? '' : 's'} (${activeStreakTier.name}). Ir a Comunidad`}
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  onOpenCommunityMenu();
                }}
                className="inline-flex items-center gap-1 pr-1 shrink-0 select-none cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFE600] rounded-sm"
              >
                <StreakFlame days={activeFriendStreak} size="sm" />
                <span
                  className="font-mono-num text-sm font-extrabold tabular-nums leading-none"
                  style={{
                    color: activeFriendStreak > 0 ? activeStreakTier.secondaryColor : '#94A3B8',
                    textShadow:
                      activeFriendStreak > 0 ? `0 0 10px ${activeStreakTier.glowRgba}` : undefined,
                  }}
                >
                  {activeFriendStreak}
                </span>
              </button>
            ) : (
              <span
                data-testid="friends-chat-header-streak"
                title={`Racha: ${activeFriendStreak} día${activeFriendStreak === 1 ? '' : 's'} · ${activeStreakTier.name}`}
                aria-label={`Racha de ${activeFriendStreak} día${activeFriendStreak === 1 ? '' : 's'} (${activeStreakTier.name})`}
                className="inline-flex items-center gap-1 pr-1 shrink-0 select-none"
              >
                <StreakFlame days={activeFriendStreak} size="sm" />
                <span
                  className="font-mono-num text-sm font-extrabold tabular-nums leading-none"
                  style={{
                    color: activeFriendStreak > 0 ? activeStreakTier.secondaryColor : '#94A3B8',
                    textShadow:
                      activeFriendStreak > 0 ? `0 0 10px ${activeStreakTier.glowRgba}` : undefined,
                  }}
                >
                  {activeFriendStreak}
                </span>
              </span>
            )}
            {activePeer.friendRecord && onInviteFriendToTrade && (
              <button
                type="button"
                title={
                  activePeer.online
                    ? 'Invitar a intercambio'
                    : 'Solo puedes invitar si está en línea'
                }
                aria-label={`Invitar a intercambio a ${activePeer.username}`}
                disabled={!activePeer.online}
                onClick={() => {
                  soundEngine.playUiSwitch('select');
                  onInviteFriendToTrade(activePeer.friendRecord!);
                }}
                className={`w-7 h-7 chamfer-sm flex items-center justify-center transition-colors shrink-0 ${
                  activePeer.online
                    ? 'bg-[#FFE600] text-[#111316] hover:brightness-105 cursor-pointer'
                    : 'bg-white/5 text-[#64748B] cursor-not-allowed'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isOnlineNetwork ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold leading-tight truncate">
                Chat de amigos
              </div>
              <div className="font-mono-num text-[10px] text-[#94A3B8] leading-tight truncate">
                {isOnlineNetwork
                  ? 'Red activa · Cartas solo para admirar'
                  : 'Conectando a la red de amigos…'}
              </div>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playUiSwitch('tab');
            onToggleOpen();
          }}
          title="Minimizar a burbuja"
          aria-label="Minimizar chat"
          data-testid="friends-chat-minimize-btn"
          className="w-7 h-7 chamfer-sm bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <span className="block w-3 h-0.5 bg-white" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiSwitch('toggle');
            onHideBubble();
          }}
          title="Cerrar chat"
          aria-label="Cerrar chat"
          data-testid="friends-chat-close-btn"
          className="w-7 h-7 chamfer-sm bg-white/10 hover:bg-[#E11D48] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {/* Body */}
      {!activePeer ? (
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2.5 space-y-1.5">
          {peers.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-8 gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E2E8F0] dark:bg-[#1A2232] flex items-center justify-center text-[#64748B]">
                <User className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold">Sin amigos añadidos aún</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  Agrega a alguien usando su clave <span className="font-mono-num">FL-XXXX-XXXX</span> en el menú de Amigos para chatear y mostrar cartas.
                </p>
              </div>
              {onOpenFriendsMenu && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('select');
                    onOpenFriendsMenu();
                  }}
                  className="px-3.5 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] text-xs font-bold hover:brightness-105 cursor-pointer"
                >
                  Ir a Amigos
                </button>
              )}
            </div>
          ) : (
            peers.map((peer) => (
              <button
                key={peer.playerId}
                type="button"
                onClick={() => {
                  soundEngine.playUiSwitch('select');
                  onSelectFriend(peer.playerId);
                }}
                data-testid={`friends-chat-peer-${peer.playerId}`}
                className="w-full text-left p-2.5 chamfer-sm bg-white dark:bg-[#151C29] border border-[#DCE2EA] dark:border-[#242E40] hover:border-[#111316] dark:hover:border-[#FFE600] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <div className="relative shrink-0">
                  <ProfileAvatarCrop
                    avatar={peer.avatarConfig?.config ?? null}
                    card={peer.avatarCard}
                    username={peer.username}
                    sizeClass="w-10 h-10"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#151C29] ${
                      peer.online ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold truncate">
                      {peer.username}
                    </span>
                    {peer.lastMessage && (
                      <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                        {formatMsgTime(peer.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                      {formatPeerPreview(peer.lastMessage)}
                    </span>
                    {peer.unreadCount > 0 && (
                      <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#E11D48] text-white font-mono-num text-[10px] font-bold flex items-center justify-center shrink-0">
                        {peer.unreadCount > 99 ? '99+' : peer.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="relative flex-1 min-h-0 flex flex-col">
          {/* Messages */}
          <div
            className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-3 space-y-2.5"
            data-testid="friends-chat-messages"
          >
            {activeMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-5 py-6 gap-2 text-[#64748B] dark:text-[#94A3B8]">
                <MessageCircle className="w-8 h-8 opacity-45" aria-hidden="true" />
                <p className="text-xs leading-relaxed">
                  Envía un saludo a <span className="font-semibold text-[#111316] dark:text-white">{activePeer.username}</span> o comparte una carta de tu colección para admirarla juntos.
                </p>
                <p className="text-[10px] font-mono-num opacity-80">
                  Las cartas enviadas por chat son solo vista previa y no se transfieren.
                </p>
                <p className="text-[10px] font-mono-num opacity-70">
                  Doble clic en un mensaje para reaccionar con ❤️
                </p>
              </div>
            ) : (
              activeMessages.map((msg, idx) => {
                const isMine = msg.fromId === myPlayerId;
                const cardDef = msg.card ? CARD_MAP[msg.card.cardId] : null;
                const finishSpec = msg.card ? FINISH_MAP[msg.card.finishId] : null;
                const validCard = msg.card && cardDef && finishSpec ? msg.card : null;
                const enableLiveCardShader = idx >= activeMessages.length - 6;
                const groupedReactions = groupMessageReactions(msg.reactions, myPlayerId);
                const myReaction = msg.reactions?.[myPlayerId] ?? '';
                const isPickerOpen = reactionPickerMsgId === msg.id;
                const openPickerBelow = idx === 0;
                const showHeartBurst = heartBurst?.msgId === msg.id;

                const reactionTriggerBtn = onReactToMessage ? (
                  <div
                    className={`relative shrink-0 flex items-center ${isPickerOpen ? 'z-30' : 'z-10'}`}
                    data-reaction-picker-ui="true"
                  >
                    <button
                      type="button"
                      aria-label="Reaccionar con emoji"
                      title="Reaccionar con emoji (doble clic para ❤️)"
                      data-testid={`chat-react-trigger-${msg.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playUiSwitch('select');
                        setReactionPickerExpanded(false);
                        setReactionPickerMsgId((prev) => (prev === msg.id ? null : msg.id));
                      }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                        isPickerOpen
                          ? 'opacity-100 bg-[#FFE600] text-[#111316] border-[#111316] scale-105'
                          : 'opacity-45 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-white/95 dark:bg-[#1B2434] text-[#475569] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#334155] hover:border-[#111316] dark:hover:border-[#FFE600] hover:text-[#111316] dark:hover:text-[#FFE600]'
                      }`}
                    >
                      <SmilePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    {isPickerOpen && (
                      <div
                        data-testid={`chat-react-picker-${msg.id}`}
                        className={`absolute ${
                          openPickerBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                        } ${
                          isMine ? 'left-0' : 'right-0'
                        } z-30 p-1.5 chamfer-sm bg-[#111316] border border-[#FFE600]/80 shadow-[0_12px_32px_rgba(0,0,0,0.55)] min-w-[238px]`}
                      >
                        <div className="flex items-center justify-between gap-0.5">
                          {CHAT_QUICK_REACTION_EMOJIS.map((emoji) => {
                            const active = myReaction === emoji;
                            return (
                              <button
                                key={emoji}
                                type="button"
                                data-testid={`chat-react-option-${msg.id}-${emoji}`}
                                aria-label={`Reaccionar con ${emoji}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReactEmoji(msg, emoji);
                                }}
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-[15px] leading-none transition-transform hover:scale-125 cursor-pointer ${
                                  active
                                    ? 'bg-[#FFE600]/25 ring-1 ring-[#FFE600]'
                                    : 'hover:bg-white/10'
                                }`}
                              >
                                {emoji}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            aria-label="Más emojis"
                            data-testid={`chat-react-more-${msg.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.playUiSwitch('select');
                              setReactionPickerExpanded((prev) => !prev);
                            }}
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[#CBD5E1] hover:text-[#FFE600] hover:bg-white/10 transition-transform cursor-pointer ${
                              reactionPickerExpanded ? 'rotate-45 text-[#FFE600]' : ''
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {reactionPickerExpanded && (
                          <div className="mt-1.5 pt-1.5 border-t border-white/10 grid grid-cols-8 gap-0.5">
                            {CHAT_EXTRA_REACTION_EMOJIS.map((emoji) => {
                              const active = myReaction === emoji;
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  data-testid={`chat-react-option-${msg.id}-${emoji}`}
                                  aria-label={`Reaccionar con ${emoji}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleReactEmoji(msg, emoji);
                                  }}
                                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[15px] leading-none transition-transform hover:scale-125 cursor-pointer ${
                                    active
                                      ? 'bg-[#FFE600]/25 ring-1 ring-[#FFE600]'
                                      : 'hover:bg-white/10'
                                  }`}
                                >
                                  {emoji}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : null;

                const reactionPills =
                  groupedReactions.length > 0 ? (
                    <div
                      data-testid={`chat-reactions-${msg.id}`}
                      className={`relative z-10 -mt-1.5 flex flex-wrap gap-1 px-1 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {groupedReactions.map((entry) => (
                        <button
                          key={entry.emoji}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReactEmoji(msg, entry.emoji);
                          }}
                          title={entry.mine ? 'Quitar tu reacción' : `Reaccionar con ${entry.emoji}`}
                          className={`animate-chat-reaction-pill-in inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[11px] leading-none shadow-sm cursor-pointer transition-transform hover:scale-110 active:scale-95 ${
                            entry.mine
                              ? 'bg-[#FEF08A] dark:bg-[#2F280A] border-[#111316] dark:border-[#FFE600] text-[#111316] dark:text-[#FFE600] font-bold'
                              : 'bg-white dark:bg-[#1E2738] border-[#CBD5E1] dark:border-[#334155] text-[#334155] dark:text-[#E2E8F0]'
                          }`}
                        >
                          <span className="leading-none">{entry.emoji}</span>
                          {entry.count > 1 && (
                            <span className="font-mono-num text-[9.5px] font-bold tabular-nums">
                              {entry.count}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : null;

                const heartBurstOverlay = showHeartBurst ? (
                  <span
                    key={heartBurst.nonce}
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute left-1/2 top-1/2 z-30 text-4xl drop-shadow-[0_4px_12px_rgba(225,29,72,0.6)] animate-chat-heart-pop"
                  >
                    ❤️
                  </span>
                ) : null;

                if (msg.gift) {
                  const gift = msg.gift;
                  const motif = FRIEND_GIFT_MOTIF_MAP[gift.motif] ?? FRIEND_GIFT_MOTIFS[0];
                  const isOpened = openedGiftSet.has(gift.id);
                  const openedReceipt = isMine ? sentGiftOpenedByGiftId?.[gift.id] ?? null : null;
                  const canOpenHere = !isMine && !isOpened && Boolean(onOpenFriendGift);
                  const canInspectSentPulls = Boolean(
                    isMine && openedReceipt && openedReceipt.cards.length > 0 && onViewSentGiftCards
                  );
                  const isGiftCardInteractive = canOpenHere || canInspectSentPulls;
                  const seriesLabel = gift.series === 'any' ? 'Sorpresa (todas)' : gift.series;

                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`flex items-center gap-1.5 max-w-full ${
                          isMine ? 'flex-row' : 'flex-row-reverse'
                        }`}
                      >
                        {reactionTriggerBtn}
                        <div
                          className="relative"
                          data-testid={`chat-msg-bubble-${msg.id}`}
                          onDoubleClick={() => handleMessageDoubleClick(msg)}
                          title="Doble clic para reaccionar con ❤️"
                        >
                          <button
                            type="button"
                            disabled={!isGiftCardInteractive}
                            data-testid={`chat-gift-card-${gift.id}`}
                            onClick={() => {
                              if (canOpenHere && onOpenFriendGift) {
                                soundEngine.playCardSnap();
                                onOpenFriendGift(gift);
                                return;
                              }
                              if (canInspectSentPulls && openedReceipt && onViewSentGiftCards) {
                                soundEngine.playCardSnap();
                                onViewSentGiftCards(gift, openedReceipt);
                              }
                            }}
                            style={{
                              background: isOpened && !isMine ? undefined : motif.gradientCss,
                              borderColor: isOpened && !isMine ? undefined : motif.borderHex,
                            }}
                            className={`relative ${
                              openedReceipt ? 'w-[264px]' : 'w-[228px]'
                            } max-w-[84vw] overflow-hidden chamfer-md border-2 p-3 text-left transition-all ${
                              isOpened && !isMine
                                ? 'bg-slate-200/80 dark:bg-[#161C28] border-[#CBD5E1] dark:border-[#334155] text-[#475569] dark:text-[#94A3B8] opacity-85 cursor-default'
                                : canOpenHere
                                ? 'text-white shadow-[0_10px_28px_rgba(0,0,0,0.42)] hover:scale-[1.03] hover:brightness-110 active:scale-[0.98] cursor-pointer ring-2 ring-[#FFE600]/65'
                                : canInspectSentPulls
                                ? 'text-white shadow-[0_10px_28px_rgba(0,0,0,0.4)] hover:brightness-105 active:scale-[0.99] cursor-pointer ring-1 ring-[#FFE600]/55'
                                : 'text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] cursor-default'
                            }`}
                          >
                            <div className="relative z-10 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 chamfer-sm font-mono-num text-[9px] font-extrabold uppercase tracking-wider ${
                                    isOpened && !isMine
                                      ? 'bg-black/10 dark:bg-white/10'
                                      : 'bg-black/45 text-[#FFE600] border border-white/20'
                                  }`}
                                >
                                  <Gift className="w-2.5 h-2.5" aria-hidden="true" />
                                  <span>Sobre diario · 3 cartas</span>
                                </span>
                                <span className="text-lg leading-none select-none" aria-hidden="true">
                                  {motif.emoji}
                                </span>
                              </div>

                              <div className="space-y-0.5">
                                <div className="font-display text-sm font-bold leading-tight drop-shadow">
                                  {isMine
                                    ? `Sobre para ${activePeer.username}`
                                    : `Regalo de ${gift.fromName}`}
                                </div>
                                <div
                                  className={`text-[11px] font-semibold ${
                                    isOpened && !isMine ? 'opacity-80' : 'text-white/90'
                                  }`}
                                >
                                  {motif.label} · {seriesLabel}
                                </div>
                              </div>

                              {gift.note && (
                                <p
                                  className={`text-[10.5px] italic leading-snug px-2 py-1 chamfer-sm ${
                                    isOpened && !isMine
                                      ? 'bg-black/5 dark:bg-white/5'
                                      : 'bg-black/30 text-white/95 border border-white/15'
                                  }`}
                                >
                                  «{gift.note}»
                                </p>
                              )}

                              {openedReceipt && (
                                <div
                                  data-testid={`chat-gift-opened-cards-${gift.id}`}
                                  className="p-2 chamfer-sm bg-black/45 border border-white/20 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#F8FAFC]">
                                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                                      <Sparkles className="w-3 h-3 text-[#FFE600] shrink-0" aria-hidden="true" />
                                      <span className="truncate">
                                        Lo que le salió a {openedReceipt.openerName || activePeer.username}
                                      </span>
                                    </span>
                                    <span className="font-mono-num text-[9.5px] text-[#FFE600] whitespace-nowrap shrink-0">
                                      Ver todo
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {openedReceipt.cards.slice(0, 3).map((inst) => {
                                      const pulledDef = CARD_MAP[inst.cardId];
                                      const pulledFinish = FINISH_MAP[inst.finishId];
                                      if (!pulledDef) return null;
                                      return (
                                        <div key={inst.instanceId} className="min-w-0 flex flex-col gap-1">
                                          <div className="pointer-events-none select-none w-full">
                                            <CollectibleCard
                                              card={pulledDef}
                                              finishId={inst.finishId}
                                              serial={inst.serial}
                                              enableWebGL={false}
                                              fluidSize
                                              size="sm"
                                            />
                                          </div>
                                          <div className="min-w-0 leading-tight text-center">
                                            <div className="text-[9.5px] font-semibold text-white truncate">
                                              {pulledDef.title}
                                            </div>
                                            <div className="font-mono-num text-[8.5px] text-[#CBD5E1] truncate">
                                              {pulledFinish?.name ?? inst.finishId}
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="pt-0.5 flex items-center justify-between gap-2">
                                {isMine ? (
                                  openedReceipt ? (
                                    <span className="w-full inline-flex items-center justify-between gap-1.5 px-2.5 py-1 chamfer-sm bg-black/50 border border-[#FFE600]/45 text-[10px] font-mono-num font-bold text-[#FFE600]">
                                      <span>Abierto</span>
                                      <span className="text-white/90">Pulsa para ampliar</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm bg-black/40 border border-white/25 text-[10px] font-mono-num font-bold text-white/95">
                                      <Sparkles className="w-3 h-3 text-[#FFE600]" aria-hidden="true" />
                                      <span>Enviado</span>
                                    </span>
                                  )
                                ) : isOpened ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm bg-emerald-500/20 border border-emerald-500/40 text-[10px] font-mono-num font-bold text-emerald-700 dark:text-emerald-300">
                                    <span>Abierto</span>
                                  </span>
                                ) : (
                                  <span className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] font-display text-xs font-bold shadow">
                                    <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>¡Pulsa para abrir!</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {!isOpened && !isMine && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-white/18 blur-md"
                              />
                            )}
                          </button>
                          {heartBurstOverlay}
                        </div>
                      </div>
                      {reactionPills}
                      <span className="mt-0.5 px-1 font-mono-num text-[9.5px] text-[#64748B] dark:text-[#94A3B8]">
                        {formatMsgTime(msg.createdAt)}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`flex items-center gap-1.5 max-w-[94%] ${
                        isMine ? 'flex-row justify-end' : 'flex-row-reverse justify-end'
                      }`}
                    >
                      {reactionTriggerBtn}
                      <div
                        data-testid={`chat-msg-bubble-${msg.id}`}
                        onDoubleClick={() => handleMessageDoubleClick(msg)}
                        title="Doble clic para reaccionar con ❤️"
                        className={`relative select-text cursor-pointer chamfer-sm px-3 py-2 space-y-2 border transition-transform active:scale-[0.985] ${
                          isMine
                            ? 'bg-[#111316] text-white border-[#111316] dark:bg-[#FFE600] dark:text-[#111316] dark:border-[#FFE600]'
                            : 'bg-white text-[#111316] border-[#DCE2EA] dark:bg-[#172030] dark:text-[#F1F5F9] dark:border-[#2B374D]'
                        }`}
                      >
                        {validCard && cardDef && finishSpec && (
                          <div className="flex flex-col items-center gap-1.5 pt-0.5">
                            <div className="w-[152px] select-none" data-testid="chat-admire-card">
                              <CollectibleCard
                                card={cardDef}
                                finishId={validCard.finishId}
                                serial={validCard.serial}
                                interactiveTilt
                                enableWebGL={enableLiveCardShader}
                                resolutionScale={0.75}
                                fluidSize
                                size="sm"
                              />
                            </div>
                            <div className="w-full text-center">
                              <div className="font-display text-xs font-bold leading-tight truncate">
                                {cardDef.title}
                              </div>
                              <div
                                className={`font-mono-num text-[9.5px] leading-tight mt-0.5 ${
                                  isMine
                                    ? 'text-[#FFE600] dark:text-[#334155]'
                                    : 'text-[#64748B] dark:text-[#94A3B8]'
                                }`}
                              >
                                {finishSpec.name} · #{String(validCard.serial).padStart(4, '0')}
                              </div>
                              <div
                                className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 chamfer-sm text-[9px] font-mono-num uppercase tracking-wide ${
                                  isMine
                                    ? 'bg-white/10 text-[#CBD5E1] dark:bg-black/10 dark:text-[#111316]'
                                    : 'bg-[#F1F5F9] text-[#475569] dark:bg-white/10 dark:text-[#CBD5E1]'
                                }`}
                              >
                                <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                                <span>Solo para admirar</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {msg.text && (
                          <p className="text-[13px] leading-snug break-words whitespace-pre-wrap">
                            {msg.text}
                          </p>
                        )}
                        {heartBurstOverlay}
                      </div>
                    </div>
                    {reactionPills}
                    <span className="mt-0.5 px-1 font-mono-num text-[9.5px] text-[#64748B] dark:text-[#94A3B8]">
                      {formatMsgTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Searchable Card Picker Overlay */}
          {pickerOpen && (
            <div
              data-testid="friends-chat-card-picker"
              className="absolute inset-x-0 bottom-0 max-h-[82%] bg-white dark:bg-[#121826] border-t-2 border-[#111316] dark:border-[#FFE600] shadow-[0_-16px_40px_rgba(0,0,0,0.35)] flex flex-col z-10"
            >
              <div className="px-3 py-2 border-b border-[#DCE2EA] dark:border-[#242E40] flex items-center justify-between gap-2 bg-[#F7F8FA] dark:bg-[#0D121D]">
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold">
                    Mostrar carta de tu colección
                  </div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                    Solo para admirar · No se transfiere (usa Intercambio)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  aria-label="Cerrar selector de cartas"
                  className="w-6 h-6 chamfer-sm hover:bg-[#E2E8F0] dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="px-3 py-2 border-b border-[#E2E8F0] dark:border-[#20293B]">
                <CardSearchInput
                  inputRef={searchRef}
                  value={cardSearch}
                  onChange={setCardSearch}
                  variant="compact"
                  placeholder="Buscar por nombre, acabado, #serie o Serie:..."
                  testId="friends-chat-card-search"
                />
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2 space-y-1">
                {filteredCards.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    No se encontraron cartas con esa búsqueda.
                  </p>
                ) : (
                  filteredCards.map((inst) => {
                    const def = CARD_MAP[inst.cardId];
                    const fin = FINISH_MAP[inst.finishId];
                    if (!def || !fin) return null;
                    const isPicked = selectedCard?.instanceId === inst.instanceId;
                    return (
                      <button
                        key={inst.instanceId}
                        type="button"
                        onClick={() => {
                          soundEngine.playCardSnap();
                          setSelectedCard(inst);
                          setPickerOpen(false);
                          inputRef.current?.focus();
                        }}
                        data-testid={`friends-chat-pick-${inst.instanceId}`}
                        className={`w-full text-left p-1.5 chamfer-sm border flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-[#FFE600]/20 border-[#111316] dark:border-[#FFE600]'
                            : 'bg-[#F8FAFC] dark:bg-[#161E2E] border-transparent hover:border-[#94A3B8] dark:hover:border-[#FFE600]/60'
                        }`}
                      >
                        <div
                          className="w-9 h-12 rounded-[3px] overflow-hidden shrink-0 border border-[#CBD5E1] dark:border-[#334155] bg-[#1E293B]"
                          style={{ borderColor: fin.edgeColor }}
                        >
                          {def.imageUrl ? (
                            <ResilientImage
                              src={def.imageUrl}
                              alt={def.title}
                              quality="preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-[8px] font-mono-num text-white/70"
                              style={{ backgroundColor: fin.edgeColor }}
                            >
                              {def.setNumber}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-xs font-bold truncate">
                            {def.title}
                          </div>
                          <div className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {def.series} · {fin.name}
                          </div>
                        </div>
                        <span className="font-mono-num text-[10px] font-semibold text-[#475569] dark:text-[#CBD5E1] shrink-0 pr-1">
                          #{String(inst.serial).padStart(4, '0')}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Attached Card Preview Strip */}
          {selectedCard && CARD_MAP[selectedCard.cardId] && FINISH_MAP[selectedCard.finishId] && (
            <div className="shrink-0 px-3 py-1.5 bg-[#FEF9C3] dark:bg-[#29240C] border-t border-[#EAB308]/60 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#A16207] dark:text-[#FACC15] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate text-[#111316] dark:text-[#FEF08A]">
                    {CARD_MAP[selectedCard.cardId].title} · {FINISH_MAP[selectedCard.finishId].name}
                  </div>
                  <div className="text-[9.5px] font-mono-num text-[#854D0E] dark:text-[#FDE047]/80">
                    #{String(selectedCard.serial).padStart(4, '0')} · Solo para admirar (no se transfiere)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Quitar carta adjunta"
                className="w-5 h-5 chamfer-sm hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {sendError && (
            <div className="shrink-0 px-3 py-1 bg-rose-600/15 text-rose-700 dark:text-rose-300 text-[11px] font-medium border-t border-rose-500/30">
              {sendError}
            </div>
          )}

          {/* Floating Quick Daily Friend Gift Popover */}
          {giftMenuOpen && onSendFriendGift && (
            <div
              data-testid="friends-chat-gift-popover"
              className="absolute inset-x-0 bottom-0 bg-white dark:bg-[#121826] border-t-2 border-rose-500 shadow-[0_-18px_48px_rgba(0,0,0,0.45)] flex flex-col z-20"
            >
              <div className="px-3 py-2 bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 leading-tight">
                    <div className="font-display text-xs font-bold truncate">
                      Sobre diario gratis · {activePeer.username}
                    </div>
                    <div className="text-[10px] text-white/90 truncate">
                      3 cartas gratis (no gasta las tuyas)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StreakFlame days={activeFriendStreak} size="sm" />
                  <button
                    type="button"
                    onClick={() => setGiftMenuOpen(false)}
                    aria-label="Cerrar menú de sobre"
                    className="w-6 h-6 chamfer-sm bg-black/25 hover:bg-black/45 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2.5">
                {!canSendGiftHere ? (
                  <div className="py-3 px-3 chamfer-sm bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-400/60 text-xs text-emerald-700 dark:text-emerald-300 font-semibold text-center">
                    Ya enviaste hoy el sobre diario a {activePeer.username} · ¡Racha de {activeFriendStreak}d!
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block font-mono-num text-[9.5px] uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1">
                        Serie
                      </label>
                      <select
                        value={giftSeries}
                        onChange={(e) => setGiftSeries(e.target.value)}
                        className="w-full px-2.5 py-1.5 chamfer-sm bg-[#F1F5F9] dark:bg-[#1B2436] border border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold"
                      >
                        {FRIEND_GIFT_SERIES_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono-num text-[9.5px] uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1">
                        Motivo
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {FRIEND_GIFT_MOTIFS.map((m) => {
                          const active = giftMotif === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('select');
                                setGiftMotif(m.id);
                              }}
                              style={{ background: m.gradientCss }}
                              className={`px-1.5 py-1.5 chamfer-sm border-2 text-white text-[10px] font-bold drop-shadow cursor-pointer transition-transform truncate ${
                                active ? 'border-[#FFE600] scale-[1.03]' : 'border-transparent opacity-80 hover:opacity-100'
                              }`}
                            >
                              {m.emoji} {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={MAX_FRIEND_GIFT_NOTE_LEN}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Recado opcional (ej. ¡Suerte con la lenticular!)"
                      className="w-full px-2.5 py-1.5 text-xs chamfer-sm bg-[#F1F5F9] dark:bg-[#1B2436] border border-[#CBD5E1] dark:border-[#334155]"
                    />

                    <button
                      type="button"
                      disabled={!isOnlineNetwork || sendingGift}
                      onClick={() => void handleSendQuickGift()}
                      data-testid="friends-chat-send-gift-btn"
                      className="w-full py-2 chamfer-sm bg-gradient-to-r from-rose-500 to-orange-500 text-white font-display text-xs font-bold hover:brightness-110 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow"
                    >
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {sendingGift
                          ? 'Enviando sobre...'
                          : isOnlineNetwork
                          ? 'Enviar sobre gratis ahora'
                          : 'Esperando conexión...'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="shrink-0 p-2 bg-white dark:bg-[#111723] border-t border-[#DCE2EA] dark:border-[#242E40] flex items-center gap-1.5"
          >
            {onSendFriendGift && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setPickerOpen(false);
                  setGiftMenuOpen((prev) => !prev);
                }}
                title={canSendGiftHere ? 'Enviar sobre diario gratis' : 'Sobre diario enviado hoy'}
                aria-label="Enviar sobre diario"
                data-testid="friends-chat-gift-toggle-btn"
                className={`relative h-9 w-9 chamfer-sm border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  giftMenuOpen
                    ? 'bg-rose-500 text-white border-rose-600'
                    : canSendGiftHere
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-400/60 hover:bg-rose-500 hover:text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#1C2434] text-[#94A3B8] border-[#CBD5E1] dark:border-[#334155]'
                }`}
              >
                <Gift className="w-4 h-4" aria-hidden="true" />
                {canSendGiftHere && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-orange-500 border border-white dark:border-[#111723]"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setGiftMenuOpen(false);
                setPickerOpen((prev) => !prev);
              }}
              title="Compartir carta de tu colección (solo para admirar)"
              aria-label="Adjuntar carta de tu colección"
              data-testid="friends-chat-attach-card-btn"
              className={`h-9 px-2.5 chamfer-sm border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                pickerOpen || selectedCard
                  ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                  : 'bg-[#F1F5F9] dark:bg-[#1C2434] text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#334155] hover:border-[#111316] dark:hover:border-[#FFE600]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xs:inline">Carta</span>
            </button>

            <input
              ref={inputRef}
              type="text"
              value={draft}
              maxLength={MAX_CHAT_TEXT_LEN}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                isOnlineNetwork ? 'Escribe un mensaje...' : 'Esperando conexión...'
              }
              data-testid="friends-chat-input"
              className="flex-1 min-w-0 h-9 px-2.5 text-xs chamfer-sm bg-[#F1F5F9] dark:bg-[#1A2232] border border-[#CBD5E1] dark:border-[#334155] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
            />

            <button
              type="submit"
              disabled={sending || (!draft.trim() && !selectedCard)}
              aria-label="Enviar mensaje"
              data-testid="friends-chat-send-btn"
              className={`w-9 h-9 chamfer-sm flex items-center justify-center transition-colors shrink-0 ${
                !sending && (draft.trim() || selectedCard)
                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] hover:brightness-110 cursor-pointer'
                  : 'bg-[#E2E8F0] dark:bg-[#1E2532] text-[#94A3B8] cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
