const FILL_STIFFNESS = 185;
const FILL_DAMPING = 13.5;
const SCALE_STIFFNESS = 260;
const SCALE_DAMPING = 15.5;
const BASE_STROKE_WIDTH = 3.5;
const BEAT_DIVISIONS = 6;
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
export {
  createPhaseRingSpring,
  stepPhaseRingSpring
};
