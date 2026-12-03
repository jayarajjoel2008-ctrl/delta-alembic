import { ChromaticAberrationMetrics, computeHeatChromaticAberration } from './chromaticAberration';
import { ParticlePool } from './particles';
import { isBarrierOpen } from './physics';
import {
  AlembicNodeState,
  CoolingCascadeConfig,
  FloodgateLockState,
  LevelConfig,
  MovingPlatformState,
  PHASE_PALETTE,
  PhaseBarrierConfig,
  PhaseColor,
  Platform,
  SimulationState,
  SteamVentState,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export interface PhaseSwitchShakeMetrics {
  active: boolean;
  energy: number;
  amplitude: number;
  duration: number;
  x: number;
  y: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Computes normalized 0..1 energy for a phase switch from cycle tempo,
 * barrier count, active phase color, flask heat, and active condensation.
 */
export function computePhaseSwitchEnergy(sim: SimulationState): number {
  const tempoEnergy = Math.max(0.2, Math.min(1, (6.0 - sim.level.phaseDuration) / 3.4));
  const barrierEnergy = Math.max(0.25, Math.min(1, sim.level.barriers.length / 4));
  const phaseWeight =
    sim.activePhase === 'red' ? 1.0 : sim.activePhase === 'amber' ? 0.72 : 0.48;
  const heatResonance = clamp01(sim.player.heat / 100);
  const condenseBoost = sim.player.condensing ? 0.15 : 0;

  return Math.max(
    0.15,
    Math.min(
      1,
      tempoEnergy * 0.42 +
        barrierEnergy * 0.28 +
        phaseWeight * 0.18 +
        heatResonance * 0.12 +
        condenseBoost
    )
  );
}

/**
 * Computes a subtle, short-lived screen shake immediately after a phase switch,
 * scaled proportionally to the energy of the switch.
 */
export function computePhaseSwitchShake(
  sim: SimulationState,
  isTitleMode = false,
  reducedMotion = false
): PhaseSwitchShakeMetrics {
  if (
    isTitleMode ||
    reducedMotion ||
    sim.outcome !== 'none' ||
    sim.elapsed < sim.level.phaseDuration ||
    sim.phaseTimer < 0
  ) {
    return { active: false, energy: 0, amplitude: 0, duration: 0, x: 0, y: 0 };
  }

  const energy = computePhaseSwitchEnergy(sim);
  const duration = 0.18 + 0.08 * energy;
  if (sim.phaseTimer >= duration) {
    return { active: false, energy, amplitude: 0, duration, x: 0, y: 0 };
  }

  const progress = sim.phaseTimer / duration;
  const envelope = (1 - progress) * (1 - progress);
  const amplitude = 0.75 + energy * 2.25;
  const t = sim.phaseTimer;
  const x = amplitude * envelope * (0.78 * Math.cos(t * 82) + 0.22 * Math.sin(t * 131));
  const y = amplitude * envelope * (0.72 * Math.sin(t * 68 + 0.55) + 0.28 * Math.cos(t * 107)) * 0.85;

  return {
    active: true,
    energy,
    amplitude,
    duration,
    x,
    y,
  };
}

export function computeViewportTransform(canvasCssWidth: number, canvasCssHeight: number): ViewportTransform {
  const safeW = Math.max(1, canvasCssWidth);
  const safeH = Math.max(1, canvasCssHeight);
  const scale = Math.min(safeW / WORLD_WIDTH, safeH / WORLD_HEIGHT);
  const offsetX = (safeW - WORLD_WIDTH * scale) / 2;
  const offsetY = (safeH - WORLD_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY, width: safeW, height: safeH };
}

// Cached offscreen static backdrop + platforms layers per level
// Split so full-canvas background ripples illuminate the vaulted aqueduct walls behind platforms
let cachedLevelIndex = -1;
let cachedBackdropCanvas: HTMLCanvasElement | null = null;
let cachedPlatformsCanvas: HTMLCanvasElement | null = null;

function ensureStaticLayers(level: LevelConfig): {
  backdrop: HTMLCanvasElement | null;
  platforms: HTMLCanvasElement | null;
} {
  if (typeof document === 'undefined') {
    return { backdrop: null, platforms: null };
  }
  if (cachedBackdropCanvas && cachedPlatformsCanvas && cachedLevelIndex === level.index) {
    return { backdrop: cachedBackdropCanvas, platforms: cachedPlatformsCanvas };
  }

  const backdrop = document.createElement('canvas');
  backdrop.width = WORLD_WIDTH;
  backdrop.height = WORLD_HEIGHT;
  const bctx = backdrop.getContext('2d');
  if (!bctx) return { backdrop: null, platforms: null };

  // Vaulted stone background inside arena
  const bgGrad = bctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bgGrad.addColorStop(0, '#0D151C');
  bgGrad.addColorStop(0.45, '#14222D');
  bgGrad.addColorStop(0.84, '#17272E');
  bgGrad.addColorStop(1, '#10181D');
  bctx.fillStyle = bgGrad;
  bctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Sunlit skylight shafts
  const shaftXs = [210, 640, 1070];
  for (let i = 0; i < shaftXs.length; i++) {
    const sx = shaftXs[i];
    const grad = bctx.createLinearGradient(sx, 0, sx + 40, 520);
    grad.addColorStop(0, 'rgba(130, 198, 212, 0.09)');
    grad.addColorStop(0.55, 'rgba(104, 166, 178, 0.03)');
    grad.addColorStop(1, 'rgba(14, 21, 27, 0)');
    bctx.fillStyle = grad;
    bctx.beginPath();
    bctx.moveTo(sx - 68, 0);
    bctx.lineTo(sx + 68, 0);
    bctx.lineTo(sx + 130, 560);
    bctx.lineTo(sx - 110, 560);
    bctx.closePath();
    bctx.fill();
  }

  // Distant colonnade arches
  bctx.fillStyle = '#182632';
  bctx.strokeStyle = 'rgba(218, 198, 160, 0.16)';
  bctx.lineWidth = 1.6;
  const archSpan = 214;
  for (let i = -1; i <= 6; i++) {
    const ax = i * archSpan + 24;
    bctx.fillRect(ax, 120, 34, 560);
    bctx.beginPath();
    bctx.moveTo(ax, 130);
    bctx.lineTo(ax + archSpan, 130);
    bctx.lineTo(ax + archSpan, 240);
    bctx.arc(ax + archSpan / 2 + 17, 240, archSpan / 2 - 17, 0, Math.PI, true);
    bctx.closePath();
    bctx.fill();
    bctx.stroke();
  }

  // Top aqueduct cornice
  bctx.fillStyle = '#17222B';
  bctx.fillRect(0, 0, WORLD_WIDTH, 74);
  bctx.fillStyle = '#2B3A46';
  bctx.fillRect(0, 70, WORLD_WIDTH, 4);

  // Separate static platforms & piers layer drawn on top of background ripples
  const platforms = document.createElement('canvas');
  platforms.width = WORLD_WIDTH;
  platforms.height = WORLD_HEIGHT;
  const pctx = platforms.getContext('2d');
  if (pctx) {
    for (const plat of level.platforms) {
      drawPlatform(pctx, plat);
    }
  }

  cachedLevelIndex = level.index;
  cachedBackdropCanvas = backdrop;
  cachedPlatformsCanvas = platforms;
  return { backdrop, platforms };
}

export function drawPhaseGlyph(
  ctx: CanvasRenderingContext2D,
  phase: PhaseColor,
  cx: number,
  cy: number,
  r: number,
  strokeColor: string,
  fillColor?: string
): void {
  ctx.beginPath();
  if (phase === 'red') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy + r * 0.78);
    ctx.lineTo(cx - r * 0.92, cy + r * 0.78);
    ctx.closePath();
  } else if (phase === 'amber') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  }
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function spawnAmbientParticles(sim: SimulationState, particles: ParticlePool, dt: number): void {
  for (const node of sim.alembics) {
    const pal = PHASE_PALETTE[node.phase];
    const rate = node.activeCondense ? 24 : node.isolated ? 5 : 10;
    if (Math.random() < rate * dt) {
      const px = node.x + (Math.random() - 0.5) * 34;
      const py = node.baseY - 26 - Math.random() * 20;
      particles.spawn(
        'vapor',
        px,
        py,
        (Math.random() - 0.5) * 14,
        -48 - Math.random() * 44,
        0.9 + Math.random() * 0.5,
        3 + Math.random() * 3.5,
        node.isolated ? pal.bright : pal.fill
      );
    }

    if (node.activeCondense && Math.random() < 30 * dt) {
      const p = sim.player;
      const startX = p.x + p.w / 2 + p.facing * 12;
      const startY = p.y + p.h * 0.44;
      particles.spawn(
        'condense_arc',
        startX + (Math.random() - 0.5) * 16,
        startY + (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 90,
        -60 + (Math.random() - 0.5) * 90,
        0.38,
        3.5,
        node.inPhaseMatch ? pal.bright : '#FFB169',
        node.x,
        node.baseY - 46
      );
    }
  }

  for (const c of sim.level.cascades) {
    if (Math.random() < 12 * dt) {
      particles.spawn(
        'cool_mist',
        c.x + Math.random() * c.w,
        c.y + Math.random() * 14,
        (Math.random() - 0.5) * 10,
        140 + Math.random() * 75,
        0.55 + Math.random() * 0.25,
        2.5 + Math.random() * 2,
        '#A6F4FF'
      );
    }
  }

  for (const lock of sim.floodgates) {
    if (lock.state === 'telegraph' && Math.random() < 16 * dt) {
      particles.spawn(
        'silt',
        lock.x + Math.random() * lock.w,
        lock.y + (lock.kind === 'vertical' ? 14 : Math.random() * lock.h),
        (Math.random() - 0.5) * 45,
        -25 + Math.random() * 35,
        0.42,
        3.2,
        '#C59B58'
      );
    } else if (lock.state === 'surge' && Math.random() < 24 * dt) {
      const sx =
        lock.kind === 'vertical'
          ? lock.x + Math.random() * lock.w
          : lock.x + lock.w * lock.extension;
      const sy =
        lock.kind === 'vertical'
          ? lock.y + lock.h * lock.extension
          : lock.y + Math.random() * lock.h;
      particles.spawn(
        'silt',
        sx,
        sy,
        (Math.random() - 0.5) * 120,
        -60 - Math.random() * 65,
        0.48,
        3.8,
        '#9A723B'
      );
    }
  }

  for (const vent of sim.steamVents) {
    if (vent.state === 'telegraph' && Math.random() < 14 * dt) {
      particles.spawn(
        'steam',
        vent.x + 6 + Math.random() * (vent.w - 12),
        vent.baseY - 4,
        (Math.random() - 0.5) * 18,
        -55 - Math.random() * 45,
        0.38,
        3,
        '#FFD08A'
      );
    } else if (vent.state === 'erupt' && Math.random() < 34 * dt) {
      particles.spawn(
        'steam',
        vent.x + 5 + Math.random() * (vent.w - 10),
        vent.baseY - Math.random() * (vent.h * 0.45),
        (Math.random() - 0.5) * 26,
        -190 - Math.random() * 110,
        0.44,
        4 + Math.random() * 2.5,
        Math.random() < 0.45 ? '#FF9259' : '#FFEAD0'
      );
    }
  }

  if (sim.player.heat > 68 && Math.random() < (sim.player.heat - 60) * 0.45 * dt) {
    particles.spawn(
      'steam',
      sim.player.x + sim.player.w / 2 - sim.player.facing * 9,
      sim.player.y + 10,
      (Math.random() - 0.5) * 28,
      -42 - Math.random() * 35,
      0.45,
      3.5,
      sim.player.heat > 85 ? '#FF7961' : '#FFE0A3'
    );
  }
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  particles: ParticlePool,
  vp: ViewportTransform,
  isTitleMode: boolean,
  chromaticAberration?: ChromaticAberrationMetrics,
  reducedMotion = false
): void {
  const { width, height, scale, offsetX, offsetY } = vp;

  ctx.save();
  // 1. Solid basalt surround outside 16:9 playfield + synchronized viewport ripple glow
  ctx.fillStyle = '#0D151C';
  ctx.fillRect(0, 0, width, height);
  drawViewportPhaseRippleAmbient(ctx, particles, vp);

  // Subtle camera shake (quadratic trauma + short-lived phase-switch tremor)
  const shakeMag = sim.shakeTrauma * sim.shakeTrauma * 12;
  const traumaX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
  const traumaY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
  const phaseShake = computePhaseSwitchShake(sim, isTitleMode, reducedMotion);
  const shakeX = traumaX + phaseShake.x;
  const shakeY = traumaY + phaseShake.y;

  ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
  ctx.scale(scale, scale);

  // 2. Blit pre-rendered static aqueduct vault backdrop
  const { backdrop, platforms } = ensureStaticLayers(sim.level);
  if (backdrop) {
    ctx.drawImage(backdrop, 0, 0);
  }

  // 2b. Full-canvas glowing background ripple on phase-barrier transitions (red / amber / cyan)
  drawPhaseBackgroundRipples(ctx, particles);

  // Dynamic background braided canal flow + phase resonance cornice trim
  drawDynamicBackdropAccents(ctx, sim);

  // 2c. Subtle periodic flooded-delta 'silt-drift' particles drifting behind platforms
  drawBackgroundSiltDrift(ctx, particles);

  // 2d. Static cut-limestone platforms & masonry piers layered above background effects
  if (platforms) {
    ctx.drawImage(platforms, 0, 0);
  }

  // 3. Confluent-canal pipe network & Crown Collector Arch
  drawConfluentPipesAndCollector(ctx, sim);

  // 4. Cooling canal cascades
  for (const cascade of sim.level.cascades) {
    drawCoolingCascade(ctx, cascade, sim.waterTime);
  }

  // 5. Subtle masonry stencils
  if (!isTitleMode && sim.level.hints.length > 0) {
    drawDiegeticHints(ctx, sim);
  }

  // 5b. Moving Sluice Barges (guide tracks + sliding brass gondolas)
  for (const mp of sim.movingPlatforms) {
    drawMovingPlatform(ctx, mp);
  }

  // 5c. Pressurized Thermal Steam Vents
  for (const vent of sim.steamVents) {
    drawSteamVent(ctx, vent, sim.waterTime);
  }

  // 6. Alembic Array Nodes
  for (const node of sim.alembics) {
    drawAlembicNode(ctx, node, sim.activePhase, sim.waterTime);
  }

  // 7. Color-coded Phase Barriers
  for (const bar of sim.level.barriers) {
    drawPhaseBarrier(ctx, bar, sim.activePhase, sim.phaseWarning, sim.waterTime);
  }

  // 8. Silted Floodgate Locks
  for (const lock of sim.floodgates) {
    drawFloodgateLock(ctx, lock, sim.waterTime);
  }

  // 9. Alchemist Courier & Condense Beam
  drawPlayer(ctx, sim, isTitleMode);

  // 10. Pooled particles, player elixir-bursts & stage-clear screen-wide purification pulse
  drawElixirBursts(ctx, particles);
  drawParticles(ctx, particles);
  if (particles.purificationPulse.active) {
    drawPurificationPulse(ctx, particles);
  }

  // 11. Churning Silt Basin water (with dynamic Rising Silt Tide crest)
  drawSiltBasin(
    ctx,
    sim.currentWaterY,
    sim.level.siltWaterY,
    sim.level.siltTideAmplitude ?? 0,
    sim.waterTime
  );

  // 12. Subtle peripheral critical heat / low integrity border glow during play
  if (!isTitleMode && (sim.player.heat > 74 || sim.player.integrity === 1)) {
    drawCriticalVignette(ctx, sim);
  }

  // 13. Subtle optical screen-edge chromatic aberration warning when heat exceeds 90%
  const aberration =
    chromaticAberration ??
    computeHeatChromaticAberration(
      sim.player.heat,
      sim.waterTime,
      isTitleMode ? 'title' : 'playing',
      false
    );
  if (!isTitleMode && aberration.active) {
    drawHeatChromaticAberration(ctx, aberration);
  }

  ctx.restore();
}

function drawDynamicBackdropAccents(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  const t = sim.waterTime;
  const activePal = PHASE_PALETTE[sim.activePhase];

  ctx.save();
  // Animated braided water stream behind aqueduct piers
  ctx.strokeStyle = 'rgba(54, 132, 148, 0.14)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 444);
  ctx.bezierCurveTo(310, 416, 480, 482, 640, 456);
  ctx.bezierCurveTo(840, 424, 1020, 478, 1280, 446);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 215, 224, 0.14)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 24]);
  ctx.lineDashOffset = -t * 36;
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle cornice phase trim
  ctx.fillStyle = activePal.fill;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 72, WORLD_WIDTH, 2);
  ctx.restore();
}

function drawViewportPhaseRippleAmbient(
  ctx: CanvasRenderingContext2D,
  particles: ParticlePool,
  vp: ViewportTransform
): void {
  const ripples = particles.phaseRipples;
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;
    const envelope =
      r.progress < 0.16 ? r.progress / 0.16 : Math.max(0, 1 - (r.progress - 0.16) / 0.84);
    const sx = vp.offsetX + r.originX * vp.scale;
    const sy = vp.offsetY + r.originY * vp.scale;
    const sr = Math.max(32, r.radius * vp.scale);

    ctx.save();
    const grad = ctx.createRadialGradient(sx, sy, Math.max(0, sr - 140 * vp.scale), sx, sy, sr + 80 * vp.scale);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.55, r.primary);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = envelope * 0.18;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.restore();
  }
}

function drawPhaseBackgroundRipples(
  ctx: CanvasRenderingContext2D,
  particles: ParticlePool
): void {
  const ripples = particles.phaseRipples;
  let hasActive = false;
  for (let i = 0; i < ripples.length; i++) {
    if (ripples[i].active) {
      hasActive = true;
      break;
    }
  }
  if (!hasActive) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.clip();

  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;

    const fade = Math.max(0, 1 - r.progress);
    const envelope =
      r.progress < 0.14 ? r.progress / 0.14 : Math.max(0, 1 - (r.progress - 0.14) / 0.86);
    const boost = r.source === 'barrier_pass' ? 1.15 : 1.0;

    // 1. Soft full-canvas phase tint illumination sweeping across vaulted stone walls
    const washGrad = ctx.createRadialGradient(
      r.originX,
      r.originY,
      0,
      r.originX,
      r.originY,
      Math.max(120, r.radius * 1.12)
    );
    washGrad.addColorStop(0, r.primary);
    washGrad.addColorStop(0.68, r.primary);
    washGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = Math.min(0.26, envelope * 0.17 * boost);
    ctx.fillStyle = washGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 2. Luminous expanding glowing wave band across the entire background
    const bandHalfW = 108 + r.progress * 44;
    const innerEdge = Math.max(0, r.radius - bandHalfW);
    const outerEdge = r.radius + bandHalfW * 0.65;
    const waveGrad = ctx.createRadialGradient(
      r.originX,
      r.originY,
      innerEdge,
      r.originX,
      r.originY,
      outerEdge
    );
    waveGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    waveGrad.addColorStop(0.45, r.primary);
    waveGrad.addColorStop(0.68, r.bright);
    waveGrad.addColorStop(0.84, r.primary);
    waveGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = Math.min(0.46, fade * 0.36 * boost);
    ctx.fillStyle = waveGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 3. Crisp glowing leading ripple crest ring
    ctx.beginPath();
    ctx.arc(r.originX, r.originY, r.radius, 0, Math.PI * 2);
    ctx.strokeStyle = r.bright;
    ctx.globalAlpha = Math.min(0.82, fade * 0.72 * boost);
    ctx.lineWidth = 2.5 + fade * 2.5;
    ctx.stroke();

    // 4. Secondary trailing harmonic echo ripple
    if (r.innerRadius > 16) {
      const echoBand = 58 + r.progress * 24;
      const echoGrad = ctx.createRadialGradient(
        r.originX,
        r.originY,
        Math.max(0, r.innerRadius - echoBand),
        r.originX,
        r.originY,
        r.innerRadius + echoBand * 0.55
      );
      echoGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      echoGrad.addColorStop(0.58, r.primary);
      echoGrad.addColorStop(0.76, r.bright);
      echoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = Math.min(0.32, fade * 0.24 * boost);
      ctx.fillStyle = echoGrad;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      ctx.beginPath();
      ctx.arc(r.originX, r.originY, r.innerRadius, 0, Math.PI * 2);
      ctx.strokeStyle = r.bright;
      ctx.globalAlpha = Math.min(0.55, fade * 0.44 * boost);
      ctx.lineWidth = 1.6 + fade * 1.4;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBackgroundSiltDrift(
  ctx: CanvasRenderingContext2D,
  particles: ParticlePool
): void {
  const slots = particles.siltDriftSlots;
  let hasActive = false;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].active && slots[i].alpha > 0.004) {
      hasActive = true;
      break;
    }
  }
  if (!hasActive) return;

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s.active || s.alpha <= 0.004) continue;

    const dir = s.vx >= 0 ? 1 : -1;
    const tailX = s.x - dir * s.length;
    const tailY = s.y - Math.cos(s.age * s.waveFreq + s.wavePhase) * s.waveAmp * 0.08;

    // Soft elongated sediment filament
    ctx.globalAlpha = s.alpha * 0.65;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.thickness;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();

    // Subtle suspended silt grain head
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.thickness * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawConfluentPipesAndCollector(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  const { x: cx, y: cy } = sim.level.collectorArch;
  const t = sim.waterTime;

  ctx.save();
  for (const node of sim.alembics) {
    const pal = PHASE_PALETTE[node.phase];
    const startX = node.x;
    const startY = node.baseY - 62;
    const midY = Math.min(startY - 70, (startY + node.pipeTargetY) / 2);

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(startX, midY, node.pipeTargetX, midY, node.pipeTargetX, node.pipeTargetY);

    ctx.strokeStyle = '#334149';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = node.isolated ? pal.fill : '#1B252C';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    if (node.isolated) {
      ctx.strokeStyle = pal.bright;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = t * 55;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  const boxW = Math.max(128, sim.alembics.length * 32 + 36);
  const boxH = 38;
  ctx.fillStyle = '#1D2933';
  ctx.strokeStyle = '#9B7D4C';
  ctx.lineWidth = 2;
  roundRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C9A96E';
  ctx.beginPath();
  ctx.arc(cx - boxW / 2 + 9, cy, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + boxW / 2 - 9, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();

  const spacing = 28;
  const startSocketX = cx - ((sim.alembics.length - 1) * spacing) / 2;
  sim.alembics.forEach((node, idx) => {
    const sx = startSocketX + idx * spacing;
    const pal = PHASE_PALETTE[node.phase];
    ctx.beginPath();
    ctx.arc(sx, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = node.isolated ? pal.fill : '#10181F';
    ctx.fill();
    ctx.strokeStyle = node.isolated ? pal.bright : '#5C6C77';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawPhaseGlyph(ctx, node.phase, sx, cy, 4.5, node.isolated ? '#0E151B' : pal.fill);
  });

  ctx.restore();
}

function drawCoolingCascade(
  ctx: CanvasRenderingContext2D,
  c: CoolingCascadeConfig,
  t: number
): void {
  ctx.save();
  ctx.fillStyle = '#4B5B66';
  ctx.strokeStyle = '#798C96';
  ctx.lineWidth = 1.5;
  ctx.fillRect(c.x - 4, c.y - 10, c.w + 8, 12);
  ctx.strokeRect(c.x - 4, c.y - 10, c.w + 8, 12);

  ctx.fillStyle = 'rgba(98, 222, 238, 0.17)';
  ctx.fillRect(c.x, c.y, c.w, c.h);

  ctx.strokeStyle = 'rgba(202, 250, 255, 0.44)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([14, 16]);
  ctx.lineDashOffset = -t * 140;
  for (let i = 1; i <= 3; i++) {
    const lx = c.x + (c.w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(lx, c.y + 2);
    ctx.lineTo(lx, c.y + c.h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawDiegeticHints(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  ctx.save();
  ctx.textAlign = 'center';
  for (const hint of sim.level.hints) {
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(229, 217, 193, 0.78)';
    ctx.fillText(hint.text, hint.x, hint.y);
    if (hint.subtext) {
      ctx.font = '500 10px "Manrope", sans-serif';
      ctx.fillStyle = 'rgba(162, 189, 200, 0.68)';
      ctx.fillText(hint.subtext, hint.x, hint.y + 15);
    }
  }
  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
  ctx.save();

  if (p.oneWay) {
    ctx.fillStyle = '#3B4852';
    roundRectPath(ctx, p.x, p.y, p.w, p.h, 4);
    ctx.fill();

    ctx.fillStyle = '#9D8C71';
    ctx.fillRect(p.x + 2, p.y, p.w - 4, 5);

    ctx.strokeStyle = '#6A5B44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y + p.h);
    ctx.lineTo(p.x + 12, p.y + p.h + 10);
    ctx.moveTo(p.x + p.w - 12, p.y + p.h);
    ctx.lineTo(p.x + p.w - 12, p.y + p.h + 10);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.style === 'plinth' || p.style === 'arch') {
    ctx.fillStyle = '#1B252E';
    ctx.fillRect(p.x + 14, p.y + p.h, 24, WORLD_HEIGHT - (p.y + p.h));
    ctx.fillRect(p.x + p.w - 38, p.y + p.h, 24, WORLD_HEIGHT - (p.y + p.h));
    ctx.strokeStyle = 'rgba(176, 158, 126, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h + 44, Math.max(18, p.w / 2 - 38), Math.PI, 0);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  grad.addColorStop(0, '#5B676E');
  grad.addColorStop(0.25, '#3E4B54');
  grad.addColorStop(1, '#26313A');
  ctx.fillStyle = grad;
  roundRectPath(ctx, p.x, p.y, p.w, p.h, 4);
  ctx.fill();

  ctx.fillStyle = '#B8A688';
  ctx.fillRect(p.x + 2, p.y, p.w - 4, 6);
  ctx.fillStyle = '#DDD0B7';
  ctx.fillRect(p.x + 4, p.y, p.w - 8, 2);

  ctx.strokeStyle = 'rgba(14, 21, 27, 0.45)';
  ctx.lineWidth = 1.5;
  for (let bx = p.x + 44; bx < p.x + p.w - 20; bx += 44) {
    ctx.beginPath();
    ctx.moveTo(bx, p.y + 6);
    ctx.lineTo(bx, p.y + p.h - 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#AE8B53';
  ctx.fillRect(p.x + 6, p.y + 12, 4, 4);
  ctx.fillRect(p.x + p.w - 10, p.y + 12, 4, 4);

  ctx.restore();
}

function drawAlembicNode(
  ctx: CanvasRenderingContext2D,
  node: AlembicNodeState,
  activePhase: PhaseColor,
  t: number
): void {
  const pal = PHASE_PALETTE[node.phase];
  const matched = node.phase === activePhase;
  const cx = node.x;
  const baseY = node.baseY;
  const bulbY = baseY - 46;

  ctx.save();

  if (!node.isolated) {
    ctx.fillStyle = matched ? pal.glow : 'rgba(180, 198, 206, 0.08)';
    ctx.globalAlpha = matched ? 0.45 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 12);
    ctx.lineTo(cx + 24, baseY - 12);
    ctx.lineTo(cx + 38, baseY - node.plumeHeight);
    ctx.lineTo(cx - 38, baseY - node.plumeHeight);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (matched && !node.isolated) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 5);
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = 0.38 * pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, bulbY, 31 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Brass pedestal base
  ctx.fillStyle = '#8F6F3E';
  ctx.strokeStyle = '#D1B174';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 24, baseY);
  ctx.lineTo(cx - 16, baseY - 18);
  ctx.lineTo(cx + 16, baseY - 18);
  ctx.lineTo(cx + 24, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Copper condensing coils
  ctx.strokeStyle = '#C98C4B';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const cy = baseY - 22 - i * 8;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.quadraticCurveTo(cx, cy - 4, cx + 14, cy);
    ctx.stroke();
  }

  // Blown-glass alembic bulb
  const bulbR = 19;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, bulbY, bulbR, 0, Math.PI * 2);
  ctx.fillStyle = '#121E26';
  ctx.fill();
  ctx.clip();

  const fillRatio = node.isolated ? 1 : node.purity / 100;
  if (fillRatio > 0.01) {
    const liquidTop = bulbY + bulbR - fillRatio * (bulbR * 2);
    ctx.fillStyle = node.isolated ? pal.bright : pal.fill;
    ctx.fillRect(cx - bulbR, liquidTop, bulbR * 2, bulbR * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(cx - bulbR, liquidTop, bulbR * 2, 2.5);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, bulbY, bulbR, 0, Math.PI * 2);
  ctx.strokeStyle = node.isolated ? pal.bright : matched ? pal.fill : '#7B8E9B';
  ctx.lineWidth = node.activeCondense ? 3 : 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx - 6, bulbY - 6, 4.5, Math.PI * 1.1, Math.PI * 1.65);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Phase glyph crest above bulb
  const crestY = bulbY - 30;
  ctx.fillStyle = '#19242E';
  ctx.strokeStyle = node.isolated ? pal.bright : pal.fill;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, crestY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (node.isolated) {
    ctx.strokeStyle = pal.bright;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 5, crestY);
    ctx.lineTo(cx - 1.5, crestY + 4);
    ctx.lineTo(cx + 5.5, crestY - 4);
    ctx.stroke();
  } else {
    drawPhaseGlyph(ctx, node.phase, cx, crestY, 5.5, pal.bright, pal.fill);
  }

  // Volatile decaying alembic pressure collar & pulsing amber chevron marks
  if (node.decayRate > 0 && !node.isolated) {
    const blink = 0.55 + 0.45 * Math.sin(t * 9);
    ctx.strokeStyle = `rgba(255, 168, 76, ${blink})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, bulbY - 4);
    ctx.lineTo(cx - 29, bulbY);
    ctx.lineTo(cx - 24, bulbY + 4);
    ctx.moveTo(cx + 24, bulbY - 4);
    ctx.lineTo(cx + 29, bulbY);
    ctx.lineTo(cx + 24, bulbY + 4);
    ctx.stroke();
  }

  // Circular purity progress arc
  if (!node.isolated && node.purity > 0.5) {
    const startA = -Math.PI / 2;
    const endA = startA + (node.purity / 100) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(14, 21, 27, 0.65)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + 7, startA, endA);
    ctx.strokeStyle = node.inPhaseMatch ? pal.bright : '#FFB169';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  if (node.isolateFlash > 0) {
    const expand = (1 - node.isolateFlash) * 48;
    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + expand, 0, Math.PI * 2);
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = node.isolateFlash;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();
}

function drawPhaseBarrier(
  ctx: CanvasRenderingContext2D,
  bar: PhaseBarrierConfig,
  activePhase: PhaseColor,
  phaseWarning: boolean,
  t: number
): void {
  const pal = PHASE_PALETTE[bar.phase];
  const open = isBarrierOpen(bar, activePhase);

  ctx.save();

  ctx.fillStyle = '#534532';
  ctx.strokeStyle = '#C9A56B';
  ctx.lineWidth = 1.5;
  ctx.fillRect(bar.x - 4, bar.y - 6, bar.w + 8, 10);
  ctx.strokeRect(bar.x - 4, bar.y - 6, bar.w + 8, 10);
  ctx.fillRect(bar.x - 4, bar.y + bar.h - 4, bar.w + 8, 10);
  ctx.strokeRect(bar.x - 4, bar.y + bar.h - 4, bar.w + 8, 10);

  if (open) {
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(bar.x + bar.w / 2, bar.y + 4);
    ctx.lineTo(bar.x + bar.w / 2, bar.y + bar.h - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.55;
    drawPhaseGlyph(ctx, bar.phase, bar.x + bar.w / 2, bar.y + bar.h / 2, 5.5, pal.bright);
  } else {
    const flicker = phaseWarning ? 0.65 + 0.35 * Math.sin(t * 26) : 0.92;
    ctx.globalAlpha = flicker;

    ctx.fillStyle = pal.glow;
    ctx.fillRect(bar.x - 5, bar.y + 4, bar.w + 10, bar.h - 8);

    ctx.fillStyle = pal.fill;
    ctx.fillRect(bar.x + 2, bar.y + 4, bar.w - 4, bar.h - 8);

    ctx.fillStyle = pal.bright;
    ctx.fillRect(bar.x + bar.w / 2 - 2, bar.y + 4, 4, bar.h - 8);

    const cx = bar.x + bar.w / 2;
    const midY = bar.y + bar.h / 2;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#111A22';
    ctx.beginPath();
    ctx.arc(cx, midY, 10, 0, Math.PI * 2);
    ctx.fill();
    drawPhaseGlyph(ctx, bar.phase, cx, midY, 5.8, pal.bright, pal.fill);
  }

  ctx.restore();
}

function drawFloodgateLock(
  ctx: CanvasRenderingContext2D,
  lock: FloodgateLockState,
  t: number
): void {
  ctx.save();

  if (lock.state === 'telegraph' || lock.state === 'surge') {
    const pulse = lock.state === 'telegraph' ? 0.24 + 0.2 * Math.sin(t * 22) : 0.22;
    ctx.fillStyle = `rgba(214, 146, 54, ${pulse})`;
    ctx.fillRect(lock.x, lock.y, lock.w, lock.h);

    ctx.strokeStyle = lock.state === 'telegraph' ? '#F0B34E' : '#C97F2E';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(lock.x + 1, lock.y + 1, lock.w - 2, lock.h - 2);
    ctx.setLineDash([]);
  }

  if (lock.kind === 'vertical') {
    const jitter = lock.state === 'telegraph' ? (Math.random() - 0.5) * 4 : 0;
    ctx.fillStyle = '#333C42';
    ctx.strokeStyle = '#6A757D';
    ctx.lineWidth = 2;
    ctx.fillRect(lock.x - 4, lock.y - 16, lock.w + 8, 18);
    ctx.strokeRect(lock.x - 4, lock.y - 16, lock.w + 8, 18);

    ctx.fillStyle = lock.state === 'telegraph' ? '#F2B144' : '#7E6440';
    ctx.fillRect(lock.x + 4, lock.y - 6, lock.w - 8, 4);

    const gateH = Math.max(8, lock.h * lock.extension);
    if (lock.extension > 0.02) {
      ctx.fillStyle = '#735329';
      ctx.fillRect(lock.x + 6 + jitter, lock.y, lock.w - 12, gateH);
      ctx.fillStyle = '#99723C';
      ctx.fillRect(lock.x + lock.w * 0.35 + jitter, lock.y, lock.w * 0.3, gateH);

      ctx.fillStyle = '#404A52';
      ctx.strokeStyle = '#9E855C';
      ctx.lineWidth = 2;
      ctx.fillRect(lock.x + 2 + jitter, lock.y + gateH - 18, lock.w - 4, 18);
      ctx.strokeRect(lock.x + 2 + jitter, lock.y + gateH - 18, lock.w - 4, 18);
    }
  } else {
    const jitter = lock.state === 'telegraph' ? (Math.random() - 0.5) * 4 : 0;

    ctx.fillStyle = '#333C42';
    ctx.strokeStyle = '#6A757D';
    ctx.lineWidth = 2;
    ctx.fillRect(lock.x - 14, lock.y - 2, 16, lock.h + 4);
    ctx.strokeRect(lock.x - 14, lock.y - 2, 16, lock.h + 4);

    if (lock.state === 'telegraph') {
      ctx.strokeStyle = '#F2B144';
      ctx.lineWidth = 2.5;
      for (let ax = lock.x + 36; ax < lock.x + lock.w - 24; ax += 64) {
        const ay = lock.y + lock.h / 2;
        ctx.beginPath();
        ctx.moveTo(ax - 10, ay - 9);
        ctx.lineTo(ax + 4, ay);
        ctx.lineTo(ax - 10, ay + 9);
        ctx.stroke();
      }
    }

    if (lock.extension > 0.02) {
      const surgeW = Math.max(12, lock.w * lock.extension);
      ctx.fillStyle = '#7A572B';
      ctx.fillRect(lock.x, lock.y + 6 + jitter, surgeW, lock.h - 10);
      ctx.fillStyle = '#A67F44';
      ctx.fillRect(lock.x, lock.y + 8 + jitter, surgeW, 12);

      ctx.fillStyle = '#D9B67A';
      ctx.fillRect(lock.x + surgeW - 8, lock.y + 6 + jitter, 8, lock.h - 10);
    }
  }

  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  isTitleMode: boolean
): void {
  const p = sim.player;
  const cx = p.x + p.w / 2;
  const bottomY = p.y + p.h;

  if (!isTitleMode && p.condensing) {
    const targetNode = sim.alembics.find((a) => a.id === p.condenseTargetId);
    const pal = targetNode ? PHASE_PALETTE[targetNode.phase] : PHASE_PALETTE[sim.activePhase];
    const nozzleX = cx + p.facing * 13;
    const nozzleY = p.y + 20;
    const tx = targetNode ? targetNode.x : p.aimX;
    const ty = targetNode ? targetNode.baseY - 46 : p.aimY;

    ctx.save();
    const ctrlX = (nozzleX + tx) / 2;
    const ctrlY = Math.min(nozzleY, ty) - 24 + Math.sin(sim.waterTime * 18) * 6;

    ctx.strokeStyle = targetNode
      ? targetNode.inPhaseMatch
        ? pal.glow
        : 'rgba(255, 145, 77, 0.35)'
      : 'rgba(132, 238, 250, 0.2)';
    ctx.lineWidth = targetNode ? 11 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(nozzleX, nozzleY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
    ctx.stroke();

    ctx.strokeStyle = targetNode
      ? targetNode.inPhaseMatch
        ? pal.bright
        : '#FFB06B'
      : '#A4E9F5';
    ctx.lineWidth = targetNode ? 3.5 : 2;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -sim.waterTime * 110;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 && p.hitFlashTimer <= 0) {
    return;
  }

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(p.scaleX, p.scaleY);

  if (p.grounded) {
    ctx.fillStyle = 'rgba(6, 10, 14, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const stride = p.grounded && Math.abs(p.vx) > 20 ? Math.sin(p.stridePhase) * 4.5 : 0;
  const hitWhite = p.hitFlashTimer > 0;

  // Back-mounted Glass Condenser Flask
  const flaskX = -p.facing * 12;
  const flaskY = -24;
  ctx.fillStyle = '#142029';
  ctx.strokeStyle = '#C9A463';
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, flaskX - 6, flaskY - 10, 12, 20, 4);
  ctx.fill();
  ctx.stroke();

  const heatRatio = Math.min(1, p.heat / 100);
  const heatColor = p.heat > 80 ? '#FF574A' : p.heat > 50 ? '#F2A33B' : '#35C8DB';
  if (heatRatio > 0.04) {
    const fh = 16 * heatRatio;
    ctx.fillStyle = heatColor;
    ctx.fillRect(flaskX - 4, flaskY + 8 - fh, 8, fh);
  }

  // Boots
  ctx.fillStyle = hitWhite ? '#FFFFFF' : '#2E2620';
  ctx.fillRect(-9 + stride, -7, 7, 7);
  ctx.fillRect(2 - stride, -7, 7, 7);

  // Cloak body
  ctx.fillStyle = hitWhite ? '#FFFFFF' : '#283D4D';
  ctx.strokeStyle = hitWhite ? '#FFFFFF' : '#B8975E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(12, -6);
  ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hood & Head
  ctx.fillStyle = hitWhite ? '#FFFFFF' : '#1E2F3C';
  ctx.beginPath();
  ctx.arc(0, -33, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Alchemist Visor Goggles
  ctx.fillStyle = hitWhite ? '#FFFFFF' : '#F4D484';
  ctx.fillRect(p.facing > 0 ? 1 : -8, -36, 7, 4.5);

  // Brass Condenser Nozzle
  ctx.strokeStyle = '#D6B26D';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.facing * 4, -20);
  ctx.lineTo(p.facing * 15, -22);
  ctx.stroke();

  if (p.ventFlashTimer > 0) {
    ctx.strokeStyle = 'rgba(205, 248, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -22, 18 + (0.28 - p.ventFlashTimer) * 75, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  if (!isTitleMode && p.heat > 64) {
    ctx.save();
    const arcR = 29;
    const ratio = (p.heat - 64) / 36;
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h / 2, arcR, -Math.PI * 0.8, -Math.PI * 0.8 + Math.PI * 0.6 * ratio);
    ctx.strokeStyle = p.heat > 84 ? '#FF594D' : '#F2A93E';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: ParticlePool): void {
  ctx.save();
  for (let i = 0; i < particles.slots.length; i++) {
    const p = particles.slots[i];
    if (!p.active) continue;

    const alpha = Math.max(0, Math.min(1, p.alpha));
    if (p.kind === 'purification') {
      const r = Math.max(1.5, p.size);
      // Soft outer aura
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp 4-point purification mote core
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 1.35);
      ctx.lineTo(p.x + r * 0.9, p.y);
      ctx.lineTo(p.x, p.y + r * 1.35);
      ctx.lineTo(p.x - r * 0.9, p.y);
      ctx.closePath();
      ctx.fill();
      continue;
    }

    if (p.kind === 'elixir_burst') {
      const r = Math.max(1.5, p.size);
      // Soft phase-colored droplet aura
      ctx.globalAlpha = alpha * 0.32;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Glossy elixir bead core
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Specular glass highlight glint
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x - r * 0.28, p.y - r * 0.28, Math.max(0.8, r * 0.34), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawElixirBursts(ctx: CanvasRenderingContext2D, particles: ParticlePool): void {
  const bursts = particles.elixirBursts;
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    if (!b.active) continue;

    const fade = Math.max(0, 1 - b.progress);
    const coreFade = Math.max(0, 1 - b.progress * 2.1);

    ctx.save();

    // 1. Tight radial core flash centered on the player
    if (coreFade > 0.01) {
      const coreR = 14 + b.progress * 38;
      const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, coreR);
      grad.addColorStop(0, b.accent);
      grad.addColorStop(0.5, b.bright);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = coreFade * 0.55;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, coreR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Compact expanding elixir ring around the player
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.strokeStyle = b.primary;
    ctx.globalAlpha = fade * 0.42;
    ctx.lineWidth = 5 + fade * 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.strokeStyle = b.bright;
    ctx.globalAlpha = fade * 0.92;
    ctx.lineWidth = 1.4 + fade * 2.2;
    ctx.stroke();

    // 3. Eight rotating starburst rays distinct from screen-wide purification rings
    const rayCount = 8;
    const innerR = Math.max(8, b.radius * 0.56);
    const outerR = b.radius * (1.06 + (1 - fade) * 0.14);
    ctx.lineCap = 'round';
    for (let rIdx = 0; rIdx < rayCount; rIdx++) {
      const angle = b.rotation + (Math.PI * 2 * rIdx) / rayCount;
      const isGold = rIdx % 2 === 1;
      const rIn = isGold ? innerR * 1.12 : innerR;
      const rOut = isGold ? outerR * 0.92 : outerR;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(angle) * rIn, b.y + Math.sin(angle) * rIn);
      ctx.lineTo(b.x + Math.cos(angle) * rOut, b.y + Math.sin(angle) * rOut);
      ctx.strokeStyle = isGold ? b.accent : b.bright;
      ctx.globalAlpha = fade * (isGold ? 0.85 : 0.95);
      ctx.lineWidth = isGold ? 1.8 : 2.4;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawPurificationPulse(ctx: CanvasRenderingContext2D, particles: ParticlePool): void {
  const pulse = particles.purificationPulse;
  if (!pulse.active) return;

  const { originX, originY, radius, secondaryRadius, progress, palette } = pulse;
  const fade = Math.max(0, 1 - progress);
  const washFade = progress < 0.14 ? progress / 0.14 : Math.max(0, 1 - (progress - 0.14) / 0.86);

  ctx.save();

  // 1. Subtle screen-wide purification ambient veil tint
  ctx.fillStyle = palette.primary;
  ctx.globalAlpha = washFade * (0.14 + palette.intensity * 0.08);
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Primary expanding screen-wide purification shockwave ring
  if (radius > 4) {
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.primary;
    ctx.globalAlpha = fade * 0.32;
    ctx.lineWidth = 22 + palette.intensity * 10;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.bright;
    ctx.globalAlpha = fade * 0.88;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // 3. Trailing harmonic inner purification ring
  if (secondaryRadius > 4) {
    ctx.beginPath();
    ctx.arc(originX, originY, secondaryRadius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = fade * 0.58;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4. Perimeter frame purification rim flash
  ctx.strokeStyle = palette.bright;
  ctx.globalAlpha = washFade * 0.48;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, WORLD_WIDTH - 10, WORLD_HEIGHT - 10);

  ctx.restore();
}

function drawMovingPlatform(ctx: CanvasRenderingContext2D, mp: MovingPlatformState): void {
  ctx.save();
  // Brass hydraulic guide track
  const sx = mp.startX + mp.w / 2;
  const sy = mp.startY + mp.h / 2;
  const ex = mp.endX + mp.w / 2;
  const ey = mp.endY + mp.h / 2;

  ctx.strokeStyle = 'rgba(196, 163, 102, 0.34)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  // Track end-stop brass bollards
  ctx.fillStyle = '#8F7343';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.arc(ex, ey, 4, 0, Math.PI * 2);
  ctx.fill();

  // Sliding bronze-and-travertine barge body
  ctx.fillStyle = '#334652';
  ctx.strokeStyle = '#C9A463';
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, mp.x, mp.y, mp.w, mp.h, 4);
  ctx.fill();
  ctx.stroke();

  // Top travertine grip deck
  ctx.fillStyle = '#D6C39E';
  ctx.fillRect(mp.x + 3, mp.y + 1, mp.w - 6, 4);

  // Hydraulic rail trim pips
  ctx.fillStyle = '#5FD8E8';
  ctx.fillRect(mp.x + 8, mp.y + 9, 6, 3);
  ctx.fillRect(mp.x + mp.w - 14, mp.y + 9, 6, 3);
  ctx.restore();
}

function drawSteamVent(ctx: CanvasRenderingContext2D, vent: SteamVentState, t: number): void {
  ctx.save();

  // Copper boiler grate embedded flush on platform deck
  ctx.fillStyle = '#5C3A23';
  ctx.strokeStyle = vent.state === 'idle' ? '#A47143' : '#FFAD5C';
  ctx.lineWidth = 1.8;
  ctx.fillRect(vent.x, vent.baseY - 6, vent.w, 8);
  ctx.strokeRect(vent.x, vent.baseY - 6, vent.w, 8);

  // Grate louvres
  ctx.fillStyle = vent.state === 'erupt' ? '#FFE2B8' : '#261A12';
  for (let gx = vent.x + 6; gx < vent.x + vent.w - 6; gx += 9) {
    ctx.fillRect(gx, vent.baseY - 4, 4, 4);
  }

  if (vent.state === 'telegraph') {
    const pulse = 0.2 + 0.22 * Math.sin(t * 24);
    ctx.fillStyle = `rgba(255, 138, 66, ${pulse})`;
    ctx.fillRect(vent.x + 4, vent.baseY - vent.h, vent.w - 8, vent.h - 6);
    ctx.strokeStyle = 'rgba(255, 179, 98, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(vent.x + 4, vent.baseY - vent.h, vent.w - 8, vent.h - 6);
    ctx.setLineDash([]);
  } else if (vent.state === 'erupt' && vent.intensity > 0.05) {
    const colH = vent.h * vent.intensity;
    const topY = vent.baseY - colH;

    // Outer scalding vapor sheath
    ctx.fillStyle = 'rgba(255, 130, 68, 0.34)';
    ctx.fillRect(vent.x + 3, topY, vent.w - 6, colH - 4);

    // Bright superheated center jet
    ctx.fillStyle = 'rgba(255, 224, 184, 0.56)';
    ctx.fillRect(vent.x + vent.w * 0.28, topY, vent.w * 0.44, colH - 4);

    // Upward rushing steam filaments
    ctx.strokeStyle = 'rgba(255, 245, 225, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = t * 240;
    for (let i = 1; i <= 2; i++) {
      const lx = vent.x + (vent.w * i) / 3;
      ctx.beginPath();
      ctx.moveTo(lx, vent.baseY - 6);
      ctx.lineTo(lx, topY);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawSiltBasin(
  ctx: CanvasRenderingContext2D,
  waterY: number,
  baseWaterY: number,
  tideAmplitude: number,
  t: number
): void {
  ctx.save();

  // Subtle high-tide watermark line on tidal stages so players read safe height clearly
  if (tideAmplitude > 0) {
    const crestY = baseWaterY - tideAmplitude;
    ctx.strokeStyle = 'rgba(218, 172, 96, 0.26)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(0, crestY);
    ctx.lineTo(WORLD_WIDTH, crestY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = '#33271A';
  ctx.beginPath();
  ctx.moveTo(0, WORLD_HEIGHT);
  ctx.lineTo(0, waterY);
  for (let x = 0; x <= WORLD_WIDTH; x += 40) {
    const wave = Math.sin(x * 0.025 + t * 2.4) * 3.5;
    ctx.lineTo(x, waterY + wave);
  }
  ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = tideAmplitude > 0 ? 'rgba(232, 184, 104, 0.65)' : 'rgba(214, 175, 112, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 40) {
    const wave = Math.sin(x * 0.025 + t * 2.4) * 3.5;
    if (x === 0) ctx.moveTo(x, waterY + wave);
    else ctx.lineTo(x, waterY + wave);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCriticalVignette(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  const heatFactor = Math.max(0, (sim.player.heat - 74) / 26);
  const lowHpFactor = sim.player.integrity === 1 ? 0.3 : 0;
  const alpha =
    Math.min(0.38, Math.max(heatFactor * 0.34, lowHpFactor)) *
    (0.75 + 0.25 * Math.sin(sim.waterTime * 9));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.strokeStyle = `rgba(220, 62, 48, ${alpha})`;
  ctx.lineWidth = 26;
  ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.restore();
}

function drawHeatChromaticAberration(
  ctx: CanvasRenderingContext2D,
  m: ChromaticAberrationMetrics
): void {
  const bandW = WORLD_WIDTH * m.edgeBandRatio;
  const bandH = WORLD_HEIGHT * m.edgeBandRatio * 0.85;
  const ox = m.offsetPx;
  const oy = m.verticalOffsetPx;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Left screen edge: outward crimson-red dispersion paired with opposing cyan refraction seam
  const leftRed = ctx.createLinearGradient(0, 0, bandW, 0);
  leftRed.addColorStop(0, `rgba(255, 58, 48, ${(m.redAlpha * 0.9).toFixed(3)})`);
  leftRed.addColorStop(0.38, `rgba(255, 118, 52, ${(m.amberAlpha * 0.72).toFixed(3)})`);
  leftRed.addColorStop(1, 'rgba(255, 58, 48, 0)');
  ctx.fillStyle = leftRed;
  ctx.fillRect(0, 0, bandW, WORLD_HEIGHT);

  const leftCyan = ctx.createLinearGradient(ox * 1.4, 0, ox * 1.4 + bandW * 0.62, 0);
  leftCyan.addColorStop(0, `rgba(38, 224, 255, ${(m.cyanAlpha * 0.65).toFixed(3)})`);
  leftCyan.addColorStop(0.45, `rgba(64, 150, 255, ${(m.cyanAlpha * 0.28).toFixed(3)})`);
  leftCyan.addColorStop(1, 'rgba(38, 224, 255, 0)');
  ctx.fillStyle = leftCyan;
  ctx.fillRect(ox * 1.4, 0, bandW * 0.62, WORLD_HEIGHT);

  // Right screen edge: radial mirror dispersion (outer cyan-blue + opposing inner crimson-red)
  const rightCyan = ctx.createLinearGradient(WORLD_WIDTH, 0, WORLD_WIDTH - bandW, 0);
  rightCyan.addColorStop(0, `rgba(34, 218, 255, ${(m.cyanAlpha * 0.92).toFixed(3)})`);
  rightCyan.addColorStop(0.42, `rgba(74, 146, 255, ${(m.cyanAlpha * 0.36).toFixed(3)})`);
  rightCyan.addColorStop(1, 'rgba(34, 218, 255, 0)');
  ctx.fillStyle = rightCyan;
  ctx.fillRect(WORLD_WIDTH - bandW, 0, bandW, WORLD_HEIGHT);

  const rightRed = ctx.createLinearGradient(
    WORLD_WIDTH - ox * 1.4,
    0,
    WORLD_WIDTH - ox * 1.4 - bandW * 0.62,
    0
  );
  rightRed.addColorStop(0, `rgba(255, 62, 50, ${(m.redAlpha * 0.68).toFixed(3)})`);
  rightRed.addColorStop(0.45, `rgba(255, 134, 58, ${(m.amberAlpha * 0.36).toFixed(3)})`);
  rightRed.addColorStop(1, 'rgba(255, 62, 50, 0)');
  ctx.fillStyle = rightRed;
  ctx.fillRect(WORLD_WIDTH - ox * 1.4 - bandW * 0.62, 0, bandW * 0.62, WORLD_HEIGHT);

  // Top & Bottom subtle vertical dispersion strips
  const topRed = ctx.createLinearGradient(0, 0, 0, bandH);
  topRed.addColorStop(0, `rgba(255, 68, 52, ${(m.redAlpha * 0.48).toFixed(3)})`);
  topRed.addColorStop(1, 'rgba(255, 68, 52, 0)');
  ctx.fillStyle = topRed;
  ctx.fillRect(0, 0, WORLD_WIDTH, bandH);

  const bottomCyan = ctx.createLinearGradient(0, WORLD_HEIGHT, 0, WORLD_HEIGHT - bandH);
  bottomCyan.addColorStop(0, `rgba(38, 216, 255, ${(m.cyanAlpha * 0.5).toFixed(3)})`);
  bottomCyan.addColorStop(1, 'rgba(38, 216, 255, 0)');
  ctx.fillStyle = bottomCyan;
  ctx.fillRect(0, WORLD_HEIGHT - bandH, WORLD_WIDTH, bandH);

  // Crisp displaced RGB lens-refraction perimeter hairlines along screen frame
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = `rgba(255, 66, 54, ${(m.redAlpha * 1.15).toFixed(3)})`;
  ctx.strokeRect(2 - ox * 0.7, 2 - oy * 0.7, WORLD_WIDTH - 4, WORLD_HEIGHT - 4);

  ctx.strokeStyle = `rgba(42, 224, 255, ${(m.cyanAlpha * 1.15).toFixed(3)})`;
  ctx.strokeRect(2 + ox * 0.7, 2 + oy * 0.7, WORLD_WIDTH - 4, WORLD_HEIGHT - 4);

  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
