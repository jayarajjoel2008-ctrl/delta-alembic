import { PhaseColor, SimEvent } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private condenseOsc: OscillatorNode | null = null;
  private condenseGain: GainNode | null = null;
  private lastHumTarget = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(value: boolean): void {
    this.muted = value;
    if (this.muted) {
      this.silenceLoops();
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  silenceLoops(): void {
    if (this.condenseGain && this.ctx) {
      try {
        this.condenseGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      } catch {
        // ignore audio context teardown errors
      }
    }
    this.lastHumTarget = 0;
  }

  updateCondenseHum(active: boolean, purityRatio: number, matched: boolean): void {
    if (this.muted || !active) {
      if (this.lastHumTarget > 0) {
        this.silenceLoops();
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.condenseOsc || !this.condenseGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.condenseOsc = osc;
      this.condenseGain = gain;
    }

    const baseFreq = matched ? 260 + purityRatio * 300 : 165 + purityRatio * 140;
    this.condenseOsc.type = matched ? 'triangle' : 'sawtooth';
    this.condenseOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.04);
    this.condenseGain.gain.setTargetAtTime(matched ? 0.055 : 0.04, ctx.currentTime, 0.04);
    this.lastHumTarget = 1;
  }

  playEvents(events: SimEvent[]): void {
    if (this.muted || events.length === 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (const ev of events) {
      switch (ev.kind) {
        case 'jump':
          this.tone(ctx, 210, 410, 0.1, 'triangle', 0.08, 0.08);
          break;
        case 'land':
          this.tone(ctx, 130, 68, 0.07, 'sine', 0.07, 0.08);
          break;
        case 'footstep':
          this.tone(ctx, 165, 110, 0.035, 'sine', 0.025, 0.1);
          break;
        case 'vent':
          this.noiseBurst(ctx, 0.18, 900, 0.11);
          this.tone(ctx, 480, 180, 0.15, 'sine', 0.05, 0.04);
          break;
        case 'elixir_isolated':
          this.chord(ctx, [523.25, 659.25, 783.99, 1046.5], 0.38, 'triangle', 0.075);
          break;
        case 'phase_warning':
          this.tone(ctx, 560, 620, 0.08, 'sine', 0.045, 0.02);
          break;
        case 'phase_switch':
          this.playPhaseChime(ctx, ev.phase ?? 'cyan');
          break;
        case 'barrier_scorch':
          this.tone(ctx, 190, 95, 0.16, 'sawtooth', 0.09, 0.05);
          this.noiseBurst(ctx, 0.12, 1400, 0.07);
          break;
        case 'floodgate_telegraph':
          this.tone(ctx, 110, 155, 0.22, 'sawtooth', 0.04, 0.02);
          break;
        case 'floodgate_slam':
          this.tone(ctx, 92, 42, 0.24, 'square', 0.08, 0.03);
          this.noiseBurst(ctx, 0.2, 420, 0.09);
          break;
        case 'steam_erupt':
          this.noiseBurst(ctx, 0.26, 1550, 0.085);
          this.tone(ctx, 310, 520, 0.16, 'sine', 0.035, 0.05);
          break;
        case 'player_hurt':
          this.tone(ctx, 240, 82, 0.26, 'sawtooth', 0.12, 0.04);
          this.noiseBurst(ctx, 0.18, 700, 0.08);
          break;
        case 'overheat':
          this.tone(ctx, 320, 74, 0.42, 'sawtooth', 0.12, 0);
          this.noiseBurst(ctx, 0.36, 1600, 0.13);
          break;
        case 'victory':
          this.chord(ctx, [392, 493.88, 587.33, 783.99, 987.77], 0.65, 'triangle', 0.08);
          break;
      }
    }
  }

  private playPhaseChime(ctx: AudioContext, phase: PhaseColor): void {
    const freq = phase === 'cyan' ? 440 : phase === 'amber' ? 370 : 311.13;
    this.tone(ctx, freq, freq * 1.12, 0.14, 'triangle', 0.05, 0);
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    jitter: number
  ): void {
    const now = ctx.currentTime;
    const pitchMult = 1 + (Math.random() * 2 - 1) * jitter;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * pitchMult), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private chord(
    ctx: AudioContext,
    freqs: number[],
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    });
  }

  private noiseBurst(ctx: AudioContext, duration: number, filterFreq: number, volume: number): void {
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }
}
