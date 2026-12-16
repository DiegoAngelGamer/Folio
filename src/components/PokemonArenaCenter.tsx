import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Coins,
  Copy,
  Crown,
  Flame,
  GraduationCap,
  HelpCircle,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { CARD_MAP, POKEMON_CARDS } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { LOANER_POKEMON_IDS } from '../data/pokemonStats';
import { useArenaRoom } from '../hooks/useArenaRoom';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import { ResilientImage } from './ResilientImage';
import {
  ARENA_CUPS,
  ARENA_UNLOCK_POKEMON_CARD_COUNT,
  ARENA_WEATHER_VISUALS,
  ELEMENT_VISUALS,
  buildSquadFighters,
  calculateArenaVictoryCoins,
  createArenaBattleState,
  createLoanerSquadEntry,
  generateTowerFloorEncounter,
  getElementEffectiveness,
  getOwnedPokemonCardCount,
  getBestPokemonInstancesForArena,
  resolveArenaTurn,
  resolveForcedPlayerSwitch,
  type ArenaBattleState,
  type ArenaCupDef,
  type ArenaFighter,
  type ArenaSideState,
  type ArenaTurnAction,
  type ArenaWeather,
  type SquadSelectionEntry,
} from '../utils/pokemonArenaLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { PokeballOrb, PokemonStatColumn } from './PokemonStatColumn';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';

interface PokemonArenaCenterProps {
  state: CollectorState;
  onRecordSoloBattleResult: (params: {
    won: boolean;
    coinsEarned: number;
    cupId?: string;
    towerFloorCleared?: number;
  }) => void;
  onRecordPvpMatchReward: (coinsEarned: number, won: boolean) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onGoToPacks: () => void;
  onOpenHelp: () => void;
  onReplayTutorial?: () => void;
}

type ArenaTab = 'cups' | 'battle' | 'pvp';
type ConsoleTargetMode = 'tower' | 'cup' | 'pvp';

function renderWeatherIcon(weather: ArenaWeather) {
  if (weather === 'sun') return <Sun className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />;
  if (weather === 'rain') return <CloudRain className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />;
  if (weather === 'electric') return <CloudLightning className="w-3.5 h-3.5 text-[#CA8A04]" aria-hidden="true" />;
  if (weather === 'cosmos') return <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" aria-hidden="true" />;
  return <Award className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />;
}

function FighterStageCard({
  fighter,
  energy,
  isEnemy = false,
  hitShake = false,
  onInspect,
}: {
  fighter: ArenaFighter;
  energy: number;
  isEnemy?: boolean;
  hitShake?: boolean;
  onInspect?: () => void;
}) {
  const cardDef = CARD_MAP[fighter.cardId];
  const elem = ELEMENT_VISUALS[fighter.type];
  const secElem = fighter.secondaryType ? ELEMENT_VISUALS[fighter.secondaryType] : null;
  const hpPct = Math.max(0, Math.min(100, Math.round((fighter.hp / fighter.maxHp) * 100)));

  return (
    <ChamferPanel
      variant={isEnemy ? 'dark' : 'light'}
      cut="md"
      showMarks
      className={hitShake ? 'animate-arena-hit' : ''}
      innerClassName={`p-4 space-y-3 ${
        isEnemy
          ? 'bg-[#12161F] text-white'
          : 'bg-white dark:bg-[#161B24] text-[#111316] dark:text-[#F8FAFC]'
      }`}
    >
      {/* Top Identity + Energy Meter */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
            <span
              className="px-2 py-0.5 font-bold text-white"
              style={{ backgroundColor: elem.colorHex }}
            >
              {elem.label}
            </span>
            {secElem && (
              <span
                className="px-1.5 py-0.5 font-semibold border"
                style={{
                  borderColor: secElem.colorHex,
                  color: isEnemy ? '#E2E8F0' : secElem.colorHex,
                }}
              >
                {secElem.label}
              </span>
            )}
            <span className="opacity-70">{fighter.role}</span>
            {fighter.optimalHarmony && (
              <span className="text-[#B45309] dark:text-[#FFE600] font-bold">★ Óptima</span>
            )}
          </div>
          <h3 className="font-display text-lg font-bold tracking-tight truncate mt-0.5">
            {fighter.title}
          </h3>
        </div>

        <div className="px-2.5 py-1 bg-[#111316] text-[#FFE600] border border-[#FFE600]/45 font-mono-num text-xs font-bold inline-flex items-center gap-1 shrink-0">
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{energy}/5</span>
        </div>
      </div>

      {/* Card Visual + Vertical Colored Stat Column + HP Bar */}
      <div className="flex flex-col sm:flex-row items-stretch gap-3.5">
        <div className="shrink-0 mx-auto sm:mx-0">
          {cardDef ? (
            <CollectibleCard
              card={cardDef}
              finishId={fighter.finishId}
              serial={1}
              size="sm"
              enableWebGL={false}
              interactiveTilt={true}
              onClick={onInspect}
            />
          ) : (
            <div className="w-[140px] aspect-[63/88] bg-[#1A202C] border border-white/20 flex items-center justify-center text-xs">
              {fighter.title}
            </div>
          )}
        </div>

        <div className="flex-1 w-full flex flex-col justify-between gap-2.5 min-w-0">
          {/* Sleek HP Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-mono-num">
              <span className="font-semibold">Vida (PS)</span>
              <span
                className={`font-bold ${
                  hpPct > 55
                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                    : hpPct > 25
                    ? 'text-[#CA8A04] dark:text-[#FFE600]'
                    : 'text-[#DC2626] dark:text-[#F87171]'
                }`}
              >
                {fighter.hp}/{fighter.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#DCE1E7] dark:bg-[#242B38] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor:
                    hpPct > 55 ? '#16A34A' : hpPct > 25 ? '#CA8A04' : '#DC2626',
                }}
              />
            </div>
          </div>

          {/* Active Combat Statuses */}
          {(fighter.shield > 0 ||
            fighter.burnTurns > 0 ||
            fighter.speedBoostTurns > 0 ||
            fighter.atkBoostPercent > 0) && (
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono-num font-bold">
              {fighter.shield > 0 && (
                <span className="px-2 py-0.5 bg-[#0284C7] text-white inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" aria-hidden="true" /> ESCUDO {fighter.shield}
                </span>
              )}
              {fighter.burnTurns > 0 && (
                <span className="px-2 py-0.5 bg-[#EA580C] text-white inline-flex items-center gap-1">
                  <Flame className="w-3 h-3" aria-hidden="true" /> QUEMADURA {fighter.burnTurns}T
                </span>
              )}
              {fighter.speedBoostTurns > 0 && (
                <span className="px-2 py-0.5 bg-[#16A34A] text-white">
                  +25% VEL {fighter.speedBoostTurns}T
                </span>
              )}
              {fighter.atkBoostPercent > 0 && (
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316]">
                  RELEVO +{fighter.atkBoostPercent}% ATQ
                </span>
              )}
            </div>
          )}

          {/* Vertical Icon+Color Stat Column (Heart green, Sword red, Shield blue, Zap amber) */}
          <PokemonStatColumn
            hp={fighter.hp}
            maxHp={fighter.maxHp}
            atk={fighter.atk}
            def={fighter.def}
            spd={fighter.spd}
            tone={isEnemy ? 'dark' : 'light'}
            compact
          />

          <p title={fighter.traitDesc} className="text-[11px] opacity-80 truncate">
            <span className="font-semibold text-[#CA8A04] dark:text-[#FFE600]">
              {fighter.traitName}:
            </span>{' '}
            {fighter.traitDesc}
          </p>
        </div>
      </div>
    </ChamferPanel>
  );
}

function BenchStrip({
  side,
  label,
}: {
  side: ArenaSideState;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#141820] text-white border border-[#2E3644] text-[11px] font-mono-num">
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1 shrink-0">
          {side.fighters.map((f, idx) => (
            <PokeballOrb
              key={f.instanceId}
              size="sm"
              state={f.hp <= 0 ? 'ko' : idx === side.activeIndex ? 'active' : 'alive'}
              title={`${f.title}: ${f.hp}/${f.maxHp} PS`}
            />
          ))}
        </div>
        <span className="font-semibold text-white truncate">{label}</span>
      </div>

      <div className="flex items-center gap-1.5">
        {side.fighters.map((f, idx) => {
          const isKo = f.hp <= 0;
          const isActive = idx === side.activeIndex;
          const pct = Math.max(0, Math.round((f.hp / f.maxHp) * 100));
          return (
            <div
              key={f.instanceId}
              title={`${f.title}: ${f.hp}/${f.maxHp} PS`}
              className={`px-2 py-0.5 border text-[10px] flex items-center gap-1 ${
                isKo
                  ? 'opacity-40 border-[#64748B] line-through'
                  : isActive
                  ? 'border-[#FFE600] bg-[#FFE600]/15 text-[#FFE600] font-bold'
                  : 'border-white/20 text-[#CBD2D9]'
              }`}
            >
              <span className="max-w-[66px] truncate">{f.title}</span>
              <span>{isKo ? 'KO' : `${pct}%`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PokemonArenaCenter({
  state,
  onRecordSoloBattleResult,
  onRecordPvpMatchReward,
  onInspectCard,
  onGoToPacks,
  onOpenHelp,
  onReplayTutorial,
}: PokemonArenaCenterProps) {
  const ownedPokemonTotal = useMemo(
    () => getOwnedPokemonCardCount(state.cards),
    [state.cards]
  );
  const bestOwnedPokemon = useMemo(
    () => getBestPokemonInstancesForArena(state.cards),
    [state.cards]
  );

  const [selectedInstanceIds, setSelectedInstanceIds] = useState<string[]>(() =>
    bestOwnedPokemon.slice(0, 3).map((c) => c.instanceId)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ArenaTab>('cups');
  const [consoleTargetMode, setConsoleTargetMode] = useState<ConsoleTargetMode>('tower');
  const [armedCupId, setArmedCupId] = useState<string>(() => {
    const claimed = new Set(state.arenaClaimedCups ?? []);
    return ARENA_CUPS.find((c) => !claimed.has(c.id))?.id ?? ARENA_CUPS[0].id;
  });
  const [battle, setBattle] = useState<ArenaBattleState | null>(null);
  const [relayDrawerOpen, setRelayDrawerOpen] = useState(false);
  const [logExpanded, setLogExpanded] = useState(false);
  const [hitPulseKey, setHitPulseKey] = useState(0);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const squadSectionRef = useRef<HTMLDivElement | null>(null);
  const cupsSectionRef = useRef<HTMLDivElement | null>(null);
  const pvpRoom = useArenaRoom();
  const rewardedSoloMatchRef = useRef<string | null>(null);
  const rewardedPvpMatchRef = useRef<string | null>(null);

  // Sync valid owned Pokemon cards
  useEffect(() => {
    const ownedMap = new Map(state.cards.map((c) => [c.instanceId, c]));
    setSelectedInstanceIds((prev) => {
      const kept = prev.filter((id) => {
        const card = ownedMap.get(id);
        return Boolean(card && CARD_MAP[card.cardId]?.series === 'Pokémon');
      });
      if (kept.length >= 3 || kept.length === bestOwnedPokemon.length) {
        return kept;
      }
      const next = [...kept];
      const usedCardIds = new Set(next.map((id) => ownedMap.get(id)?.cardId).filter(Boolean));
      for (const candidate of bestOwnedPokemon) {
        if (next.length >= 3) break;
        if (!usedCardIds.has(candidate.cardId) && !next.includes(candidate.instanceId)) {
          next.push(candidate.instanceId);
          usedCardIds.add(candidate.cardId);
        }
      }
      return next;
    });
  }, [state.cards, bestOwnedPokemon]);

  const effectiveSquadEntries = useMemo<SquadSelectionEntry[]>(() => {
    const ownedMap = new Map(state.cards.map((c) => [c.instanceId, c]));
    const entries: SquadSelectionEntry[] = [];
    const usedCardIds = new Set<string>();

    for (const id of selectedInstanceIds) {
      const card = ownedMap.get(id);
      if (!card || CARD_MAP[card.cardId]?.series !== 'Pokémon') continue;
      if (usedCardIds.has(card.cardId)) continue;
      usedCardIds.add(card.cardId);
      entries.push({
        instanceId: card.instanceId,
        cardId: card.cardId,
        finishId: card.finishId,
        isLoaner: false,
      });
    }

    let loanerIdx = 0;
    for (const loanerCardId of LOANER_POKEMON_IDS) {
      if (entries.length >= 3) break;
      if (usedCardIds.has(loanerCardId)) continue;
      usedCardIds.add(loanerCardId);
      entries.push(createLoanerSquadEntry(loanerCardId, loanerIdx++));
    }
    return entries.slice(0, 3);
  }, [selectedInstanceIds, state.cards]);

  const squadPreview = useMemo(
    () => buildSquadFighters(effectiveSquadEntries, 1),
    [effectiveSquadEntries]
  );
  const usingAnyLoaner = effectiveSquadEntries.some((e) => e.isLoaner);
  const ownedSquadSlots = effectiveSquadEntries.filter((e) => !e.isLoaner).length;

  // Sync PvP squad inside lobby
  const pvpStatus = pvpRoom.room?.status;
  useEffect(() => {
    if (!pvpRoom.room || (pvpStatus !== 'waiting' && pvpStatus !== 'squad_select')) return;
    const snapshotsAsInstances: OwnedCardInstance[] = effectiveSquadEntries.map((e) => ({
      instanceId: e.instanceId,
      cardId: e.cardId,
      finishId: e.finishId,
      serial: 1,
      pulledAt: new Date().toISOString(),
    }));
    pvpRoom.syncSquad(snapshotsAsInstances);
  }, [pvpRoom.room?.code, pvpStatus, effectiveSquadEntries]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grant Solo Battle rewards once when match finishes
  useEffect(() => {
    if (!battle) return;
    if (battle.status !== 'player-won' && battle.status !== 'enemy-won') return;
    const key = `${battle.encounterId}:${battle.round}:${battle.status}`;
    if (rewardedSoloMatchRef.current === key) return;
    rewardedSoloMatchRef.current = key;

    if (battle.status === 'player-won') {
      soundEngine.playArenaVictory();
      const coinsEarned = calculateArenaVictoryCoins(battle);
      onRecordSoloBattleResult({
        won: true,
        coinsEarned,
        cupId: battle.mode === 'cup' ? battle.encounterId : undefined,
        towerFloorCleared: battle.mode === 'tower' ? battle.floor : undefined,
      });
    } else {
      onRecordSoloBattleResult({ won: false, coinsEarned: 0 });
    }
  }, [battle, onRecordSoloBattleResult]);

  // Grant PvP match rewards once
  useEffect(() => {
    const r = pvpRoom.room;
    if (!r || r.status !== 'finished' || !r.battle || !r.matchId) return;
    if (rewardedPvpMatchRef.current === r.matchId) return;
    rewardedPvpMatchRef.current = r.matchId;

    const mySeat = r.host.clientId === pvpRoom.clientId ? 'host' : 'guest';
    const won = r.battle.winnerSeat === mySeat;
    if (won) soundEngine.playArenaVictory();
    onRecordPvpMatchReward(won ? 95 : 35, won);
  }, [pvpRoom.room, pvpRoom.clientId, onRecordPvpMatchReward]);

  // Guard fallback if somehow opened below 10 Pokémon cards
  if (ownedPokemonTotal < ARENA_UNLOCK_POKEMON_CARD_COUNT) {
    return (
      <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto bg-white/10 border border-white/20 flex items-center justify-center">
          <Lock className="w-6 h-6 text-[#94A3B8]" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Arena PKM Bloqueada</h1>
        <p className="text-sm text-[#CBD2D9] max-w-md mx-auto">
          Necesitas reunir al menos{' '}
          <strong className="text-[#FFE600]">{ARENA_UNLOCK_POKEMON_CARD_COUNT} cartas Pokémon</strong>{' '}
          en tu colección para abrir la Arena PKM ({ownedPokemonTotal}/{ARENA_UNLOCK_POKEMON_CARD_COUNT}).
        </p>
        <TacticalButton type="button" variant="hazard" onClick={onGoToPacks}>
          Ir a abrir Sobres Pokémon
        </TacticalButton>
      </ChamferPanel>
    );
  }

  const handleToggleOwnedCard = (card: OwnedCardInstance) => {
    soundEngine.playUiSwitch('toggle');
    setSelectedInstanceIds((prev) => {
      if (prev.includes(card.instanceId)) {
        return prev.filter((id) => id !== card.instanceId);
      }
      const next = [
        ...prev.filter((id) => {
          const found = state.cards.find((c) => c.instanceId === id);
          return found?.cardId !== card.cardId;
        }),
      ];
      if (next.length >= 3) next.shift();
      next.push(card.instanceId);
      return next;
    });
  };

  const launchEncounter = (encounter: ArenaCupDef, mode: 'cup' | 'tower', floor?: number) => {
    soundEngine.playUiSwitch('confirm');
    rewardedSoloMatchRef.current = null;
    const claimed = (state.arenaClaimedCups ?? []).includes(encounter.id);
    const created = createArenaBattleState({
      encounter,
      mode,
      floor,
      playerName: pvpRoom.displayName || 'Coleccionista',
      playerEntries: effectiveSquadEntries,
      isAlreadyClaimed: claimed,
    });
    setRelayDrawerOpen(false);
    setBattle(created);
    setActiveTab('battle');
  };

  const handleSoloAction = (action: ArenaTurnAction) => {
    if (!battle || battle.status !== 'active') return;
    if (action.type === 'guard') {
      soundEngine.playArenaBlock();
    } else if (action.type === 'signature') {
      soundEngine.playArenaSpecial();
    } else if (action.type === 'relay') {
      soundEngine.playCardSlide(0.9);
      setRelayDrawerOpen(false);
    } else {
      const pActive = battle.player.fighters[battle.player.activeIndex];
      const eActive = battle.enemy.fighters[battle.enemy.activeIndex];
      const eff = getElementEffectiveness(pActive.type, eActive.type, eActive.secondaryType);
      soundEngine.playArenaHit(eff.verdict === 'Superefectivo');
    }
    setHitPulseKey((k) => k + 1);
    setBattle((prev) => (prev ? resolveArenaTurn(prev, action) : null));
  };

  const claimedCups = new Set(state.arenaClaimedCups ?? []);
  const nextTowerFloor = (state.arenaTowerRecord ?? 0) + 1;
  const currentTowerEncounter = useMemo(
    () => generateTowerFloorEncounter(nextTowerFloor, () => 0.37),
    [nextTowerFloor]
  );
  const armedCup = useMemo(
    () => ARENA_CUPS.find((c) => c.id === armedCupId) ?? ARENA_CUPS[0],
    [armedCupId]
  );

  const handleHeroFightClick = () => {
    if (consoleTargetMode === 'tower') {
      launchEncounter(currentTowerEncounter, 'tower', nextTowerFloor);
      return;
    }
    if (consoleTargetMode === 'cup') {
      launchEncounter(armedCup, 'cup');
      return;
    }
    soundEngine.playUiSwitch('confirm');
    setActiveTab('pvp');
  };

  const armedEncounter = consoleTargetMode === 'cup' ? armedCup : currentTowerEncounter;
  const armedIsClaimed = consoleTargetMode === 'cup' && claimedCups.has(armedCup.id);
  const armedRawCoins =
    armedEncounter.rewardCoins + (armedIsClaimed ? 0 : armedEncounter.firstClearBonusCoins);
  const armedDisplayCoins = usingAnyLoaner
    ? Math.max(25, Math.round(armedRawCoins * 0.45))
    : armedRawCoins;

  return (
    <div className="space-y-5" data-testid="pokemon-arena-center">
      {/* Compact Arena Header */}
      <ChamferPanel variant="dark" cut="md" showMarks innerClassName="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 bg-[#DC2626] border border-white/30 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
                Arena PKM · Coliseo Táctico 3v3
              </h1>
              <p className="text-xs font-mono-num text-[#CBD2D9] flex flex-wrap items-center gap-2">
                <span>{bestOwnedPokemon.length}/{POKEMON_CARDS.length} Pokémon</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFE600]">
                  {claimedCups.size}/{ARENA_CUPS.length} Copas
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#4ADE80]">Torre Piso {state.arenaTowerRecord ?? 0}</span>
                <span aria-hidden="true">·</span>
                <span>{state.arenaWins ?? 0} victorias</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {battle?.status === 'active' && activeTab !== 'battle' && (
              <TacticalButton
                type="button"
                variant="hazard"
                size="sm"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setActiveTab('battle');
                }}
                data-testid="arena-tab-battle"
              >
                <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Combate R{battle.round}</span>
              </TacticalButton>
            )}
            {onReplayTutorial && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onReplayTutorial}
                data-testid="arena-replay-tutorial-btn"
                className="border-white/25 text-[#CBD2D9] hover:text-white hover:bg-white/10"
              >
                <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tutorial Prof. DAG</span>
              </TacticalButton>
            )}
            <TacticalButton
              type="button"
              variant="hazard"
              size="sm"
              onClick={onOpenHelp}
              data-testid="arena-help-btn"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ayuda</span>
            </TacticalButton>
          </div>
        </div>
      </ChamferPanel>

      {/* ========================================================================
          TAB 1: POKÉMON DS × ENDFIELD COMMAND CONSOLE HUB + SQUAD + CUPS
         ======================================================================== */}
      {activeTab === 'cups' && (
        <div className="space-y-6">
          {/* HERO CONSOLE: POKÉBALL SPLIT SHELL + OCTAGONAL ¡LUCHAR! + 3 WING KEYS */}
          <ChamferPanel
            variant="dark"
            cut="lg"
            showMarks
            innerClassName="relative overflow-hidden bg-[#141820] p-0"
          >
            {/* Upper Crimson Pokéball Dome */}
            <div className="relative bg-gradient-to-b from-[#B91C1C] via-[#991B1B] to-[#6B1214] arena-console-mesh px-4 sm:px-6 pt-4 pb-8 border-b-[4px] border-[#111316]">
              {/* Top Mode Selector Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/15">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      setConsoleTargetMode('tower');
                    }}
                    className={`px-3 py-1.5 font-mono-num text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      consoleTargetMode === 'tower'
                        ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                        : 'bg-[#111316]/65 text-white/90 border-white/25 hover:bg-[#111316]'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Torre Infinita · Piso {nextTowerFloor}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      setConsoleTargetMode('cup');
                    }}
                    className={`px-3 py-1.5 font-mono-num text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      consoleTargetMode === 'cup'
                        ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                        : 'bg-[#111316]/65 text-white/90 border-white/25 hover:bg-[#111316]'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copa · {armedCup.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      setConsoleTargetMode('pvp');
                    }}
                    className={`px-3 py-1.5 font-mono-num text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      consoleTargetMode === 'pvp'
                        ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                        : 'bg-[#111316]/65 text-white/90 border-white/25 hover:bg-[#111316]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Combate 1v1 PvP</span>
                  </button>
                </div>

                <div className="font-mono-num text-xs text-white/90 flex items-center gap-2">
                  {consoleTargetMode !== 'pvp' ? (
                    <>
                      <span className="inline-flex items-center gap-1 bg-black/35 px-2 py-0.5 border border-white/20">
                        {renderWeatherIcon(armedEncounter.weather)}
                        <span>{ARENA_WEATHER_VISUALS[armedEncounter.weather].shortLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 bg-[#111316] text-[#FFE600] px-2 py-0.5 font-bold">
                        <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                        +{armedDisplayCoins}
                      </span>
                    </>
                  ) : (
                    <span className="bg-black/35 px-2 py-0.5 border border-white/20">
                      Sala en tiempo real · 6 caracteres
                    </span>
                  )}
                </div>
              </div>

              {/* Rival Team Pokéball Orbs above Center Octagon */}
              <div className="mt-4 flex flex-col items-center gap-1.5 text-center">
                <div className="flex items-center gap-2">
                  {consoleTargetMode === 'pvp' ? (
                    <>
                      <PokeballOrb state="alive" title="Rival 1" />
                      <PokeballOrb state="alive" title="Rival 2" />
                      <PokeballOrb state="alive" title="Rival 3" />
                    </>
                  ) : (
                    armedEncounter.enemyTeam.map((e, i) => {
                      const def = CARD_MAP[e.cardId];
                      return (
                        <PokeballOrb
                          key={`${e.cardId}-${i}`}
                          state="alive"
                          title={`Rival: ${def?.title ?? e.cardId}`}
                        />
                      );
                    })
                  )}
                </div>
                <p className="font-mono-num text-[11px] text-white/90">
                  {consoleTargetMode === 'pvp'
                    ? 'Desafío Multijugador 1v1 contra otro Coleccionista'
                    : `${armedEncounter.title} · vs ${armedEncounter.rivalName}`}
                </p>
              </div>
            </div>

            {/* Lower Dark Slate Console Deck + Central Overlapping Octagonal FIGHT Button */}
            <div className="relative bg-[#181E27] arena-console-mesh px-4 sm:px-6 pt-1 pb-5 space-y-5">
              {/* Central Pokéball Belt Divider */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[#111316] border-b border-white/10"
              />

              {/* Overlapping Central Octagon Core */}
              <div className="relative -mt-7 flex flex-col items-center">
                <div className="p-[2px] chamfer-octagon bg-[#E2E8F0] shadow-[0_14px_34px_rgba(0,0,0,0.65)] w-full max-w-[380px]">
                  <div className="chamfer-octagon bg-[#111316] px-6 py-5 flex flex-col items-center gap-3 text-center">
                    <div className="w-full flex items-center justify-between font-mono-num text-[10px] text-[#94A3B8]">
                      <span>{consoleTargetMode === 'pvp' ? 'MODO ONLINE' : armedEncounter.code}</span>
                      <span className="text-[#FFE600]">3 vs 3</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleHeroFightClick}
                      data-testid={
                        consoleTargetMode === 'tower' ? 'arena-tower-start-btn' : 'arena-hero-fight-btn'
                      }
                      className="w-full py-3.5 px-6 chamfer-btn tactical-sweep bg-[#DC2626] hover:bg-[#EF4444] text-white border-2 border-[#FCA5A5]/40 font-display text-2xl sm:text-3xl font-black tracking-[0.08em] shadow-[0_0_24px_rgba(220,38,38,0.45)] flex items-center justify-center gap-3 cursor-pointer"
                    >
                      <Swords className="w-6 h-6 text-[#FFE600]" aria-hidden="true" />
                      <span>¡LUCHAR!</span>
                    </button>

                    <p className="font-mono-num text-[11px] text-[#CBD2D9]">
                      {consoleTargetMode === 'tower'
                        ? `Entrar en Torre Infinita · Piso ${nextTowerFloor}`
                        : consoleTargetMode === 'cup'
                        ? `Combatir en ${armedCup.title}`
                        : 'Abrir o unirte a Sala Privada 1v1'}
                    </p>
                  </div>
                </div>

                {/* Your Team 3-Pokéball Row below Central Octagon */}
                <div className="mt-3 flex items-center gap-2.5 font-mono-num text-[11px] text-[#CBD2D9]">
                  <span className="text-[#94A3B8]">Tu escuadrón:</span>
                  <div className="flex items-center gap-1.5">
                    {squadPreview.fighters.map((f, idx) => (
                      <PokeballOrb
                        key={f.instanceId}
                        state={f.isLoaner ? 'loaner' : idx === 0 ? 'active' : 'alive'}
                        title={`${f.title} (${f.type})`}
                      />
                    ))}
                  </div>
                  <span className="text-[#FFE600] font-bold">
                    {ownedSquadSlots}/3 propios
                  </span>
                </div>
              </div>

              {/* Bottom 3 Angled Console Wing Buttons (Inspired by BAG | RUN | POKÉMON) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {/* Left Wing: Copas & Torre */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setConsoleTargetMode((m) => (m === 'tower' ? 'cup' : 'tower'));
                    cupsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  data-testid="arena-tab-cups"
                  className="group p-[1.5px] chamfer-wing-left bg-[#D97706] hover:bg-[#FFE600] transition-colors cursor-pointer"
                >
                  <div className="chamfer-wing-left bg-[#1E1A0E] group-hover:bg-[#292310] px-4 py-3 flex items-center justify-between gap-2 text-left">
                    <div>
                      <div className="font-mono-num text-[10px] text-[#FDE68A]">CIRCUITO Y TORRE</div>
                      <div className="font-display text-sm sm:text-base font-bold text-[#FFE600] tracking-wide whitespace-nowrap">
                        COPAS ({claimedCups.size}/6)
                      </div>
                    </div>
                    <Trophy className="w-5 h-5 text-[#FFE600] shrink-0" aria-hidden="true" />
                  </div>
                </button>

                {/* Center Wing: Sala 1v1 PvP */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setActiveTab('pvp');
                  }}
                  data-testid="arena-tab-pvp"
                  className="group p-[1.5px] chamfer-wing-center bg-[#0284C7] hover:bg-[#38BDF8] transition-colors cursor-pointer"
                >
                  <div className="chamfer-wing-center bg-[#0E1B29] group-hover:bg-[#132538] px-4 py-3 flex items-center justify-center gap-2.5 text-center">
                    <Users className="w-5 h-5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-mono-num text-[10px] text-[#BAE6FD]">MULTIJUGADOR</div>
                      <div className="font-display text-sm sm:text-base font-bold text-[#38BDF8] tracking-wide whitespace-nowrap">
                        SALA 1v1 PvP
                      </div>
                    </div>
                  </div>
                </button>

                {/* Right Wing: Cambiar Equipo / Pokémon */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('toggle');
                    setPickerOpen((v) => !v);
                    squadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }}
                  data-testid="arena-toggle-picker-btn"
                  className="group p-[1.5px] chamfer-wing-right bg-[#16A34A] hover:bg-[#4ADE80] transition-colors cursor-pointer"
                >
                  <div className="chamfer-wing-right bg-[#0D2116] group-hover:bg-[#122D1E] px-4 py-3 flex items-center justify-between gap-2 text-left">
                    <div>
                      <div className="font-mono-num text-[10px] text-[#BBF7D0]">
                        {pickerOpen ? 'CERRAR SELECTOR' : 'GESTIONAR 3 CARTAS'}
                      </div>
                      <div className="font-display text-sm sm:text-base font-bold text-[#4ADE80] tracking-wide whitespace-nowrap">
                        MI EQUIPO
                      </div>
                    </div>
                    <RefreshCw className="w-5 h-5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  </div>
                </button>
              </div>
            </div>
          </ChamferPanel>

          {/* SQUAD DOCK WITH VERTICAL ICON STAT COLUMNS */}
          <div ref={squadSectionRef}>
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-4 sm:p-5 bg-white dark:bg-[#161B24] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#111316] dark:text-white">
                    Tu Escuadrón Activo (3 Pokémon)
                  </h2>
                  <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                    {squadPreview.synergies.length > 0
                      ? squadPreview.synergies.map((s) => `${s.title} (${s.description})`).join(' · ')
                      : 'Combina familias (Pikachus, Eevees, Hoenn, Kanto, Paldea) o 3 tipos distintos para activar sinergias.'}
                  </p>
                </div>

                <TacticalButton
                  type="button"
                  variant={pickerOpen ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    soundEngine.playUiSwitch('toggle');
                    setPickerOpen((v) => !v);
                  }}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pickerOpen ? 'Ocultar lista' : 'Cambiar Pokémon'}</span>
                </TacticalButton>
              </div>

              {usingAnyLoaner && (
                <div className="p-2.5 bg-[#FFFBEB] dark:bg-[#241E0A] border border-[#D97706]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#92400E] dark:text-[#FDE68A]">
                    Tienes {bestOwnedPokemon.length}/3 Pokémon únicos distintos. Los huecos vacíos usan préstamo (45% monedas).
                  </span>
                  <TacticalButton type="button" variant="hazard" size="sm" onClick={onGoToPacks}>
                    Abrir Sobres
                  </TacticalButton>
                </div>
              )}

              {/* 3 Selected Squad Cards with Portrait + Vertical Colored Stat Column */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                {squadPreview.fighters.map((fighter, idx) => {
                  const elem = ELEMENT_VISUALS[fighter.type];
                  const cardDef = CARD_MAP[fighter.cardId];
                  const ownedCopy = state.cards.find((c) => c.instanceId === fighter.instanceId);
                  return (
                    <div
                      key={fighter.instanceId}
                      className="p-3.5 border border-[#CBD2D9] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-mono-num text-[10px] min-w-0">
                          <PokeballOrb
                            size="sm"
                            state={fighter.isLoaner ? 'loaner' : idx === 0 ? 'active' : 'alive'}
                          />
                          <span className="font-bold text-[#525866] dark:text-[#94A3B8]">
                            #{idx + 1}
                          </span>
                          <span
                            className="px-1.5 py-0.5 text-white font-bold"
                            style={{ backgroundColor: elem.colorHex }}
                          >
                            {elem.label}
                          </span>
                          {fighter.optimalHarmony && (
                            <span className="text-[#B45309] dark:text-[#FFE600] font-bold">
                              ★ Óptima
                            </span>
                          )}
                        </div>
                        <span className="font-mono-num text-[10px] text-[#525866] dark:text-[#94A3B8]">
                          {fighter.role}
                        </span>
                      </div>

                      <h3 className="font-display text-sm sm:text-base font-bold text-[#111316] dark:text-white truncate">
                        {fighter.title}
                      </h3>

                      <div className="flex items-stretch gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onInspectCard(
                              ownedCopy ?? {
                                instanceId: fighter.instanceId,
                                cardId: fighter.cardId,
                                finishId: fighter.finishId,
                                serial: 1,
                                pulledAt: new Date().toISOString(),
                              }
                            )
                          }
                          title="Inspeccionar carta en 360°"
                          className="w-24 aspect-[63/88] border border-[#CBD2D9] dark:border-[#343D4B] overflow-hidden bg-[#1A202C] shrink-0 cursor-pointer hover:border-[#FFE600] self-center"
                        >
                          {cardDef?.imageUrl && (
                            <ResilientImage
                              src={cardDef.imageUrl}
                              quality="preview"
                              alt={fighter.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: cardDef.imagePosition ?? '50% 25%' }}
                            />
                          )}
                        </button>

                        {/* Vertical Colored Icon Stat Column */}
                        <div className="flex-1 min-w-0">
                          <PokemonStatColumn
                            hp={fighter.maxHp}
                            atk={fighter.atk}
                            def={fighter.def}
                            spd={fighter.spd}
                            tone="light"
                            compact
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {pickerOpen && (
                <div className="pt-3 border-t border-[#CBD2D9] dark:border-[#2E3644] space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#525866] dark:text-[#94A3B8]">
                    <span>Elige hasta 3 Pokémon únicos (siempre se usa tu copia más rara):</span>
                    <span className="font-mono-num">{selectedInstanceIds.length}/3</span>
                  </div>
                  <div className="max-h-[260px] overflow-y-auto tactical-scroll pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {bestOwnedPokemon.map((card) => {
                      const def = CARD_MAP[card.cardId];
                      const isPicked = selectedInstanceIds.includes(card.instanceId);
                      const finishSpec = FINISH_MAP[card.finishId];
                      return (
                        <button
                          key={card.instanceId}
                          type="button"
                          onClick={() => handleToggleOwnedCard(card)}
                          className={`p-2 border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                            isPicked
                              ? 'border-[#111316] dark:border-[#FFE600] bg-[#FFFBEB] dark:bg-[#25200B]'
                              : 'border-[#CBD2D9] dark:border-[#2E3644] bg-white dark:bg-[#11151D] hover:border-[#111316]'
                          }`}
                        >
                          {def?.imageUrl && (
                            <ResilientImage
                              src={def.imageUrl}
                              quality="preview"
                              alt={def.title}
                              className="w-9 h-12 object-cover border border-black/20 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-display text-xs font-bold text-[#111316] dark:text-white truncate">
                                {def?.title ?? card.cardId}
                              </span>
                              {isPicked && (
                                <Check className="w-3.5 h-3.5 text-[#047857] dark:text-[#FFE600] shrink-0" />
                              )}
                            </div>
                            <p className="text-[10px] font-mono-num text-[#525866] dark:text-[#94A3B8] truncate">
                              {finishSpec?.name}
                              {def?.defaultFinishId === card.finishId ? ' · ★ Óptima' : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </ChamferPanel>
          </div>

          {/* 6 PROGRESSIVE TACTICAL CUPS */}
          <div ref={cupsSectionRef} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#111316] dark:text-white">
                Copas Tácticas del Circuito
              </h2>
              <span className="text-xs font-mono-num text-[#525866] dark:text-[#94A3B8]">
                Elige una copa para luchar al instante o armarla en la consola
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ARENA_CUPS.map((cup) => {
                const isClaimed = claimedCups.has(cup.id);
                const isArmed = consoleTargetMode === 'cup' && armedCupId === cup.id;
                const fullReward = cup.rewardCoins + (isClaimed ? 0 : cup.firstClearBonusCoins);
                const shownReward = usingAnyLoaner
                  ? Math.max(25, Math.round(fullReward * 0.45))
                  : fullReward;
                return (
                  <ChamferPanel
                    key={cup.id}
                    variant={isArmed ? 'hazard' : 'light'}
                    cut="sm"
                    showMarks
                    innerClassName="p-4 bg-white dark:bg-[#161B24] flex flex-col justify-between gap-3 h-full"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 font-mono-num text-[10px]">
                        <span className="text-[#525866] dark:text-[#94A3B8] font-bold">
                          {cup.code}
                        </span>
                        <div className="flex items-center gap-2">
                          <DiamondPips filled={cup.difficulty} total={5} tone="dark" />
                          {isClaimed && (
                            <span className="px-1.5 py-0.5 bg-[#047857] text-white font-bold">
                              SUPERADA
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold text-[#111316] dark:text-white">
                          {cup.title}
                        </h3>
                        <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                          vs {cup.rivalName}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        {cup.enemyTeam.map((e) => {
                          const def = CARD_MAP[e.cardId];
                          return (
                            <div
                              key={e.cardId}
                              title={def?.title ?? e.cardId}
                              className="w-10 h-14 border border-[#CBD2D9] dark:border-[#323B4B] overflow-hidden bg-[#1A202C]"
                            >
                              {def?.imageUrl && (
                                <ResilientImage
                                  src={def.imageUrl}
                                  quality="preview"
                                  alt={def.title}
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                          );
                        })}
                        <div className="ml-auto text-right font-mono-num text-[11px]">
                          <div className="inline-flex items-center gap-1 text-[#525866] dark:text-[#94A3B8]">
                            {renderWeatherIcon(cup.weather)}
                            <span>{ARENA_WEATHER_VISUALS[cup.weather].shortLabel}</span>
                          </div>
                          <div className="font-bold text-[#B45309] dark:text-[#FFE600]">
                            +{shownReward} monedas
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <TacticalButton
                        type="button"
                        variant={isClaimed ? 'outline' : 'primary'}
                        size="sm"
                        onClick={() => launchEncounter(cup, 'cup')}
                        data-testid={`arena-cup-start-${cup.id}`}
                        className="flex-1 justify-center"
                      >
                        <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isClaimed ? 'Repetir' : 'Luchar'}</span>
                      </TacticalButton>
                      <TacticalButton
                        type="button"
                        variant={isArmed ? 'hazard' : 'outline'}
                        size="sm"
                        onClick={() => {
                          soundEngine.playUiSwitch('toggle');
                          setArmedCupId(cup.id);
                          setConsoleTargetMode('cup');
                        }}
                      >
                        <span>{isArmed ? 'Armada' : 'Fijar'}</span>
                      </TacticalButton>
                    </div>
                  </ChamferPanel>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 2: ACTIVE SOLO BATTLE WITH POKÉMON DS × ENDFIELD COMMAND CONSOLE
         ======================================================================== */}
      {activeTab === 'battle' && (
        <div className="space-y-4">
          {!battle ? (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-8 bg-white dark:bg-[#161B24] text-center space-y-3"
            >
              <Swords className="w-9 h-9 mx-auto text-[#525866]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#111316] dark:text-white">
                Ningún combate activo
              </h2>
              <p className="text-xs text-[#525866] dark:text-[#94A3B8] max-w-md mx-auto">
                Vuelve a la consola principal para iniciar la Torre Infinita o una Copa Táctica.
              </p>
              <TacticalButton type="button" variant="primary" onClick={() => setActiveTab('cups')}>
                Volver al Coliseo
              </TacticalButton>
            </ChamferPanel>
          ) : (
            <div className="space-y-4">
              {/* Round & Weather Bar */}
              <div className="p-3 bg-[#14171D] text-white border border-[#2D3542] flex flex-wrap items-center justify-between gap-3 font-mono-num text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">
                    RONDA {battle.round}
                  </span>
                  <span className="font-display font-bold text-sm">{battle.encounterTitle}</span>
                  <span className="inline-flex items-center gap-1.5 text-[#CBD2D9]">
                    {renderWeatherIcon(battle.weather)}
                    <span>{ARENA_WEATHER_VISUALS[battle.weather].label}</span>
                  </span>
                </div>
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setBattle(null);
                    setActiveTab('cups');
                  }}
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Huir al Coliseo</span>
                </TacticalButton>
              </div>

              {/* Match End Banner */}
              {(battle.status === 'player-won' || battle.status === 'enemy-won') && (
                <ChamferPanel
                  variant="dark"
                  cut="md"
                  showMarks
                  innerClassName="p-5 border border-[#FFE600]/60 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-mono-num text-xs uppercase text-[#FFE600]">
                      {battle.status === 'player-won' ? 'VICTORIA' : 'DERROTA'}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {battle.status === 'player-won'
                        ? `¡Has ganado ${calculateArenaVictoryCoins(battle)} monedas!`
                        : `${battle.enemy.name} ganó este combate.`}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {battle.status === 'player-won' && battle.mode === 'tower' && (
                      <TacticalButton
                        type="button"
                        variant="hazard"
                        onClick={() => {
                          const nextFl = (battle.floor ?? 1) + 1;
                          launchEncounter(
                            generateTowerFloorEncounter(nextFl, () => 0.43),
                            'tower',
                            nextFl
                          );
                        }}
                      >
                        <Crown className="w-4 h-4" aria-hidden="true" />
                        <span>Siguiente Piso ({(battle.floor ?? 1) + 1})</span>
                      </TacticalButton>
                    )}
                    <TacticalButton
                      type="button"
                      variant="outline"
                      onClick={() => setActiveTab('cups')}
                      className="border-white/30 text-white hover:bg-white/10"
                    >
                      Volver al Coliseo
                    </TacticalButton>
                  </div>
                </ChamferPanel>
              )}

              {/* Enemy & Player Stage */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <BenchStrip side={battle.player} label="Tu equipo" />
                  <FighterStageCard
                    fighter={battle.player.fighters[battle.player.activeIndex]}
                    energy={battle.player.energy}
                    hitShake={hitPulseKey > 0 && hitPulseKey % 2 === 1}
                    onInspect={() => {
                      const active = battle.player.fighters[battle.player.activeIndex];
                      const owned = state.cards.find((c) => c.instanceId === active.instanceId);
                      onInspectCard(
                        owned ?? {
                          instanceId: active.instanceId,
                          cardId: active.cardId,
                          finishId: active.finishId,
                          serial: 1,
                          pulledAt: new Date().toISOString(),
                        }
                      );
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <BenchStrip side={battle.enemy} label={`Rival (${battle.enemy.name})`} />
                  <FighterStageCard
                    fighter={battle.enemy.fighters[battle.enemy.activeIndex]}
                    energy={battle.enemy.energy}
                    isEnemy
                    hitShake={hitPulseKey > 0}
                    onInspect={() => {
                      const active = battle.enemy.fighters[battle.enemy.activeIndex];
                      onInspectCard({
                        instanceId: active.instanceId,
                        cardId: active.cardId,
                        finishId: active.finishId,
                        serial: 1,
                        pulledAt: new Date().toISOString(),
                      });
                    }}
                  />
                </div>
              </div>

              {/* Rival Intent Strip */}
              {battle.status === 'active' && (
                <div className="px-3.5 py-2.5 bg-[#1C1216] border border-[#DC2626]/50 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                  <span>
                    <strong className="text-[#F87171]">Siguiente jugada rival:</strong>{' '}
                    <span className="text-[#FFE600]">{battle.enemyIntent.label}</span>
                  </span>
                  <span className="text-[#CBD2D9]">{battle.enemyIntent.detail}</span>
                </div>
              )}

              {/* Forced Switch if Player Active Fainted */}
              {battle.status === 'forced-switch-player' && (
                <ChamferPanel
                  variant="light"
                  cut="sm"
                  showMarks
                  innerClassName="p-4 bg-[#FFFBEB] dark:bg-[#241E0A] space-y-2"
                >
                  <h3 className="font-display text-sm font-bold text-[#92400E] dark:text-[#FFE600]">
                    Elige tu siguiente Pokémon:
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {battle.player.fighters.map((f, idx) =>
                      f.hp > 0 && idx !== battle.player.activeIndex ? (
                        <TacticalButton
                          key={f.instanceId}
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            soundEngine.playCardSlide(0.9);
                            setBattle((prev) => (prev ? resolveForcedPlayerSwitch(prev, idx) : null));
                          }}
                        >
                          Enviar a {f.title} ({f.type} · {f.hp} PS)
                        </TacticalButton>
                      ) : null
                    )}
                  </div>
                </ChamferPanel>
              )}

              {/* POKÉMON DS × ENDFIELD BATTLE COMMAND CONSOLE */}
              {battle.status === 'active' && (() => {
                const pActive = battle.player.fighters[battle.player.activeIndex];
                const eActive = battle.enemy.fighters[battle.enemy.activeIndex];
                const quickEff = getElementEffectiveness(
                  pActive.type,
                  eActive.type,
                  eActive.secondaryType
                );
                const sigEff = getElementEffectiveness(
                  pActive.moveType,
                  eActive.type,
                  eActive.secondaryType
                );
                const canSignature = battle.player.energy >= pActive.moveCost;
                const benchAlive = battle.player.fighters
                  .map((f, idx) => ({ f, idx }))
                  .filter(({ f, idx }) => idx !== battle.player.activeIndex && f.hp > 0);

                return (
                  <ChamferPanel
                    variant="dark"
                    cut="md"
                    showMarks
                    innerClassName="bg-[#161B24] p-4 sm:p-5 space-y-4 arena-console-mesh"
                  >
                    {/* Center Primary Attack Core: Quick + Signature */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleSoloAction({ type: 'quick' })}
                        data-testid="arena-action-quick"
                        className="group p-[1.5px] chamfer-btn bg-[#DC2626] hover:bg-[#F87171] transition-colors cursor-pointer"
                      >
                        <div className="chamfer-btn tactical-sweep bg-[#271115] group-hover:bg-[#38161B] px-4 py-3.5 text-left space-y-1">
                          <div className="flex items-center justify-between gap-2 font-mono-num text-sm font-bold text-white">
                            <span className="inline-flex items-center gap-2">
                              <Swords className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
                              <span>LUCHAR · Ataque {pActive.type}</span>
                            </span>
                            <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] text-xs font-bold">
                              +1 ⚡
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-[#4ADE80]">
                            {quickEff.verdict} (×{quickEff.multiplier}) · Carga energía
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!canSignature}
                        onClick={() => handleSoloAction({ type: 'signature' })}
                        data-testid="arena-action-signature"
                        className={`group p-[1.5px] chamfer-btn transition-colors ${
                          canSignature
                            ? 'bg-[#FFE600] hover:bg-white cursor-pointer'
                            : 'bg-[#334155] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="chamfer-btn tactical-sweep bg-[#231D08] px-4 py-3.5 text-left space-y-1">
                          <div className="flex items-center justify-between gap-2 font-mono-num text-sm font-bold text-white">
                            <span className="truncate inline-flex items-center gap-2">
                              <Flame className="w-4 h-4 text-[#FFE600] shrink-0" aria-hidden="true" />
                              <span className="truncate">{pActive.moveName}</span>
                            </span>
                            <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] text-xs font-bold shrink-0">
                              -{pActive.moveCost} ⚡
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-[#FFE600]">
                            {pActive.moveType} · {pActive.movePower}% potencia · {sigEff.verdict}
                          </div>
                        </div>
                      </button>
                    </div>

                    {/* Bottom Angled Wing Keys: Guard (Blue) & Pokémon Relay (Green) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleSoloAction({ type: 'guard' })}
                        data-testid="arena-action-guard"
                        className="group p-[1.5px] chamfer-wing-left bg-[#0284C7] hover:bg-[#38BDF8] transition-colors cursor-pointer"
                      >
                        <div className="chamfer-wing-left bg-[#0E1B29] group-hover:bg-[#132538] px-4 py-3 flex items-center justify-between gap-2 text-left">
                          <div>
                            <div className="font-mono-num text-[10px] text-[#BAE6FD]">
                              Mitiga 45% + Contraataque
                            </div>
                            <div className="font-display text-sm sm:text-base font-bold text-[#38BDF8]">
                              GUARDIA & CONTRA (+2 ⚡)
                            </div>
                          </div>
                          <Shield className="w-5 h-5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={benchAlive.length === 0}
                        onClick={() => {
                          soundEngine.playUiSwitch('toggle');
                          setRelayDrawerOpen((v) => !v);
                        }}
                        className={`group p-[1.5px] chamfer-wing-right transition-colors ${
                          benchAlive.length > 0
                            ? 'bg-[#16A34A] hover:bg-[#4ADE80] cursor-pointer'
                            : 'bg-[#334155] opacity-45 cursor-not-allowed'
                        }`}
                      >
                        <div className="chamfer-wing-right bg-[#0D2116] group-hover:bg-[#122D1E] px-4 py-3 flex items-center justify-between gap-2 text-left">
                          <div>
                            <div className="font-mono-num text-[10px] text-[#BBF7D0]">
                              +Escudo y +12% ATQ al entrar
                            </div>
                            <div className="font-display text-sm sm:text-base font-bold text-[#4ADE80]">
                              POKÉMON · RELEVO ({benchAlive.length})
                            </div>
                          </div>
                          <ArrowLeftRight className="w-5 h-5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                        </div>
                      </button>
                    </div>

                    {/* Bench Relay Teammates Row */}
                    {(relayDrawerOpen || benchAlive.length > 0) && benchAlive.length > 0 && (
                      <div className="pt-2 border-t border-white/15 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono-num text-[#CBD2D9]">
                          Enviar al campo:
                        </span>
                        {benchAlive.map(({ f, idx }) => (
                          <TacticalButton
                            key={f.instanceId}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleSoloAction({ type: 'relay', targetIndex: idx })}
                            className="border-[#4ADE80]/50 text-white hover:bg-[#16A34A]"
                          >
                            {f.title} ({f.type} · {f.hp} PS)
                          </TacticalButton>
                        ))}
                      </div>
                    )}
                  </ChamferPanel>
                );
              })()}

              {/* Compact Recent Combat Feed (expandable) */}
              <div className="p-3 bg-[#14171D] text-[#CBD2D9] border border-[#2D3542] text-xs font-mono-num space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#FFE600] font-bold">Últimos movimientos</span>
                  {battle.logs.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setLogExpanded((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <span>{logExpanded ? 'Ver menos' : `Ver todo (${battle.logs.length})`}</span>
                      {logExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {(logExpanded ? [...battle.logs].reverse() : [...battle.logs].slice(-3).reverse()).map(
                    (line, i) => (
                      <div key={`${i}-${line.slice(0, 12)}`}>• {line}</div>
                    )
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          TAB 3: PRIVATE 1V1 PVP ROOMS
         ======================================================================== */}
      {activeTab === 'pvp' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <TacticalButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setActiveTab('cups');
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver al Coliseo</span>
            </TacticalButton>
            <span className="font-mono-num text-xs text-[#525866] dark:text-[#94A3B8]">
              Tu escuadrón actual ({ownedSquadSlots}/3 propios) se usará en la sala
            </span>
          </div>

          {pvpRoom.errorMessage && (
            <div className="p-3 bg-[#FEF2F2] dark:bg-[#2A1114] border border-[#DC2626] text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-2">
              <span>{pvpRoom.errorMessage}</span>
              <button
                type="button"
                onClick={pvpRoom.clearError}
                className="underline font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          )}

          {pvpRoom.closedNotice && (
            <div className="p-3 bg-[#FFFBEB] dark:bg-[#241E0A] border border-[#D97706] text-xs text-[#92400E] dark:text-[#FDE68A]">
              {pvpRoom.closedNotice}
            </div>
          )}

          {!pvpRoom.room ? (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-5 sm:p-6 bg-white dark:bg-[#161B24] space-y-4"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#111316] dark:text-white">
                  Salas Privadas 1v1
                </h2>
                <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                  Duelo amistoso en tiempo real con código privado. Tus cartas nunca se apuestan ni se transfieren.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border border-[#CBD2D9] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] space-y-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-mono-num uppercase text-[#525866] dark:text-[#94A3B8]">
                      Tu nombre
                    </span>
                    <input
                      type="text"
                      value={pvpRoom.displayName}
                      onChange={(e) => pvpRoom.setDisplayName(e.target.value)}
                      maxLength={24}
                      className="w-full px-3 py-2 bg-white dark:bg-[#161B24] border border-[#CBD2D9] dark:border-[#343D4B] text-sm text-[#111316] dark:text-white"
                    />
                  </label>
                  <TacticalButton
                    type="button"
                    variant="primary"
                    onClick={() => void pvpRoom.createRoom()}
                    data-testid="arena-pvp-create-btn"
                    className="w-full justify-center"
                  >
                    <Swords className="w-4 h-4" aria-hidden="true" />
                    <span>Crear Sala 1v1</span>
                  </TacticalButton>
                </div>

                <div className="p-4 border border-[#CBD2D9] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] space-y-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-mono-num uppercase text-[#525866] dark:text-[#94A3B8]">
                      Código de sala rival
                    </span>
                    <input
                      type="text"
                      placeholder="Ej: A7X9K2"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      maxLength={8}
                      className="w-full px-3 py-2 bg-white dark:bg-[#161B24] border border-[#CBD2D9] dark:border-[#343D4B] text-sm font-mono-num tracking-widest text-[#111316] dark:text-white"
                    />
                  </label>
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    onClick={() => void pvpRoom.joinRoom(joinCodeInput)}
                    data-testid="arena-pvp-join-btn"
                    className="w-full justify-center"
                  >
                    <span>Unirse por Código</span>
                  </TacticalButton>
                </div>
              </div>
            </ChamferPanel>
          ) : (() => {
            const r = pvpRoom.room;
            const mySeat = r.host.clientId === pvpRoom.clientId ? 'host' : 'guest';
            const me = mySeat === 'host' ? r.host : r.guest;
            const rival = mySeat === 'host' ? r.guest : r.host;

            return (
              <div className="space-y-4">
                <div className="p-4 bg-[#14171D] text-white border border-[#2D3542] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono-num text-xs text-[#94A3B8]">SALA:</span>
                    <span className="px-3 py-1 bg-[#FFE600] text-[#111316] font-mono-num text-base font-bold tracking-widest">
                      {r.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(r.code);
                        setCopiedCode(true);
                        window.setTimeout(() => setCopiedCode(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-mono-num text-[#CBD2D9] hover:text-[#FFE600] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>

                  <TacticalButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={pvpRoom.leaveRoom}
                    className="border-white/30 text-white hover:bg-white/10"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salir de sala</span>
                  </TacticalButton>
                </div>

                {(r.status === 'waiting' || r.status === 'squad_select') && (
                  <ChamferPanel
                    variant="light"
                    cut="md"
                    showMarks
                    innerClassName="p-5 bg-white dark:bg-[#161B24] space-y-4"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 border border-[#CBD2D9] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono-num">
                          <span className="font-bold">{me?.name} (Tú)</span>
                          <span
                            className={`px-2 py-0.5 font-bold ${
                              me?.ready ? 'bg-[#16A34A] text-white' : 'bg-[#64748B] text-white'
                            }`}
                          >
                            {me?.ready ? 'LISTO' : 'PREPARANDO'}
                          </span>
                        </div>
                        <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                          Equipo: {me?.squad.map((s) => CARD_MAP[s.cardId]?.title ?? s.cardId).join(' · ') || 'Ninguno'}
                        </p>
                      </div>

                      <div className="p-4 border border-[#CBD2D9] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono-num">
                          <span className="font-bold">
                            {rival ? rival.name : 'Esperando rival...'}
                          </span>
                          {rival && (
                            <span
                              className={`px-2 py-0.5 font-bold ${
                                rival.ready ? 'bg-[#16A34A] text-white' : 'bg-[#64748B] text-white'
                              }`}
                            >
                              {rival.ready ? 'LISTO' : 'ELIGIENDO'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                          {rival
                            ? `${rival.squad.length}/3 Pokémon listos.`
                            : 'Comparte el código de sala con tu amigo.'}
                        </p>
                      </div>
                    </div>

                    {r.status === 'squad_select' && me && (
                      <div className="flex justify-end">
                        <TacticalButton
                          type="button"
                          variant={me.ready ? 'outline' : 'hazard'}
                          onClick={() => pvpRoom.setReady(!me.ready)}
                          data-testid="arena-pvp-ready-btn"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>{me.ready ? 'Cancelar listo' : '¡Listo para combatir!'}</span>
                        </TacticalButton>
                      </div>
                    )}
                  </ChamferPanel>
                )}

                {(r.status === 'battling' || r.status === 'finished') && r.battle && (() => {
                  const b = r.battle;
                  const mySide = mySeat === 'host' ? b.host : b.guest;
                  const oppSide = mySeat === 'host' ? b.guest : b.host;
                  const myNeedsSwitch = mySeat === 'host' ? b.hostNeedsSwitch : b.guestNeedsSwitch;
                  const oppNeedsSwitch = mySeat === 'host' ? b.guestNeedsSwitch : b.hostNeedsSwitch;
                  const myPending = me?.pendingAction;
                  const myActive = mySide.fighters[mySide.activeIndex];
                  const oppActive = oppSide.fighters[oppSide.activeIndex];

                  return (
                    <div className="space-y-4">
                      {r.status === 'finished' && (
                        <ChamferPanel
                          variant="dark"
                          cut="md"
                          showMarks
                          innerClassName="p-5 flex flex-wrap items-center justify-between gap-4 border border-[#FFE600]/60"
                        >
                          <div>
                            <p className="font-mono-num text-xs text-[#FFE600]">DUELO FINALIZADO</p>
                            <h3 className="font-display text-2xl font-bold text-white">
                              {b.winnerSeat === mySeat
                                ? '¡Victoria! (+95 monedas)'
                                : `${oppSide.name} ganó (+35 monedas)`}
                            </h3>
                          </div>
                          <TacticalButton
                            type="button"
                            variant="hazard"
                            onClick={pvpRoom.requestRematch}
                          >
                            <RefreshCw className="w-4 h-4" aria-hidden="true" />
                            <span>Revancha</span>
                          </TacticalButton>
                        </ChamferPanel>
                      )}

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <BenchStrip side={mySide} label={`Tú (${mySide.name})`} />
                          <FighterStageCard fighter={myActive} energy={mySide.energy} />
                        </div>
                        <div className="space-y-2">
                          <BenchStrip side={oppSide} label={`Rival (${oppSide.name})`} />
                          <FighterStageCard fighter={oppActive} energy={oppSide.energy} isEnemy />
                        </div>
                      </div>

                      {r.status === 'battling' && myNeedsSwitch && (
                        <ChamferPanel
                          variant="light"
                          cut="sm"
                          showMarks
                          innerClassName="p-4 bg-[#FFFBEB] dark:bg-[#241E0A] space-y-2"
                        >
                          <p className="text-xs font-bold text-[#92400E] dark:text-[#FFE600]">
                            Elige tu Pokémon de relevo:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {mySide.fighters.map((f, idx) =>
                              f.hp > 0 && idx !== mySide.activeIndex ? (
                                <TacticalButton
                                  key={f.instanceId}
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  onClick={() => pvpRoom.submitForcedSwitch(idx)}
                                >
                                  {f.title} ({f.type} · {f.hp} PS)
                                </TacticalButton>
                              ) : null
                            )}
                          </div>
                        </ChamferPanel>
                      )}

                      {r.status === 'battling' && !myNeedsSwitch && (
                        <ChamferPanel
                          variant="dark"
                          cut="sm"
                          showMarks
                          innerClassName="p-4 bg-[#161B24] space-y-3 arena-console-mesh"
                        >
                          {oppNeedsSwitch ? (
                            <p className="text-xs font-mono-num text-[#CBD2D9]">
                              Esperando relevo de {oppSide.name}...
                            </p>
                          ) : myPending ? (
                            <p className="text-xs font-mono-num text-[#FFE600] font-semibold">
                              ✓ Jugada enviada. Esperando a {oppSide.name}...
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <TacticalButton
                                type="button"
                                variant="danger"
                                size="sm"
                                onClick={() => pvpRoom.submitAction({ type: 'quick' })}
                              >
                                <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ataque {myActive.type} (+1⚡)</span>
                              </TacticalButton>
                              <TacticalButton
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => pvpRoom.submitAction({ type: 'guard' })}
                                className="border-[#38BDF8]/50 text-[#38BDF8]"
                              >
                                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Guardia & Contra (+2⚡)</span>
                              </TacticalButton>
                              <TacticalButton
                                type="button"
                                variant="hazard"
                                size="sm"
                                disabled={mySide.energy < myActive.moveCost}
                                onClick={() => pvpRoom.submitAction({ type: 'signature' })}
                              >
                                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{myActive.moveName} (-{myActive.moveCost}⚡)</span>
                              </TacticalButton>
                              {mySide.fighters.map((f, idx) =>
                                f.hp > 0 && idx !== mySide.activeIndex ? (
                                  <TacticalButton
                                    key={f.instanceId}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      pvpRoom.submitAction({ type: 'relay', targetIndex: idx })
                                    }
                                    className="border-[#4ADE80]/50 text-[#4ADE80]"
                                  >
                                    Relevo → {f.title}
                                  </TacticalButton>
                                ) : null
                              )}
                            </div>
                          )}
                        </ChamferPanel>
                      )}

                      <div className="p-3 bg-[#14171D] text-[#CBD2D9] border border-[#2D3542] text-xs font-mono-num space-y-1">
                        <div className="text-[#FFE600] font-bold">Bitácora PvP · Ronda {b.round}</div>
                        {[...b.logs].slice(-4).reverse().map((line, idx) => (
                          <div key={`${idx}-${line.slice(0, 10)}`}>• {line}</div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
