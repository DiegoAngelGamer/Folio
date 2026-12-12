import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Flame, Lock, Sparkles } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  executeCardFusion,
  getFusionCandidates,
  type FusionCandidateGroup,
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
}

type ForgePhase = 'idle' | 'converging' | 'quenched';

export function FusionForge({
  state,
  deployedCardIds,
  onFuseCards,
  onInspectCard,
  onGoToPacks,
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

  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<string[]>([]);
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

  // Keep selectedInstanceIds synchronized when activeGroup or eligibleCopies change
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
      const fallback = activeGroup.eligibleCopies.slice(0, 3).map((c) => c.instanceId);
      return fallback;
    });
  }, [activeGroup, phase]);

  const readyCount = candidates.filter((g) => g.isReady).length;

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

  const optimalFinish = activeGroup ? FINISH_MAP[activeGroup.optimalFinishId] : null;
  const forgedDef = forgedResult ? CARD_MAP[forgedResult.cardId] : null;

  return (
    <section className="space-y-6" data-testid="fusion-forge-section">
      <TacticalSectionHeader
        title="Taller de Fusión Óptica"
        rightSlot={
          <div className="flex items-center gap-3 text-xs font-mono-num">
            <span className="px-2.5 py-1 bg-white dark:bg-[#161A22] border border-[#CBD2D9] dark:border-[#2E3644] text-[#3F4652] dark:text-[#CBD2D9]">
              Listas para forjar:{' '}
              <strong className="text-[#111316] dark:text-[#FFE600]" data-testid="fusion-ready-count">
                {readyCount}
              </strong>
            </span>
          </div>
        }
      />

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
    </section>
  );
}
