import {
  AlembicNodeState,
  FloodgateLockState,
  HudSnapshot,
  InputState,
  LevelConfig,
  MovingPlatformState,
  PHASE_ORDER,
  PhaseBarrierConfig,
  PhaseColor,
  PlayerState,
  Rect,
  RunSummary,
  SimEvent,
  SimulationState,
  SteamVentState,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export const PLAYER_WIDTH = 28;
export const PLAYER_HEIGHT = 42;
export const GRAVITY = 1480;
export const MAX_FALL_SPEED = 780;
export const JUMP_VELOCITY = -595;
export const MAX_RUN_SPEED = 295;
export const GROUND_ACCEL = 2500;
export const GROUND_DECEL = 2700;
export const AIR_ACCEL = 1850;
export const AIR_DECEL = 620;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;
export const CONDENSE_RANGE = 172;
export const VENT_COOLDOWN = 1.6;
export const VENT_HEAT_REDUCTION = 26;
export const STEAM_JET_HEAT_RATE = 56;
export const PASSIVE_COOL_RATE = 13;
export const CASCADE_COOL_RATE = 46;

export function getNextPhase(current: PhaseColor): PhaseColor {
  const idx = PHASE_ORDER.indexOf(current);
  return PHASE_ORDER[(idx + 1) % PHASE_ORDER.length];
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isBarrierOpen(barrier: PhaseBarrierConfig, activePhase: PhaseColor): boolean {
  return barrier.phase === activePhase;
}

export function getFloodgateActiveHitbox(lock: FloodgateLockState): Rect | null {
  if (lock.state !== 'surge' || lock.extension < 0.45) return null;
  if (lock.kind === 'vertical') {
    return {
      x: lock.x + 8,
      y: lock.y,
      w: Math.max(8, lock.w - 16),
      h: lock.h * lock.extension,
    };
  }
  return {
    x: lock.x,
    y: lock.y + 8,
    w: lock.w * lock.extension,
    h: Math.max(8, lock.h - 14),
  };
}

export function getSteamVentHitbox(vent: SteamVentState): Rect | null {
  if (vent.state !== 'erupt' || vent.intensity < 0.35) return null;
  const colH = vent.h * vent.intensity;
  return {
    x: vent.x + 5,
    y: vent.baseY - colH,
    w: Math.max(8, vent.w - 10),
    h: colH,
  };
}

function evalMovingPlatformPos(
  cfg: MovingPlatformState,
  elapsed: number
): { x: number; y: number } {
  const angle = Math.PI * 2 * (elapsed / cfg.period + cfg.phaseOffset);
  const u = 0.5 - 0.5 * Math.cos(angle);
  return {
    x: cfg.startX + (cfg.endX - cfg.startX) * u,
    y: cfg.startY + (cfg.endY - cfg.startY) * u,
  };
}

export function createSimulationState(level: LevelConfig): SimulationState {
  const player: PlayerState = {
    x: level.spawn.x - PLAYER_WIDTH / 2,
    y: level.spawn.y,
    w: PLAYER_WIDTH,
    h: PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpHeld: false,
    condensing: false,
    condenseTargetId: null,
    condenseMatch: false,
    inCoolingCascade: false,
    inSteamJet: false,
    heat: 0,
    ghostHeat: 0,
    peakHeat: 0,
    integrity: 3,
    maxIntegrity: 3,
    invulnTimer: 0,
    hitFlashTimer: 0,
    ventCooldown: 0,
    ventMaxCooldown: VENT_COOLDOWN,
    ventFlashTimer: 0,
    safeX: level.spawn.x - PLAYER_WIDTH / 2,
    safeY: level.spawn.y,
    scaleX: 1,
    scaleY: 1,
    stridePhase: 0,
    aimX: level.spawn.x + 90,
    aimY: level.spawn.y + 12,
    usingMouseAim: false,
  };

  const movingPlatforms: MovingPlatformState[] = (level.movingPlatforms ?? []).map((cfg) => {
    const base: MovingPlatformState = {
      ...cfg,
      x: cfg.startX,
      y: cfg.startY,
      dx: 0,
      dy: 0,
    };
    const pos = evalMovingPlatformPos(base, 0);
    base.x = pos.x;
    base.y = pos.y;
    return base;
  });

  const alembics: AlembicNodeState[] = level.alembics.map((cfg) => ({
    ...cfg,
    purity: 0,
    isolated: false,
    activeCondense: false,
    inPhaseMatch: cfg.phase === level.startingPhase,
    isolateFlash: 0,
    decayRate: cfg.decayRate ?? 0,
  }));

  const floodgates: FloodgateLockState[] = level.floodgates.map((cfg) => ({
    ...cfg,
    state: 'idle',
    progress: 0,
    extension: 0,
    hitCooldown: 0,
  }));

  const steamVents: SteamVentState[] = (level.steamVents ?? []).map((cfg) => ({
    ...cfg,
    state: 'idle',
    intensity: 0,
  }));

  return {
    level,
    player,
    movingPlatforms,
    alembics,
    floodgates,
    steamVents,
    currentWaterY: level.siltWaterY,
    elapsed: 0,
    phaseTimer: 0,
    activePhase: level.startingPhase,
    nextPhase: getNextPhase(level.startingPhase),
    phaseWarning: false,
    isolatedCount: 0,
    totalAlembics: alembics.length,
    outcome: 'none',
    defeatReason: null,
    outcomeDelayTimer: 0,
    outcomeCommitted: false,
    hitstopTimer: 0,
    shakeTrauma: 0,
    waterTime: 0,
    stepDistAccum: 0,
    insideOpenBarrierIds: [],
  };
}

export function createIdleInput(): InputState {
  return {
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    condenseHeld: false,
    ventJustPressed: false,
    mouseWorldX: WORLD_WIDTH / 2,
    mouseWorldY: WORLD_HEIGHT / 2,
    mouseActive: false,
  };
}

function findCondenseTarget(
  player: PlayerState,
  alembics: AlembicNodeState[],
  input: InputState
): AlembicNodeState | null {
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;

  let bestNode: AlembicNodeState | null = null;
  let bestScore = Infinity;

  for (const node of alembics) {
    if (node.isolated) continue;
    const nx = node.x;
    const ny = node.baseY - 46;
    const dist = Math.hypot(nx - px, ny - py);
    if (dist > CONDENSE_RANGE) continue;

    let score = dist;
    if (input.mouseActive) {
      const mouseDist = Math.hypot(nx - input.mouseWorldX, ny - input.mouseWorldY);
      score = dist * 0.45 + mouseDist * 0.55;
    }

    if (score < bestScore) {
      bestScore = score;
      bestNode = node;
    }
  }
  return bestNode;
}

export function stepSimulation(
  sim: SimulationState,
  input: InputState,
  rawDt: number,
  ambientOnly = false
): SimEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: SimEvent[] = [];

  sim.waterTime += dt;
  sim.shakeTrauma = Math.max(0, sim.shakeTrauma - dt * 1.85);

  const player = sim.player;
  const damp = 1 - Math.exp(-16 * dt);
  player.scaleX += (1 - player.scaleX) * damp;
  player.scaleY += (1 - player.scaleY) * damp;
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  player.ventFlashTimer = Math.max(0, player.ventFlashTimer - dt);

  for (const node of sim.alembics) {
    node.isolateFlash = Math.max(0, node.isolateFlash - dt);
  }

  if (player.ghostHeat > player.heat) {
    player.ghostHeat = Math.max(player.heat, player.ghostHeat - 28 * dt);
  } else {
    player.ghostHeat = player.heat;
  }

  if (ambientOnly) {
    advancePhases(sim, dt * 0.55, events, true);
    updateMovingPlatforms(sim, sim.waterTime * 0.7);
    applyGravityAndPlatforms(sim, dt, false, events);
    return [];
  }

  if (sim.outcome !== 'none') {
    if (sim.outcomeDelayTimer > 0) {
      sim.outcomeDelayTimer = Math.max(0, sim.outcomeDelayTimer - dt);
      if (sim.outcomeDelayTimer <= 0) {
        sim.outcomeCommitted = true;
      }
    }
    return events;
  }

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return events;
  }

  sim.elapsed += dt;
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.ventCooldown = Math.max(0, player.ventCooldown - dt);

  // 0. Update Rising Silt Tide & Moving Sluice Barges
  updateSiltTide(sim);
  updateMovingPlatforms(sim, sim.elapsed);

  // 1. Advance global Red / Amber / Cyan phase cycle
  advancePhases(sim, dt, events, false);

  // 2. Steam Vent Purge (Q / Right-Click)
  if (input.ventJustPressed && player.ventCooldown <= 0 && player.heat > 2) {
    player.heat = Math.max(0, player.heat - VENT_HEAT_REDUCTION);
    player.ventCooldown = player.ventMaxCooldown;
    player.ventFlashTimer = 0.28;
    if (player.vy > 60) {
      player.vy = 60;
    }
    events.push({ kind: 'vent', x: player.x + player.w / 2, y: player.y + player.h / 2 });
  }

  // 3. Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir > 0 ? 1 : -1;
    const accel = player.grounded ? GROUND_ACCEL : AIR_ACCEL;
    player.vx += moveDir * accel * dt;
    if (Math.abs(player.vx) > MAX_RUN_SPEED) {
      player.vx = Math.sign(player.vx) * MAX_RUN_SPEED;
    }
  } else {
    const decel = player.grounded ? GROUND_DECEL : AIR_DECEL;
    if (Math.abs(player.vx) <= decel * dt) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * decel * dt;
    }
  }

  // 4. Jump buffering, coyote time, variable jump height
  if (input.jumpJustPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.scaleX = 0.84;
    player.scaleY = 1.2;
    events.push({ kind: 'jump', x: player.x + player.w / 2, y: player.y + player.h });
  }

  if (player.jumpHeld && !input.jumpHeld && player.vy < -170) {
    player.vy *= 0.45;
  }
  player.jumpHeld = input.jumpHeld;

  // 5. Check Cooling Canal Cascades & Pressurized Thermal Steam Vents
  const playerRect: Rect = { x: player.x, y: player.y, w: player.w, h: player.h };
  player.inCoolingCascade = sim.level.cascades.some((c) => rectsOverlap(playerRect, c));
  updateSteamVents(sim, events);

  player.inSteamJet = false;
  for (const vent of sim.steamVents) {
    const vbox = getSteamVentHitbox(vent);
    if (vbox && rectsOverlap(playerRect, vbox)) {
      player.inSteamJet = true;
      player.heat += STEAM_JET_HEAT_RATE * dt;
      player.vy = Math.max(-220, player.vy - 920 * dt);
      break;
    }
  }

  // 6. Confluent-Canal Alembic Condensation, Volatile Decay & Buoyant Vapor Updraft
  for (const node of sim.alembics) {
    node.activeCondense = false;
    node.inPhaseMatch = node.phase === sim.activePhase;
  }

  const targetNode = input.condenseHeld ? findCondenseTarget(player, sim.alembics, input) : null;
  player.condensing = input.condenseHeld;
  player.condenseTargetId = targetNode ? targetNode.id : null;
  player.condenseMatch = targetNode ? targetNode.phase === sim.activePhase : false;
  player.usingMouseAim = input.mouseActive;

  if (targetNode) {
    player.aimX = targetNode.x;
    player.aimY = targetNode.baseY - 46;
    if (Math.abs(targetNode.x - (player.x + player.w / 2)) > 8) {
      player.facing = targetNode.x >= player.x + player.w / 2 ? 1 : -1;
    }
    targetNode.activeCondense = true;

    const matched = targetNode.phase === sim.activePhase;
    const purityRate = matched ? 46 : 24;
    const heatRate = matched ? 15 : 38;

    targetNode.purity = Math.min(100, targetNode.purity + purityRate * dt);
    player.heat += heatRate * dt;

    // Buoyant Vapor Updraft when condensing over a node's rising vapor plume
    const pcx = player.x + player.w / 2;
    const pBottom = player.y + player.h;
    if (
      Math.abs(pcx - targetNode.x) <= 68 &&
      pBottom <= targetNode.baseY + 14 &&
      pBottom >= targetNode.baseY - targetNode.plumeHeight - 48
    ) {
      player.vy = Math.max(-290, player.vy - 1820 * dt);
      player.grounded = false;
    }

    if (targetNode.purity >= 100 && !targetNode.isolated) {
      targetNode.isolated = true;
      targetNode.purity = 100;
      targetNode.activeCondense = false;
      targetNode.isolateFlash = 1.0;
      sim.isolatedCount += 1;
      player.heat = Math.max(0, player.heat - 14);
      player.scaleX = 0.9;
      player.scaleY = 1.14;
      sim.hitstopTimer = 0.04;
      sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.35);
      events.push({
        kind: 'elixir_isolated',
        x: targetNode.x,
        y: targetNode.baseY - 52,
        playerX: player.x + player.w / 2,
        playerY: player.y + player.h / 2,
        phase: targetNode.phase,
      });

      if (sim.isolatedCount >= sim.totalAlembics) {
        sim.outcome = 'victory';
        sim.outcomeDelayTimer = 0.88;
        events.push({ kind: 'victory', x: targetNode.x, y: targetNode.baseY - 52 });
      }
    }
  } else if (input.condenseHeld) {
    player.aimX = input.mouseActive ? input.mouseWorldX : player.x + player.w / 2 + player.facing * 96;
    player.aimY = input.mouseActive ? input.mouseWorldY : player.y + player.h * 0.42;
    player.heat += 5 * dt;
  } else {
    player.heat = Math.max(0, player.heat - PASSIVE_COOL_RATE * dt);
    player.aimX = input.mouseActive ? input.mouseWorldX : player.x + player.w / 2 + player.facing * 80;
    player.aimY = input.mouseActive ? input.mouseWorldY : player.y + player.h * 0.42;
  }

  // Volatile alembic decay on un-isolated nodes not actively being condensed
  for (const node of sim.alembics) {
    if (!node.isolated && !node.activeCondense && node.decayRate > 0 && node.purity > 0) {
      node.purity = Math.max(0, node.purity - node.decayRate * dt);
    }
  }

  // Cooling Cascade rapid quench
  if (player.inCoolingCascade) {
    player.heat = Math.max(0, player.heat - CASCADE_COOL_RATE * dt);
  }

  player.peakHeat = Math.max(player.peakHeat, player.heat);

  // Check Flask Overheat Defeat
  if (player.heat >= 100 && sim.outcome === 'none') {
    player.heat = 100;
    sim.outcome = 'defeat';
    sim.defeatReason = 'overheat';
    sim.outcomeDelayTimer = 0.55;
    sim.hitstopTimer = 0.07;
    sim.shakeTrauma = 1.0;
    player.hitFlashTimer = 0.35;
    events.push({ kind: 'overheat', x: player.x + player.w / 2, y: player.y + player.h / 2 });
    return events;
  }

  // 7. Integrate physics, static + moving platforms, and color-coded phase barriers
  applyGravityAndPlatforms(sim, dt, true, events);

  // 8. Update Silted Floodgate Locks & check collisions
  updateFloodgates(sim, dt, events);

  // 9. Check Silt Basin / Rising Tide hazard
  if (player.y + player.h > sim.currentWaterY + 10 && sim.outcome === 'none') {
    damagePlayer(sim, 1, 12, 0, -240, events, true);
  }

  if (player.grounded && Math.abs(player.vx) > 25) {
    const dist = Math.abs(player.vx) * dt;
    player.stridePhase += dist * 0.14;
    sim.stepDistAccum += dist;
    if (sim.stepDistAccum >= 52) {
      sim.stepDistAccum = 0;
      events.push({ kind: 'footstep', x: player.x + player.w / 2, y: player.y + player.h });
    }
  } else {
    sim.stepDistAccum = 0;
  }

  return events;
}

function updateSiltTide(sim: SimulationState): void {
  const amp = sim.level.siltTideAmplitude ?? 0;
  const period = sim.level.siltTidePeriod ?? 0;
  if (amp > 0 && period > 0) {
    const swell = 0.5 - 0.5 * Math.cos((Math.PI * 2 * sim.elapsed) / period);
    sim.currentWaterY = sim.level.siltWaterY - amp * swell;
  } else {
    sim.currentWaterY = sim.level.siltWaterY;
  }
}

function updateMovingPlatforms(sim: SimulationState, time: number): void {
  const player = sim.player;
  for (const mp of sim.movingPlatforms) {
    const prevX = mp.x;
    const prevY = mp.y;
    const next = evalMovingPlatformPos(mp, time);
    mp.dx = next.x - prevX;
    mp.dy = next.y - prevY;

    // Carry player smoothly if standing on top of this moving barge
    const onTop =
      player.grounded &&
      player.x + player.w > prevX + 2 &&
      player.x < prevX + mp.w - 2 &&
      Math.abs(player.y + player.h - prevY) <= 5;

    mp.x = next.x;
    mp.y = next.y;

    if (onTop) {
      player.x = Math.max(20, Math.min(WORLD_WIDTH - 20 - player.w, player.x + mp.dx));
      player.y += mp.dy;
    }
  }
}

function updateSteamVents(sim: SimulationState, events: SimEvent[]): void {
  for (const vent of sim.steamVents) {
    const prevState = vent.state;
    const cyclePos = (sim.elapsed + vent.phaseOffset) % vent.cycleDuration;
    const idleDuration = Math.max(
      0.5,
      vent.cycleDuration - vent.telegraphDuration - vent.eruptDuration
    );
    const telegraphEnd = idleDuration + vent.telegraphDuration;

    if (cyclePos < idleDuration) {
      vent.state = 'idle';
      vent.intensity = 0;
    } else if (cyclePos < telegraphEnd) {
      vent.state = 'telegraph';
      vent.intensity = (cyclePos - idleDuration) / vent.telegraphDuration;
    } else {
      vent.state = 'erupt';
      const p = (cyclePos - telegraphEnd) / vent.eruptDuration;
      vent.intensity = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
      if (prevState !== 'erupt') {
        events.push({ kind: 'steam_erupt', x: vent.x + vent.w / 2, y: vent.baseY });
      }
    }
  }
}

function advancePhases(
  sim: SimulationState,
  dt: number,
  events: SimEvent[],
  silent: boolean
): void {
  const prevWarning = sim.phaseWarning;
  sim.phaseTimer += dt;
  const remaining = sim.level.phaseDuration - sim.phaseTimer;
  sim.phaseWarning = remaining <= sim.level.phaseWarningLead && remaining > 0;

  if (!silent && sim.phaseWarning && !prevWarning) {
    events.push({ kind: 'phase_warning', phase: sim.nextPhase });
  }

  if (sim.phaseTimer >= sim.level.phaseDuration) {
    sim.phaseTimer -= sim.level.phaseDuration;
    sim.activePhase = sim.nextPhase;
    sim.nextPhase = getNextPhase(sim.activePhase);
    sim.phaseWarning = false;
    if (!silent) {
      events.push({
        kind: 'phase_switch',
        x: sim.player.x + sim.player.w / 2,
        y: sim.player.y + sim.player.h / 2,
        playerX: sim.player.x + sim.player.w / 2,
        playerY: sim.player.y + sim.player.h / 2,
        phase: sim.activePhase,
      });
    }
  }
}

function applyGravityAndPlatforms(
  sim: SimulationState,
  dt: number,
  checkBarriers: boolean,
  events: SimEvent[]
): void {
  const player = sim.player;
  const wasGrounded = player.grounded;

  player.vy = Math.min(MAX_FALL_SPEED, player.vy + GRAVITY * dt);

  const prevX = player.x;
  player.x += player.vx * dt;
  player.x = Math.max(20, Math.min(WORLD_WIDTH - 20 - player.w, player.x));

  for (const plat of sim.level.platforms) {
    if (plat.oneWay) continue;
    if (rectsOverlap(player, plat)) {
      if (prevX + player.w <= plat.x + 4) {
        player.x = plat.x - player.w;
        player.vx = 0;
      } else if (prevX >= plat.x + plat.w - 4) {
        player.x = plat.x + plat.w;
        player.vx = 0;
      }
    }
  }

  if (checkBarriers) {
    const nextInsideOpen: string[] = [];
    for (const bar of sim.level.barriers) {
      if (isBarrierOpen(bar, sim.activePhase)) {
        if (rectsOverlap(player, bar)) {
          nextInsideOpen.push(bar.id);
          if (!sim.insideOpenBarrierIds.includes(bar.id)) {
            events.push({
              kind: 'barrier_pass',
              x: bar.x + bar.w / 2,
              y: player.y + player.h / 2,
              playerX: player.x + player.w / 2,
              playerY: player.y + player.h / 2,
              phase: bar.phase,
            });
          }
        }
        continue;
      }
      if (rectsOverlap(player, bar)) {
        const playerCenter = player.x + player.w / 2;
        const barCenter = bar.x + bar.w / 2;
        const pushLeft = playerCenter < barCenter;
        if (pushLeft) {
          player.x = bar.x - player.w - 1;
          player.vx = Math.min(player.vx, -165);
        } else {
          player.x = bar.x + bar.w + 1;
          player.vx = Math.max(player.vx, 165);
        }

        if (player.invulnTimer <= 0) {
          player.heat = Math.min(100, player.heat + 14);
          player.peakHeat = Math.max(player.peakHeat, player.heat);
          player.invulnTimer = 0.42;
          player.hitFlashTimer = 0.1;
          sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.35);
          events.push({
            kind: 'barrier_scorch',
            x: barCenter,
            y: player.y + player.h / 2,
            phase: bar.phase,
          });
        }
      }
    }
    sim.insideOpenBarrierIds = nextInsideOpen;
  }

  const prevBottom = player.y + player.h;
  const prevTop = player.y;
  player.y += player.vy * dt;
  player.grounded = false;

  // Static platforms
  for (const plat of sim.level.platforms) {
    const overlapX = player.x + player.w > plat.x + 2 && player.x < plat.x + plat.w - 2;
    if (!overlapX) continue;

    if (player.vy >= 0 && prevBottom <= plat.y + 10 && player.y + player.h >= plat.y) {
      player.y = plat.y - player.h;
      if (!wasGrounded && player.vy > 180) {
        player.scaleX = 1.2;
        player.scaleY = 0.8;
        events.push({ kind: 'land', x: player.x + player.w / 2, y: plat.y });
      }
      player.vy = 0;
      player.grounded = true;

      // Record safe rescue pier only if comfortably above max tidal crest
      const maxTideCrest = sim.level.siltWaterY - (sim.level.siltTideAmplitude ?? 0);
      if (
        !plat.oneWay &&
        plat.y < maxTideCrest - 20 &&
        player.x >= plat.x + 12 &&
        player.x + player.w <= plat.x + plat.w - 12
      ) {
        player.safeX = player.x;
        player.safeY = plat.y - player.h;
      }
    } else if (!plat.oneWay && player.vy < 0 && prevTop >= plat.y + plat.h - 10 && player.y <= plat.y + plat.h) {
      player.y = plat.y + plat.h;
      player.vy = 0;
    }
  }

  // Moving Sluice Barges (one-way landing surface)
  for (const mp of sim.movingPlatforms) {
    const overlapX = player.x + player.w > mp.x + 2 && player.x < mp.x + mp.w - 2;
    if (!overlapX) continue;

    if (player.vy >= 0 && prevBottom <= mp.y + 12 + Math.abs(mp.dy) && player.y + player.h >= mp.y) {
      player.y = mp.y - player.h;
      if (!wasGrounded && player.vy > 180) {
        player.scaleX = 1.18;
        player.scaleY = 0.82;
        events.push({ kind: 'land', x: player.x + player.w / 2, y: mp.y });
      }
      player.vy = 0;
      player.grounded = true;
    }
  }

  if (player.y < 72) {
    player.y = 72;
    if (player.vy < 0) player.vy = 0;
  }
}

function updateFloodgates(sim: SimulationState, dt: number, events: SimEvent[]): void {
  const player = sim.player;
  const retractDuration = 0.45;

  for (const lock of sim.floodgates) {
    const prevState = lock.state;
    const cyclePos = (sim.elapsed + lock.phaseOffset) % lock.cycleDuration;
    const idleDuration = Math.max(
      0.6,
      lock.cycleDuration - lock.telegraphDuration - lock.surgeDuration - retractDuration
    );
    const telegraphEnd = idleDuration + lock.telegraphDuration;
    const surgeEnd = telegraphEnd + lock.surgeDuration;

    if (cyclePos < idleDuration) {
      lock.state = 'idle';
      lock.progress = cyclePos / idleDuration;
      lock.extension = 0;
    } else if (cyclePos < telegraphEnd) {
      lock.state = 'telegraph';
      lock.progress = (cyclePos - idleDuration) / lock.telegraphDuration;
      lock.extension = 0.1 + 0.06 * Math.sin(lock.progress * Math.PI * 8);
      if (prevState !== 'telegraph') {
        events.push({
          kind: 'floodgate_telegraph',
          x: lock.x + lock.w / 2,
          y: lock.y + lock.h / 2,
        });
      }
    } else if (cyclePos < surgeEnd) {
      lock.state = 'surge';
      lock.progress = (cyclePos - telegraphEnd) / lock.surgeDuration;
      lock.extension = Math.min(1, lock.progress * 5.2);
      if (prevState !== 'surge') {
        sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.25);
        events.push({
          kind: 'floodgate_slam',
          x: lock.x + lock.w / 2,
          y: lock.y + lock.h / 2,
        });
      }
    } else {
      lock.state = 'retract';
      lock.progress = Math.min(1, (cyclePos - surgeEnd) / retractDuration);
      lock.extension = Math.max(0, 1 - lock.progress);
    }

    lock.hitCooldown = Math.max(0, lock.hitCooldown - dt);

    const activeBox = getFloodgateActiveHitbox(lock);
    if (activeBox && sim.outcome === 'none' && rectsOverlap(player, activeBox)) {
      const pushX =
        lock.kind === 'horizontal'
          ? 240
          : player.x + player.w / 2 < lock.x + lock.w / 2
            ? -220
            : 220;
      damagePlayer(sim, 1, 14, pushX, -290, events, false);
    }
  }
}

function damagePlayer(
  sim: SimulationState,
  integrityLoss: number,
  heatShock: number,
  knockVx: number,
  knockVy: number,
  events: SimEvent[],
  rescueToSafe: boolean
): void {
  const player = sim.player;
  if (!rescueToSafe && player.invulnTimer > 0) return;

  player.integrity = Math.max(0, player.integrity - integrityLoss);
  player.heat = Math.min(100, player.heat + heatShock);
  player.peakHeat = Math.max(player.peakHeat, player.heat);
  player.invulnTimer = 1.15;
  player.hitFlashTimer = 0.16;
  sim.hitstopTimer = 0.055;
  sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.78);

  events.push({ kind: 'player_hurt', x: player.x + player.w / 2, y: player.y + player.h / 2 });

  if (player.integrity <= 0) {
    sim.outcome = 'defeat';
    sim.defeatReason = 'shatter';
    sim.outcomeDelayTimer = 0.55;
    return;
  }

  if (player.heat >= 100) {
    sim.outcome = 'defeat';
    sim.defeatReason = 'overheat';
    sim.outcomeDelayTimer = 0.55;
    events.push({ kind: 'overheat', x: player.x + player.w / 2, y: player.y + player.h / 2 });
    return;
  }

  if (rescueToSafe) {
    player.x = player.safeX;
    player.y = player.safeY - 4;
    player.vx = 0;
    player.vy = 0;
  } else {
    player.vx = knockVx;
    player.vy = knockVy;
    player.grounded = false;
  }
}

export function buildHudSnapshot(sim: SimulationState): HudSnapshot {
  return {
    levelIndex: sim.level.index,
    levelName: sim.level.name,
    difficulty: sim.level.difficulty,
    integrity: sim.player.integrity,
    maxIntegrity: sim.player.maxIntegrity,
    heat: sim.player.heat,
    ghostHeat: sim.player.ghostHeat,
    isolatedCount: sim.isolatedCount,
    totalAlembics: sim.totalAlembics,
    activePhase: sim.activePhase,
    nextPhase: sim.nextPhase,
    phaseProgress: Math.min(1, sim.phaseTimer / sim.level.phaseDuration),
    phaseWarning: sim.phaseWarning,
    ventReadyRatio: Math.max(0, Math.min(1, 1 - sim.player.ventCooldown / sim.player.ventMaxCooldown)),
    elapsed: sim.elapsed,
    condensing: sim.player.condensing && sim.player.condenseTargetId !== null,
    condenseHeld: sim.player.condensing,
    inCooling: sim.player.inCoolingCascade,
    inSteamJet: sim.player.inSteamJet,
    isolatedPhases: sim.alembics.map((a) => ({
      id: a.id,
      phase: a.phase,
      isolated: a.isolated,
      purity: a.purity,
      volatile: a.decayRate > 0,
    })),
  };
}

export function buildRunSummary(sim: SimulationState, bestTime: number | null): RunSummary {
  return {
    levelIndex: sim.level.index,
    levelName: sim.level.name,
    difficulty: sim.level.difficulty,
    outcome: sim.outcome === 'victory' ? 'victory' : 'defeat',
    defeatReason: sim.defeatReason,
    elapsed: sim.elapsed,
    isolatedCount: sim.isolatedCount,
    totalAlembics: sim.totalAlembics,
    integrity: sim.player.integrity,
    maxIntegrity: sim.player.maxIntegrity,
    peakHeat: sim.player.peakHeat,
    bestTime,
  };
}
