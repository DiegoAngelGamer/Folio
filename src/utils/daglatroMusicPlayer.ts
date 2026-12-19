import {
  advanceTrackPosition,
  BALATRO_MAIN_THEME_URL,
  BALATRO_THEME_LOOP_SPEC,
  buildSeamlessLoopChannelData,
  clampVolume,
  computeEffectiveMusicGain,
  resolveAudioProxyUrl,
  sanitizeMusicPrefs,
  wrapTrackPosition,
  type DaglatroMusicPrefs,
} from './daglatroMusicLogic';

const MUSIC_PREFS_STORAGE_KEY = 'folio_daglatro_music_v1';

export interface DaglatroMusicSnapshot {
  enabled: boolean;
  muted: boolean;
  masterMuted: boolean;
  volume: number;
  inDaglatro: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  lastOffsetSec: number;
}

interface DecodedLoopBuffer {
  buffer: AudioBuffer;
  loopStartSec: number;
  loopEndSec: number;
  durationSec: number;
}

type MusicListener = (snapshot: DaglatroMusicSnapshot) => void;

function loadStoredMusicPrefs(): DaglatroMusicPrefs {
  try {
    if (typeof localStorage === 'undefined') {
      return sanitizeMusicPrefs(null);
    }
    const raw = localStorage.getItem(MUSIC_PREFS_STORAGE_KEY);
    if (!raw) return sanitizeMusicPrefs(null);
    return sanitizeMusicPrefs(JSON.parse(raw));
  } catch {
    return sanitizeMusicPrefs(null);
  }
}

function saveStoredMusicPrefs(prefs: DaglatroMusicPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MUSIC_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

class DaglatroMusicPlayer {
  private prefs: DaglatroMusicPrefs = loadStoredMusicPrefs();
  private inDaglatro = false;
  private masterMuted = false;
  private masterMusicVolume = 1;
  private isLoading = false;
  private isPlaying = false;

  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private sourceStartedCtxTime: number | null = null;
  private sourceStartOffsetSec = 0;

  private loopData: DecodedLoopBuffer | null = null;
  private loadPromise: Promise<DecodedLoopBuffer | null> | null = null;
  private useFallbackElement = false;
  private fallbackAudio: HTMLAudioElement | null = null;
  private fallbackFadeRaf = 0;
  private fallbackCurrentVol = 0;

  private fadeOutTimer = 0;
  private playGeneration = 0;
  private listeners = new Set<MusicListener>();
  private unloadHookBound = false;

  private bindUnloadHook() {
    if (this.unloadHookBound || typeof window === 'undefined') return;
    this.unloadHookBound = true;
    const persistOffset = () => {
      if (this.isPlaying) {
        this.prefs = {
          ...this.prefs,
          lastOffsetSec: this.getCurrentOffsetSec(),
        };
      }
      saveStoredMusicPrefs(this.prefs);
    };
    window.addEventListener('pagehide', persistOffset);
    window.addEventListener('beforeunload', persistOffset);
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  subscribe(listener: MusicListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): DaglatroMusicSnapshot {
    return {
      enabled: this.prefs.enabled,
      muted: this.prefs.muted,
      masterMuted: this.masterMuted,
      volume: this.prefs.volume,
      inDaglatro: this.inDaglatro,
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      lastOffsetSec: this.getCurrentOffsetSec(),
    };
  }

  private ensureAudioGraph(): { ctx: AudioContext; gain: GainNode } | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.gainNode) {
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
      this.gainNode.connect(this.ctx.destination);
    }
    return { ctx: this.ctx, gain: this.gainNode };
  }

  private getTargetGain(): number {
    if (this.masterMusicVolume <= 0) return 0;
    return (
      computeEffectiveMusicGain({
        volume: this.prefs.volume,
        musicMuted: this.prefs.muted,
        masterMuted: this.masterMuted,
        inDaglatro: this.inDaglatro,
        enabled: this.prefs.enabled,
      }) * this.masterMusicVolume
    );
  }

  getCurrentOffsetSec(): number {
    if (this.useFallbackElement && this.fallbackAudio) {
      const loopStart = BALATRO_THEME_LOOP_SPEC.loopStartSec;
      const loopEnd = BALATRO_THEME_LOOP_SPEC.loopEndSec;
      return wrapTrackPosition(this.fallbackAudio.currentTime || this.prefs.lastOffsetSec, loopStart, loopEnd);
    }
    if (!this.isPlaying || !this.ctx || this.sourceStartedCtxTime === null || !this.loopData) {
      return this.prefs.lastOffsetSec;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.sourceStartedCtxTime);
    return advanceTrackPosition(
      this.sourceStartOffsetSec,
      elapsed,
      BALATRO_THEME_LOOP_SPEC.playbackRate,
      this.loopData.loopStartSec,
      this.loopData.loopEndSec
    );
  }

  private async loadDecodedLoopBuffer(ctx: AudioContext): Promise<DecodedLoopBuffer | null> {
    if (this.loopData) return this.loopData;
    if (this.loadPromise) return this.loadPromise;

    this.isLoading = true;
    this.emit();

    this.loadPromise = (async () => {
      try {
        const res = await fetch(resolveAudioProxyUrl(BALATRO_MAIN_THEME_URL));
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!contentType.includes('audio')) {
          throw new Error(`Unexpected content-type: ${contentType}`);
        }
        const arrBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrBuf);

        const srcChannels: Float32Array[] = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) {
          srcChannels.push(decoded.getChannelData(c));
        }

        const built = buildSeamlessLoopChannelData(
          srcChannels,
          decoded.sampleRate,
          BALATRO_THEME_LOOP_SPEC
        );
        const seamlessBuffer = ctx.createBuffer(
          built.channels.length,
          built.params.trimmedLength,
          decoded.sampleRate
        );
        for (let c = 0; c < built.channels.length; c++) {
          seamlessBuffer.getChannelData(c).set(built.channels[c]);
        }

        const data: DecodedLoopBuffer = {
          buffer: seamlessBuffer,
          loopStartSec: built.params.loopStartSec,
          loopEndSec: built.params.loopEndSec,
          durationSec: built.durationSec,
        };
        this.loopData = data;
        this.useFallbackElement = false;
        return data;
      } catch {
        // Fallback to direct HTMLAudioElement if /api/audio-proxy is unavailable (e.g. static build)
        this.useFallbackElement = true;
        return null;
      } finally {
        this.isLoading = false;
        this.emit();
      }
    })();

    const result = await this.loadPromise;
    if (!result && !this.useFallbackElement) {
      this.loadPromise = null;
    }
    return result;
  }

  private ensureFallbackAudio(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (this.fallbackAudio) return this.fallbackAudio;
    const el = new Audio(BALATRO_MAIN_THEME_URL);
    el.preload = 'auto';
    el.loop = false;
    el.volume = 0;
    const spec = BALATRO_THEME_LOOP_SPEC;
    el.playbackRate = spec.playbackRate;
    const pitchEl = el as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchEl.preservesPitch = false;
    pitchEl.mozPreservesPitch = false;
    pitchEl.webkitPreservesPitch = false;
    el.addEventListener('timeupdate', () => {
      if (el.currentTime >= spec.loopEndSec) {
        el.currentTime = spec.loopStartSec;
      }
    });
    el.addEventListener('ended', () => {
      el.currentTime = spec.loopStartSec;
      void el.play().catch(() => {});
    });
    this.fallbackAudio = el;
    return el;
  }

  private rampFallbackVolume(target: number, durationMs: number, onDone?: () => void) {
    cancelAnimationFrame(this.fallbackFadeRaf);
    const el = this.fallbackAudio;
    if (!el) {
      onDone?.();
      return;
    }
    const startVol = this.fallbackCurrentVol;
    const clampedTarget = Math.max(0, Math.min(1, target));
    if (durationMs <= 10 || Math.abs(clampedTarget - startVol) < 0.001) {
      this.fallbackCurrentVol = clampedTarget;
      el.volume = clampedTarget;
      onDone?.();
      return;
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const v = startVol + (clampedTarget - startVol) * p;
      this.fallbackCurrentVol = v;
      el.volume = Math.max(0, Math.min(1, v));
      if (p < 1) {
        this.fallbackFadeRaf = requestAnimationFrame(tick);
      } else {
        onDone?.();
      }
    };
    this.fallbackFadeRaf = requestAnimationFrame(tick);
  }

  private stopWebAudioSourceImmediate() {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch {
        // Ignore already stopped
      }
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.sourceNode = null;
    }
    this.sourceStartedCtxTime = null;
    this.isPlaying = false;
  }

  private pausePreservePosition(fadeOutMs: number) {
    clearTimeout(this.fadeOutTimer);
    if (!this.isPlaying && !this.fallbackAudio) return;

    const currentOffset = this.getCurrentOffsetSec();
    this.prefs = { ...this.prefs, lastOffsetSec: currentOffset };
    saveStoredMusicPrefs(this.prefs);

    if (this.useFallbackElement && this.fallbackAudio) {
      const el = this.fallbackAudio;
      this.rampFallbackVolume(0, fadeOutMs, () => {
        if (this.getTargetGain() <= 0.0001) {
          this.prefs = {
            ...this.prefs,
            lastOffsetSec: this.getCurrentOffsetSec(),
          };
          saveStoredMusicPrefs(this.prefs);
          el.pause();
          this.isPlaying = false;
          this.emit();
        }
      });
      return;
    }

    if (this.ctx && this.gainNode && this.isPlaying) {
      const now = this.ctx.currentTime;
      const g = this.gainNode.gain;
      const curGain = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(curGain, now);
      g.linearRampToValueAtTime(0, now + fadeOutMs / 1000);

      this.fadeOutTimer = window.setTimeout(() => {
        if (this.getTargetGain() <= 0.0001) {
          const finalOffset = this.getCurrentOffsetSec();
          this.prefs = { ...this.prefs, lastOffsetSec: finalOffset };
          saveStoredMusicPrefs(this.prefs);
          this.stopWebAudioSourceImmediate();
          this.emit();
        }
      }, fadeOutMs + 45);
    }
  }

  private async startOrResumeWithFadeIn(fadeInMs: number) {
    this.bindUnloadHook();
    clearTimeout(this.fadeOutTimer);
    const targetGain = this.getTargetGain();
    if (targetGain <= 0.0001) return;

    const gen = ++this.playGeneration;

    // If Web Audio source is already running (e.g. returned mid-fade-out!), ramp smoothly back up
    if (!this.useFallbackElement && this.isPlaying && this.ctx && this.gainNode && this.sourceNode) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const g = this.gainNode.gain;
      const curVal = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(curVal, now);
      g.linearRampToValueAtTime(targetGain, now + fadeInMs / 1000);
      this.emit();
      return;
    }

    const graph = this.ensureAudioGraph();
    if (!graph) {
      this.useFallbackElement = true;
    }

    let decodedLoop: DecodedLoopBuffer | null = null;
    if (graph && !this.useFallbackElement) {
      decodedLoop = await this.loadDecodedLoopBuffer(graph.ctx);
      if (gen !== this.playGeneration) return;
    }

    // Re-check target gain after async download/decode
    const postLoadTarget = this.getTargetGain();
    if (postLoadTarget <= 0.0001) return;

    if (decodedLoop && graph) {
      const { ctx, gain } = graph;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      this.stopWebAudioSourceImmediate();

      const startOffset = wrapTrackPosition(
        this.prefs.lastOffsetSec,
        decodedLoop.loopStartSec,
        decodedLoop.loopEndSec
      );

      const src = ctx.createBufferSource();
      src.buffer = decodedLoop.buffer;
      src.loop = true;
      src.loopStart = decodedLoop.loopStartSec;
      src.loopEnd = decodedLoop.loopEndSec;
      src.playbackRate.setValueAtTime(BALATRO_THEME_LOOP_SPEC.playbackRate, ctx.currentTime);
      src.connect(gain);

      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(postLoadTarget, now + fadeInMs / 1000);

      src.start(now, startOffset);
      this.sourceNode = src;
      this.sourceStartedCtxTime = now;
      this.sourceStartOffsetSec = startOffset;
      this.isPlaying = true;
      this.emit();
      return;
    }

    // Fallback HTMLAudioElement path
    const el = this.ensureFallbackAudio();
    if (!el) return;
    const spec = BALATRO_THEME_LOOP_SPEC;
    const resumeOffset = Math.max(spec.introTrimSec, wrapTrackPosition(this.prefs.lastOffsetSec, spec.loopStartSec, spec.loopEndSec));
    if (Math.abs(el.currentTime - resumeOffset) > 0.25) {
      try {
        el.currentTime = resumeOffset;
      } catch {
        // Ignore seek before metadata loaded
      }
    }
    this.isPlaying = true;
    this.emit();
    try {
      await el.play();
      if (gen !== this.playGeneration || this.getTargetGain() <= 0.0001) {
        el.pause();
        this.isPlaying = false;
        this.emit();
        return;
      }
      this.rampFallbackVolume(postLoadTarget, fadeInMs);
    } catch {
      this.isPlaying = false;
      this.emit();
    }
  }

  private syncPlayback(fadeInMs = BALATRO_THEME_LOOP_SPEC.fadeInMs, fadeOutMs = BALATRO_THEME_LOOP_SPEC.fadeOutMs) {
    const target = this.getTargetGain();
    if (target > 0.0001) {
      void this.startOrResumeWithFadeIn(fadeInMs);
    } else {
      this.playGeneration++;
      this.pausePreservePosition(fadeOutMs);
    }
  }

  enableAndPlay(): void {
    this.prefs = { ...this.prefs, enabled: true, muted: false };
    saveStoredMusicPrefs(this.prefs);
    this.inDaglatro = true;
    this.syncPlayback(BALATRO_THEME_LOOP_SPEC.fadeInMs, BALATRO_THEME_LOOP_SPEC.fadeOutMs);
    this.emit();
  }

  setEnabled(enabled: boolean): void {
    if (this.prefs.enabled === enabled) return;
    this.prefs = { ...this.prefs, enabled };
    saveStoredMusicPrefs(this.prefs);
    this.syncPlayback(BALATRO_THEME_LOOP_SPEC.fadeInMs, 350);
    this.emit();
  }

  setInDaglatro(active: boolean): void {
    if (this.inDaglatro === active) return;
    this.inDaglatro = active;
    this.syncPlayback(BALATRO_THEME_LOOP_SPEC.fadeInMs, BALATRO_THEME_LOOP_SPEC.fadeOutMs);
    this.emit();
  }

  setMasterMuted(muted: boolean): void {
    if (this.masterMuted === muted) return;
    this.masterMuted = muted;
    this.syncPlayback(320, 180);
    this.emit();
  }

  setMasterMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    if (Math.abs(this.masterMusicVolume - clamped) < 0.001) return;
    this.masterMusicVolume = clamped;
    const target = this.getTargetGain();
    if (!this.isPlaying && target > 0.0001) {
      this.syncPlayback(220, 160);
    } else if (this.useFallbackElement && this.fallbackAudio) {
      this.rampFallbackVolume(target, 60);
    } else if (this.ctx && this.gainNode && this.isPlaying) {
      const now = this.ctx.currentTime;
      const g = this.gainNode.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(target, now + 0.05);
      if (target <= 0.0001) {
        this.pausePreservePosition(120);
      }
    }
    this.emit();
  }

  setMuted(muted: boolean): void {
    const nextEnabled = !muted ? true : this.prefs.enabled;
    this.prefs = { ...this.prefs, muted, enabled: nextEnabled };
    saveStoredMusicPrefs(this.prefs);
    this.syncPlayback(320, 180);
    this.emit();
  }

  toggleMute(): void {
    this.setMuted(!this.prefs.muted);
  }

  setVolume(volume: number): void {
    const clamped = clampVolume(volume);
    const shouldUnmuteAndEnable = clamped > 0 && (this.prefs.muted || !this.prefs.enabled);
    this.prefs = {
      ...this.prefs,
      volume: clamped,
      muted: clamped === 0 ? true : shouldUnmuteAndEnable ? false : this.prefs.muted,
      enabled: shouldUnmuteAndEnable ? true : this.prefs.enabled,
    };
    saveStoredMusicPrefs(this.prefs);

    const target = this.getTargetGain();
    if (!this.isPlaying && target > 0.0001) {
      this.syncPlayback(320, 180);
    } else if (this.useFallbackElement && this.fallbackAudio) {
      this.rampFallbackVolume(target, 60);
    } else if (this.ctx && this.gainNode && this.isPlaying) {
      const now = this.ctx.currentTime;
      const g = this.gainNode.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(target, now + 0.05);
      if (target <= 0.0001) {
        this.pausePreservePosition(120);
      }
    }
    this.emit();
  }

  resetAll(): void {
    clearTimeout(this.fadeOutTimer);
    cancelAnimationFrame(this.fallbackFadeRaf);
    this.playGeneration++;
    this.stopWebAudioSourceImmediate();
    if (this.fallbackAudio) {
      this.fallbackAudio.pause();
      try {
        this.fallbackAudio.currentTime = 0;
      } catch {
        // Ignore seek error
      }
    }
    this.inDaglatro = false;
    this.prefs = sanitizeMusicPrefs(null);
    saveStoredMusicPrefs(this.prefs);
    this.emit();
  }
}

export const daglatroMusic = new DaglatroMusicPlayer();
