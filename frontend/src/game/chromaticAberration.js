const HEAT_ABERRATION_THRESHOLD = 90;
const INACTIVE_METRICS = {
  active: false,
  intensity: 0,
  offsetPx: 0,
  verticalOffsetPx: 0,
  edgeBandRatio: 0,
  redAlpha: 0,
  cyanAlpha: 0,
  amberAlpha: 0
};
function computeHeatChromaticAberration(heat, timeSeconds, status = "playing", reducedMotion = false) {
  if (status !== "playing" || !Number.isFinite(heat) || heat <= HEAT_ABERRATION_THRESHOLD) {
    return INACTIVE_METRICS;
  }
  const normalized = Math.max(
    0,
    Math.min(1, (heat - HEAT_ABERRATION_THRESHOLD) / (100 - HEAT_ABERRATION_THRESHOLD))
  );
  const baseIntensity = 0.22 + 0.78 * Math.pow(normalized, 0.85);
  const pulse = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(timeSeconds * 13.5);
  const shimmer = reducedMotion ? 0 : Math.sin(timeSeconds * 29) * 0.45 * normalized;
  const intensity = Math.max(0, Math.min(1, baseIntensity * pulse));
  const offsetPx = Math.max(0, (1.4 + 4.8 * normalized) * pulse + shimmer);
  const verticalOffsetPx = Math.max(0, (0.45 + 1.55 * normalized) * pulse);
  const edgeBandRatio = 0.065 + 0.05 * normalized;
  return {
    active: intensity > 1e-3,
    intensity,
    offsetPx,
    verticalOffsetPx,
    edgeBandRatio,
    redAlpha: Math.min(0.3, 0.1 + 0.2 * intensity),
    cyanAlpha: Math.min(0.24, 0.08 + 0.16 * intensity),
    amberAlpha: Math.min(0.16, 0.05 + 0.11 * intensity)
  };
}
export {
  HEAT_ABERRATION_THRESHOLD,
  computeHeatChromaticAberration
};
