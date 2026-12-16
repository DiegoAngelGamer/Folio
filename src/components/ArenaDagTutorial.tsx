import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { ELEMENT_VISUALS } from '../data/pokemonStats';
import type { OwnedCardInstance } from '../types/cards';
import { createTutorialArenaFighters, getElementEffectiveness } from '../utils/pokemonArenaLogic';
import { soundEngine } from '../utils/soundEngine';
import { PokemonStatColumn } from './PokemonStatColumn';
import { ResilientImage } from './ResilientImage';
import { ChamferPanel, TacticalButton } from './TacticalUI';

type DagMood = 'welcome' | 'smug' | 'hype' | 'guard' | 'victory';

type TutorialStepId =
  | 'vn_0'
  | 'vn_1'
  | 'vn_2'
  | 'vn_3'
  | 'vn_4'
  | 'battle_fighters'
  | 'battle_hp'
  | 'battle_stats'
  | 'battle_energy'
  | 'battle_quick_prompt'
  | 'battle_quick_react'
  | 'battle_guard_prompt'
  | 'battle_signature_prompt'
  | 'battle_outro';

interface TutorialDialogLine {
  step: TutorialStepId;
  mood: DagMood;
  text: string;
  ctaLabel?: string;
  requiresAction?: 'quick' | 'guard' | 'signature';
}

const TUTORIAL_SCRIPT: Record<TutorialStepId, TutorialDialogLine> = {
  vn_0: {
    step: 'vn_0',
    mood: 'welcome',
    text: '¡Eeeh, muy buenas! ¡Bienvenido al fascinante mundo de los Pokémon… versión Folio! Aquí hasta el cartón brilla más que tu futuro.',
  },
  vn_1: {
    step: 'vn_1',
    mood: 'smug',
    text: 'Soy el Profesor DAG —sí, llevo mi nombre hasta en la bata, que el Profesor Oak está ya muy visto soltando la chapa de que no uses la bici bajo techo.',
  },
  vn_2: {
    step: 'vn_2',
    mood: 'hype',
    text: 'Como ya has juntado al menos 6 cartas Pokémon en tu colección, acabas de desbloquear la Arena PKM. Aquí tus cartas cobran vida con estadísticas reales y habilidades propias.',
  },
  vn_3: {
    step: 'vn_3',
    mood: 'smug',
    text: 'Eso sí… he mirado tu expediente de entrenador y tienes CERO combates. Ni uno. Aquí no venimos a larpear de estrategas sin saber ni dónde se pulsa, ¿eh?',
  },
  vn_4: {
    step: 'vn_4',
    mood: 'hype',
    text: 'Así que nada: tú y yo nos vamos a echar un combate de prueba ahora mismo. Te iré sacando cada elemento poco a poco para que aprendas a cocinar como un campeón.',
    ctaLabel: '¡Empezar combate de prueba!',
  },
  battle_fighters: {
    step: 'battle_fighters',
    mood: 'welcome',
    text: 'Ahí los tienes: tu mejor Pokémon frente a mi fiel compañero de laboratorio. De momento pantalla limpita, sin veinte numeritos encima para que no te dé un cortocircuito.',
  },
  battle_hp: {
    step: 'battle_hp',
    mood: 'hype',
    text: '¡Mira lo que acaba de aparecer! Esta es la BARRA DE VIDA (PS). Si la mía llega a cero, ganas tú; si llega la tuya, pues te toca recoger el cartón del suelo.',
  },
  battle_stats: {
    step: 'battle_stats',
    mood: 'smug',
    text: 'Ahora asoman las ESTADÍSTICAS: Ataque (ATQ), Defensa (DEF), Velocidad (VEL) y Tipo. Cuanto más raro sea el acabado físico de tu carta —y si está en su ★ Óptima—, más fuerte pega.',
  },
  battle_energy: {
    step: 'battle_energy',
    mood: 'hype',
    text: 'Y ojo al dato: esto es tu ENERGÍA (⚡). Empiezas con 2 puntos y el máximo es 5. Se va gastando en técnicas potentes, así que úsala con cabeza y no la tires a lo loco.',
  },
  battle_quick_prompt: {
    step: 'battle_quick_prompt',
    mood: 'hype',
    text: '¡Tu turno, crack! Prueba a pulsar «Ataque Rápido» ahí abajo. Hace buen daño y además te recarga +1⚡ de energía para ir montando tu combo.',
    requiresAction: 'quick',
  },
  battle_quick_react: {
    step: 'battle_quick_react',
    mood: 'victory',
    text: '¡Buaah, vaya tortazo limpio! Has cocinado ahí, chaval, le has bajado un buen cacho de vida. Y fíjate arriba: tu energía acaba de subir a 3/5 ⚡.',
  },
  battle_guard_prompt: {
    step: 'battle_guard_prompt',
    mood: 'guard',
    text: 'Ahora voy a probar a atacarte yo para que veas cómo se maneja esto. ¡No te quedes mirando! Pulsa «Guardia & Contraataque»: te da Escudo, reduce el golpe, recarga +2⚡ y me devuelve la galleta.',
    requiresAction: 'guard',
  },
  battle_signature_prompt: {
    step: 'battle_signature_prompt',
    mood: 'hype',
    text: '¡Menuda lección de defensa! Ya tienes la energía a tope (5/5⚡), así que desbloqueamos tu MOVIMIENTO CARACTERÍSTICO. Consume energía, pero pega como un camión. ¡Remátame este duelo!',
    requiresAction: 'signature',
  },
  battle_outro: {
    step: 'battle_outro',
    mood: 'victory',
    text: '¡K.O. técnico! Has cocinado un menú completo en tres turnos, ni rastro de larpeo. Te dejo ahora la Guía Ilustrada con las sinergias, los climas, las 6 Copas y la Torre. ¡A repartir estopa!',
    ctaLabel: 'Ver Guía de Combate y Entrar',
  },
};

const STEP_ORDER: TutorialStepId[] = [
  'vn_0',
  'vn_1',
  'vn_2',
  'vn_3',
  'vn_4',
  'battle_fighters',
  'battle_hp',
  'battle_stats',
  'battle_energy',
  'battle_quick_prompt',
  'battle_quick_react',
  'battle_guard_prompt',
  'battle_signature_prompt',
  'battle_outro',
];

function stepIndexOf(step: TutorialStepId): number {
  return STEP_ORDER.indexOf(step);
}

/**
 * Transparent portrait of Professor Sycamore (Pokémon XY) customized with a stitched/enamel DAG emblem on his lab coat.
 */
export function ProfessorDagPortrait({
  mood = 'welcome',
  compact = false,
}: {
  mood?: DagMood;
  compact?: boolean;
}) {
  const moodPoseClass =
    mood === 'hype'
      ? 'scale-[1.03] -translate-y-1'
      : mood === 'victory'
        ? 'scale-[1.04] -translate-y-1.5'
        : mood === 'guard'
          ? 'scale-[1.01] rotate-[-1deg]'
          : mood === 'smug'
            ? 'rotate-[1deg]'
            : '';

  const moodTag =
    mood === 'hype'
      ? '⚡ ¡A COCINAR!'
      : mood === 'victory'
        ? '★ GG WP'
        : mood === 'guard'
          ? '🛡 ¡CÚBRETE!'
          : mood === 'smug'
            ? '◆ NO LARPEES'
            : null;

  return (
    <div
      className={`relative select-none pointer-events-none aspect-[814/1280] transition-transform duration-300 ${
        compact ? 'w-[120px] sm:w-[155px]' : 'w-[220px] sm:w-[270px] md:w-[300px]'
      } ${moodPoseClass}`}
    >
      {/* Subtle Retro Radial Spotlight Behind Sprite */}
      <div
        aria-hidden="true"
        className="absolute inset-x-4 top-4 bottom-6 rounded-full blur-2xl opacity-45"
        style={{
          background:
            mood === 'victory'
              ? 'radial-gradient(circle, rgba(255,230,0,0.55) 0%, transparent 72%)'
              : mood === 'guard'
                ? 'radial-gradient(circle, rgba(56,189,248,0.45) 0%, transparent 72%)'
                : 'radial-gradient(circle, rgba(255,230,0,0.32) 0%, rgba(56,189,248,0.18) 45%, transparent 74%)',
        }}
      />

      <ResilientImage
        src="/assets/profesor-dag.png"
        alt="Profesor DAG"
        className="relative z-10 w-full h-full object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.55)]"
      />

      {/* Custom DAG Coat Pocket / Lapel Badge integrated onto his white lab coat */}
      <div
        aria-hidden="true"
        className="absolute z-20 left-[63.5%] top-[24.2%] -rotate-6 px-[4.2%] py-[1.6%] bg-[#FFE600] border-[1.5px] border-[#111316] shadow-[0_2px_0_#111316] flex items-center justify-center"
      >
        <span
          className={`font-display font-black tracking-tight text-[#111316] leading-none ${
            compact ? 'text-[7px] sm:text-[9px]' : 'text-[10px] sm:text-[13px]'
          }`}
        >
          DAG
        </span>
      </div>

      {/* Small Secondary Sleeve Monogram on his right forearm cuff */}
      <div
        aria-hidden="true"
        className="absolute z-20 left-[29.5%] top-[25.5%] rotate-[10deg] px-[2.4%] py-[0.8%] bg-[#111316] border border-[#FFE600] flex items-center justify-center"
      >
        <span
          className={`font-mono-num font-bold text-[#FFE600] leading-none ${
            compact ? 'text-[5px]' : 'text-[7px] sm:text-[8px]'
          }`}
        >
          DAG
        </span>
      </div>

      {moodTag && !compact && (
        <div className="animate-arena-pointer absolute z-30 right-0 top-[8%] px-2.5 py-1 bg-[#111316] text-[#FFE600] border border-[#FFE600] font-mono-num text-[11px] font-bold shadow-[3px_3px_0_#FFE600]">
          {moodTag}
        </div>
      )}
    </div>
  );
}

interface ArenaDagTutorialProps {
  cards: OwnedCardInstance[];
  onComplete: () => void;
}

export function ArenaDagTutorial({ cards, onComplete }: ArenaDagTutorialProps) {
  const { playerFighter: initialPlayer, dagFighter: initialDag } = useMemo(
    () => createTutorialArenaFighters(cards),
    [cards]
  );

  const [step, setStep] = useState<TutorialStepId>('vn_0');
  const [typedCount, setTypedCount] = useState(0);

  // Calibrated Interactive Practice Battle State
  const [playerHp, setPlayerHp] = useState(initialPlayer.maxHp);
  const [playerEnergy, setPlayerEnergy] = useState(2);
  const [playerShield, setPlayerShield] = useState(0);
  const [dagHp, setDagHp] = useState(initialDag.maxHp);
  const [playerHitShake, setPlayerHitShake] = useState(false);
  const [dagHitShake, setDagHitShake] = useState(false);
  const [floatingCallout, setFloatingCallout] = useState<{
    target: 'player' | 'dag';
    text: string;
    tone: 'damage' | 'shield' | 'ko';
  } | null>(null);

  const currentLine = TUTORIAL_SCRIPT[step];
  const fullText = currentLine.text;
  const isTyping = typedCount < fullText.length;

  // Typewriter reveal for retro visual novel cadence
  useEffect(() => {
    setTypedCount(0);
  }, [step]);

  useEffect(() => {
    if (typedCount >= fullText.length) return;
    const timer = window.setTimeout(() => {
      setTypedCount((c) => Math.min(fullText.length, c + 2));
    }, 18);
    return () => clearTimeout(timer);
  }, [typedCount, fullText]);

  const idx = stepIndexOf(step);
  const isVisualNovelIntro = idx <= stepIndexOf('vn_4');
  const showHpBars = idx >= stepIndexOf('battle_hp');
  const showStats = idx >= stepIndexOf('battle_stats');
  const showEnergy = idx >= stepIndexOf('battle_energy');
  const showQuickBtn = idx >= stepIndexOf('battle_quick_prompt');
  const showGuardBtn = idx >= stepIndexOf('battle_guard_prompt');
  const showSignatureBtn = idx >= stepIndexOf('battle_signature_prompt');

  const triggerFloating = (
    target: 'player' | 'dag',
    text: string,
    tone: 'damage' | 'shield' | 'ko'
  ) => {
    setFloatingCallout({ target, text, tone });
    if (target === 'dag') {
      setDagHitShake(true);
      window.setTimeout(() => setDagHitShake(false), 380);
    } else {
      setPlayerHitShake(true);
      window.setTimeout(() => setPlayerHitShake(false), 380);
    }
  };

  const advanceDialogue = () => {
    if (isTyping) {
      setTypedCount(fullText.length);
      return;
    }
    if (currentLine.requiresAction) return;
    if (step === 'battle_outro') {
      soundEngine.playUiSwitch('confirm');
      onComplete();
      return;
    }
    const nextStep = STEP_ORDER[idx + 1];
    if (nextStep) {
      soundEngine.playUiSwitch('tab');
      setStep(nextStep);
    }
  };

  // Keyboard Space/Enter shortcut for retro RPG dialogue feel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (currentLine.requiresAction && !isTyping) return;
        e.preventDefault();
        advanceDialogue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleTutorialAction = (action: 'quick' | 'guard' | 'signature') => {
    if (currentLine.requiresAction !== action) return;

    if (action === 'quick') {
      const eff = getElementEffectiveness(
        initialPlayer.type,
        initialDag.type,
        initialDag.secondaryType
      );
      soundEngine.playArenaHit(eff.verdict === 'Superefectivo');
      const dmg = 38;
      setDagHp((h) => Math.max(20, h - dmg));
      setPlayerEnergy(3);
      triggerFloating('dag', `-${dmg} PS`, 'damage');
      setStep('battle_quick_react');
      return;
    }

    if (action === 'guard') {
      soundEngine.playArenaBlock();
      setPlayerShield(14);
      setPlayerEnergy(5);
      // Enemy hits into player's shield, then player counterattacks cleanly!
      window.setTimeout(() => {
        soundEngine.playArenaHit(false);
        setPlayerShield(0);
        setPlayerHp((h) => Math.max(40, h - 13));
        triggerFloating('player', '-13 PS (Mitigado)', 'shield');
      }, 240);

      window.setTimeout(() => {
        soundEngine.playArenaHit(true);
        const counterDmg = 30;
        setDagHp((h) => Math.max(12, h - counterDmg));
        triggerFloating('dag', `Contraataque -${counterDmg} PS`, 'damage');
        setStep('battle_signature_prompt');
      }, 720);
      return;
    }

    if (action === 'signature') {
      soundEngine.playArenaSpecial();
      setPlayerEnergy((e) => Math.max(0, e - initialPlayer.moveCost));
      const koDmg = Math.max(55, dagHp + 10);
      setDagHp(0);
      triggerFloating('dag', `-${koDmg} PS · ¡K.O.!`, 'ko');
      soundEngine.playArenaVictory();
      setStep('battle_outro');
    }
  };

  const pDef = CARD_MAP[initialPlayer.cardId];
  const dDef = CARD_MAP[initialDag.cardId];
  const pElem = ELEMENT_VISUALS[initialPlayer.type];
  const dElem = ELEMENT_VISUALS[initialDag.type];
  const pHpPct = Math.max(0, Math.round((playerHp / initialPlayer.maxHp) * 100));
  const dHpPct = Math.max(0, Math.round((dagHp / initialDag.maxHp) * 100));

  return (
    <div
      data-testid="arena-dag-tutorial"
      className="fixed inset-0 z-50 bg-[#0B0E14] text-white flex flex-col justify-between overflow-y-auto tactical-blueprint-bg"
    >
      {/* Subtle Retro Dark Scrim + Scanline Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#090C12]/90 via-[#0E131D]/80 to-[#080B10]/95"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.6) 0px, rgba(255,255,255,0.6) 1px, transparent 1px, transparent 4px)',
        }}
      />

      {/* PHASE 1: PURE RETRO VISUAL NOVEL INTRO */}
      {isVisualNovelIntro ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-end max-w-4xl w-full mx-auto px-4 pt-6 pb-6 sm:pb-10">
          {/* Top Minimal Chapter Tag */}
          <div className="mb-auto pt-2 flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#FFE600]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Arena PKM · Introducción Oficial</span>
          </div>

          {/* Centered Transparent Portrait of Profesor DAG hovering over the dialogue frame */}
          <div className="relative flex justify-center -mb-10 sm:-mb-12 z-10">
            <ProfessorDagPortrait mood={currentLine.mood} />
          </div>

          {/* Retro Visual Novel Dialogue Box with Nameplate on Top */}
          <div className="relative z-20 w-full">
            {/* Protruding Nameplate above box */}
            <div className="inline-flex items-center gap-2 bg-[#FFE600] text-[#111316] border-2 border-[#111316] border-b-0 px-4 py-1.5 font-display font-bold text-sm sm:text-base tracking-wide shadow-[4px_0_0_#111316]">
              <span className="px-1.5 py-0.5 bg-[#111316] text-[#FFE600] font-mono-num text-[10px]">
                DAG
              </span>
              <span>PROFESOR DAG</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={advanceDialogue}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  advanceDialogue();
                }
              }}
              data-testid="dag-tutorial-vn-box"
              className="w-full bg-[#F8FAFC] text-[#111316] border-[3px] border-[#111316] shadow-[0_14px_40px_rgba(0,0,0,0.65),inset_0_0_0_3px_#CBD2D9] p-5 sm:p-7 cursor-pointer select-none"
            >
              <p className="font-sans text-base sm:text-xl font-medium leading-relaxed min-h-[4.2rem]">
                {fullText.slice(0, typedCount)}
                {isTyping && <span className="inline-block w-2 h-5 ml-1 bg-[#111316] align-middle" />}
              </p>

              <div className="mt-4 pt-3 border-t border-[#CBD2D9] flex items-center justify-between gap-3">
                <span className="font-mono-num text-[11px] text-[#525866]">
                  Paso {idx + 1} / {STEP_ORDER.length} · Haz clic o pulsa Espacio
                </span>
                <TacticalButton
                  type="button"
                  variant={currentLine.ctaLabel ? 'hazard' : 'primary'}
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    advanceDialogue();
                  }}
                  data-testid="dag-tutorial-next-btn"
                >
                  <span>{isTyping ? 'Completar' : (currentLine.ctaLabel ?? 'Siguiente')}</span>
                  <span className="animate-vn-caret inline-block ml-1">▼</span>
                </TacticalButton>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* PHASE 2: PROGRESSIVE PRACTICE BATTLE WITH POINTERS */
        <div className="relative z-10 flex-1 flex flex-col justify-between max-w-5xl w-full mx-auto px-4 py-4 sm:py-6 gap-4">
          {/* Top Compact Tutorial Progress Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 font-mono-num text-xs">
            <div className="flex items-center gap-2 text-[#FFE600]">
              <Swords className="w-4 h-4" aria-hidden="true" />
              <span className="font-bold uppercase tracking-wider">
                Combate de Prueba · Academia del Prof. DAG
              </span>
            </div>
            <span className="text-[#94A3B8]">
              Lección {idx - stepIndexOf('vn_4')} / {STEP_ORDER.length - 1 - stepIndexOf('vn_4')}
            </span>
          </div>

          {/* Progressive Battle Stage */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch my-auto">
            {/* PLAYER FIGHTER CARD */}
            <ChamferPanel
              variant="light"
              cut="md"
              showMarks
              className={playerHitShake ? 'animate-arena-hit' : ''}
              innerClassName="p-4 sm:p-5 bg-white text-[#111316] space-y-3 h-full relative"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 bg-[#111316] text-[#FFE600] font-mono-num text-[10px] font-bold">
                    TU POKÉMON
                  </span>
                  <h3 className="font-display text-lg font-bold truncate">
                    {initialPlayer.title}
                  </h3>
                </div>

                {/* PROGRESSIVE ENERGY METER */}
                {showEnergy && (
                  <div
                    data-testid="tutorial-energy-badge"
                    className={`relative px-2.5 py-1 bg-[#111316] text-[#FFE600] font-mono-num text-xs font-bold inline-flex items-center gap-1 transition-all ${
                      step === 'battle_energy' || step === 'battle_quick_react'
                        ? 'ring-4 ring-[#FFE600]/80 shadow-[0_0_20px_rgba(255,230,0,0.5)]'
                        : ''
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{playerEnergy}/5</span>
                    {(step === 'battle_energy' || step === 'battle_quick_react') && (
                      <span className="animate-arena-pointer absolute -top-8 right-0 whitespace-nowrap px-2 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] text-[10px] font-bold shadow-md">
                        ↓ ENERGÍA (⚡)
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="relative w-20 sm:w-24 aspect-[63/88] border-2 border-[#111316] bg-[#141820] overflow-hidden shrink-0">
                  {pDef?.imageUrl && (
                    <ResilientImage
                      src={pDef.imageUrl}
                      quality="preview"
                      alt={initialPlayer.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  {floatingCallout?.target === 'player' && (
                    <div className="absolute inset-x-1 top-2 text-center px-1 py-0.5 bg-[#0284C7] text-white font-mono-num text-[10px] font-bold shadow">
                      {floatingCallout.text}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-3 min-w-0">
                  {/* PROGRESSIVE HP BAR */}
                  {showHpBars ? (
                    <div
                      data-testid="tutorial-player-hp"
                      className={`relative p-2 transition-all ${
                        step === 'battle_hp'
                          ? 'ring-4 ring-[#FFE600] bg-[#FFFBEB]'
                          : 'bg-[#F7F8FA] border border-[#DCE1E7]'
                      }`}
                    >
                      {step === 'battle_hp' && (
                        <span className="animate-arena-pointer absolute -top-7 left-0 px-2 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold">
                          ↓ BARRA DE VIDA (PS)
                        </span>
                      )}
                      <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                        <span className="font-bold">PS</span>
                        <span className="font-bold">
                          {playerHp}/{initialPlayer.maxHp}
                        </span>
                      </div>
                      <div className="h-3 w-full bg-[#CBD2D9] overflow-hidden">
                        <div
                          className="h-full transition-all duration-500"
                          style={{
                            width: `${pHpPct}%`,
                            backgroundColor:
                              pHpPct > 55 ? '#16A34A' : pHpPct > 25 ? '#CA8A04' : '#DC2626',
                          }}
                        />
                      </div>
                      {playerShield > 0 && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 bg-[#0284C7] text-white text-[10px] font-mono-num font-bold">
                          <Shield className="w-3 h-3" aria-hidden="true" /> ESCUDO +{playerShield}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs font-mono-num text-[#64748B]">Listo para combatir…</p>
                  )}

                  {/* PROGRESSIVE STATS & ELEMENT */}
                  {showStats && (
                    <div
                      data-testid="tutorial-player-stats"
                      className={`relative space-y-1.5 p-1.5 transition-all ${
                        step === 'battle_stats'
                          ? 'ring-4 ring-[#FFE600] bg-[#FFFBEB]'
                          : ''
                      }`}
                    >
                      {step === 'battle_stats' && (
                        <span className="animate-arena-pointer absolute -bottom-7 left-0 z-10 px-2 py-0.5 bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold">
                          ↑ ESTADÍSTICAS & TIPO
                        </span>
                      )}
                      <div className="flex items-center gap-1.5 text-[10px] font-mono-num">
                        <span
                          className="px-2 py-0.5 text-white font-bold"
                          style={{ backgroundColor: pElem.colorHex }}
                        >
                          {pElem.label}
                        </span>
                        <span className="px-2 py-0.5 border border-[#CBD2D9] text-[#475569]">
                          {initialPlayer.role}
                        </span>
                      </div>
                      <PokemonStatColumn
                        hp={playerHp}
                        maxHp={initialPlayer.maxHp}
                        atk={initialPlayer.atk}
                        def={initialPlayer.def}
                        spd={initialPlayer.spd}
                        tone="light"
                        compact
                      />
                    </div>
                  )}
                </div>
              </div>
            </ChamferPanel>

            {/* PROFESOR DAG'S RIVAL FIGHTER CARD */}
            <ChamferPanel
              variant="dark"
              cut="md"
              showMarks
              className={dagHitShake ? 'animate-arena-hit' : ''}
              innerClassName="p-4 sm:p-5 bg-[#12161F] text-white space-y-3 h-full relative"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 bg-[#DC2626] text-white font-mono-num text-[10px] font-bold">
                    RIVAL · PROF. DAG
                  </span>
                  <h3 className="font-display text-lg font-bold truncate">
                    {initialDag.title}
                  </h3>
                </div>
                {dagHp <= 0 && (
                  <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-mono-num text-xs font-bold">
                    K.O.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="relative w-20 sm:w-24 aspect-[63/88] border-2 border-[#FFE600]/60 bg-[#0B0E14] overflow-hidden shrink-0">
                  {dDef?.imageUrl && (
                    <ResilientImage
                      src={dDef.imageUrl}
                      quality="preview"
                      alt={initialDag.title}
                      className={`w-full h-full object-cover transition-opacity duration-300 ${
                        dagHp <= 0 ? 'opacity-35 grayscale' : ''
                      }`}
                    />
                  )}
                  {floatingCallout?.target === 'dag' && (
                    <div
                      className={`absolute inset-x-1 top-2 text-center px-1 py-0.5 font-mono-num text-[10px] font-bold shadow ${
                        floatingCallout.tone === 'ko'
                          ? 'bg-[#FFE600] text-[#111316]'
                          : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {floatingCallout.text}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-3 min-w-0">
                  {showHpBars ? (
                    <div
                      className={`p-2 transition-all ${
                        step === 'battle_hp'
                          ? 'ring-4 ring-[#FFE600] bg-white/10'
                          : 'bg-white/5 border border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                        <span className="font-bold">PS</span>
                        <span className="font-bold">
                          {dagHp}/{initialDag.maxHp}
                        </span>
                      </div>
                      <div className="h-3 w-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full transition-all duration-500"
                          style={{
                            width: `${dHpPct}%`,
                            backgroundColor:
                              dHpPct > 55 ? '#16A34A' : dHpPct > 25 ? '#CA8A04' : '#DC2626',
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs font-mono-num text-[#94A3B8]">
                      Compañero de prueba del laboratorio
                    </p>
                  )}

                  {showStats && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono-num">
                        <span
                          className="px-2 py-0.5 text-white font-bold"
                          style={{ backgroundColor: dElem.colorHex }}
                        >
                          {dElem.label}
                        </span>
                        <span className="px-2 py-0.5 border border-white/20 text-[#CBD2D9]">
                          {initialDag.role}
                        </span>
                      </div>
                      <PokemonStatColumn
                        hp={dagHp}
                        maxHp={initialDag.maxHp}
                        atk={initialDag.atk}
                        def={initialDag.def}
                        spd={initialDag.spd}
                        tone="dark"
                        compact
                      />
                    </div>
                  )}
                </div>
              </div>
            </ChamferPanel>
          </div>

          {/* PROGRESSIVE ACTION BUTTONS */}
          {showQuickBtn && step !== 'battle_outro' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={currentLine.requiresAction !== 'quick'}
                onClick={() => handleTutorialAction('quick')}
                data-testid="tutorial-action-quick"
                className={`relative p-3.5 border text-left transition-all ${
                  currentLine.requiresAction === 'quick'
                    ? 'bg-[#FFE600] text-[#111316] border-[#111316] ring-4 ring-[#FFE600]/60 cursor-pointer hover:brightness-105'
                    : 'bg-[#141820] text-[#94A3B8] border-[#2D3542] opacity-60 cursor-not-allowed'
                }`}
              >
                {currentLine.requiresAction === 'quick' && (
                  <span className="animate-arena-pointer absolute -top-7 left-3 px-2 py-0.5 bg-[#DC2626] text-white font-mono-num text-[10px] font-bold inline-flex items-center gap-1">
                    <ArrowDown className="w-3 h-3" aria-hidden="true" /> ¡PULSA AQUÍ!
                  </span>
                )}
                <div className="flex items-center justify-between font-mono-num text-xs font-bold">
                  <span>Ataque Rápido</span>
                  <span className="px-1.5 py-0.5 bg-[#111316] text-[#FFE600]">+1 ⚡</span>
                </div>
                <p className="text-[11px] mt-1 opacity-85">
                  Golpe de tipo {initialPlayer.type} que recarga energía.
                </p>
              </button>

              {showGuardBtn && (
                <button
                  type="button"
                  disabled={currentLine.requiresAction !== 'guard'}
                  onClick={() => handleTutorialAction('guard')}
                  data-testid="tutorial-action-guard"
                  className={`relative p-3.5 border text-left transition-all ${
                    currentLine.requiresAction === 'guard'
                      ? 'bg-[#0284C7] text-white border-white ring-4 ring-[#38BDF8]/70 cursor-pointer hover:brightness-110'
                      : 'bg-[#141820] text-[#94A3B8] border-[#2D3542] opacity-60 cursor-not-allowed'
                  }`}
                >
                  {currentLine.requiresAction === 'guard' && (
                    <span className="animate-arena-pointer absolute -top-7 left-3 px-2 py-0.5 bg-[#FFE600] text-[#111316] font-mono-num text-[10px] font-bold inline-flex items-center gap-1">
                      <ArrowDown className="w-3 h-3" aria-hidden="true" /> ¡DEFIÉNDETE!
                    </span>
                  )}
                  <div className="flex items-center justify-between font-mono-num text-xs font-bold">
                    <span>Guardia & Contraataque</span>
                    <span className="px-1.5 py-0.5 bg-white text-[#0284C7]">+2 ⚡</span>
                  </div>
                  <p className="text-[11px] mt-1 opacity-90">
                    Escudo + mitiga el golpe rival + responde.
                  </p>
                </button>
              )}

              {showSignatureBtn && (
                <button
                  type="button"
                  disabled={currentLine.requiresAction !== 'signature'}
                  onClick={() => handleTutorialAction('signature')}
                  data-testid="tutorial-action-signature"
                  className={`relative p-3.5 border text-left transition-all ${
                    currentLine.requiresAction === 'signature'
                      ? 'bg-gradient-to-r from-[#FFE600] to-[#F59E0B] text-[#111316] border-[#111316] ring-4 ring-[#FFE600] cursor-pointer hover:brightness-105'
                      : 'bg-[#141820] text-[#94A3B8] border-[#2D3542] opacity-60 cursor-not-allowed'
                  }`}
                >
                  {currentLine.requiresAction === 'signature' && (
                    <span className="animate-arena-pointer absolute -top-7 left-3 px-2 py-0.5 bg-[#DC2626] text-white font-mono-num text-[10px] font-bold inline-flex items-center gap-1">
                      <ArrowDown className="w-3 h-3" aria-hidden="true" /> ¡REMÁTALO!
                    </span>
                  )}
                  <div className="flex items-center justify-between font-mono-num text-xs font-bold">
                    <span className="truncate">{initialPlayer.moveName}</span>
                    <span className="px-1.5 py-0.5 bg-[#111316] text-[#FFE600] shrink-0">
                      -{initialPlayer.moveCost} ⚡
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 opacity-85">
                    Potencia {initialPlayer.movePower}% · Técnica característica.
                  </p>
                </button>
              )}
            </div>
          )}

          {/* Bottom Docked Profesor DAG Portrait + Visual Novel Dialogue Box */}
          <div className="relative flex items-end gap-3 sm:gap-5 pt-2">
            <div className="hidden sm:block shrink-0 -mb-2">
              <ProfessorDagPortrait mood={currentLine.mood} compact />
            </div>

            <div className="flex-1 min-w-0">
              <div className="inline-flex items-center gap-2 bg-[#FFE600] text-[#111316] border-2 border-[#111316] border-b-0 px-3 py-1 font-display font-bold text-xs sm:text-sm">
                <span className="px-1 bg-[#111316] text-[#FFE600] font-mono-num text-[9px]">
                  DAG
                </span>
                <span>PROFESOR DAG</span>
              </div>

              <div
                onClick={advanceDialogue}
                data-testid="dag-tutorial-battle-dialog"
                className="bg-[#F8FAFC] text-[#111316] border-[3px] border-[#111316] shadow-[0_10px_28px_rgba(0,0,0,0.55)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer select-none"
              >
                <p className="text-sm sm:text-base font-medium leading-relaxed">
                  {fullText.slice(0, typedCount)}
                </p>

                {(!currentLine.requiresAction || isTyping) && (
                  <TacticalButton
                    type="button"
                    variant={step === 'battle_outro' ? 'hazard' : 'primary'}
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      advanceDialogue();
                    }}
                    data-testid="dag-tutorial-continue-btn"
                    className="shrink-0 self-end sm:self-center"
                  >
                    {step === 'battle_outro' && !isTyping ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{currentLine.ctaLabel}</span>
                      </>
                    ) : (
                      <>
                        <span>{isTyping ? 'Completar' : 'Continuar'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    )}
                  </TacticalButton>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
