import { GameStatus, PHASE_PALETTE, PhaseColor } from './types';

export interface CursorTargetInput {
  x: number;
  y: number;
  visible: boolean;
  phase: PhaseColor;
  condensing: boolean;
  lockedOn: boolean;
  hoveringInteractive: boolean;
  overTextInput: boolean;
}

export interface CursorVisualState {
  x: number;
  y: number;
  ringX: number;
  ringY: number;
  initialized: boolean;
  visible: boolean;
  phase: PhaseColor;
  condensing: boolean;
  lockedOn: boolean;
  hoveringInteractive: boolean;
  overTextInput: boolean;
  morph: number; // 0 = idle reticle, 1 = condensing vapor aperture
  hoverMorph: number; // 0 = normal, 1 = hovering interactive button
  spinAngle: number; // degrees
  pulseTime: number; // seconds
}

export interface CursorRenderMetrics {
  x: number;
  y: number;
  ringX: number;
  ringY: number;
  visible: boolean;
  phase: PhaseColor;
  condensing: boolean;
  lockedOn: boolean;
  morph: number;
  outerScale: number;
  outerRotationDeg: number;
  innerRingScale: number;
  innerRingOpacity: number;
  tickInset: number;
  coreScaleX: number;
  coreScaleY: number;
  coreRotationDeg: number;
  glowOpacity: number;
  colorFill: string;
  colorBright: string;
  colorDark: string;
  colorGlow: string;
}

export function createCursorState(initialPhase: PhaseColor = 'cyan'): CursorVisualState {
  return {
    x: 0,
    y: 0,
    ringX: 0,
    ringY: 0,
    initialized: false,
    visible: false,
    phase: initialPhase,
    condensing: false,
    lockedOn: false,
    hoveringInteractive: false,
    overTextInput: false,
    morph: 0,
    hoverMorph: 0,
    spinAngle: 0,
    pulseTime: 0,
  };
}

export function resolveCursorPhase(
  status: GameStatus,
  activeSimPhase: PhaseColor,
  candidateAffinityPhase?: PhaseColor | null
): PhaseColor {
  if (status === 'playing' || status === 'paused' || status === 'victory' || status === 'defeat') {
    return activeSimPhase;
  }
  if ((status === 'profile-setup' || status === 'stages') && candidateAffinityPhase) {
    return candidateAffinityPhase;
  }
  return activeSimPhase;
}

export function stepCursorState(
  state: CursorVisualState,
  target: CursorTargetInput,
  rawDt: number,
  reducedMotion = false
): CursorRenderMetrics {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  state.phase = target.phase;
  state.condensing = target.condensing;
  state.lockedOn = target.condensing && target.lockedOn;
  state.hoveringInteractive = target.hoveringInteractive;
  state.overTextInput = target.overTextInput;
  state.visible = target.visible && !target.overTextInput;

  state.x = target.x;
  state.y = target.y;

  if (!state.initialized || reducedMotion) {
    state.ringX = target.x;
    state.ringY = target.y;
    if (target.visible) {
      state.initialized = true;
    }
  } else {
    // Crisp trailing lag for the outer brass/phase ring so motion feels liquid yet responsive
    const followRate = target.condensing ? 26 : 18;
    const followAlpha = 1 - Math.exp(-followRate * dt);
    state.ringX += (target.x - state.ringX) * followAlpha;
    state.ringY += (target.y - state.ringY) * followAlpha;
  }

  const morphTarget = target.condensing ? 1 : 0;
  const hoverTarget = !target.condensing && target.hoveringInteractive ? 1 : 0;

  if (reducedMotion) {
    state.morph = morphTarget;
    state.hoverMorph = hoverTarget;
    state.spinAngle = 0;
    state.pulseTime = 0;
  } else {
    // Smooth ~130ms shape shift into condensing aperture and ~160ms relaxation back to idle
    const morphRate = target.condensing ? 18 : 14;
    const morphAlpha = 1 - Math.exp(-morphRate * dt);
    state.morph += (morphTarget - state.morph) * morphAlpha;
    if (Math.abs(state.morph - morphTarget) < 0.002) {
      state.morph = morphTarget;
    }

    const hoverAlpha = 1 - Math.exp(-16 * dt);
    state.hoverMorph += (hoverTarget - state.hoverMorph) * hoverAlpha;
    if (Math.abs(state.hoverMorph - hoverTarget) < 0.002) {
      state.hoverMorph = hoverTarget;
    }

    state.pulseTime += dt;
    // Gentle ambient drift at idle; accelerated condenser turbine rotation when condensing vapor
    const spinSpeed = 14 + state.morph * (state.lockedOn ? 115 : 78);
    state.spinAngle = (state.spinAngle + spinSpeed * dt) % 360;
  }

  const m = state.morph;
  const h = state.hoverMorph;

  const idleBreath = reducedMotion ? 0 : Math.sin(state.pulseTime * 3.1) * 0.025 * (1 - m);
  const condensePulse = reducedMotion
    ? 0
    : Math.sin(state.pulseTime * (state.lockedOn ? 13 : 9.5)) * 0.045 * m;

  // Slightly contract the outer aperture when condensing vapor; expand softly over menu buttons
  const outerScale = 1 - 0.16 * m + 0.14 * h + idleBreath + condensePulse;

  // Shift orientation by 45 degrees when condensing (cardinal '+' sight -> diagonal 'x' focus)
  const outerRotationDeg = reducedMotion ? 45 * m : state.spinAngle + 45 * m;

  // Inner condensing ring tightens inward and brightens while condensing
  const innerRingScale = 1.06 - 0.24 * m + condensePulse * 0.8;
  const innerRingOpacity = 0.24 + 0.68 * m;

  // Cardinal condenser ticks pull inward slightly toward the focal droplet
  const tickInset = 3.6 * m;

  // Center core shifts subtly from a balanced circular pinpoint into a condensed teardrop/lozenge
  const lockBoost = state.lockedOn ? 1 : 0;
  const coreScaleX = 1 - (0.2 + 0.05 * lockBoost) * m + 0.12 * h;
  const coreScaleY = 1 + (0.34 + 0.08 * lockBoost) * m + 0.12 * h;
  const coreRotationDeg = 45 * m;

  const glowOpacity = 0.34 + 0.44 * m + 0.12 * h + (state.lockedOn ? 0.14 : 0);

  const pal = PHASE_PALETTE[state.phase];

  return {
    x: state.x,
    y: state.y,
    ringX: state.ringX,
    ringY: state.ringY,
    visible: state.visible,
    phase: state.phase,
    condensing: state.condensing,
    lockedOn: state.lockedOn,
    morph: m,
    outerScale,
    outerRotationDeg,
    innerRingScale,
    innerRingOpacity,
    tickInset,
    coreScaleX,
    coreScaleY,
    coreRotationDeg,
    glowOpacity,
    colorFill: pal.fill,
    colorBright: pal.bright,
    colorDark: pal.dark,
    colorGlow: pal.glow,
  };
}
