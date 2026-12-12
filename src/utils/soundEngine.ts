import type { FinishId, RarityTier } from '../types/cards';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastBrushTime = 0;
  private lastSleevePullTime = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playFoilCrinkle(intensity = 0.5) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.06);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200 + Math.random() * 1400, now);
    filter.Q.setValueAtTime(4.5, now);

    const gain = ctx.createGain();
    const vol = Math.min(0.18, 0.04 + intensity * 0.1);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  playFoilTear() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.32);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(5200, now + 0.28);
    filter.Q.setValueAtTime(2.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.32);
  }

  playLightHum(isHeavy = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHeavy ? 110 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(isHeavy ? 146 : 220, now + 0.45);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isHeavy ? 0.11 : 0.05, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  playCardSlide() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.11);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  playCardSnap() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.055);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playSnapImpact(tier: RarityTier) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low-end sub thump scaled to rarity
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    const heavy = tier === 'Mítica' || tier === 'Ultra Rara';
    sub.frequency.setValueAtTime(heavy ? 128 : 155, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.24 : 0.14));

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(heavy ? 0.24 : 0.14, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.15));

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.28);

    // Shimmer overtone for high tiers
    if (tier !== 'Estándar') {
      const shimmer = ctx.createOscillator();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(tier === 'Mítica' ? 880 : tier === 'Ultra Rara' ? 740 : 587, now + 0.02);
      shimmer.frequency.exponentialRampToValueAtTime(1180, now + 0.38);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(heavy ? 0.11 : 0.06, now + 0.05);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      shimmer.connect(sGain);
      sGain.connect(ctx.destination);
      shimmer.start(now);
      shimmer.stop(now + 0.44);
    }
  }

  playCardsRise() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.24);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.28);
  }

  playCardFling(velocityNorm = 0.5) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1.4, velocityNorm));
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200 * clamped, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11 * Math.min(1.2, clamped), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.14);
  }

  playTextureBrush(finishId: FinishId) {
    const nowMs = performance.now();
    if (nowMs - this.lastBrushTime < 140) return;
    if (finishId !== 'etched' && finishId !== 'linen' && finishId !== 'cracked-ice') return;
    this.lastBrushTime = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.045);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(finishId === 'etched' ? 4200 : finishId === 'cracked-ice' ? 5400 : 2100, now);
    filter.Q.setValueAtTime(7.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.045);
  }

  playRarityChime(tier: RarityTier) {
    if (tier === 'Estándar') return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes =
      tier === 'Mítica'
        ? [523.25, 659.25, 783.99, 1046.5]
        : tier === 'Ultra Rara'
        ? [493.88, 659.25, 880]
        : tier === 'Rara'
        ? [440, 659.25]
        : [392, 523.25];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.48);
    });
  }

  playAlbumPlace() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.075);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playPageTurn() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.16);

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  playSleeveInsert() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft vinyl sleeve air whisper as card slides down from top
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.34);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    bp.Q.setValueAtTime(2.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.004, now);
    nGain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.34);

    // Cushion settle thump when card reaches bottom welded seam
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, now + 0.22);
    thump.frequency.exponentialRampToValueAtTime(56, now + 0.33);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.001, now + 0.22);
    tGain.gain.linearRampToValueAtTime(0.15, now + 0.235);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    thump.connect(tGain);
    tGain.connect(ctx.destination);
    thump.start(now + 0.22);
    thump.stop(now + 0.36);
  }

  playSleevePull(pullingOut: boolean) {
    const nowMs = performance.now();
    if (nowMs - this.lastSleevePullTime < 95) return;
    this.lastSleevePullTime = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.14);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(pullingOut ? 1400 : 2100, now);
    bp.frequency.exponentialRampToValueAtTime(pullingOut ? 3200 : 760, now + 0.12);
    bp.Q.setValueAtTime(2.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.003, now);
    gain.gain.linearRampToValueAtTime(pullingOut ? 0.075 : 0.055, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.14);
  }

  playPirateTokenFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep golden treasure impact swell
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(130.81, now); // C3
    sub.frequency.exponentialRampToValueAtTime(65.41, now + 0.45);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.58);

    // Pompous triumphant golden major fanfare arpeggio
    const fanfareNotes = [
      { freq: 523.25, delay: 0.0, dur: 0.28 },   // C5
      { freq: 659.25, delay: 0.08, dur: 0.28 },  // E5
      { freq: 783.99, delay: 0.16, dur: 0.3 },   // G5
      { freq: 1046.5, delay: 0.25, dur: 0.65 },  // C6
      { freq: 1318.51, delay: 0.35, dur: 0.75 }, // E6
      { freq: 1567.98, delay: 0.46, dur: 0.85 }, // G6
    ];

    fanfareNotes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);

      const harmonic = ctx.createOscillator();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 1.5, now + delay);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.11, now + delay + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.001, now + delay);
      hGain.gain.linearRampToValueAtTime(0.04, now + delay + 0.025);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur * 0.7);

      osc.connect(gain);
      harmonic.connect(hGain);
      gain.connect(ctx.destination);
      hGain.connect(ctx.destination);

      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.03);
      harmonic.start(now + delay);
      harmonic.stop(now + delay + dur + 0.03);
    });

    // Cascading metallic pirate doubloon coin clinks
    const coinPings = [0.06, 0.13, 0.19, 0.27, 0.34, 0.42, 0.51, 0.61, 0.72, 0.84, 0.96];
    coinPings.forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const baseFreq = 2600 + ((idx * 370) % 1350);
      osc.frequency.setValueAtTime(baseFreq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + delay + 0.09);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.065, now + delay + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.18);
    });
  }
}

export const soundEngine = new SoundEngine();
