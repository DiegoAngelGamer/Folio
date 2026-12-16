import { useEffect, useState } from 'react';
import { Disc3, Volume2, VolumeX } from 'lucide-react';
import { daglatroMusic, type DaglatroMusicSnapshot } from '../utils/daglatroMusicPlayer';
import { soundEngine } from '../utils/soundEngine';

interface DaglatroMusicBarProps {
  compact?: boolean;
  fullWidth?: boolean;
  onUnmuteMasterIfNeeded?: () => void;
}

export function DaglatroMusicBar({
  compact = false,
  fullWidth = false,
  onUnmuteMasterIfNeeded,
}: DaglatroMusicBarProps) {
  const [snap, setSnap] = useState<DaglatroMusicSnapshot>(() => daglatroMusic.getSnapshot());

  useEffect(() => {
    return daglatroMusic.subscribe(setSnap);
  }, []);

  const isEffectivelyMuted = snap.muted || snap.masterMuted || !snap.enabled || snap.volume <= 0;
  const volumePct = Math.round(snap.volume * 100);

  const handleToggleMute = () => {
    soundEngine.playUiSwitch('toggle');
    if (snap.masterMuted && isEffectivelyMuted) {
      onUnmuteMasterIfNeeded?.();
    }
    if (!snap.enabled || snap.muted || snap.volume <= 0) {
      if (snap.volume <= 0) {
        daglatroMusic.setVolume(0.48);
      } else {
        daglatroMusic.setMuted(false);
      }
    } else {
      daglatroMusic.setMuted(true);
    }
  };

  const handleVolumeChange = (nextPct: number) => {
    const nextVol = Math.max(0, Math.min(1, nextPct / 100));
    if (nextVol > 0 && snap.masterMuted) {
      onUnmuteMasterIfNeeded?.();
    }
    daglatroMusic.setVolume(nextVol);
  };

  return (
    <div
      data-testid="daglatro-music-bar"
      className={`daglatro-landscape-music ${
        fullWidth ? 'flex w-full justify-between' : 'inline-flex'
      } items-center gap-1.5 border border-[#2D3542] bg-[#12161F] text-white select-none ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Disc3
          className={`w-3.5 h-3.5 shrink-0 ${
            !isEffectivelyMuted && snap.isPlaying
              ? 'text-[#FFE600] animate-spin'
              : 'text-[#64748B]'
          }`}
          style={!isEffectivelyMuted && snap.isPlaying ? { animationDuration: '4s' } : undefined}
          aria-hidden="true"
        />
        <span className="text-[11px] font-mono-num font-semibold text-white/85 whitespace-nowrap truncate">
          {fullWidth ? 'Banda' : 'Main Theme'}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleToggleMute}
          data-testid="daglatro-music-mute-btn"
          aria-label={isEffectivelyMuted ? 'Activar música de Balatro' : 'Mutear música de Balatro'}
          aria-pressed={!isEffectivelyMuted}
          title={isEffectivelyMuted ? 'Activar música' : 'Mutear música'}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-mono-num font-bold transition-colors cursor-pointer shrink-0 ${
            isEffectivelyMuted
              ? 'border-white/20 bg-white/5 text-white/70 hover:text-white hover:border-white/40'
              : 'border-[#FFE600] bg-[#FFE600] text-[#111316] hover:bg-white'
          }`}
        >
          {isEffectivelyMuted ? (
            <VolumeX className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3 h-3" aria-hidden="true" />
          )}
          <span>{isEffectivelyMuted ? 'Mute' : 'BGM'}</span>
        </button>

        <label className="flex items-center gap-1 cursor-pointer">
          <span className="sr-only">Volumen de música de DAGlatro</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={isEffectivelyMuted && !snap.enabled ? 0 : volumePct}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            data-testid="daglatro-music-volume-slider"
            aria-label="Volumen de la música de DAGlatro"
            className="w-16 sm:w-20 h-1.5 accent-[#FFE600] cursor-pointer bg-[#2B3342]"
          />
          <span
            data-testid="daglatro-music-volume-label"
            className="w-7 text-right text-[10px] font-mono-num text-[#FFE600]"
          >
            {isEffectivelyMuted ? '0%' : `${volumePct}%`}
          </span>
        </label>
      </div>
    </div>
  );
}
