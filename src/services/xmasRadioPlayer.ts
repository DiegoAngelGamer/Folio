import {
  getNextTrackIndex,
  getPrevTrackIndex,
  getRandomTrackIndex,
  XMAS_RADIO_PLAYLIST,
  type XmasRadioTrack,
} from '../utils/xmasRadioLogic';

const SHUFFLE_STORAGE_KEY = 'folio_xmas_radio_shuffle';

function readStoredShuffle(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(SHUFFLE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredShuffle(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SHUFFLE_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export type XmasRadioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface XmasRadioSnapshot {
  trackIndex: number;
  track: XmasRadioTrack;
  status: XmasRadioStatus;
  currentTime: number;
  duration: number;
  volume: number; // 0..1
  muted: boolean;
  shuffle: boolean;
  errorMessage: string | null;
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      height: string | number;
      width: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

type Listener = (snapshot: XmasRadioSnapshot) => void;

// YouTube PlayerState constants
const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No browser window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      ytApiPromise = null;
      reject(new Error('YouTube API timeout'));
    }, 12000);

    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (settled) return;
      if (window.YT?.Player) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve(window.YT);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

class XmasRadioPlayer {
  private trackIndex = 0;
  private status: XmasRadioStatus = 'idle';
  private currentTime = 0;
  private duration = 0;
  private volume = 0.72;
  private muted = false;
  private shuffle = readStoredShuffle();
  private history: number[] = [];
  private errorMessage: string | null = null;
  private usingBackup = false;
  private wantPlay = false;

  private player: YTPlayerInstance | null = null;
  private playerReady = false;
  private initPromise: Promise<void> | null = null;
  private mountEl: HTMLDivElement | null = null;
  private pollTimer: number | null = null;
  private listeners = new Set<Listener>();

  getSnapshot(): XmasRadioSnapshot {
    return {
      trackIndex: this.trackIndex,
      track: XMAS_RADIO_PLAYLIST[this.trackIndex] ?? XMAS_RADIO_PLAYLIST[0],
      status: this.status,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      muted: this.muted,
      shuffle: this.shuffle,
      errorMessage: this.errorMessage,
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private startPolling() {
    if (this.pollTimer !== null || typeof window === 'undefined') return;
    this.pollTimer = window.setInterval(() => {
      if (!this.player || !this.playerReady) return;
      try {
        const nextTime = this.player.getCurrentTime();
        const nextDuration = this.player.getDuration();
        const changed =
          Math.abs(nextTime - this.currentTime) > 0.25 ||
          Math.abs(nextDuration - this.duration) > 0.5;
        if (changed) {
          this.currentTime = Number.isFinite(nextTime) ? nextTime : 0;
          this.duration = Number.isFinite(nextDuration) ? nextDuration : 0;
          this.emit();
        }
      } catch {
        // Ignore transient iframe state reads
      }
    }, 500);
  }

  private stopPolling() {
    if (this.pollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private applyVolumeToPlayer() {
    if (!this.player || !this.playerReady) return;
    try {
      this.player.setVolume(Math.round(Math.max(0, Math.min(1, this.volume)) * 100));
      if (this.muted || this.volume <= 0) {
        this.player.mute();
      } else {
        this.player.unMute();
      }
    } catch {
      // Ignore if player detached
    }
  }

  private activeVideoId(): string {
    const track = XMAS_RADIO_PLAYLIST[this.trackIndex] ?? XMAS_RADIO_PLAYLIST[0];
    return this.usingBackup && track.backupVideoId ? track.backupVideoId : track.videoId;
  }

  private ensurePlayer(): Promise<void> {
    if (this.playerReady && this.player) return Promise.resolve();
    if (this.initPromise) return this.initPromise;
    if (typeof document === 'undefined') return Promise.resolve();

    this.initPromise = (async () => {
      const YT = await loadYouTubeIframeApi();
      if (!this.mountEl) {
        const container = document.createElement('div');
        container.setAttribute('aria-hidden', 'true');
        container.style.position = 'fixed';
        container.style.width = '1px';
        container.style.height = '1px';
        container.style.left = '-9999px';
        container.style.top = '-9999px';
        container.style.opacity = '0.001';
        container.style.pointerEvents = 'none';
        container.style.overflow = 'hidden';
        const inner = document.createElement('div');
        container.appendChild(inner);
        document.body.appendChild(container);
        this.mountEl = inner;
      }

      await new Promise<void>((resolve) => {
        this.player = new YT.Player(this.mountEl!, {
          width: 200,
          height: 200,
          videoId: this.activeVideoId(),
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              this.playerReady = true;
              this.applyVolumeToPlayer();
              if (this.wantPlay) {
                try {
                  this.player?.loadVideoById(this.activeVideoId());
                  this.player?.playVideo();
                } catch {
                  // Wait for next user gesture
                }
              }
              resolve();
            },
            onStateChange: (event) => {
              if (event.data === YT_PLAYING) {
                this.status = 'playing';
                this.errorMessage = null;
                this.startPolling();
                this.emit();
              } else if (event.data === YT_BUFFERING) {
                if (this.wantPlay) {
                  this.status = 'loading';
                  this.emit();
                }
              } else if (event.data === YT_PAUSED) {
                if (this.status !== 'error') {
                  this.status = 'paused';
                }
                this.stopPolling();
                this.emit();
              } else if (event.data === YT_ENDED) {
                this.stopPolling();
                this.next(true);
              }
            },
            onError: () => {
              const track = XMAS_RADIO_PLAYLIST[this.trackIndex];
              if (!this.usingBackup && track?.backupVideoId) {
                this.usingBackup = true;
                this.status = 'loading';
                this.errorMessage = null;
                this.emit();
                try {
                  this.player?.loadVideoById(track.backupVideoId);
                  if (this.wantPlay) {
                    this.player?.playVideo();
                  }
                } catch {
                  this.status = 'error';
                  this.errorMessage = 'No se pudo cargar esta pista aquí.';
                  this.emit();
                }
                return;
              }
              this.status = 'error';
              this.stopPolling();
              this.errorMessage = 'Esta pista restringe reproducción incrustada.';
              this.emit();
            },
          },
        });
      });
    })().catch(() => {
      this.initPromise = null;
      this.status = 'error';
      this.errorMessage = 'No se pudo conectar con XMAS RADIO.';
      this.emit();
    });

    return this.initPromise;
  }

  async play() {
    this.wantPlay = true;
    this.errorMessage = null;
    this.status = 'loading';
    this.emit();

    await this.ensurePlayer();
    if (!this.player || !this.playerReady || !this.wantPlay) return;
    try {
      this.applyVolumeToPlayer();
      this.player.playVideo();
    } catch {
      this.status = 'error';
      this.errorMessage = 'Pulsa de nuevo para reproducir.';
      this.emit();
    }
  }

  pause() {
    this.wantPlay = false;
    this.stopPolling();
    if (this.player && this.playerReady) {
      try {
        this.player.pauseVideo();
      } catch {
        // Ignore
      }
    }
    if (this.status !== 'idle') {
      this.status = 'paused';
    }
    this.emit();
  }

  togglePlay(): boolean {
    if (this.status === 'playing' || this.status === 'loading') {
      this.pause();
      return false;
    }
    void this.play();
    return true;
  }

  selectTrack(index: number, autoPlay = true) {
    const len = XMAS_RADIO_PLAYLIST.length;
    this.trackIndex = ((index % len) + len) % len;
    this.usingBackup = false;
    this.currentTime = 0;
    this.duration = 0;
    this.errorMessage = null;
    this.wantPlay = autoPlay;
    this.status = autoPlay ? 'loading' : 'paused';
    this.emit();

    if (this.player && this.playerReady) {
      try {
        const videoId = this.activeVideoId();
        if (autoPlay) {
          this.player.loadVideoById(videoId);
        } else {
          this.player.cueVideoById(videoId);
        }
      } catch {
        this.status = 'error';
        this.errorMessage = 'No se pudo cambiar de pista.';
        this.emit();
      }
    } else if (autoPlay) {
      void this.play();
    }
  }

  next(autoPlay = true) {
    if (this.shuffle) {
      this.history.push(this.trackIndex);
      if (this.history.length > 30) {
        this.history.shift();
      }
      this.selectTrack(getRandomTrackIndex(this.trackIndex), autoPlay);
      return;
    }
    this.selectTrack(getNextTrackIndex(this.trackIndex), autoPlay);
  }

  prev(autoPlay = true) {
    if (this.currentTime > 4) {
      this.seekTo(0);
      return;
    }
    if (this.shuffle && this.history.length > 0) {
      const prevIdx = this.history.pop()!;
      this.selectTrack(prevIdx, autoPlay);
      return;
    }
    this.selectTrack(getPrevTrackIndex(this.trackIndex), autoPlay);
  }

  setShuffle(enabled: boolean) {
    this.shuffle = Boolean(enabled);
    if (!this.shuffle) {
      this.history = [];
    }
    writeStoredShuffle(this.shuffle);
    this.emit();
  }

  toggleShuffle(): boolean {
    const next = !this.shuffle;
    this.setShuffle(next);
    return next;
  }

  seekTo(seconds: number) {
    const clamped = Math.max(0, this.duration > 0 ? Math.min(this.duration, seconds) : seconds);
    this.currentTime = clamped;
    this.emit();
    if (this.player && this.playerReady) {
      try {
        this.player.seekTo(clamped, true);
      } catch {
        // Ignore
      }
    }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyVolumeToPlayer();
    this.emit();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyVolumeToPlayer();
    this.emit();
  }
}

export const xmasRadioPlayer = new XmasRadioPlayer();
