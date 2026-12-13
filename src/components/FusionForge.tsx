import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Flame, HelpCircle, Lock, Sparkles } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  PRODIGIOUS_FUSION_COST,
  executeCardFusion,
  executeProdigiousFusion,
  getFusionCandidates,
  getProdigiousFusionCandidates,
  type FusionCandidateGroup,
  type ProdigiousFusionCandidate,
} from '../utils/fusionLogic';
import { getPinnedInstanceIds } from '../utils/gameLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import {
  ChamferPanel,
  DiamondPips,
  TacticalButton,
  TacticalOrnamentStrip,
  TacticalSectionHeader,
} from './TacticalUI';

interface FusionForgeProps {
  state: CollectorState;
  deployedCardIds?: Set<string>;
  onFuseCards: (consumedIds: string[], forgedCard: OwnedCardInstance) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onGoToPacks: () => void;
  onOpenHelp?: () => void;
}

type ForgeMode = 'standard' | 'prodigious';
type ForgePhase = 'idle' | 'converging' | 'quenched';

export function FusionForge({
  state,
  deployedCardIds,
  onFuseCards,
  onInspectCard,
  onGoToPacks,
  onOpenHelp,
}: FusionForgeProps) {
  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const candidates = useMemo(
    () => getFusionCandidates(state.cards, lockedIds),
    [state.cards, lockedIds]
  );

  const prodigiousCandidates = useMemo(
    () => getProdigiousFusionCandidates(state.cards, lockedIds),
    [state.cards, lockedIds]
  );

  const [forgeMode, setForgeMode] = useState<ForgeMode>('standard');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<string[]>([]);
  const [selectedProdigiousId, setSelectedProdigiousId] = useState<string>('');
  const [selectedProdigiousInstanceIds, setSelectedProdigiousInstanceIds] = useState<string[]>([]);
  const [phase, setPhase] = useState<ForgePhase>('idle');
  const [forgedResult, setForgedResult] = useState<OwnedCardInstance | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const timerRef = useRef<number>(0);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  const activeGroup: FusionCandidateGroup | null = useMemo(() => {
    if (candidates.length === 0) return null;
    return candidates.find((g) => g.card.id === selectedCardId) ?? candidates[0];
  }, [candidates, selectedCardId]);

  const activeProdigiousGroup: ProdigiousFusionCandidate | null = useMemo(() => {
    if (prodigiousCandidates.length === 0) return null;
    return (
      prodigiousCandidates.find((g) => g.prodigiousCard.id === selectedProdigiousId) ??
      prodigiousCandidates[0]
    );
  }, [prodigiousCandidates, selectedProdigiousId]);

  // Keep standard selectedInstanceIds synchronized when activeGroup or eligibleCopies change
  useEffect(() => {
    if (phase !== 'idle') return;
    if (!activeGroup) {
      setSelectedInstanceIds([]);
      return;
    }
    const validIds = new Set(activeGroup.eligibleCopies.map((c) => c.instanceId));
    setSelectedInstanceIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id)).slice(0, 3);
      if (kept.length === 3) return kept;
      return activeGroup.eligibleCopies.slice(0, 3).map((c) => c.instanceId);
    });
  }, [activeGroup, phase]);

  // Keep prodigious selectedProdigiousInstanceIds synchronized
  useEffect(() => {
    if (phase !== 'idle') return;
    if (!activeProdigiousGroup) {
      setSelectedProdigiousInstanceIds([]);
      return;
    }
    const validIds = new Set(activeProdigiousGroup.eligibleCopies.map((c) => c.instanceId));
    setSelectedProdigiousInstanceIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id)).slice(0, PRODIGIOUS_FUSION_COST);
      if (kept.length === Math.min(PRODIGIOUS_FUSION_COST, activeProdigiousGroup.eligibleCopies.length)) {
        return kept;
      }
      return activeProdigiousGroup.eligibleCopies
        .slice(0, PRODIGIOUS_FUSION_COST)
        .map((c) => c.instanceId);
    });
  }, [activeProdigiousGroup, phase]);

  const readyCount = candidates.filter((g) => g.isReady).length;
  const prodigiousReadyCount = prodigiousCandidates.filter((g) => g.isReady).length;

  const handleSwitchMode = (nextMode: ForgeMode) => {
    if (phase === 'converging' || nextMode === forgeMode) return;
    soundEngine.playUiSwitch('tab');
    setForgeMode(nextMode);
    setErrorMessage('');
    setForgedResult(null);
    setPhase('idle');
  };

  const handleSelectGroup = (cardId: string) => {
    if (phase === 'converging') return;
    soundEngine.playUiSwitch('select');
    setErrorMessage('');
    setForgedResult(null);
    setPhase('idle');
    setSelectedCardId(cardId);
    const group = candidates.find((g) => g.card.id === cardId);
    if (group) {
      setSelectedInstanceIds(group.eligibleCopies.slice(0, 3).map((c) => c.instanceId));
    }
  };

  const handleSelectProdigiousGroup = (prodigiousCardId: string) => {
    if (phase === 'converging') return;
    soundEngine.playUiSwitch('select');
    setErrorMessage('');
    setForgedResult(null);
    setPhase('idle');
    setSelectedProdigiousId(prodigiousCardId);
    const group = prodigiousCandidates.find((g) => g.prodigiousCard.id === prodigiousCardId);
    if (group) {
      setSelectedProdigiousInstanceIds(
        group.eligibleCopies.slice(0, PRODIGIOUS_FUSION_COST).map((c) => c.instanceId)
      );
    }
  };

  const handleToggleCopy = (instanceId: string) => {
    if (phase !== 'idle' || !activeGroup) return;
    soundEngine.playUiSwitch('select');
    setErrorMessage('');
    setSelectedInstanceIds((prev) => {
      if (prev.includes(instanceId)) {
        return prev.filter((id) => id !== instanceId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), instanceId];
      }
      return [...prev, instanceId];
    });
  };

  const handleToggleProdigiousCopy = (instanceId: string) => {
    if (phase !== 'idle' || !activeProdigiousGroup) return;
    soundEngine.playUiSwitch('select');
    setErrorMessage('');
    setSelectedProdigiousInstanceIds((prev) => {
      if (prev.includes(instanceId)) {
        return prev.filter((id) => id !== instanceId);
      }
      if (prev.length >= PRODIGIOUS_FUSION_COST) {
        return [...prev.slice(1), instanceId];
      }
      return [...prev, instanceId];
    });
  };

  const handleAutoSelectProdigious = () => {
    if (phase !== 'idle' || !activeProdigiousGroup) return;
    soundEngine.playUiSwitch('select');
    setErrorMessage('');
    setSelectedProdigiousInstanceIds(
      activeProdigiousGroup.eligibleCopies
        .slice(0, PRODIGIOUS_FUSION_COST)
        .map((c) => c.instanceId)
    );
  };

  const handleForge = () => {
    if (!activeGroup || phase !== 'idle') return;
    if (selectedInstanceIds.length !== 3) {
      setErrorMessage('Selecciona exactamente 3 versiones inferiores para iniciar la fusión.');
      return;
    }

    try {
      const result = executeCardFusion(state.cards, selectedInstanceIds, lockedIds);
      setErrorMessage('');
      setPhase('converging');
      soundEngine.playFusionCharge();

      clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        onFuseCards(result.consumedIds, result.forgedCard);
        setForgedResult(result.forgedCard);
        setPhase('quenched');
        soundEngine.playFusionComplete();
      }, 950);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'No se pudo completar la fusión.');
    }
  };

  const handleProdigiousForge = () => {
    if (!activeProdigiousGroup || phase !== 'idle') return;
    if (selectedProdigiousInstanceIds.length !== PRODIGIOUS_FUSION_COST) {
      setErrorMessage(
        `Selecciona exactamente ${PRODIGIOUS_FUSION_COST} copias de ${activeProdigiousGroup.sourceCard.title} para iniciar la Fusión Prodigiosa.`
      );
      return;
    }

    try {
      const result = executeProdigiousFusion(
        state.cards,
        activeProdigiousGroup.prodigiousCard.id,
        selectedProdigiousInstanceIds,
        lockedIds
      );
      setErrorMessage('');
      setPhase('converging');
      soundEngine.playFusionCharge();

      clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        onFuseCards(result.consumedIds, result.forgedCard);
        setForgedResult(result.forgedCard);
        setPhase('quenched');
        soundEngine.playFusionComplete();
        soundEngine.playLenticularShimmer();
      }, 1050);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo completar la Fusión Prodigiosa.'
      );
    }
  };

  const handleResetForge = () => {
    setForgedResult(null);
    setPhase('idle');
    setErrorMessage('');
  };

  const selectedCopies = useMemo(() => {
    if (!activeGroup) return [];
    const byId = new Map(activeGroup.eligibleCopies.map((c) => [c.instanceId, c]));
    return selectedInstanceIds
      .map((id) => byId.get(id))
      .filter((c): c is OwnedCardInstance => Boolean(c));
  }, [activeGroup, selectedInstanceIds]);

  const selectedProdigiousCopies = useMemo(() => {
    if (!activeProdigiousGroup) return [];
    const byId = new Map(activeProdigiousGroup.eligibleCopies.map((c) => [c.instanceId, c]));
    return selectedProdigiousInstanceIds
      .map((id) => byId.get(id))
      .filter((c): c is OwnedCardInstance => Boolean(c));
  }, [activeProdigiousGroup, selectedProdigiousInstanceIds]);

  const optimalFinish = activeGroup ? FINISH_MAP[activeGroup.optimalFinishId] : null;
  const forgedDef = forgedResult ? CARD_MAP[forgedResult.cardId] : null;
  const lenticularFinish = FINISH_MAP.lenticular;

  return (
    <section className="space-y-6" data-testid="fusion-forge-section">
      <TacticalSectionHeader
        title="Taller de Fusión Óptica"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
            <span className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
              Óptica:{' '}
              <strong className="text-[#111316] dark:text-[#FFE600]" data-testid="fusion-ready-count">
                {readyCount}
              </strong>
            </span>
            <span className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
              Prodigiosa:{' '}
              <strong
                className="text-[#0284C7] dark:text-[#67E8F9]"
                data-testid="prodigious-fusion-ready-count"
              >
                {prodigiousReadyCount}
              </strong>
            </span>
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-fusion"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
          </div>
        }
      />

      {/* Mode Switcher: Fusión Óptica vs Fusión Prodigiosa */}
      <ChamferPanel variant="slate" cut="sm" innerClassName="p-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Modo de fusión">
          <button
            type="button"
            role="tab"
            aria-selected={forgeMode === 'standard'}
            disabled={phase === 'converging'}
            onClick={() => handleSwitchMode('standard')}
            data-testid="fusion-mode-standard"
            className={`chamfer-sm px-3.5 py-2 text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
              forgeMode === 'standard'
                ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] font-bold'
                : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#232A36]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fusión Óptica (3 copias)</span>
            {readyCount > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-mono-num ${
                  forgeMode === 'standard'
                    ? 'bg-[#FFE600] dark:bg-[#111316] text-[#111316] dark:text-[#FFE600]'
                    : 'bg-[#FFE600] text-[#111316] font-bold'
                }`}
              >
                {readyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={forgeMode === 'prodigious'}
            disabled={phase === 'converging'}
            onClick={() => handleSwitchMode('prodigious')}
            data-testid="fusion-mode-prodigious"
            className={`chamfer-sm px-3.5 py-2 text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
              forgeMode === 'prodigious'
                ? 'bg-[#111316] text-white border border-[#67E8F9]/60 font-bold'
                : 'text-[#4B5262] dark:text-[#CBD2D9] hover:bg-white dark:hover:bg-[#232A36]'
            }`}
          >
            <Sparkles
              className={`w-3.5 h-3.5 ${
                forgeMode === 'prodigious' ? 'text-[#67E8F9]' : 'text-[#0284C7] dark:text-[#67E8F9]'
              }`}
              aria-hidden="true"
            />
            <span>Fusión Prodigiosa (25 copias)</span>
            {prodigiousReadyCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#67E8F9] text-[#0B1120] font-bold">
                {prodigiousReadyCount}
              </span>
            )}
          </button>
        </div>

        <span className="text-[11px] font-mono-num text-[#525866] dark:text-[#94A3B8] px-2">
          {forgeMode === 'prodigious'
            ? '25 copias normales → 1 Lenticular Prodigiosa'
            : '3 acabados inferiores → 1 acabado óptimo'}
        </span>
      </ChamferPanel>

      {/* MODE 1: STANDARD FUSION (3 COPIES) */}
      {forgeMode === 'standard' && (
        <>
          {candidates.length === 0 && phase !== 'quenched' ? (
            <ChamferPanel
              variant="light"
              cut="lg"
              showMarks
              innerClassName="p-8 sm:p-10 text-center space-y-4"
            >
              <div className="max-w-lg mx-auto space-y-3">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] chamfer-sm">
                  <Flame className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#111316] dark:text-[#F8FAFC]">
                  Sin copias inferiores disponibles para fusión
                </h3>
                <p className="text-sm text-[#4B5563] dark:text-[#CBD2D9] leading-relaxed">
                  Reúne <strong>3 copias de la misma carta</strong> con acabados inferiores a su versión óptima predilecta (y sin fijar en libro, vitrina ni expedición) para sintetizar una pieza óptima.
                </p>
                <div className="pt-2">
                  <TacticalButton type="button" variant="primary" onClick={onGoToPacks}>
                    Abrir sobres para reunir copias
                  </TacticalButton>
                </div>
              </div>
            </ChamferPanel>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Panel: Candidate Cards List */}
              <div className="lg:col-span-5 space-y-3">
                <ChamferPanel variant="slate" cut="md" showMarks innerClassName="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2.5">
                    <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#4B5563] dark:text-[#94A3B8]">
                      Candidatas del Archivo ({candidates.length})
                    </span>
                    <DiamondPips filled={Math.min(5, Math.max(1, readyCount))} total={5} tone="dark" />
                  </div>

                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                    {candidates.map((group) => {
                      const isSelected = activeGroup?.card.id === group.card.id;
                      const targetFinish = FINISH_MAP[group.optimalFinishId];
                      return (
                        <button
                          key={group.card.id}
                          type="button"
                          disabled={phase === 'converging'}
                          onClick={() => handleSelectGroup(group.card.id)}
                          data-testid={`fusion-candidate-${group.card.id}`}
                          className={`w-full text-left p-3 border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            isSelected
                              ? 'bg-[#111316] dark:bg-[#0D1015] border-[#FFE600] text-white'
                              : 'bg-white dark:bg-[#161A22] border-[#CBD2D9] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#FFE600] text-[#111316] dark:text-[#F1F5F9]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-num text-[10px] opacity-70">
                                  {group.card.setNumber}
                                </span>
                                <span
                                  className={`text-[10px] font-mono-num px-1.5 py-0.5 ${
                                    group.isReady
                                      ? 'bg-[#FFE600] text-[#111316] font-bold'
                                      : isSelected
                                      ? 'bg-white/10 text-[#CBD2D9]'
                                      : 'bg-[#E5E7EB] dark:bg-[#232A36] text-[#4B5563] dark:text-[#CBD2D9]'
                                  }`}
                                >
                                  {group.isReady ? 'LISTA' : `${group.eligibleCopies.length}/3`}
                                </span>
                              </div>
                              <p className="font-display font-bold text-sm truncate mt-0.5">
                                {group.card.title}
                              </p>
                              <p
                                className={`text-[11px] truncate ${
                                  isSelected
                                    ? 'text-[#CBD2D9]'
                                    : 'text-[#525866] dark:text-[#94A3B8]'
                                }`}
                              >
                                {group.card.series} · Óptima: ★ {targetFinish?.name}
                              </p>
                            </div>

                            <div className="text-right shrink-0 space-y-1">
                              <span className="font-mono-num text-xs font-bold block">
                                {group.eligibleCopies.length} disp.
                              </span>
                              {group.lockedCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono-num opacity-75">
                                  <Lock className="w-3 h-3" aria-hidden="true" />
                                  {group.lockedCount} fij.
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </ChamferPanel>
              </div>

              {/* Right Panel: Endfield Reactor Chamber */}
              <div className="lg:col-span-7">
                <ChamferPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-4 overflow-hidden"
                >
                  <TacticalOrnamentStrip
                    tone="light"
                    pips={phase === 'quenched' ? 5 : selectedCopies.length}
                    totalPips={5}
                  />

                  {/* Forged Result Stage */}
                  {phase === 'quenched' && forgedResult && forgedDef ? (
                    <div className="py-4 flex flex-col items-center text-center space-y-5 relative">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 w-72 h-72 rounded-full border-2 border-[#FFE600] animate-card-shockwave"
                      />
                      <div className="space-y-1">
                        <p className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#FFE600]">
                          Síntesis completada · Acabado óptimo
                        </p>
                        <h3 className="font-display text-2xl font-bold text-white">
                          {forgedDef.title} · ★ {FINISH_MAP[forgedResult.finishId].name}
                        </h3>
                      </div>

                      <div className="animate-fusion-quench">
                        <CollectibleCard
                          card={forgedDef}
                          finishId={forgedResult.finishId}
                          serial={forgedResult.serial}
                          pulledAt={forgedResult.pulledAt}
                          size="md"
                          enableWebGL={true}
                          onClick={() => onInspectCard(forgedResult)}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <TacticalButton
                          type="button"
                          variant="hazard"
                          onClick={() => onInspectCard(forgedResult)}
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                          <span>Inspeccionar en 360°</span>
                        </TacticalButton>
                        <TacticalButton
                          type="button"
                          variant="outline"
                          onClick={handleResetForge}
                          data-testid="fusion-continue-btn"
                        >
                          Volver al reactor
                        </TacticalButton>
                      </div>
                    </div>
                  ) : activeGroup && optimalFinish ? (
                    <>
                      {/* Target Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-white/10 pb-3">
                        <div className="min-w-0">
                          <p className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#94A3B8]">
                            Objetivo de forja · {activeGroup.card.series}
                          </p>
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                            {activeGroup.card.title}
                          </h3>
                          <p className="text-xs text-[#CBD2D9] mt-0.5">
                            Requiere 3 copias con acabado menor a{' '}
                            <strong className="text-[#FFE600]">
                              ★ {optimalFinish.name} (Orden {optimalFinish.order})
                            </strong>
                          </p>
                        </div>
                        <div className="px-3 py-1.5 bg-[#FFE600]/12 border border-[#FFE600]/50 sm:text-right shrink-0">
                          <span className="block font-mono-num text-[10px] uppercase text-[#FFE600]">
                            Resultado garantizado
                          </span>
                          <span className="font-mono-num text-xs font-bold text-white">
                            {optimalFinish.name} · {optimalFinish.tier}
                          </span>
                        </div>
                      </div>

                      {/* Endfield Reactor Visualization + Target Preview */}
                      <div className="relative py-2 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        {/* 3 Capacitor Feed Slots */}
                        <div className="md:col-span-6 space-y-2.5">
                          <p className="font-mono-num text-[11px] uppercase tracking-[0.08em] text-[#94A3B8]">
                            Núcleos de alimentación ({selectedCopies.length}/3)
                          </p>
                          {[0, 1, 2].map((slotIdx) => {
                            const copy = selectedCopies[slotIdx];
                            const finish = copy ? FINISH_MAP[copy.finishId] : null;
                            return (
                              <div
                                key={slotIdx}
                                data-testid={`fusion-slot-${slotIdx}`}
                                className={`p-2.5 border transition-all flex items-center justify-between gap-2 ${
                                  phase === 'converging'
                                    ? 'border-[#FFE600] bg-[#FFE600]/20 translate-x-1'
                                    : copy
                                    ? 'border-[#FFE600]/65 bg-white/5'
                                    : 'border-dashed border-white/20 bg-black/20'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-6 h-6 font-mono-num text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                      copy
                                        ? 'bg-[#FFE600] text-[#111316]'
                                        : 'bg-white/10 text-[#94A3B8]'
                                    }`}
                                  >
                                    0{slotIdx + 1}
                                  </span>
                                  {copy && finish ? (
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-white truncate">
                                        {finish.name}
                                      </p>
                                      <p className="font-mono-num text-[10px] text-[#94A3B8]">
                                        #{String(copy.serial).padStart(4, '0')} · Orden {finish.order}/21
                                      </p>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-[#94A3B8]">
                                      Ranura libre (elige debajo)
                                    </span>
                                  )}
                                </div>
                                {copy && finish && (
                                  <span
                                    className="w-2.5 h-2.5 shrink-0 border border-white/40"
                                    style={{ backgroundColor: finish.lightLeakColor }}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Central Reactor Reticle + Optimal Card Preview */}
                        <div className="md:col-span-6 relative flex flex-col items-center justify-center py-1">
                          <div className="relative flex items-center justify-center w-48 h-48">
                            {/* Outer orbital ring */}
                            <div
                              aria-hidden="true"
                              className={`absolute inset-1 rounded-full border border-dashed border-[#FFE600]/45 ${
                                phase === 'converging' ? 'animate-fusion-orbit-fast border-[#FFE600]' : 'animate-fusion-orbit'
                              }`}
                            />
                            {/* Inner counter-rotating ring */}
                            <div
                              aria-hidden="true"
                              className={`absolute inset-5 rounded-full border border-white/20 ${
                                phase === 'converging' ? 'animate-fusion-orbit-fast' : 'animate-fusion-orbit-reverse'
                              }`}
                            >
                              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#FFE600]" />
                              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#FFE600]" />
                            </div>

                            {phase === 'converging' && (
                              <div
                                aria-hidden="true"
                                className="absolute inset-4 rounded-full bg-[#FFE600]/20 blur-md animate-pulse"
                              />
                            )}

                            <div
                              className={`relative z-10 transition-transform duration-500 ${
                                phase === 'converging' ? 'scale-90 brightness-125' : 'scale-90'
                              }`}
                            >
                              <CollectibleCard
                                card={activeGroup.card}
                                finishId={activeGroup.optimalFinishId}
                                serial={8888}
                                size="sm"
                                enableWebGL={false}
                              />
                            </div>
                          </div>

                          <p className="text-[11px] font-mono-num uppercase tracking-[0.1em] text-[#FFE600] mt-1">
                            {phase === 'converging'
                              ? 'Sintetizando matriz óptica...'
                              : `Salida: ★ ${optimalFinish.name}`}
                          </p>
                        </div>
                      </div>

                      {/* Eligible Inferior Copies Picker */}
                      <div className="space-y-2 border-t border-white/10 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#94A3B8]">
                            Copias inferiores elegibles ({activeGroup.eligibleCopies.length})
                          </span>
                          <span className="text-[11px] text-[#94A3B8]">
                            Haz clic para asignar o cambiar ranura
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                          {activeGroup.eligibleCopies.map((copy) => {
                            const finish = FINISH_MAP[copy.finishId];
                            const isPicked = selectedInstanceIds.includes(copy.instanceId);
                            return (
                              <button
                                key={copy.instanceId}
                                type="button"
                                disabled={phase === 'converging'}
                                onClick={() => handleToggleCopy(copy.instanceId)}
                                className={`px-2.5 py-1.5 text-xs font-mono-num border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                  isPicked
                                    ? 'bg-[#FFE600] text-[#111316] border-[#FFE600] font-bold'
                                    : 'bg-white/5 text-[#CBD2D9] border-white/15 hover:border-[#FFE600]/70'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 inline-block shrink-0"
                                  style={{ backgroundColor: finish.edgeColor }}
                                  aria-hidden="true"
                                />
                                <span>
                                  {finish.name} #{String(copy.serial).padStart(4, '0')}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {errorMessage && (
                        <p className="text-xs text-[#FCA5A5] font-medium">{errorMessage}</p>
                      )}

                      {/* Execute Action */}
                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
                        <div className="text-xs text-[#CBD2D9]">
                          {activeGroup.isReady ? (
                            <span>
                              Consumes <strong>3</strong> copias inferiores y obtienes{' '}
                              <strong className="text-[#FFE600]">1 copia en {optimalFinish.name}</strong>.
                            </span>
                          ) : (
                            <span>
                              Necesitas <strong>{3 - activeGroup.eligibleCopies.length}</strong> copia(s) inferior(es) más de esta carta.
                            </span>
                          )}
                        </div>

                        <TacticalButton
                          type="button"
                          variant="hazard"
                          disabled={!activeGroup.isReady || selectedCopies.length !== 3 || phase !== 'idle'}
                          onClick={handleForge}
                          data-testid="forge-submit-btn"
                        >
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {phase === 'converging' ? 'Forjando...' : 'Forjar versión óptima'}
                          </span>
                        </TacticalButton>
                      </div>
                    </>
                  ) : null}
                </ChamferPanel>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: FUSIÓN PRODIGIOSA (25 COPIES -> LENTICULAR PRODIGIOSA) */}
      {forgeMode === 'prodigious' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="prodigious-fusion-view">
          {/* Left Panel: Prodigious Recipes */}
          <div className="lg:col-span-5 space-y-3">
            <ChamferPanel variant="slate" cut="md" showMarks innerClassName="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#CBD2D9] dark:border-[#2E3644] pb-2.5">
                <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#4B5563] dark:text-[#94A3B8]">
                  Recetas Prodigiosas ({prodigiousCandidates.length})
                </span>
                <DiamondPips
                  filled={Math.min(5, Math.max(1, prodigiousReadyCount))}
                  total={5}
                  tone="dark"
                />
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {prodigiousCandidates.map((group) => {
                  const isSelected = activeProdigiousGroup?.prodigiousCard.id === group.prodigiousCard.id;
                  return (
                    <button
                      key={group.prodigiousCard.id}
                      type="button"
                      disabled={phase === 'converging'}
                      onClick={() => handleSelectProdigiousGroup(group.prodigiousCard.id)}
                      data-testid={`prodigious-candidate-${group.prodigiousCard.id}`}
                      className={`w-full text-left p-3 border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[#111316] dark:bg-[#0D1015] border-[#67E8F9] text-white'
                          : 'bg-white dark:bg-[#161A22] border-[#CBD2D9] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#67E8F9] text-[#111316] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[10px] opacity-70">
                              {group.prodigiousCard.setNumber}
                            </span>
                            <span
                              className={`text-[10px] font-mono-num px-1.5 py-0.5 ${
                                group.isReady
                                  ? 'bg-[#67E8F9] text-[#0B1120] font-bold'
                                  : isSelected
                                  ? 'bg-white/10 text-[#CBD2D9]'
                                  : 'bg-[#E5E7EB] dark:bg-[#232A36] text-[#4B5563] dark:text-[#CBD2D9]'
                              }`}
                            >
                              {group.isReady
                                ? 'LISTA'
                                : `${group.eligibleCopies.length}/${PRODIGIOUS_FUSION_COST}`}
                            </span>
                            {group.alreadyOwnedCount > 0 && (
                              <span className="text-[10px] font-mono-num px-1.5 py-0.5 bg-[#A855F7]/20 text-[#E9D5FF] border border-[#A855F7]/40">
                                {group.alreadyOwnedCount} en colecc.
                              </span>
                            )}
                          </div>
                          <p className="font-display font-bold text-sm truncate mt-0.5">
                            {group.prodigiousCard.title}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              isSelected ? 'text-[#CBD2D9]' : 'text-[#525866] dark:text-[#94A3B8]'
                            }`}
                          >
                            Consume 25× {group.sourceCard.title} ({group.sourceCard.setNumber})
                          </p>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <span className="font-mono-num text-xs font-bold block">
                            {group.eligibleCopies.length} disp.
                          </span>
                          {group.lockedCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num opacity-75">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              {group.lockedCount} fij.
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </ChamferPanel>
          </div>

          {/* Right Panel: Prodigious Reactor Chamber */}
          <div className="lg:col-span-7">
            <ChamferPanel
              variant="dark"
              cut="lg"
              showMarks
              innerClassName="p-4 sm:p-5 space-y-4 overflow-hidden relative"
            >
              {/* Subtle ambient prismatic strip along top */}
              <div
                aria-hidden="true"
                className="h-0.5 w-full bg-gradient-to-r from-[#38BDF8] via-[#F472B6] to-[#FFE600] opacity-80"
              />

              <TacticalOrnamentStrip
                tone="light"
                pips={
                  phase === 'quenched'
                    ? 5
                    : Math.min(
                        5,
                        Math.floor((selectedProdigiousCopies.length / PRODIGIOUS_FUSION_COST) * 5)
                      )
                }
                totalPips={5}
              />

              {phase === 'quenched' && forgedResult && forgedDef ? (
                <div className="py-4 flex flex-col items-center text-center space-y-5 relative">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 w-72 h-72 rounded-full border-2 border-[#67E8F9] animate-card-shockwave"
                  />
                  <div className="space-y-1">
                    <p className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#67E8F9]">
                      Fusión Prodigiosa completada · Edición Lenticular Única
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white">
                      {forgedDef.title} · ★ {FINISH_MAP[forgedResult.finishId].name}
                    </h3>
                  </div>

                  <div className="animate-fusion-quench">
                    <CollectibleCard
                      card={forgedDef}
                      finishId={forgedResult.finishId}
                      serial={forgedResult.serial}
                      pulledAt={forgedResult.pulledAt}
                      size="md"
                      enableWebGL={true}
                      onClick={() => onInspectCard(forgedResult)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <TacticalButton
                      type="button"
                      variant="hazard"
                      onClick={() => onInspectCard(forgedResult)}
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>Inspeccionar en 360°</span>
                    </TacticalButton>
                    <TacticalButton
                      type="button"
                      variant="outline"
                      onClick={handleResetForge}
                      data-testid="fusion-continue-btn"
                    >
                      Volver al reactor
                    </TacticalButton>
                  </div>
                </div>
              ) : activeProdigiousGroup ? (
                <>
                  {/* Target Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-white/10 pb-3">
                    <div className="min-w-0">
                      <p className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#67E8F9]">
                        Fusión Prodigiosa · Libro Prodigioso
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                        {activeProdigiousGroup.prodigiousCard.title}
                      </h3>
                      <p className="text-xs text-[#CBD2D9] mt-0.5">
                        Requiere{' '}
                        <strong className="text-[#67E8F9]">
                          {PRODIGIOUS_FUSION_COST} copias
                        </strong>{' '}
                        de {activeProdigiousGroup.sourceCard.title} ({activeProdigiousGroup.sourceCard.setNumber}) en cualquier acabado libre.
                      </p>
                    </div>
                    <div className="px-3 py-1.5 bg-[#38BDF8]/12 border border-[#67E8F9]/50 sm:text-right shrink-0">
                      <span className="block font-mono-num text-[10px] uppercase text-[#67E8F9]">
                        Edición exclusiva
                      </span>
                      <span className="font-mono-num text-xs font-bold text-white">
                        {lenticularFinish.name} · {lenticularFinish.tier}
                      </span>
                    </div>
                  </div>

                  {/* 25-Cell Matrix + Reactor Preview */}
                  <div className="relative py-2 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono-num text-[11px] uppercase tracking-[0.08em] text-[#94A3B8]">
                          Matriz de 25 núcleos ({selectedProdigiousCopies.length}/{PRODIGIOUS_FUSION_COST})
                        </p>
                        {activeProdigiousGroup.eligibleCopies.length > 0 && (
                          <button
                            type="button"
                            disabled={phase !== 'idle'}
                            onClick={handleAutoSelectProdigious}
                            data-testid="prodigious-auto-select-btn"
                            className="text-[10px] font-mono-num text-[#67E8F9] hover:text-white underline underline-offset-4 cursor-pointer disabled:opacity-50"
                          >
                            Auto-elegir 25
                          </button>
                        )}
                      </div>

                      <div
                        className="grid grid-cols-5 gap-1.5"
                        data-testid="prodigious-slot-matrix"
                      >
                        {Array.from({ length: PRODIGIOUS_FUSION_COST }).map((_, idx) => {
                          const copy = selectedProdigiousCopies[idx];
                          const finish = copy ? FINISH_MAP[copy.finishId] : null;
                          return (
                            <div
                              key={idx}
                              title={
                                copy && finish
                                  ? `${finish.name} #${String(copy.serial).padStart(4, '0')}`
                                  : `Ranura ${idx + 1}`
                              }
                              className={`h-9 border flex flex-col items-center justify-center font-mono-num transition-all ${
                                phase === 'converging'
                                  ? 'border-[#67E8F9] bg-[#38BDF8]/25 scale-95'
                                  : copy
                                  ? 'border-[#67E8F9]/75 bg-white/8 text-white'
                                  : 'border-dashed border-white/15 bg-black/25 text-[#64748B]'
                              }`}
                            >
                              <span className="text-[10px] font-bold leading-none">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {finish && (
                                <span
                                  className="w-3 h-1 mt-1"
                                  style={{ backgroundColor: finish.edgeColor }}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#38BDF8] via-[#F472B6] to-[#FFE600] transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (selectedProdigiousCopies.length / PRODIGIOUS_FUSION_COST) * 100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Central Reactor Reticle */}
                    <div className="md:col-span-6 relative flex flex-col items-center justify-center py-1">
                      <div className="relative flex items-center justify-center w-48 h-48">
                        <div
                          aria-hidden="true"
                          className={`absolute inset-1 rounded-full border border-dashed border-[#67E8F9]/55 ${
                            phase === 'converging'
                              ? 'animate-fusion-orbit-fast border-[#67E8F9]'
                              : 'animate-fusion-orbit'
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className={`absolute inset-5 rounded-full border border-[#F472B6]/40 ${
                            phase === 'converging'
                              ? 'animate-fusion-orbit-fast'
                              : 'animate-fusion-orbit-reverse'
                          }`}
                        >
                          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#67E8F9]" />
                          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#F472B6]" />
                        </div>

                        {phase === 'converging' && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-4 rounded-full bg-gradient-to-tr from-[#38BDF8]/30 via-[#F472B6]/25 to-[#FFE600]/25 blur-md animate-pulse"
                          />
                        )}

                        <div
                          className={`relative z-10 transition-transform duration-500 ${
                            phase === 'converging' ? 'scale-90 brightness-125' : 'scale-90'
                          }`}
                        >
                          <CollectibleCard
                            card={activeProdigiousGroup.prodigiousCard}
                            finishId="lenticular"
                            serial={8888}
                            size="sm"
                            enableWebGL={false}
                          />
                        </div>
                      </div>

                      <p className="text-[11px] font-mono-num uppercase tracking-[0.1em] text-[#67E8F9] mt-1">
                        {phase === 'converging'
                          ? 'Condensando 25 núcleos...'
                          : 'Salida: ★ Lenticular 3D (Prodigiosa)'}
                      </p>
                    </div>
                  </div>

                  {/* Eligible Source Copies Picker */}
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono-num uppercase tracking-[0.08em] text-[#94A3B8]">
                        Copias libres de {activeProdigiousGroup.sourceCard.title} ({activeProdigiousGroup.eligibleCopies.length})
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">
                        Haz clic para incluir o quitar de la matriz
                      </span>
                    </div>

                    {activeProdigiousGroup.eligibleCopies.length === 0 ? (
                      <div className="p-4 border border-dashed border-white/15 text-xs text-[#94A3B8] flex flex-wrap items-center justify-between gap-3">
                        <span>
                          No tienes copias libres de {activeProdigiousGroup.sourceCard.title} ({activeProdigiousGroup.sourceCard.setNumber}). Abre sobres o libera copias fijadas.
                        </span>
                        <TacticalButton type="button" variant="outline" size="sm" onClick={onGoToPacks}>
                          Ir a sobres
                        </TacticalButton>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                        {activeProdigiousGroup.eligibleCopies.map((copy) => {
                          const finish = FINISH_MAP[copy.finishId];
                          const isPicked = selectedProdigiousInstanceIds.includes(copy.instanceId);
                          return (
                            <button
                              key={copy.instanceId}
                              type="button"
                              disabled={phase === 'converging'}
                              onClick={() => handleToggleProdigiousCopy(copy.instanceId)}
                              className={`px-2.5 py-1.5 text-xs font-mono-num border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                isPicked
                                  ? 'bg-[#67E8F9] text-[#0B1120] border-[#67E8F9] font-bold'
                                  : 'bg-white/5 text-[#CBD2D9] border-white/15 hover:border-[#67E8F9]/70'
                              }`}
                            >
                              <span
                                className="w-2 h-2 inline-block shrink-0"
                                style={{ backgroundColor: finish.edgeColor }}
                                aria-hidden="true"
                              />
                              <span>
                                {finish.name} #{String(copy.serial).padStart(4, '0')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {errorMessage && (
                    <p className="text-xs text-[#FCA5A5] font-medium">{errorMessage}</p>
                  )}

                  {/* Execute Action */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
                    <div className="text-xs text-[#CBD2D9]">
                      {activeProdigiousGroup.isReady ? (
                        <span>
                          Consumes <strong>{PRODIGIOUS_FUSION_COST}</strong> copias de{' '}
                          {activeProdigiousGroup.sourceCard.title} y obtienes{' '}
                          <strong className="text-[#67E8F9]">
                            1 {activeProdigiousGroup.prodigiousCard.title} Lenticular 3D
                          </strong>
                          .
                        </span>
                      ) : (
                        <span>
                          Necesitas{' '}
                          <strong>
                            {PRODIGIOUS_FUSION_COST - activeProdigiousGroup.eligibleCopies.length}
                          </strong>{' '}
                          copia(s) libre(s) más de {activeProdigiousGroup.sourceCard.title}.
                        </span>
                      )}
                    </div>

                    <TacticalButton
                      type="button"
                      variant="hazard"
                      disabled={
                        !activeProdigiousGroup.isReady ||
                        selectedProdigiousCopies.length !== PRODIGIOUS_FUSION_COST ||
                        phase !== 'idle'
                      }
                      onClick={handleProdigiousForge}
                      data-testid="prodigious-forge-submit-btn"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {phase === 'converging' ? 'Condensando 25 copias...' : 'Forjar Lenticular Prodigiosa'}
                      </span>
                    </TacticalButton>
                  </div>
                </>
              ) : null}
            </ChamferPanel>
          </div>
        </div>
      )}
    </section>
  );
}

