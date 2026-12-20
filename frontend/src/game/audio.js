const PHASE_ACOUSTIC_PROFILES = {
  red: {
    phase: "red",
    fundamentalHz: 220,
    harmonicHz: 329.63,
    sweepStartHz: 196,
    sweepEndHz: 293.66,
    oscType: "sawtooth",
    subOscType: "triangle",
    filterType: "lowpass",
    filterStartHz: 360,
    filterPeakHz: 1480,
    filterEndHz: 520,
    filterQ: 5.8,
    duration: 0.34,
    gain: 0.055,
    humCenterHz: 780,
    humQ: 3.4
  },
  amber: {
    phase: "amber",
    fundamentalHz: 329.63,
    harmonicHz: 493.88,
    sweepStartHz: 293.66,
    sweepEndHz: 392,
    oscType: "triangle",
    subOscType: "sawtooth",
    filterType: "bandpass",
    filterStartHz: 620,
    filterPeakHz: 2240,
    filterEndHz: 980,
    filterQ: 4.5,
    duration: 0.32,
    gain: 0.052,
    humCenterHz: 1320,
    humQ: 2.8
  },
  cyan: {
    phase: "cyan",
    fundamentalHz: 440,
    harmonicHz: 659.25,
    sweepStartHz: 415.3,
    sweepEndHz: 523.25,
    oscType: "sine",
    subOscType: "triangle",
    filterType: "bandpass",
    filterStartHz: 1120,
    filterPeakHz: 3750,
    filterEndHz: 1860,
    filterQ: 6.4,
    duration: 0.36,
    gain: 0.05,
    humCenterHz: 2150,
    humQ: 3.8
  }
};

function getPhaseAcousticProfile(phase) {
  return PHASE_ACOUSTIC_PROFILES[phase] ?? PHASE_ACOUSTIC_PROFILES.cyan;
}

/**
 * Computes sweep trajectory parameters when transitioning between two phases so
 * descending switches (e.g. cyan -> red) and ascending switches (e.g. red -> cyan)
 * shape their initial pitch bend and filter sweep direction naturally.
 */
function computePhaseTransitionSweep(fromPhase, toPhase) {
  const target = getPhaseAcousticProfile(toPhase);
  const prev = fromPhase && PHASE_ACOUSTIC_PROFILES[fromPhase] ? PHASE_ACOUSTIC_PROFILES[fromPhase] : null;
  const ascending = !prev || target.fundamentalHz >= prev.fundamentalHz;
  const startPitchHz = prev
    ? Math.max(80, prev.fundamentalHz * 0.65 + target.sweepStartHz * 0.35)
    : target.sweepStartHz;
  const startFilterHz = prev
    ? Math.max(120, prev.filterEndHz * 0.5 + target.filterStartHz * 0.5)
    : target.filterStartHz;
  return {
    targetPhase: target.phase,
    fromPhase: prev ? prev.phase : null,
    ascending,
    startPitchHz,
    endPitchHz: target.fundamentalHz,
    harmonicHz: target.harmonicHz,
    startFilterHz,
    peakFilterHz: target.filterPeakHz,
    endFilterHz: target.filterEndHz,
    filterType: target.filterType,
    filterQ: target.filterQ,
    duration: target.duration
  };
}

class SoundEngine {
  ctx = null;
  muted = false;
  condenseOsc = null;
  condenseFilter = null;
  condenseGain = null;
  lastHumTarget = 0;
  lastPhase = null;
  isMuted() {
    return this.muted;
  }
  setMuted(value) {
    this.muted = value;
    if (this.muted) {
      this.silenceLoops();
    }
  }
  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
  ensureContext() {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {
      });
    }
    return this.ctx;
  }
  unlock() {
    this.ensureContext();
  }
  silenceLoops() {
    if (this.condenseGain && this.ctx) {
      try {
        this.condenseGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      } catch {
      }
    }
    this.lastHumTarget = 0;
  }
  updateCondenseHum(active, purityRatio, matched, activePhase = null) {
    if (this.muted || !active) {
      if (this.lastHumTarget > 0) {
        this.silenceLoops();
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.condenseOsc || !this.condenseGain || !this.condenseFilter) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "triangle";
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      filter.Q.value = 2.2;
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.condenseOsc = osc;
      this.condenseFilter = filter;
      this.condenseGain = gain;
    }
    const profile = getPhaseAcousticProfile(activePhase ?? this.lastPhase ?? "cyan");
    const baseFreq = matched ? 260 + purityRatio * 300 : 165 + purityRatio * 140;
    this.condenseOsc.type = matched ? "triangle" : "sawtooth";
    this.condenseOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.04);
    this.condenseFilter.type = "lowpass";
    this.condenseFilter.frequency.setTargetAtTime(
      profile.humCenterHz + purityRatio * 900,
      ctx.currentTime,
      0.05
    );
    this.condenseFilter.Q.setTargetAtTime(matched ? profile.humQ : 1.6, ctx.currentTime, 0.05);
    this.condenseGain.gain.setTargetAtTime(matched ? 0.055 : 0.04, ctx.currentTime, 0.04);
    this.lastHumTarget = 1;
  }
  playEvents(events) {
    if (this.muted || events.length === 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (const ev of events) {
      switch (ev.kind) {
        case "jump":
          this.tone(ctx, 210, 410, 0.1, "triangle", 0.08, 0.08);
          break;
        case "land":
          this.tone(ctx, 130, 68, 0.07, "sine", 0.07, 0.08);
          break;
        case "footstep":
          this.tone(ctx, 165, 110, 0.035, "sine", 0.025, 0.1);
          break;
        case "vent":
          this.noiseBurst(ctx, 0.18, 900, 0.11);
          this.tone(ctx, 480, 180, 0.15, "sine", 0.05, 0.04);
          break;
        case "elixir_isolated":
          this.chord(ctx, [523.25, 659.25, 783.99, 1046.5], 0.38, "triangle", 0.075);
          break;
        case "phase_warning":
          this.playPhaseWarning(ctx, ev.phase ?? "cyan");
          break;
        case "phase_switch":
          this.playPhaseChime(ctx, ev.phase ?? "cyan", ev.fromPhase ?? this.lastPhase);
          this.lastPhase = ev.phase ?? "cyan";
          break;
        case "barrier_scorch":
          this.tone(ctx, 190, 95, 0.16, "sawtooth", 0.09, 0.05);
          this.noiseBurst(ctx, 0.12, 1400, 0.07);
          break;
        case "floodgate_telegraph":
          this.tone(ctx, 110, 155, 0.22, "sawtooth", 0.04, 0.02);
          break;
        case "floodgate_slam":
          this.tone(ctx, 92, 42, 0.24, "square", 0.08, 0.03);
          this.noiseBurst(ctx, 0.2, 420, 0.09);
          break;
        case "steam_erupt":
          this.noiseBurst(ctx, 0.26, 1550, 0.085);
          this.tone(ctx, 310, 520, 0.16, "sine", 0.035, 0.05);
          break;
        case "player_hurt":
          this.tone(ctx, 240, 82, 0.26, "sawtooth", 0.12, 0.04);
          this.noiseBurst(ctx, 0.18, 700, 0.08);
          break;
        case "overheat":
          this.tone(ctx, 320, 74, 0.42, "sawtooth", 0.12, 0);
          this.noiseBurst(ctx, 0.36, 1600, 0.13);
          break;
        case "victory":
          this.chord(ctx, [392, 493.88, 587.33, 783.99, 987.77], 0.65, "triangle", 0.08);
          break;
      }
    }
  }
  playPhaseWarning(ctx, targetPhase) {
    const profile = getPhaseAcousticProfile(targetPhase);
    const now = ctx.currentTime;
    const dur = 0.11;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(profile.fundamentalHz * 1.25, now);
    osc.frequency.exponentialRampToValueAtTime(profile.fundamentalHz * 1.42, now + dur);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(profile.filterPeakHz * 0.72, now);
    filter.frequency.exponentialRampToValueAtTime(profile.filterPeakHz, now + dur);
    filter.Q.value = Math.max(2.5, profile.filterQ * 0.75);
    gain.gain.setValueAtTime(0.036, now);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  /**
   * Synthesizes a phase-switch resonance sweep using dual phase-tuned oscillators
   * routed through a sweeping resonant BiquadFilter tailored to red, amber, or cyan.
   */
  playPhaseChime(ctx, phase, fromPhase = null) {
    const profile = getPhaseAcousticProfile(phase);
    const sweep = computePhaseTransitionSweep(fromPhase, phase);
    const now = ctx.currentTime;
    const dur = sweep.duration;
    const peakTime = now + dur * 0.28;

    const filter = ctx.createBiquadFilter();
    filter.type = sweep.filterType;
    filter.Q.setValueAtTime(sweep.filterQ, now);
    filter.frequency.setValueAtTime(Math.max(40, sweep.startFilterHz), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, sweep.peakFilterHz), peakTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweep.endFilterHz), now + dur);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.002, now);
    masterGain.gain.linearRampToValueAtTime(profile.gain, now + 0.025);
    masterGain.gain.exponentialRampToValueAtTime(1e-4, now + dur);

    // Primary resonant fundamental oscillator with transition pitch bend
    const oscPrimary = ctx.createOscillator();
    oscPrimary.type = profile.oscType;
    oscPrimary.frequency.setValueAtTime(Math.max(40, sweep.startPitchHz), now);
    oscPrimary.frequency.exponentialRampToValueAtTime(Math.max(40, sweep.endPitchHz), now + dur * 0.36);

    // Harmonic fifth / formant partial oscillator for rich crystalline or brass body
    const oscHarmonic = ctx.createOscillator();
    const harmonicGain = ctx.createGain();
    oscHarmonic.type = profile.subOscType;
    oscHarmonic.frequency.setValueAtTime(Math.max(60, sweep.harmonicHz * 0.94), now);
    oscHarmonic.frequency.exponentialRampToValueAtTime(Math.max(60, sweep.harmonicHz), now + dur * 0.45);
    harmonicGain.gain.setValueAtTime(0.45, now);

    oscPrimary.connect(filter);
    oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscPrimary.start(now);
    oscHarmonic.start(now);
    oscPrimary.stop(now + dur + 0.025);
    oscHarmonic.stop(now + dur + 0.025);

    return sweep;
  }
  tone(ctx, startFreq, endFreq, duration, type, volume, jitter) {
    const now = ctx.currentTime;
    const pitchMult = 1 + (Math.random() * 2 - 1) * jitter;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * pitchMult), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
  chord(ctx, freqs, duration, type, volume) {
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(1e-4, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    });
  }
  noiseBurst(ctx, duration, filterFreq, volume) {
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }
}

export {
  PHASE_ACOUSTIC_PROFILES,
  SoundEngine,
  computePhaseTransitionSweep,
  getPhaseAcousticProfile
};
