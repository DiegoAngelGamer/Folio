import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  computeBurnHoleRadius,
  getAudioForJimboDialogueStep,
  getDialogueLineCharCount,
  isJimboInputLocked,
  JIMBO_BURN_HOLES,
  JIMBO_FALLBACK_SPRITE_URL,
  JIMBO_SPRITE_URL,
  sliceSegmentsAtCharCount,
  type JimboScript,
} from '../utils/jimboLogic';
import { preloadJimboAssets } from '../utils/jimboPreload';
import { soundEngine } from '../utils/soundEngine';

export type JimboPhase = 'hidden' | 'appearing' | 'speaking' | 'disappearing';

interface JimboDialogueOverlayProps {
  open: boolean;
  script: JimboScript | null;
  onComplete?: () => void;
  onDismiss?: () => void;
  onChoice?: (choiceId: string) => void;
}

const APPEAR_DURATION_MS = 820;
const DISAPPEAR_DURATION_MS = 760;

/**
 * Splits a segment string into tokens (words + whitespace chunks) so word-wrapping
 * never breaks mid-word while allowing per-character wobble spans.
 */
function tokenizeWords(text: string): Array<{ text: string; isSpace: boolean; offset: number }> {
  const tokens: Array<{ text: string; isSpace: boolean; offset: number }> = [];
  const regex = /(\s+|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      text: match[0],
      isSpace: /^\s+$/.test(match[0]),
      offset: match.index,
    });
  }
  return tokens;
}

export function JimboDialogueOverlay({
  open,
  script,
  onComplete,
  onDismiss,
  onChoice,
}: JimboDialogueOverlayProps) {
  const uid = useId().replace(/:/g, '');
  const burnMaskId = `jimbo-burn-mask-${uid}`;
  const emberClipId = `jimbo-ember-clip-${uid}`;

  const [phase, setPhase] = useState<JimboPhase>('hidden');
  // burnAmount: 0 = 100% solid Jimbo, 1 = 100% burned away into ash holes
  const [burnAmount, setBurnAmount] = useState(1);
  const [lineIndex, setLineIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);
  const [imgSrc, setImgSrc] = useState<string>(JIMBO_SPRITE_URL);

  const rafRef = useRef<number>(0);
  const typeTimerRef = useRef<number>(0);
  const lockTimerRef = useRef<number>(0);
  const openedAtRef = useRef<number | null>(null);
  const activeScriptIdRef = useRef<string | null>(null);
  const spokenLineKeyRef = useRef<string | null>(null);
  const [inputLocked, setInputLocked] = useState(false);

  const lines = script?.lines ?? [];
  const currentLine = lines[lineIndex] ?? null;
  const totalChars = useMemo(
    () => (currentLine ? getDialogueLineCharCount(currentLine) : 0),
    [currentLine]
  );
  const isTyping = phase === 'speaking' && visibleChars < totalChars;
  const isAudioTyping = (phase === 'appearing' || phase === 'speaking') && visibleChars < totalChars;

  const stopAnimationsAndAudio = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    clearInterval(typeTimerRef.current);
    spokenLineKeyRef.current = null;
    soundEngine.stopJimboSpeech();
  }, []);

  // Reset and start inverted burn-in appearance whenever opened with a script
  useEffect(() => {
    clearTimeout(lockTimerRef.current);
    if (!open || !script || script.lines.length === 0) {
      stopAnimationsAndAudio();
      openedAtRef.current = null;
      setInputLocked(false);
      setPhase('hidden');
      setBurnAmount(1);
      activeScriptIdRef.current = null;
      return;
    }

    preloadJimboAssets();
    const nowMs = performance.now();
    const lockMs = script.appearInputLockMs ?? 0;
    openedAtRef.current = nowMs;
    if (lockMs > 0) {
      setInputLocked(true);
      lockTimerRef.current = window.setTimeout(() => {
        setInputLocked(false);
      }, lockMs);
    } else {
      setInputLocked(false);
    }

    activeScriptIdRef.current = script.id;
    spokenLineKeyRef.current = null;
    setImgSrc(script.imageUrl || JIMBO_SPRITE_URL);
    setLineIndex(0);
    setVisibleChars(0);
    setBurnAmount(1);
    setPhase('appearing');

    soundEngine.playJimboCrumple();

    const startTime = nowMs;
    const tickAppear = (now: number) => {
      const t = Math.min(1, (now - startTime) / APPEAR_DURATION_MS);
      // Inverted burn: goes from burnAmount = 1 (holes everywhere) -> 0 (fully healed Jimbo)
      const eased = 1 - Math.pow(1 - t, 2);
      setBurnAmount(1 - eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tickAppear);
      } else {
        setBurnAmount(0);
        setPhase('speaking');
      }
    };

    rafRef.current = requestAnimationFrame(tickAppear);
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(lockTimerRef.current);
    };
  }, [open, script, stopAnimationsAndAudio]);

  // Repeat Jimbo's speech clip continuously until the typewriter finishes the active line
  useEffect(() => {
    if (!open || !script || !currentLine || !isAudioTyping) {
      soundEngine.stopJimboSpeech();
      return;
    }
    const lineKey = `${script.id}:${lineIndex}`;
    if (spokenLineKeyRef.current !== lineKey) {
      spokenLineKeyRef.current = lineKey;
      soundEngine.playJimboSpeech(getAudioForJimboDialogueStep(lineIndex), true);
    }
  }, [open, script, currentLine, lineIndex, isAudioTyping]);

  // Typewriter progression during speaking (and begins gently during end of appear)
  useEffect(() => {
    clearInterval(typeTimerRef.current);
    if ((phase !== 'speaking' && phase !== 'appearing') || !currentLine) return;

    const speed = currentLine.typingSpeedMs ?? 30;
    typeTimerRef.current = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= totalChars) {
          clearInterval(typeTimerRef.current);
          return prev;
        }
        return prev + 1;
      });
    }, speed);

    return () => clearInterval(typeTimerRef.current);
  }, [phase, currentLine, totalChars]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearInterval(typeTimerRef.current);
      clearTimeout(lockTimerRef.current);
      soundEngine.stopJimboSpeech();
    };
  }, []);

  const isInputBlocked = useCallback(() => {
    if (inputLocked) return true;
    return isJimboInputLocked(
      openedAtRef.current,
      performance.now(),
      script?.appearInputLockMs ?? 0
    );
  }, [inputLocked, script?.appearInputLockMs]);

  const triggerDisappear = useCallback(
    (wasDismissed = false) => {
      if (phase === 'disappearing' || phase === 'hidden') return;
      if (wasDismissed && isInputBlocked()) return;
      cancelAnimationFrame(rafRef.current);
      clearInterval(typeTimerRef.current);
      soundEngine.stopJimboSpeech();
      soundEngine.playJimboCrumple();
      setPhase('disappearing');

      const startTime = performance.now();
      const tickDisappear = (now: number) => {
        const t = Math.min(1, (now - startTime) / DISAPPEAR_DURATION_MS);
        // Forward burn: goes from burnAmount = 0 (intact) -> 1 (burned away completely)
        const eased = Math.pow(t, 1.35);
        setBurnAmount(eased);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tickDisappear);
        } else {
          setBurnAmount(1);
          setPhase('hidden');
          if (wasDismissed) {
            onDismiss?.();
          } else {
            onComplete?.();
          }
        }
      };

      rafRef.current = requestAnimationFrame(tickDisappear);
    },
    [phase, isInputBlocked, onComplete, onDismiss]
  );

  const handleAdvance = useCallback(() => {
    if (isInputBlocked()) return;
    if (phase === 'appearing') {
      cancelAnimationFrame(rafRef.current);
      setBurnAmount(0);
      setPhase('speaking');
      return;
    }
    if (phase !== 'speaking' || !currentLine) return;

    if (visibleChars < totalChars) {
      clearInterval(typeTimerRef.current);
      setVisibleChars(totalChars);
      soundEngine.stopJimboSpeech();
      return;
    }

    const nextIdx = lineIndex + 1;
    if (nextIdx < lines.length) {
      spokenLineKeyRef.current = null;
      setLineIndex(nextIdx);
      setVisibleChars(0);
    } else if (!script?.choices || script.choices.length === 0) {
      triggerDisappear(false);
    }
  }, [isInputBlocked, phase, currentLine, visibleChars, totalChars, lineIndex, lines.length, script?.choices, triggerDisappear]);

  const handleSelectChoice = useCallback(
    (choiceId: string) => {
      if (isInputBlocked() || phase === 'disappearing' || phase === 'hidden') return;
      soundEngine.playUiSwitch('confirm');
      onChoice?.(choiceId);
      triggerDisappear(false);
    },
    [isInputBlocked, phase, onChoice, triggerDisappear]
  );

  // Keyboard navigation (Space / Enter to advance, Escape to skip)
  useEffect(() => {
    if (!open || phase === 'hidden') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        handleAdvance();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        triggerDisappear(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, phase, handleAdvance, triggerDisappear]);

  if (!open || phase === 'hidden' || !script) {
    return null;
  }

  const slicedSegments = currentLine
    ? sliceSegmentsAtCharCount(currentLine.segments, visibleChars)
    : [];

  const backdropOpacity =
    phase === 'appearing'
      ? Math.min(1, (1 - burnAmount) * 1.25)
      : phase === 'disappearing'
      ? Math.max(0, 1 - burnAmount * 1.15)
      : 1;

  const showBurnEmbers = burnAmount > 0.015 && burnAmount < 0.985;

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center p-4 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Diálogo de ${script.speakerName ?? 'Jimbo'}`}
      data-testid="jimbo-dialogue-overlay"
      data-jimbo-phase={phase}
      onClick={handleAdvance}
    >
      {/* Full-viewport darkening backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/84 backdrop-blur-[3px] transition-opacity duration-150"
        style={{ opacity: backdropOpacity }}
      />

      {/* Hidden SVG Mask definitions for Balatro reverse/forward burn holes */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <mask id={burnMaskId} maskContentUnits="objectBoundingBox">
            <rect x="0" y="0" width="1" height="1" fill="white" />
            {JIMBO_BURN_HOLES.map((hole, idx) => {
              const r = computeBurnHoleRadius(hole, burnAmount);
              return r > 0 ? (
                <circle key={idx} cx={hole.cx} cy={hole.cy} r={r} fill="black" />
              ) : null;
            })}
          </mask>
          <clipPath id={emberClipId} clipPathUnits="objectBoundingBox">
            <rect x="0" y="0" width="1" height="1" rx="0.06" ry="0.045" />
          </clipPath>
        </defs>
      </svg>

      {/* Center Stage: Floating Jimbo + White VHS Dialogue Box */}
      <div className="relative z-10 flex flex-col items-center justify-center max-w-2xl w-full gap-6 sm:gap-7">
        {/* Centered Floating Jimbo Sprite with Burn Mask & Glowing Ember Edges */}
        <div className="relative flex items-center justify-center">
          {/* Subtle crimson/gold aura under Jimbo */}
          <div
            aria-hidden="true"
            className="absolute -inset-8 rounded-full blur-2xl pointer-events-none transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(circle, rgba(250, 204, 21, 0.28) 0%, rgba(220, 38, 38, 0.22) 48%, transparent 72%)',
              opacity: Math.max(0, 1 - burnAmount),
            }}
          />

          <div className="animate-jimbo-float relative w-[156px] h-[208px] sm:w-[184px] sm:h-[246px]">
            {/* Masked Joker Image + Speaking Shake */}
            <div
              data-testid="jimbo-sprite-frame"
              data-jimbo-wobbling={isAudioTyping ? 'true' : 'false'}
              className={`w-full h-full drop-shadow-[0_22px_36px_rgba(0,0,0,0.85)] ${
                isAudioTyping ? 'animate-jimbo-talk-wobble' : ''
              }`}
              style={{
                maskImage: `url(#${burnMaskId})`,
                WebkitMaskImage: `url(#${burnMaskId})`,
                maskSize: '100% 100%',
                WebkitMaskSize: '100% 100%',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
              }}
            >
              <img
                src={imgSrc}
                alt="Jimbo de Balatro"
                referrerPolicy="no-referrer"
                onError={() => {
                  const fallback = script.fallbackImageUrl || JIMBO_FALLBACK_SPRITE_URL;
                  if (imgSrc !== fallback) {
                    setImgSrc(fallback);
                  }
                }}
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>

            {/* Fiery Burn Hole Ember Rings rendered during appear (reverse) and disappear (forward) */}
            {showBurnEmbers && (
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ clipPath: `url(#${emberClipId})` }}
              >
                {JIMBO_BURN_HOLES.map((hole, idx) => {
                  const r = computeBurnHoleRadius(hole, burnAmount);
                  if (r <= 0.005 || r >= 0.45) return null;
                  return (
                    <g key={idx}>
                      <circle
                        cx={hole.cx}
                        cy={hole.cy}
                        r={r + 0.012}
                        fill="none"
                        stroke="#1A0B05"
                        strokeWidth="0.022"
                        strokeOpacity="0.92"
                      />
                      <circle
                        cx={hole.cx}
                        cy={hole.cy}
                        r={r + 0.004}
                        fill="none"
                        stroke={hole.ringColor}
                        strokeWidth="0.016"
                        strokeOpacity="0.95"
                      />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {/* White VHS Dialogue Box */}
        <div
          className={`jimbo-vhs-box w-full max-w-xl px-5 py-4 sm:px-7 sm:py-5 ${
            inputLocked ? 'cursor-default' : 'cursor-pointer'
          }`}
          data-jimbo-input-locked={inputLocked ? 'true' : 'false'}
          style={{
            opacity: phase === 'disappearing' ? Math.max(0, 1 - burnAmount * 1.4) : 1,
          }}
          onClick={(e) => {
            e.stopPropagation();
            handleAdvance();
          }}
          data-testid="jimbo-dialogue-box"
        >
          {/* VHS Scanline & Tracking Overlays */}
          <div aria-hidden="true" className="jimbo-vhs-scanlines pointer-events-none absolute inset-0 z-10" />
          <div aria-hidden="true" className="jimbo-vhs-tracking-bar pointer-events-none inset-x-0 z-10" />

          {/* Header Strip: Speaker Name Only */}
          <div className="relative z-20 flex items-center gap-2 pb-2.5 mb-3 border-b-2 border-[#14171F]/15">
            <span className="inline-block w-2.5 h-2.5 bg-[#DC2626] border border-[#14171F]" aria-hidden="true" />
            <span
              className="font-balatro text-lg sm:text-xl font-bold tracking-wide text-[#EAB308]"
              style={{
                textShadow:
                  '-1px -1px 0 #14171F, 1px -1px 0 #14171F, -1px 1px 0 #14171F, 1px 1px 0 #14171F',
              }}
            >
              {script.speakerName ?? 'JIMBO'}
            </span>
          </div>

          {/* Typewriter Dialogue Text with Per-Character Wobble While Speaking */}
          <div
            className="relative z-20 min-h-[76px] sm:min-h-[84px] font-balatro text-[21px] sm:text-[25px] leading-[1.35] text-[#14171F]"
            data-testid="jimbo-dialogue-text"
            data-jimbo-typing={isTyping ? 'true' : 'false'}
          >
            {slicedSegments.map((seg, sIdx) => {
              const tokens = tokenizeWords(seg.text);
              const isYellow =
                seg.color &&
                ['#EAB308', '#FACC15', '#FFE600', 'yellow'].includes(seg.color.toLowerCase());
              const styleObj: React.CSSProperties = {
                color: seg.color || '#14171F',
                fontWeight: seg.bold ? 700 : 400,
                textShadow: isYellow
                  ? '-1px -1px 0 #14171F, 1px -1px 0 #14171F, -1px 1px 0 #14171F, 1px 1px 0 #14171F, 2px 0 0 rgba(239,68,68,0.22)'
                  : '-0.8px 0 0 rgba(239,68,68,0.22), 0.8px 0 0 rgba(34,211,238,0.24)',
              };

              return (
                <span key={sIdx} style={styleObj}>
                  {tokens.map((tok, tIdx) => {
                    if (tok.isSpace) {
                      return <span key={tIdx}>{tok.text}</span>;
                    }
                    return (
                      <span key={tIdx} className="inline-block whitespace-nowrap">
                        {Array.from(tok.text).map((ch, cIdx) => {
                          const globalCharIdx = seg.startCharIndex + tok.offset + cIdx;
                          return (
                            <span
                              key={cIdx}
                              className={isAudioTyping ? 'jimbo-char-wobble' : 'inline-block'}
                              style={
                                isAudioTyping
                                  ? ({ '--wobble-i': globalCharIdx } as React.CSSProperties)
                                  : undefined
                              }
                            >
                              {ch}
                            </span>
                          );
                        })}
                      </span>
                    );
                  })}
                </span>
              );
            })}
            {phase === 'speaking' && (
              <span
                aria-hidden="true"
                className="inline-block w-2 h-5 ml-1 align-middle bg-[#DC2626] animate-pulse"
              />
            )}
          </div>

          {script.choices &&
            script.choices.length > 0 &&
            lineIndex === lines.length - 1 && (
              <div
                className="relative z-20 mt-4 pt-3 border-t-2 border-[#14171F]/15 flex flex-wrap items-center justify-end gap-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                {script.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={phase === 'disappearing' || inputLocked}
                    data-testid={`jimbo-choice-${choice.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectChoice(choice.id);
                    }}
                    className={`px-4 py-2 border-2 border-[#14171F] font-mono-num text-xs sm:text-sm font-bold shadow-[2px_2px_0_#14171F] cursor-pointer transition-colors disabled:opacity-45 ${
                      choice.variant === 'secondary'
                        ? 'bg-white hover:bg-[#F1F5F9] text-[#14171F]'
                        : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    }`}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
