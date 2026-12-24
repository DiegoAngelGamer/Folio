import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Eye,
  HelpCircle,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { CardSearchInput } from './CardSearchInput';
import { useTradeRoom } from '../hooks/useTradeRoom';
import type {
  CollectorState,
  FinishId,
  OwnedCardInstance,
  RarityTier,
  TradeCardSnapshot,
} from '../types/cards';
import { getPinnedInstanceIds } from '../utils/gameLogic';
import type { FriendRecord } from '../utils/socialLogic';
import { soundEngine } from '../utils/soundEngine';
import { formatTradeOfferSummary, MAX_TRADE_TABLE_CARDS } from '../utils/tradeRoomLogic';
import { CollectibleCard } from './CollectibleCard';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import {
  ChamferPanel,
  DiamondPips,
  TacticalButton,
  TacticalOrnamentStrip,
  TacticalSectionHeader,
} from './TacticalUI';

interface TradeCenterProps {
  state: CollectorState;
  balatroUnlocked?: boolean;
  deployedCardIds?: Set<string>;
  friends?: FriendRecord[];
  pendingInviteTarget?: { friend: FriendRecord; nonce: number } | null;
  onPendingInviteConsumed?: () => void;
  pendingJoinRoomCode?: { code: string; nonce: number } | null;
  onPendingJoinConsumed?: () => void;
  onInviteFriendToRoom?: (friend: FriendRecord, roomCode: string) => void;
  onCompleteTradeSwap: (
    givenCards: OwnedCardInstance[],
    receivedCards: OwnedCardInstance[]
  ) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
}

const SELECTOR_FILTERS: Array<
  | 'Todas'
  | RarityTier
  | 'Xenoblade'
  | 'DDLC'
  | 'Ace Attorney'
  | 'Honkai: Star Rail'
  | 'Ado'
  | 'Umamusume'
  | 'BioShock'
  | 'Warframe'
  | 'Fate: UBW'
  | "Hell's Paradise"
  | 'VTubers'
  | 'Pokémon'
  | 'Balatro'
  | 'Matemáticas'
  | 'Prodigioso'
> = [
  'Todas',
  'Xenoblade',
  'DDLC',
  'Ace Attorney',
  'Honkai: Star Rail',
  'Ado',
  'Umamusume',
  'BioShock',
  'Warframe',
  'Fate: UBW',
  "Hell's Paradise",
  'VTubers',
  'Pokémon',
  'Balatro',
  'Matemáticas',
  'Prodigioso',
  'Estándar',
  'Especial',
  'Rara',
  'Ultra Rara',
  'Mítica',
];

function snapshotToOwnedInstance(snap: TradeCardSnapshot): OwnedCardInstance {
  return {
    instanceId: snap.instanceId,
    cardId: snap.cardId,
    finishId: (FINISH_MAP[snap.finishId as FinishId] ? snap.finishId : 'matte') as FinishId,
    serial: snap.serial,
    pulledAt: snap.pulledAt,
  };
}

export function TradeCenter({
  state,
  balatroUnlocked = false,
  deployedCardIds,
  friends = [],
  pendingInviteTarget = null,
  onPendingInviteConsumed,
  pendingJoinRoomCode = null,
  onPendingJoinConsumed,
  onInviteFriendToRoom,
  onCompleteTradeSwap,
  onInspectCard,
  onOpenHelp,
}: TradeCenterProps) {
  const isBalatroUnlocked = balatroUnlocked || Boolean(state.balatroUnlocked);
  const {
    clientId,
    displayName,
    setDisplayName,
    transportMode,
    socketStatus,
    room,
    errorMessage,
    closedNotice,
    clearError,
    createRoom,
    joinRoom,
    syncCardsOnTable,
    setAccepted,
    respondFinalConfirm,
    startNewRound,
    leaveRoom,
  } = useTradeRoom();

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectorFilter, setSelectorFilter] = useState<(typeof SELECTOR_FILTERS)[number]>('Todas');
  const [selectorSearch, setSelectorSearch] = useState('');
  const [invitedFriendIdsInRoom, setInvitedFriendIdsInRoom] = useState<string[]>([]);
  const [completedSwapSummary, setCompletedSwapSummary] = useState<{
    tradeId: string;
    given: OwnedCardInstance[];
    received: OwnedCardInstance[];
  } | null>(null);

  const lastConfirmAudioKeyRef = useRef<string>('');
  const processedTradeIdsRef = useRef<Set<string>>(new Set());
  const awaitingInviteFriendRef = useRef<FriendRecord | null>(null);
  const lastInviteNonceRef = useRef<number>(0);
  const lastJoinNonceRef = useRef<number>(0);

  const onlineFriends = useMemo(() => friends.filter((f) => f.online), [friends]);

  useEffect(() => {
    setInvitedFriendIdsInRoom([]);
  }, [room?.code]);

  // Auto-create room & invite friend when launched from Amigos / FriendProfileModal
  useEffect(() => {
    if (!pendingInviteTarget || pendingInviteTarget.nonce === lastInviteNonceRef.current) {
      return;
    }
    lastInviteNonceRef.current = pendingInviteTarget.nonce;
    const target = pendingInviteTarget.friend;
    onPendingInviteConsumed?.();

    if (room && !room.guest?.connected) {
      onInviteFriendToRoom?.(target, room.code);
      setInvitedFriendIdsInRoom((prev) =>
        prev.includes(target.playerId) ? prev : [...prev, target.playerId]
      );
      return;
    }

    awaitingInviteFriendRef.current = target;
    void createRoom(undefined, { preferP2P: true });
  }, [pendingInviteTarget, room, createRoom, onInviteFriendToRoom, onPendingInviteConsumed]);

  // Once the newly created room is ready, dispatch the live invite to the waiting friend
  useEffect(() => {
    const target = awaitingInviteFriendRef.current;
    if (!target || !room?.code) return;
    awaitingInviteFriendRef.current = null;
    onInviteFriendToRoom?.(target, room.code);
    setInvitedFriendIdsInRoom((prev) =>
      prev.includes(target.playerId) ? prev : [...prev, target.playerId]
    );
  }, [room?.code, onInviteFriendToRoom]);

  // Auto-join room when accepting a live trade invitation notification
  useEffect(() => {
    if (!pendingJoinRoomCode || pendingJoinRoomCode.nonce === lastJoinNonceRef.current) {
      return;
    }
    lastJoinNonceRef.current = pendingJoinRoomCode.nonce;
    const code = pendingJoinRoomCode.code;
    onPendingJoinConsumed?.();
    setJoinCodeInput(code);
    void joinRoom(code, undefined, { preferP2P: true });
  }, [pendingJoinRoomCode, joinRoom, onPendingJoinConsumed]);

  useEffect(() => {
    soundEngine.preloadTradeSounds();
  }, []);

  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const tradableCards = useMemo(
    () =>
      state.cards
        .filter((c) => !lockedIds.has(c.instanceId))
        .sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order),
    [state.cards, lockedIds]
  );

  const tradableMap = useMemo(
    () => new Map(tradableCards.map((c) => [c.instanceId, c])),
    [tradableCards]
  );

  const mySeat = useMemo(() => {
    if (!room) return null;
    if (room.host.clientId === clientId) return 'host';
    if (room.guest?.clientId === clientId) return 'guest';
    return null;
  }, [room, clientId]);

  const myParticipant = useMemo(() => {
    if (!room || !mySeat) return null;
    return mySeat === 'host' ? room.host : room.guest;
  }, [room, mySeat]);

  const rivalParticipant = useMemo(() => {
    if (!room || !mySeat) return null;
    return mySeat === 'host' ? room.guest : room.host;
  }, [room, mySeat]);

  const myTableIds = useMemo(
    () => new Set((myParticipant?.cards ?? []).map((c) => c.instanceId)),
    [myParticipant]
  );

  useEffect(() => {
    if (!room || !myParticipant || room.status === 'completed') return;
    const missing = myParticipant.cards.some((c) => !tradableMap.has(c.instanceId));
    if (missing) {
      const validCards = myParticipant.cards
        .map((c) => tradableMap.get(c.instanceId))
        .filter((c): c is OwnedCardInstance => Boolean(c));
      syncCardsOnTable(validCards);
    }
  }, [room, myParticipant, tradableMap, syncCardsOnTable]);

  useEffect(() => {
    if (!room || room.status !== 'confirming') {
      lastConfirmAudioKeyRef.current = '';
      return;
    }
    const key = `${room.code}:${room.round}:${room.updatedAt}`;
    if (lastConfirmAudioKeyRef.current !== key) {
      lastConfirmAudioKeyRef.current = key;
      soundEngine.playTradeConfirmPrompt();
    }
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'completed' || !room.tradeId || !myParticipant || !rivalParticipant) {
      return;
    }
    if (processedTradeIdsRef.current.has(room.tradeId)) return;
    processedTradeIdsRef.current.add(room.tradeId);

    const givenCards = myParticipant.cards
      .map((snap) => tradableMap.get(snap.instanceId) ?? snapshotToOwnedInstance(snap))
      .filter(Boolean);
    const receivedCards = rivalParticipant.cards.map(snapshotToOwnedInstance);

    soundEngine.playTradeCompleted();
    setCompletedSwapSummary({
      tradeId: room.tradeId,
      given: givenCards,
      received: receivedCards,
    });
    onCompleteTradeSwap(givenCards, receivedCards);
  }, [room, myParticipant, rivalParticipant, tradableMap, onCompleteTradeSwap]);

  useEffect(() => {
    if (!room || room.status !== 'completed') {
      setCompletedSwapSummary(null);
    }
  }, [room]);

  const filteredSelectorCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(selectorSearch);
    const q = parsed.textQuery.toLowerCase();
    return tradableCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
      if (selectorFilter !== 'Todas') {
        if (
          selectorFilter === 'Xenoblade' ||
          selectorFilter === 'DDLC' ||
          selectorFilter === 'Ace Attorney' ||
          selectorFilter === 'Honkai: Star Rail' ||
          selectorFilter === 'Ado' ||
          selectorFilter === 'Umamusume' ||
          selectorFilter === 'BioShock' ||
          selectorFilter === 'Warframe' ||
          selectorFilter === 'Fate: UBW' ||
          selectorFilter === "Hell's Paradise" ||
          selectorFilter === 'VTubers' ||
          selectorFilter === 'Pokémon' ||
          selectorFilter === 'Balatro' ||
          selectorFilter === 'Matemáticas'
        ) {
          if (def.series !== selectorFilter) return false;
        } else if (selectorFilter === 'Prodigioso') {
          if (!def.isProdigious) return false;
        } else if (selectorFilter === 'Especial') {
          if (FINISH_MAP[c.finishId].tier !== 'Especial' && def.series !== 'Especial') {
            return false;
          }
        } else if (FINISH_MAP[c.finishId].tier !== selectorFilter) {
          return false;
        }
      }
      if (q) {
        const fin = FINISH_MAP[c.finishId]?.name.toLowerCase() ?? '';
        const match =
          def.title.toLowerCase().includes(q) ||
          def.series.toLowerCase().includes(q) ||
          fin.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [tradableCards, selectorFilter, selectorSearch]);

  const handleToggleCardOnTable = (card: OwnedCardInstance) => {
    if (!room || !myParticipant || room.status === 'completed') return;
    const current = myParticipant.cards
      .map((snap) => tradableMap.get(snap.instanceId) ?? snapshotToOwnedInstance(snap));
    const alreadyOnTable = current.some((c) => c.instanceId === card.instanceId);

    if (alreadyOnTable) {
      soundEngine.playUiSwitch('toggle');
      syncCardsOnTable(current.filter((c) => c.instanceId !== card.instanceId));
      return;
    }

    if (current.length >= MAX_TRADE_TABLE_CARDS) {
      return;
    }
    soundEngine.playCardSnap(0.9);
    syncCardsOnTable([...current, card]);
  };

  const handleRemoveTableCard = (instanceId: string) => {
    if (!room || !myParticipant || room.status === 'completed') return;
    soundEngine.playUiSwitch('toggle');
    const remaining = myParticipant.cards
      .filter((c) => c.instanceId !== instanceId)
      .map((snap) => tradableMap.get(snap.instanceId) ?? snapshotToOwnedInstance(snap));
    syncCardsOnTable(remaining);
  };

  const handleClearMyTable = () => {
    if (!room || !myParticipant || myParticipant.cards.length === 0 || room.status === 'completed') {
      return;
    }
    soundEngine.playUiSwitch('toggle');
    syncCardsOnTable([]);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const resolveCardTitle = (cardId: string) => CARD_MAP[cardId]?.title ?? cardId;
  const myOfferSummary = formatTradeOfferSummary(myParticipant?.cards ?? [], resolveCardTitle);
  const rivalOfferSummary = formatTradeOfferSummary(rivalParticipant?.cards ?? [], resolveCardTitle);

  const canAcceptNow = Boolean(
    room &&
      room.status !== 'completed' &&
      rivalParticipant?.connected &&
      (myParticipant?.cards.length ?? 0) > 0 &&
      (rivalParticipant?.cards.length ?? 0) > 0
  );

  if (!room || !myParticipant) {
    return (
      <section className="space-y-6" data-testid="trade-lobby">
        <TacticalSectionHeader
          title="Salas de intercambio 1 a 1"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-xs px-3 py-1.5 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
                Máx. {MAX_TRADE_TABLE_CARDS} cartas por mesa · {transportMode === 'p2p' ? 'P2P directo' : 'Tiempo real'}
              </span>
              {onOpenHelp && (
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenHelp}
                  data-testid="help-btn-trade"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ayuda</span>
                </TacticalButton>
              )}
            </div>
          }
        />

        {(closedNotice || errorMessage) && (
          <ChamferPanel
            variant="dark"
            cut="sm"
            innerClassName="px-4 py-3 flex items-center justify-between gap-3 border-l-4 border-[#FFE600]"
          >
            <p className="text-xs text-white" role="alert">
              {errorMessage || closedNotice}
            </p>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-mono-num text-[#FFE600] hover:underline cursor-pointer"
            >
              Cerrar
            </button>
          </ChamferPanel>
        )}

        <ChamferPanel variant="slate" cut="sm" showMarks innerClassName="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <label
                htmlFor="trade-alias-input"
                className="block font-display text-sm font-semibold text-[#111316] dark:text-[#F8FAFC]"
              >
                Nombre visible en mesa
              </label>
              <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                Se muestra a tu compañero de intercambio dentro de la sala privada.
              </p>
            </div>
            <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] w-full sm:w-64">
              <input
                id="trade-alias-input"
                type="text"
                maxLength={28}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Coleccionista"
                data-testid="trade-alias-input"
                className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3 py-2 text-sm text-[#111316] dark:text-[#F1F5F9] focus:outline-none"
              />
            </div>
          </div>
        </ChamferPanel>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChamferPanel variant="dark" cut="lg" showMarks staggerIndex={0} innerClassName="p-6 space-y-5">
            <TacticalOrnamentStrip tone="light" pips={2} totalPips={5} />
            <div className="space-y-2 border-b border-white/10 pb-4">
              <span className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#FFE600]">
                01 · Anfitrión
              </span>
              <h3 className="font-display text-xl font-bold text-white">
                Crear mesa de intercambio privada
              </h3>
              <p className="text-xs text-[#CBD2D9] leading-relaxed">
                Genera un código único de 6 caracteres. Comparte ese código con otro coleccionista para abrir la mesa compartida 1 a 1 en tiempo real.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-[11px]">
              <div className="p-2.5 bg-white/5 border border-white/10">
                <span className="block text-[#FFE600] font-bold">1 vs 1</span>
                <span className="text-[#94A3B8]">En directo</span>
              </div>
              <div className="p-2.5 bg-white/5 border border-white/10">
                <span className="block text-[#FFE600] font-bold">Hasta 5</span>
                <span className="text-[#94A3B8]">Cartas/mesa</span>
              </div>
              <div className="p-2.5 bg-white/5 border border-white/10">
                <span className="block text-[#FFE600] font-bold">360°</span>
                <span className="text-[#94A3B8]">Inspección</span>
              </div>
            </div>

            <TacticalButton
              type="button"
              variant="hazard"
              disabled={socketStatus === 'connecting'}
              onClick={() => void createRoom()}
              data-testid="create-room-btn"
              className="w-full"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>
                {socketStatus === 'connecting' ? 'Abriendo sala...' : 'Crear código de sala'}
              </span>
            </TacticalButton>
          </ChamferPanel>

          <ChamferPanel variant="light" cut="lg" showMarks staggerIndex={1} innerClassName="p-6 space-y-5">
            <TacticalOrnamentStrip tone="dark" pips={3} totalPips={5} />
            <div className="space-y-2 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-4">
              <span className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#525866] dark:text-[#FFE600]">
                02 · Invitado
              </span>
              <h3 className="font-display text-xl font-bold text-[#111316] dark:text-[#F8FAFC]">
                Conectarse a una sala existente
              </h3>
              <p className="text-xs text-[#525866] dark:text-[#9AA3AF] leading-relaxed">
                Introduce el código compartido por el otro coleccionista para sentarte frente a su mesa, inspeccionar sus cartas en 360° y negociar en directo.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void joinRoom(joinCodeInput);
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="join-room-code-input"
                  className="block text-xs font-medium text-[#111316] dark:text-[#E2E8F0]"
                >
                  Código de sala (6 caracteres)
                </label>
                <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] transition-colors">
                  <input
                    id="join-room-code-input"
                    type="text"
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ej. A7K9P2"
                    data-testid="join-room-input"
                    className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3.5 py-2.5 text-base font-mono-num font-bold tracking-[0.18em] uppercase text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280] placeholder:tracking-normal placeholder:font-normal focus:outline-none"
                  />
                </div>
              </div>

              <TacticalButton
                type="submit"
                variant="primary"
                disabled={socketStatus === 'connecting' || joinCodeInput.trim().length < 4}
                data-testid="join-room-btn"
                className="w-full"
              >
                <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                <span>
                  {socketStatus === 'connecting'
                    ? transportMode === 'p2p'
                      ? 'Conectando P2P...'
                      : 'Conectando...'
                    : 'Unirse a la sala'}
                </span>
              </TacticalButton>
            </form>
          </ChamferPanel>
        </div>

        {onlineFriends.length > 0 && onInviteFriendToRoom && (
          <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-[#111316] dark:text-[#F8FAFC]">
                Amigos en línea ({onlineFriends.length})
              </h3>
              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                · Pulsa para abrir una sala e invitarle al instante
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {onlineFriends.map((friend) => {
                const rawAv = friend.profile.avatar?.card ?? null;
                const avCard =
                  rawAv && CARD_MAP[rawAv.cardId] && FINISH_MAP[rawAv.finishId] ? rawAv : null;
                return (
                  <button
                    key={friend.playerId}
                    type="button"
                    disabled={socketStatus === 'connecting'}
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      awaitingInviteFriendRef.current = friend;
                      void createRoom(undefined, { preferP2P: true });
                    }}
                    className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span className="relative shrink-0">
                      <ProfileAvatarCrop
                        avatar={friend.profile.avatar?.config ?? null}
                        card={avCard}
                        username={friend.profile.username}
                        sizeClass="w-8 h-8"
                        shape="circle"
                        compact
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-white dark:border-[#151B27]"
                      />
                    </span>
                    <span className="text-left min-w-0">
                      <span className="block font-display text-xs font-bold truncate max-w-[8.5rem]">
                        {friend.profile.username}
                      </span>
                      <span className="block font-mono-num text-[9px] text-emerald-700 dark:text-[#4ADE80]">
                        Invitar →
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </ChamferPanel>
        )}
      </section>
    );
  }

  const myCards = myParticipant.cards.map((snap) => tradableMap.get(snap.instanceId) ?? snapshotToOwnedInstance(snap));
  const rivalCards = (rivalParticipant?.cards ?? []).map(snapshotToOwnedInstance);
  const partnerConnected = Boolean(rivalParticipant?.connected);

  return (
    <section className="space-y-6" data-testid="trade-room-active">
      <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 bg-[#FFE600] text-[#111316] chamfer-sm flex items-center gap-2.5">
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.1em]">
                SALA
              </span>
              <span
                className="font-mono-num text-lg font-bold tracking-[0.18em]"
                data-testid="trade-room-code"
              >
                {room.code}
              </span>
            </div>

            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyCode(room.code)}
              data-testid="copy-room-code-btn"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
            </TacticalButton>

            <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/15 text-xs font-mono-num">
              <Users className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
              <span className="text-white" data-testid="room-peer-status">
                {partnerConnected
                  ? `2/2 Conectados · ${rivalParticipant?.name}`
                  : '1/2 Esperando rival...'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {socketStatus === 'reconnecting' && (
              <span className="text-xs font-mono-num text-[#FFE600]">Reconectando...</span>
            )}
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-trade-room"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
            <TacticalButton
              type="button"
              variant="danger"
              size="sm"
              onClick={leaveRoom}
              data-testid="leave-room-btn"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salir de la sala</span>
            </TacticalButton>
          </div>
        </div>

        {!partnerConnected && onlineFriends.length > 0 && onInviteFriendToRoom && (
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#94A3B8] mr-1">
              Invitar amigo en línea:
            </span>
            {onlineFriends.map((friend) => {
              const invited = invitedFriendIdsInRoom.includes(friend.playerId);
              const rawAv = friend.profile.avatar?.card ?? null;
              const avCard =
                rawAv && CARD_MAP[rawAv.cardId] && FINISH_MAP[rawAv.finishId] ? rawAv : null;
              return (
                <button
                  key={friend.playerId}
                  type="button"
                  onClick={() => {
                    soundEngine.playCardSnap();
                    onInviteFriendToRoom(friend, room.code);
                    setInvitedFriendIdsInRoom((prev) =>
                      prev.includes(friend.playerId) ? prev : [...prev, friend.playerId]
                    );
                  }}
                  className={`inline-flex items-center gap-2 pl-1 pr-2.5 py-1 chamfer-sm border text-[11px] font-semibold transition-colors cursor-pointer ${
                    invited
                      ? 'bg-[#22C55E]/20 border-[#22C55E]/60 text-[#86EFAC]'
                      : 'bg-white/5 border-white/20 text-white hover:border-[#FFE600]'
                  }`}
                >
                  <span className="relative shrink-0">
                    <ProfileAvatarCrop
                      avatar={friend.profile.avatar?.config ?? null}
                      card={avCard}
                      username={friend.profile.username}
                      sizeClass="w-6 h-6"
                      shape="circle"
                      compact
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#22C55E] border border-[#1D2026]"
                    />
                  </span>
                  <span>{friend.profile.username}</span>
                  <span className="font-mono-num text-[9px] text-[#FFE600]">
                    {invited ? '✓ Enviada' : 'Invitar'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </ChamferPanel>

      {errorMessage && (
        <ChamferPanel
          variant="hazard"
          cut="sm"
          innerClassName="px-4 py-2.5 flex items-center justify-between gap-3"
        >
          <p className="text-xs font-semibold text-[#111316]" role="alert">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={clearError}
            className="text-xs font-mono-num underline cursor-pointer text-[#111316]"
          >
            Ocultar
          </button>
        </ChamferPanel>
      )}

      <ChamferPanel variant="dark" cut="lg" showMarks innerClassName="p-4 sm:p-6 space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 tactical-hatch opacity-30"
        />

        <div className="relative z-10 space-y-5">
          <TacticalOrnamentStrip
            tone="light"
            pips={room.status === 'completed' ? 5 : partnerConnected ? 4 : 2}
            totalPips={5}
          />

          {room.status === 'completed' && completedSwapSummary ? (
            <div
              data-testid="trade-completed-stage"
              className="relative py-6 px-3 sm:px-6 bg-[#101318]/90 border border-[#FFE600]/60 chamfer-md space-y-6 text-center overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border-2 border-[#FFE600] animate-trade-conduit-flash"
              />
              <div className="relative z-10 space-y-1.5">
                <p className="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#FFE600] inline-flex items-center gap-2 justify-center">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Transferencia óptica completada · Ronda {room.round}</span>
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Intercambio ejecutado con éxito
                </h3>
                <p className="text-xs text-[#CBD2D9]">
                  Has recibido {completedSwapSummary.received.length} carta(s) y entregado{' '}
                  {completedSwapSummary.given.length} carta(s). Haz clic en cualquiera para inspeccionarla en 360°.
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-center gap-4">
                {completedSwapSummary.received.map((card, idx) => {
                  const def = CARD_MAP[card.cardId];
                  if (!def) return null;
                  return (
                    <div
                      key={`${card.instanceId}-${idx}`}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="animate-trade-materialize flex flex-col items-center gap-2 p-2.5 bg-white/5 border border-[#FFE600]/45"
                    >
                      <CollectibleCard
                        card={def}
                        finishId={card.finishId}
                        serial={card.serial}
                        pulledAt={card.pulledAt}
                        size="sm"
                        enableWebGL={true}
                        onClick={() => onInspectCard(card)}
                      />
                      <div className="text-center max-w-[128px]">
                        <p className="text-xs font-semibold text-white truncate">{def.title}</p>
                        <p className="text-[10px] font-mono-num text-[#FFE600] truncate">
                          {FINISH_MAP[card.finishId]?.name}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
                {partnerConnected && (
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    onClick={startNewRound}
                    data-testid="trade-new-round-btn"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Otro intercambio en esta sala</span>
                  </TacticalButton>
                )}
                <TacticalButton
                  type="button"
                  variant="outline"
                  onClick={leaveRoom}
                  data-testid="trade-finish-leave-btn"
                >
                  <span>Volver al lobby</span>
                </TacticalButton>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3" data-testid="rival-trade-bay">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 ${
                        partnerConnected
                          ? rivalParticipant?.accepted
                            ? 'bg-[#FFE600]'
                            : 'bg-[#34D399]'
                          : 'bg-[#64748B]'
                      }`}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-base sm:text-lg font-bold text-white">
                      {partnerConnected
                        ? `Mesa de ${rivalParticipant?.name} (${rivalCards.length}/${MAX_TRADE_TABLE_CARDS})`
                        : 'Mesa del rival · Esperando conexión'}
                    </h3>
                  </div>

                  <span
                    data-testid="rival-accept-status"
                    className={`font-mono-num text-[11px] px-2.5 py-1 border ${
                      !partnerConnected
                        ? 'border-white/15 bg-white/5 text-[#94A3B8]'
                        : rivalParticipant?.accepted
                        ? 'border-[#FFE600] bg-[#FFE600] text-[#111316] font-bold'
                        : 'border-white/20 bg-white/5 text-[#CBD2D9]'
                    }`}
                  >
                    {!partnerConnected
                      ? 'SIN RIVAL'
                      : rivalParticipant?.accepted
                      ? 'ACEPTADO'
                      : 'ELIGIENDO'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {Array.from({ length: MAX_TRADE_TABLE_CARDS }).map((_, slotIdx) => {
                    const card = rivalCards[slotIdx];
                    const def = card ? CARD_MAP[card.cardId] : null;
                    return (
                      <div
                        key={`rival-slot-${slotIdx}`}
                        data-testid={`rival-slot-${slotIdx}`}
                        className={`min-h-[210px] p-2.5 border transition-colors flex flex-col items-center justify-center relative ${
                          card && def
                            ? 'border-[#FFE600]/45 bg-[#11141B]/90'
                            : 'border-dashed border-white/15 bg-black/25'
                        }`}
                      >
                        <span className="absolute top-1.5 left-2 font-mono-num text-[10px] text-[#94A3B8]">
                          R0{slotIdx + 1}
                        </span>
                        {card && def ? (
                          <div className="flex flex-col items-center gap-1.5 pt-3 w-full">
                            <CollectibleCard
                              card={def}
                              finishId={card.finishId}
                              serial={card.serial}
                              pulledAt={card.pulledAt}
                              size="sm"
                              onClick={() => onInspectCard(card)}
                            />
                            <p className="text-[11px] font-semibold text-white truncate max-w-full px-1">
                              {def.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => onInspectCard(card)}
                              data-testid={`inspect-rival-card-${slotIdx}`}
                              className="inline-flex items-center gap-1 text-[10px] font-mono-num text-[#FFE600] hover:underline cursor-pointer"
                            >
                              <Eye className="w-3 h-3" aria-hidden="true" />
                              <span>Inspeccionar 360°</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono-num text-[#64748B] text-center">
                            {partnerConnected ? 'Ranura vacía' : 'Esperando'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative py-2.5 px-4 bg-[#101319] border-y border-[#FFE600]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2 overflow-hidden">
                <div className="flex items-center gap-2.5 relative z-10">
                  <ArrowLeftRight className="w-4 h-4 text-[#FFE600] shrink-0" aria-hidden="true" />
                  <p className="text-xs text-[#E2E8F0] font-medium" data-testid="trade-conduit-status">
                    {!partnerConnected
                      ? `Comparte el código ${room.code} para conectar 1 a 1.`
                      : myCards.length === 0 || rivalCards.length === 0
                      ? 'Colocad al menos 1 carta cada uno sobre la mesa. Cualquier cambio reinicia las aceptaciones.'
                      : rivalParticipant?.accepted && !myParticipant.accepted
                      ? `${rivalParticipant.name} ha aceptado. Inspecciona sus cartas y pulsa Aceptar.`
                      : myParticipant.accepted && !rivalParticipant?.accepted
                      ? `Has aceptado. Esperando la aceptación de ${rivalParticipant?.name}.`
                      : 'Ambos tenéis cartas en mesa. Revisa las piezas y pulsa Aceptar cuando estés conforme.'}
                  </p>
                </div>
                <DiamondPips
                  filled={
                    (myParticipant.accepted ? 2 : 0) +
                    (rivalParticipant?.accepted ? 2 : 0) +
                    (partnerConnected ? 1 : 0)
                  }
                  total={5}
                  tone="light"
                />
              </div>

              <div className="space-y-3" data-testid="my-trade-bay">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 ${myParticipant.accepted ? 'bg-[#FFE600]' : 'bg-white'}`}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-base sm:text-lg font-bold text-white">
                      Tu mesa ({myParticipant.name} · {myCards.length}/{MAX_TRADE_TABLE_CARDS})
                    </h3>
                  </div>

                  <span
                    data-testid="my-accept-status"
                    className={`font-mono-num text-[11px] px-2.5 py-1 border ${
                      myParticipant.accepted
                        ? 'border-[#FFE600] bg-[#FFE600] text-[#111316] font-bold'
                        : 'border-white/20 bg-white/5 text-[#CBD2D9]'
                    }`}
                  >
                    {myParticipant.accepted ? 'ACEPTADO' : 'EN MESA'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {Array.from({ length: MAX_TRADE_TABLE_CARDS }).map((_, slotIdx) => {
                    const card = myCards[slotIdx];
                    const def = card ? CARD_MAP[card.cardId] : null;
                    return (
                      <div
                        key={`my-slot-${slotIdx}`}
                        data-testid={`my-slot-${slotIdx}`}
                        className={`min-h-[210px] p-2.5 border transition-colors flex flex-col items-center justify-center relative ${
                          card && def
                            ? 'border-[#FFE600]/65 bg-[#151A24]'
                            : 'border-dashed border-white/20 bg-black/25'
                        }`}
                      >
                        <span className="absolute top-1.5 left-2 font-mono-num text-[10px] text-[#94A3B8]">
                          T0{slotIdx + 1}
                        </span>
                        {card && def && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTableCard(card.instanceId)}
                            aria-label={`Quitar ${def.title} de la mesa`}
                            data-testid={`remove-my-slot-${slotIdx}`}
                            className="absolute top-1.5 right-1.5 w-6 h-6 bg-[#111316] border border-white/30 text-white hover:bg-[#B91C1C] hover:border-[#B91C1C] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {card && def ? (
                          <div className="flex flex-col items-center gap-1.5 pt-3 w-full">
                            <CollectibleCard
                              card={def}
                              finishId={card.finishId}
                              serial={card.serial}
                              pulledAt={card.pulledAt}
                              size="sm"
                              onClick={() => onInspectCard(card)}
                            />
                            <p className="text-[11px] font-semibold text-white truncate max-w-full px-1">
                              {def.title}
                            </p>
                            <span className="text-[10px] font-mono-num text-[#CBD2D9] truncate max-w-full">
                              {FINISH_MAP[card.finishId]?.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono-num text-[#64748B] text-center">
                            Elige abajo
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-[11px] text-[#94A3B8]">
                    Si añades o retiras una carta, la aceptación de ambos lados se reinicia automáticamente.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <TacticalButton
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={myCards.length === 0}
                      onClick={handleClearMyTable}
                      data-testid="clear-my-table-btn"
                    >
                      Vaciar mesa
                    </TacticalButton>
                    <TacticalButton
                      type="button"
                      variant={myParticipant.accepted ? 'hazard' : 'primary'}
                      disabled={!myParticipant.accepted && !canAcceptNow}
                      onClick={() => setAccepted(!myParticipant.accepted)}
                      data-testid="trade-accept-btn"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {myParticipant.accepted ? 'Cancelar aceptación' : 'Aceptar intercambio'}
                      </span>
                    </TacticalButton>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </ChamferPanel>

      {room.status !== 'completed' && (
        <ChamferPanel
          variant="light"
          cut="md"
          showMarks
          innerClassName="p-5 sm:p-6 space-y-5"
          data-testid="trade-collection-selector"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#111316] dark:text-[#F8FAFC]">
                Tu Colección disponible ({filteredSelectorCards.length})
              </h3>
              <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                Selecciona hasta {MAX_TRADE_TABLE_CARDS} cartas físicas para ponerlas en la mesa. Las cartas fijadas en libro, vitrina o expedición no aparecen aquí.
              </p>
            </div>

            <CardSearchInput
              value={selectorSearch}
              onChange={setSelectorSearch}
              variant="default"
              placeholder="Buscar o escribe Serie:..."
              testId="trade-selector-search"
              className="w-full md:w-72 shrink-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SELECTOR_FILTERS.filter((item) => item !== 'Balatro' || isBalatroUnlocked).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSelectorFilter(item)}
                className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  selectorFilter === item
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {filteredSelectorCards.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#525866] dark:text-[#9AA3AF]">
              No hay cartas libres que coincidan con este filtro.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {filteredSelectorCards.map((card) => {
                const def = CARD_MAP[card.cardId];
                if (!def) return null;
                const onTable = myTableIds.has(card.instanceId);
                const limitReached = !onTable && myCards.length >= MAX_TRADE_TABLE_CARDS;
                return (
                  <div
                    key={card.instanceId}
                    data-testid={`selector-card-${card.instanceId}`}
                    className={`p-2.5 border transition-colors flex flex-col items-center gap-2 ${
                      onTable
                        ? 'border-[#FFE600] bg-[#FFE600]/14 dark:bg-[#FFE600]/10 ring-1 ring-[#FFE600]'
                        : limitReached
                        ? 'border-[#DCE1E7] dark:border-[#2E3644] opacity-55'
                        : 'border-[#DCE1E7] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#FFE600]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span
                        className={`font-mono-num text-[10px] px-1.5 py-0.5 ${
                          onTable
                            ? 'bg-[#FFE600] text-[#111316] font-bold'
                            : 'bg-[#E5E9EE] dark:bg-[#232A36] text-[#4B5262] dark:text-[#CBD2D9]'
                        }`}
                      >
                        {onTable ? 'EN MESA' : `#${String(card.serial).padStart(4, '0')}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectCard(card)}
                        aria-label={`Inspeccionar ${def.title} en 360°`}
                        className="text-[10px] font-mono-num text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-[#FFE600] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>360°</span>
                      </button>
                    </div>

                    <CollectibleCard
                      card={def}
                      finishId={card.finishId}
                      serial={card.serial}
                      pulledAt={card.pulledAt}
                      size="md"
                      onClick={() => handleToggleCardOnTable(card)}
                    />

                    <div className="text-center w-full">
                      <p className="text-xs font-medium text-[#111316] dark:text-[#F1F5F9] truncate">
                        {def.title}
                      </p>
                      <p className="text-[11px] text-[#525866] dark:text-[#9AA3AF] truncate">
                        {FINISH_MAP[card.finishId].name}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={limitReached}
                      onClick={() => handleToggleCardOnTable(card)}
                      data-testid={`toggle-table-${card.instanceId}`}
                      className={`chamfer-sm w-full py-1.5 text-xs font-medium cursor-pointer disabled:cursor-not-allowed transition-colors ${
                        onTable
                          ? 'bg-[#111316] text-[#FFE600] hover:bg-[#B91C1C] hover:text-white'
                          : 'bg-[#E5E9EE] dark:bg-[#232A36] text-[#111316] dark:text-[#F1F5F9] hover:bg-[#FFE600] hover:text-[#111316] disabled:opacity-50'
                      }`}
                    >
                      {onTable ? 'Quitar de mesa' : limitReached ? 'Mesa llena (5/5)' : 'Poner en mesa'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </ChamferPanel>
      )}

      {room.status === 'confirming' && rivalParticipant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trade-confirm-heading"
          data-testid="trade-confirm-modal"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            className="w-full max-w-2xl"
            innerClassName="p-6 sm:p-8 space-y-6"
          >
            <TacticalOrnamentStrip tone="light" pips={4} totalPips={5} />

            <div className="space-y-2 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFE600] text-[#111316] font-mono-num text-[11px] font-bold uppercase tracking-[0.1em]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirmación final mutua</span>
              </div>
              <h3
                id="trade-confirm-heading"
                className="font-display text-xl sm:text-2xl font-bold text-white leading-snug"
                data-testid="trade-confirm-question"
              >
                ¿Seguro que quieres cambiar {myOfferSummary} por {rivalOfferSummary}?
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 bg-white/5 border border-white/15 space-y-2">
                <p className="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#94A3B8]">
                  Entregas ({myCards.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {myCards.map((c) => {
                    const def = CARD_MAP[c.cardId];
                    if (!def) return null;
                    return (
                      <div key={c.instanceId} className="flex items-center gap-2 bg-black/30 px-2 py-1 border border-white/10">
                        <span className="text-xs font-medium text-white">{def.title}</span>
                        <span className="text-[10px] font-mono-num text-[#94A3B8]">
                          {FINISH_MAP[c.finishId]?.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 bg-[#FFE600]/8 border border-[#FFE600]/45 space-y-2">
                <p className="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#FFE600]">
                  Recibes de {rivalParticipant.name} ({rivalCards.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {rivalCards.map((c) => {
                    const def = CARD_MAP[c.cardId];
                    if (!def) return null;
                    return (
                      <div key={c.instanceId} className="flex items-center gap-2 bg-black/30 px-2 py-1 border border-[#FFE600]/30">
                        <span className="text-xs font-medium text-white">{def.title}</span>
                        <span className="text-[10px] font-mono-num text-[#FFE600]">
                          {FINISH_MAP[c.finishId]?.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-mono-num">
              <span
                className={`px-2.5 py-1 border ${
                  myParticipant.confirmed
                    ? 'border-[#FFE600] bg-[#FFE600] text-[#111316] font-bold'
                    : 'border-white/20 text-[#CBD2D9]'
                }`}
              >
                Tú: {myParticipant.confirmed ? 'Confirmado' : 'Pendiente'}
              </span>
              <span
                className={`px-2.5 py-1 border ${
                  rivalParticipant.confirmed
                    ? 'border-[#FFE600] bg-[#FFE600] text-[#111316] font-bold'
                    : 'border-white/20 text-[#CBD2D9]'
                }`}
              >
                {rivalParticipant.name}: {rivalParticipant.confirmed ? 'Confirmado' : 'Pendiente'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <TacticalButton
                type="button"
                variant="hazard"
                disabled={myParticipant.confirmed}
                onClick={() => respondFinalConfirm(true)}
                data-testid="trade-final-confirm-btn"
                className="w-full sm:w-auto"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>
                  {myParticipant.confirmed
                    ? `Esperando a ${rivalParticipant.name}...`
                    : 'Sí, confirmar intercambio'}
                </span>
              </TacticalButton>
              <TacticalButton
                type="button"
                variant="outline"
                onClick={() => respondFinalConfirm(false)}
                data-testid="trade-final-cancel-btn"
                className="w-full sm:w-auto"
              >
                <span>Volver y revisar</span>
              </TacticalButton>
            </div>
          </ChamferPanel>
        </div>
      )}
    </section>
  );
}
