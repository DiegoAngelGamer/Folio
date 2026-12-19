import { useEffect, useMemo, useState } from 'react';
import { Check, Coins, Compass, HelpCircle, Radio, RefreshCw, Search, ShieldAlert, Sparkles, Users, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  autoSelectBestSquad,
  calculateExpeditionReward,
  EXPEDITION_MISSION_MAP,
  formatMissionDuration,
  formatTelemetryOffset,
  getExpeditionMilestoneProgress,
  getExpeditionTelemetryEvents,
  getRouteTrace,
  isExpeditionEligibleDef,
  validateSquadForMission,
  type ExpeditionBoardState,
  type ExpeditionMissionDef,
} from '../utils/expeditionLogic';
import { CollectibleCard } from './CollectibleCard';
import {
  ChamferPanel,
  DiamondPips,
  TacticalButton,
  TacticalSectionHeader,
} from './TacticalUI';

interface ExpeditionCenterProps {
  state: CollectorState;
  board: ExpeditionBoardState;
  onDeployExpedition: (
    mission: ExpeditionMissionDef,
    cardInstanceIds: string[],
    rewardCoins: number
  ) => void;
  onClaimExpedition: () => void;
  onRotateMissions: () => void;
  onInspectCard?: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function mapNodeY(y: number): number {
  return y * 0.7 + 7;
}

export function ExpeditionCenter({
  state,
  board,
  onDeployExpedition,
  onClaimExpedition,
  onRotateMissions,
  onInspectCard,
  onOpenHelp,
}: ExpeditionCenterProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedMissionId, setSelectedMissionId] = useState<string>(
    () => board.missionIds[0] ?? ''
  );
  const [squadIds, setSquadIds] = useState<string[]>([]);
  const [autoSelectNotice, setAutoSelectNotice] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [seriesFilter, setSeriesFilter] = useState<string>('ALL');

  // Tick every 250ms while deployed or every 1000ms for board rotation countdown
  useEffect(() => {
    const intervalMs = board.activeExpedition ? 250 : 1000;
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [board.activeExpedition]);

  const offeredMissions = useMemo(
    () =>
      board.missionIds
        .map((id) => EXPEDITION_MISSION_MAP[id])
        .filter((m): m is ExpeditionMissionDef => Boolean(m)),
    [board.missionIds]
  );

  // Sync selectedMissionId if board rotated
  useEffect(() => {
    if (offeredMissions.length === 0) return;
    if (!offeredMissions.some((m) => m.id === selectedMissionId)) {
      setSelectedMissionId(offeredMissions[0].id);
    }
  }, [offeredMissions, selectedMissionId]);

  const activeMission = board.activeExpedition
    ? EXPEDITION_MISSION_MAP[board.activeExpedition.missionId] ?? null
    : null;

  const displayMission: ExpeditionMissionDef | null =
    activeMission ??
    offeredMissions.find((m) => m.id === selectedMissionId) ??
    offeredMissions[0] ??
    null;

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    state.cards.forEach((c) => map.set(c.instanceId, c));
    return map;
  }, [state.cards]);

  // Remove stale or ineligible squad IDs if cards were sold/fused elsewhere
  useEffect(() => {
    setSquadIds((prev) =>
      prev.filter((id) => {
        const inst = cardById.get(id);
        return inst ? isExpeditionEligibleDef(CARD_MAP[inst.cardId]) : false;
      })
    );
  }, [cardById]);

  const activeSquadCards = useMemo(() => {
    const ids = board.activeExpedition ? board.activeExpedition.cardInstanceIds : squadIds;
    return ids
      .map((id) => cardById.get(id))
      .filter((c): c is OwnedCardInstance => Boolean(c));
  }, [board.activeExpedition, squadIds, cardById]);

  const squadValidation = useMemo(() => {
    if (!displayMission) return null;
    return validateSquadForMission(displayMission.id, activeSquadCards);
  }, [displayMission, activeSquadCards]);

  const estimatedReward = useMemo(() => {
    if (!displayMission) return 0;
    if (board.activeExpedition) return board.activeExpedition.rewardCoins;
    return calculateExpeditionReward(displayMission.id, activeSquadCards);
  }, [displayMission, board.activeExpedition, activeSquadCards]);

  const activeProgress01 = useMemo(() => {
    const active = board.activeExpedition;
    if (!active) return 0;
    const total = Math.max(1, active.endsAt - active.startedAt);
    return Math.max(0, Math.min(1, (nowMs - active.startedAt) / total));
  }, [board.activeExpedition, nowMs]);

  const activeRemainingMs = board.activeExpedition
    ? Math.max(0, board.activeExpedition.endsAt - nowMs)
    : 0;
  const isExpeditionComplete = Boolean(board.activeExpedition && activeRemainingMs <= 0);

  const telemetryLogs = useMemo(() => {
    if (!activeMission || !board.activeExpedition) return [];
    return getExpeditionTelemetryEvents(activeMission, activeSquadCards, activeProgress01);
  }, [activeMission, board.activeExpedition, activeSquadCards, activeProgress01]);

  // Only external series (exclude Archivo Base completely)
  const eligibleOwnedCards = useMemo(
    () => state.cards.filter((c) => isExpeditionEligibleDef(CARD_MAP[c.cardId])),
    [state.cards]
  );

  const seriesList = useMemo(() => {
    const set = new Set<string>();
    eligibleOwnedCards.forEach((c) => {
      const def = CARD_MAP[c.cardId];
      if (def) set.add(def.series);
    });
    return ['ALL', ...Array.from(set)];
  }, [eligibleOwnedCards]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...eligibleOwnedCards]
      .sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order)
      .filter((instance) => {
        const def = CARD_MAP[instance.cardId];
        if (!def) return false;
        if (seriesFilter !== 'ALL' && def.series !== seriesFilter) return false;
        if (!q) return true;
        const finishName = FINISH_MAP[instance.finishId]?.name.toLowerCase() ?? '';
        return (
          def.title.toLowerCase().includes(q) ||
          def.series.toLowerCase().includes(q) ||
          finishName.includes(q)
        );
      });
  }, [eligibleOwnedCards, searchQuery, seriesFilter]);

  const handleToggleRosterCard = (instanceId: string) => {
    if (board.activeExpedition || !displayMission) return;
    const inst = cardById.get(instanceId);
    if (!inst || !isExpeditionEligibleDef(CARD_MAP[inst.cardId])) return;

    setSquadIds((prev) => {
      if (prev.includes(instanceId)) {
        return prev.filter((id) => id !== instanceId);
      }
      if (prev.length >= displayMission.maxSquad) {
        return [...prev.slice(1), instanceId];
      }
      return [...prev, instanceId];
    });
  };

  const handleAutoSelect = () => {
    if (board.activeExpedition || !displayMission) return;
    const picked = autoSelectBestSquad(displayMission.id, eligibleOwnedCards);
    if (!picked) {
      setAutoSelectNotice(
        'No tienes suficientes cartas elegibles que cumplan todas las restricciones de esta misión.'
      );
      return;
    }
    setAutoSelectNotice('');
    setSquadIds(picked.map((c) => c.instanceId));
  };

  const handleDeploy = () => {
    if (board.activeExpedition || !displayMission || !squadValidation?.valid) return;
    const reward = calculateExpeditionReward(displayMission.id, activeSquadCards);
    onDeployExpedition(
      displayMission,
      activeSquadCards.map((c) => c.instanceId),
      reward
    );
    setSquadIds([]);
    setAutoSelectNotice('');
  };

  const boardRotationMs = Math.max(0, board.expiresAt - nowMs);
  const routeTrace = displayMission
    ? getRouteTrace(displayMission.routeNodes, board.activeExpedition ? activeProgress01 : 0)
    : {
        point: { x: 14, y: 74 },
        lastCheckpointIndex: 0,
        lastCheckpoint: { x: 14, y: 74 },
        completedNodes: [],
        activeSegment: { from: { x: 14, y: 74 }, to: { x: 14, y: 74 } },
      };
  const squadMarker = routeTrace.point;

  const activeNodeIndex = displayMission
    ? Math.min(
        displayMission.routeNodes.length - 1,
        routeTrace.lastCheckpointIndex +
          (board.activeExpedition && activeProgress01 < 1 ? 1 : 0)
      )
    : 0;

  const ownedCardIdSet = useMemo(
    () => new Set(state.cards.map((c) => c.cardId)),
    [state.cards]
  );
  const milestone = useMemo(
    () => getExpeditionMilestoneProgress(board.completedCount, ownedCardIdSet),
    [board.completedCount, ownedCardIdSet]
  );

  return (
    <section className="space-y-6" data-testid="expedition-section">
      <TacticalSectionHeader
        title="Escuadrón de Expedición"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num">
            <span className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
              Completadas: <strong className="text-[#111316] dark:text-[#FFE600]">{board.completedCount}</strong>
            </span>
            {milestone.showCounter && (
              <div
                data-testid="expedition-milestone-counter"
                aria-label={`Contador de expediciones: ${milestone.current} de ${milestone.target}`}
                title={`Expediciones: ${milestone.current}/${milestone.target}`}
                className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9] flex flex-col gap-0.5 min-w-[116px]"
              >
                <div className="flex items-center justify-between gap-2 leading-none">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
                    Expediciones
                  </span>
                  <strong
                    className={
                      milestone.unlocked
                        ? 'text-[#B45309] dark:text-[#F5C97B]'
                        : 'text-[#111316] dark:text-white'
                    }
                  >
                    {milestone.current}/{milestone.target}
                  </strong>
                </div>
                <div className="w-full h-[2px] bg-[#E2E8F0] dark:bg-[#262D3A] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      milestone.unlocked
                        ? 'bg-[#D4AF37]'
                        : 'bg-[#111316] dark:bg-[#FFE600]'
                    }`}
                    style={{ width: `${Math.round(milestone.progress01 * 100)}%` }}
                  />
                </div>
              </div>
            )}
            {!board.activeExpedition && (
              <>
                <span className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
                  Rotación: <strong className="text-[#111316] dark:text-white">{formatCountdown(boardRotationMs)}</strong>
                </span>
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRotateMissions}
                  data-testid="rotate-missions-btn"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rotar rutas</span>
                </TacticalButton>
              </>
            )}
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-expedition"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Minimalist Arknights Tactical Sector Map + Physical Squad Card Display */}
        <div className="lg:col-span-7 space-y-5">
          {displayMission && (
            <ChamferPanel
              variant="dark"
              cut="lg"
              showMarks
              innerClassName="p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num uppercase tracking-[0.1em]">
                    <span
                      className={`px-1.5 py-0.5 font-bold whitespace-nowrap shrink-0 ${
                        displayMission.isSecretExclusive
                          ? 'bg-gradient-to-r from-[#F5C97B] via-[#F9A8D4] to-[#BAE6FD] text-[#0F1322]'
                          : 'bg-[#FFE600] text-[#111316]'
                      }`}
                    >
                      {displayMission.code}
                    </span>
                    <span
                      className={
                        displayMission.isSecretExclusive ? 'text-[#F5C97B]' : 'text-[#94A3B8]'
                      }
                    >
                      {displayMission.sector}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    {displayMission.title}
                  </h3>
                  <p className="text-xs text-[#CBD2D9] mt-0.5">{displayMission.briefing}</p>
                </div>

                <div className="text-right font-mono-num shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                      isExpeditionComplete
                        ? 'bg-[#FFE600] text-[#111316]'
                        : board.activeExpedition
                        ? 'bg-[#0EA5E9]/20 text-[#38BDF8] border border-[#38BDF8]/45'
                        : 'bg-white/10 text-[#CBD2D9]'
                    }`}
                  >
                    <Radio className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {isExpeditionComplete
                        ? 'EXTRACCIÓN LISTA'
                        : board.activeExpedition
                        ? `EN RUTA · ${formatCountdown(activeRemainingMs)}`
                        : `${formatMissionDuration(displayMission.durationSec)} · ${displayMission.difficulty}`}
                    </span>
                  </span>
                </div>
              </div>

              {/* Minimalist Arknights Vector Tactical Map */}
              <div className="relative bg-[#0B0E14] border border-[#2D3542] overflow-hidden">
                <svg
                  viewBox="0 0 100 84"
                  className="w-full h-[215px] sm:h-[250px] block"
                  role="img"
                  aria-label={`Mapa táctico de ${displayMission.title}`}
                >
                  <defs>
                    <pattern id="exp-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                      <path
                        d="M 10 0 L 0 0 0 10"
                        fill="none"
                        stroke="rgba(148, 163, 184, 0.12)"
                        strokeWidth="0.25"
                      />
                    </pattern>
                  </defs>
                  <rect x="0" y="0" width="100" height="84" fill="url(#exp-grid)" />

                  {/* Subtle Sector Topographic Arcs */}
                  <circle
                    cx="50"
                    cy="42"
                    r="34"
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="0.3"
                    strokeDasharray="1.5 2.5"
                  />
                  <line
                    x1="5"
                    y1="42"
                    x2="95"
                    y2="42"
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="0.25"
                  />
                  <line
                    x1="50"
                    y1="5"
                    x2="50"
                    y2="79"
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="0.25"
                  />

                  {/* Planned Route Base Dashed Polyline */}
                  <polyline
                    fill="none"
                    stroke="rgba(203, 210, 217, 0.32)"
                    strokeWidth="0.85"
                    strokeDasharray="2 1.6"
                    points={displayMission.routeNodes
                      .map((n) => `${n.x},${mapNodeY(n.y)}`)
                      .join(' ')}
                  />

                  {/* Previously Completed Legs (dimmed cyan trail up to last checkpoint) */}
                  {board.activeExpedition && routeTrace.completedNodes.length >= 2 && (
                    <polyline
                      fill="none"
                      points={routeTrace.completedNodes
                        .map((n) => `${n.x},${mapNodeY(n.y)}`)
                        .join(' ')}
                      stroke="rgba(56, 189, 248, 0.48)"
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Active Progress Line: Always connects LAST passed checkpoint to current position */}
                  {board.activeExpedition && (
                    <line
                      x1={routeTrace.activeSegment.from.x}
                      y1={mapNodeY(routeTrace.activeSegment.from.y)}
                      x2={routeTrace.activeSegment.to.x}
                      y2={mapNodeY(routeTrace.activeSegment.to.y)}
                      stroke="#FFE600"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                      data-testid="expedition-active-line"
                    />
                  )}

                  {/* Waypoint Nodes */}
                  {displayMission.routeNodes.map((node, idx) => {
                    const ny = mapNodeY(node.y);
                    const isFirst = idx === 0;
                    const isLast = idx === displayMission.routeNodes.length - 1;
                    const isActiveTarget = board.activeExpedition && idx === activeNodeIndex;
                    const isReached =
                      board.activeExpedition && idx <= routeTrace.lastCheckpointIndex;

                    return (
                      <g key={node.id}>
                        {isActiveTarget && !isExpeditionComplete && (
                          <circle
                            cx={node.x}
                            cy={ny}
                            r="3.2"
                            fill="none"
                            stroke="#FFE600"
                            strokeWidth="0.55"
                            className="animate-expedition-beacon"
                          />
                        )}
                        <rect
                          x={node.x - 1.6}
                          y={ny - 1.6}
                          width="3.2"
                          height="3.2"
                          transform={`rotate(45 ${node.x} ${ny})`}
                          fill={
                            isReached || isFirst
                              ? '#FFE600'
                              : isLast
                              ? '#1A1F29'
                              : '#141820'
                          }
                          stroke={isReached || isLast ? '#FFE600' : '#94A3B8'}
                          strokeWidth="0.6"
                        />
                        <text
                          x={node.x}
                          y={ny > 58 ? ny - 4.2 : ny + 6.4}
                          textAnchor="middle"
                          fill={isReached || isLast ? '#F8FAFC' : '#94A3B8'}
                          fontSize="3.1"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {node.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Moving Squad Diamond Unit Marker */}
                  {board.activeExpedition && (
                    <g
                      transform={`translate(${squadMarker.x}, ${mapNodeY(squadMarker.y)})`}
                      data-testid="expedition-squad-marker"
                    >
                      <circle r="4.2" fill="rgba(255, 230, 0, 0.18)" />
                      <polygon
                        points="0,-2.8 2.8,0 0,2.8 -2.8,0"
                        fill="#FFE600"
                        stroke="#111316"
                        strokeWidth="0.55"
                      />
                    </g>
                  )}
                </svg>

                {/* HUD Map Corner Coordinates */}
                <div className="px-3 py-2 border-t border-[#2D3542] bg-[#11151D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-[#94A3B8]">
                  <span>
                    Escuadrón:{' '}
                    <strong className="text-white">
                      {activeSquadCards.length > 0
                        ? `${activeSquadCards.length} carta(s)`
                        : `${displayMission.minSquad}–${displayMission.maxSquad} cartas`}
                    </strong>
                  </span>
                  <span>
                    Botín estimado:{' '}
                    <strong className="text-[#FFE600]">+{estimatedReward} monedas</strong>
                  </span>
                </div>
              </div>

              {/* Active Progress Bar + Claim Button */}
              {board.activeExpedition && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="text-[#CBD2D9]">
                        {isExpeditionComplete
                          ? 'Ruta completada al 100%'
                          : `Avance táctico: ${Math.round(activeProgress01 * 100)}%`}
                      </span>
                      <span className="text-[#FFE600] font-bold">
                        {formatCountdown(activeRemainingMs)}
                      </span>
                    </div>
                    <div className="h-2.5 bg-black/50 border border-white/15 overflow-hidden">
                      <div
                        className="h-full bg-[#FFE600] transition-all duration-200"
                        style={{ width: `${Math.round(activeProgress01 * 100)}%` }}
                      />
                    </div>
                  </div>

                  {isExpeditionComplete && (
                    <div className="flex justify-end">
                      <TacticalButton
                        type="button"
                        variant="hazard"
                        onClick={onClaimExpedition}
                        data-testid="claim-expedition-btn"
                      >
                        <Coins className="w-4 h-4" aria-hidden="true" />
                        <span>Finalizar y cobrar (+{board.activeExpedition.rewardCoins} monedas)</span>
                      </TacticalButton>
                    </div>
                  )}
                </div>
              )}
            </ChamferPanel>
          )}

          {/* Physical Squad Card Display (Below Map on Left Side) */}
          {displayMission && (
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              innerClassName="p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#111316] dark:text-[#FFE600]" aria-hidden="true" />
                  <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#111316] dark:text-[#F8FAFC] font-semibold">
                    Escuadrón asignado ({activeSquadCards.length}/{displayMission.maxSquad})
                  </span>
                </div>
                <span className="text-[11px] font-mono-num text-[#4B5563] dark:text-[#94A3B8]">
                  {board.activeExpedition ? 'En operación' : `Mín. ${displayMission.minSquad} cartas`}
                </span>
              </div>

              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-start"
                data-testid="expedition-squad-display"
              >
                {Array.from({ length: displayMission.maxSquad }).map((_, idx) => {
                  const card = activeSquadCards[idx];
                  const def = card ? CARD_MAP[card.cardId] : null;
                  const finish = card ? FINISH_MAP[card.finishId] : null;
                  const isRequiredSlot = idx < displayMission.minSquad;

                  return (
                    <div
                      key={card ? card.instanceId : `empty-${idx}`}
                      className="flex flex-col items-center gap-2"
                      data-testid={`squad-slot-${idx}`}
                    >
                      {card && def && finish ? (
                        <>
                          <div className="w-full max-w-[144px] mx-auto">
                            <CollectibleCard
                              card={def}
                              finishId={card.finishId}
                              serial={card.serial}
                              pulledAt={card.pulledAt}
                              fluidSize
                              interactiveTilt
                              onClick={onInspectCard ? () => onInspectCard(card) : undefined}
                            />
                          </div>
                          <div className="w-full max-w-[144px] text-center space-y-1">
                            <p className="font-display text-xs font-bold text-[#111316] dark:text-[#F8FAFC] truncate">
                              {def.title}
                            </p>
                            <p className="font-mono-num text-[10px] text-[#525866] dark:text-[#94A3B8] truncate">
                              {finish.name}
                            </p>
                            {!board.activeExpedition && (
                              <button
                                type="button"
                                onClick={() => handleToggleRosterCard(card.instanceId)}
                                aria-label={`Quitar ${def.title} del escuadrón`}
                                className="inline-flex items-center justify-center gap-1 px-2 py-0.5 text-[10px] font-mono-num border border-[#CBD2D9] dark:border-[#2E3644] text-[#525866] dark:text-[#CBD2D9] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:border-[#FCA5A5] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                                <span>Quitar</span>
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="w-full max-w-[144px] aspect-[63/88] border border-dashed border-[#CBD2D9] dark:border-[#2E3644] bg-[#F8FAFC] dark:bg-[#141820] flex flex-col items-center justify-center p-2 text-center">
                          <span className="font-mono-num text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                            Ranura 0{idx + 1}
                          </span>
                          <span className="font-mono-num text-[10px] text-[#94A3B8] dark:text-[#64748B] mt-1">
                            {isRequiredSlot ? 'Obligatoria' : 'Opcional'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </ChamferPanel>
          )}
        </div>

        {/* Right: 3 Mission Selector + (Formación when idle OR Live Telemetry when route active) */}
        <div className="lg:col-span-5 space-y-5">
          {/* 3 Mission Options (1 Free + 2 Restricted) */}
          <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
              <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#4B5563] dark:text-[#94A3B8]">
                Misiones activas (elige 1 de 3)
              </span>
              <span className="text-[11px] font-mono-num text-[#111316] dark:text-[#FFE600]">
                1 Libre + 2 Tácticas
              </span>
            </div>

            <div className="space-y-2.5">
              {offeredMissions.map((mission) => {
                const isSelected = displayMission?.id === mission.id;
                const validation = validateSquadForMission(mission.id, activeSquadCards);
                return (
                  <button
                    key={mission.id}
                    type="button"
                    disabled={Boolean(board.activeExpedition)}
                    onClick={() => {
                      setSelectedMissionId(mission.id);
                      setAutoSelectNotice('');
                    }}
                    data-testid={`mission-card-${mission.id}`}
                    className={`w-full text-left p-3 border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      mission.isSecretExclusive
                        ? isSelected
                          ? 'bg-gradient-to-br from-[#0F1322] via-[#1B172B] to-[#12202E] border-[#F5C97B] text-[#FDF8EE] shadow-[0_0_24px_-8px_rgba(245,201,123,0.45)]'
                          : 'bg-gradient-to-br from-[#FDF8EE] via-[#FDF2F8] to-[#F0F9FF] dark:from-[#121626] dark:via-[#1C1628] dark:to-[#101E2B] border-[#EAB308]/65 dark:border-[#F5C97B]/55 hover:border-[#F5C97B] text-[#0F1322] dark:text-[#FDF8EE]'
                        : isSelected
                        ? 'bg-[#111316] dark:bg-[#0D1015] border-[#FFE600] text-white'
                        : 'bg-[#F8FAFC] dark:bg-[#1B212C] border-[#CBD2D9] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#FFE600] text-[#111316] dark:text-[#F1F5F9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono-num text-[10px] px-1.5 py-0.5 font-bold shrink-0 whitespace-nowrap ${
                            mission.isSecretExclusive
                              ? 'bg-gradient-to-r from-[#F5C97B] via-[#F9A8D4] to-[#BAE6FD] text-[#0F1322]'
                              : 'bg-[#FFE600] text-[#111316]'
                          }`}
                        >
                          {mission.isFree ? 'LIBRE' : mission.code}
                        </span>
                        <span className="font-display font-bold text-sm truncate">
                          {mission.title}
                        </span>
                      </div>
                      <span
                        className={`font-mono-num text-xs font-bold shrink-0 ${
                          mission.isSecretExclusive
                            ? 'text-[#B45309] dark:text-[#F5C97B]'
                            : 'text-[#B45309] dark:text-[#FFE600]'
                        }`}
                      >
                        +{mission.baseRewardCoins}m
                      </span>
                    </div>

                    <div
                      className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-num ${
                        isSelected ? 'text-[#CBD2D9]' : 'text-[#4B5563] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span>{formatMissionDuration(mission.durationSec)}</span>
                      <span>
                        {mission.minSquad === mission.maxSquad
                          ? `${mission.minSquad} cartas`
                          : `${mission.minSquad}–${mission.maxSquad} cartas`}
                      </span>
                      <span>{mission.difficulty}</span>
                    </div>

                    {mission.isFree ? (
                      <p
                        className={`mt-1.5 text-[11px] ${
                          isSelected ? 'text-[#FFE600]' : 'text-[#047857] dark:text-[#34D399]'
                        }`}
                      >
                        ✓ Sin restricciones de serie ni acabado
                      </p>
                    ) : (
                      <div className="mt-1.5 space-y-1">
                        {mission.rules.map((r) => {
                          const matched = validation.ruleResults.find((res) => res.id === r.id);
                          const passed = matched?.passed ?? false;
                          return (
                            <p
                              key={r.id}
                              className={`text-[11px] flex items-center gap-1.5 ${
                                passed
                                  ? 'text-[#34D399]'
                                  : isSelected
                                  ? 'text-[#FCD34D]'
                                  : 'text-[#B45309] dark:text-[#FBBF24]'
                              }`}
                            >
                              {passed ? (
                                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{r.label}</span>
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </ChamferPanel>

          {/* Bottom-Right Panel: Live Telemetry while route is active, otherwise Formación */}
          {board.activeExpedition ? (
            <ChamferPanel variant="slate" cut="md" showMarks innerClassName="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#111316] dark:text-[#FFE600]" aria-hidden="true" />
                  <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#111316] dark:text-[#F8FAFC] font-semibold">
                    Registros de telemetría
                  </span>
                </div>
                <DiamondPips
                  filled={Math.max(1, Math.round(activeProgress01 * 5))}
                  total={5}
                  tone="dark"
                />
              </div>

              <div
                className="space-y-2 max-h-80 overflow-y-auto pr-1"
                data-testid="expedition-telemetry-log"
              >
                {[...telemetryLogs].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-xs flex items-start gap-2.5 animate-tactical-panel"
                  >
                    <span className="font-mono-num text-[10px] px-1.5 py-0.5 bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] font-bold shrink-0 whitespace-nowrap">
                      {formatTelemetryOffset(entry.timestampOffsetSec)} · {entry.tag}
                    </span>
                    <span className="text-[#111316] dark:text-[#E2E8F0] leading-snug">
                      {entry.message}
                    </span>
                  </div>
                ))}
              </div>
            </ChamferPanel>
          ) : (
            displayMission && (
              <ChamferPanel
                variant="light"
                cut="md"
                showMarks
                innerClassName="p-4 space-y-4"
              >
                <div
                  className="flex items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2"
                  data-testid="expedition-formation-panel"
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#111316] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#111316] dark:text-[#F8FAFC] font-semibold">
                      Formación ({activeSquadCards.length}/{displayMission.maxSquad})
                    </span>
                  </div>
                  <span className="text-[10px] font-mono-num px-1.5 py-0.5 bg-[#F1F5F9] dark:bg-[#232A36] text-[#4B5563] dark:text-[#CBD2D9]">
                    Sin Base, Pokémon ni Balatro
                  </span>
                </div>

                {/* Validation Feedback */}
                {squadValidation && (
                  <div className="space-y-1 text-[11px]">
                    <p
                      className={`font-mono-num ${
                        squadValidation.sizeOk
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-[#B45309] dark:text-[#FBBF24]'
                      }`}
                    >
                      {squadValidation.sizeOk ? '✓' : '•'} {squadValidation.sizeMessage}
                    </p>
                    {squadValidation.ruleResults.map((rule) => (
                      <p
                        key={rule.id}
                        className={
                          rule.passed
                            ? 'text-[#047857] dark:text-[#34D399]'
                            : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                        }
                      >
                        {rule.passed ? '✓' : '✕'} {rule.label}
                      </p>
                    ))}
                  </div>
                )}

                {autoSelectNotice && (
                  <p className="text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                    {autoSelectNotice}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <TacticalButton
                    type="button"
                    variant="outline"
                    disabled={eligibleOwnedCards.length === 0}
                    onClick={handleAutoSelect}
                    className="sm:shrink-0"
                    data-testid="auto-select-expedition-btn"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Auto-elegir</span>
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    disabled={!squadValidation?.valid}
                    onClick={handleDeploy}
                    className="flex-1"
                    data-testid="deploy-expedition-btn"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Desplegar escuadrón (+{estimatedReward} monedas)
                    </span>
                  </TacticalButton>
                </div>

                {/* Roster Picker (strictly excluding Archivo Base) */}
                <div className="space-y-2.5 pt-2 border-t border-[#CBD2D9] dark:border-[#2E3644]">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search
                        className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filtrar carta o acabado..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#101319] border border-[#CBD2D9] dark:border-[#2E3644] text-[#111316] dark:text-[#F1F5F9] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                      />
                    </div>
                    <select
                      value={seriesFilter}
                      onChange={(e) => setSeriesFilter(e.target.value)}
                      aria-label="Filtrar escuadrón por serie"
                      className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#101319] border border-[#CBD2D9] dark:border-[#2E3644] text-[#111316] dark:text-[#F1F5F9]"
                    >
                      {seriesList.map((s) => (
                        <option key={s} value={s}>
                          {s === 'ALL' ? 'Series externas' : s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {eligibleOwnedCards.length === 0 ? (
                    <p className="text-xs text-[#4B5563] dark:text-[#94A3B8] py-3 border border-dashed border-[#CBD2D9] dark:border-[#2E3644] px-3 text-center">
                      Necesitas cartas de series externas (no pertenecientes a <strong>Archivo Base</strong>, <strong>Pokémon</strong> ni <strong>Balatro</strong>) para desplegar un escuadrón.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                      {filteredRoster.map((card) => {
                        const def = CARD_MAP[card.cardId];
                        const finish = FINISH_MAP[card.finishId];
                        if (!def || !finish) return null;
                        const isPicked = squadIds.includes(card.instanceId);
                        return (
                          <button
                            key={card.instanceId}
                            type="button"
                            onClick={() => handleToggleRosterCard(card.instanceId)}
                            data-testid={`roster-card-${card.instanceId}`}
                            className={`w-full text-left px-2.5 py-2 border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isPicked
                                ? 'bg-[#FFE600]/20 border-[#111316] dark:border-[#FFE600] text-[#111316] dark:text-white font-semibold'
                                : 'bg-white dark:bg-[#161A22] border-[#DCE1E7] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#FFE600] text-[#111316] dark:text-[#E2E8F0]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate">{def.title}</span>
                              <span className="block font-mono-num text-[10px] text-[#525866] dark:text-[#94A3B8]">
                                {def.series} · {finish.name}
                              </span>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 font-mono-num text-[10px] shrink-0 ${
                                isPicked
                                  ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] font-bold'
                                  : 'bg-[#F1F5F9] dark:bg-[#232A36] text-[#4B5563] dark:text-[#CBD2D9]'
                              }`}
                            >
                              {isPicked ? 'EN EQUIPO' : '+ ASIGNAR'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </ChamferPanel>
            )
          )}
        </div>
      </div>
    </section>
  );
}
