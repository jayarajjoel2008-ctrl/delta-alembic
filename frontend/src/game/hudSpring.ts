export interface PhaseRingSpringState {
  /** Displayed fill fraction: 1 = full ring, 0 = empty ring (may briefly overshoot >1 on refill) */
  fill: number;
  /** Spring velocity for fill */
  fillVel: number;
  /** Elastic radial scale factor around 1.0 for subtle container pop */
  scale: number;
  /** Spring velocity for scale */
  scaleVel: number;
  /** Previous raw target fill used to detect phase wraps and beat boundaries */
  prevTargetFill: number;
  /** Previous integer beat bucket to impart gentle elastic emptying cadence */
  prevBeatBucket: number;
}

export interface PhaseRingFrameOutput {
  /** Clamped 0..1 stroke fill fraction for SVG dashoffset calculation */
  clampedFill: number;
  /** SVG stroke-dashoffset value for the given ring circumference */
  dashOffset: number;
  /** Dynamic SVG stroke width that subtly blooms on elastic refill overshoot */
  strokeWidth: number;
  /** Radial CSS scale transform value for the ring wrapper */
  scale: number;
}

const FILL_STIFFNESS = 185;
const FILL_DAMPING = 13.5;

const SCALE_STIFFNESS = 260;
const SCALE_DAMPING = 15.5;

const BASE_STROKE_WIDTH = 3.5;
const BEAT_DIVISIONS = 6;

export function createPhaseRingSpring(initialProgress = 0): PhaseRingSpringState {
  const initialFill = Math.max(0, Math.min(1, 1 - initialProgress));
  return {
    fill: initialFill,
    fillVel: 0,
    scale: 1,
    scaleVel: 0,
    prevTargetFill: initialFill,
    prevBeatBucket: Math.floor(initialFill * BEAT_DIVISIONS),
  };
}

/**
 * Advances the phase-completion ring spring simulation.
 * Produces an underdamped elastic bounce when the ring refills on phase flip
 * and a soft spring-coupled elastic cadence as it empties toward zero.
 */
export function stepPhaseRingSpring(
  state: PhaseRingSpringState,
  phaseProgress: number,
  phaseWarning: boolean,
  dt: number,
  circumference: number,
  reducedMotion = false,
): PhaseRingFrameOutput {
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
      scale: 1,
    };
  }

  // Detect sharp upward jump (new phase started or stage restarted -> ring refills)
  const fillJump = targetFill - state.prevTargetFill;
  const didRefill = fillJump > 0.35;

  if (didRefill) {
    // Kick the fill spring upward and trigger a lively radial elastic bounce
    state.fillVel = Math.max(state.fillVel, 3.6);
    state.scaleVel += 2.15;
  } else {
    // Detect subtle emptying beat transitions so emptying feels spring-elastic rather than flat linear
    const beatBucket = Math.floor(targetFill * BEAT_DIVISIONS);
    if (beatBucket < state.prevBeatBucket && targetFill > 0.02) {
      const warningBoost = phaseWarning ? 1.55 : 1.0;
      state.fillVel -= 0.72 * warningBoost;
      state.scaleVel += 0.65 * warningBoost;
    }
    state.prevBeatBucket = beatBucket;
  }

  if (didRefill) {
    state.prevBeatBucket = Math.floor(targetFill * BEAT_DIVISIONS);
  }
  state.prevTargetFill = targetFill;

  // Sub-step integration for deterministic stability across 30-144Hz displays
  const subSteps = safeDt > 0.02 ? 2 : 1;
  const stepDt = safeDt / subSteps;

  for (let i = 0; i < subSteps; i++) {
    const fillForce = (targetFill - state.fill) * FILL_STIFFNESS - state.fillVel * FILL_DAMPING;
    state.fillVel += fillForce * stepDt;
    state.fill += state.fillVel * stepDt;

    // Keep fill within sane physical bounds while allowing visible elastic overshoot/undershoot
    if (state.fill > 1.18) {
      state.fill = 1.18;
      if (state.fillVel > 0) state.fillVel *= -0.35;
    } else if (state.fill < -0.06) {
      state.fill = -0.06;
      if (state.fillVel < 0) state.fillVel *= -0.35;
    }

    // Couple overshoot energy gently into radial elastic scale
    const overshootTargetScale = 1 + Math.max(0, state.fill - 1) * 0.65;
    const scaleForce =
      (overshootTargetScale - state.scale) * SCALE_STIFFNESS - state.scaleVel * SCALE_DAMPING;
    state.scaleVel += scaleForce * stepDt;
    state.scale += state.scaleVel * stepDt;
    state.scale = Math.max(0.88, Math.min(1.2, state.scale));
  }

  const clampedFill = Math.max(0, Math.min(1, state.fill));
  const overshoot = Math.max(0, state.fill - 1);
  const strokeWidth = BASE_STROKE_WIDTH + Math.min(1.6, overshoot * 7.5 + Math.max(0, state.scale - 1) * 4.0);

  return {
    clampedFill,
    dashOffset: circumference * (1 - clampedFill),
    strokeWidth,
    scale: state.scale,
  };
}
