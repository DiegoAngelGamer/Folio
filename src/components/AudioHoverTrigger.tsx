import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Music2, Snowflake, Volume2, VolumeX } from 'lucide-react';
import {
  computeDropdownCoords,
  formatVolumePercent,
  type AudioMixerPrefs,
  type PopoverCoords,
} from '../utils/audioMixer';
import { soundEngine } from '../utils/soundEngine';

export interface AudioHoverTriggerProps {
  /** Which accent theme to highlight in the compact dropdown */
  variant: 'asmr' | 'christmas';
  /** Current master mute flag from App state */
  muted: boolean;
  /** Live mixer levels controlled by the sliders */
  mixerPrefs: AudioMixerPrefs;
  /** Called when the user drags the music slider */
  onMusicVolumeChange: (nextVolume: number) => void;
  /** Called when the user drags the SFX slider */
  onSfxVolumeChange: (nextVolume: number) => void;
  /** Optional unmute callback when raising SFX or Music while master mute is active */
  onUnmuteMasterIfNeeded?: () => void;
  /** Wrapper extra classes */
  className?: string;
  /** Trigger button element */
  children: ReactNode;
}

const POPOVER_WIDTH = 240;
const POPOVER_EST_HEIGHT = 148;
const HOVER_CLOSE_DELAY_MS = 190;

export function AudioHoverTrigger({
  variant,
  muted,
  mixerPrefs,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onUnmuteMasterIfNeeded,
  className = '',
  children,
}: AudioHoverTriggerProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastMusicBeforeMuteRef = useRef<number>(
    mixerPrefs.musicVolume > 0.05 ? mixerPrefs.musicVolume : 1
  );
  const lastSfxBeforeMuteRef = useRef<number>(
    mixerPrefs.sfxVolume > 0.05 ? mixerPrefs.sfxVolume : 1
  );

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  useEffect(() => {
    if (mixerPrefs.musicVolume > 0.05) {
      lastMusicBeforeMuteRef.current = mixerPrefs.musicVolume;
    }
  }, [mixerPrefs.musicVolume]);

  useEffect(() => {
    if (mixerPrefs.sfxVolume > 0.05) {
      lastSfxBeforeMuteRef.current = mixerPrefs.sfxVolume;
    }
  }, [mixerPrefs.sfxVolume]);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const measuredHeight = popoverRef.current?.offsetHeight || POPOVER_EST_HEIGHT;
    const next = computeDropdownCoords(
      rect,
      POPOVER_WIDTH,
      measuredHeight,
      window.innerWidth,
      window.innerHeight
    );
    setCoords(next);
  }, []);

  const handlePointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    // Skip sticky hover on touch taps so mobile buttons simply toggle on tap
    if (e.pointerType === 'touch') return;
    clearCloseTimer();
    updateCoords();
    setOpen(true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    scheduleClose();
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const handleReposition = () => updateCoords();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updateCoords]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  const musicPct = Math.round(mixerPrefs.musicVolume * 100);
  const sfxDisplayLevel = muted ? 0 : mixerPrefs.sfxVolume;
  const sfxPct = Math.round(sfxDisplayLevel * 100);
  const isChristmasVariant = variant === 'christmas';

  const handleToggleMusicQuickMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSwitch('toggle');
    if (mixerPrefs.musicVolume > 0) {
      onMusicVolumeChange(0);
    } else {
      onMusicVolumeChange(lastMusicBeforeMuteRef.current || 1);
    }
  };

  const handleToggleSfxQuickMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!muted && mixerPrefs.sfxVolume > 0) {
      soundEngine.playUiSwitch('toggle');
      onSfxVolumeChange(0);
    } else {
      if (muted) onUnmuteMasterIfNeeded?.();
      onSfxVolumeChange(lastSfxBeforeMuteRef.current || 1);
      window.setTimeout(() => soundEngine.playUiSwitch('toggle'), 10);
    }
  };

  const handleMusicInput = (nextPct: number) => {
    const nextVol = Math.max(0, Math.min(1, nextPct / 100));
    if (nextVol > 0 && muted) {
      onUnmuteMasterIfNeeded?.();
    }
    onMusicVolumeChange(nextVol);
  };

  const handleSfxInput = (nextPct: number) => {
    const nextVol = Math.max(0, Math.min(1, nextPct / 100));
    if (nextVol > 0 && muted) {
      onUnmuteMasterIfNeeded?.();
    }
    onSfxVolumeChange(nextVol);
  };

  const popoverNode =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="region"
            aria-label="Controles de volumen"
            data-testid={`audio-mixer-popover-${variant}`}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${POPOVER_WIDTH}px`,
              zIndex: 9999,
            }}
            className={`audio-mixer-popover border shadow-2xl select-none text-[#F1F5F9] transition-opacity duration-150 ${
              isChristmasVariant
                ? 'border-[#7DD3FC]/45 bg-[#101822]/96 shadow-[0_14px_34px_rgba(4,12,24,0.62)]'
                : 'border-[#3B4352] bg-[#14171E]/96 shadow-[0_14px_34px_rgba(0,0,0,0.58)]'
            } backdrop-blur-md`}
          >
            {/* Invisible hit-bridge spanning the gap between trigger and dropdown */}
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 h-3 pointer-events-auto ${
                coords.placement === 'below' ? '-top-3' : '-bottom-3'
              }`}
            />

            {/* Subtle top hairline accent matching hovered control */}
            <div
              aria-hidden="true"
              className={`h-[2px] w-full ${
                isChristmasVariant
                  ? 'bg-gradient-to-r from-[#059669] via-[#7DD3FC] to-[#FDE68A]'
                  : 'bg-[#FFE600]'
              }`}
            />

            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#CBD5E1]">
                  {isChristmasVariant ? (
                    <Snowflake className="w-3 h-3 text-[#7DD3FC]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3 h-3 text-[#FFE600]" aria-hidden="true" />
                  )}
                  <span>Mezclador de audio</span>
                </span>
                <span className="text-[9px] font-mono-num text-[#64748B]">0–100%</span>
              </div>

              {/* Música slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMusicQuickMute}
                    aria-label={mixerPrefs.musicVolume > 0 ? 'Silenciar música' : 'Activar música'}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E2E8F0] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                  >
                    {mixerPrefs.musicVolume <= 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                    ) : (
                      <Music2 className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                    )}
                    <span>Música</span>
                  </button>
                  <span
                    data-testid="audio-mixer-music-value"
                    className="text-[10px] font-mono-num font-semibold text-[#7DD3FC] tabular-nums"
                  >
                    {formatVolumePercent(mixerPrefs.musicVolume)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={musicPct}
                  onChange={(e) => handleMusicInput(Number(e.target.value))}
                  data-testid="audio-mixer-music-slider"
                  aria-label="Volumen de la música"
                  className="audio-mixer-slider audio-mixer-slider-music w-full cursor-pointer"
                  style={{ '--mixer-fill': `${musicPct}%` } as React.CSSProperties}
                />
              </div>

              {/* Efectos de sonido slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSfxQuickMute}
                    aria-label={
                      !muted && mixerPrefs.sfxVolume > 0
                        ? 'Silenciar efectos de sonido'
                        : 'Activar efectos de sonido'
                    }
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E2E8F0] hover:text-[#FFE600] transition-colors cursor-pointer"
                  >
                    {sfxDisplayLevel <= 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                    )}
                    <span>Efectos</span>
                  </button>
                  <span
                    data-testid="audio-mixer-sfx-value"
                    className="text-[10px] font-mono-num font-semibold text-[#FFE600] tabular-nums"
                  >
                    {formatVolumePercent(sfxDisplayLevel)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={sfxPct}
                  onChange={(e) => handleSfxInput(Number(e.target.value))}
                  data-testid="audio-mixer-sfx-slider"
                  aria-label="Volumen de los efectos de sonido"
                  className="audio-mixer-slider audio-mixer-slider-sfx w-full cursor-pointer"
                  style={{ '--mixer-fill': `${sfxPct}%` } as React.CSSProperties}
                />
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <span
      ref={triggerRef}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
      className={`inline-flex items-center ${className}`}
    >
      {children}
      {popoverNode}
    </span>
  );
}
