import { GameStatus } from './types';

export const HEAT_ABERRATION_THRESHOLD = 90;

export interface ChromaticAberrationMetrics {
  active: boolean;
  intensity: number; // 0..1 (strictly 0 when heat <= 90)
  offsetPx: number; // horizontal RGB channel split at screen edges (0..6.5px)
  verticalOffsetPx: number; // subtle radial vertical dispersion (0..2.2px)
  edgeBandRatio: number; // fraction of viewport width/height framed by chromatic edge (0.065..0.115)
  redAlpha: number; // crimson/red dispersion fringe alpha (0..0.30)
  cyanAlpha: number; // cyan/blue counter-dispersion fringe alpha (0..0.24)
  amberAlpha: number; // subtle warm thermal seam alpha (0..0.16)
}

const INACTIVE_METRICS: ChromaticAberrationMetrics = {
  active: false,
  intensity: 0,
  offsetPx: 0,
  verticalOffsetPx: 0,
  edgeBandRatio: 0,
  redAlpha: 0,
  cyanAlpha: 0,
  amberAlpha: 0,
};

/**
 * Computes subtle screen-edge chromatic aberration parameters whenever the
 * player's flask heat strictly exceeds 90% during active gameplay.
 */
export function computeHeatChromaticAberration(
  heat: number,
  timeSeconds: number,
  status: GameStatus = 'playing',
  reducedMotion = false
): ChromaticAberrationMetrics {
  if (status !== 'playing' || !Number.isFinite(heat) || heat <= HEAT_ABERRATION_THRESHOLD) {
    return INACTIVE_METRICS;
  }

  const normalized = Math.max(
    0,
    Math.min(1, (heat - HEAT_ABERRATION_THRESHOLD) / (100 - HEAT_ABERRATION_THRESHOLD))
  );

  // Smooth ease-out onset so 91% is immediately legible while 98-100% peaks urgently
  const baseIntensity = 0.22 + 0.78 * Math.pow(normalized, 0.85);

  // Organic thermal pulse + tiny refraction shimmer (steady under reduced motion)
  const pulse = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(timeSeconds * 13.5);
  const shimmer = reducedMotion
    ? 0
    : Math.sin(timeSeconds * 29.0) * 0.45 * normalized;

  const intensity = Math.max(0, Math.min(1, baseIntensity * pulse));
  const offsetPx = Math.max(0, (1.4 + 4.8 * normalized) * pulse + shimmer);
  const verticalOffsetPx = Math.max(0, (0.45 + 1.55 * normalized) * pulse);
  const edgeBandRatio = 0.065 + 0.05 * normalized;

  return {
    active: intensity > 0.001,
    intensity,
    offsetPx,
    verticalOffsetPx,
    edgeBandRatio,
    redAlpha: Math.min(0.3, 0.1 + 0.2 * intensity),
    cyanAlpha: Math.min(0.24, 0.08 + 0.16 * intensity),
    amberAlpha: Math.min(0.16, 0.05 + 0.11 * intensity),
  };
}
