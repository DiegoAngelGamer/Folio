import aceptarWavUrl from '../assets/sounds/aceptar.wav';
import ambientFire1OggUrl from '../assets/sounds/ambientFire1.ogg';
import cardDiscardOggUrl from '../assets/sounds/carddiscard.ogg';
import cardSelectOggUrl from '../assets/sounds/cardselect.ogg';
import chips1OggUrl from '../assets/sounds/chips1.ogg';
import compraOggUrl from '../assets/sounds/compra.ogg';
import explosionBuildupOggUrl from '../assets/sounds/explosion_buildup1.ogg';
import explosionReleaseOggUrl from '../assets/sounds/explosion_release1.ogg';
import foil1OggUrl from '../assets/sounds/foil1.ogg';
import foil2OggUrl from '../assets/sounds/foil2.ogg';
import generic1OggUrl from '../assets/sounds/generic1.ogg';
import holo1OggUrl from '../assets/sounds/holo1.ogg';
import jimbo1Mp3Url from '../assets/sounds/jimbo1.mp3';
import jimbo2Mp3Url from '../assets/sounds/jimbo2.mp3';
import magicCrumpleOggUrl from '../assets/sounds/magic_crumple3.ogg';
import multHit1OggUrl from '../assets/sounds/multhit1.ogg';
import navidad1WavUrl from '../assets/sounds/navidad1.wav';
import navidad2Mp3Url from '../assets/sounds/navidad2.mp3';
import navidadRotarWavUrl from '../assets/sounds/navidadrotar.wav';
import christmasThemeMp3Url from '../assets/sounds/christmastheme.mp3';
import negativeOggUrl from '../assets/sounds/negative.ogg';
import polychrome1OggUrl from '../assets/sounds/polychrome1.ogg';
import seguroWavUrl from '../assets/sounds/seguro.wav';
import sellOggUrl from '../assets/sounds/sell.ogg';
import umaCardWavUrl from '../assets/sounds/umacard.wav';
import umaRareWavUrl from '../assets/sounds/umarare.wav';
import type { FinishId, RarityTier } from '../types/cards';
import {
  getBalatroRevealSoundKey,
  getUmamusumeRevealSoundKey,
  type BalatroCardSoundKey,
  type JimboSpeechClipKind,
} from './balatroAudioMap';
import {
  createExpeditionCompleteWavBytes,
  getExpeditionCompleteWavUrl,
} from './expeditionChimeWav';
import {
  MODAL_METALLIC_RATIOS,
  RARITY_CHIME_PROFILES,
  SNAP_IMPACT_PROFILES,
  SURFACE_BRUSH_PROFILES,
  UI_SWITCH_PROFILES,
  type UiSwitchKind,
  clampPan,
  clampUnit,
  computeBalatroChipPitch,
  computeBalatroScoringPitch,
  computeHumanizedMultiplier,
  generatePinkNoiseSamples,
} from './soundPresets';
import {
  CHRISTMAS_BGM_BASE_VOLUME,
  SFX_MASTER_BASE_GAIN,
  clampAudioLevel,
  computeScaledGain,
  loadStoredAudioMixerPrefs,
  saveStoredAudioMixerPrefs,
  type AudioMixerPrefs,
} from './audioMixer';

const BALATRO_CARD_OGG_URLS: Record<BalatroCardSoundKey, string> = {
  negative: negativeOggUrl,
  holo1: holo1OggUrl,
  polychrome1: polychrome1OggUrl,
  foil1: foil1OggUrl,
  foil2: foil2OggUrl,
  generic1: generic1OggUrl,
};

const JIMBO_SPEECH_ASSET_URLS: Record<JimboSpeechClipKind, string> = {
  sonido: jimbo1Mp3Url,
  voice: jimbo2Mp3Url,
};

interface MasterAudioBus {
  ctx: AudioContext;
  masterGain: GainNode;
  dryInput: GainNode;
  wetSend: GainNode;
  whiteNoise: AudioBuffer;
  pinkNoise: AudioBuffer;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bus: MasterAudioBus | null = null;
  private muted = false;
  private lastBrushTime = 0;
  private lastSleevePullTime = 0;
  private lastUiSwitchTime = 0;
  private brushRoundRobin = 0;
  private balatroFoilRoundRobin = false;
  private activeJimboSpeechStopper: (() => void) | null = null;
  private activeBuildupStopper: (() => void) | null = null;
  private activeUnlockBuildupStopper: (() => void) | null = null;
  private activeFireStopper: (() => void) | null = null;
  private activeFireIntensityUpdater: ((intensity: number) => void) | null = null;
  private isFireLoopActive = false;
  private activeFireIntensity = 1;
  private christmasRotateTimerId: number | null = null;
  private isChristmasRotateActive = false;
  private christmasRotateOwnerId: string | null = null;
  private christmasRotateMode: 'synth' | 'navidadrotar' | null = null;
  private christmasRotateGeneration = 0;
  private christmasRotateStep = 0;
  private christmasRotateActiveVoices = new Set<() => void>();
  private christmasRotateFileStopper: (() => void) | null = null;
  private christmasBgmAudio: HTMLAudioElement | null = null;
  private christmasMusicEnabled = false;
  private christmasRadioOverride = false;
  private christmasRotateFallbackAudio: HTMLAudioElement | null = null;
  private musicVolume: number = loadStoredAudioMixerPrefs().musicVolume;
  private sfxVolume: number = loadStoredAudioMixerPrefs().sfxVolume;
  private mixerListeners = new Set<(prefs: AudioMixerPrefs) => void>();
  private expeditionCompleteAudioBuffer: AudioBuffer | null = null;
  private expeditionCompleteAudioBufferLoading: Promise<AudioBuffer | null> | null = null;

  private emitMixerChange() {
    const snap = this.getAudioMixerPrefs();
    saveStoredAudioMixerPrefs(snap);
    this.mixerListeners.forEach((cb) => cb(snap));
  }

  getAudioMixerPrefs(): AudioMixerPrefs {
    return {
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  subscribeAudioMixer(listener: (prefs: AudioMixerPrefs) => void): () => void {
    this.mixerListeners.add(listener);
    listener(this.getAudioMixerPrefs());
    return () => {
      this.mixerListeners.delete(listener);
    };
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMusicVolume(volume: number) {
    const clamped = clampAudioLevel(volume, this.musicVolume);
    this.musicVolume = clamped;
    this.syncChristmasMusicPlayback();
    this.emitMixerChange();
  }

  setSfxVolume(volume: number) {
    const clamped = clampAudioLevel(volume, this.sfxVolume);
    this.sfxVolume = clamped;
    if (this.bus && this.ctx) {
      const now = this.ctx.currentTime;
      const g = this.bus.masterGain.gain;
      const target = computeScaledGain(SFX_MASTER_BASE_GAIN, clamped);
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(target, now + 0.03);
      } catch {
        g.value = target;
      }
    }
    if (this.christmasRotateFallbackAudio) {
      this.christmasRotateFallbackAudio.volume = computeScaledGain(0.65, clamped);
    }
    if (this.isFireLoopActive && this.activeFireIntensityUpdater) {
      this.activeFireIntensityUpdater(this.activeFireIntensity);
    }
    this.emitMixerChange();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopJimboSpeech();
      this.stopPackExplosionBuildup();
      this.stopUnlockReverseBuildup();
      this.stopDaglatroFireLoop();
      this.stopChristmasRotateLoop();
    }
    this.syncChristmasMusicPlayback();
  }

  /**
   * Warm up and resume Web Audio on direct user gesture (e.g. entering the studio)
   * without blocking the transition frame with synchronous noise/IR synthesis.
   */
  unlock() {
    if (this.muted || typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.bus && this.bus.ctx === this.ctx) return;
      const warmBus = () => {
        if (!this.muted && this.ctx && (!this.bus || this.bus.ctx !== this.ctx)) {
          this.getAudioBus();
        }
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(warmBus, { timeout: 350 });
      } else {
        window.setTimeout(warmBus, 24);
      }
    } catch {
      // Ignore audio init errors
    }
  }

  private getAudioBus(): MasterAudioBus | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.bus || this.bus.ctx !== this.ctx) {
        this.bus = this.buildMasterBus(this.ctx);
      }
      if (this.rawAudioBytesCache.size > 0 && this.ctx) {
        const activeCtx = this.ctx;
        for (const cachedUrl of this.rawAudioBytesCache.keys()) {
          if (!this.wavBufferCache.has(cachedUrl)) {
            void this.loadWavBuffer(activeCtx, cachedUrl);
          }
        }
      }
      return this.bus;
    } catch {
      return null;
    }
  }

  private buildMasterBus(ctx: AudioContext): MasterAudioBus {
    const sampleRate = ctx.sampleRate;

    // Master studio dynamics compressor + soft output ceiling
    const masterGain = ctx.createGain();
    masterGain.gain.value = computeScaledGain(SFX_MASTER_BASE_GAIN, this.sfxVolume);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(6, ctx.currentTime);
    compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.065, ctx.currentTime);

    const dryInput = ctx.createGain();
    dryInput.gain.value = 1.0;

    // Short physical desk / felt studio early-reflection convolver
    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.14;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 3900;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createTableImpulseResponse(ctx, 0.44, 7.5);

    dryInput.connect(compressor);
    wetSend.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Pre-cached 1-second looped white and pink noise buffers (faster cold init, zero audible change)
    const bufferLen = Math.max(1, Math.floor(sampleRate * 1));
    const whiteNoise = ctx.createBuffer(1, bufferLen, sampleRate);
    const whiteData = whiteNoise.getChannelData(0);
    for (let i = 0; i < bufferLen; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }

    const pinkNoise = ctx.createBuffer(1, bufferLen, sampleRate);
    pinkNoise.getChannelData(0).set(generatePinkNoiseSamples(bufferLen));

    return {
      ctx,
      masterGain,
      dryInput,
      wetSend,
      whiteNoise,
      pinkNoise,
    };
  }

  private createTableImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decayRate: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      // Distinct early reflection bump + smooth studio room tail
      const earlyBump = i < sampleRate * 0.018 ? 1.25 : 1.0;
      const env = Math.exp(-decayRate * t) * earlyBump;
      left[i] = (Math.random() * 2 - 1) * env * 0.45;
      right[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    return impulse;
  }

  private createVoiceRouter(
    bus: MasterAudioBus,
    wetAmount = 0.35,
    pan = 0
  ): AudioNode {
    const safePan = clampPan(pan);
    const hasPanner = typeof bus.ctx.createStereoPanner === 'function';
    const input = bus.ctx.createGain();

    if (hasPanner && Math.abs(safePan) > 0.005) {
      const panner = bus.ctx.createStereoPanner();
      panner.pan.value = safePan;
      input.connect(panner);
      panner.connect(bus.dryInput);
      if (wetAmount > 0) {
        const send = bus.ctx.createGain();
        send.gain.value = clampUnit(wetAmount);
        panner.connect(send);
        send.connect(bus.wetSend);
      }
      return input;
    }

    input.connect(bus.dryInput);
    if (wetAmount > 0) {
      const send = bus.ctx.createGain();
      send.gain.value = clampUnit(wetAmount);
      input.connect(send);
      send.connect(bus.wetSend);
    }
    return input;
  }

  private startNoiseBurst(
    bus: MasterAudioBus,
    usePink: boolean,
    startTime: number,
    durationSec: number,
    offsetSec?: number
  ): AudioBufferSourceNode {
    const src = bus.ctx.createBufferSource();
    src.buffer = usePink ? bus.pinkNoise : bus.whiteNoise;
    src.loop = true;
    const maxOffset = Math.max(0.1, src.buffer.duration - Math.max(0.05, durationSec));
    const startOffset = offsetSec ?? Math.random() * maxOffset;
    src.start(startTime, startOffset);
    src.stop(startTime + durationSec + 0.02);
    return src;
  }

  /**
   * Precision Endfield mechanical relay/switch micro-click for tabs, toggles, and selections.
   */
  playUiSwitch(kind: UiSwitchKind = 'tab', pan = 0) {
    const nowMs = performance.now();
    if (nowMs - this.lastUiSwitchTime < 35) return;
    this.lastUiSwitchTime = nowMs;

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const profile = UI_SWITCH_PROFILES[kind];
    const pitchJitter = computeHumanizedMultiplier(Math.random(), 0.03);
    const out = this.createVoiceRouter(bus, 0.2, pan);

    // Layer 1: Micro-switch crisp mechanical transient
    const clickSrc = this.startNoiseBurst(bus, false, now, 0.014);
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(profile.clickFilterHz * pitchJitter, now);
    clickFilter.Q.setValueAtTime(5.2, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0005, now);
    clickGain.gain.linearRampToValueAtTime(profile.clickGain, now + 0.0018);
    clickGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.012);

    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(out);

    // Layer 2: Damped tactical housing ping
    const ping = ctx.createOscillator();
    ping.type = kind === 'confirm' ? 'triangle' : 'sine';
    ping.frequency.setValueAtTime(profile.pingStartHz * pitchJitter, now);
    ping.frequency.exponentialRampToValueAtTime(profile.pingEndHz * pitchJitter, now + profile.durationSec);

    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.0005, now);
    pingGain.gain.linearRampToValueAtTime(profile.pingGain, now + 0.0025);
    pingGain.gain.exponentialRampToValueAtTime(0.0004, now + profile.durationSec);

    ping.connect(pingGain);
    pingGain.connect(out);
    ping.start(now);
    ping.stop(now + profile.durationSec + 0.01);
  }

  playFoilCrinkle(intensity = 0.5) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const norm = clampUnit(intensity);
    const jitter = computeHumanizedMultiplier(Math.random(), 0.08);
    const out = this.createVoiceRouter(bus, 0.28, (Math.random() - 0.5) * 0.28);

    // Layer 1: High-Q aluminum foil resonance sweep
    const foilSrc = this.startNoiseBurst(bus, false, now, 0.055);
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime((2800 + norm * 2400) * jitter, now);
    bp1.frequency.exponentialRampToValueAtTime((4200 + norm * 1900) * jitter, now + 0.045);
    bp1.Q.setValueAtTime(6.8, now);

    const fGain = ctx.createGain();
    const vol = 0.045 + norm * 0.11;
    fGain.gain.setValueAtTime(0.001, now);
    fGain.gain.linearRampToValueAtTime(vol, now + 0.004);
    fGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);

    foilSrc.connect(bp1);
    bp1.connect(fGain);
    fGain.connect(out);

    // Layer 2: Crisp micro-crease snap transient
    const popSrc = this.startNoiseBurst(bus, true, now, 0.018);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);

    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.03 + norm * 0.05, now);
    pGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);

    popSrc.connect(hp);
    hp.connect(pGain);
    pGain.connect(out);
  }

  playFoilTear() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.42, 0);

    // Stage 1: Perforation notch snap transient (22ms)
    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(240, now);
    snap.frequency.exponentialRampToValueAtTime(72, now + 0.045);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.18, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    snap.connect(snapGain);
    snapGain.connect(out);
    snap.start(now);
    snap.stop(now + 0.055);

    // Stage 2: Dual-formant foil rip across the top seal
    const ripSrc = this.startNoiseBurst(bus, false, now, 0.32);
    const bpLow = ctx.createBiquadFilter();
    bpLow.type = 'bandpass';
    bpLow.frequency.setValueAtTime(1450, now);
    bpLow.frequency.exponentialRampToValueAtTime(4900, now + 0.27);
    bpLow.Q.setValueAtTime(3.2, now);

    const bpHigh = ctx.createBiquadFilter();
    bpHigh.type = 'bandpass';
    bpHigh.frequency.setValueAtTime(3400, now);
    bpHigh.frequency.exponentialRampToValueAtTime(6800, now + 0.25);
    bpHigh.Q.setValueAtTime(4.8, now);

    const ripGain = ctx.createGain();
    ripGain.gain.setValueAtTime(0.008, now);
    ripGain.gain.linearRampToValueAtTime(0.24, now + 0.032);
    ripGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    ripSrc.connect(bpLow);
    ripSrc.connect(bpHigh);
    bpLow.connect(ripGain);
    bpHigh.connect(ripGain);
    ripGain.connect(out);

    // Stage 3: Subtle vacuum air release under the tear
    const airSrc = this.startNoiseBurst(bus, true, now + 0.08, 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, now + 0.08);
    lp.frequency.exponentialRampToValueAtTime(360, now + 0.28);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.002, now + 0.08);
    airGain.gain.linearRampToValueAtTime(0.09, now + 0.11);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

    airSrc.connect(lp);
    lp.connect(airGain);
    airGain.connect(out);
  }

  playLightHum(isHeavy = false) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.55, 0);

    const root = isHeavy ? 110 : 164.81;
    [1, 1.5, 2].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(root * ratio, now);
      osc.frequency.exponentialRampToValueAtTime(root * ratio * 1.26, now + 0.46);

      const gain = ctx.createGain();
      const peak = (isHeavy ? 0.09 : 0.045) / (idx + 1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.52);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.55);
    });
  }

  playCardSlide(velocityNorm = 0.7) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const vel = Math.max(0.4, Math.min(1.4, velocityNorm));
    const jitter = computeHumanizedMultiplier(Math.random(), 0.06);
    const out = this.createVoiceRouter(bus, 0.34, (Math.random() - 0.5) * 0.22);

    // Warm cardstock-on-felt friction using pink noise
    const src = this.startNoiseBurst(bus, true, now, 0.13);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650 * vel * jitter, now);
    filter.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.12);
    filter.Q.setValueAtTime(1.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.002, now);
    gain.gain.linearRampToValueAtTime(0.11 * Math.min(1.15, vel), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
  }

  playCardSnap(velocityNorm = 1.0) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const vel = Math.max(0.5, Math.min(1.35, velocityNorm));
    const jitter = computeHumanizedMultiplier(Math.random(), 0.045);
    const out = this.createVoiceRouter(bus, 0.36, (Math.random() - 0.5) * 0.16);

    // Layer 1: Cardstock edge snap transient (2ms attack)
    const snapSrc = this.startNoiseBurst(bus, true, now, 0.036);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450 * jitter, now);
    bp.Q.setValueAtTime(1.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.13 * vel, now + 0.002);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.034);

    snapSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);

    // Layer 2: Felt desk surface thump body
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(64 * jitter, now + 0.055);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15 * vel, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.062);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.068);
  }

  playSnapImpact(tier: RarityTier) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const profile = SNAP_IMPACT_PROFILES[tier];
    const out = this.createVoiceRouter(bus, 0.5, 0);

    // Layer 1: Sharp cardstock burst transient
    const crackSrc = this.startNoiseBurst(bus, false, now, 0.055);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(profile.snapFilterHz, now);
    bp.Q.setValueAtTime(2.1, now);

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(profile.snapGain, now + 0.002);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    crackSrc.connect(bp);
    bp.connect(crackGain);
    crackGain.connect(out);

    // Layer 2: Weighted sub-bass membrane drop scaled to rarity
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(profile.bodyStartHz, now);
    sub.frequency.exponentialRampToValueAtTime(profile.bodyEndHz, now + profile.bodyDurationSec);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.002, now);
    subGain.gain.linearRampToValueAtTime(profile.bodyGain, now + 0.004);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + profile.bodyDurationSec + 0.02);

    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + profile.bodyDurationSec + 0.04);

    // Layer 3: Modal shimmer overtone tail for Especial+ pulls
    if (profile.overtoneStartHz && profile.overtoneEndHz) {
      const baseHz = profile.overtoneStartHz;
      [1, 1.5].forEach((ratio, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseHz * ratio, now + 0.015);
        osc.frequency.exponentialRampToValueAtTime(profile.overtoneEndHz! * ratio, now + 0.36);

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.0008, now + 0.015);
        sGain.gain.linearRampToValueAtTime(profile.overtoneGain / (idx + 1), now + 0.045);
        sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);

        osc.connect(sGain);
        sGain.connect(out);
        osc.start(now + 0.015);
        osc.stop(now + 0.44);
      });
    }
  }

  playCardsRise() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.4, 0);

    // Sweeping air lift
    const src = this.startNoiseBurst(bus, true, now, 0.28);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(850, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.24);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.004, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    // 5 micro-staggered cardstock leaf flutters
    for (let i = 0; i < 5; i++) {
      const t0 = now + i * 0.036;
      const leafSrc = this.startNoiseBurst(bus, true, t0, 0.035);
      const lBp = ctx.createBiquadFilter();
      lBp.type = 'bandpass';
      lBp.frequency.setValueAtTime(1600 + i * 260, t0);
      lBp.Q.setValueAtTime(3.2, t0);

      const lGain = ctx.createGain();
      lGain.gain.setValueAtTime(0.001, t0);
      lGain.gain.linearRampToValueAtTime(0.045, t0 + 0.004);
      lGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.032);

      leafSrc.connect(lBp);
      lBp.connect(lGain);
      lGain.connect(out);
    }
  }

  playCardFling(velocityNorm = 0.5, direction: -1 | 1 = 1) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const clamped = Math.max(0.25, Math.min(1.4, velocityNorm));
    const jitter = computeHumanizedMultiplier(Math.random(), 0.05);
    const out = this.createVoiceRouter(bus, 0.38, direction * 0.42);

    // Directional wind-slice cardstock whoosh
    const src = this.startNoiseBurst(bus, true, now, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450 * clamped * jitter, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.13);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.003, now);
    gain.gain.linearRampToValueAtTime(0.115 * Math.min(1.2, clamped), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
  }

  playTextureBrush(finishId: FinishId, pan = 0) {
    const profile =
      finishId === 'terciopelo-vampirico'
        ? {
            category: 'crystal' as const,
            minIntervalMs: 36,
            centerHz: 3200,
            q: 2.4,
            gain: 0.042,
            durationSec: 0.068,
            usePinkNoise: true,
            ridgeTickHz: 4680,
            ridgeTickGain: 0.015,
          }
        : SURFACE_BRUSH_PROFILES[finishId];
    if (!profile) return;

    const nowMs = performance.now();
    if (nowMs - this.lastBrushTime < profile.minIntervalMs) return;
    this.lastBrushTime = nowMs;
    this.brushRoundRobin = (this.brushRoundRobin + 1) % 4;

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const jitter = computeHumanizedMultiplier(Math.random(), 0.055);
    const rrPitch = 1 + (this.brushRoundRobin - 1.5) * 0.018;
    const out = this.createVoiceRouter(bus, 0.25, pan * 0.35);

    const src = this.startNoiseBurst(bus, profile.usePinkNoise, now, profile.durationSec);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(profile.centerHz * jitter * rrPitch, now);
    filter.Q.setValueAtTime(profile.q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(profile.gain, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + profile.durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    if (profile.ridgeTickHz && profile.ridgeTickGain) {
      const tick = ctx.createOscillator();
      tick.type = profile.category === 'crystal' ? 'sine' : 'triangle';
      const f0 = profile.ridgeTickHz * jitter * rrPitch;
      tick.frequency.setValueAtTime(f0, now);
      tick.frequency.exponentialRampToValueAtTime(f0 * 0.56, now + 0.022);

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.0005, now);
      tGain.gain.linearRampToValueAtTime(profile.ridgeTickGain, now + 0.002);
      tGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.024);

      tick.connect(tGain);
      tGain.connect(out);
      tick.start(now);
      tick.stop(now + 0.026);
    }
  }

  playLenticularShimmer() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const baseChord = [783.99, 1174.66, 1567.98, 2093.0];

    baseChord.forEach((freq, idx) => {
      const t0 = now + idx * 0.036;
      const pan = (idx - 1.5) * 0.28;
      const out = this.createVoiceRouter(bus, 0.58, pan);

      // Pure crystal fundamental + subtle inharmonic glass overtone
      [1, 2.756].forEach((ratio, mIdx) => {
        const osc = ctx.createOscillator();
        osc.type = mIdx === 0 ? (idx % 2 === 0 ? 'sine' : 'triangle') : 'sine';
        osc.frequency.setValueAtTime(freq * ratio, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * ratio * 1.014, t0 + 0.36);

        const gain = ctx.createGain();
        const peak = mIdx === 0 ? 0.042 : 0.012;
        gain.gain.setValueAtTime(0.0006, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0006, t0 + (mIdx === 0 ? 0.44 : 0.24));

        osc.connect(gain);
        gain.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.46);
      });
    });
  }

  playLenticularGrandReveal() {
    this.playLenticularShimmer();
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    // Warm sub harmonic swell + ascending crystalline octave arpeggio
    const subOut = this.createVoiceRouter(bus, 0.48, 0);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(196.0, now);
    sub.frequency.exponentialRampToValueAtTime(293.66, now + 0.52);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.68);
    sub.connect(subGain);
    subGain.connect(subOut);
    sub.start(now);
    sub.stop(now + 0.72);

    const sparkleNotes = [1046.5, 1318.51, 1567.98, 1975.53, 2349.32, 3135.96];
    sparkleNotes.forEach((freq, idx) => {
      const t0 = now + 0.09 + idx * 0.048;
      const pan = ((idx / (sparkleNotes.length - 1)) * 2 - 1) * 0.42;
      const out = this.createVoiceRouter(bus, 0.64, pan);
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.012, t0 + 0.45);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0006, t0);
      gain.gain.linearRampToValueAtTime(0.042, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.56);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
  }

  playRarityChime(tier: RarityTier) {
    const profile = RARITY_CHIME_PROFILES[tier];
    if (!profile || profile.notesHz.length === 0) return;

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    if (profile.subBloomHz) {
      const subOut = this.createVoiceRouter(bus, 0.35, 0);
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(profile.subBloomHz, now);
      sub.frequency.exponentialRampToValueAtTime(profile.subBloomHz * 0.5, now + 0.38);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      sub.connect(sGain);
      sGain.connect(subOut);
      sub.start(now);
      sub.stop(now + 0.44);
    }

    profile.notesHz.forEach((freq, idx) => {
      const t0 = now + idx * profile.stepSec;
      const pan = profile.notesHz.length > 1 ? ((idx / (profile.notesHz.length - 1)) * 2 - 1) * 0.26 : 0;
      const out = this.createVoiceRouter(bus, 0.52, pan);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(profile.baseGain, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + profile.tailSec);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + profile.tailSec + 0.03);

      // Modal inharmonic chime sparkle for crystalline metallic finish
      if (profile.modalRatio && profile.modalGain > 0) {
        const mOsc = ctx.createOscillator();
        mOsc.type = 'sine';
        mOsc.frequency.setValueAtTime(freq * profile.modalRatio, t0);

        const mGain = ctx.createGain();
        mGain.gain.setValueAtTime(0.0005, t0);
        mGain.gain.linearRampToValueAtTime(profile.modalGain, t0 + 0.005);
        mGain.gain.exponentialRampToValueAtTime(0.0005, t0 + profile.tailSec * 0.48);

        mOsc.connect(mGain);
        mGain.connect(out);
        mOsc.start(t0);
        mOsc.stop(t0 + profile.tailSec * 0.52);
      }
    });
  }

  playAlbumPlace() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const jitter = computeHumanizedMultiplier(Math.random(), 0.04);
    const out = this.createVoiceRouter(bus, 0.35, 0);

    // Layer 1: Crisp binder pocket edge click
    const clickSrc = this.startNoiseBurst(bus, true, now, 0.03);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600 * jitter, now);
    bp.Q.setValueAtTime(2.5, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.11, now + 0.002);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    clickSrc.connect(bp);
    bp.connect(cGain);
    cGain.connect(out);

    // Layer 2: Weighted leather-binder settle thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playPageTurn() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.4, 0);

    const src = this.startNoiseBurst(bus, true, now, 0.17);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.08);
    bp.frequency.exponentialRampToValueAtTime(1350, now + 0.16);
    bp.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.003, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(out);
  }

  playSleeveInsert() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.36, 0);

    // Stage 1: Lip opening micro-click
    const lipSrc = this.startNoiseBurst(bus, false, now, 0.02);
    const lipHp = ctx.createBiquadFilter();
    lipHp.type = 'highpass';
    lipHp.frequency.setValueAtTime(2800, now);
    const lipGain = ctx.createGain();
    lipGain.gain.setValueAtTime(0.055, now);
    lipGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);
    lipSrc.connect(lipHp);
    lipHp.connect(lipGain);
    lipGain.connect(out);

    // Stage 2: Smooth vinyl air-cushion glide down the sleeve
    const src = this.startNoiseBurst(bus, true, now + 0.01, 0.32);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2550, now + 0.01);
    bp.frequency.exponentialRampToValueAtTime(640, now + 0.28);
    bp.Q.setValueAtTime(2.4, now + 0.01);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.003, now + 0.01);
    nGain.gain.linearRampToValueAtTime(0.115, now + 0.06);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);

    // Stage 3: Soft cushion thump at bottom welded seam
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(148, now + 0.21);
    thump.frequency.exponentialRampToValueAtTime(54, now + 0.33);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.001, now + 0.21);
    tGain.gain.linearRampToValueAtTime(0.155, now + 0.225);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now + 0.21);
    thump.stop(now + 0.36);
  }

  playSleevePull(pullingOut: boolean) {
    const nowMs = performance.now();
    if (nowMs - this.lastSleevePullTime < 95) return;
    this.lastSleevePullTime = nowMs;

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const jitter = computeHumanizedMultiplier(Math.random(), 0.05);
    const out = this.createVoiceRouter(bus, 0.3, 0);

    const src = this.startNoiseBurst(bus, true, now, 0.14);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((pullingOut ? 1350 : 2150) * jitter, now);
    bp.frequency.exponentialRampToValueAtTime((pullingOut ? 3250 : 720) * jitter, now + 0.12);
    bp.Q.setValueAtTime(2.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.003, now);
    gain.gain.linearRampToValueAtTime(pullingOut ? 0.08 : 0.058, now + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(out);
  }

  playPirateTokenFanfare() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const centerOut = this.createVoiceRouter(bus, 0.55, 0);

    // Deep golden treasure chest slam + sub bloom
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(130.81, now);
    sub.frequency.exponentialRampToValueAtTime(65.41, now + 0.45);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(centerOut);
    sub.start(now);
    sub.stop(now + 0.58);

    const fanfareNotes = [
      { freq: 523.25, delay: 0.0, dur: 0.28 },
      { freq: 659.25, delay: 0.08, dur: 0.28 },
      { freq: 783.99, delay: 0.16, dur: 0.3 },
      { freq: 1046.5, delay: 0.25, dur: 0.65 },
      { freq: 1318.51, delay: 0.35, dur: 0.75 },
      { freq: 1567.98, delay: 0.46, dur: 0.85 },
    ];

    fanfareNotes.forEach(({ freq, delay, dur }, idx) => {
      const noteOut = this.createVoiceRouter(bus, 0.5, ((idx % 3) - 1) * 0.2);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);

      const harmonic = ctx.createOscillator();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 1.5, now + delay);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.105, now + delay + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.001, now + delay);
      hGain.gain.linearRampToValueAtTime(0.038, now + delay + 0.025);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur * 0.7);

      osc.connect(gain);
      harmonic.connect(hGain);
      gain.connect(noteOut);
      hGain.connect(noteOut);

      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.03);
      harmonic.start(now + delay);
      harmonic.stop(now + delay + dur + 0.03);
    });

    // Cascading modal-synthesized gold doubloon coin clinks
    const coinPings = [0.06, 0.13, 0.19, 0.27, 0.34, 0.42, 0.51, 0.61, 0.72, 0.84, 0.96];
    coinPings.forEach((delay, idx) => {
      const coinOut = this.createVoiceRouter(bus, 0.45, Math.sin(idx * 1.7) * 0.52);
      const baseFreq = 2550 + ((idx * 370) % 1350);

      MODAL_METALLIC_RATIOS.slice(0, 2).forEach((ratio, mIdx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * ratio, now + delay);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio * 1.12, now + delay + 0.08);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + delay);
        gain.gain.linearRampToValueAtTime(mIdx === 0 ? 0.055 : 0.022, now + delay + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + (mIdx === 0 ? 0.16 : 0.09));

        osc.connect(gain);
        gain.connect(coinOut);
        osc.start(now + delay);
        osc.stop(now + delay + 0.18);
      });
    });
  }

  playFusionCharge() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.5, 0);

    // Industrial dual-turbine optical convergence spin-up
    [1, 1.498].forEach((ratio, idx) => {
      const sweep = ctx.createOscillator();
      sweep.type = idx === 0 ? 'sawtooth' : 'triangle';
      sweep.frequency.setValueAtTime(108 * ratio, now);
      sweep.frequency.exponentialRampToValueAtTime(520 * ratio, now + 0.86);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(3800, now + 0.86);
      filter.Q.setValueAtTime(2.6, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.002, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.095 : 0.055, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

      sweep.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      sweep.start(now);
      sweep.stop(now + 0.95);
    });
  }

  playFusionComplete() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.56, 0);

    // Layer 1: Forging hammer transient crack + heavy anvil impact
    const crack = this.startNoiseBurst(bus, false, now, 0.045);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.Q.setValueAtTime(3.2, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.002, now);
    cGain.gain.linearRampToValueAtTime(0.16, now + 0.002);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    crack.connect(bp);
    bp.connect(cGain);
    cGain.connect(out);

    const impact = ctx.createOscillator();
    impact.type = 'sine';
    impact.frequency.setValueAtTime(145, now);
    impact.frequency.exponentialRampToValueAtTime(38, now + 0.28);

    const impGain = ctx.createGain();
    impGain.gain.setValueAtTime(0.25, now);
    impGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    impact.connect(impGain);
    impGain.connect(out);
    impact.start(now);
    impact.stop(now + 0.33);

    // Layer 2: Crystalline modal optimal-seal chord
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t0 = now + 0.05 + i * 0.052;
      const noteOut = this.createVoiceRouter(bus, 0.55, (i - 1.5) * 0.22);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(gain);
      gain.connect(noteOut);
      osc.start(t0);
      osc.stop(t0 + 0.58);

      const bell = ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2.756, t0);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0005, t0);
      bGain.gain.linearRampToValueAtTime(0.022, t0 + 0.005);
      bGain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.28);
      bell.connect(bGain);
      bGain.connect(noteOut);
      bell.start(t0);
      bell.stop(t0 + 0.3);
    });
  }

  playExpeditionDeploy() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.42, 0);

    // Tactical lock-in mechanical latch before radio relay tones
    const latch = this.startNoiseBurst(bus, false, now, 0.022);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.Q.setValueAtTime(4.8, now);
    const lGain = ctx.createGain();
    lGain.gain.setValueAtTime(0.06, now);
    lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    latch.connect(bp);
    bp.connect(lGain);
    lGain.connect(out);

    [392, 523.25, 659.25].forEach((freq, idx) => {
      const t0 = now + 0.02 + idx * 0.068;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playExpeditionClaim() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      const t0 = now + idx * 0.058;
      const out = this.createVoiceRouter(bus, 0.48, (idx - 1.5) * 0.2);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  private ensureExpeditionCompleteBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.expeditionCompleteAudioBuffer) {
      return Promise.resolve(this.expeditionCompleteAudioBuffer);
    }
    if (!this.expeditionCompleteAudioBufferLoading) {
      this.expeditionCompleteAudioBufferLoading = (async () => {
        try {
          const raw = createExpeditionCompleteWavBytes();
          const copy = new ArrayBuffer(raw.byteLength);
          new Uint8Array(copy).set(raw);
          const decoded = await ctx.decodeAudioData(copy);
          this.expeditionCompleteAudioBuffer = decoded;
          return decoded;
        } catch {
          return null;
        } finally {
          this.expeditionCompleteAudioBufferLoading = null;
        }
      })();
    }
    return this.expeditionCompleteAudioBufferLoading;
  }

  /**
   * Warms up both Web Audio and the pre-rendered comforting WAV URL inside a user gesture
   * (such as deploying an expedition) so completion audio plays cleanly even in background tabs.
   */
  warmupExpeditionAudio() {
    if (typeof window === 'undefined') return;
    getExpeditionCompleteWavUrl();
    const bus = this.getAudioBus();
    if (bus) {
      void this.ensureExpeditionCompleteBuffer(bus.ctx);
    }
  }

  private playExpeditionCompleteElementFallback(): boolean {
    if (typeof Audio === 'undefined') return false;
    const url = getExpeditionCompleteWavUrl();
    if (!url) return false;
    try {
      const audio = new Audio(url);
      audio.volume = computeScaledGain(0.85, this.sfxVolume);
      void audio.play().catch(() => {
        // Ignore browser autoplay rejection if no prior user interaction occurred
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Comforting, warm Dmaj9 chime played when an expedition reaches 100%,
   * designed to sound reliably even when the browser tab is hidden or window unfocused.
   */
  playExpeditionComplete() {
    if (this.muted || typeof window === 'undefined') return;

    const isHiddenOrUnfocused =
      typeof document !== 'undefined' &&
      (document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus()));

    // In background tabs or unfocused windows, browsers aggressively throttle/suspend AudioContext,
    // whereas HTMLAudioElement playback wakes the OS media pipeline reliably.
    if (isHiddenOrUnfocused && this.playExpeditionCompleteElementFallback()) {
      return;
    }

    const bus = this.getAudioBus();
    if (!bus || bus.ctx.state !== 'running') {
      if (bus?.ctx.state === 'suspended') {
        void bus.ctx.resume().catch(() => {});
      }
      if (this.playExpeditionCompleteElementFallback()) {
        return;
      }
      if (!bus) return;
    }

    const playViaWebAudio = (decoded: AudioBuffer | null) => {
      if (this.muted) return;
      if (decoded && bus.ctx.state === 'running') {
        const src = bus.ctx.createBufferSource();
        src.buffer = decoded;
        const out = this.createVoiceRouter(bus, 0.28, 0);
        const gain = bus.ctx.createGain();
        gain.gain.setValueAtTime(0.88, bus.ctx.currentTime);
        src.connect(gain);
        gain.connect(out);
        src.start(bus.ctx.currentTime);
        return;
      }
      // Fallback if context didn't stay running or decode failed
      this.playExpeditionCompleteElementFallback();
    };

    if (this.expeditionCompleteAudioBuffer) {
      playViaWebAudio(this.expeditionCompleteAudioBuffer);
    } else {
      void this.ensureExpeditionCompleteBuffer(bus.ctx).then(playViaWebAudio);
    }
  }

  private rawAudioBytesCache = new Map<string, ArrayBuffer>();
  private rawAudioInFlight = new Map<string, Promise<ArrayBuffer | null>>();
  private wavBufferCache = new Map<string, AudioBuffer>();
  private wavInFlight = new Map<string, Promise<AudioBuffer | null>>();

  private async prefetchAudioBytes(url: string): Promise<ArrayBuffer | null> {
    const cached = this.rawAudioBytesCache.get(url);
    if (cached) return cached;
    let pending = this.rawAudioInFlight.get(url);
    if (!pending) {
      pending = (async () => {
        try {
          const res = await fetch(url);
          if (!res.ok) return null;
          const raw = await res.arrayBuffer();
          this.rawAudioBytesCache.set(url, raw);
          return raw;
        } catch {
          return null;
        } finally {
          this.rawAudioInFlight.delete(url);
        }
      })();
      this.rawAudioInFlight.set(url, pending);
    }
    return pending;
  }

  private async loadWavBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    const cached = this.wavBufferCache.get(url);
    if (cached) return cached;
    let pending = this.wavInFlight.get(url);
    if (!pending) {
      pending = (async () => {
        try {
          const raw = await this.prefetchAudioBytes(url);
          if (!raw) return null;
          const decoded = await ctx.decodeAudioData(raw.slice(0));
          this.wavBufferCache.set(url, decoded);
          return decoded;
        } catch {
          return null;
        } finally {
          this.wavInFlight.delete(url);
        }
      })();
      this.wavInFlight.set(url, pending);
    }
    return pending;
  }

  private preloadUrls(urls: string[]) {
    if (typeof window === 'undefined') return;
    for (const url of urls) {
      void this.prefetchAudioBytes(url).then((raw) => {
        if (!raw) return;
        const decodeCtx = this.ctx;
        if (decodeCtx && decodeCtx.state === 'running') {
          void this.loadWavBuffer(decodeCtx, url);
        }
      });
    }
  }

  preloadTradeSounds() {
    this.preloadUrls([seguroWavUrl, aceptarWavUrl]);
  }

  private playWavUrl(url: string, volume = 0.85, playbackRate = 1.0) {
    if (this.muted || typeof window === 'undefined') return;
    const safeRate = Math.max(0.4, Math.min(2.5, Number.isFinite(playbackRate) ? playbackRate : 1.0));
    const bus = this.getAudioBus();
    if (bus) {
      const cached = this.wavBufferCache.get(url);
      if (cached) {
        const src = bus.ctx.createBufferSource();
        src.buffer = cached;
        src.playbackRate.value = safeRate;
        const gain = bus.ctx.createGain();
        gain.gain.value = volume;
        src.connect(gain);
        gain.connect(bus.dryInput);
        src.start();
        return;
      }
      void this.loadWavBuffer(bus.ctx, url).then((decoded) => {
        if (this.muted) return;
        if (decoded && this.ctx && this.bus) {
          const src = this.ctx.createBufferSource();
          src.buffer = decoded;
          src.playbackRate.value = safeRate;
          const gain = this.ctx.createGain();
          gain.gain.value = volume;
          src.connect(gain);
          gain.connect(this.bus.dryInput);
          src.start();
          return;
        }
        try {
          const audio = new Audio(url);
          audio.volume = computeScaledGain(volume, this.sfxVolume);
          audio.playbackRate = safeRate;
          void audio.play();
        } catch {
          // Ignore browser autoplay restrictions
        }
      });
      return;
    }
    try {
      const audio = new Audio(url);
      audio.volume = computeScaledGain(volume, this.sfxVolume);
      audio.playbackRate = safeRate;
      void audio.play();
    } catch {
      // Ignore audio errors
    }
  }

  playTradeConfirmPrompt() {
    this.playWavUrl(seguroWavUrl, 0.9);
  }

  playTradeCompleted() {
    this.playWavUrl(aceptarWavUrl, 0.92);
  }

  /**
   * Subtle, crisp two-harmonic "plink" chime for incoming friends chat messages.
   */
  playChatPlink() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.42, 0.14);

    // Primary waterdrop / glassy plink (D6 -> A6 shimmer)
    const notes = [
      { freq: 1174.66, start: 0, dur: 0.16, peak: 0.24 },
      { freq: 1760.0, start: 0.055, dur: 0.22, peak: 0.16 },
    ];
    for (const note of notes) {
      const t0 = now + note.start;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq * 0.96, t0);
      osc.frequency.exponentialRampToValueAtTime(note.freq, t0 + 0.018);

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(note.freq * 2, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, t0);
      gain.gain.linearRampToValueAtTime(note.peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0005, t0 + note.dur);

      const ovGain = ctx.createGain();
      ovGain.gain.setValueAtTime(0.0005, t0);
      ovGain.gain.linearRampToValueAtTime(note.peak * 0.22, t0 + 0.006);
      ovGain.gain.exponentialRampToValueAtTime(0.0005, t0 + note.dur * 0.55);

      osc.connect(gain);
      overtone.connect(ovGain);
      gain.connect(out);
      ovGain.connect(out);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + note.dur + 0.02);
      overtone.stop(t0 + note.dur * 0.6 + 0.02);
    }
  }

  playBalatroCardReveal(tier: RarityTier) {
    if (this.muted) return;
    const key = getBalatroRevealSoundKey(tier, this.balatroFoilRoundRobin);
    if (tier === 'Especial') {
      this.balatroFoilRoundRobin = !this.balatroFoilRoundRobin;
    }
    const url = BALATRO_CARD_OGG_URLS[key];
    this.playWavUrl(url, 0.9);
  }

  preloadUmamusumeSounds() {
    this.preloadUrls([umaCardWavUrl, umaRareWavUrl]);
  }

  playUmamusumeCardReveal(tier: RarityTier) {
    if (this.muted) return;
    const key = getUmamusumeRevealSoundKey(tier);
    this.playWavUrl(key === 'umarare' ? umaRareWavUrl : umaCardWavUrl, 0.9);
  }

  preloadChristmasSounds() {
    this.preloadUrls([navidad1WavUrl, navidad2Mp3Url, navidadRotarWavUrl]);
  }

  private playSynthesizedNavidad3() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    // Festive winter celesta & sleigh-bell sparkling chord (navidad3)
    const celestaChord = [659.25, 987.77, 1318.51, 1567.98, 1975.53];
    celestaChord.forEach((freq, idx) => {
      const t0 = now + idx * 0.038;
      const pan = (idx - 2) * 0.22;
      const out = this.createVoiceRouter(bus, 0.56, pan);
      [1, 2.0, 3.01].forEach((ratio, hIdx) => {
        const osc = ctx.createOscillator();
        osc.type = hIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * ratio, t0);
        const gain = ctx.createGain();
        const peak = hIdx === 0 ? 0.082 : hIdx === 1 ? 0.032 : 0.014;
        gain.gain.setValueAtTime(0.0008, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0006, t0 + (hIdx === 0 ? 0.52 : 0.26));
        osc.connect(gain);
        gain.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.56);
      });
    });

    // Crisp frost-chime sleigh-bell sparkle dust
    const sleigh = this.startNoiseBurst(bus, false, now + 0.02, 0.14);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, now + 0.02);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now + 0.02);
    sGain.gain.linearRampToValueAtTime(0.052, now + 0.035);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.155);
    sleigh.connect(hp);
    hp.connect(sGain);
    sGain.connect(this.createVoiceRouter(bus, 0.4, 0));
  }

  playChristmasCardReveal(revealIndex = 0) {
    if (this.muted) return;
    const slot = ((Math.floor(revealIndex) % 3) + 3) % 3;
    if (slot === 0) {
      this.playWavUrl(navidad1WavUrl, 0.9);
    } else if (slot === 1) {
      this.playWavUrl(navidad2Mp3Url, 0.88);
    } else {
      this.playSynthesizedNavidad3();
    }
  }

  /**
   * Warm festive chime played when the Dec 25 greeting notice opens.
   * Combines the real navidad1 bell/jingle asset with a gentle music-box celesta motif.
   */
  playChristmasDayGreeting() {
    if (this.muted) return;
    this.playWavUrl(navidad1WavUrl, 0.82);

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    // Gentle celesta "We Wish You a Merry Christmas" opening twinkle
    const motif = [
      { freq: 587.33, t: 0.0, dur: 0.34, gain: 0.055 }, // D5
      { freq: 783.99, t: 0.16, dur: 0.38, gain: 0.068 }, // G5
      { freq: 783.99, t: 0.34, dur: 0.24, gain: 0.052 }, // G5
      { freq: 880.0, t: 0.46, dur: 0.24, gain: 0.056 }, // A5
      { freq: 783.99, t: 0.58, dur: 0.24, gain: 0.052 }, // G5
      { freq: 739.99, t: 0.70, dur: 0.28, gain: 0.052 }, // F#5
      { freq: 659.25, t: 0.84, dur: 0.55, gain: 0.068 }, // E5
    ];

    motif.forEach(({ freq, t, dur, gain: peak }, idx) => {
      const t0 = now + t;
      const pan = ((idx / (motif.length - 1)) * 2 - 1) * 0.28;
      const out = this.createVoiceRouter(bus, 0.62, pan);
      [1, 2.0, 3.01].forEach((ratio, hIdx) => {
        const osc = ctx.createOscillator();
        osc.type = hIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * ratio, t0);
        const g = ctx.createGain();
        const amp = hIdx === 0 ? peak : hIdx === 1 ? peak * 0.36 : peak * 0.14;
        g.gain.setValueAtTime(0.0005, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + (hIdx === 0 ? dur : dur * 0.55));
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + dur + 0.04);
      });
    });

    // Subtle sleigh-bell shimmer dust
    [0.02, 0.36, 0.86].forEach((delay) => {
      const sleigh = this.startNoiseBurst(bus, false, now + delay, 0.14);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5400, now + delay);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0008, now + delay);
      sGain.gain.linearRampToValueAtTime(0.036, now + delay + 0.018);
      sGain.gain.exponentialRampToValueAtTime(0.0006, now + delay + 0.13);
      sleigh.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.createVoiceRouter(bus, 0.45, 0));
    });
  }

  /**
   * Celebratory Christmas gift fanfare played when claiming the Dec 25 Miku & Teto card.
   */
  playChristmasDayGiftFanfare() {
    if (this.muted) return;
    this.playWavUrl(navidad2Mp3Url, 0.88);
    this.playSynthesizedNavidad3();

    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    const sparkleChord = [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32];
    sparkleChord.forEach((freq, idx) => {
      const t0 = now + 0.08 + idx * 0.055;
      const pan = ((idx / (sparkleChord.length - 1)) * 2 - 1) * 0.42;
      const out = this.createVoiceRouter(bus, 0.65, pan);
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.008, t0 + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(0.058, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.68);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.72);
    });
  }

  private emitChristmasRotateGrain() {
    if (this.muted || !this.isChristmasRotateActive) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const notes = [1174.66, 1567.98, 1760.0, 2093.0, 1318.51, 2349.32];
    const freq = notes[this.christmasRotateStep % notes.length];
    const pan = Math.sin(this.christmasRotateStep * 0.85) * 0.34;
    this.christmasRotateStep += 1;

    const out = this.createVoiceRouter(bus, 0.38, pan);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.18);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 0.19);

    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0005, now);
    og.gain.linearRampToValueAtTime(0.011, now + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0005, now + 0.12);

    // Whisper-soft frost/sleigh shimmer bed
    const bed = this.startNoiseBurst(bus, false, now, 0.12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4800, now);
    bp.Q.setValueAtTime(4.2, now);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0005, now);
    bg.gain.linearRampToValueAtTime(0.012, now + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.0005, now + 0.115);

    osc.connect(g);
    overtone.connect(og);
    bed.connect(bp);
    bp.connect(bg);
    g.connect(out);
    og.connect(out);
    bg.connect(out);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.21);
    overtone.stop(now + 0.14);

    let stopped = false;
    const voiceStop = () => {
      if (stopped) return;
      stopped = true;
      this.christmasRotateActiveVoices.delete(voiceStop);
      const stopAt = ctx.currentTime;
      try {
        g.gain.cancelScheduledValues(stopAt);
        g.gain.setValueAtTime(Math.max(0.0005, g.gain.value), stopAt);
        g.gain.exponentialRampToValueAtTime(0.0004, stopAt + 0.032);
        og.gain.cancelScheduledValues(stopAt);
        og.gain.setValueAtTime(Math.max(0.0004, og.gain.value), stopAt);
        og.gain.exponentialRampToValueAtTime(0.0004, stopAt + 0.025);
        bg.gain.cancelScheduledValues(stopAt);
        bg.gain.setValueAtTime(Math.max(0.0004, bg.gain.value), stopAt);
        bg.gain.exponentialRampToValueAtTime(0.0004, stopAt + 0.025);
        osc.stop(stopAt + 0.045);
        overtone.stop(stopAt + 0.04);
      } catch {
        // Ignore already-stopped nodes
      }
    };
    this.christmasRotateActiveVoices.add(voiceStop);
    osc.onended = () => {
      this.christmasRotateActiveVoices.delete(voiceStop);
    };
  }

  private startNavidadRotarLoop(generation: number) {
    const startHtmlFallback = () => {
      if (
        generation !== this.christmasRotateGeneration ||
        !this.isChristmasRotateActive ||
        this.muted ||
        typeof Audio === 'undefined'
      ) {
        return;
      }
      try {
        const audio = new Audio(navidadRotarWavUrl);
        audio.loop = true;
        audio.volume = computeScaledGain(0.65, this.sfxVolume);
        this.christmasRotateFallbackAudio = audio;
        let stopped = false;
        this.christmasRotateFileStopper = () => {
          if (stopped) return;
          stopped = true;
          if (this.christmasRotateFallbackAudio === audio) {
            this.christmasRotateFallbackAudio = null;
          }
          try {
            audio.pause();
            audio.currentTime = 0;
            audio.src = '';
          } catch {
            // Ignore audio cleanup issues
          }
        };
        void audio.play().catch(() => {
          // Ignore browser autoplay restrictions
        });
      } catch {
        // Ignore audio errors
      }
    };

    const startDecodedBuffer = (ctx: AudioContext, bus: MasterAudioBus, buffer: AudioBuffer) => {
      if (
        generation !== this.christmasRotateGeneration ||
        !this.isChristmasRotateActive ||
        this.muted
      ) {
        return;
      }
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.72, now + 0.032);
      src.connect(gain);
      gain.connect(bus.dryInput);
      src.start(now);

      let stopped = false;
      this.christmasRotateFileStopper = () => {
        if (stopped) return;
        stopped = true;
        const stopAt = ctx.currentTime;
        try {
          gain.gain.cancelScheduledValues(stopAt);
          gain.gain.setValueAtTime(Math.max(0.0008, gain.gain.value), stopAt);
          gain.gain.exponentialRampToValueAtTime(0.0005, stopAt + 0.055);
          src.stop(stopAt + 0.068);
        } catch {
          try {
            src.stop();
          } catch {
            // Ignore already-stopped source
          }
        }
        window.setTimeout(() => {
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // Ignore already-disconnected nodes
          }
        }, 120);
      };
    };

    const bus = this.getAudioBus();
    if (!bus) {
      startHtmlFallback();
      return;
    }

    const cached = this.wavBufferCache.get(navidadRotarWavUrl);
    if (cached) {
      startDecodedBuffer(bus.ctx, bus, cached);
      return;
    }

    void this.loadWavBuffer(bus.ctx, navidadRotarWavUrl).then((decoded) => {
      if (
        generation !== this.christmasRotateGeneration ||
        !this.isChristmasRotateActive ||
        this.muted
      ) {
        return;
      }
      if (decoded && this.ctx && this.bus) {
        startDecodedBuffer(this.ctx, this.bus, decoded);
      } else {
        startHtmlFallback();
      }
    });
  }

  startChristmasRotateLoop(finishId?: FinishId, ownerId?: string) {
    if (this.muted || typeof window === 'undefined') return;
    const mode: 'synth' | 'navidadrotar' =
      finishId === 'navidena' || finishId === 'fuegos-artificiales' ? 'navidadrotar' : 'synth';
    const owner = ownerId ?? '__default__';

    if (
      this.isChristmasRotateActive &&
      this.christmasRotateOwnerId === owner &&
      this.christmasRotateMode === mode
    ) {
      return;
    }

    // Force-stop any previous card/mode rotation sound immediately so audio always overwrites cleanly
    this.stopChristmasRotateLoop();

    const generation = this.christmasRotateGeneration;
    this.isChristmasRotateActive = true;
    this.christmasRotateOwnerId = owner;
    this.christmasRotateMode = mode;

    if (mode === 'navidadrotar') {
      this.startNavidadRotarLoop(generation);
      return;
    }

    this.emitChristmasRotateGrain();
    this.christmasRotateTimerId = window.setInterval(() => {
      this.emitChristmasRotateGrain();
    }, 175);
  }

  stopChristmasRotateLoop(ownerId?: string) {
    if (
      ownerId !== undefined &&
      this.christmasRotateOwnerId !== null &&
      this.christmasRotateOwnerId !== ownerId
    ) {
      return;
    }
    this.christmasRotateGeneration += 1;
    if (this.christmasRotateTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.christmasRotateTimerId);
      this.christmasRotateTimerId = null;
    }
    this.isChristmasRotateActive = false;
    this.christmasRotateOwnerId = null;
    this.christmasRotateMode = null;
    if (this.christmasRotateFileStopper) {
      const stopFile = this.christmasRotateFileStopper;
      this.christmasRotateFileStopper = null;
      stopFile();
    }
    for (const stopVoice of Array.from(this.christmasRotateActiveVoices)) {
      stopVoice();
    }
    this.christmasRotateActiveVoices.clear();
  }

  private syncChristmasMusicPlayback() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const targetVolume = computeScaledGain(CHRISTMAS_BGM_BASE_VOLUME, this.musicVolume);
    if (this.christmasMusicEnabled && !this.christmasRadioOverride && !this.muted && targetVolume > 0) {
      if (!this.christmasBgmAudio) {
        const audio = new Audio(christmasThemeMp3Url);
        audio.loop = true;
        audio.volume = targetVolume;
        audio.preload = 'auto';
        this.christmasBgmAudio = audio;
      } else {
        this.christmasBgmAudio.volume = targetVolume;
      }
      if (this.christmasBgmAudio.paused) {
        void this.christmasBgmAudio.play().catch(() => {
          // Browser autoplay may require next user gesture if called programmatically
        });
      }
    } else if (this.christmasBgmAudio) {
      this.christmasBgmAudio.volume = targetVolume;
      if (!this.christmasBgmAudio.paused) {
        this.christmasBgmAudio.pause();
      }
    }
  }

  setChristmasRadioOverride(active: boolean) {
    this.christmasRadioOverride = active;
    this.syncChristmasMusicPlayback();
  }

  setChristmasMusicEnabled(enabled: boolean) {
    this.christmasMusicEnabled = enabled;
    this.syncChristmasMusicPlayback();
  }

  isChristmasMusicEnabled(): boolean {
    return this.christmasMusicEnabled;
  }

  preloadPackExplosionSounds() {
    this.preloadUrls([explosionBuildupOggUrl, explosionReleaseOggUrl]);
  }

  stopPackExplosionBuildup() {
    if (this.activeBuildupStopper) {
      this.activeBuildupStopper();
      this.activeBuildupStopper = null;
    }
  }

  playPackExplosionBuildup() {
    if (this.muted || typeof window === 'undefined') return;
    this.stopPackExplosionBuildup();
    const bus = this.getAudioBus();
    if (!bus) return;

    let cancelled = false;
    let activeSrc: AudioBufferSourceNode | null = null;
    let activeGain: GainNode | null = null;

    const startBuffer = (decoded: AudioBuffer) => {
      if (cancelled || this.muted || !this.ctx || !this.bus) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = decoded;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.78, now + 0.08);
      src.connect(gain);
      gain.connect(this.bus.dryInput);
      src.start(now);
      activeSrc = src;
      activeGain = gain;
      src.onended = () => {
        if (this.activeBuildupStopper === stopper) {
          this.activeBuildupStopper = null;
        }
      };
    };

    const stopper = () => {
      cancelled = true;
      if (activeGain && this.ctx) {
        const now = this.ctx.currentTime;
        activeGain.gain.cancelScheduledValues(now);
        activeGain.gain.setValueAtTime(activeGain.gain.value, now);
        activeGain.gain.linearRampToValueAtTime(0.0001, now + 0.09);
      }
      if (activeSrc) {
        try {
          activeSrc.stop((this.ctx?.currentTime ?? 0) + 0.1);
        } catch {
          // Ignore stop errors if already ended
        }
      }
    };

    this.activeBuildupStopper = stopper;

    const cached = this.wavBufferCache.get(explosionBuildupOggUrl);
    if (cached) {
      startBuffer(cached);
    } else {
      void this.loadWavBuffer(bus.ctx, explosionBuildupOggUrl).then((decoded) => {
        if (decoded) startBuffer(decoded);
      });
    }
  }

  playPackExplosionRelease() {
    if (this.muted) return;
    this.stopPackExplosionBuildup();
    this.playWavUrl(explosionReleaseOggUrl, 0.92);
  }

  preloadJimboSounds() {
    this.preloadUrls([magicCrumpleOggUrl, jimbo1Mp3Url, jimbo2Mp3Url]);
  }

  playJimboCrumple() {
    if (this.muted) return;
    this.playWavUrl(magicCrumpleOggUrl, 0.92);
  }

  stopJimboSpeech() {
    if (this.activeJimboSpeechStopper) {
      this.activeJimboSpeechStopper();
      this.activeJimboSpeechStopper = null;
    }
  }

  playJimboSpeech(kind: JimboSpeechClipKind, loop = true) {
    if (this.muted || typeof window === 'undefined') return;
    this.stopJimboSpeech();
    const url = JIMBO_SPEECH_ASSET_URLS[kind];
    const volume = kind === 'sonido' ? 0.78 : 0.85;
    const bus = this.getAudioBus();

    if (bus) {
      let cancelled = false;
      let activeSrc: AudioBufferSourceNode | null = null;
      let activeFallbackAudio: HTMLAudioElement | null = null;

      const stopper = () => {
        cancelled = true;
        if (activeSrc) {
          try {
            activeSrc.loop = false;
            activeSrc.stop();
          } catch {
            // Ignore stop errors if already ended
          }
          activeSrc = null;
        }
        if (activeFallbackAudio) {
          try {
            activeFallbackAudio.loop = false;
            activeFallbackAudio.pause();
            activeFallbackAudio.currentTime = 0;
          } catch {
            // Ignore media reset errors
          }
          activeFallbackAudio = null;
        }
      };

      this.activeJimboSpeechStopper = stopper;

      const startDecoded = (decoded: AudioBuffer) => {
        if (cancelled || this.muted || !this.ctx || !this.bus) return;
        const src = this.ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = loop;
        const gain = this.ctx.createGain();
        gain.gain.value = volume;
        src.connect(gain);
        gain.connect(this.bus.dryInput);
        src.start();
        activeSrc = src;
        src.onended = () => {
          if (this.activeJimboSpeechStopper === stopper) {
            this.activeJimboSpeechStopper = null;
          }
        };
      };

      const cached = this.wavBufferCache.get(url);
      if (cached) {
        startDecoded(cached);
        return;
      }

      void this.loadWavBuffer(bus.ctx, url).then((decoded) => {
        if (cancelled || this.muted) return;
        if (decoded) {
          startDecoded(decoded);
          return;
        }
        try {
          const audio = new Audio(url);
          audio.loop = loop;
          audio.volume = computeScaledGain(volume, this.sfxVolume);
          activeFallbackAudio = audio;
          void audio.play().catch(() => {});
        } catch {
          // Ignore Audio errors
        }
      });
      return;
    }

    try {
      const audio = new Audio(url);
      audio.loop = loop;
      audio.volume = computeScaledGain(volume, this.sfxVolume);
      this.activeJimboSpeechStopper = () => {
        try {
          audio.loop = false;
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore media reset errors
        }
      };
      void audio.play().catch(() => {});
    } catch {
      // Ignore Audio errors
    }
  }

  playArenaHit(superEffective = false) {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.36, 0);

    const osc = ctx.createOscillator();
    osc.type = superEffective ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(superEffective ? 290 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(superEffective ? 68 : 54, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(superEffective ? 0.2 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);

    if (superEffective) {
      const spark = ctx.createOscillator();
      spark.type = 'sine';
      spark.frequency.setValueAtTime(880, now + 0.02);
      spark.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.07, now + 0.02);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      spark.connect(sGain);
      sGain.connect(out);
      spark.start(now + 0.02);
      spark.stop(now + 0.17);
    }
  }

  playArenaBlock() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.4, 0);

    [440, 660].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.02);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.07, now + idx * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.02);
      osc.stop(now + 0.2);
    });
  }

  playArenaSpecial() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.52, 0);

    [330, 495, 660, 990].forEach((freq, idx) => {
      const t0 = now + idx * 0.045;
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t0 + 0.18);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.085, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playArenaVictory() {
    this.playExpeditionClaim();
  }

  preloadDaglatroSounds() {
    this.preloadUrls([
      ambientFire1OggUrl,
      cardDiscardOggUrl,
      cardSelectOggUrl,
      chips1OggUrl,
      multHit1OggUrl,
      foil1OggUrl,
      foil2OggUrl,
      holo1OggUrl,
      polychrome1OggUrl,
      negativeOggUrl,
      sellOggUrl,
      compraOggUrl,
      magicCrumpleOggUrl,
    ]);
  }

  private mapFireIntensityToGain(intensity: number): { volume: number; rate: number } {
    const clamped = Math.max(0.35, Math.min(2.3, intensity));
    const norm = (clamped - 0.35) / (2.3 - 0.35);
    return {
      volume: Number((0.28 + norm * 0.64).toFixed(3)),
      rate: Number((0.94 + norm * 0.18).toFixed(3)),
    };
  }

  setDaglatroFireIntensity(intensity: number) {
    this.activeFireIntensity = intensity;
    if (this.activeFireIntensityUpdater) {
      this.activeFireIntensityUpdater(intensity);
    }
  }

  startDaglatroFireLoop(intensity = 1) {
    this.activeFireIntensity = intensity;
    if (this.isFireLoopActive) {
      this.setDaglatroFireIntensity(intensity);
      return;
    }
    if (this.muted || typeof window === 'undefined') return;
    this.isFireLoopActive = true;
    const url = ambientFire1OggUrl;
    const initialParams = this.mapFireIntensityToGain(intensity);
    const bus = this.getAudioBus();

    if (bus) {
      let cancelled = false;
      let activeSrc: AudioBufferSourceNode | null = null;
      let activeGain: GainNode | null = null;
      let activeFallbackAudio: HTMLAudioElement | null = null;

      const updateIntensity = (nextIntensity: number) => {
        const nextParams = this.mapFireIntensityToGain(nextIntensity);
        if (activeGain && this.ctx) {
          const now = this.ctx.currentTime;
          activeGain.gain.cancelScheduledValues(now);
          activeGain.gain.setTargetAtTime(nextParams.volume, now, 0.08);
        }
        if (activeSrc && this.ctx) {
          activeSrc.playbackRate.setTargetAtTime(nextParams.rate, this.ctx.currentTime, 0.1);
        }
        if (activeFallbackAudio) {
          activeFallbackAudio.volume = computeScaledGain(nextParams.volume, this.sfxVolume);
          activeFallbackAudio.playbackRate = nextParams.rate;
        }
      };
      this.activeFireIntensityUpdater = updateIntensity;

      const stopper = () => {
        cancelled = true;
        this.isFireLoopActive = false;
        this.activeFireIntensityUpdater = null;
        if (activeGain && this.ctx) {
          const now = this.ctx.currentTime;
          activeGain.gain.cancelScheduledValues(now);
          activeGain.gain.setValueAtTime(activeGain.gain.value, now);
          activeGain.gain.linearRampToValueAtTime(0.0001, now + 0.14);
        }
        if (activeSrc) {
          const srcToStop = activeSrc;
          activeSrc = null;
          try {
            srcToStop.loop = false;
            srcToStop.stop((this.ctx?.currentTime ?? 0) + 0.16);
          } catch {
            // Ignore stop errors if already ended
          }
        }
        if (activeFallbackAudio) {
          try {
            activeFallbackAudio.loop = false;
            activeFallbackAudio.pause();
            activeFallbackAudio.currentTime = 0;
          } catch {
            // Ignore media reset errors
          }
          activeFallbackAudio = null;
        }
      };

      this.activeFireStopper = stopper;

      const startDecoded = (decoded: AudioBuffer) => {
        if (cancelled || this.muted || !this.ctx || !this.bus) return;
        const now = this.ctx.currentTime;
        const latest = this.mapFireIntensityToGain(this.activeFireIntensity);
        const src = this.ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;
        src.playbackRate.setValueAtTime(latest.rate, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(latest.volume, now + 0.14);
        src.connect(gain);
        gain.connect(this.bus.dryInput);
        src.start(now);
        activeSrc = src;
        activeGain = gain;
        src.onended = () => {
          if (this.activeFireStopper === stopper) {
            this.activeFireStopper = null;
            this.activeFireIntensityUpdater = null;
            this.isFireLoopActive = false;
          }
        };
      };

      const cached = this.wavBufferCache.get(url);
      if (cached) {
        startDecoded(cached);
        return;
      }

      void this.loadWavBuffer(bus.ctx, url).then((decoded) => {
        if (cancelled || this.muted) return;
        if (decoded) {
          startDecoded(decoded);
          return;
        }
        try {
          const latest = this.mapFireIntensityToGain(this.activeFireIntensity);
          const audio = new Audio(url);
          audio.loop = true;
          audio.volume = computeScaledGain(latest.volume, this.sfxVolume);
          audio.playbackRate = latest.rate;
          activeFallbackAudio = audio;
          void audio.play().catch(() => {});
        } catch {
          // Ignore Audio errors
        }
      });
      return;
    }

    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = computeScaledGain(initialParams.volume, this.sfxVolume);
      audio.playbackRate = initialParams.rate;
      this.activeFireIntensityUpdater = (nextIntensity: number) => {
        const nextParams = this.mapFireIntensityToGain(nextIntensity);
        audio.volume = computeScaledGain(nextParams.volume, this.sfxVolume);
        audio.playbackRate = nextParams.rate;
      };
      this.activeFireStopper = () => {
        this.isFireLoopActive = false;
        this.activeFireIntensityUpdater = null;
        try {
          audio.loop = false;
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore media reset errors
        }
      };
      void audio.play().catch(() => {});
    } catch {
      this.isFireLoopActive = false;
    }
  }

  stopDaglatroFireLoop() {
    this.isFireLoopActive = false;
    this.activeFireIntensityUpdater = null;
    if (this.activeFireStopper) {
      this.activeFireStopper();
      this.activeFireStopper = null;
    }
  }

  playDaglatroCashOutStep(stepIdx = 0) {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.34, 0.08);
    const freq = 680 * Math.pow(1.07, Math.min(10, Math.max(0, stepIdx)));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.24, now + 0.065);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.002, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playDaglatroCashOutTotal() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.4, 0.12);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t0 = now + idx * 0.048;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t0 + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playDaglatroCardSelect(selected: boolean) {
    if (this.muted) return;
    this.playWavUrl(cardSelectOggUrl, selected ? 0.88 : 0.72, selected ? 1.0 : 0.86);
  }

  playDaglatroHandSlide() {
    if (this.muted) return;
    // Play Hand (cardslide1 fallback): crisp twin upward cardstock slide
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.32, 0.08);
    [0, 0.045].forEach((delay, idx) => {
      const src = this.startNoiseBurst(bus, true, now + delay, 0.11);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + idx * 320, now + delay);
      bp.frequency.exponentialRampToValueAtTime(2400 + idx * 450, now + delay + 0.1);
      bp.Q.setValueAtTime(1.8, now + delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, now + delay);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.09, now + delay + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.105);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
    });
  }

  playDaglatroDiscardSlide() {
    if (this.muted) return;
    this.playWavUrl(cardDiscardOggUrl, 0.92);
  }

  playBalatroEdition(edition: 'base' | 'foil' | 'holographic' | 'polychrome' | 'negative' | 'ablaze' | 'lenticular' | 'forjada') {
    if (this.muted || edition === 'base') return;
    if (edition === 'foil') {
      const url = this.balatroFoilRoundRobin ? foil2OggUrl : foil1OggUrl;
      this.balatroFoilRoundRobin = !this.balatroFoilRoundRobin;
      this.playWavUrl(url, 0.9);
      return;
    }
    if (edition === 'holographic') {
      this.playWavUrl(holo1OggUrl, 0.92);
      return;
    }
    if (edition === 'polychrome') {
      this.playWavUrl(polychrome1OggUrl, 0.94);
      return;
    }
    if (edition === 'lenticular') {
      this.playDaglatroLenticularEdition();
      return;
    }
    if (edition === 'ablaze') {
      this.playAblazeIgnite();
      return;
    }
    if (edition === 'forjada') {
      this.playDaglatroForjadaEdition();
      return;
    }
    this.playWavUrl(negativeOggUrl, 0.94);
  }

  playDaglatroForjadaEdition() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.28, 0);
    // Crisp metallic blade-ring overtones
    const freqs = [1396.91, 2093.0, 2793.83];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 0.34);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.06, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.32 - idx * 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  playDaglatroLenticularEdition() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    // 1. Deep velvet optical sub-bloom
    const subOut = this.createVoiceRouter(bus, 0.4, 0);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(146.83, now);
    sub.frequency.exponentialRampToValueAtTime(73.42, now + 0.42);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.16, now + 0.018);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.46);
    sub.connect(subGain);
    subGain.connect(subOut);
    sub.start(now);
    sub.stop(now + 0.48);

    // 2. Prismatic glass ribbon sweep (stereo filtered noise shimmer)
    const sweepSrc = this.startNoiseBurst(bus, true, now, 0.42);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.exponentialRampToValueAtTime(4800, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(1950, now + 0.39);
    bp.Q.setValueAtTime(4.2, now);
    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.14, now + 0.05);
    sweepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.41);
    const sweepOut = this.createVoiceRouter(bus, 0.48, 0.18);
    sweepSrc.connect(bp);
    bp.connect(sweepGain);
    sweepGain.connect(sweepOut);

    // 3. Three-phase lenticular chord arpeggio (Dmaj9#11 sparkle with detuned shimmer pairs)
    const prismNotes = [
      { freq: 587.33, delay: 0.0, dur: 0.46, pan: -0.35 },
      { freq: 739.99, delay: 0.042, dur: 0.48, pan: 0.0 },
      { freq: 880.0, delay: 0.084, dur: 0.5, pan: 0.35 },
      { freq: 1108.73, delay: 0.125, dur: 0.54, pan: -0.22 },
      { freq: 1479.98, delay: 0.165, dur: 0.62, pan: 0.25 },
      { freq: 2217.46, delay: 0.21, dur: 0.52, pan: 0.0 },
    ];
    prismNotes.forEach(({ freq, delay, dur, pan }) => {
      const t0 = now + delay;
      const out = this.createVoiceRouter(bus, 0.42, pan);
      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, t0);
      oscA.detune.setValueAtTime(-6, t0);
      oscA.detune.linearRampToValueAtTime(6, t0 + dur * 0.7);

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(freq * 2, t0);
      oscB.detune.setValueAtTime(5, t0);

      const gA = ctx.createGain();
      gA.gain.setValueAtTime(0.0008, t0);
      gA.gain.linearRampToValueAtTime(0.085, t0 + 0.012);
      gA.gain.exponentialRampToValueAtTime(0.0007, t0 + dur);

      const gB = ctx.createGain();
      gB.gain.setValueAtTime(0.0005, t0);
      gB.gain.linearRampToValueAtTime(0.036, t0 + 0.008);
      gB.gain.exponentialRampToValueAtTime(0.0005, t0 + dur * 0.62);

      oscA.connect(gA);
      oscB.connect(gB);
      gA.connect(out);
      gB.connect(out);
      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(t0 + dur + 0.04);
      oscB.stop(t0 + dur * 0.66 + 0.04);
    });
  }

  playCarouselWhoosh(intensity = 1) {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const power = Math.max(0.4, Math.min(1.6, intensity));
    const dur = 0.28 + power * 0.22;

    const src = this.startNoiseBurst(bus, true, now, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320 * power, now);
    bp.frequency.exponentialRampToValueAtTime(2900 * Math.min(1.3, power), now + dur * 0.35);
    bp.frequency.exponentialRampToValueAtTime(520, now + dur);
    bp.Q.setValueAtTime(1.6 + power * 0.6, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.24, 0.12 * power), now + dur * 0.22);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    const out = this.createVoiceRouter(bus, 0.5, 0);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);

    // Subtle wind-whistle harmonic tail for turbo flicks
    if (power >= 1.05) {
      const whistle = ctx.createOscillator();
      whistle.type = 'sine';
      whistle.frequency.setValueAtTime(420, now);
      whistle.frequency.exponentialRampToValueAtTime(980, now + dur * 0.45);
      whistle.frequency.exponentialRampToValueAtTime(540, now + dur);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.0005, now);
      wg.gain.linearRampToValueAtTime(0.045, now + dur * 0.25);
      wg.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      whistle.connect(wg);
      wg.connect(out);
      whistle.start(now);
      whistle.stop(now + dur + 0.03);
    }
  }

  private playAblazeIgnite() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.28, 0);

    // Warm flame whoosh (pink noise swept bandpass) + ember crackle pops
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    const samples = generatePinkNoiseSamples(len);
    for (let i = 0; i < len; i++) data[i] = samples[i];

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1950, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    filter.Q.setValueAtTime(1.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.exponentialRampToValueAtTime(0.45, now + 0.035);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now);
    src.stop(now + 0.28);

    // Crisp ember spark harmonic ping
    [587.33, 880].forEach((freq, idx) => {
      const t0 = now + idx * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.11);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.085, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    });
  }

  playWheelNope() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.25, 0);
    [220, 155].forEach((freq, idx) => {
      const t0 = now + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t0 + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.1);
    });
  }

  playDaglatroChipBlip(streakIndex = 0, totalChipTriggers = 1) {
    if (this.muted) return;
    this.playWavUrl(chips1OggUrl, 0.9, computeBalatroChipPitch(streakIndex, totalChipTriggers));
  }

  playDaglatroMultHit(isXMult = false, streakIndex = 0) {
    if (this.muted) return;
    this.playWavUrl(multHit1OggUrl, isXMult ? 0.98 : 0.9, computeBalatroScoringPitch(streakIndex));
  }

  playDaglatroConsumable() {
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t0 = now + idx * 0.045;
      const out = this.createVoiceRouter(bus, 0.45, (idx - 1.5) * 0.18);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.075, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  playDaglatroCashOut() {
    this.playUiSwitch('confirm');
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    [1318.51, 1760, 2093].forEach((freq, idx) => {
      const t0 = now + idx * 0.055;
      const out = this.createVoiceRouter(bus, 0.4, (idx - 1) * 0.25);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  playDaglatroBlindClear() {
    this.playExpeditionClaim();
  }

  /** Heavy case shut thud + double brass clasp latch for Shop -> Blind Select briefcase close */
  playDaglatroBriefcaseClose() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.42, 0.06);

    // 1. Air sweep as briefcase lid closes
    const sweepSrc = this.startNoiseBurst(bus, true, now, 0.14);
    const sweepBp = ctx.createBiquadFilter();
    sweepBp.type = 'bandpass';
    sweepBp.frequency.setValueAtTime(950, now);
    sweepBp.frequency.exponentialRampToValueAtTime(320, now + 0.13);
    sweepBp.Q.setValueAtTime(1.4, now);
    const sweepG = ctx.createGain();
    sweepG.gain.setValueAtTime(0.002, now);
    sweepG.gain.linearRampToValueAtTime(0.09, now + 0.04);
    sweepG.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
    sweepSrc.connect(sweepBp);
    sweepBp.connect(sweepG);
    sweepG.connect(out);

    // 2. Leather & hardwood case thud at shut point
    const thudAt = now + 0.12;
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(148, thudAt);
    thudOsc.frequency.exponentialRampToValueAtTime(42, thudAt + 0.12);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.002, thudAt);
    thudGain.gain.linearRampToValueAtTime(0.24, thudAt + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.001, thudAt + 0.13);
    thudOsc.connect(thudGain);
    thudGain.connect(out);
    thudOsc.start(thudAt);
    thudOsc.stop(thudAt + 0.14);

    // 3. Twin metallic brass clasp snaps ("clack-click")
    [0.165, 0.22].forEach((offset, idx) => {
      const t0 = now + offset;
      const snapNoise = this.startNoiseBurst(bus, false, t0, 0.04);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(idx === 0 ? 2350 : 3100, t0);
      hp.Q.setValueAtTime(3.2, t0);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.002, t0);
      ng.gain.linearRampToValueAtTime(0.11, t0 + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.036);
      snapNoise.connect(hp);
      hp.connect(ng);
      ng.connect(out);

      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(idx === 0 ? 1580 : 2120, t0);
      ping.frequency.exponentialRampToValueAtTime(idx === 0 ? 960 : 1480, t0 + 0.045);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.002, t0);
      pg.gain.linearRampToValueAtTime(0.075, t0 + 0.004);
      pg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
      ping.connect(pg);
      pg.connect(out);
      ping.start(t0);
      ping.stop(t0 + 0.055);
    });
  }

  /** Creative phase transition foley for non-briefcase transitions */
  playDaglatroPhaseTransition(kind: 'shop_enter' | 'table_enter' | 'cashout_enter' | 'booster_exit') {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.36, 0.06);

    if (kind === 'shop_enter') {
      // Cash drawer roll + warm brass shopkeeper chime
      const slide = this.startNoiseBurst(bus, true, now, 0.14);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(700, now);
      bp.frequency.exponentialRampToValueAtTime(1900, now + 0.12);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.002, now);
      sg.gain.linearRampToValueAtTime(0.08, now + 0.03);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      slide.connect(bp);
      bp.connect(sg);
      sg.connect(out);

      [880, 1318.5].forEach((freq, i) => {
        const t0 = now + 0.08 + i * 0.055;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.002, t0);
        g.gain.linearRampToValueAtTime(0.07, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
    } else if (kind === 'table_enter') {
      // Felt table curtain wipe + soft baize thump
      const felt = this.startNoiseBurst(bus, true, now, 0.16);
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
      lp.Q.setValueAtTime(1.2, now);
      const fg = ctx.createGain();
      fg.gain.setValueAtTime(0.002, now);
      fg.gain.linearRampToValueAtTime(0.11, now + 0.04);
      fg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      felt.connect(lp);
      lp.connect(fg);
      fg.connect(out);
    } else if (kind === 'cashout_enter') {
      // Golden ledger flip
      [587.33, 880].forEach((freq, i) => {
        const t0 = now + i * 0.05;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.002, t0);
        g.gain.linearRampToValueAtTime(0.08, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.16);
      });
    } else {
      // Booster exit soft fold
      const fold = this.startNoiseBurst(bus, true, now, 0.09);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, now);
      bp.frequency.exponentialRampToValueAtTime(800, now + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      fold.connect(bp);
      bp.connect(g);
      g.connect(out);
    }
  }

  /** Dusty shadow stamp + tag chime when skipping a Blind */
  playDaglatroBlindSkip() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.38, 0.06);

    // 1. Dusty puff burst
    const dust = this.startNoiseBurst(bus, true, now, 0.25);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.23);
    bp.Q.setValueAtTime(0.95, now);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.002, now);
    dg.gain.linearRampToValueAtTime(0.16, now + 0.025);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    dust.connect(bp);
    bp.connect(dg);
    dg.connect(out);

    // 2. Dry stamp thump
    const stamp = ctx.createOscillator();
    stamp.type = 'triangle';
    stamp.frequency.setValueAtTime(128, now);
    stamp.frequency.exponentialRampToValueAtTime(44, now + 0.09);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.002, now);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.007);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    stamp.connect(sg);
    sg.connect(out);
    stamp.start(now);
    stamp.stop(now + 0.11);

    // 3. Skip Tag reward ping
    const tagOsc = ctx.createOscillator();
    tagOsc.type = 'sine';
    tagOsc.frequency.setValueAtTime(740, now + 0.07);
    tagOsc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.16);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.002, now + 0.07);
    tg.gain.linearRampToValueAtTime(0.075, now + 0.085);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    tagOsc.connect(tg);
    tg.connect(out);
    tagOsc.start(now + 0.07);
    tagOsc.stop(now + 0.21);
  }

  /** Crisp individual card deal flick for staggered blind start hand deal */
  playDaglatroCardDeal(cardIndex = 0) {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const pan = Math.max(-0.55, Math.min(0.55, (cardIndex - 3.5) * 0.13));
    const out = this.createVoiceRouter(bus, 0.26, pan);
    const pitchScale = 1 + Math.min(9, Math.max(0, cardIndex)) * 0.032;

    const src = this.startNoiseBurst(bus, true, now, 0.055);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1750 * pitchScale, now);
    bp.frequency.exponentialRampToValueAtTime(2450 * pitchScale, now + 0.045);
    bp.Q.setValueAtTime(2.1, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.002, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
  }

  /** Sell confirmation prompt in DAGlatro using authentic sell.ogg */
  playDaglatroSellConfirm() {
    if (this.muted) return;
    this.playWavUrl(sellOggUrl, 0.92, 1.0);
  }

  /** Ante 8 Boss Victory fanfare (Balatro-inspired win stinger) */
  playDaglatroVictory() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    // Warm sub bass drop + rich rising major-9th brass/chime victory arpeggio
    const subOut = this.createVoiceRouter(bus, 0.45, 0);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(130.81, now);
    sub.frequency.exponentialRampToValueAtTime(65.41, now + 0.45);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.002, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(subGain);
    subGain.connect(subOut);
    sub.start(now);
    sub.stop(now + 0.55);

    const melody = [
      { freq: 523.25, delay: 0.0, dur: 0.24, type: 'triangle' as OscillatorType, gain: 0.13, pan: -0.25 },
      { freq: 659.25, delay: 0.09, dur: 0.24, type: 'triangle' as OscillatorType, gain: 0.13, pan: -0.1 },
      { freq: 783.99, delay: 0.18, dur: 0.26, type: 'triangle' as OscillatorType, gain: 0.14, pan: 0.1 },
      { freq: 1046.5, delay: 0.29, dur: 0.58, type: 'triangle' as OscillatorType, gain: 0.17, pan: 0.0 },
      { freq: 1318.51, delay: 0.32, dur: 0.55, type: 'sine' as OscillatorType, gain: 0.1, pan: 0.24 },
      { freq: 1567.98, delay: 0.36, dur: 0.62, type: 'sine' as OscillatorType, gain: 0.095, pan: -0.22 },
      { freq: 2093.0, delay: 0.42, dur: 0.68, type: 'sine' as OscillatorType, gain: 0.07, pan: 0.18 },
    ];
    for (const note of melody) {
      const t0 = now + note.delay;
      const noteOut = this.createVoiceRouter(bus, 0.5, note.pan);
      const osc = ctx.createOscillator();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(note.freq * 1.008, t0 + note.dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, t0);
      g.gain.linearRampToValueAtTime(note.gain, t0 + 0.016);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + note.dur);
      osc.connect(g);
      g.connect(noteOut);
      osc.start(t0);
      osc.stop(t0 + note.dur + 0.03);
    }
  }

  /** Randomly plays one of two distinct crystalline glass shatter profiles */
  playDaglatroGlassShatter() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const variant = Math.random() < 0.5 ? 0 : 1;
    const out = this.createVoiceRouter(bus, 0.52, variant === 0 ? -0.08 : 0.08);

    // 1. Sharp crystalline fracture transient
    const crack = this.startNoiseBurst(bus, false, now, 0.14);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(variant === 0 ? 4400 : 5100, now);
    bp.frequency.exponentialRampToValueAtTime(variant === 0 ? 2100 : 2650, now + 0.13);
    bp.Q.setValueAtTime(1.8, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.002, now);
    cg.gain.linearRampToValueAtTime(0.28, now + 0.003);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
    crack.connect(bp);
    bp.connect(cg);
    cg.connect(out);

    // 2. Cascading razor-thin glass shard resonances
    const shardSets =
      variant === 0
        ? [
            { freq: 3180, delay: 0.0, dur: 0.14, pan: -0.35 },
            { freq: 4620, delay: 0.022, dur: 0.16, pan: 0.25 },
            { freq: 2540, delay: 0.048, dur: 0.18, pan: -0.15 },
            { freq: 5490, delay: 0.075, dur: 0.14, pan: 0.42 },
            { freq: 3890, delay: 0.115, dur: 0.16, pan: -0.28 },
          ]
        : [
            { freq: 3650, delay: 0.0, dur: 0.13, pan: 0.32 },
            { freq: 5180, delay: 0.018, dur: 0.15, pan: -0.36 },
            { freq: 2890, delay: 0.042, dur: 0.19, pan: 0.18 },
            { freq: 4310, delay: 0.068, dur: 0.14, pan: -0.22 },
            { freq: 6120, delay: 0.105, dur: 0.15, pan: 0.4 },
          ];
    for (const s of shardSets) {
      const t0 = now + s.delay;
      const sOut = this.createVoiceRouter(bus, 0.42, s.pan);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(s.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(s.freq * 0.91, t0 + s.dur);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.002, t0);
      sg.gain.linearRampToValueAtTime(0.095, t0 + 0.003);
      sg.gain.exponentialRampToValueAtTime(0.0008, t0 + s.dur);
      osc.connect(sg);
      sg.connect(sOut);
      osc.start(t0);
      osc.stop(t0 + s.dur + 0.02);
    }
  }

  /** Crisp sequential card retire sound when clearing remaining hand cards before Cash Out */
  playDaglatroCardRetire(cardIndex = 0) {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const pan = Math.max(-0.55, Math.min(0.55, (cardIndex - 3.5) * 0.14));
    const out = this.createVoiceRouter(bus, 0.3, pan);
    const pitch = 1 + Math.min(8, Math.max(0, cardIndex)) * 0.055;

    const src = this.startNoiseBurst(bus, true, now, 0.075);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 * pitch, now);
    bp.frequency.exponentialRampToValueAtTime(2950 * pitch, now + 0.068);
    bp.Q.setValueAtTime(2.0, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.002, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);

    const tick = ctx.createOscillator();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(520 * pitch, now);
    tick.frequency.exponentialRampToValueAtTime(760 * pitch, now + 0.055);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.002, now);
    tg.gain.linearRampToValueAtTime(0.055, now + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    tick.connect(tg);
    tg.connect(out);
    tick.start(now);
    tick.stop(now + 0.065);
  }

  /** Distinct per-component Endfield mechanical/tactical assembly foley */
  playDaglatroUiAssemble(
    piece:
      | 'header'
      | 'blind_box'
      | 'score_panel'
      | 'counters'
      | 'money'
      | 'jokers'
      | 'consumables'
      | 'center_stage'
      | 'hand_panel'
  ) {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;

    const configs: Record<
      typeof piece,
      { freqA: number; freqB: number; pan: number; sweepStart: number; sweepEnd: number; wave: OscillatorType; thud: boolean }
    > = {
      header: { freqA: 330, freqB: 495, pan: -0.35, sweepStart: 620, sweepEnd: 1400, wave: 'triangle', thud: true },
      blind_box: { freqA: 240, freqB: 360, pan: -0.45, sweepStart: 420, sweepEnd: 980, wave: 'sawtooth', thud: true },
      score_panel: { freqA: 440, freqB: 660, pan: -0.4, sweepStart: 780, sweepEnd: 1650, wave: 'triangle', thud: true },
      counters: { freqA: 587, freqB: 880, pan: -0.35, sweepStart: 1200, sweepEnd: 2200, wave: 'sine', thud: false },
      money: { freqA: 784, freqB: 1175, pan: -0.3, sweepStart: 1500, sweepEnd: 2800, wave: 'sine', thud: false },
      jokers: { freqA: 392, freqB: 587, pan: 0.1, sweepStart: 850, sweepEnd: 1950, wave: 'triangle', thud: true },
      consumables: { freqA: 523, freqB: 784, pan: 0.4, sweepStart: 1100, sweepEnd: 2400, wave: 'sine', thud: false },
      center_stage: { freqA: 294, freqB: 587, pan: 0.15, sweepStart: 500, sweepEnd: 1700, wave: 'triangle', thud: true },
      hand_panel: { freqA: 494, freqB: 988, pan: 0.0, sweepStart: 900, sweepEnd: 2500, wave: 'triangle', thud: true },
    };

    const cfg = configs[piece];
    const out = this.createVoiceRouter(bus, 0.36, cfg.pan);

    // Pneumatic / magnetic rail slide
    const slide = this.startNoiseBurst(bus, true, now, 0.09);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(cfg.sweepStart, now);
    bp.frequency.exponentialRampToValueAtTime(cfg.sweepEnd, now + 0.08);
    bp.Q.setValueAtTime(2.2, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.002, now);
    sg.gain.linearRampToValueAtTime(0.075, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    slide.connect(bp);
    bp.connect(sg);
    sg.connect(out);

    // Mechanical latch tone
    const osc = ctx.createOscillator();
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(cfg.freqA, now + 0.025);
    osc.frequency.exponentialRampToValueAtTime(cfg.freqB, now + 0.095);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.002, now + 0.025);
    og.gain.linearRampToValueAtTime(cfg.wave === 'sawtooth' ? 0.045 : 0.085, now + 0.034);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(og);
    og.connect(out);
    osc.start(now + 0.025);
    osc.stop(now + 0.14);

    if (cfg.thud) {
      const thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(115, now + 0.03);
      thud.frequency.exponentialRampToValueAtTime(46, now + 0.095);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.002, now + 0.03);
      tg.gain.linearRampToValueAtTime(0.14, now + 0.036);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
      thud.connect(tg);
      tg.connect(out);
      thud.start(now + 0.03);
      thud.stop(now + 0.115);
    }
  }

  /** Card flip sound for Tarot suit conversion animations */
  playTarotSuitFlip() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.34, 0);

    [0, 0.24].forEach((offset, idx) => {
      const t0 = now + offset;
      const src = this.startNoiseBurst(bus, true, t0, 0.09);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1250 : 1850, t0);
      bp.frequency.exponentialRampToValueAtTime(idx === 0 ? 2450 : 3200, t0 + 0.08);
      bp.Q.setValueAtTime(1.8, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
    });
  }

  /** Golden coin burst for Hermit / Temperance / Immolate money Tarots */
  playTarotMoneyBurst() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    [987.77, 1318.51, 1567.98, 1975.53].forEach((freq, idx) => {
      const t0 = now + idx * 0.042;
      const out = this.createVoiceRouter(bus, 0.38, (idx - 1.5) * 0.2);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  }

  /** Authentic compra.ogg sound when spending money */
  playDaglatroMoneySpend() {
    if (this.muted) return;
    this.playWavUrl(compraOggUrl, 0.92, 1.0);
  }

  /** Arcane enhancement / rank / seal transformation sparkle */
  playTarotTransform() {
    if (this.muted) return;
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66, 1760].forEach((freq, idx) => {
      const t0 = now + idx * 0.038;
      const out = this.createVoiceRouter(bus, 0.34, (idx - 1.5) * 0.16);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.002, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  stopUnlockReverseBuildup() {
    if (this.activeUnlockBuildupStopper) {
      this.activeUnlockBuildupStopper();
      this.activeUnlockBuildupStopper = null;
    }
  }

  /**
   * Growing reverse-style suction / metallic shimmer build-up that rises toward a sharp peak
   * right before the ASMR padlock unlock snap.
   */
  playUnlockReverseBuildup(durationMs = 2450): () => void {
    this.stopUnlockReverseBuildup();
    const bus = this.getAudioBus();
    if (!bus) return () => {};
    const { ctx } = bus;
    const durationSec = Math.max(0.4, durationMs / 1000);
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.55, 0);

    // Pre-synthesize a genuine time-reversed shimmer/suction buffer (exponential rise ending abruptly)
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.max(1, Math.floor(sampleRate * durationSec));
    const revBuf = ctx.createBuffer(1, totalSamples, sampleRate);
    const ch = revBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < totalSamples; i++) {
      // Forward decay computed backwards => authentic reversed-tail contour
      const forwardFrac = i / totalSamples;
      const revTau = 1 - forwardFrac;
      const revEnv = Math.exp(-5.4 * revTau) * (0.35 + 0.65 * Math.pow(forwardFrac, 1.5));
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.14;
      const t = i / sampleRate;
      const shimmer =
        Math.sin(2 * Math.PI * (340 + 480 * forwardFrac) * t) * 0.16 +
        Math.sin(2 * Math.PI * (760 + 980 * forwardFrac) * t) * 0.11;
      // Clean 8ms micro-ramp at very start, razor cut at the end
      const fadeIn = i < sampleRate * 0.025 ? i / (sampleRate * 0.025) : 1;
      ch[i] = Math.max(-1, Math.min(1, (pink * 0.85 + white * 0.28 + shimmer) * revEnv * fadeIn));
    }

    const revSrc = ctx.createBufferSource();
    revSrc.buffer = revBuf;

    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.setValueAtTime(210, now);
    sweepFilter.frequency.exponentialRampToValueAtTime(4400, now + durationSec);
    sweepFilter.Q.setValueAtTime(1.8, now);

    const revGain = ctx.createGain();
    revGain.gain.setValueAtTime(0.01, now);
    revGain.gain.exponentialRampToValueAtTime(0.42, now + durationSec - 0.02);
    revGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);

    revSrc.connect(sweepFilter);
    sweepFilter.connect(revGain);
    revGain.connect(out);
    revSrc.start(now);
    revSrc.stop(now + durationSec + 0.02);

    // Subtle rising reverse harmonic vacuum tone
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(78, now);
    sub.frequency.exponentialRampToValueAtTime(246, now + durationSec);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.exponentialRampToValueAtTime(0.11, now + durationSec - 0.025);
    subGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);

    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + durationSec + 0.02);

    let stopped = false;
    const stopper = () => {
      if (stopped) return;
      stopped = true;
      if (this.activeUnlockBuildupStopper === stopper) {
        this.activeUnlockBuildupStopper = null;
      }
      const stopAt = ctx.currentTime;
      try {
        revGain.gain.cancelScheduledValues(stopAt);
        revGain.gain.setValueAtTime(revGain.gain.value, stopAt);
        revGain.gain.linearRampToValueAtTime(0.0001, stopAt + 0.04);
        subGain.gain.cancelScheduledValues(stopAt);
        subGain.gain.setValueAtTime(subGain.gain.value, stopAt);
        subGain.gain.linearRampToValueAtTime(0.0001, stopAt + 0.04);
        revSrc.stop(stopAt + 0.06);
        sub.stop(stopAt + 0.06);
      } catch {
        // Ignore already-stopped nodes
      }
    };

    this.activeUnlockBuildupStopper = stopper;
    revSrc.onended = () => {
      if (this.activeUnlockBuildupStopper === stopper) {
        this.activeUnlockBuildupStopper = null;
      }
    };
    return stopper;
  }

  /**
   * Satisfying ASMR mechanical padlock release snap + wave sub-punch + crystalline chime.
   */
  playUnlockAsmrSnap() {
    this.stopUnlockReverseBuildup();
    const bus = this.getAudioBus();
    if (!bus) return;
    const { ctx } = bus;
    const now = ctx.currentTime;
    const out = this.createVoiceRouter(bus, 0.56, 0);

    // Layer 1: Crisp metallic padlock latch release double-snap (0ms & +16ms)
    [0, 0.016].forEach((offset, idx) => {
      const t0 = now + offset;
      const crack = this.startNoiseBurst(bus, false, t0, 0.022);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 3100 : 4950, t0);
      bp.Q.setValueAtTime(idx === 0 ? 4.4 : 6.2, t0);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, t0);
      cGain.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.16, t0 + 0.0018);
      cGain.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.02);

      crack.connect(bp);
      bp.connect(cGain);
      cGain.connect(out);

      // Metallic shackle ping
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(idx === 0 ? 2150 : 3420, t0);
      ping.frequency.exponentialRampToValueAtTime(idx === 0 ? 1180 : 1960, t0 + 0.065);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.001, t0);
      pGain.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.085, t0 + 0.0015);
      pGain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.065);
      ping.connect(pGain);
      pGain.connect(out);
      ping.start(t0);
      ping.stop(t0 + 0.08);
    });

    // Layer 2: Deep physical shockwave thump accompanying the screen distortion wave
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(158, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.26);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.32, now);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.29);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.31);

    // Layer 3: Celebratory glassy harmonic release chord
    [587.33, 880, 1318.51, 1760].forEach((freq, idx) => {
      const t0 = now + 0.028 + idx * 0.036;
      const noteOut = this.createVoiceRouter(bus, 0.52, (idx - 1.5) * 0.24);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, t0);
      gain.gain.linearRampToValueAtTime(0.075, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.62);
      osc.connect(gain);
      gain.connect(noteOut);
      osc.start(t0);
      osc.stop(t0 + 0.65);
    });
  }
}

export const soundEngine = new SoundEngine();

