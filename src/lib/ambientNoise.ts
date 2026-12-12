export type NoiseType = 'white' | 'brown';

/**
 * Generates normalized PCM samples in [-1, 1] for White or Brown (Brownian) noise.
 * Pure helper so it can also be tested without a browser AudioContext.
 */
export function fillNoiseSamples(
  output: Float32Array,
  type: NoiseType,
  randomFn: () => number = Math.random
): void {
  if (type === 'white') {
    for (let i = 0; i < output.length; i++) {
      output[i] = (randomFn() * 2 - 1) * 0.45;
    }
    return;
  }

  // Brown noise via leaky integration of white noise
  let lastOut = 0;
  for (let i = 0; i < output.length; i++) {
    const white = randomFn() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    const scaled = lastOut * 3.2;
    output[i] = Math.max(-0.95, Math.min(0.95, scaled));
  }
}

export class AmbientNoiseEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private currentType: NoiseType = 'brown';
  private isPlaying = false;
  private volume = 0.5;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = this.currentType === 'white' ? 9500 : 1200;

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 0;

      this.filterNode.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private createLoopingBuffer(ctx: AudioContext, type: NoiseType): AudioBuffer {
    const durationSeconds = 4;
    const bufferSize = ctx.sampleRate * durationSeconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    fillNoiseSamples(data, type);
    return buffer;
  }

  private applyGain(): void {
    if (!this.ctx || !this.gainNode) return;
    const target = this.isPlaying && !this.muted ? this.volume * 0.65 : 0;
    this.gainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  private startBuffer(type: NoiseType): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.filterNode) return;

    this.stopSourceNode();
    this.filterNode.frequency.setTargetAtTime(
      type === 'white' ? 9500 : 1200,
      ctx.currentTime,
      0.04
    );

    const src = ctx.createBufferSource();
    src.buffer = this.createLoopingBuffer(ctx, type);
    src.loop = true;
    src.connect(this.filterNode);
    src.start();
    this.source = src;
  }

  private stopSourceNode(): void {
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // Ignore if already stopped
      }
      this.source = null;
    }
  }

  public async play(type: NoiseType): Promise<void> {
    this.currentType = type;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.isPlaying = true;
    this.startBuffer(type);
    this.applyGain();
  }

  public pause(): void {
    this.isPlaying = false;
    this.applyGain();
    window.setTimeout(() => {
      if (!this.isPlaying) {
        this.stopSourceNode();
      }
    }, 120);
  }

  public setNoiseType(type: NoiseType): void {
    if (this.currentType === type) return;
    this.currentType = type;
    if (this.isPlaying) {
      this.startBuffer(type);
      this.applyGain();
    }
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    this.applyGain();
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    this.applyGain();
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  }

  public dispose(): void {
    this.isPlaying = false;
    this.stopSourceNode();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.filterNode = null;
      this.gainNode = null;
    }
  }
}
