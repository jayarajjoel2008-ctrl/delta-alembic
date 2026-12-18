import { PHASE_PALETTE } from "./types.js";

const FILL_STIFFNESS = 185;
const FILL_DAMPING = 13.5;
const SCALE_STIFFNESS = 260;
const SCALE_DAMPING = 15.5;
const BASE_STROKE_WIDTH = 3.5;
const BEAT_DIVISIONS = 6;
const HUD_PHASE_SPARK_COUNT = 16;
const HUD_PHASE_PULSE_DURATION = 0.72;
function createPhaseRingSpring(initialProgress = 0) {
  const initialFill = Math.max(0, Math.min(1, 1 - initialProgress));
  return {
    fill: initialFill,
    fillVel: 0,
    scale: 1,
    scaleVel: 0,
    prevTargetFill: initialFill,
    prevBeatBucket: Math.floor(initialFill * BEAT_DIVISIONS)
  };
}
function stepPhaseRingSpring(state, phaseProgress, phaseWarning, dt, circumference, reducedMotion = false) {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const clampedProgress = Math.max(0, Math.min(1, phaseProgress));
  const targetFill = 1 - clampedProgress;
  if (reducedMotion) {
    state.fill = targetFill;
    state.fillVel = 0;
    state.scale = 1;
    state.scaleVel = 0;
    state.prevTargetFill = targetFill;
    state.prevBeatBucket = Math.floor(targetFill * BEAT_DIVISIONS);
    return {
      clampedFill: targetFill,
      dashOffset: circumference * (1 - targetFill),
      strokeWidth: BASE_STROKE_WIDTH,
      scale: 1
    };
  }
  const fillJump = targetFill - state.prevTargetFill;
  const didRefill = fillJump > 0.35;
  if (didRefill) {
    state.fillVel = Math.max(state.fillVel, 3.6);
    state.scaleVel += 2.15;
  } else {
    const beatBucket = Math.floor(targetFill * BEAT_DIVISIONS);
    if (beatBucket < state.prevBeatBucket && targetFill > 0.02) {
      const warningBoost = phaseWarning ? 1.55 : 1;
      state.fillVel -= 0.72 * warningBoost;
      state.scaleVel += 0.65 * warningBoost;
    }
    state.prevBeatBucket = beatBucket;
  }
  if (didRefill) {
    state.prevBeatBucket = Math.floor(targetFill * BEAT_DIVISIONS);
  }
  state.prevTargetFill = targetFill;
  const subSteps = safeDt > 0.02 ? 2 : 1;
  const stepDt = safeDt / subSteps;
  for (let i = 0; i < subSteps; i++) {
    const fillForce = (targetFill - state.fill) * FILL_STIFFNESS - state.fillVel * FILL_DAMPING;
    state.fillVel += fillForce * stepDt;
    state.fill += state.fillVel * stepDt;
    if (state.fill > 1.18) {
      state.fill = 1.18;
      if (state.fillVel > 0) state.fillVel *= -0.35;
    } else if (state.fill < -0.06) {
      state.fill = -0.06;
      if (state.fillVel < 0) state.fillVel *= -0.35;
    }
    const overshootTargetScale = 1 + Math.max(0, state.fill - 1) * 0.65;
    const scaleForce = (overshootTargetScale - state.scale) * SCALE_STIFFNESS - state.scaleVel * SCALE_DAMPING;
    state.scaleVel += scaleForce * stepDt;
    state.scale += state.scaleVel * stepDt;
    state.scale = Math.max(0.88, Math.min(1.2, state.scale));
  }
  const clampedFill = Math.max(0, Math.min(1, state.fill));
  const overshoot = Math.max(0, state.fill - 1);
  const strokeWidth = BASE_STROKE_WIDTH + Math.min(1.6, overshoot * 7.5 + Math.max(0, state.scale - 1) * 4);
  return {
    clampedFill,
    dashOffset: circumference * (1 - clampedFill),
    strokeWidth,
    scale: state.scale
  };
}
function createPhaseShiftEffects(initialPhase = "cyan") {
  const sparks = Array.from({ length: HUD_PHASE_SPARK_COUNT }, () => ({
    active: false,
    x: 20,
    y: 20,
    vx: 0,
    vy: 0,
    age: 0,
    maxAge: 0.5,
    size: 2,
    color: "#84EEFA",
    opacity: 0
  }));
  return {
    activePhase: initialPhase,
    pulseActive: false,
    pulseElapsed: 0,
    pulseDuration: HUD_PHASE_PULSE_DURATION,
    shiftCount: 0,
    idleClock: 0,
    sparks
  };
}
function triggerPhaseShiftEffects(fxState, nextPhase, reducedMotion = false) {
  const validPhase = PHASE_PALETTE[nextPhase] ? nextPhase : "cyan";
  const pal = PHASE_PALETTE[validPhase];
  fxState.activePhase = validPhase;
  fxState.shiftCount += 1;
  if (reducedMotion) {
    fxState.pulseActive = false;
    fxState.pulseElapsed = 0;
    for (let i = 0; i < fxState.sparks.length; i++) {
      fxState.sparks[i].active = false;
      fxState.sparks[i].opacity = 0;
    }
    return fxState;
  }
  fxState.pulseActive = true;
  fxState.pulseElapsed = 0;
  fxState.pulseDuration = HUD_PHASE_PULSE_DURATION;
  const sparkColors = [pal.bright, pal.fill, pal.text];
  const n = fxState.sparks.length;
  for (let i = 0; i < n; i++) {
    const s = fxState.sparks[i];
    const baseAngle = Math.PI * 2 * (i / n);
    // Alternate inner/outer launch offsets & slight tangential swirl for lively organic burst
    const jitterAngle = ((i % 3) - 1) * 0.14 + Math.sin(fxState.shiftCount * 1.7 + i * 2.3) * 0.08;
    const angle = baseAngle + jitterAngle;
    const ringRadius = 15 + (i % 2) * 3.5;
    const speed = 38 + (i % 4) * 14;
    const swirl = ((i & 1) === 0 ? 1 : -1) * 14;
    s.active = true;
    s.x = 20 + Math.cos(angle) * ringRadius;
    s.y = 20 + Math.sin(angle) * ringRadius;
    s.vx = Math.cos(angle) * speed - Math.sin(angle) * swirl;
    s.vy = Math.sin(angle) * speed + Math.cos(angle) * swirl;
    s.age = 0;
    s.maxAge = 0.44 + (i % 3) * 0.11;
    s.size = 1.6 + (i % 3) * 0.75;
    s.color = sparkColors[i % sparkColors.length];
    s.opacity = 1;
  }
  return fxState;
}
function stepPhaseShiftEffects(fxState, activePhase, dt, phaseWarning = false, reducedMotion = false) {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const validPhase = PHASE_PALETTE[activePhase] ? activePhase : fxState.activePhase;
  const pal = PHASE_PALETTE[validPhase] ?? PHASE_PALETTE.cyan;
  if (validPhase !== fxState.activePhase) {
    triggerPhaseShiftEffects(fxState, validPhase, reducedMotion);
  }
  fxState.idleClock += safeDt;
  if (reducedMotion) {
    fxState.pulseActive = false;
    for (let i = 0; i < fxState.sparks.length; i++) {
      fxState.sparks[i].active = false;
      fxState.sparks[i].opacity = 0;
    }
    return {
      activePhase: validPhase,
      pulseActive: false,
      pulseProgress: 0,
      ringScale: 1,
      ringOpacity: 0,
      haloScale: 1,
      haloOpacity: 0,
      dialGlowOpacity: phaseWarning ? 0.35 : 0.12,
      dialGlowSpread: phaseWarning ? 10 : 4,
      glyphScale: 1,
      phaseColor: pal.fill,
      phaseBright: pal.bright,
      phaseGlow: pal.glow,
      sparks: fxState.sparks
    };
  }
  let pulseProgress = 0;
  let ringScale = 1;
  let ringOpacity = 0;
  let haloScale = 1;
  let haloOpacity = 0;
  let glyphScale = 1;
  let burstGlow = 0;
  if (fxState.pulseActive) {
    fxState.pulseElapsed += safeDt;
    pulseProgress = Math.max(0, Math.min(1, fxState.pulseElapsed / fxState.pulseDuration));
    if (pulseProgress >= 1) {
      fxState.pulseActive = false;
      pulseProgress = 1;
    } else {
      const easeOut = 1 - Math.pow(1 - pulseProgress, 2.6);
      const fadeEnv = pulseProgress < 0.06 ? pulseProgress / 0.06 : Math.max(0, 1 - (pulseProgress - 0.06) / 0.94);
      ringScale = 0.92 + easeOut * 0.88;
      ringOpacity = fadeEnv * 0.92;
      haloScale = 0.9 + easeOut * 0.56;
      haloOpacity = fadeEnv * 0.55;
      // Smooth elastic damped glyph pop on phase arrival
      glyphScale = 1 + Math.sin(pulseProgress * Math.PI * 2.2) * Math.pow(1 - pulseProgress, 2) * 0.24;
      burstGlow = fadeEnv;
    }
  }
  const warningPulse = phaseWarning ? 0.5 + 0.5 * Math.sin(fxState.idleClock * 11) : 0;
  const ambientBreath = 0.14 + 0.08 * Math.sin(fxState.idleClock * 3.1);
  const dialGlowOpacity = Math.min(0.95, Math.max(ambientBreath, warningPulse * 0.58, burstGlow * 0.88));
  const dialGlowSpread = 6 + warningPulse * 8 + burstGlow * 14;
  const drag = Math.exp(-4.6 * safeDt);
  for (let i = 0; i < fxState.sparks.length; i++) {
    const s = fxState.sparks[i];
    if (!s.active) continue;
    s.age += safeDt;
    if (s.age >= s.maxAge) {
      s.active = false;
      s.opacity = 0;
      continue;
    }
    const lifeRatio = s.age / s.maxAge;
    s.vx *= drag;
    s.vy *= drag;
    s.x += s.vx * safeDt;
    s.y += s.vy * safeDt;
    const envelope = lifeRatio < 0.15 ? lifeRatio / 0.15 : 1 - Math.pow((lifeRatio - 0.15) / 0.85, 1.4);
    s.opacity = Math.max(0, Math.min(1, envelope));
  }
  return {
    activePhase: validPhase,
    pulseActive: fxState.pulseActive,
    pulseProgress,
    ringScale,
    ringOpacity,
    haloScale,
    haloOpacity,
    dialGlowOpacity,
    dialGlowSpread,
    glyphScale,
    phaseColor: pal.fill,
    phaseBright: pal.bright,
    phaseGlow: pal.glow,
    sparks: fxState.sparks
  };
}
export {
  HUD_PHASE_PULSE_DURATION,
  HUD_PHASE_SPARK_COUNT,
  createPhaseRingSpring,
  createPhaseShiftEffects,
  stepPhaseRingSpring,
  stepPhaseShiftEffects,
  triggerPhaseShiftEffects
};
