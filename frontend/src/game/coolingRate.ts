import {
  CASCADE_COOL_RATE,
  PASSIVE_COOL_RATE,
  STEAM_JET_HEAT_RATE,
} from './physics';

export type CoolingRateTier = 'paused' | 'suppressed' | 'slow' | 'ambient' | 'cascade';

export interface CoolingRateInput {
  heat: number;
  condenseHeld: boolean;
  inCoolingCascade: boolean;
  inSteamJet: boolean;
  timeSeconds: number;
  reducedMotion?: boolean;
}

export interface CoolingRateMetrics {
  visible: boolean;
  activelyCooling: boolean;
  ratePerSec: number;
  normalizedRate: number;
  tier: CoolingRateTier;
  activeChevrons: 0 | 1 | 2 | 3;
  opacity: number;
  chevronOpacities: [number, number, number];
  translateY: number;
  color: string;
  label: string;
  ariaLabel: string;
}

export const MAX_COOL_RATE = PASSIVE_COOL_RATE + CASCADE_COOL_RATE;

const AMBIENT_COLOR = '#7CCAD9';
const CASCADE_COLOR = '#8CEEFF';

/**
 * Computes how quickly flask heat will drop when the player is not actively
 * condensing, along with faint fading icon metrics for the HUD heat gauge.
 */
export function computeCoolingRateMetrics(input: CoolingRateInput): CoolingRateMetrics {
  const heat = Number.isFinite(input.heat) ? Math.max(0, Math.min(100, input.heat)) : 0;
  const reducedMotion = Boolean(input.reducedMotion);

  if (input.condenseHeld) {
    return {
      visible: false,
      activelyCooling: false,
      ratePerSec: 0,
      normalizedRate: 0,
      tier: 'paused',
      activeChevrons: 0,
      opacity: 0,
      chevronOpacities: [0, 0, 0],
      translateY: 0,
      color: AMBIENT_COLOR,
      label: '',
      ariaLabel: 'Cool-down paused while condensing',
    };
  }

  const rawDrop =
    PASSIVE_COOL_RATE +
    (input.inCoolingCascade ? CASCADE_COOL_RATE : 0) -
    (input.inSteamJet ? STEAM_JET_HEAT_RATE : 0);

  if (rawDrop <= 0) {
    return {
      visible: false,
      activelyCooling: false,
      ratePerSec: 0,
      normalizedRate: 0,
      tier: 'suppressed',
      activeChevrons: 0,
      opacity: 0,
      chevronOpacities: [0, 0, 0],
      translateY: 0,
      color: AMBIENT_COLOR,
      label: '',
      ariaLabel: 'Cool-down suppressed by steam jet',
    };
  }

  const ratePerSec = Math.round(rawDrop);
  const normalizedRate = Math.max(0, Math.min(1, ratePerSec / MAX_COOL_RATE));
  const tier: CoolingRateTier = input.inCoolingCascade
    ? input.inSteamJet
      ? 'slow'
      : 'cascade'
    : 'ambient';
  const activeChevrons: 1 | 3 = tier === 'cascade' ? 3 : 1;
  const activelyCooling = heat > 0.5;
  const color = tier === 'cascade' ? CASCADE_COLOR : AMBIENT_COLOR;
  const label = `-${ratePerSec}%/s`;
  const ariaLabel =
    tier === 'cascade'
      ? `Cool-down rate: -${ratePerSec}% per second (Cooling Cascade)`
      : tier === 'slow'
        ? `Cool-down rate: -${ratePerSec}% per second (Cascade offset by steam)`
        : `Cool-down rate: -${ratePerSec}% per second when not condensing`;

  // Faint base opacity: gentler when idle at 0% heat, clearer while actively cooling
  const heatScale = activelyCooling ? Math.min(1, 0.35 + (heat / 100) * 0.65) : 0;
  const minAlpha = tier === 'cascade' ? 0.16 : 0.08;
  const maxAlpha = tier === 'cascade'
    ? 0.48 + 0.30 * heatScale
    : 0.32 + 0.30 * heatScale;

  if (reducedMotion) {
    const steadyOpacity = activelyCooling ? (minAlpha + maxAlpha) * 0.58 : (minAlpha + maxAlpha) * 0.72;
    const chevronOpacities: [number, number, number] =
      tier === 'cascade' ? [0.92, 0.85, 0.78] : [0.85, 0.24, 0.12];
    return {
      visible: true,
      activelyCooling,
      ratePerSec,
      normalizedRate,
      tier,
      activeChevrons,
      opacity: steadyOpacity,
      chevronOpacities,
      translateY: 0,
      color,
      label,
      ariaLabel,
    };
  }

  // Downward fading wave cadence accelerates with cool-down rate
  const safeTime = Math.max(0, Number.isFinite(input.timeSeconds) ? input.timeSeconds : 0);
  const cycleHz = tier === 'cascade' ? 1.85 : tier === 'slow' ? 0.7 : 0.95;
  const phase = (safeTime * cycleHz) % 1;
  const fadeEnvelope = Math.sin(phase * Math.PI);
  const opacity = minAlpha + (maxAlpha - minAlpha) * fadeEnvelope;

  // Staggered downward chevron fade so the icon visibly drifts & fades downward
  const chevronOpacities: [number, number, number] = [0, 1, 2].map((idx) => {
    const localPhase = (phase - idx * 0.18 + 1) % 1;
    const wave = Math.max(0, Math.sin(localPhase * Math.PI));
    if (tier === 'cascade') {
      return 0.24 + 0.76 * wave;
    }
    // Ambient/slow: top chevron carries the faint pulse while lower chevrons trail off
    const tierWeight = idx === 0 ? 1 : idx === 1 ? 0.48 : 0.22;
    return (0.14 + 0.78 * wave) * tierWeight;
  }) as [number, number, number];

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
    ariaLabel,
  };
}
