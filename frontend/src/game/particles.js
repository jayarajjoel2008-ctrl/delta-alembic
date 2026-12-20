import { getPhaseAcousticProfile } from "./audio.js";
import {
  PHASE_PALETTE,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from "./types.js";
const POOL_SIZE = 540;
const ELIXIR_BURST_SLOTS = 4;
const ELIXIR_BURST_MAX_RADIUS = 74;
const PHASE_RIPPLE_SLOTS = 3;
const PHASE_GHOST_SLOTS = 12;
const PHASE_GHOST_DURATION = 0.78;
const PHASE_GHOST_WINDOW_DURATION = 0.34;
const PHASE_GHOST_EMIT_INTERVAL = 0.068;
const SILT_DRIFT_SLOTS = 64;
const SILT_DRIFT_COLORS = ["#C4A26B", "#9E7F4F", "#7F9495", "#D6BF93"];
const PURIFICATION_MAX_RADIUS = Math.hypot(WORLD_WIDTH, WORLD_HEIGHT);
/**
 * Maps an active phase (red, amber, cyan) and its acoustic fundamental frequency
 * into harmonic wave kinetics and color-coded vapor trail visual properties.
 */
function getPhaseVaporTrailProfile(phase = "cyan") {
  const validPhase = PHASE_PALETTE[phase] ? phase : "cyan";
  const pal = PHASE_PALETTE[validPhase];
  const acoustic = getPhaseAcousticProfile(validPhase);
  const freqRatio = acoustic.fundamentalHz / 220;
  return {
    phase: validPhase,
    frequencyHz: acoustic.fundamentalHz,
    harmonicHz: acoustic.harmonicHz,
    primaryColor: pal.fill,
    brightColor: pal.bright,
    accentColor: pal.text,
    glowColor: pal.glow,
    waveFreq: 10.5 * freqRatio,
    waveAmp: 28 / Math.sqrt(freqRatio),
    buoyancy: 38 + freqRatio * 18,
    maxLife: validPhase === "red" ? 0.62 : validPhase === "amber" ? 0.54 : 0.48
  };
}
function getPurificationPalette(difficulty, phaseDuration) {
  const phase = difficulty === "Hard" ? "red" : difficulty === "Medium" ? "amber" : "cyan";
  const pal = PHASE_PALETTE[phase];
  const tempoFactor = Math.max(0.35, Math.min(1, (6 - phaseDuration) / 3.4));
  return {
    phase,
    primary: pal.fill,
    bright: pal.bright,
    accent: pal.text,
    glow: pal.glow,
    intensity: tempoFactor
  };
}
class ParticlePool {
  slots;
  purificationPulse;
  elixirBursts;
  phaseRipples;
  phaseGhostSlots;
  phaseGhostWindow;
  barrierVignette;
  siltDriftSlots;
  siltDrift;
  cursor = 0;
  burstCursor = 0;
  rippleCursor = 0;
  phaseGhostCursor = 0;
  siltDriftCursor = 0;
  constructor() {
    this.slots = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      kind: "vapor",
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: "#ffffff",
      brightColor: "#ffffff",
      phase: "cyan",
      frequencyHz: 440,
      waveAmp: 0,
      waveFreq: 0,
      wavePhase: 0,
      alpha: 1
    }));
    this.purificationPulse = {
      active: false,
      originX: WORLD_WIDTH / 2,
      originY: WORLD_HEIGHT / 2,
      elapsed: 0,
      duration: 1.15,
      progress: 0,
      radius: 0,
      secondaryRadius: 0,
      maxRadius: PURIFICATION_MAX_RADIUS,
      difficulty: "Starter",
      palette: getPurificationPalette("Starter", 5.5),
      waveEmitAccum: 0
    };
    const defaultPal = PHASE_PALETTE.cyan;
    this.elixirBursts = Array.from({ length: ELIXIR_BURST_SLOTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      elapsed: 0,
      duration: 0.48,
      progress: 0,
      radius: 0,
      maxRadius: ELIXIR_BURST_MAX_RADIUS,
      rotation: 0,
      phase: "cyan",
      primary: defaultPal.fill,
      bright: defaultPal.bright,
      accent: defaultPal.text
    }));
    this.phaseRipples = Array.from({ length: PHASE_RIPPLE_SLOTS }, () => ({
      active: false,
      originX: WORLD_WIDTH / 2,
      originY: WORLD_HEIGHT / 2,
      elapsed: 0,
      duration: 0.92,
      progress: 0,
      radius: 0,
      innerRadius: 0,
      maxRadius: PURIFICATION_MAX_RADIUS * 1.06,
      phase: "cyan",
      primary: defaultPal.fill,
      bright: defaultPal.bright,
      glow: defaultPal.glow,
      source: "phase_switch"
    }));
    this.phaseGhostSlots = Array.from({ length: PHASE_GHOST_SLOTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      w: 28,
      h: 42,
      facing: 1,
      scaleX: 1,
      scaleY: 1,
      stridePhase: 0,
      age: 0,
      maxAge: PHASE_GHOST_DURATION,
      driftVx: 0,
      driftVy: -14,
      alpha: 0,
      phase: "cyan",
      color: defaultPal.fill,
      bright: defaultPal.bright
    }));
    this.phaseGhostWindow = {
      active: false,
      remaining: 0,
      accum: 0,
      phase: "cyan"
    };
    this.barrierVignette = {
      active: false,
      elapsed: 0,
      duration: 0.42,
      progress: 0,
      phase: "cyan",
      primary: defaultPal.fill,
      bright: defaultPal.bright,
      glow: defaultPal.glow
    };
    this.siltDriftSlots = Array.from({ length: SILT_DRIFT_SLOTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      baseY: 0,
      vx: 0,
      length: 6,
      thickness: 1.8,
      waveAmp: 8,
      waveFreq: 1.2,
      wavePhase: 0,
      age: 0,
      maxLife: 10,
      maxAlpha: 0.16,
      alpha: 0,
      color: SILT_DRIFT_COLORS[0]
    }));
    this.siltDrift = {
      cooldown: 0.9,
      gustRemaining: 0,
      spawnAccum: 0,
      direction: 1,
      bandCenterY: 360,
      gustCount: 0
    };
  }
  clear() {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots[i].active = false;
    }
    this.cursor = 0;
    this.burstCursor = 0;
    this.rippleCursor = 0;
    this.siltDriftCursor = 0;
    this.purificationPulse.active = false;
    this.purificationPulse.elapsed = 0;
    this.purificationPulse.progress = 0;
    this.purificationPulse.radius = 0;
    this.purificationPulse.secondaryRadius = 0;
    this.purificationPulse.waveEmitAccum = 0;
    for (let i = 0; i < ELIXIR_BURST_SLOTS; i++) {
      this.elixirBursts[i].active = false;
      this.elixirBursts[i].elapsed = 0;
      this.elixirBursts[i].progress = 0;
      this.elixirBursts[i].radius = 0;
    }
    for (let i = 0; i < PHASE_RIPPLE_SLOTS; i++) {
      this.phaseRipples[i].active = false;
      this.phaseRipples[i].elapsed = 0;
      this.phaseRipples[i].progress = 0;
      this.phaseRipples[i].radius = 0;
      this.phaseRipples[i].innerRadius = 0;
    }
    for (let i = 0; i < PHASE_GHOST_SLOTS; i++) {
      this.phaseGhostSlots[i].active = false;
      this.phaseGhostSlots[i].age = 0;
      this.phaseGhostSlots[i].alpha = 0;
    }
    this.phaseGhostWindow.active = false;
    this.phaseGhostWindow.remaining = 0;
    this.phaseGhostWindow.accum = 0;
    this.barrierVignette.active = false;
    this.barrierVignette.elapsed = 0;
    this.barrierVignette.progress = 0;
    for (let i = 0; i < SILT_DRIFT_SLOTS; i++) {
      this.siltDriftSlots[i].active = false;
      this.siltDriftSlots[i].alpha = 0;
    }
    this.siltDrift.cooldown = 0.9;
    this.siltDrift.gustRemaining = 0;
    this.siltDrift.spawnAccum = 0;
    this.siltDrift.direction = 1;
    this.siltDrift.bandCenterY = 360;
    this.siltDrift.gustCount = 0;
  }
  spawn(kind, x, y, vx, vy, maxLife, size, color, targetX = 0, targetY = 0, meta = null) {
    const p = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.prevX = x;
    p.prevY = y;
    p.vx = vx;
    p.vy = vy;
    p.targetX = targetX;
    p.targetY = targetY;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color = color;
    p.brightColor = meta?.brightColor ?? color;
    p.phase = meta?.phase ?? "cyan";
    p.frequencyHz = meta?.frequencyHz ?? 440;
    p.waveAmp = meta?.waveAmp ?? 0;
    p.waveFreq = meta?.waveFreq ?? 0;
    p.wavePhase = meta?.wavePhase ?? 0;
    p.alpha = 1;
    return p;
  }
  /**
   * Emits color-coded vapor trail particles tuned to the active phase's frequency profile.
   */
  emitPhaseVaporTrail(x, y, vx, vy, phase = "cyan", count = 1, spread = 14) {
    const profile = getPhaseVaporTrailProfile(phase);
    let last = null;
    for (let i = 0; i < count; i++) {
      const jitterX = (Math.random() - 0.5) * spread;
      const jitterY = (Math.random() - 0.5) * spread * 0.7;
      const pColor = i % 2 === 0 ? profile.primaryColor : profile.brightColor;
      const size = (profile.phase === "red" ? 3.8 : profile.phase === "amber" ? 3.3 : 2.8) + Math.random() * 1.4;
      last = this.spawn(
        "vapor_trail",
        x + jitterX,
        y + jitterY,
        vx + (Math.random() - 0.5) * 28,
        vy - (14 + Math.random() * 24),
        profile.maxLife * (0.85 + Math.random() * 0.3),
        size,
        pColor,
        0,
        0,
        {
          phase: profile.phase,
          frequencyHz: profile.frequencyHz,
          brightColor: profile.accentColor,
          waveAmp: profile.waveAmp,
          waveFreq: profile.waveFreq,
          wavePhase: (i * 1.35 + Math.random() * Math.PI * 2)
        }
      );
    }
    return last;
  }
  burst(kind, x, y, count, speedMin, speedMax, color, sizeMin = 2.5, sizeMax = 5.5, lifeMin = 0.25, lifeMax = 0.6) {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.45;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      const size = sizeMin + Math.random() * (sizeMax - sizeMin);
      this.spawn(kind, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, life, size, color);
    }
  }
  /**
   * Triggers a compact, player-centered 'elixir-burst' pop (expanding ring,
   * rotating starburst ticks, and buoyant glinted elixir droplets) whenever an
   * alembic reaches 100% purity — visually distinct from the screen-wide
   * stage-clear purification pulse.
   */
  emitElixirBurst(x, y, phase) {
    const pal = PHASE_PALETTE[phase];
    const burst = this.elixirBursts[this.burstCursor];
    this.burstCursor = (this.burstCursor + 1) % ELIXIR_BURST_SLOTS;
    burst.active = true;
    burst.x = x;
    burst.y = y;
    burst.elapsed = 0;
    burst.duration = 0.48;
    burst.progress = 0;
    burst.radius = 12;
    burst.maxRadius = ELIXIR_BURST_MAX_RADIUS;
    burst.rotation = Math.random() * Math.PI * 0.5;
    burst.phase = phase;
    burst.primary = pal.fill;
    burst.bright = pal.bright;
    burst.accent = "#FCE5A4";
    const dropletColors = [pal.bright, pal.fill, "#FFF1C7"];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.24;
      const speed = 95 + Math.random() * 115;
      const life = 0.34 + Math.random() * 0.26;
      const size = 2.6 + Math.random() * 2.6;
      const color = dropletColors[i % dropletColors.length];
      this.spawn(
        "elixir_burst",
        x + Math.cos(angle) * 8,
        y + Math.sin(angle) * 8,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 22,
        life,
        size,
        color
      );
    }
    return burst;
  }
  /**
   * Triggers a temporary, glowing ripple wave across the entire canvas background
   * when switching between red, amber, or cyan phase barriers.
   */
  emitPhaseRipple(originX, originY, phase, source = "phase_switch", worldWidth = WORLD_WIDTH, worldHeight = WORLD_HEIGHT) {
    const pal = PHASE_PALETTE[phase];
    const ripple = this.phaseRipples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % PHASE_RIPPLE_SLOTS;
    const maxCornerDist = Math.max(
      Math.hypot(originX, originY),
      Math.hypot(worldWidth - originX, originY),
      Math.hypot(originX, worldHeight - originY),
      Math.hypot(worldWidth - originX, worldHeight - originY)
    );
    ripple.active = true;
    ripple.originX = originX;
    ripple.originY = originY;
    ripple.elapsed = 0;
    ripple.duration = source === "barrier_pass" ? 0.86 : 0.96;
    ripple.progress = 0;
    ripple.radius = 20;
    ripple.innerRadius = 0;
    ripple.maxRadius = Math.max(Math.hypot(worldWidth, worldHeight), maxCornerDist * 1.06);
    ripple.phase = phase;
    ripple.primary = pal.fill;
    ripple.bright = pal.bright;
    ripple.glow = pal.glow;
    ripple.source = source;
    return ripple;
  }
  /**
   * Triggers a subtle, short-lived radial vignette flash using the active phase color
   * when the player successfully crosses an open phase barrier.
   */
  emitBarrierVignetteFlash(phase = "cyan") {
    const pal = PHASE_PALETTE[phase] ?? PHASE_PALETTE.cyan;
    const bv = this.barrierVignette;
    bv.active = true;
    bv.elapsed = 0;
    bv.duration = 0.42;
    bv.progress = 0;
    bv.phase = phase;
    bv.primary = pal.fill;
    bv.bright = pal.bright;
    bv.glow = pal.glow;
    return bv;
  }
  /**
   * Captures a lingering phase-tinted player silhouette snapshot into the fixed pool.
   */
  spawnPhaseGhostSnapshot(player, phase = "cyan", offsetX = 0, offsetY = 0, maxAge = PHASE_GHOST_DURATION, initialAge = 0) {
    if (!player) return null;
    const validPhase = PHASE_PALETTE[phase] ? phase : "cyan";
    const pal = PHASE_PALETTE[validPhase];
    const slot = this.phaseGhostSlots[this.phaseGhostCursor];
    this.phaseGhostCursor = (this.phaseGhostCursor + 1) % PHASE_GHOST_SLOTS;
    slot.active = true;
    slot.x = player.x + offsetX;
    slot.y = player.y + offsetY;
    slot.w = player.w ?? 28;
    slot.h = player.h ?? 42;
    slot.facing = player.facing ?? 1;
    slot.scaleX = player.scaleX ?? 1;
    slot.scaleY = player.scaleY ?? 1;
    slot.stridePhase = player.stridePhase ?? 0;
    slot.age = initialAge;
    slot.maxAge = maxAge;
    slot.driftVx = -(player.vx ?? 0) * 0.06;
    slot.driftVy = -14;
    slot.phase = validPhase;
    slot.color = pal.fill;
    slot.bright = pal.bright;
    const ratio = Math.max(0, 1 - initialAge / maxAge);
    slot.alpha = ratio * ratio * 0.72;
    return slot;
  }
  /**
   * Triggers a lingering trail of phase-tinted player silhouettes when shifting across
   * red, amber, and cyan phases, opening a brief follow-on trail window for motion echoes.
   */
  emitPhaseGhostTrail(player, phase = "cyan") {
    if (!player) return null;
    const validPhase = PHASE_PALETTE[phase] ? phase : "cyan";
    const vx = player.vx ?? 0;
    const vy = player.vy ?? 0;
    const trailDir = Math.abs(vx) > 24 ? -Math.sign(vx) : -(player.facing ?? 1);
    const primary = this.spawnPhaseGhostSnapshot(player, validPhase, 0, 0, PHASE_GHOST_DURATION, 0);
    this.spawnPhaseGhostSnapshot(
      player,
      validPhase,
      trailDir * 9 - vx * 0.025,
      -vy * 0.02,
      PHASE_GHOST_DURATION * 0.9,
      0.06
    );
    this.spawnPhaseGhostSnapshot(
      player,
      validPhase,
      trailDir * 18 - vx * 0.05,
      -vy * 0.04,
      PHASE_GHOST_DURATION * 0.8,
      0.12
    );
    this.phaseGhostWindow.active = true;
    this.phaseGhostWindow.remaining = PHASE_GHOST_WINDOW_DURATION;
    this.phaseGhostWindow.accum = 0;
    this.phaseGhostWindow.phase = validPhase;
    return primary;
  }
  capturePhaseGhostTrail(player, dt) {
    const win = this.phaseGhostWindow;
    if (!win.active || !player) return;
    const safeDt = Math.max(0, dt);
    win.remaining -= safeDt;
    win.accum += safeDt;
    while (win.accum >= PHASE_GHOST_EMIT_INTERVAL && win.remaining > 0) {
      win.accum -= PHASE_GHOST_EMIT_INTERVAL;
      this.spawnPhaseGhostSnapshot(player, win.phase, 0, 0, PHASE_GHOST_DURATION * 0.82, 0);
    }
    if (win.remaining <= 0) {
      win.active = false;
      win.remaining = 0;
      win.accum = 0;
    }
  }
  /**
   * Triggers a screen-wide purification shockwave and color-matched particle cascade
   * calibrated to the cleared level's phase difficulty.
   */
  emitPurificationPulse(originX, originY, difficulty, phaseDuration, worldWidth = WORLD_WIDTH, worldHeight = WORLD_HEIGHT) {
    const palette = getPurificationPalette(difficulty, phaseDuration);
    const pulse = this.purificationPulse;
    pulse.active = true;
    pulse.originX = originX;
    pulse.originY = originY;
    pulse.elapsed = 0;
    pulse.duration = 1.25 - palette.intensity * 0.15;
    pulse.progress = 0;
    pulse.radius = 0;
    pulse.secondaryRadius = 0;
    pulse.maxRadius = Math.hypot(worldWidth, worldHeight) * 1.04;
    pulse.difficulty = difficulty;
    pulse.palette = palette;
    pulse.waveEmitAccum = 0;
    const colors = [palette.primary, palette.bright, palette.accent];
    const coreCount = Math.round(32 + palette.intensity * 20);
    for (let i = 0; i < coreCount; i++) {
      const angle = Math.PI * 2 * i / coreCount + (Math.random() - 0.5) * 0.18;
      const speed = 170 + Math.random() * (240 + palette.intensity * 120);
      const life = 0.65 + Math.random() * 0.55;
      const size = 3.2 + Math.random() * 3.8;
      const color = colors[i % colors.length];
      this.spawn(
        "purification",
        originX,
        originY,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        life,
        size,
        color
      );
    }
    const cols = 10;
    const rows = 5;
    const cellW = (worldWidth - 64) / cols;
    const cellH = (worldHeight - 160) / rows;
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = 32 + (c + 0.18 + Math.random() * 0.64) * cellW;
        const sy = 88 + (r + 0.18 + Math.random() * 0.64) * cellH;
        const dx = sx - originX;
        const dy = sy - originY;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const push = 42 + palette.intensity * 55;
        const color = colors[idx % colors.length];
        idx += 1;
        this.spawn(
          "purification",
          sx,
          sy,
          dx / dist * push + (Math.random() - 0.5) * 26,
          dy / dist * push - (38 + Math.random() * 44),
          0.75 + Math.random() * 0.65,
          2.6 + Math.random() * 3.4,
          color
        );
      }
    }
    return palette;
  }
  update(dt) {
    const pulse = this.purificationPulse;
    if (pulse.active) {
      pulse.elapsed += dt;
      pulse.progress = Math.min(1, pulse.elapsed / pulse.duration);
      const eased = 1 - Math.pow(1 - pulse.progress, 2.2);
      const secondaryEased = Math.max(0, 1 - Math.pow(1 - Math.max(0, pulse.progress - 0.12) / 0.88, 2));
      pulse.radius = eased * pulse.maxRadius;
      pulse.secondaryRadius = secondaryEased * pulse.maxRadius;
      pulse.waveEmitAccum += dt;
      const emitInterval = 0.045;
      while (pulse.waveEmitAccum >= emitInterval && pulse.progress < 0.86) {
        pulse.waveEmitAccum -= emitInterval;
        const ringCount = Math.round(6 + pulse.palette.intensity * 6);
        const colors = [pulse.palette.primary, pulse.palette.bright, pulse.palette.accent];
        for (let i = 0; i < ringCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const rx = pulse.originX + Math.cos(a) * pulse.radius;
          const ry = pulse.originY + Math.sin(a) * pulse.radius;
          if (rx < -24 || rx > WORLD_WIDTH + 24 || ry < 40 || ry > WORLD_HEIGHT + 24) {
            continue;
          }
          const color = colors[i % colors.length];
          this.spawn(
            "purification",
            rx,
            ry,
            Math.cos(a) * (48 + Math.random() * 64),
            Math.sin(a) * (48 + Math.random() * 64) - 24,
            0.48 + Math.random() * 0.42,
            2.4 + Math.random() * 3.2,
            color
          );
        }
      }
      if (pulse.elapsed >= pulse.duration) {
        pulse.active = false;
      }
    }
    for (let i = 0; i < ELIXIR_BURST_SLOTS; i++) {
      const burst = this.elixirBursts[i];
      if (!burst.active) continue;
      burst.elapsed += dt;
      burst.progress = Math.min(1, burst.elapsed / burst.duration);
      const eased = 1 - Math.pow(1 - burst.progress, 2.8);
      burst.radius = 12 + eased * (burst.maxRadius - 12);
      burst.rotation += dt * 1.4;
      if (burst.elapsed >= burst.duration) {
        burst.active = false;
      }
    }
    for (let i = 0; i < PHASE_RIPPLE_SLOTS; i++) {
      const ripple = this.phaseRipples[i];
      if (!ripple.active) continue;
      ripple.elapsed += dt;
      ripple.progress = Math.min(1, ripple.elapsed / ripple.duration);
      const eased = 1 - Math.pow(1 - ripple.progress, 2.35);
      ripple.radius = 20 + eased * (ripple.maxRadius - 20);
      const innerProg = Math.max(0, (ripple.progress - 0.14) / 0.86);
      const innerEased = 1 - Math.pow(1 - innerProg, 2.05);
      ripple.innerRadius = innerEased * ripple.maxRadius * 0.9;
      if (ripple.elapsed >= ripple.duration) {
        ripple.active = false;
      }
    }
    const bv = this.barrierVignette;
    if (bv.active) {
      bv.elapsed += Math.max(0, dt);
      bv.progress = Math.min(1, bv.elapsed / bv.duration);
      if (bv.elapsed >= bv.duration) {
        bv.active = false;
      }
    }
    this.updateSiltDrift(dt);
    for (let i = 0; i < PHASE_GHOST_SLOTS; i++) {
      const g = this.phaseGhostSlots[i];
      if (!g.active) continue;
      g.age += dt;
      if (g.age >= g.maxAge) {
        g.active = false;
        g.alpha = 0;
        continue;
      }
      const remaining = 1 - g.age / g.maxAge;
      g.alpha = remaining * remaining * 0.72;
      g.x += g.driftVx * dt;
      g.y += g.driftVy * dt;
      g.driftVx *= Math.exp(-5 * dt);
    }
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.slots[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const ratio = p.life / p.maxLife;
      const age = p.maxLife - p.life;
      p.prevX = p.x;
      p.prevY = p.y;
      p.alpha = Math.min(1, ratio * 1.35);
      if (p.kind === "condense_arc") {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        p.vx += dx * 12 * dt;
        p.vy += dy * 12 * dt;
        p.vx *= 0.88;
        p.vy *= 0.88;
      } else if (p.kind === "vapor_trail") {
        const osc = Math.sin(age * p.waveFreq + p.wavePhase) * p.waveAmp;
        const buoyancy = 38 + (p.frequencyHz / 440) * 30;
        p.vy -= buoyancy * dt;
        p.vx *= Math.exp(-3.4 * dt);
        p.x += osc * dt;
        p.alpha = Math.min(0.9, Math.sin(ratio * Math.PI) * 0.95);
      } else if (p.kind === "silt") {
        p.vy += 460 * dt;
      } else if (p.kind === "spark") {
        p.vy += 280 * dt;
        p.vx *= 0.96;
      } else if (p.kind === "steam") {
        p.vy -= 36 * dt;
        p.vx *= 0.93;
        p.size += 10 * dt;
      } else if (p.kind === "smoke") {
        p.vy -= 26 * dt;
        p.vx *= 0.95;
        p.size += 18 * dt;
        p.alpha = Math.min(0.45, Math.sin(ratio * Math.PI) * 0.42);
      } else if (p.kind === "droplet") {
        p.vy += 640 * dt;
      } else if (p.kind === "elixir") {
        p.vy -= 42 * dt;
        p.vx *= 0.95;
      } else if (p.kind === "elixir_burst") {
        p.vy -= 52 * dt;
        p.vx *= 0.91;
        p.vy *= 0.94;
      } else if (p.kind === "purification") {
        p.vy -= 54 * dt;
        p.vx *= 0.96;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  /**
   * Initiates a subtle periodic flooded-delta silt-drift current crossing the background.
   */
  triggerSiltDriftGust(direction) {
    const drift = this.siltDrift;
    drift.direction = direction ?? (drift.gustCount % 2 === 0 ? 1 : -1);
    drift.gustCount += 1;
    drift.gustRemaining = 2.4 + Math.random() * 1.1;
    drift.cooldown = 4.8 + Math.random() * 2.8;
    drift.spawnAccum = 0;
    drift.bandCenterY = 210 + Math.random() * 340;
    for (let i = 0; i < 6; i++) {
      this.spawnSiltDriftMote(drift.direction, drift.bandCenterY, i * 28);
    }
  }
  spawnSiltDriftMote(direction, bandCenterY, staggerX = 0) {
    const slot = this.siltDriftSlots[this.siltDriftCursor];
    this.siltDriftCursor = (this.siltDriftCursor + 1) % SILT_DRIFT_SLOTS;
    const spreadY = (Math.random() - 0.5) * 320;
    const baseY = Math.max(106, Math.min(WORLD_HEIGHT - 64, bandCenterY + spreadY));
    const speed = 135 + Math.random() * 115;
    const entryOffset = 22 + staggerX + Math.random() * 44;
    slot.active = true;
    slot.x = direction === 1 ? -entryOffset : WORLD_WIDTH + entryOffset;
    slot.baseY = baseY;
    slot.y = baseY;
    slot.vx = direction * speed;
    slot.length = 4.5 + Math.random() * 10.5;
    slot.thickness = 1.2 + Math.random() * 1.4;
    slot.waveAmp = 5 + Math.random() * 11;
    slot.waveFreq = 0.8 + Math.random() * 1.1;
    slot.wavePhase = Math.random() * Math.PI * 2;
    slot.age = 0;
    slot.maxLife = (WORLD_WIDTH + 160) / speed + 0.8;
    slot.maxAlpha = 0.1 + Math.random() * 0.13;
    slot.alpha = 0;
    slot.color = SILT_DRIFT_COLORS[this.siltDriftCursor % SILT_DRIFT_COLORS.length];
  }
  updateSiltDrift(dt) {
    const drift = this.siltDrift;
    if (drift.gustRemaining > 0) {
      drift.gustRemaining = Math.max(0, drift.gustRemaining - dt);
      drift.spawnAccum += dt;
      const emitInterval = 0.12;
      while (drift.spawnAccum >= emitInterval) {
        drift.spawnAccum -= emitInterval;
        this.spawnSiltDriftMote(drift.direction, drift.bandCenterY);
      }
    } else {
      drift.cooldown -= dt;
      if (drift.cooldown <= 0) {
        this.triggerSiltDriftGust();
      }
    }
    for (let i = 0; i < SILT_DRIFT_SLOTS; i++) {
      const s = this.siltDriftSlots[i];
      if (!s.active) continue;
      s.age += dt;
      s.x += s.vx * dt;
      s.y = s.baseY + Math.sin(s.age * s.waveFreq + s.wavePhase) * s.waveAmp;
      const crossedRight = s.vx > 0 && s.x - s.length > WORLD_WIDTH + 36;
      const crossedLeft = s.vx < 0 && s.x + s.length < -36;
      if (s.age >= s.maxLife || crossedRight || crossedLeft) {
        s.active = false;
        s.alpha = 0;
        continue;
      }
      const edgeFadeIn = Math.max(0, Math.min(1, (s.x + 24) / 140));
      const edgeFadeOut = Math.max(0, Math.min(1, (WORLD_WIDTH + 24 - s.x) / 140));
      const lifeFade = Math.max(0, Math.min(1, (s.maxLife - s.age) / 0.8));
      s.alpha = s.maxAlpha * Math.min(edgeFadeIn, edgeFadeOut, lifeFade);
    }
  }
}
export {
  PHASE_GHOST_DURATION,
  PHASE_GHOST_SLOTS,
  ParticlePool,
  getPhaseVaporTrailProfile,
  getPurificationPalette
};
