import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ACHIEVEMENTS, BOOK_SERIES, CARD_MAP, WILDCARD_CARD, XENOBLADE_CARDS } from './data/catalog';
import { FINISH_MAP } from './data/finishes';
import { auth, googleProvider, testConnection } from './firebase';
import {
  cancelCloudTrade,
  claimCloudTrade,
  completeCloudTrade,
  createCloudTrade,
  loadLocalState,
  loadLocalTrades,
  lookupCloudTrade,
  persistCloudAddedCards,
  persistCloudDeletedCards,
  persistCloudProfileUpdate,
  saveLocalState,
  saveLocalTrades,
  subscribeUserTrades,
  syncOrLoadCloudProfile,
} from './services/storageService';
import type {
  CollectorState,
  FinishId,
  OwnedCardInstance,
  PackSpec,
  PackTokenDrop,
  TradeOffer,
} from './types/cards';
import {
  BOOK_CATEGORY_REWARDS,
  BOOK_SERIES_REWARDS,
  evaluateBookCompletionRewards,
} from './utils/bookLogic';
import {
  computeCollectionStats,
  evaluateNewAchievements,
  generateTradeCode,
  getDailyRewardStatus,
  getLocalDateKey,
  getUnclaimedAchievements,
  rollPack,
} from './utils/gameLogic';
import { soundEngine } from './utils/soundEngine';
import { AlbumAndShowcase } from './components/AlbumAndShowcase';
import { CardInspectorModal } from './components/CardInspectorModal';
import { CardSvgFilters } from './components/CardSvgFilters';
import { CollectibleCard } from './components/CollectibleCard';
import { CollectionHub } from './components/CollectionHub';
import { DuplicateMarket } from './components/DuplicateMarket';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PackOpeningStage } from './components/PackOpeningStage';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalOrnamentStrip } from './components/TacticalUI';
import { TradeCenter } from './components/TradeCenter';

type NavSection = 'packs' | 'collection' | 'album' | 'market' | 'trade';

export default function App() {
  const [entered, setEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [activeNav, setActiveNav] = useState<NavSection>('packs');
  const [collectionTabKey, setCollectionTabKey] = useState<'cards' | 'wildcard' | 'stats'>('cards');
  const [muted, setMuted] = useState(false);

  const [state, setState] = useState<CollectorState>(() => loadLocalState());
  const [localTrades, setLocalTrades] = useState<TradeOffer[]>(() => loadLocalTrades());
  const [cloudTrades, setCloudTrades] = useState<TradeOffer[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [achievementToast, setAchievementToast] = useState<{
    id: string;
    title: string;
    rewardCoins: number;
    extraCount: number;
  } | null>(null);

  const [inspectingCard, setInspectingCard] = useState<OwnedCardInstance | null>(null);
  const [wildcardOpen, setWildcardOpen] = useState(false);
  const [wildcardFinish, setWildcardFinish] = useState<FinishId>('lenticular');
  const [pendingHiddenRefund, setPendingHiddenRefund] = useState(0);

  const prevClaimedBookRef = useRef<string[]>(state.claimedBookRewards);
  const skipNextBookToastRef = useRef(false);
  const prevUnlockedAchRef = useRef<string[]>(state.unlockedAchievements);
  const skipNextAchToastRef = useRef(false);
  const achToastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 3400);
  }, []);

  // Sync body state attribute
  useEffect(() => {
    document.body.dataset.state = entered ? 'playing' : 'title';
  }, [entered]);

  // Title Enter/Space keyboard shortcut
  useEffect(() => {
    if (entered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setEntered(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entered]);

  // Startup Firestore connection check + Auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const synced = await syncOrLoadCloudProfile(
            firebaseUser.uid,
            firebaseUser.displayName || 'Coleccionista',
            loadLocalState()
          );
          skipNextBookToastRef.current = true;
          skipNextAchToastRef.current = true;
          setState(synced);
          saveLocalState(synced);
        } catch {
          // Handled via ErrorBoundary or structured log
        }
      }
    });
    return unsub;
  }, []);

  // Live trade subscription when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setCloudTrades([]);
      return;
    }
    const unsub = subscribeUserTrades(user.uid, (items) => {
      setCloudTrades(items);
    });
    return unsub;
  }, [authReady, user]);

  // Persist state locally and sync to Firestore when signed in
  const commitState = useCallback(
    (updater: (prev: CollectorState) => CollectorState, addedCards?: OwnedCardInstance[], removedIds?: string[]) => {
      setState((prev) => {
        const draft = updater(prev);
        const bookEval = evaluateBookCompletionRewards(
          BOOK_SERIES,
          draft.cards,
          draft.albumSlots,
          draft.claimedBookRewards
        );

        const withBookRewards: CollectorState =
          bookEval.newlyClaimedKeys.length > 0
            ? {
                ...draft,
                coins: draft.coins + bookEval.totalCoins,
                claimedBookRewards: [...draft.claimedBookRewards, ...bookEval.newlyClaimedKeys],
              }
            : draft;

        const newlyUnlocked = evaluateNewAchievements(withBookRewards);
        const next: CollectorState =
          newlyUnlocked.length > 0
            ? {
                ...withBookRewards,
                unlockedAchievements: [...withBookRewards.unlockedAchievements, ...newlyUnlocked],
              }
            : withBookRewards;

        saveLocalState(next);

        if (user) {
          void persistCloudProfileUpdate(user.uid, user.displayName || 'Coleccionista', next);
          if (addedCards && addedCards.length > 0) {
            void persistCloudAddedCards(user.uid, addedCards);
          }
          if (removedIds && removedIds.length > 0) {
            void persistCloudDeletedCards(user.uid, removedIds);
          }
        }
        return next;
      });
    },
    [user]
  );

  // Trigger audio/toast side effects cleanly outside React state updaters
  useEffect(() => {
    const prevKeys = new Set(prevClaimedBookRef.current);
    const current = state.claimedBookRewards;
    prevClaimedBookRef.current = current;

    if (skipNextBookToastRef.current) {
      skipNextBookToastRef.current = false;
      return;
    }

    const addedKeys = current.filter((k) => !prevKeys.has(k));
    if (addedKeys.length === 0) return;

    let totalCoins = 0;
    const seriesTitles: string[] = [];
    const categoryTitles: string[] = [];

    for (const key of addedKeys) {
      if (key.startsWith('series:')) {
        const seriesId = key.slice('series:'.length);
        totalCoins += BOOK_SERIES_REWARDS[seriesId] ?? 0;
        const spec = BOOK_SERIES.find((s) => s.id === seriesId);
        if (spec) seriesTitles.push(spec.title);
      } else if (key.startsWith('cat:')) {
        const categoryId = key.slice('cat:'.length);
        totalCoins += BOOK_CATEGORY_REWARDS[categoryId] ?? 0;
        for (const spec of BOOK_SERIES) {
          const cat = spec.categories.find((c) => c.id === categoryId);
          if (cat) {
            categoryTitles.push(cat.title);
            break;
          }
        }
      }
    }

    soundEngine.playRarityChime(seriesTitles.length > 0 ? 'Mítica' : 'Ultra Rara');
    if (seriesTitles.length > 0) {
      showToast(`¡Serie completada (${seriesTitles[0]})! +${totalCoins} monedas`);
    } else if (categoryTitles.length > 0) {
      showToast(`¡Sección completada (${categoryTitles.join(', ')})! +${totalCoins} monedas`);
    }
  }, [state.claimedBookRewards, showToast]);

  // Catch-up check if user enters with already completed sections/series from earlier saves
  useEffect(() => {
    const check = evaluateBookCompletionRewards(
      BOOK_SERIES,
      state.cards,
      state.albumSlots,
      state.claimedBookRewards
    );
    if (check.newlyClaimedKeys.length > 0) {
      commitState((prev) => prev);
    }
  }, [state.cards, state.albumSlots, state.claimedBookRewards, commitState]);

  // Achievement unlock notification toast
  useEffect(() => {
    const prevSet = new Set(prevUnlockedAchRef.current);
    const current = state.unlockedAchievements;
    prevUnlockedAchRef.current = current;

    if (skipNextAchToastRef.current) {
      skipNextAchToastRef.current = false;
      return;
    }

    const newlyUnlockedIds = current.filter((id) => !prevSet.has(id));
    if (newlyUnlockedIds.length === 0) return;

    const defs = newlyUnlockedIds
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is (typeof ACHIEVEMENTS)[number] => Boolean(a));
    if (defs.length === 0) return;

    const totalReward = defs.reduce((sum, a) => sum + a.rewardCoins, 0);
    soundEngine.playRarityChime('Rara');
    clearTimeout(achToastTimerRef.current);
    setAchievementToast({
      id: defs[0].id,
      title: defs[0].title,
      rewardCoins: totalReward,
      extraCount: Math.max(0, defs.length - 1),
    });
    achToastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 5200);
  }, [state.unlockedAchievements]);

  useEffect(() => {
    return () => clearTimeout(achToastTimerRef.current);
  }, []);

  const stats = useMemo(() => computeCollectionStats(state.cards), [state.cards]);
  const unclaimedAchievementIds = useMemo(() => getUnclaimedAchievements(state), [state]);
  const ownedCardIds = useMemo(() => new Set(state.cards.map((c) => c.cardId)), [state.cards]);
  const displayedCoins = Math.max(0, state.coins - pendingHiddenRefund);

  const finalizePendingToken = useCallback(() => {
    if (pendingHiddenRefund <= 0) return;
    setPendingHiddenRefund(0);
    commitState((prev) => ({
      ...prev,
      tokensFound: (prev.tokensFound ?? 0) + 1,
    }));
  }, [pendingHiddenRefund, commitState]);

  useEffect(() => {
    if (activeNav !== 'packs' && pendingHiddenRefund > 0) {
      finalizePendingToken();
    }
  }, [activeNav, pendingHiddenRefund, finalizePendingToken]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Sesión conectada con Firebase');
    } catch {
      showToast('No se pudo completar el inicio de sesión');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Sesión cerrada · Modo local activo');
  };

  const handlePackOpened = (
    pack: PackSpec,
    rolledCards: OwnedCardInstance[],
    tokenDrop: PackTokenDrop | null
  ) => {
    if (tokenDrop) {
      setPendingHiddenRefund(tokenDrop.refundCoins);
    } else {
      setPendingHiddenRefund(0);
    }
    const netCoinDelta = -pack.cost + (tokenDrop ? tokenDrop.refundCoins : 0);
    commitState(
      (prev) => ({
        ...prev,
        coins: Math.max(0, prev.coins + netCoinDelta),
        packsOpened: prev.packsOpened + 1,
        cards: [...prev.cards, ...rolledCards],
      }),
      rolledCards
    );
  };

  const handleTokenRevealed = useCallback(
    (token: PackTokenDrop) => {
      soundEngine.playRarityChime('Mítica');
      setPendingHiddenRefund(0);
      commitState((prev) => ({
        ...prev,
        tokensFound: (prev.tokensFound ?? 0) + 1,
      }));
      showToast(`Pirate Shop Access [ T O K E N ]: +${token.refundCoins} monedas devueltas`);
    },
    [commitState, showToast]
  );

  const handleWildcardFinishTested = useCallback(
    (fid: FinishId) => {
      commitState((prev) => {
        const tested = prev.wildcardFinishesTested ?? [];
        if (prev.inspectedWildcard && tested.includes(fid)) return prev;
        return {
          ...prev,
          inspectedWildcard: true,
          wildcardFinishesTested: tested.includes(fid) ? tested : [...tested, fid],
        };
      });
    },
    [commitState]
  );

  const handleClaimDaily = () => {
    const status = getDailyRewardStatus(state.lastDailyClaim, state.dailyStreak);
    if (!status.canClaim) return;
    const bonusCards = status.reward.bonusPack
      ? rollPack(status.nextStreak % 7 === 0 ? 'aegis' : status.nextStreak % 7 === 6 ? 'collector' : 'standard')
      : [];

    soundEngine.playRarityChime(bonusCards.length > 0 ? 'Ultra Rara' : 'Especial');
    const today = getLocalDateKey();
    commitState(
      (prev) => ({
        ...prev,
        coins: prev.coins + status.reward.coins,
        dailyStreak: status.nextStreak,
        lastDailyClaim: today,
        packsOpened: prev.packsOpened + (bonusCards.length > 0 ? 1 : 0),
        cards: [...prev.cards, ...bonusCards],
      }),
      bonusCards
    );
    showToast(`Recompensa diaria reclamada: ${status.reward.label}`);
  };

  const handleSellDuplicates = (instanceIds: string[], totalCoins: number) => {
    const idSet = new Set(instanceIds);
    soundEngine.playCardSnap();
    commitState(
      (prev) => ({
        ...prev,
        coins: prev.coins + totalCoins,
        duplicatesSold: prev.duplicatesSold + instanceIds.length,
        cards: prev.cards.filter((c) => !idSet.has(c.instanceId)),
      }),
      undefined,
      instanceIds
    );
    showToast(`Vendidas ${instanceIds.length} cartas por ${totalCoins} monedas`);
  };

  const handleClaimAchievement = (achievementId: string) => {
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!def || state.claimedAchievements.includes(achievementId)) return;
    soundEngine.playRarityChime('Rara');
    commitState((prev) => ({
      ...prev,
      coins: prev.coins + def.rewardCoins,
      claimedAchievements: [...prev.claimedAchievements, achievementId],
    }));
    showToast(`Logro reclamado: +${def.rewardCoins} monedas`);
  };

  const handleCreateTrade = async (offeredCard: OwnedCardInstance, desiredNote: string): Promise<TradeOffer> => {
    if (user) {
      const offer = await createCloudTrade(
        user.uid,
        user.displayName || 'Coleccionista',
        offeredCard,
        desiredNote
      );
      commitState(
        (prev) => ({
          ...prev,
          cards: prev.cards.filter((c) => c.instanceId !== offeredCard.instanceId),
        }),
        undefined,
        [offeredCard.instanceId]
      );
      return offer;
    }

    const code = generateTradeCode();
    const offer: TradeOffer = {
      code,
      creatorId: 'local_collector',
      creatorName: 'Tú (Local)',
      offeredCard,
      desiredNote,
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const nextTrades = [offer, ...localTrades];
    setLocalTrades(nextTrades);
    saveLocalTrades(nextTrades);
    commitState((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.instanceId !== offeredCard.instanceId),
    }));
    return offer;
  };

  const handleLookupTrade = async (code: string): Promise<TradeOffer | null> => {
    if (user) {
      return lookupCloudTrade(code);
    }
    const clean = code.trim().toUpperCase();
    return localTrades.find((t) => t.code === clean) ?? null;
  };

  const handleAcceptTrade = async (trade: TradeOffer, responderCard: OwnedCardInstance) => {
    const receivedCard: OwnedCardInstance = {
      instanceId: trade.offeredCard.instanceId,
      cardId: trade.offeredCard.cardId,
      finishId: trade.offeredCard.finishId as FinishId,
      serial: trade.offeredCard.serial,
      pulledAt: trade.offeredCard.pulledAt,
    };

    if (user && !trade.isLocalDemo) {
      await completeCloudTrade(
        trade.code,
        user.uid,
        user.displayName || 'Coleccionista',
        responderCard
      );
      commitState(
        (prev) => ({
          ...prev,
          tradesCompleted: prev.tradesCompleted + 1,
          cards: [...prev.cards.filter((c) => c.instanceId !== responderCard.instanceId), receivedCard],
        }),
        [receivedCard],
        [responderCard.instanceId]
      );
    } else {
      const updated = localTrades.map((t) =>
        t.code === trade.code
          ? {
              ...t,
              status: 'claimed' as const,
              responderId: 'local_collector',
              responderName: 'Tú (Local)',
              responderCard,
            }
          : t
      );
      setLocalTrades(updated);
      saveLocalTrades(updated);
      commitState((prev) => ({
        ...prev,
        tradesCompleted: prev.tradesCompleted + 1,
        cards: [...prev.cards.filter((c) => c.instanceId !== responderCard.instanceId), receivedCard],
      }));
    }

    soundEngine.playRarityChime('Ultra Rara');
    showToast(`Intercambio completado: recibiste ${CARD_MAP[receivedCard.cardId]?.title ?? receivedCard.cardId}`);
  };

  const handleCancelTrade = async (trade: TradeOffer) => {
    const restoredCard: OwnedCardInstance = {
      instanceId: trade.offeredCard.instanceId,
      cardId: trade.offeredCard.cardId,
      finishId: trade.offeredCard.finishId as FinishId,
      serial: trade.offeredCard.serial,
      pulledAt: trade.offeredCard.pulledAt,
    };
    if (user && !trade.isLocalDemo) {
      await cancelCloudTrade(trade.code);
      commitState(
        (prev) => ({
          ...prev,
          cards: [...prev.cards, restoredCard],
        }),
        [restoredCard]
      );
    } else {
      const updated = localTrades.map((t) =>
        t.code === trade.code ? { ...t, status: 'cancelled' as const } : t
      );
      setLocalTrades(updated);
      saveLocalTrades(updated);
      commitState((prev) => ({
        ...prev,
        cards: [...prev.cards, restoredCard],
      }));
    }
    showToast('Intercambio cancelado y carta devuelta a tu colección');
  };

  const handleClaimTrade = async (trade: TradeOffer) => {
    if (!trade.responderCard) return;
    const received: OwnedCardInstance = {
      instanceId: trade.responderCard.instanceId,
      cardId: trade.responderCard.cardId,
      finishId: trade.responderCard.finishId as FinishId,
      serial: trade.responderCard.serial,
      pulledAt: trade.responderCard.pulledAt,
    };
    if (user && !trade.isLocalDemo) {
      await claimCloudTrade(trade.code);
      commitState(
        (prev) => ({
          ...prev,
          tradesCompleted: prev.tradesCompleted + 1,
          cards: [...prev.cards, received],
        }),
        [received]
      );
    }
    soundEngine.playRarityChime('Ultra Rara');
    showToast(`Carta recibida: ${CARD_MAP[received.cardId]?.title ?? received.cardId}`);
  };

  const openWildcardInspector = (finishId: FinishId = 'lenticular') => {
    setWildcardFinish(finishId);
    setInspectingCard(null);
    setWildcardOpen(true);
  };

  // TITLE STAGE (Architectural Blueprint Canvas + Diagonal Accent Wedge)
  if (!entered) {
    return (
      <ErrorBoundary>
        <CardSvgFilters />
        <main className="relative min-h-screen tactical-blueprint-bg text-[#111316] flex flex-col justify-between overflow-hidden">
          {/* Signature Diagonal Industrial Yellow Wedge on Desktop Right */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-y-0 right-0 w-[42%] bg-[#FFE600] chamfer-wedge-right pointer-events-none"
          >
            <div className="absolute inset-0 tactical-hatch opacity-45" />
            <span className="absolute right-8 bottom-8 font-display text-[84px] leading-none font-bold tracking-tighter text-[#111316]/12 select-none [writing-mode:vertical-rl]">
              FOLIO ARCHIVO
            </span>
          </div>

          {/* Crisp Top Tactical Registration Strip */}
          <div className="relative z-10 w-full border-b border-[#CBD2D9] bg-white/85">
            <div className="max-w-6xl mx-auto px-6 sm:px-10 h-11 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 shrink-0" aria-hidden="true">
                <span className="w-2.5 h-2.5 bg-[#FFE600] border border-[#111316]" />
                <span className="w-2.5 h-2.5 bg-[#111316]" />
                <span className="w-6 h-[2px] bg-[#111316]/35" />
              </div>
              <div className="flex-1 h-2 tactical-hatch" aria-hidden="true" />
              <div className="flex items-center gap-3 shrink-0" aria-hidden="true">
                <span className="hidden sm:block w-28 h-3 tactical-ruler" />
                <span className="font-mono-num text-[10px] text-[#111316]/45 select-none">+</span>
                <DiamondPips filled={5} total={5} tone="dark" />
              </div>
            </div>
          </div>

          {/* Hero Split Content */}
          <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-10 md:px-12">
            <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              <div className="lg:col-span-6 space-y-6">
                {/* Inline SVG Architectural Emblem */}
                <div className="animate-tactical-enter" style={{ '--stagger-i': 0 } as React.CSSProperties}>
                  <svg viewBox="0 0 186 44" className="w-44 h-10" aria-label="Folio">
                    <rect x="2" y="5" width="22" height="32" fill="#FFE600" stroke="#111316" strokeWidth="2" />
                    <rect x="9" y="10" width="22" height="32" fill="#FFFFFF" stroke="#111316" strokeWidth="2" />
                    <text
                      x="44"
                      y="30"
                      fill="#111316"
                      fontFamily="Archivo, sans-serif"
                      fontWeight="700"
                      fontSize="26"
                      letterSpacing="-0.03em"
                    >
                      Folio
                    </text>
                  </svg>
                </div>

                <h1
                  className="animate-tactical-enter font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#111316] leading-[1.06]"
                  style={{ textWrap: 'balance', '--stagger-i': 1 } as React.CSSProperties}
                >
                  Coleccionismo táctil en 21 acabados físicos
                </h1>

                <p
                  className="animate-tactical-enter text-base text-[#3F4652] max-w-md leading-relaxed"
                  style={{ '--stagger-i': 2 } as React.CSSProperties}
                >
                  Rasga cada sobre manualmente, desliza carta por carta, examina microsurcos y luz ultravioleta en 360° y realiza intercambios privados por código.
                </p>

                <div
                  className="animate-tactical-enter flex flex-wrap items-center gap-3 pt-1"
                  style={{ '--stagger-i': 3 } as React.CSSProperties}
                >
                  <TacticalButton
                    type="button"
                    variant="primary"
                    data-start="true"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setEntered(true);
                    }}
                    className="px-6 py-3"
                  >
                    Entrar al estudio
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEntered(true);
                      setActiveNav('collection');
                      setCollectionTabKey('wildcard');
                    }}
                    className="px-5 py-3"
                  >
                    Probar 21 rarezas
                  </TacticalButton>
                </div>

                <div
                  className="animate-tactical-enter pt-2 flex items-center gap-3"
                  style={{ '--stagger-i': 4 } as React.CSSProperties}
                  aria-hidden="true"
                >
                  <span className="w-2 h-2 bg-[#FFE600] border border-[#111316] shrink-0" />
                  <span className="w-8 h-[2px] bg-[#111316] shrink-0" />
                  <div className="flex-1 max-w-[160px] h-2 tactical-hatch" />
                  <div className="w-16 h-2.5 tactical-ruler shrink-0" />
                  <DiamondPips filled={3} total={5} tone="dark" />
                </div>
              </div>

              {/* Interactive Centerpiece Cards Framed Over Wedge */}
              <div className="lg:col-span-6 relative flex items-center justify-center py-6">
                <ChamferPanel
                  variant="light"
                  cut="lg"
                  showMarks
                  staggerIndex={2}
                  className="w-full max-w-[500px]"
                  innerClassName="p-6 sm:p-8 bg-white/95"
                >
                  <div className="border-b border-[#DCE1E7] pb-3 mb-6">
                    <TacticalOrnamentStrip tone="dark" pips={2} totalPips={4} />
                  </div>
                  <div className="flex items-center justify-center gap-5 sm:gap-7 py-2">
                    <div className="-rotate-3 transition-transform duration-200 hover:rotate-0">
                      <CollectibleCard
                        card={XENOBLADE_CARDS[0]}
                        finishId="holo"
                        serial={1}
                        size="md"
                        enableWebGL={true}
                        onClick={() => {
                          setEntered(true);
                          openWildcardInspector('holo');
                        }}
                      />
                    </div>
                    <div className="rotate-3 translate-y-3 transition-transform duration-200 hover:rotate-0">
                      <CollectibleCard
                        card={XENOBLADE_CARDS[1]}
                        finishId="starlight"
                        serial={2}
                        size="md"
                        enableWebGL={true}
                        onClick={() => {
                          setEntered(true);
                          openWildcardInspector('starlight');
                        }}
                      />
                    </div>
                  </div>
                </ChamferPanel>
              </div>
            </div>
          </div>
        </main>
      </ErrorBoundary>
    );
  }

  // MAIN WORKSPACE
  return (
    <ErrorBoundary>
      <CardSvgFilters />
      <div className="min-h-screen tactical-blueprint-bg text-[#111316] flex flex-col">
        {/* Strict 3-Zone Top Bar */}
        <header className="border-b border-[#CBD2D9] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single Wordmark */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveNav('packs');
              }}
              className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-[#111316] whitespace-nowrap shrink-0"
            >
              <span className="w-3 h-3 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
              <span>Folio</span>
            </a>

            {/* Zone 2: 5 Concise Nav Links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium h-full">
              {(
                [
                  { id: 'packs', label: 'Sobres' },
                  { id: 'collection', label: 'Colección' },
                  { id: 'album', label: 'Libro y Vitrina' },
                  { id: 'market', label: 'Mercado' },
                  { id: 'trade', label: 'Intercambio' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveNav(item.id)}
                    data-testid={`nav-${item.id}`}
                    className={`relative h-full inline-flex items-center gap-1.5 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-[#111316] font-semibold' : 'text-[#525866] hover:text-[#111316]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'collection' && unclaimedAchievementIds.length > 0 && (
                      <span
                        data-testid="nav-collection-alert"
                        title={`${unclaimedAchievementIds.length} logro(s) pendiente(s) de reclamar`}
                        aria-label={`${unclaimedAchievementIds.length} logros disponibles para reclamar`}
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[10px] font-mono-num font-bold leading-none text-[#111316] shrink-0"
                      >
                        !
                      </span>
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[3px] bg-[#FFE600] border-t border-[#111316]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: 1 Primary Action */}
            <div className="shrink-0">
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => openWildcardInspector('lenticular')}
                data-testid="header-wildcard-btn"
              >
                Comodín 21 rarezas
              </TacticalButton>
            </div>
          </div>

          {/* Mobile Single-Row Compact Nav (Under 15% Viewport Height) */}
          <nav className="flex md:hidden items-center gap-4 px-4 py-2 border-t border-[#DCE1E7] overflow-x-auto text-xs font-medium bg-[#F7F8FA]">
            {(
              [
                { id: 'packs', label: 'Sobres' },
                { id: 'collection', label: 'Colección' },
                { id: 'album', label: 'Libro' },
                { id: 'market', label: 'Mercado' },
                { id: 'trade', label: 'Intercambio' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`py-1 px-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'bg-[#FFE600] text-[#111316] font-semibold'
                    : 'text-[#525866]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'collection' && unclaimedAchievementIds.length > 0 && (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] border border-[#111316] text-[9px] font-mono-num font-bold leading-none text-[#111316]"
                  >
                    !
                  </span>
                )}
              </button>
            ))}
          </nav>
        </header>

        {/* Sub-Header Dark Graphite Collector Telemetry Ribbon */}
        <div className="border-b border-[#3B414D] bg-[#1A1D23] text-[#CBD2D9]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <DiamondPips
                filled={Math.max(1, Math.round((stats.uniqueFinishes / 21) * 5))}
                total={5}
                tone="light"
              />
              <span>
                Monedas:{' '}
                <strong className="font-mono-num text-[#FFE600]" data-testid="coin-balance">
                  {displayedCoins}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              <span>
                Cartas:{' '}
                <strong className="font-mono-num text-white" data-testid="card-count">
                  {state.cards.length}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              <span>
                Acabados:{' '}
                <strong className="font-mono-num text-white">{stats.uniqueFinishes}/21</strong>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Activar sonido ASMR' : 'Silenciar sonido ASMR'}
                className="flex items-center gap-1.5 text-xs text-[#CBD2D9] hover:text-[#FFE600] transition-colors whitespace-nowrap cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                )}
                <span>{muted ? 'Silenciado' : 'Audio ASMR'}</span>
              </button>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="text-xs text-[#CBD2D9] hover:text-[#FFE600] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  {user.displayName || 'Cuenta'} · Cerrar sesión
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="text-xs text-[#FFE600] hover:text-white underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Conectar Google
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Active Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
          {activeNav === 'packs' && (
            <PackOpeningStage
              coins={displayedCoins}
              lastDailyClaim={state.lastDailyClaim}
              dailyStreak={state.dailyStreak}
              onClaimDaily={handleClaimDaily}
              onPackOpened={handlePackOpened}
              onTokenRevealed={handleTokenRevealed}
              onInspectCard={(card) => {
                setWildcardOpen(false);
                setInspectingCard(card);
              }}
              onPreviewCatalogCard={(cardId, finishId) => {
                setWildcardOpen(false);
                setInspectingCard({
                  instanceId: `preview-${cardId}`,
                  cardId,
                  finishId,
                  serial: 1,
                  pulledAt: new Date().toISOString(),
                });
              }}
            />
          )}

          {activeNav === 'collection' && (
            <CollectionHub
              key={collectionTabKey}
              state={state}
              initialTab={collectionTabKey}
              onInspectCard={(card) => {
                setWildcardOpen(false);
                setInspectingCard(card);
              }}
              onInspectWildcard={(fid) => openWildcardInspector(fid)}
              onClaimAchievement={handleClaimAchievement}
            />
          )}

          {activeNav === 'album' && (
            <AlbumAndShowcase
              cards={state.cards}
              albumSlots={state.albumSlots}
              showcaseSlots={state.showcaseSlots}
              claimedBookRewards={state.claimedBookRewards}
              onUpdateAlbumSlots={(nextSlots) =>
                commitState((prev) => ({ ...prev, albumSlots: nextSlots }))
              }
              onUpdateShowcaseSlots={(nextShowcase) =>
                commitState((prev) => ({ ...prev, showcaseSlots: nextShowcase }))
              }
              onInspectCard={(card) => {
                setWildcardOpen(false);
                setInspectingCard(card);
              }}
            />
          )}

          {activeNav === 'market' && (
            <DuplicateMarket
              state={state}
              onSellInstances={handleSellDuplicates}
              onInspectCard={(card) => {
                setWildcardOpen(false);
                setInspectingCard(card);
              }}
            />
          )}

          {activeNav === 'trade' && (
            <TradeCenter
              state={state}
              isCloudSignedIn={Boolean(user)}
              currentUid={user?.uid ?? 'local_collector'}
              trades={user ? cloudTrades : localTrades}
              onSignIn={() => void handleSignIn()}
              onCreateTrade={handleCreateTrade}
              onLookupTrade={handleLookupTrade}
              onAcceptTrade={handleAcceptTrade}
              onCancelTrade={handleCancelTrade}
              onClaimTrade={handleClaimTrade}
            />
          )}
        </main>

        {/* Achievement Unlock Toast + General Tactical Notification Stack */}
        <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5 max-w-sm">
          {achievementToast && (
            <div role="status" aria-live="polite" data-testid="achievement-toast" className="animate-tactical-enter w-full">
              <ChamferPanel
                variant="dark"
                cut="sm"
                showMarks
                innerClassName="px-4 py-3 flex items-center justify-between gap-3 border-l-4 border-[#FFE600]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[#FFE600] border border-[#111316] text-[#111316] font-mono-num font-bold text-sm flex items-center justify-center shrink-0"
                  >
                    !
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#FFE600]">
                      Logro desbloqueado
                    </p>
                    <p className="text-xs font-semibold text-white truncate">
                      {achievementToast.title}
                      {achievementToast.extraCount > 0 ? ` (+${achievementToast.extraCount})` : ''}
                    </p>
                    <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                      Recompensa lista: +{achievementToast.rewardCoins} monedas
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    onClick={() => {
                      setActiveNav('collection');
                      setCollectionTabKey('stats');
                      setAchievementToast(null);
                    }}
                  >
                    Ver logros
                  </TacticalButton>
                </div>
              </ChamferPanel>
            </div>
          )}

          {toastMessage && (
            <div role="status" aria-live="polite" className="animate-tactical-enter">
              <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="px-4 py-2.5 flex items-center gap-2.5">
                <span className="w-2 h-2 bg-[#FFE600] shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-white">{toastMessage}</span>
              </ChamferPanel>
            </div>
          )}
        </div>

        {/* 360° Inspector Modal (Regular Card or Wildcard 21-Finish Lab) */}
        <CardInspectorModal
          instance={
            wildcardOpen
              ? {
                  instanceId: 'wildcard',
                  cardId: WILDCARD_CARD.id,
                  finishId: wildcardFinish,
                  serial: FINISH_MAP[wildcardFinish].order,
                  pulledAt: new Date().toISOString(),
                }
              : inspectingCard
          }
          isWildcardMode={wildcardOpen}
          ownedCardIds={ownedCardIds}
          onChangeWildcardFinish={(fid) => setWildcardFinish(fid)}
          onWildcardFinishTested={handleWildcardFinishTested}
          onClose={() => {
            setInspectingCard(null);
            setWildcardOpen(false);
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
