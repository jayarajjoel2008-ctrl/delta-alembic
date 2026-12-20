import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptyLeaderboard,
  getLeaderboardOverview,
  getStageLeaderboard,
  LEADERBOARD_MAX_ENTRIES_PER_STAGE,
  loadLeaderboard,
  recordLeaderboardRun,
  saveLeaderboard
} from "./leaderboard.js";
import { LEVELS } from "./levels.js";
import {
  buildHudSnapshot,
  buildRunSummary,
  CASCADE_COOL_RATE,
  computePhysicsSubsteps,
  createIdleInput,
  createSimulationState,
  getFloodgateActiveHitbox,
  getSteamVentHitbox,
  isBarrierOpen,
  MAX_FALL_SPEED,
  PASSIVE_COOL_RATE,
  stepSimulation,
  VENT_HEAT_REDUCTION
} from "./physics.js";
import {
  computeHeatChromaticAberration,
  HEAT_ABERRATION_THRESHOLD
} from "./chromaticAberration.js";
import { computeCoolingRateMetrics, computeHeatVentPulseMetrics } from "./coolingRate.js";
import {
  HEAT_FOG_THRESHOLD,
  computeBarrierVignetteMetrics,
  computeEntityGroundShadow,
  computeHeatFogOfWar,
  computePhaseGhostMetrics,
  computePhaseSwitchEnergy,
  computePhaseSwitchShake,
  computeSmoothPhaseColor
} from "./renderer.js";
import { createCursorState, resolveCursorPhase, stepCursorState } from "./cursorState.js";
import {
  commitStagePbGhost,
  createEmptyGhostPose,
  createEmptyGhostStore,
  createGhostRecorder,
  GHOST_POST_FINISH_FADE,
  getStagePbGhost,
  loadGhostStore,
  recordGhostSample,
  sampleGhostPoseAtTime,
  saveGhostStore
} from "./ghostReplay.js";
import {
  createPhaseRingSpring,
  createPhaseShiftEffects,
  HUD_PHASE_SPARK_COUNT,
  stepPhaseRingSpring,
  stepPhaseShiftEffects
} from "./hudSpring.js";
import {
  PHASE_GHOST_DURATION,
  PHASE_GHOST_SLOTS,
  ParticlePool,
  getPhaseVaporTrailProfile,
  getPurificationPalette
} from "./particles.js";
import {
  computePhaseTransitionSweep,
  getPhaseAcousticProfile,
  PHASE_ACOUSTIC_PROFILES,
  SoundEngine
} from "./audio.js";
import {
  ANIME_AVATARS,
  renderAnimePresetSvg,
  renderAvatarHtml,
  sanitizeAvatar
} from "./avatars.js";
import { calculateRunScore, formatScore, getScoreGrade, getTotalScore } from "./scoring.js";
import {
  buildBaselineAreaPath,
  buildRunPacingChartData,
  buildSmoothCurvePath,
  sampleSpeedAtTime
} from "./pacingChart.js";
import {
  buildSegmentTimerBreakdown,
  commitRunSplits,
  computeLiveSplitHudMetrics,
  createEmptySplitStore,
  evaluateSplitComparison,
  formatSplitDelta,
  getStageSplitRecord,
  loadSplitStore,
  saveSplitStore
} from "./splits.js";
import {
  loadCandidateProfile,
  saveCandidateProfile,
  updateCandidateProfile,
  validateCandidateProfile
} from "./profile.js";
import {
  createEmptyProgress,
  formatRecordTime,
  getAllTimeBestTotal,
  getHighestUnlockedStage,
  isStageUnlocked,
  loadProgress,
  recordAttemptScore,
  recordStageCleared,
  saveProgress
} from "./progression.js";
import {
  computeCrtPostProcessMetrics,
  createDefaultSettings,
  loadSettings,
  saveSettings,
  toggleCrtSetting
} from "./settings.js";
import { PHASE_PALETTE, WORLD_HEIGHT, WORLD_WIDTH } from "./types.js";
test("all 10 stages exist with expected Starter/Standard (1-2), Medium (3), and Hard (4-10) difficulty tiers", () => {
  assert.equal(LEVELS.length, 10, "Game must contain exactly 10 stages");
  assert.equal(LEVELS[0].difficulty, "Starter", "Stage 1 must be Starter");
  assert.equal(LEVELS[1].difficulty, "Standard", "Stage 2 must be Standard");
  assert.equal(LEVELS[2].difficulty, "Medium", "Stage 3 must be Medium");
  for (let i = 3; i <= 9; i++) {
    assert.equal(LEVELS[i].difficulty, "Hard", `Stage ${i + 1} must be Hard`);
  }
});
test("stages unlock strictly sequentially as each current stage is completed and persist cleanly", () => {
  const total = LEVELS.length;
  let state = createEmptyProgress();
  assert.equal(getHighestUnlockedStage(state.clearedStages, total), 0);
  assert.equal(isStageUnlocked(0, state.clearedStages, total), true);
  for (let i = 1; i < total; i++) {
    assert.equal(isStageUnlocked(i, state.clearedStages, total), false, `Stage ${i + 1} must start locked`);
  }
  state = recordStageCleared(state, 0, 24.5, total);
  assert.equal(getHighestUnlockedStage(state.clearedStages, total), 1);
  assert.equal(isStageUnlocked(1, state.clearedStages, total), true);
  assert.equal(isStageUnlocked(2, state.clearedStages, total), false);
  const outOfOrder = recordStageCleared(state, 4, 30, total);
  assert.equal(getHighestUnlockedStage(outOfOrder.clearedStages, total), 1);
  assert.equal(isStageUnlocked(2, outOfOrder.clearedStages, total), false);
  state = recordStageCleared(state, 0, 19.2, total);
  assert.equal(state.bestTimes[0], 19.2, "Best time should retain faster clear");
  for (let i = 1; i < total; i++) {
    state = recordStageCleared(state, i, 20 + i, total);
  }
  assert.equal(getHighestUnlockedStage(state.clearedStages, total), total - 1);
  assert.equal(isStageUnlocked(total - 1, state.clearedStages, total), true);
  const mem = /* @__PURE__ */ new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    }
  };
  saveProgress(mockStorage, state);
  const restored = loadProgress(mockStorage, total);
  assert.deepEqual(restored.clearedStages, state.clearedStages);
  assert.equal(restored.bestTimes[0], 19.2);
});
test("All-Time Best returns cumulative total only once all 10 stages are completed and updates on new personal bests", () => {
  const total = LEVELS.length;
  let state = createEmptyProgress();
  assert.equal(getAllTimeBestTotal(state, total), null);
  for (let i = 0; i < total - 1; i++) {
    state = recordStageCleared(state, i, 25, total);
  }
  assert.equal(getAllTimeBestTotal(state, total), null);
  state = recordStageCleared(state, total - 1, 30.5, total);
  assert.equal(getAllTimeBestTotal(state, total), 255.5);
  assert.equal(formatRecordTime(255.5), "4:15.50");
  state = recordStageCleared(state, 0, 20, total);
  assert.equal(getAllTimeBestTotal(state, total), 250.5);
  assert.equal(formatRecordTime(3661.25), "1:01:01.25");
});
test("purification pulse color-matches level phase difficulty and emits screen-wide particles", () => {
  const starterPal = getPurificationPalette(LEVELS[0].difficulty, LEVELS[0].phaseDuration);
  const mediumPal = getPurificationPalette(LEVELS[2].difficulty, LEVELS[2].phaseDuration);
  const hard4Pal = getPurificationPalette(LEVELS[3].difficulty, LEVELS[3].phaseDuration);
  const hard10Pal = getPurificationPalette(LEVELS[9].difficulty, LEVELS[9].phaseDuration);
  assert.equal(starterPal.phase, "cyan");
  assert.equal(mediumPal.phase, "amber");
  assert.equal(hard4Pal.phase, "red");
  assert.equal(hard10Pal.phase, "red");
  assert.ok(
    hard10Pal.intensity > hard4Pal.intensity && hard4Pal.intensity > starterPal.intensity,
    "Tighter phase durations must scale purification pulse intensity upward"
  );
  const pool = new ParticlePool();
  const palette = pool.emitPurificationPulse(640, 180, LEVELS[3].difficulty, LEVELS[3].phaseDuration);
  assert.equal(pool.purificationPulse.active, true);
  assert.equal(pool.purificationPulse.palette.phase, "red");
  const validColors = /* @__PURE__ */ new Set([palette.primary, palette.bright, palette.accent]);
  const activePurification = pool.slots.filter((p) => p.active && p.kind === "purification");
  assert.ok(activePurification.length >= 80, "Should emit rich screen-wide purification particle cascade");
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of activePurification) {
    assert.ok(validColors.has(p.color), `Purification particle color ${p.color} must match phase difficulty palette`);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
  }
  assert.ok(minX < 260 && maxX > 1020, "Purification particles must span across the full screen width");
  let peakRadius = 0;
  for (let i = 0; i < 90; i++) {
    pool.update(1 / 60);
    peakRadius = Math.max(peakRadius, pool.purificationPulse.radius);
  }
  assert.ok(peakRadius > 1280, "Purification pulse wave must expand past full screen width");
  assert.equal(pool.purificationPulse.active, false, "Purification pulse must finish cleanly after duration");
});
test("all 10 stages survive 8 seconds with zero input at spawn (including tidal swells)", () => {
  for (const level of LEVELS) {
    const sim = createSimulationState(level);
    const idle = createIdleInput();
    for (let i = 0; i < 480; i++) {
      stepSimulation(sim, idle, 1 / 60);
    }
    assert.equal(sim.outcome, "none", `Stage ${level.index + 1} should not fail at idle spawn`);
    assert.equal(sim.player.integrity, 3, `Stage ${level.index + 1} should take no idle damage`);
    assert.equal(sim.player.grounded, true, `Stage ${level.index + 1} player should settle grounded`);
    assert.ok(sim.player.heat < 5, `Stage ${level.index + 1} spawn must be clear of steam vents`);
  }
});
test("jump buffering, coyote time, and variable jump height cut work cleanly", () => {
  const sim = createSimulationState(LEVELS[0]);
  const input = createIdleInput();
  for (let i = 0; i < 10; i++) stepSimulation(sim, input, 1 / 60);
  assert.equal(sim.player.grounded, true);
  stepSimulation(sim, { ...input, jumpHeld: true, jumpJustPressed: true }, 1 / 60);
  assert.equal(sim.player.grounded, false);
  const fullJumpVy = sim.player.vy;
  assert.ok(fullJumpVy < -500, "Jump should impart strong upward velocity");
  stepSimulation(sim, { ...input, jumpHeld: false, jumpJustPressed: false }, 1 / 60);
  assert.ok(sim.player.vy > fullJumpVy * 0.65, "Early release should cut upward velocity");
});
test("phase barriers cycle RED, AMBER, CYAN and permit passage only during matching phase", () => {
  const sim = createSimulationState(LEVELS[0]);
  const cyanBarrier = LEVELS[0].barriers.find((b) => b.phase === "cyan");
  const amberBarrier = LEVELS[0].barriers.find((b) => b.phase === "amber");
  assert.equal(sim.activePhase, "cyan");
  assert.equal(isBarrierOpen(cyanBarrier, sim.activePhase), true);
  assert.equal(isBarrierOpen(amberBarrier, sim.activePhase), false);
  const idle = createIdleInput();
  for (let i = 0; i < 350; i++) {
    stepSimulation(sim, idle, 1 / 60);
  }
  assert.equal(sim.activePhase, "amber");
  assert.equal(isBarrierOpen(amberBarrier, sim.activePhase), true);
  assert.equal(isBarrierOpen(cyanBarrier, sim.activePhase), false);
});
test("in-phase condensation isolates pure elixir cleanly while off-phase heats flask rapidly", () => {
  const simInPhase = createSimulationState(LEVELS[0]);
  const cyanNode = simInPhase.alembics[0];
  simInPhase.player.x = cyanNode.x - 40;
  simInPhase.player.y = cyanNode.baseY - simInPhase.player.h;
  for (let i = 0; i < 140; i++) {
    stepSimulation(simInPhase, { ...createIdleInput(), condenseHeld: true }, 1 / 60);
  }
  assert.equal(simInPhase.alembics[0].isolated, true, "In-phase condensation should isolate elixir");
  assert.ok(simInPhase.player.heat < 60, "In-phase distillation should stay well below overheat");
  const simOffPhase = createSimulationState(LEVELS[0]);
  simOffPhase.activePhase = "red";
  simOffPhase.nextPhase = "cyan";
  simOffPhase.player.x = simOffPhase.alembics[0].x - 40;
  simOffPhase.player.y = simOffPhase.alembics[0].baseY - simOffPhase.player.h;
  for (let i = 0; i < 180; i++) {
    stepSimulation(simOffPhase, { ...createIdleInput(), condenseHeld: true }, 1 / 60);
    if (simOffPhase.outcome !== "none") break;
  }
  assert.equal(simOffPhase.outcome, "defeat", "Sustained off-phase condensation should overheat");
  assert.equal(simOffPhase.defeatReason, "overheat");
});
test("steam vent reduces heat and enforces cooldown, and isolating all elixirs wins", () => {
  const sim = createSimulationState(LEVELS[0]);
  sim.player.heat = 60;
  const events = stepSimulation(sim, { ...createIdleInput(), ventJustPressed: true }, 1 / 60);
  assert.ok(events.some((e) => e.kind === "vent"));
  assert.ok(sim.player.heat <= 60 - VENT_HEAT_REDUCTION + 1);
  assert.ok(sim.player.ventCooldown > 1.4);
  sim.alembics[0].isolated = true;
  sim.alembics[0].purity = 100;
  sim.alembics[1].isolated = true;
  sim.alembics[1].purity = 100;
  sim.isolatedCount = 2;
  const lastNode = sim.alembics[2];
  sim.activePhase = lastNode.phase;
  lastNode.purity = 96;
  sim.player.x = lastNode.x - 30;
  sim.player.y = lastNode.baseY - sim.player.h;
  let victorySeen = false;
  for (let i = 0; i < 45; i++) {
    const evs = stepSimulation(sim, { ...createIdleInput(), condenseHeld: true }, 1 / 60);
    if (evs.some((e) => e.kind === "victory")) victorySeen = true;
  }
  assert.equal(victorySeen, true);
  assert.equal(sim.outcome, "victory");
});
test("silted floodgate locks telegraph before surging and shatter flask on repeated hits", () => {
  const sim = createSimulationState(LEVELS[1]);
  const lock = sim.floodgates[0];
  let sawTelegraph = false;
  let sawSurge = false;
  for (let i = 0; i < 360; i++) {
    stepSimulation(sim, createIdleInput(), 1 / 60);
    if (lock.state === "telegraph") sawTelegraph = true;
    if (lock.state === "surge" && getFloodgateActiveHitbox(lock)) sawSurge = true;
  }
  assert.equal(sawTelegraph, true, "Floodgate lock must enter telegraph state before surging");
  assert.equal(sawSurge, true, "Floodgate lock must produce an active surge hitbox");
  sim.player.integrity = 1;
  sim.player.invulnTimer = 0;
  sim.player.y = sim.currentWaterY + 20;
  stepSimulation(sim, createIdleInput(), 1 / 60);
  assert.equal(sim.outcome, "defeat");
  assert.equal(sim.defeatReason, "shatter");
});
test("Stage 3 moving sluice barge glides smoothly and carries a grounded player", () => {
  const sim = createSimulationState(LEVELS[2]);
  const barge = sim.movingPlatforms[0];
  assert.ok(barge, "Stage 3 must include moving sluice barges");
  sim.player.x = barge.x + 20;
  sim.player.y = barge.y - sim.player.h;
  sim.player.grounded = true;
  const startPlayerX = sim.player.x;
  for (let i = 0; i < 90; i++) {
    stepSimulation(sim, createIdleInput(), 1 / 60);
  }
  assert.ok(sim.player.x > startPlayerX + 35, "Moving barge must carry player horizontally");
  assert.equal(sim.player.grounded, true, "Player should remain grounded while riding barge");
});
test("Stage 4 pressurized thermal steam vents erupt and rapidly heat the flask", () => {
  const sim = createSimulationState(LEVELS[3]);
  const vent = sim.steamVents[0];
  assert.ok(vent, "Stage 4 must include thermal steam vents");
  let sawTelegraph = false;
  let sawErupt = false;
  let heatedByJet = false;
  for (let i = 0; i < 360; i++) {
    stepSimulation(sim, createIdleInput(), 1 / 60);
    if (vent.state === "telegraph") sawTelegraph = true;
    if (vent.state === "erupt" && getSteamVentHitbox(vent)) {
      sawErupt = true;
      sim.player.x = vent.x + 10;
      sim.player.y = vent.baseY - 60;
      const beforeHeat = sim.player.heat;
      stepSimulation(sim, createIdleInput(), 1 / 60);
      if (sim.player.heat > beforeHeat) heatedByJet = true;
      break;
    }
  }
  assert.equal(sawTelegraph, true, "Steam vent must telegraph before erupting");
  assert.equal(sawErupt, true, "Steam vent must enter erupt state");
  assert.equal(heatedByJet, true, "Erupting steam vent must heat player flask");
});
test("Stage 6 volatile alembic decays purity when uncondensed and locks once isolated", () => {
  const sim = createSimulationState(LEVELS[5]);
  const volatileNode = sim.alembics.find((a) => a.decayRate > 0);
  assert.ok(volatileNode, "Stage 6 must include volatile decaying alembics");
  volatileNode.purity = 50;
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, createIdleInput(), 1 / 60);
  }
  assert.ok(volatileNode.purity < 45, "Uncondensed volatile alembic must lose purity over time");
  volatileNode.isolated = true;
  volatileNode.purity = 100;
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, createIdleInput(), 1 / 60);
  }
  assert.equal(volatileNode.purity, 100, "Isolated volatile alembic must stay locked at 100%");
});
test("Stage 7 & 10 rising silt tide swells upward periodically and recedes cleanly", () => {
  for (const idx of [6, 8, 9]) {
    const sim = createSimulationState(LEVELS[idx]);
    const baseY = LEVELS[idx].siltWaterY;
    let minWaterY = baseY;
    for (let i = 0; i < 540; i++) {
      stepSimulation(sim, createIdleInput(), 1 / 60);
      minWaterY = Math.min(minWaterY, sim.currentWaterY);
    }
    assert.ok(
      minWaterY <= baseY - 48,
      `Stage ${idx + 1} rising silt tide must swell upward significantly`
    );
  }
});
test("HUD phase-completion ring fills and empties with smooth elastic bounce and respects reduced motion", () => {
  const circ = 2 * Math.PI * 17;
  const spring = createPhaseRingSpring(0.98);
  let peakFill = 0;
  let peakScale = 1;
  let settledFill = 0;
  let firstFrameFill = 0;
  for (let i = 0; i < 65; i++) {
    const out = stepPhaseRingSpring(spring, 0, false, 1 / 60, circ, false);
    if (i === 0) firstFrameFill = out.clampedFill;
    peakFill = Math.max(peakFill, spring.fill);
    peakScale = Math.max(peakScale, out.scale);
    settledFill = out.clampedFill;
  }
  assert.ok(firstFrameFill < 0.5, "refill must animate smoothly instead of snapping in 1 frame");
  assert.ok(peakFill > 1.03, `expected elastic overshoot > 1.03 on refill, got ${peakFill}`);
  assert.ok(peakScale > 1.04, `expected radial elastic scale pop > 1.04, got ${peakScale}`);
  assert.ok(Math.abs(settledFill - 1) < 0.03, `ring must settle cleanly near 1.0, got ${settledFill}`);
  const velocities = [];
  let maxEmptyScale = 1;
  for (let i = 1; i <= 240; i++) {
    const progress = i / 240;
    const warning = progress > 0.75;
    const out = stepPhaseRingSpring(spring, progress, warning, 1 / 60, circ, false);
    velocities.push(spring.fillVel);
    maxEmptyScale = Math.max(maxEmptyScale, out.scale);
  }
  const minVel = Math.min(...velocities);
  const maxVel = Math.max(...velocities);
  assert.ok(
    maxVel - minVel > 0.35,
    "emptying motion must have elastic velocity modulation rather than constant linear motion"
  );
  assert.ok(maxEmptyScale > 1.01, "emptying beat pulse should impart subtle elastic bounce");
  assert.ok(spring.fill < 0.08, `ring should empty near 0 by end of phase, got ${spring.fill}`);
  const reduced = createPhaseRingSpring(1);
  const rmOut = stepPhaseRingSpring(reduced, 0, false, 1 / 60, circ, true);
  assert.equal(rmOut.clampedFill, 1);
  assert.equal(rmOut.scale, 1);
  assert.equal(rmOut.dashOffset, 0);
});
test("isolating an alembic to 100% purity emits player coordinates and triggers a compact player-centered elixir-burst distinct from purification pulse", () => {
  const sim = createSimulationState(LEVELS[0]);
  const node = sim.alembics[0];
  sim.activePhase = node.phase;
  sim.phaseTimer = 0;
  sim.player.x = node.x - 110;
  sim.player.y = node.baseY - sim.player.h;
  sim.player.grounded = true;
  sim.player.facing = 1;
  let isolatedEvent;
  for (let i = 0; i < 180 && !isolatedEvent; i++) {
    const events = stepSimulation(
      sim,
      { ...createIdleInput(), condenseHeld: true },
      1 / 60
    );
    isolatedEvent = events.find((e) => e.kind === "elixir_isolated");
  }
  assert.ok(isolatedEvent, "expected elixir_isolated event once alembic reaches 100% purity");
  assert.equal(typeof isolatedEvent.playerX, "number");
  assert.equal(typeof isolatedEvent.playerY, "number");
  assert.ok(
    Math.abs(isolatedEvent.playerX - isolatedEvent.x) > 30,
    "playerX should reflect player position rather than alembic node position"
  );
  const pool = new ParticlePool();
  const burst = pool.emitElixirBurst(
    isolatedEvent.playerX,
    isolatedEvent.playerY,
    isolatedEvent.phase ?? "cyan"
  );
  assert.equal(burst.active, true);
  assert.equal(pool.purificationPulse.active, false, "elixir-burst must remain distinct from stage-clear purification pulse");
  assert.ok(burst.maxRadius < 120, "elixir-burst must remain compact around the player");
  const burstParticles = pool.slots.filter((s) => s.active && s.kind === "elixir_burst");
  assert.ok(burstParticles.length >= 16, "elixir-burst should spawn glinted droplet particles at player position");
  for (let i = 0; i < 40; i++) {
    pool.update(1 / 60);
  }
  assert.equal(burst.active, false, "elixir-burst should complete and deactivate cleanly");
});
test("candidate profile setup validates required details and nickname and persists cleanly", () => {
  const emptyResult = validateCandidateProfile({
    fullName: "   ",
    nickname: "",
    affinityPhase: "cyan",
    experience: "Apprentice",
    bio: ""
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.fullName);
  assert.ok(emptyResult.errors.nickname);
  const badNick = validateCandidateProfile({
    fullName: "Elena Vance",
    nickname: "Bad!@#",
    affinityPhase: "amber",
    experience: "Journeyman",
    bio: ""
  });
  assert.equal(badNick.valid, false);
  assert.ok(badNick.errors.nickname);
  const ok = validateCandidateProfile({
    fullName: "  Elena   Vance ",
    nickname: "  VaporWeaver ",
    affinityPhase: "red",
    experience: "Master",
    bio: "  Steady flask  "
  });
  assert.equal(ok.valid, true);
  assert.ok(ok.profile);
  assert.equal(ok.profile.fullName, "Elena Vance");
  assert.equal(ok.profile.nickname, "VaporWeaver");
  assert.equal(ok.profile.affinityPhase, "red");
  assert.equal(ok.profile.experience, "Master");
  const store = /* @__PURE__ */ new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    }
  };
  saveCandidateProfile(mockStorage, ok.profile);
  const loaded = loadCandidateProfile(mockStorage);
  assert.deepEqual(loaded, ok.profile);
});
test("phase barrier switches and open barrier crossings trigger temporary full-canvas glowing ripples in red, amber, or cyan", () => {
  const sim = createSimulationState(LEVELS[0]);
  const bar = sim.level.barriers[0];
  sim.activePhase = bar.phase;
  sim.phaseTimer = 0;
  sim.player.x = bar.x - sim.player.w - 4;
  sim.player.y = bar.y + bar.h - sim.player.h;
  sim.player.grounded = true;
  let passCount = 0;
  let passEvent;
  for (let i = 0; i < 30; i++) {
    const events = stepSimulation(sim, { ...createIdleInput(), right: true }, 1 / 60);
    for (const ev of events) {
      assert.notEqual(ev.kind, "barrier_scorch", "open matching barrier must never scorch");
      if (ev.kind === "barrier_pass") {
        passCount += 1;
        passEvent = ev;
      }
    }
  }
  assert.equal(passCount, 1, "crossing an open barrier should emit exactly one barrier_pass event");
  assert.equal(passEvent?.phase, bar.phase);
  let switchEvent;
  for (let i = 0; i < 400 && !switchEvent; i++) {
    const events = stepSimulation(sim, createIdleInput(), 1 / 60);
    switchEvent = events.find((e) => e.kind === "phase_switch");
  }
  assert.ok(switchEvent, "expected phase_switch event when active barrier phase flips");
  assert.equal(typeof switchEvent.playerX, "number");
  assert.equal(typeof switchEvent.playerY, "number");
  const pool = new ParticlePool();
  const minFullCanvasDiag = Math.hypot(WORLD_WIDTH, WORLD_HEIGHT);
  for (const phase of ["red", "amber", "cyan"]) {
    const ripple = pool.emitPhaseRipple(640, 360, phase, "barrier_pass");
    assert.equal(ripple.active, true);
    assert.equal(ripple.phase, phase);
    assert.equal(ripple.primary, PHASE_PALETTE[phase].fill);
    assert.equal(ripple.bright, PHASE_PALETTE[phase].bright);
    assert.ok(
      ripple.maxRadius >= minFullCanvasDiag,
      "phase ripple maxRadius must span the entire canvas background"
    );
  }
  for (let i = 0; i < 18; i++) {
    pool.update(1 / 60);
  }
  assert.ok(pool.phaseRipples.every((r) => r.active && r.radius > 200 && r.innerRadius > 40));
  for (let i = 0; i < 60; i++) {
    pool.update(1 / 60);
  }
  assert.ok(pool.phaseRipples.every((r) => !r.active), "temporary phase ripples must deactivate cleanly");
});
test("subtle background silt-drift effect periodically crosses the screen without obscuring gameplay", () => {
  const pool = new ParticlePool();
  let peakActive = 0;
  let maxObservedAlpha = 0;
  let reachedCenterScreen = false;
  for (let i = 0; i < 420; i++) {
    pool.update(1 / 60);
    let activeNow = 0;
    for (const s of pool.siltDriftSlots) {
      if (!s.active) continue;
      activeNow += 1;
      maxObservedAlpha = Math.max(maxObservedAlpha, s.alpha);
      if (s.x > WORLD_WIDTH * 0.35 && s.x < WORLD_WIDTH * 0.65) {
        reachedCenterScreen = true;
      }
    }
    peakActive = Math.max(peakActive, activeNow);
  }
  assert.ok(pool.siltDrift.gustCount >= 1, "expected periodic silt-drift gust to trigger automatically");
  assert.ok(peakActive >= 8, `expected active silt-drift motes during gust, got ${peakActive}`);
  assert.ok(reachedCenterScreen, "silt-drift particles should drift cleanly across the background");
  assert.ok(
    maxObservedAlpha > 0.05 && maxObservedAlpha <= 0.25,
    `silt-drift alpha must remain subtle (0.05..0.25) so gameplay is never obscured, got ${maxObservedAlpha}`
  );
  const firstGustCount = pool.siltDrift.gustCount;
  const firstDirection = pool.siltDrift.direction;
  for (let i = 0; i < 600 && pool.siltDrift.gustCount === firstGustCount; i++) {
    pool.update(1 / 60);
  }
  assert.ok(pool.siltDrift.gustCount > firstGustCount, "expected subsequent periodic silt-drift gust");
  assert.equal(pool.siltDrift.direction, -firstDirection, "periodic gusts should alternate cross-screen flow direction");
});
test("created candidate profile can be edited later while preserving createdAt and validation rules", () => {
  const created = validateCandidateProfile(
    {
      fullName: "Elena Vance",
      nickname: "VaporWeaver",
      affinityPhase: "cyan",
      experience: "Apprentice",
      bio: "Initial note"
    },
    17e11
  );
  assert.equal(created.valid, true);
  assert.ok(created.profile);
  const badEdit = updateCandidateProfile(created.profile, {
    fullName: "Elena Vance",
    nickname: "   ",
    affinityPhase: "amber",
    experience: "Journeyman",
    bio: "Updated"
  });
  assert.equal(badEdit.valid, false);
  assert.ok(badEdit.errors.nickname);
  const edited = updateCandidateProfile(created.profile, {
    fullName: "Elena K. Vance",
    nickname: "AetherAlchemist",
    affinityPhase: "amber",
    experience: "Master",
    bio: "Master of sluices"
  });
  assert.equal(edited.valid, true);
  assert.ok(edited.profile);
  assert.equal(edited.profile.createdAt, 17e11);
  assert.equal(edited.profile.fullName, "Elena K. Vance");
  assert.equal(edited.profile.nickname, "AetherAlchemist");
  assert.equal(edited.profile.affinityPhase, "amber");
  assert.equal(edited.profile.experience, "Master");
  assert.equal(edited.profile.bio, "Master of sluices");
  const store = /* @__PURE__ */ new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    }
  };
  saveCandidateProfile(mockStorage, created.profile);
  saveCandidateProfile(mockStorage, edited.profile);
  assert.deepEqual(loadCandidateProfile(mockStorage), edited.profile);
});
test("custom animated cursor changes color per phase and shifts shape smoothly while condensing vapor", () => {
  const cursor = createCursorState("cyan");
  assert.equal(resolveCursorPhase("playing", "red", "cyan"), "red");
  assert.equal(resolveCursorPhase("playing", "amber", "cyan"), "amber");
  assert.equal(resolveCursorPhase("profile-setup", "cyan", "amber"), "amber");
  for (const phase of ["cyan", "amber", "red"]) {
    const out = stepCursorState(
      cursor,
      {
        x: 400,
        y: 300,
        visible: true,
        phase,
        condensing: false,
        lockedOn: false,
        hoveringInteractive: false,
        overTextInput: false
      },
      1 / 60,
      false
    );
    assert.equal(out.visible, true);
    assert.equal(out.phase, phase);
    assert.equal(out.colorFill, PHASE_PALETTE[phase].fill);
    assert.equal(out.colorBright, PHASE_PALETTE[phase].bright);
  }
  const idleSnapshot = stepCursorState(
    cursor,
    {
      x: 400,
      y: 300,
      visible: true,
      phase: "cyan",
      condensing: false,
      lockedOn: false,
      hoveringInteractive: false,
      overTextInput: false
    },
    1 / 60,
    false
  );
  let condensingOut = idleSnapshot;
  for (let i = 0; i < 30; i++) {
    condensingOut = stepCursorState(
      cursor,
      {
        x: 520,
        y: 340,
        visible: true,
        phase: "amber",
        condensing: true,
        lockedOn: true,
        hoveringInteractive: false,
        overTextInput: false
      },
      1 / 60,
      false
    );
  }
  assert.equal(condensingOut.phase, "amber");
  assert.equal(condensingOut.colorFill, PHASE_PALETTE.amber.fill);
  assert.ok(condensingOut.morph > 0.95, `expected condensing morph near 1, got ${condensingOut.morph}`);
  assert.ok(
    condensingOut.outerScale < idleSnapshot.outerScale - 0.08,
    "condensing should contract outer aperture ring slightly"
  );
  assert.ok(condensingOut.tickInset > 3, "condenser prongs should draw inward while condensing");
  assert.ok(
    condensingOut.coreScaleX < 0.85 && condensingOut.coreScaleY > 1.25,
    "condensing should shift core shape into an elongated droplet/diamond"
  );
  assert.ok(
    condensingOut.innerRingOpacity > idleSnapshot.innerRingOpacity + 0.5,
    "inner vapor compression ring should brighten while condensing"
  );
  let relaxedOut = condensingOut;
  for (let i = 0; i < 45; i++) {
    relaxedOut = stepCursorState(
      cursor,
      {
        x: 520,
        y: 340,
        visible: true,
        phase: "red",
        condensing: false,
        lockedOn: false,
        hoveringInteractive: false,
        overTextInput: false
      },
      1 / 60,
      false
    );
  }
  assert.equal(relaxedOut.colorFill, PHASE_PALETTE.red.fill);
  assert.ok(relaxedOut.morph < 0.02, `expected morph to relax near 0, got ${relaxedOut.morph}`);
  const textInputOut = stepCursorState(
    cursor,
    {
      x: 600,
      y: 200,
      visible: true,
      phase: "cyan",
      condensing: true,
      lockedOn: false,
      hoveringInteractive: false,
      overTextInput: true
    },
    1 / 60,
    true
  );
  assert.equal(textInputOut.visible, false, "custom cursor should yield over text inputs");
  assert.equal(textInputOut.ringX, 600, "reduced motion should snap outer ring 1:1 with pointer");
  assert.equal(textInputOut.outerRotationDeg, 45, "reduced motion should still apply static 45deg condense shift");
});
test("screen-edge chromatic aberration activates strictly above 90% heat with subtle bounded edge dispersion", () => {
  assert.equal(HEAT_ABERRATION_THRESHOLD, 90);
  for (const safeHeat of [0, 50, 89.9, 90]) {
    const m = computeHeatChromaticAberration(safeHeat, 1.25, "playing", false);
    assert.equal(m.active, false, `expected inactive aberration at heat=${safeHeat}`);
    assert.equal(m.intensity, 0);
    assert.equal(m.offsetPx, 0);
  }
  for (const status of ["landing", "title", "stages", "paused", "victory", "defeat"]) {
    const m = computeHeatChromaticAberration(98, 1.25, status, false);
    assert.equal(m.active, false, `aberration must stay off during status=${status}`);
  }
  const m91 = computeHeatChromaticAberration(91, 0, "playing", true);
  const m95 = computeHeatChromaticAberration(95, 0, "playing", true);
  const m99 = computeHeatChromaticAberration(99.5, 0, "playing", true);
  assert.equal(m91.active, true);
  assert.ok(m91.intensity > 0.2 && m95.intensity > m91.intensity && m99.intensity > m95.intensity);
  assert.ok(m91.offsetPx >= 1.5 && m95.offsetPx > m91.offsetPx && m99.offsetPx > m95.offsetPx);
  assert.ok(m99.offsetPx <= 7.5, `chromatic offset should remain subtle (<=7.5px), got ${m99.offsetPx}`);
  assert.ok(m99.edgeBandRatio <= 0.12, `edge band must stay near viewport edges, got ${m99.edgeBandRatio}`);
  assert.ok(m99.redAlpha <= 0.3 && m99.cyanAlpha <= 0.24, "spectral fringe opacity must remain subtle");
  const rmA = computeHeatChromaticAberration(96, 0, "playing", true);
  const rmB = computeHeatChromaticAberration(96, 0.37, "playing", true);
  assert.equal(rmA.intensity, rmB.intensity);
  assert.equal(rmA.offsetPx, rmB.offsetPx);
  const liveA = computeHeatChromaticAberration(96, 0, "playing", false);
  const liveB = computeHeatChromaticAberration(96, 0.12, "playing", false);
  assert.notEqual(liveA.offsetPx, liveB.offsetPx, "live mode should animate subtle thermal shimmer");
});
test("cool-down rate HUD metrics reflect passive/cascade cooling and fade out while condensing", () => {
  const ambient = computeCoolingRateMetrics({
    heat: 45,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: false,
    timeSeconds: 0.5,
    reducedMotion: false
  });
  assert.equal(ambient.visible, true);
  assert.equal(ambient.activelyCooling, true);
  assert.equal(ambient.tier, "ambient");
  assert.equal(ambient.ratePerSec, PASSIVE_COOL_RATE);
  assert.equal(ambient.activeChevrons, 1);
  assert.equal(ambient.label, `-${PASSIVE_COOL_RATE}%/s`);
  assert.ok(ambient.opacity > 0.08 && ambient.opacity <= 0.78, "ambient icon must stay faint");
  const cascade = computeCoolingRateMetrics({
    heat: 60,
    condenseHeld: false,
    inCoolingCascade: true,
    inSteamJet: false,
    timeSeconds: 0.25,
    reducedMotion: true
  });
  assert.equal(cascade.visible, true);
  assert.equal(cascade.tier, "cascade");
  assert.equal(cascade.ratePerSec, PASSIVE_COOL_RATE + CASCADE_COOL_RATE);
  assert.equal(cascade.activeChevrons, 3);
  assert.ok(cascade.normalizedRate === 1);
  assert.ok(cascade.opacity > ambient.opacity * 0.8);
  const paused = computeCoolingRateMetrics({
    heat: 60,
    condenseHeld: true,
    inCoolingCascade: true,
    inSteamJet: false,
    timeSeconds: 0.5,
    reducedMotion: false
  });
  assert.equal(paused.visible, false);
  assert.equal(paused.tier, "paused");
  assert.equal(paused.ratePerSec, 0);
  assert.equal(paused.opacity, 0);
  const suppressed = computeCoolingRateMetrics({
    heat: 55,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: true,
    timeSeconds: 0.5,
    reducedMotion: false
  });
  assert.equal(suppressed.visible, false);
  assert.equal(suppressed.tier, "suppressed");
  assert.equal(suppressed.ratePerSec, 0);
  const liveEarly = computeCoolingRateMetrics({
    heat: 50,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: false,
    timeSeconds: 0.05,
    reducedMotion: false
  });
  const livePeak = computeCoolingRateMetrics({
    heat: 50,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: false,
    timeSeconds: 0.52,
    reducedMotion: false
  });
  assert.ok(livePeak.opacity > liveEarly.opacity, "fading pulse should smoothly rise and fall");
  const rmA = computeCoolingRateMetrics({
    heat: 50,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: false,
    timeSeconds: 0.05,
    reducedMotion: true
  });
  const rmB = computeCoolingRateMetrics({
    heat: 50,
    condenseHeld: false,
    inCoolingCascade: false,
    inSteamJet: false,
    timeSeconds: 0.52,
    reducedMotion: true
  });
  assert.equal(rmA.opacity, rmB.opacity);
  assert.equal(rmA.translateY, 0);
  const sim = createSimulationState(LEVELS[0]);
  const idleSnap = buildHudSnapshot(sim);
  assert.equal(idleSnap.condenseHeld, false);
  const holdInput = createIdleInput();
  holdInput.condenseHeld = true;
  stepSimulation(sim, holdInput, 1 / 60, false);
  const holdSnap = buildHudSnapshot(sim);
  assert.equal(holdSnap.condenseHeld, true);
});
test("phase-switch screen shake triggers shortly on phase flip, scales with switch energy, and respects reduced motion", () => {
  const simLow = createSimulationState(LEVELS[0]);
  const simHigh = createSimulationState(LEVELS[9]);
  stepSimulation(simLow, createIdleInput(), 1, false);
  const beforeSwitch = computePhaseSwitchShake(simLow, false, false);
  assert.equal(beforeSwitch.active, false);
  assert.equal(beforeSwitch.x, 0);
  assert.equal(beforeSwitch.y, 0);
  let switchedLow = false;
  for (let i = 0; i < 300; i++) {
    const events = stepSimulation(simLow, createIdleInput(), 0.02, false);
    if (events.some((e) => e.kind === "phase_switch")) {
      switchedLow = true;
      break;
    }
  }
  assert.ok(switchedLow, "Stage 1 should emit phase_switch");
  const shakeLow = computePhaseSwitchShake(simLow, false, false);
  assert.equal(shakeLow.active, true);
  assert.ok(shakeLow.amplitude > 0.7 && shakeLow.amplitude < 2.2, "Stage 1 switch shake should stay subtle");
  assert.ok(Math.hypot(shakeLow.x, shakeLow.y) > 0.1, "shake offset should be non-zero right after switch");
  let switchedHigh = false;
  for (let i = 0; i < 200; i++) {
    const stepInput = createIdleInput();
    if (simHigh.phaseTimer >= simHigh.level.phaseDuration - 0.04) {
      simHigh.player.heat = 75;
      stepInput.condenseHeld = true;
    }
    const events = stepSimulation(simHigh, stepInput, 0.02, false);
    if (events.some((e) => e.kind === "phase_switch")) {
      switchedHigh = true;
      break;
    }
  }
  assert.ok(switchedHigh, "Stage 10 should emit phase_switch");
  const shakeHigh = computePhaseSwitchShake(simHigh, false, false);
  assert.equal(shakeHigh.active, true);
  assert.ok(
    computePhaseSwitchEnergy(simHigh) > computePhaseSwitchEnergy(simLow),
    "faster/multi-barrier heated switch should have higher switch energy"
  );
  assert.ok(
    shakeHigh.amplitude > shakeLow.amplitude,
    "higher-energy switch should produce stronger shake amplitude"
  );
  assert.ok(shakeHigh.amplitude <= 3, "switch shake must remain subtle (<=3px)");
  for (let i = 0; i < 20; i++) {
    stepSimulation(simLow, createIdleInput(), 0.02, false);
  }
  const afterDecay = computePhaseSwitchShake(simLow, false, false);
  assert.equal(afterDecay.active, false);
  assert.equal(afterDecay.x, 0);
  assert.equal(afterDecay.y, 0);
  assert.equal(computePhaseSwitchShake(simHigh, true, false).active, false);
  assert.equal(computePhaseSwitchShake(simHigh, false, true).active, false);
});

test("phase-barrier radial vignette flash matches phase color, stays subtle, and is frame-rate independent", () => {
  for (const phase of ["cyan", "amber", "red"]) {
    const pool = new ParticlePool();
    pool.emitBarrierVignetteFlash(phase);
    assert.equal(pool.barrierVignette.active, true);
    assert.equal(pool.barrierVignette.phase, phase);
    assert.equal(pool.barrierVignette.primary, PHASE_PALETTE[phase].fill);

    // Advance to peak (~0.06s)
    pool.update(0.06);
    const peakMetrics = computeBarrierVignetteMetrics(pool.barrierVignette, false);
    assert.equal(peakMetrics.active, true);
    assert.equal(peakMetrics.primary, PHASE_PALETTE[phase].fill);
    assert.ok(peakMetrics.alpha > 0.1 && peakMetrics.alpha <= 0.24, "vignette flash must stay subtle");
    assert.ok(peakMetrics.innerRadius >= 240, "center of playfield must stay clear");

    // Reduced motion softens peak opacity and keeps static inner radius
    const rmMetrics = computeBarrierVignetteMetrics(pool.barrierVignette, true);
    assert.ok(rmMetrics.alpha > 0 && rmMetrics.alpha <= 0.14);
  }

  // Frame-rate independence: 0.20s simulated at 30Hz (6 steps), 60Hz (12 steps), and 120Hz (24 steps)
  const pool30 = new ParticlePool();
  const pool60 = new ParticlePool();
  const pool120 = new ParticlePool();
  pool30.emitBarrierVignetteFlash("amber");
  pool60.emitBarrierVignetteFlash("amber");
  pool120.emitBarrierVignetteFlash("amber");

  for (let i = 0; i < 6; i++) pool30.update(0.2 / 6);
  for (let i = 0; i < 12; i++) pool60.update(0.2 / 12);
  for (let i = 0; i < 24; i++) pool120.update(0.2 / 24);

  const m30 = computeBarrierVignetteMetrics(pool30.barrierVignette, false);
  const m60 = computeBarrierVignetteMetrics(pool60.barrierVignette, false);
  const m120 = computeBarrierVignetteMetrics(pool120.barrierVignette, false);

  assert.ok(Math.abs(m30.alpha - m60.alpha) < 1e-9, "30Hz and 60Hz vignette alpha must match");
  assert.ok(Math.abs(m60.alpha - m120.alpha) < 1e-9, "60Hz and 120Hz vignette alpha must match");
  assert.ok(Math.abs(m30.innerRadius - m120.innerRadius) < 1e-9, "radial geometry must be frame-rate independent");

  // Deactivates cleanly after duration (0.42s) and resets on clear()
  pool60.update(0.3);
  assert.equal(pool60.barrierVignette.active, false);
  assert.equal(computeBarrierVignetteMetrics(pool60.barrierVignette, false).active, false);

  pool30.clear();
  assert.equal(pool30.barrierVignette.active, false);
  assert.equal(pool30.barrierVignette.elapsed, 0);
});

test("10 default anime avatars, custom avatar sanitization, and per-candidate avatar persistence", () => {
  assert.equal(ANIME_AVATARS.length, 10, "Must provide exactly 10 default anime-style avatars");
  const ids = new Set(ANIME_AVATARS.map((a) => a.id));
  assert.equal(ids.size, 10, "All 10 anime avatar IDs must be unique");

  for (const av of ANIME_AVATARS) {
    const svg = renderAnimePresetSvg(av.id, 48);
    assert.ok(svg.includes("<svg") && svg.includes("</svg>"), `Avatar ${av.id} must render SVG`);
  }

  // Selecting an anime preset saves and loads per candidate
  const chosenAvatar = { kind: "preset", id: ANIME_AVATARS[4].id };
  const created = validateCandidateProfile({
    fullName: "Hana Takahashi",
    nickname: "HanaChan",
    affinityPhase: "cyan",
    experience: "Journeyman",
    bio: "Anime alchemist",
    avatar: chosenAvatar
  });
  assert.equal(created.valid, true);
  assert.deepEqual(created.profile.avatar, chosenAvatar);

  // Customizing with an image data URL validates cleanly and renders <img>
  const customAvatar = {
    kind: "custom",
    dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    presetFallbackId: ANIME_AVATARS[2].id
  };
  const updated = updateCandidateProfile(created.profile, {
    fullName: "Hana Takahashi",
    nickname: "HanaChan",
    affinityPhase: "red",
    experience: "Master",
    bio: "Custom portrait",
    avatar: customAvatar
  });
  assert.equal(updated.valid, true);
  assert.deepEqual(updated.profile.avatar, customAvatar);
  assert.ok(renderAvatarHtml(customAvatar, { alt: "Hana" }).includes("<img"));

  // Invalid avatar URL falls back safely to default preset
  const sanitizedBad = sanitizeAvatar({ kind: "custom", dataUrl: "javascript:alert(1)" });
  assert.equal(sanitizedBad.kind, "preset");
  assert.equal(sanitizedBad.id, ANIME_AVATARS[0].id);

  // Storage round-trip preserves avatar
  const store = new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => { store.set(k, v); }
  };
  saveCandidateProfile(mockStorage, updated.profile);
  const loaded = loadCandidateProfile(mockStorage);
  assert.deepEqual(loaded.avatar, customAvatar);
});

test("automatic gameplay score calculation updates total & lastScore dynamically across victories and attempts", () => {
  const fastClean = calculateRunScore({
    levelIndex: 0,
    difficulty: "Starter",
    outcome: "victory",
    elapsed: 14,
    isolatedCount: 3,
    totalAlembics: 3,
    integrity: 3,
    peakHeat: 25
  });
  const slowHot = calculateRunScore({
    levelIndex: 0,
    difficulty: "Starter",
    outcome: "victory",
    elapsed: 48,
    isolatedCount: 3,
    totalAlembics: 3,
    integrity: 1,
    peakHeat: 92
  });
  const defeatPartial = calculateRunScore({
    levelIndex: 0,
    difficulty: "Starter",
    outcome: "defeat",
    elapsed: 18,
    isolatedCount: 2,
    totalAlembics: 3,
    integrity: 0,
    peakHeat: 100
  });

  assert.ok(fastClean > slowHot, "faster/cooler/full-integrity clear must yield higher score");
  assert.ok(slowHot > defeatPartial && defeatPartial > 0, "victory must outscore partial defeat attempt");
  assert.equal(getScoreGrade(fastClean, "victory"), "S");
  assert.equal(getScoreGrade(defeatPartial, "defeat"), "D");
  assert.equal(formatScore(fastClean), fastClean.toLocaleString("en-US"));

  let progress = createEmptyProgress();
  assert.equal(getTotalScore(progress), 0);
  assert.equal(progress.lastScore, null);

  // Defeat attempt updates lastScore dynamically without inflating cleared stage bests
  progress = recordAttemptScore(progress, defeatPartial);
  assert.equal(progress.lastScore, defeatPartial);
  assert.equal(getTotalScore(progress), 0);

  // Clearing Stage 1 updates bestScores[0], lastScore, and totalScore
  progress = recordStageCleared(progress, 0, 48, LEVELS.length, slowHot);
  assert.equal(progress.bestScores[0], slowHot);
  assert.equal(progress.lastScore, slowHot);
  assert.equal(getTotalScore(progress), slowHot);

  // Beating Stage 1 with better performance raises bestScores[0] and totalScore
  progress = recordStageCleared(progress, 0, 14, LEVELS.length, fastClean);
  assert.equal(progress.bestScores[0], fastClean);
  assert.equal(progress.lastScore, fastClean);
  assert.equal(getTotalScore(progress), fastClean);

  // Clearing Stage 2 accumulates into totalScore and persists through storage
  const stage2Score = calculateRunScore({
    levelIndex: 1,
    difficulty: "Standard",
    outcome: "victory",
    elapsed: 22,
    isolatedCount: 3,
    totalAlembics: 3,
    integrity: 3,
    peakHeat: 40
  });
  progress = recordStageCleared(progress, 1, 22, LEVELS.length, stage2Score);
  assert.equal(getTotalScore(progress), fastClean + stage2Score);

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v); }
  };
  saveProgress(mockStorage, progress);
  const restored = loadProgress(mockStorage, LEVELS.length);
  assert.equal(getTotalScore(restored), fastClean + stage2Score);
  assert.equal(restored.lastScore, stage2Score);
});

test("secondary heat-venting HUD pulse icon glows in cooling zones and respects reduced motion", () => {
  // Outside cooling zone: dormant, zero glow, unit scale
  const idle = computeHeatVentPulseMetrics({
    inCoolingCascade: false,
    heat: 65,
    timeSeconds: 0.4,
    reducedMotion: false
  });
  assert.equal(idle.active, false);
  assert.equal(idle.glowStrength, 0);
  assert.equal(idle.ringOpacity, 0);
  assert.equal(idle.scale, 1);

  // Inside cooling zone: active ice-cyan glow with smooth pulsing
  const valley = computeHeatVentPulseMetrics({
    inCoolingCascade: true,
    heat: 65,
    timeSeconds: 0,
    reducedMotion: false
  });
  const peak = computeHeatVentPulseMetrics({
    inCoolingCascade: true,
    heat: 65,
    timeSeconds: 0.5 / 2.2,
    reducedMotion: false
  });
  assert.equal(valley.active, true);
  assert.equal(peak.active, true);
  assert.equal(peak.color, "#8CEEFF");
  assert.ok(valley.glowStrength > 0.5 && peak.glowStrength > valley.glowStrength);
  assert.ok(peak.scale > valley.scale && peak.ringOpacity > valley.ringOpacity);

  // Reduced motion keeps steady glow without scale oscillation
  const rmA = computeHeatVentPulseMetrics({
    inCoolingCascade: true,
    heat: 65,
    timeSeconds: 0,
    reducedMotion: true
  });
  const rmB = computeHeatVentPulseMetrics({
    inCoolingCascade: true,
    heat: 65,
    timeSeconds: 0.5 / 2.2,
    reducedMotion: true
  });
  assert.equal(rmA.active, true);
  assert.equal(rmA.scale, 1);
  assert.equal(rmA.glowStrength, rmB.glowStrength);
  assert.equal(rmA.opacity, rmB.opacity);
});

test("fog-of-war activates strictly above 70% heat, tightens visibility as heat rises, and respects title/reduced-motion", () => {
  assert.equal(HEAT_FOG_THRESHOLD, 70);
  const sim = createSimulationState(LEVELS[0]);

  // Inactive at or below 70% heat
  for (const safeHeat of [0, 45, 70]) {
    sim.player.heat = safeHeat;
    const fog = computeHeatFogOfWar(sim, false, false);
    assert.equal(fog.active, false, `fog must stay off at heat=${safeHeat}`);
    assert.equal(fog.outerOpacity, 0);
  }

  // Suppressed in title/landing mode even when hot
  sim.player.heat = 95;
  assert.equal(computeHeatFogOfWar(sim, true, false).active, false);

  // Activates >70% and progressively shrinks clear radius while thickening outer fog toward 100%
  sim.player.heat = 75;
  const fog75 = computeHeatFogOfWar(sim, false, true);
  sim.player.heat = 95;
  const fog95 = computeHeatFogOfWar(sim, false, true);

  assert.equal(fog75.active, true);
  assert.equal(fog95.active, true);
  assert.equal(fog95.playerX, sim.player.x + sim.player.w / 2);
  assert.equal(fog95.playerY, sim.player.y + sim.player.h / 2);
  assert.ok(fog95.clearRadius < fog75.clearRadius, "higher heat should shrink clear visibility pocket");
  assert.ok(fog95.clearRadius >= 115, "immediate player surroundings must remain legible");
  assert.ok(fog95.outerOpacity > fog75.outerOpacity && fog95.outerOpacity <= 0.94);

  // Reduced motion eliminates breathing oscillation
  sim.waterTime = 0.2;
  const rmA = computeHeatFogOfWar(sim, false, true);
  sim.waterTime = 1.4;
  const rmB = computeHeatFogOfWar(sim, false, true);
  assert.equal(rmA.clearRadius, rmB.clearRadius);
});

test("real-time sub-stepped physics prevents high-velocity tunneling on thin platforms", () => {
  const plan = computePhysicsSubsteps(0.05);
  assert.ok(plan.steps >= 6, "50ms frame spike must subdivide into crisp <=120Hz substeps");
  assert.ok(plan.stepDt <= 1 / 120 + 1e-9);

  const sim = createSimulationState(LEVELS[0]);
  const plat = LEVELS[0].platforms.find((p) => p.oneWay) ?? LEVELS[0].platforms[0];
  sim.player.x = plat.x + plat.w / 2 - sim.player.w / 2;
  sim.player.y = plat.y - sim.player.h - 14;
  sim.player.vy = MAX_FALL_SPEED;
  sim.player.grounded = false;

  const events = stepSimulation(sim, createIdleInput(), 0.05, false);
  assert.equal(sim.player.grounded, true, "fast falling player should land cleanly on thin platform without tunneling");
  assert.equal(sim.player.y + sim.player.h, plat.y);
  assert.ok(events.some((e) => e.kind === "land"), "landing event fires immediately on impact frame");
});

test("3D dynamic ground shadow scales with elevation and smooth phase transitions interpolate colors", () => {
  const sim = createSimulationState(LEVELS[0]);
  const plat = LEVELS[0].platforms[0];
  const groundedShadow = computeEntityGroundShadow(
    plat.x + 20,
    sim.player.w,
    plat.y,
    sim.level,
    sim.movingPlatforms,
    sim.currentWaterY
  );
  const highShadow = computeEntityGroundShadow(
    plat.x + 20,
    sim.player.w,
    plat.y - 120,
    sim.level,
    sim.movingPlatforms,
    sim.currentWaterY
  );
  assert.equal(groundedShadow.active, true);
  assert.equal(groundedShadow.surfaceY, plat.y);
  assert.ok(groundedShadow.alpha > highShadow.alpha, "shadow softens as player rises higher");
  assert.ok(groundedShadow.radiusX > highShadow.radiusX, "shadow tightens as player rises higher");

  sim.phaseTransition = { fromPhase: "cyan", toPhase: "amber", progress: 0.5 };
  const midColor = computeSmoothPhaseColor(sim);
  sim.phaseTransition = { fromPhase: "cyan", toPhase: "amber", progress: 1 };
  const endColor = computeSmoothPhaseColor(sim);
  assert.notEqual(midColor.fill, endColor.fill, "mid-transition color smoothly interpolates toward target phase");
});

test("particle pool supports rising expanding smoke plumes for steam and thermal effects", () => {
  const pool = new ParticlePool();
  pool.spawn("smoke", 200, 300, 0, -20, 0.8, 6, "rgba(220, 220, 220, 0.35)");
  const smoke = pool.slots[0];
  const initialY = smoke.y;
  const initialSize = smoke.size;
  pool.update(0.2);
  assert.equal(smoke.active, true);
  assert.ok(smoke.y < initialY, "smoke plume rises upward");
  assert.ok(smoke.size > initialSize, "smoke plume expands naturally as it disperses");
});

test("HUD phase cycle indicator triggers smooth pulse ring and radial particle sparks across red, amber, and cyan shifts", () => {
  const fx = createPhaseShiftEffects("cyan");
  assert.equal(fx.pulseActive, false);

  for (const nextPhase of ["amber", "red", "cyan"]) {
    const pal = PHASE_PALETTE[nextPhase];
    const startOut = stepPhaseShiftEffects(fx, nextPhase, 1 / 60, false, false);
    assert.equal(startOut.activePhase, nextPhase);
    assert.equal(startOut.pulseActive, true, `shift to ${nextPhase} must start smooth pulse animation`);
    assert.equal(startOut.phaseColor, pal.fill);
    assert.equal(startOut.phaseBright, pal.bright);
    assert.ok(startOut.ringScale >= 0.92 && startOut.ringOpacity > 0.1);
    assert.ok(startOut.dialGlowOpacity > 0.15);

    const activeSparks = startOut.sparks.filter((s) => s.active);
    assert.equal(activeSparks.length, HUD_PHASE_SPARK_COUNT, `shift to ${nextPhase} emits all radial sparks`);
    assert.ok(
      activeSparks.some((s) => s.color === pal.bright || s.color === pal.fill),
      "HUD sparks match active phase palette"
    );

    const firstRadialDist = Math.hypot(activeSparks[0].x - 20, activeSparks[0].y - 20);
    let midOut = startOut;
    let peakDialGlow = startOut.dialGlowOpacity;
    for (let i = 0; i < 12; i++) {
      midOut = stepPhaseShiftEffects(fx, nextPhase, 1 / 60, false, false);
      peakDialGlow = Math.max(peakDialGlow, midOut.dialGlowOpacity);
    }
    assert.ok(peakDialGlow > 0.5, "phase shift glow flare rises brightly during pulse");
    const laterRadialDist = Math.hypot(midOut.sparks[0].x - 20, midOut.sparks[0].y - 20);
    assert.ok(laterRadialDist > firstRadialDist, "sparks radiate outward around HUD dial");
    assert.ok(midOut.ringScale > startOut.ringScale, "pulse shock-ring expands smoothly outward");

    // Finish full animation cycle so sparks and pulse settle cleanly
    let endOut = midOut;
    for (let i = 0; i < 55; i++) {
      endOut = stepPhaseShiftEffects(fx, nextPhase, 1 / 60, false, false);
    }
    assert.equal(endOut.pulseActive, false, "pulse cleanly completes after duration");
    assert.equal(endOut.ringOpacity, 0);
    assert.ok(endOut.sparks.every((s) => !s.active), "sparks retire cleanly after lifetime");
  }

  // Reduced motion disables pulse ring & sparks while preserving clean phase state
  const rmOut = stepPhaseShiftEffects(fx, "red", 1 / 60, true, true);
  assert.equal(rmOut.activePhase, "red");
  assert.equal(rmOut.pulseActive, false);
  assert.equal(rmOut.ringOpacity, 0);
  assert.equal(rmOut.glyphScale, 1);
  assert.ok(rmOut.sparks.every((s) => !s.active));
});

test("lingering player ghost trail silhouettes spawn, tint, fade smoothly, and expire across red, amber, and cyan phase shifts", () => {
  const pool = new ParticlePool();
  const sim = createSimulationState(LEVELS[0]);
  sim.player.vx = 240;

  for (const phase of ["red", "amber", "cyan"]) {
    pool.clear();
    const pal = PHASE_PALETTE[phase];
    const primary = pool.emitPhaseGhostTrail(sim.player, phase);
    assert.ok(primary && primary.active);

    const activeAtStart = pool.phaseGhostSlots.filter((g) => g.active);
    assert.ok(activeAtStart.length >= 3, `expected staggered ghost silhouettes on shift to ${phase}`);
    assert.equal(pool.phaseGhostSlots.length, PHASE_GHOST_SLOTS);

    const mStart = computePhaseGhostMetrics(primary);
    assert.equal(mStart.active, true);
    assert.equal(mStart.phase, phase);
    assert.equal(mStart.fillColor, pal.fill);
    assert.equal(mStart.brightColor, pal.bright);

    // Advance motion while follow-on phase window captures additional trail snapshots
    for (let i = 0; i < 10; i++) {
      sim.player.x += 4;
      pool.capturePhaseGhostTrail(sim.player, 1 / 60);
      pool.update(1 / 60);
    }
    const afterMotionCount = pool.phaseGhostSlots.filter((g) => g.active).length;
    assert.ok(afterMotionCount > 3, "trailing ghost silhouettes capture player motion after phase switch");

    const mMid = computePhaseGhostMetrics(primary);
    assert.ok(mMid.alpha < mStart.alpha && mMid.alpha > 0.05, "ghost silhouettes fade gradually over time");
    assert.ok(mMid.scaleExpand > mStart.scaleExpand, "fading ghost silhouettes expand softly");

    // Advance beyond PHASE_GHOST_DURATION so silhouettes linger then vanish cleanly
    const expireSteps = Math.ceil((PHASE_GHOST_DURATION + 0.25) * 60);
    for (let i = 0; i < expireSteps; i++) {
      pool.capturePhaseGhostTrail(sim.player, 1 / 60);
      pool.update(1 / 60);
    }
    assert.ok(pool.phaseGhostSlots.every((g) => !g.active), `all ${phase} ghost silhouettes expire cleanly`);
  }
});

test("split-time comparison tracks isolation splits, gold segment deltas, PB pacing deltas, and live HUD metrics", () => {
  // 1. Physics simulation records splitTimes & splitNodes when an elixir is isolated
  const sim = createSimulationState(LEVELS[0]);
  const node = sim.alembics[0];
  sim.activePhase = node.phase;
  sim.player.x = node.x;
  sim.player.y = node.baseY - sim.player.h;
  node.purity = 98;
  const input = { ...createIdleInput(), condenseHeld: true };
  stepSimulation(sim, input, 0.05, false);
  stepSimulation(sim, input, 0.05, false);
  assert.equal(sim.splitTimes.length, 1, "isolating an alembic records split timestamp");
  assert.equal(sim.splitNodes[0].phase, node.phase);
  const summarySnap = buildRunSummary(sim, null);
  assert.equal(summarySnap.splitTimes.length, 1);

  // 2. Store persistence & baseline comparison across multiple runs
  let store = createEmptySplitStore();
  // First victory sets PB splits [5.0, 12.0, 20.0] and Gold segments [5.0, 7.0, 8.0]
  store = commitRunSplits(store, 0, [5.0, 12.0, 20.0], true);
  const baseRec = getStageSplitRecord(store, 0);
  assert.deepEqual(baseRec.pbSplits, [5.0, 12.0, 20.0]);
  assert.deepEqual(baseRec.goldSegments, [5.0, 7.0, 8.0]);

  // Second run: split 1 slower (6.0), split 2 faster segment (5.5 => cum 11.5 beats PB & Gold!), split 3 slower (21.0 => not new PB)
  const comp = evaluateSplitComparison([6.0, 11.5, 21.0], sim.alembics, baseRec, 3);
  assert.equal(comp.rows.length, 3);
  assert.equal(comp.rows[0].pbDelta, 1.0);
  assert.equal(comp.rows[0].beatExistingGold, false);
  assert.equal(formatSplitDelta(comp.rows[0].pbDelta), "+1.00s");

  assert.ok(Math.abs(comp.rows[1].pbDelta - -0.5) < 1e-6);
  assert.ok(Math.abs(comp.rows[1].goldDelta - -1.5) < 1e-6);
  assert.equal(comp.rows[1].beatExistingGold, true, "segment 5.5s < prior 7.0s earns Gold");
  assert.equal(comp.rows[1].isAheadOfPb, true);
  assert.equal(comp.goldCount, 1);
  assert.equal(comp.isNewPb, false);

  // Committing updates goldSegments[1] -> 5.5 while preserving faster PB total 20.0
  store = commitRunSplits(store, 0, [6.0, 11.5, 21.0], true);
  const updatedRec = getStageSplitRecord(store, 0);
  assert.equal(updatedRec.goldSegments[1], 5.5);
  assert.equal(updatedRec.pbTotalTime, 20.0);

  // 3. Live HUD metrics reflect completed split Gold & PB deltas
  const live = computeLiveSplitHudMetrics({
    elapsed: 12.5,
    splitTimes: [6.0, 11.5],
    totalAlembics: 3,
    baselineRecord: baseRec
  });
  assert.equal(live.splitHeading, "Split 3/3");
  assert.equal(live.segmentClock, "0:01.00");
  assert.equal(live.pbLabel, "PB -0.50s");
  assert.equal(live.pbTone, "ahead");
  assert.equal(live.goldLabel, "★ -1.50s");
  assert.equal(live.goldTone, "gold");

  // 4. LocalStorage round-trip persistence
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  saveSplitStore(mockStorage, store);
  const restored = loadSplitStore(mockStorage, 10);
  assert.equal(restored.stages[0].pbTotalTime, 20.0);
  assert.equal(restored.stages[0].goldSegments[1], 5.5);
});

test("speedrun segment timer breakdown builds mid-run pause and post-run summary timing splits accurately", () => {
  const baseline = {
    pbTotalTime: 20.0,
    pbSplits: [5.0, 12.0, 20.0],
    goldSegments: [4.5, 6.0, 7.5]
  };
  const splitNodes = LEVELS[0].alembics.map((a) => ({ id: a.id, label: a.label, phase: a.phase }));

  // Mid-run pause after isolating 1st elixir at 4.0s (beats gold 4.5s!) and spending 7.0s in 2nd segment (elapsed 11.0s)
  const pausedBreakdown = buildSegmentTimerBreakdown({
    elapsed: 11.0,
    splitTimes: [4.0],
    splitNodes: splitNodes.slice(0, 1),
    levelAlembics: LEVELS[0].alembics,
    baselineRecord: baseline,
    totalAlembics: 3,
    isPaused: true
  });
  assert.equal(pausedBreakdown.completedCount, 1);
  assert.equal(pausedBreakdown.sumOfBest, 18.0);
  assert.equal(pausedBreakdown.fastestDuration, 4.0);
  assert.equal(pausedBreakdown.segments[0].status, "completed");
  assert.equal(pausedBreakdown.segments[0].beatExistingGold, true);
  assert.equal(pausedBreakdown.segments[0].duration, 4.0);
  assert.equal(pausedBreakdown.segments[1].status, "active");
  assert.equal(pausedBreakdown.segments[1].duration, 7.0);
  assert.ok(Math.abs(pausedBreakdown.segments[1].goldDelta - 1.0) < 1e-6, "active segment behind gold shows positive delta");
  assert.equal(pausedBreakdown.segments[2].status, "pending");
  assert.equal(pausedBreakdown.segments[2].duration, null);

  // Full victory summary breakdown: splits [4.0, 9.5, 19.0] -> segments [4.0, 5.5, 9.5]
  const summaryBreakdown = buildSegmentTimerBreakdown({
    elapsed: 19.0,
    splitTimes: [4.0, 9.5, 19.0],
    splitNodes,
    levelAlembics: LEVELS[0].alembics,
    baselineRecord: baseline,
    totalAlembics: 3,
    isPaused: false
  });
  assert.equal(summaryBreakdown.completedCount, 3);
  assert.equal(summaryBreakdown.fastestIndex, 0);
  assert.equal(summaryBreakdown.segments[0].isFastest, true);
  assert.equal(summaryBreakdown.segments[1].beatExistingGold, true);
  assert.equal(summaryBreakdown.segments[2].beatExistingGold, false);
  assert.equal(summaryBreakdown.segments[2].barPct, 100);
  assert.equal(
    summaryBreakdown.segments.reduce((sum, s) => sum + s.sharePct, 0),
    100
  );
});

test("personal-best ghost replay system records keyframes, retains faster runs, interpolates playback, and fades after finish", () => {
  const sim = createSimulationState(LEVELS[0]);
  const recorder = createGhostRecorder();
  const rightInput = { ...createIdleInput(), right: true };

  // Record 20 frames across ~1.0s of movement
  recordGhostSample(recorder, sim, true);
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, rightInput, 1 / 60, false);
    recordGhostSample(recorder, sim, false);
  }
  recordGhostSample(recorder, sim, true);

  assert.ok(recorder.frames.length >= 18 && recorder.frames.length <= 26, `expected ~20Hz sampling, got ${recorder.frames.length}`);
  assert.equal(recorder.frames[0][0], 0);
  const startX = recorder.frames[0][1];
  const endX = recorder.frames[recorder.frames.length - 1][1];
  assert.ok(endX > startX + 80, "ghost frames track player progression accurately");

  // Save PB ghost and ensure slower clear does NOT overwrite faster PB
  let store = createEmptyGhostStore();
  store = commitStagePbGhost(store, 0, sim.elapsed, recorder.frames);
  const saved = getStagePbGhost(store, 0);
  assert.ok(saved && saved.duration > 0.9);

  const slowerFrames = [[0, 10, 10, 1, 1, 1, 0, 0], [5.0, 20, 20, 1, 1, 1, 0, 0]];
  store = commitStagePbGhost(store, 0, 5.0, slowerFrames);
  assert.equal(getStagePbGhost(store, 0).frames.length, saved.frames.length, "slower run must preserve faster PB ghost");

  // Smooth linear interpolation mid-run + fade out cleanly after PB duration
  const pose = createEmptyGhostPose();
  sampleGhostPoseAtTime(saved, saved.duration * 0.5, pose);
  assert.equal(pose.active, true);
  assert.equal(pose.finished, false);
  assert.ok(pose.x > startX && pose.x < endX, "playback interpolates between sampled keyframes");

  sampleGhostPoseAtTime(saved, saved.duration + GHOST_POST_FINISH_FADE * 0.5, pose);
  assert.equal(pose.active, true);
  assert.equal(pose.finished, true);
  assert.ok(pose.alpha > 0 && pose.alpha < 0.56, "ghost fades smoothly after reaching PB finish");

  sampleGhostPoseAtTime(saved, saved.duration + GHOST_POST_FINISH_FADE + 0.1, pose);
  assert.equal(pose.active, false, "ghost hides cleanly after finish fade completes");

  // Storage round-trip
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  saveGhostStore(mockStorage, store);
  const restored = loadGhostStore(mockStorage, 10);
  assert.equal(getStagePbGhost(restored, 0).duration, saved.duration);
  assert.equal(getStagePbGhost(restored, 0).frames.length, saved.frames.length);
});

test("local speedrun leaderboard records, ranks, caps top stage clears with splits, and persists cleanly", () => {
  let board = createEmptyLeaderboard();

  const slow = recordLeaderboardRun(board, {
    stageIndex: 0,
    elapsed: 24.5,
    splitTimes: [7.0, 15.2, 24.5],
    splitNodes: LEVELS[0].alembics,
    score: 1850,
    peakHeat: 42,
    integrity: 3,
    candidateName: "Mina",
    recordedAt: 1000
  });
  board = slow.board;
  assert.equal(slow.rank, 1);
  assert.equal(slow.isNewRecord, true);

  const fast = recordLeaderboardRun(board, {
    stageIndex: 0,
    elapsed: 19.2,
    splitTimes: [5.5, 12.0, 19.2],
    splitNodes: LEVELS[0].alembics,
    score: 2140,
    peakHeat: 35,
    integrity: 3,
    candidateName: "Akane",
    recordedAt: 2000
  });
  board = fast.board;
  assert.equal(fast.rank, 1, "faster completion time takes rank #1");
  assert.equal(fast.isNewRecord, true);

  const stageRows = getStageLeaderboard(board, 0);
  assert.equal(stageRows.length, 2);
  assert.equal(stageRows[0].candidateName, "Akane");
  assert.deepEqual(stageRows[0].segments.map((s) => Math.round(s * 10) / 10), [5.5, 6.5, 7.2]);

  // Fill beyond max top-10 capacity and ensure slowest overflow run is pruned cleanly
  for (let i = 0; i < 12; i++) {
    board = recordLeaderboardRun(board, {
      stageIndex: 0,
      elapsed: 21.0 + i,
      splitTimes: [6.0, 13.0, 21.0 + i],
      score: 1900,
      candidateName: `Runner-${i}`,
      recordedAt: 3000 + i
    }).board;
  }
  const capped = getStageLeaderboard(board, 0);
  assert.equal(capped.length, LEADERBOARD_MAX_ENTRIES_PER_STAGE);
  assert.equal(capped[0].elapsed, 19.2);

  // Sum of stage records returns aggregate only when all stages have at least one record
  assert.equal(getLeaderboardOverview(board, LEVELS.length).sumOfStageRecords, null);
  for (let s = 1; s < LEVELS.length; s++) {
    board = recordLeaderboardRun(board, {
      stageIndex: s,
      elapsed: 20 + s,
      splitTimes: [6, 12, 20 + s],
      score: 2000
    }).board;
  }
  const overview = getLeaderboardOverview(board, LEVELS.length);
  assert.equal(overview.clearedWithRecords, LEVELS.length);
  assert.ok(overview.sumOfStageRecords > 0);

  // Persistence round-trip
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  saveLeaderboard(mockStorage, board);
  const restored = loadLeaderboard(mockStorage, LEVELS.length);
  assert.equal(getStageLeaderboard(restored, 0)[0].candidateName, "Akane");
  assert.equal(getStageLeaderboard(restored, 0)[0].splitTimes.length, 3);
});

test("SoundEngine applies distinct acoustic resonance frequencies and filter sweeps across red, amber, and cyan phases", () => {
  const redProf = getPhaseAcousticProfile("red");
  const amberProf = getPhaseAcousticProfile("amber");
  const cyanProf = getPhaseAcousticProfile("cyan");

  assert.equal(Object.keys(PHASE_ACOUSTIC_PROFILES).length, 3);
  assert.ok(redProf.fundamentalHz < amberProf.fundamentalHz && amberProf.fundamentalHz < cyanProf.fundamentalHz);
  assert.ok(redProf.filterPeakHz < amberProf.filterPeakHz && amberProf.filterPeakHz < cyanProf.filterPeakHz);
  assert.notEqual(redProf.filterType, cyanProf.filterType);

  const ascSweep = computePhaseTransitionSweep("red", "cyan");
  const descSweep = computePhaseTransitionSweep("cyan", "red");
  assert.equal(ascSweep.ascending, true);
  assert.equal(descSweep.ascending, false);
  assert.ok(descSweep.startPitchHz > ascSweep.startPitchHz, "transition starting pitch reflects source phase");

  // Verify mock Web Audio synthesis graph wires dual oscillators + sweeping BiquadFilter cleanly
  const makeAudioParam = (initial = 0) => {
    const calls = [];
    return {
      value: initial,
      calls,
      setValueAtTime: (v, t) => calls.push(["set", v, t]),
      linearRampToValueAtTime: (v, t) => calls.push(["linear", v, t]),
      exponentialRampToValueAtTime: (v, t) => calls.push(["exp", v, t]),
      setTargetAtTime: (v, t, c) => calls.push(["target", v, t, c])
    };
  };

  const createdFilters = [];
  const createdOscs = [];
  const mockCtx = {
    currentTime: 1.5,
    destination: { kind: "destination" },
    createOscillator: () => {
      const osc = {
        type: "sine",
        frequency: makeAudioParam(440),
        connect: () => {},
        start: () => {},
        stop: () => {}
      };
      createdOscs.push(osc);
      return osc;
    },
    createBiquadFilter: () => {
      const filter = {
        type: "lowpass",
        frequency: makeAudioParam(1000),
        Q: makeAudioParam(1),
        connect: () => {}
      };
      createdFilters.push(filter);
      return filter;
    },
    createGain: () => ({
      gain: makeAudioParam(1),
      connect: () => {}
    })
  };

  const engine = new SoundEngine();
  for (const [fromP, toP] of [
    ["cyan", "red"],
    ["red", "amber"],
    ["amber", "cyan"]
  ]) {
    const filterIdxBefore = createdFilters.length;
    const oscIdxBefore = createdOscs.length;
    const sweep = engine.playPhaseChime(mockCtx, toP, fromP);
    const prof = getPhaseAcousticProfile(toP);

    assert.equal(sweep.targetPhase, toP);
    assert.equal(createdFilters.length, filterIdxBefore + 1);
    assert.equal(createdOscs.length, oscIdxBefore + 2, "each phase switch uses dual harmonic oscillators");

    const fNode = createdFilters[filterIdxBefore];
    assert.equal(fNode.type, prof.filterType);
    assert.equal(fNode.Q.calls[0][1], prof.filterQ);
    assert.ok(fNode.frequency.calls.some((c) => c[0] === "exp" && c[1] === prof.filterPeakHz));
    assert.ok(fNode.frequency.calls.some((c) => c[0] === "exp" && c[1] === prof.filterEndHz));
  }
});

test("particle pool emits color-coded vapor trails synchronized with active phase acoustic frequencies", () => {
  const redV = getPhaseVaporTrailProfile("red");
  const amberV = getPhaseVaporTrailProfile("amber");
  const cyanV = getPhaseVaporTrailProfile("cyan");

  assert.equal(redV.frequencyHz, PHASE_ACOUSTIC_PROFILES.red.fundamentalHz);
  assert.equal(amberV.frequencyHz, PHASE_ACOUSTIC_PROFILES.amber.fundamentalHz);
  assert.equal(cyanV.frequencyHz, PHASE_ACOUSTIC_PROFILES.cyan.fundamentalHz);
  assert.ok(redV.waveFreq < amberV.waveFreq && amberV.waveFreq < cyanV.waveFreq, "higher pitch phases oscillate faster");

  const pool = new ParticlePool();
  for (const phase of ["red", "amber", "cyan"]) {
    pool.clear();
    const pal = PHASE_PALETTE[phase];
    const prof = getPhaseVaporTrailProfile(phase);
    const trail = pool.emitPhaseVaporTrail(300, 400, -40, -10, phase, 4, 8);
    assert.ok(trail && trail.active);
    assert.equal(trail.kind, "vapor_trail");
    assert.equal(trail.phase, phase);
    assert.equal(trail.frequencyHz, prof.frequencyHz);
    assert.ok(trail.color === pal.fill || trail.color === pal.bright);

    const startY = trail.y;
    for (let i = 0; i < 8; i++) {
      pool.update(1 / 60);
    }
    assert.ok(trail.active, "vapor trail persists across active flight");
    assert.ok(trail.y < startY, "vapor trail rises buoyantly");
    assert.notEqual(trail.prevY, trail.y, "previous coordinates update for streaked ribbon rendering");

    for (let i = 0; i < 60; i++) {
      pool.update(1 / 60);
    }
    assert.equal(trail.active, false, "vapor trail expires cleanly after lifetime");
  }
});

test("retro CRT scanline & phosphor bloom settings toggle cleanly, persist, and compute phase-tinted metrics", () => {
  const defaults = createDefaultSettings();
  assert.equal(defaults.crtEnabled, false, "CRT post-processing is optional and disabled by default");

  const offMetrics = computeCrtPostProcessMetrics(defaults, "cyan", 1.2, false);
  assert.equal(offMetrics.active, false);
  assert.equal(offMetrics.scanlineOpacity, 0);
  assert.equal(offMetrics.bloomOpacity, 0);
  assert.equal(offMetrics.canvasFilter, "none");

  const enabled = toggleCrtSetting(defaults);
  assert.equal(enabled.crtEnabled, true);

  const cyanCrt = computeCrtPostProcessMetrics(enabled, "cyan", 0.8, false);
  const redCrt = computeCrtPostProcessMetrics(enabled, "red", 0.8, false);
  const amberCrt = computeCrtPostProcessMetrics(enabled, "amber", 0.8, false);

  assert.equal(cyanCrt.active, true);
  assert.ok(cyanCrt.scanlineOpacity > 0.2 && cyanCrt.scanlineOpacity <= 0.65);
  assert.ok(cyanCrt.bloomOpacity > 0.14);
  assert.ok(cyanCrt.canvasFilter.includes("drop-shadow("));
  assert.notEqual(cyanCrt.bloomTintRgb, redCrt.bloomTintRgb);
  assert.notEqual(amberCrt.bloomTintRgb, redCrt.bloomTintRgb);

  // Reduced motion eliminates CRT flicker/sweep movement
  const rmA = computeCrtPostProcessMetrics(enabled, "cyan", 0.1, true);
  const rmB = computeCrtPostProcessMetrics(enabled, "cyan", 1.7, true);
  assert.equal(rmA.sweepOpacity, 0);
  assert.equal(rmA.scanlineOpacity, rmB.scanlineOpacity);
  assert.equal(rmA.bloomOpacity, rmB.bloomOpacity);

  // Persistence round-trip
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  saveSettings(mockStorage, { ...enabled, crtScanlineIntensity: 0.75, crtBloomIntensity: 0.65 });
  const restored = loadSettings(mockStorage);
  assert.equal(restored.crtEnabled, true);
  assert.equal(restored.crtScanlineIntensity, 0.75);
  assert.equal(restored.crtBloomIntensity, 0.65);
});

test("speedrun pacing and velocity delta telemetry computes PB pace curves, ghost velocity deltas, and SVG paths", () => {
  const runFrames = [
    [0, 100, 500, 1, 1, 1, 0, 0],
    [1, 300, 500, 1, 1, 1, 2, 0],
    [2, 600, 500, 1, 1, 1, 4, 0],
    [3, 900, 500, 1, 1, 1, 6, 0]
  ];
  const pbGhost = {
    duration: 3.6,
    frames: [
      [0, 100, 500, 1, 1, 1, 0, 0],
      [1.2, 280, 500, 1, 1, 1, 2, 0],
      [2.4, 520, 500, 1, 1, 1, 4, 0],
      [3.6, 820, 500, 1, 1, 1, 6, 0]
    ]
  };
  const baselineRecord = {
    pbTotalTime: 3.6,
    pbSplits: [1.2, 2.4, 3.6],
    goldSegments: [1.2, 1.2, 1.2]
  };

  assert.equal(Math.round(sampleSpeedAtTime(runFrames, 1.0)), 250);

  const chart = buildRunPacingChartData({
    elapsed: 3.0,
    runFrames,
    pbGhost,
    splitTimes: [1.0, 2.0, 3.0],
    baselineRecord,
    splitNodes: LEVELS[0].alembics,
    bucketCount: 12
  });

  assert.equal(chart.hasPbBaseline, true);
  assert.equal(chart.hasPbGhost, true);
  assert.equal(chart.points.length, 13);
  assert.equal(chart.splitMarkers.length, 3);
  assert.ok(chart.stats.finalPaceDelta < 0, "faster splits yield negative PB pace delta");
  assert.ok(chart.stats.peakSpeed >= 250);
  assert.ok(chart.points.some((p) => p.velocityDelta > 0), "faster run speed yields positive velocity delta vs PB ghost");

  const coords = chart.points.map((p, idx) => ({ x: 40 + idx * 10, y: 80 - p.paceDelta * 10 }));
  const lineD = buildSmoothCurvePath(coords);
  const areaD = buildBaselineAreaPath(coords, 80);
  assert.ok(lineD.startsWith("M ") && lineD.includes(" C "));
  assert.ok(areaD.endsWith(" Z"));
});
