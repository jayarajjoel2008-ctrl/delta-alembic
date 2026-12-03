import {
  DifficultyTier,
  PHASE_PALETTE,
  PhaseColor,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export type ParticleKind =
  | 'vapor'
  | 'condense_arc'
  | 'steam'
  | 'silt'
  | 'spark'
  | 'elixir'
  | 'elixir_burst'
  | 'cool_mist'
  | 'purification';

export interface PurificationPalette {
  phase: PhaseColor;
  primary: string;
  bright: string;
  accent: string;
  glow: string;
  intensity: number; // 0.35..1.0 scaled by phase difficulty
}

export interface PurificationPulseState {
  active: boolean;
  originX: number;
  originY: number;
  elapsed: number;
  duration: number;
  progress: number; // 0..1
  radius: number;
  secondaryRadius: number;
  maxRadius: number;
  difficulty: DifficultyTier;
  palette: PurificationPalette;
  waveEmitAccum: number;
}

export interface ElixirBurstState {
  active: boolean;
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  progress: number; // 0..1
  radius: number;
  maxRadius: number;
  rotation: number;
  phase: PhaseColor;
  primary: string;
  bright: string;
  accent: string;
}

export interface PhaseRippleState {
  active: boolean;
  originX: number;
  originY: number;
  elapsed: number;
  duration: number;
  progress: number; // 0..1
  radius: number;
  innerRadius: number;
  maxRadius: number;
  phase: PhaseColor;
  primary: string;
  bright: string;
  glow: string;
  source: 'barrier_pass' | 'phase_switch';
}

export interface SiltDriftSlot {
  active: boolean;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  length: number;
  thickness: number;
  waveAmp: number;
  waveFreq: number;
  wavePhase: number;
  age: number;
  maxLife: number;
  maxAlpha: number;
  alpha: number;
  color: string;
}

export interface SiltDriftState {
  cooldown: number;
  gustRemaining: number;
  spawnAccum: number;
  direction: 1 | -1;
  bandCenterY: number;
  gustCount: number;
}

export interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
}

const POOL_SIZE = 420;
const ELIXIR_BURST_SLOTS = 4;
const ELIXIR_BURST_MAX_RADIUS = 74;
const PHASE_RIPPLE_SLOTS = 3;
const SILT_DRIFT_SLOTS = 64;
const SILT_DRIFT_COLORS = ['#C4A26B', '#9E7F4F', '#7F9495', '#D6BF93'] as const;
const PURIFICATION_MAX_RADIUS = Math.hypot(WORLD_WIDTH, WORLD_HEIGHT);

/**
 * Maps a level's difficulty tier and phase cycle tempo to a color-matched
 * purification palette aligned with the aqueduct's Cyan / Amber / Red phases.
 */
export function getPurificationPalette(
  difficulty: DifficultyTier,
  phaseDuration: number
): PurificationPalette {
  const phase: PhaseColor =
    difficulty === 'Hard' ? 'red' : difficulty === 'Medium' ? 'amber' : 'cyan';
  const pal = PHASE_PALETTE[phase];
  const tempoFactor = Math.max(0.35, Math.min(1, (6.0 - phaseDuration) / 3.4));

  return {
    phase,
    primary: pal.fill,
    bright: pal.bright,
    accent: pal.text,
    glow: pal.glow,
    intensity: tempoFactor,
  };
}

export class ParticlePool {
  readonly slots: ParticleSlot[];
  readonly purificationPulse: PurificationPulseState;
  readonly elixirBursts: ElixirBurstState[];
  readonly phaseRipples: PhaseRippleState[];
  readonly siltDriftSlots: SiltDriftSlot[];
  readonly siltDrift: SiltDriftState;
  private cursor = 0;
  private burstCursor = 0;
  private rippleCursor = 0;
  private siltDriftCursor = 0;

  constructor() {
    this.slots = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      kind: 'vapor',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: '#ffffff',
      alpha: 1,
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
      difficulty: 'Starter',
      palette: getPurificationPalette('Starter', 5.5),
      waveEmitAccum: 0,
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
      phase: 'cyan' as PhaseColor,
      primary: defaultPal.fill,
      bright: defaultPal.bright,
      accent: defaultPal.text,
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
      phase: 'cyan' as PhaseColor,
      primary: defaultPal.fill,
      bright: defaultPal.bright,
      glow: defaultPal.glow,
      source: 'phase_switch' as const,
    }));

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
      color: SILT_DRIFT_COLORS[0],
    }));

    this.siltDrift = {
      cooldown: 0.9,
      gustRemaining: 0,
      spawnAccum: 0,
      direction: 1,
      bandCenterY: 360,
      gustCount: 0,
    };
  }

  clear(): void {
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

  spawn(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
    targetX = 0,
    targetY = 0
  ): void {
    const p = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.targetX = targetX;
    p.targetY = targetY;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color = color;
    p.alpha = 1;
  }

  burst(
    kind: ParticleKind,
    x: number,
    y: number,
    count: number,
    speedMin: number,
    speedMax: number,
    color: string,
    sizeMin = 2.5,
    sizeMax = 5.5,
    lifeMin = 0.25,
    lifeMax = 0.6
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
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
  emitElixirBurst(x: number, y: number, phase: PhaseColor): ElixirBurstState {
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
    burst.accent = '#FCE5A4';

    const dropletColors = [pal.bright, pal.fill, '#FFF1C7'];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.24;
      const speed = 95 + Math.random() * 115;
      const life = 0.34 + Math.random() * 0.26;
      const size = 2.6 + Math.random() * 2.6;
      const color = dropletColors[i % dropletColors.length];
      this.spawn(
        'elixir_burst',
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
  emitPhaseRipple(
    originX: number,
    originY: number,
    phase: PhaseColor,
    source: 'barrier_pass' | 'phase_switch' = 'phase_switch',
    worldWidth = WORLD_WIDTH,
    worldHeight = WORLD_HEIGHT
  ): PhaseRippleState {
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
    ripple.duration = source === 'barrier_pass' ? 0.86 : 0.96;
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
   * Triggers a screen-wide purification shockwave and color-matched particle cascade
   * calibrated to the cleared level's phase difficulty.
   */
  emitPurificationPulse(
    originX: number,
    originY: number,
    difficulty: DifficultyTier,
    phaseDuration: number,
    worldWidth = WORLD_WIDTH,
    worldHeight = WORLD_HEIGHT
  ): PurificationPalette {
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

    // 1. High-energy radial purification corona from the Crown Collector / final node
    const coreCount = Math.round(32 + palette.intensity * 20);
    for (let i = 0; i < coreCount; i++) {
      const angle = (Math.PI * 2 * i) / coreCount + (Math.random() - 0.5) * 0.18;
      const speed = 170 + Math.random() * (240 + palette.intensity * 120);
      const life = 0.65 + Math.random() * 0.55;
      const size = 3.2 + Math.random() * 3.8;
      const color = colors[i % colors.length];
      this.spawn(
        'purification',
        originX,
        originY,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        life,
        size,
        color
      );
    }

    // 2. Screen-wide distributed purification motes spanning the full aqueduct chamber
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
          'purification',
          sx,
          sy,
          (dx / dist) * push + (Math.random() - 0.5) * 26,
          (dy / dist) * push - (38 + Math.random() * 44),
          0.75 + Math.random() * 0.65,
          2.6 + Math.random() * 3.4,
          color
        );
      }
    }

    return palette;
  }

  update(dt: number): void {
    // Advance active screen-wide purification shockwave and shed wavefront motes
    const pulse = this.purificationPulse;
    if (pulse.active) {
      pulse.elapsed += dt;
      pulse.progress = Math.min(1, pulse.elapsed / pulse.duration);
      const eased = 1 - Math.pow(1 - pulse.progress, 2.2);
      const secondaryEased = Math.max(0, 1 - Math.pow(1 - Math.max(0, pulse.progress - 0.12) / 0.88, 2.0));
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
            'purification',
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

    // Advance compact player-centered elixir-burst animations
    for (let i = 0; i < ELIXIR_BURST_SLOTS; i++) {
      const burst = this.elixirBursts[i];
      if (!burst.active) continue;
      burst.elapsed += dt;
      burst.progress = Math.min(1, burst.elapsed / burst.duration);
      // Snappy ease-out expansion with subtle rotation
      const eased = 1 - Math.pow(1 - burst.progress, 2.8);
      burst.radius = 12 + eased * (burst.maxRadius - 12);
      burst.rotation += dt * 1.4;
      if (burst.elapsed >= burst.duration) {
        burst.active = false;
      }
    }

    // Advance full-canvas phase-barrier background glowing ripples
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

    // Advance periodic background flooded-delta 'silt-drift' currents
    this.updateSiltDrift(dt);

    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.slots[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      const ratio = p.life / p.maxLife;
      p.alpha = Math.min(1, ratio * 1.35);

      if (p.kind === 'condense_arc') {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        p.vx += dx * 12 * dt;
        p.vy += dy * 12 * dt;
        p.vx *= 0.88;
        p.vy *= 0.88;
      } else if (p.kind === 'silt') {
        p.vy += 460 * dt;
      } else if (p.kind === 'spark') {
        p.vy += 280 * dt;
        p.vx *= 0.96;
      } else if (p.kind === 'steam') {
        p.vy -= 36 * dt;
        p.vx *= 0.93;
        p.size += 10 * dt;
      } else if (p.kind === 'elixir') {
        p.vy -= 42 * dt;
        p.vx *= 0.95;
      } else if (p.kind === 'elixir_burst') {
        p.vy -= 52 * dt;
        p.vx *= 0.91;
        p.vy *= 0.94;
      } else if (p.kind === 'purification') {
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
  triggerSiltDriftGust(direction?: 1 | -1): void {
    const drift = this.siltDrift;
    drift.direction = direction ?? (drift.gustCount % 2 === 0 ? 1 : -1);
    drift.gustCount += 1;
    drift.gustRemaining = 2.4 + Math.random() * 1.1;
    drift.cooldown = 4.8 + Math.random() * 2.8;
    drift.spawnAccum = 0;
    drift.bandCenterY = 210 + Math.random() * 340;

    // Seed a small leading wisp cluster entering just off-screen so the wave feels cohesive
    for (let i = 0; i < 6; i++) {
      this.spawnSiltDriftMote(drift.direction, drift.bandCenterY, i * 28);
    }
  }

  private spawnSiltDriftMote(direction: 1 | -1, bandCenterY: number, staggerX = 0): void {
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
    slot.maxAlpha = 0.1 + Math.random() * 0.13; // Strictly subtle (<= 0.23) to never obscure gameplay
    slot.alpha = 0;
    slot.color = SILT_DRIFT_COLORS[this.siltDriftCursor % SILT_DRIFT_COLORS.length];
  }

  private updateSiltDrift(dt: number): void {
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

      // Smooth horizontal edge feathering + gentle lifetime fade so particles drift in and out invisibly
      const edgeFadeIn = Math.max(0, Math.min(1, (s.x + 24) / 140));
      const edgeFadeOut = Math.max(0, Math.min(1, (WORLD_WIDTH + 24 - s.x) / 140));
      const lifeFade = Math.max(0, Math.min(1, (s.maxLife - s.age) / 0.8));
      s.alpha = s.maxAlpha * Math.min(edgeFadeIn, edgeFadeOut, lifeFade);
    }
  }
}
