import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Disc3,
  Loader2,
  Pause,
  Play,
  Radio,
  Shuffle,
  SkipBack,
  SkipForward,
  Snowflake,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeDropdownCoords,
  type AudioMixerPrefs,
  type PopoverCoords,
} from '../utils/audioMixer';
import {
  formatTrackTime,
  isPointerFarFromRects,
  XMAS_RADIO_PLAYLIST,
} from '../utils/xmasRadioLogic';
import { xmasRadioPlayer, type XmasRadioSnapshot } from '../services/xmasRadioPlayer';
import { soundEngine } from '../utils/soundEngine';

export interface XmasRadioHoverButtonProps {
  /** Whether Christmas mode (snowfall + radio) is active in App state */
  active: boolean;
  /** Called to sync App's christmasMusicEnabled (snowfall overlay) when playback toggles */
  onActiveChange: (nextActive: boolean) => void;
  /** Current master mute flag from App state */
  muted: boolean;
  /** Shared Folio mixer prefs (music volume synced with XMAS RADIO) */
  mixerPrefs: AudioMixerPrefs;
  onMusicVolumeChange: (nextVolume: number) => void;
  onUnmuteMasterIfNeeded?: () => void;
  /** Visual density: compact pill for title bar, crisp button for in-app top bar */
  placementVariant?: 'title' | 'topbar';
  testId?: string;
}

const POPOVER_WIDTH = 316;
const POPOVER_EST_HEIGHT = 368;
const STICKY_DISMISS_MARGIN_PX = 96;

export function XmasRadioHoverButton({
  active,
  onActiveChange,
  muted,
  mixerPrefs,
  onMusicVolumeChange,
  onUnmuteMasterIfNeeded,
  placementVariant = 'topbar',
  testId = 'xmas-radio-btn',
}: XmasRadioHoverButtonProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const draggingInsideRef = useRef(false);
  const lastVolBeforeMuteRef = useRef(
    mixerPrefs.musicVolume > 0.05 ? mixerPrefs.musicVolume : 0.72
  );

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [radio, setRadio] = useState<XmasRadioSnapshot>(() => xmasRadioPlayer.getSnapshot());

  // Subscribe to singleton player
  useEffect(() => {
    return xmasRadioPlayer.subscribe(setRadio);
  }, []);

  // Keep player volume/mute synced with Folio's mixer & master mute
  useEffect(() => {
    if (mixerPrefs.musicVolume > 0.05) {
      lastVolBeforeMuteRef.current = mixerPrefs.musicVolume;
    }
    xmasRadioPlayer.setVolume(mixerPrefs.musicVolume);
  }, [mixerPrefs.musicVolume]);

  useEffect(() => {
    xmasRadioPlayer.setMuted(muted);
  }, [muted]);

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

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, radio.errorMessage, updateCoords]);

  // Sticky hover dismissal: stays open until cursor moves WELL AWAY from both trigger and popover
  useEffect(() => {
    if (!open) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || draggingInsideRef.current) return;
      const triggerRect = triggerRef.current?.getBoundingClientRect() ?? null;
      const popoverRect = popoverRef.current?.getBoundingClientRect() ?? null;
      if (
        isPointerFarFromRects(
          e.clientX,
          e.clientY,
          [triggerRect, popoverRect],
          STICKY_DISMISS_MARGIN_PX
        )
      ) {
        setOpen(false);
      }
    };

    const handlePointerUp = () => {
      draggingInsideRef.current = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleReposition = () => updateCoords();

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointerdown', handlePointerDownOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointerdown', handlePointerDownOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updateCoords]);

  const handleOpenOnHover = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    updateCoords();
    setOpen(true);
  };

  const handleTogglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    soundEngine.playUiSwitch('toggle');
    if (radio.status === 'playing' || radio.status === 'loading') {
      xmasRadioPlayer.pause();
      onActiveChange(false);
    } else {
      if (muted) onUnmuteMasterIfNeeded?.();
      if (mixerPrefs.musicVolume <= 0) {
        onMusicVolumeChange(lastVolBeforeMuteRef.current || 0.72);
      }
      void xmasRadioPlayer.play();
      onActiveChange(true);
    }
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSwitch('tab');
    if (muted) onUnmuteMasterIfNeeded?.();
    xmasRadioPlayer.prev(true);
    if (!active) onActiveChange(true);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSwitch('tab');
    if (muted) onUnmuteMasterIfNeeded?.();
    xmasRadioPlayer.next(true);
    if (!active) onActiveChange(true);
  };

  const handleToggleShuffle = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSwitch('toggle');
    xmasRadioPlayer.toggleShuffle();
  };

  const handleSelectTrack = (index: number) => {
    soundEngine.playUiSwitch('tab');
    if (muted) onUnmuteMasterIfNeeded?.();
    if (mixerPrefs.musicVolume <= 0) {
      onMusicVolumeChange(lastVolBeforeMuteRef.current || 0.72);
    }
    xmasRadioPlayer.selectTrack(index, true);
    if (!active) onActiveChange(true);
  };

  const handleSeek = (nextTime: number) => {
    xmasRadioPlayer.seekTo(nextTime);
  };

  const handleVolumeSlider = (nextPct: number) => {
    const nextVol = Math.max(0, Math.min(1, nextPct / 100));
    if (nextVol > 0 && muted) onUnmuteMasterIfNeeded?.();
    onMusicVolumeChange(nextVol);
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSwitch('toggle');
    if (!muted && mixerPrefs.musicVolume > 0) {
      onMusicVolumeChange(0);
    } else {
      if (muted) onUnmuteMasterIfNeeded?.();
      onMusicVolumeChange(lastVolBeforeMuteRef.current || 0.72);
    }
  };

  const isPlaying = radio.status === 'playing';
  const isLoading = radio.status === 'loading';
  const displayVolPct = muted ? 0 : Math.round(mixerPrefs.musicVolume * 100);
  const progressMax = radio.duration > 0 ? radio.duration : 100;
  const progressValue = radio.duration > 0 ? Math.min(radio.currentTime, radio.duration) : 0;

  const popoverNode =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="region"
            aria-label="Reproductor XMAS RADIO"
            data-testid="xmas-radio-popover"
            onPointerDown={() => {
              draggingInsideRef.current = true;
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${POPOVER_WIDTH}px`,
              zIndex: 9999,
            }}
            className="select-none rounded-lg overflow-hidden border-2 border-[#FDE047]/75 bg-gradient-to-br from-[#071D17]/97 via-[#101824]/97 to-[#2B0A16]/97 text-white shadow-[0_22px_56px_-10px_rgba(190,18,60,0.55),0_0_24px_rgba(16,185,129,0.28)] backdrop-blur-md"
          >
            {/* Festive Candy-Stripe Header Accent */}
            <div
              aria-hidden="true"
              className="h-1.5 w-full"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(-45deg, #DC2626 0px, #DC2626 10px, #F8FAFC 10px, #F8FAFC 18px, #059669 18px, #059669 28px, #FDE047 28px, #FDE047 36px)',
              }}
            />

            {/* Header row */}
            <div className="flex items-center justify-between px-3.5 pt-3 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-[#DC2626] via-[#F59E0B] to-[#059669] shadow-[0_0_10px_rgba(253,224,71,0.5)]">
                  <Radio className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xs font-black tracking-[0.14em] uppercase bg-gradient-to-r from-[#FEF08A] via-[#FFFFFF] to-[#6EE7B7] bg-clip-text text-transparent">
                    XMAS RADIO
                  </p>
                  <p className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#CBD5E1]/80">
                    Especial 25 Dic · {radio.trackIndex + 1}/{XMAS_RADIO_PLAYLIST.length}
                    {radio.shuffle ? ' · Aleatorio' : ''}
                  </p>
                </div>
              </div>
              <Snowflake
                className={`w-4 h-4 text-[#7DD3FC] ${isPlaying ? 'animate-spin' : 'opacity-65'}`}
                style={isPlaying ? { animationDuration: '7s' } : undefined}
                aria-hidden="true"
              />
            </div>

            {/* Now Playing card */}
            <div className="px-3.5 pt-3 pb-2.5">
              <div className="flex items-center gap-3">
                <div
                  className="relative w-12 h-12 rounded-full shrink-0 flex items-center justify-center border-2 border-[#FEF08A]/70 shadow-lg"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${radio.track.secondaryHex} 0%, ${radio.track.accentHex} 58%, #0B0B0C 100%)`,
                  }}
                >
                  <Disc3
                    className={`w-7 h-7 text-white/90 ${isPlaying ? 'animate-spin' : ''}`}
                    style={isPlaying ? { animationDuration: '3.2s' } : undefined}
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="font-display text-[13px] font-bold leading-snug text-white truncate"
                    title={radio.track.title}
                  >
                    {radio.track.title}
                  </p>
                  <p className="text-[11px] font-medium text-[#FDE68A] truncate">
                    {radio.track.artist}
                  </p>
                </div>
              </div>

              {radio.errorMessage && (
                <div className="mt-2 px-2.5 py-1.5 rounded bg-[#7F1D1D]/75 border border-[#FCA5A5]/45 text-[10px] text-[#FEE2E2] flex items-center justify-between gap-2">
                  <span className="leading-tight">{radio.errorMessage}</span>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="shrink-0 font-bold underline underline-offset-2 text-[#FEF08A] cursor-pointer"
                  >
                    Siguiente
                  </button>
                </div>
              )}

              {/* Seek / Progress bar */}
              <div className="mt-3 space-y-1">
                <input
                  type="range"
                  aria-label="Progreso de la canción"
                  min={0}
                  max={progressMax}
                  step={0.5}
                  value={progressValue}
                  disabled={radio.duration <= 0}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#FDE047] bg-white/20 disabled:opacity-45"
                />
                <div className="flex items-center justify-between font-mono-num text-[10px] text-[#CBD5E1]">
                  <span>{formatTrackTime(progressValue)}</span>
                  <span>{radio.duration > 0 ? formatTrackTime(radio.duration) : '--:--'}</span>
                </div>
              </div>

              {/* Transport controls */}
              <div className="mt-2.5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleShuffle}
                  aria-pressed={radio.shuffle}
                  aria-label={radio.shuffle ? 'Desactivar modo aleatorio' : 'Activar modo aleatorio'}
                  title={radio.shuffle ? 'Modo aleatorio: ON' : 'Modo aleatorio: OFF'}
                  data-testid="xmas-radio-shuffle-btn"
                  className={`w-8 h-8 rounded-full flex items-center justify-center border transition cursor-pointer ${
                    radio.shuffle
                      ? 'bg-[#059669]/85 border-[#FEF08A] text-[#FEF08A] shadow-[0_0_12px_rgba(16,185,129,0.55)]'
                      : 'bg-white/10 hover:bg-white/20 text-white/80 border-white/15'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Canción anterior"
                  data-testid="xmas-radio-prev-btn"
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pausar XMAS RADIO' : 'Reproducir XMAS RADIO'}
                  data-testid="xmas-radio-play-btn"
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-gradient-to-br from-[#EF4444] via-[#F59E0B] to-[#10B981] text-white border-2 border-[#FEF08A] shadow-[0_6px_18px_rgba(239,68,68,0.5)] hover:brightness-110 transition cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="w-5 h-5 fill-current translate-x-[1px]" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Siguiente canción"
                  data-testid="xmas-radio-next-btn"
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                </button>
                <span aria-hidden="true" className="w-8 h-8 shrink-0" />
              </div>

              {/* Volume row */}
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={displayVolPct === 0 ? 'Activar volumen' : 'Silenciar volumen'}
                  className="w-6 h-6 rounded flex items-center justify-center text-[#FDE68A] hover:bg-white/10 transition cursor-pointer shrink-0"
                >
                  {displayVolPct === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Volumen de XMAS RADIO"
                  min={0}
                  max={100}
                  step={1}
                  value={displayVolPct}
                  onChange={(e) => handleVolumeSlider(Number(e.target.value))}
                  className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-[#34D399] bg-white/20"
                />
                <span className="font-mono-num text-[10px] w-8 text-right text-[#CBD5E1]">
                  {displayVolPct}%
                </span>
              </div>
            </div>

            {/* Track Queue */}
            <div className="border-t border-white/10 bg-black/30 px-2 py-1.5 max-h-[168px] overflow-y-auto">
              {XMAS_RADIO_PLAYLIST.map((item, idx) => {
                const isCurrent = idx === radio.trackIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTrack(idx)}
                    data-testid={`xmas-radio-track-${idx}`}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition cursor-pointer ${
                      isCurrent
                        ? 'bg-gradient-to-r from-[#DC2626]/40 via-[#F59E0B]/20 to-[#059669]/40 border border-[#FDE047]/45 text-white'
                        : 'hover:bg-white/10 border border-transparent text-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-[11px] leading-tight truncate ${
                          isCurrent ? 'font-bold text-[#FEF08A]' : 'font-medium text-white/90'
                        }`}
                      >
                        {idx + 1}. {item.title}
                      </span>
                      <span className="block text-[9.5px] text-[#94A3B8] truncate">
                        {item.artist}
                      </span>
                    </span>
                    {isCurrent && isPlaying && (
                      <span
                        aria-hidden="true"
                        className="flex items-end gap-[2px] h-3 shrink-0 pr-0.5"
                      >
                        <span className="w-[2px] h-full rounded-sm bg-[#FDE047] xmas-radio-eq-bar" />
                        <span
                          className="w-[2px] h-full rounded-sm bg-[#34D399] xmas-radio-eq-bar"
                          style={{ animationDelay: '0.18s' }}
                        />
                        <span
                          className="w-[2px] h-full rounded-sm bg-[#FB7185] xmas-radio-eq-bar"
                          style={{ animationDelay: '0.35s' }}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid={testId}
        aria-pressed={isPlaying}
        aria-expanded={open}
        title="XMAS RADIO — Pasa el cursor para abrir el reproductor navideño"
        onPointerEnter={handleOpenOnHover}
        onClick={(e) => {
          // On touch devices, tap opens/toggles popover or toggles playback cleanly
          if (!open && window.matchMedia('(hover: none)').matches) {
            e.stopPropagation();
            updateCoords();
            setOpen(true);
            return;
          }
          handleTogglePlay(e);
        }}
        className={`xmas-radio-btn relative inline-flex items-center gap-1.5 overflow-hidden rounded-[4px] border border-[#FEF08A] text-white font-display font-black uppercase tracking-[0.09em] whitespace-nowrap cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.98] ${
          placementVariant === 'title' ? 'px-2.5 py-1 text-[11px]' : 'px-2.5 py-0.5 text-[11px]'
        }`}
      >
        {/* Animated specular sheen sweep */}
        <span
          aria-hidden="true"
          className="xmas-radio-sheen pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
        />
        <Radio
          className="relative z-10 w-3.5 h-3.5 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
          aria-hidden="true"
        />
        <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
          XMAS RADIO
        </span>
        {isPlaying ? (
          <span
            aria-hidden="true"
            className="relative z-10 inline-flex items-end gap-[2px] h-2.5 ml-0.5"
          >
            <span className="w-[2px] h-full rounded-sm bg-[#FEF08A] xmas-radio-eq-bar" />
            <span
              className="w-[2px] h-full rounded-sm bg-white xmas-radio-eq-bar"
              style={{ animationDelay: '0.16s' }}
            />
            <span
              className="w-[2px] h-full rounded-sm bg-[#FEF08A] xmas-radio-eq-bar"
              style={{ animationDelay: '0.32s' }}
            />
          </span>
        ) : isLoading ? (
          <Loader2
            className="relative z-10 w-3 h-3 animate-spin text-[#FEF08A] ml-0.5"
            aria-hidden="true"
          />
        ) : (
          <span
            aria-hidden="true"
            className="relative z-10 w-1.5 h-1.5 rounded-full bg-[#FEF08A] shadow-[0_0_6px_#FEF08A]"
          />
        )}
      </button>
      {popoverNode}
    </>
  );
}
