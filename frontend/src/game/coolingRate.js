import {
  CASCADE_COOL_RATE,
  PASSIVE_COOL_RATE,
  STEAM_JET_HEAT_RATE
} from "./physics.js";
const MAX_COOL_RATE = PASSIVE_COOL_RATE + CASCADE_COOL_RATE;
const AMBIENT_COLOR = "#7CCAD9";
const CASCADE_COLOR = "#8CEEFF";
function computeCoolingRateMetrics(input) {
  const heat = Number.isFinite(input.heat) ? Math.max(0, Math.min(100, input.heat)) : 0;
  const reducedMotion = Boolean(input.reducedMotion);
  if (input.condenseHeld) {
    return {
      visible: false,
      activelyCooling: false,
      ratePerSec: 0,
      normalizedRate: 0,
      tier: "paused",
      activeChevrons: 0,
      opacity: 0,
      chevronOpacities: [0, 0, 0],
      translateY: 0,
      color: AMBIENT_COLOR,
      label: "",
      ariaLabel: "Cool-down paused while condensing"
    };
  }
  const rawDrop = PASSIVE_COOL_RATE + (input.inCoolingCascade ? CASCADE_COOL_RATE : 0) - (input.inSteamJet ? STEAM_JET_HEAT_RATE : 0);
  if (rawDrop <= 0) {
    return {
      visible: false,
      activelyCooling: false,
      ratePerSec: 0,
      normalizedRate: 0,
      tier: "suppressed",
      activeChevrons: 0,
      opacity: 0,
      chevronOpacities: [0, 0, 0],
      translateY: 0,
      color: AMBIENT_COLOR,
      label: "",
      ariaLabel: "Cool-down suppressed by steam jet"
    };
  }
  const ratePerSec = Math.round(rawDrop);
  const normalizedRate = Math.max(0, Math.min(1, ratePerSec / MAX_COOL_RATE));
  const tier = input.inCoolingCascade ? input.inSteamJet ? "slow" : "cascade" : "ambient";
  const activeChevrons = tier === "cascade" ? 3 : 1;
  const activelyCooling = heat > 0.5;
  const color = tier === "cascade" ? CASCADE_COLOR : AMBIENT_COLOR;
  const label = `-${ratePerSec}%/s`;
  const ariaLabel = tier === "cascade" ? `Cool-down rate: -${ratePerSec}% per second (Cooling Cascade)` : tier === "slow" ? `Cool-down rate: -${ratePerSec}% per second (Cascade offset by steam)` : `Cool-down rate: -${ratePerSec}% per second when not condensing`;
  const heatScale = activelyCooling ? Math.min(1, 0.35 + heat / 100 * 0.65) : 0;
  const minAlpha = tier === "cascade" ? 0.16 : 0.08;
  const maxAlpha = tier === "cascade" ? 0.48 + 0.3 * heatScale : 0.32 + 0.3 * heatScale;
  if (reducedMotion) {
    const steadyOpacity = activelyCooling ? (minAlpha + maxAlpha) * 0.58 : (minAlpha + maxAlpha) * 0.72;
    const chevronOpacities2 = tier === "cascade" ? [0.92, 0.85, 0.78] : [0.85, 0.24, 0.12];
    return {
      visible: true,
      activelyCooling,
      ratePerSec,
      normalizedRate,
      tier,
      activeChevrons,
      opacity: steadyOpacity,
      chevronOpacities: chevronOpacities2,
      translateY: 0,
      color,
      label,
      ariaLabel
    };
  }
  const safeTime = Math.max(0, Number.isFinite(input.timeSeconds) ? input.timeSeconds : 0);
  const cycleHz = tier === "cascade" ? 1.85 : tier === "slow" ? 0.7 : 0.95;
  const phase = safeTime * cycleHz % 1;
  const fadeEnvelope = Math.sin(phase * Math.PI);
  const opacity = minAlpha + (maxAlpha - minAlpha) * fadeEnvelope;
  const chevronOpacities = [0, 1, 2].map((idx) => {
    const localPhase = (phase - idx * 0.18 + 1) % 1;
    const wave = Math.max(0, Math.sin(localPhase * Math.PI));
    if (tier === "cascade") {
      return 0.24 + 0.76 * wave;
    }
    const tierWeight = idx === 0 ? 1 : idx === 1 ? 0.48 : 0.22;
    return (0.14 + 0.78 * wave) * tierWeight;
  });
  const translateY = (activelyCooling ? 2.2 : 1.2) * (phase - 0.5);
  return {
    visible: true,
    activelyCooling,
    ratePerSec,
    normalizedRate,
    tier,
    activeChevrons,
    opacity,
    chevronOpacities,
    translateY,
    color,
    label,
    ariaLabel
  };
}

/**
 * Computes glow and pulse metrics for the secondary 'heat-venting' icon next to
 * the primary heat bar whenever the flask is inside a Cooling Cascade zone.
 */
function computeHeatVentPulseMetrics(input) {
  const active = Boolean(input?.inCoolingCascade);
  const reducedMotion = Boolean(input?.reducedMotion);

  if (!active) {
    return {
      active: false,
      opacity: 0.26,
      glowStrength: 0,
      scale: 1,
      ringOpacity: 0,
      color: "#5C7484",
      ariaLabel: "Cooling zone inactive"
    };
  }

  const heat = Number.isFinite(input?.heat) ? Math.max(0, Math.min(100, input.heat)) : 0;
  const heatBoost = heat > 1 ? 0.15 : 0;

  if (reducedMotion) {
    return {
      active: true,
      opacity: 0.95,
      glowStrength: Math.min(1, 0.8 + heatBoost),
      scale: 1,
      ringOpacity: 0.65,
      color: CASCADE_COLOR,
      ariaLabel: `Cooling zone active: rapid heat venting (-${CASCADE_COOL_RATE}%/s)`
    };
  }

  const safeTime = Math.max(0, Number.isFinite(input?.timeSeconds) ? input.timeSeconds : 0);
  const pulse = 0.5 - 0.5 * Math.cos(safeTime * Math.PI * 2 * 2.2);

  return {
    active: true,
    opacity: 0.78 + 0.22 * pulse,
    glowStrength: Math.min(1, 0.55 + 0.35 * pulse + heatBoost),
    scale: 1 + 0.13 * pulse,
    ringOpacity: 0.28 + 0.62 * pulse,
    color: CASCADE_COLOR,
    ariaLabel: `Cooling zone active: rapid heat venting (-${CASCADE_COOL_RATE}%/s)`
  };
}

export {
  MAX_COOL_RATE,
  computeCoolingRateMetrics,
  computeHeatVentPulseMetrics
};
