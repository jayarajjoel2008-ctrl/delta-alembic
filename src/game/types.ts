export type PhaseColor = 'red' | 'amber' | 'cyan';

export const PHASE_ORDER: readonly PhaseColor[] = ['cyan', 'amber', 'red'] as const;

export type DifficultyTier = 'Starter' | 'Standard' | 'Medium' | 'Hard';

export type GameStatus =
  | 'landing'
  | 'profile-setup'
  | 'title'
  | 'stages'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'defeat';

export type DefeatReason = 'overheat' | 'shatter' | null;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  id: string;
  oneWay?: boolean;
  style?: 'plinth' | 'arch' | 'bridge' | 'step';
}

export interface MovingPlatformConfig {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  w: number;
  h: number;
  period: number; // full round-trip seconds
  phaseOffset: number; // 0..1 normalized
}

export interface MovingPlatformState extends MovingPlatformConfig {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export type SteamVentPhase = 'idle' | 'telegraph' | 'erupt';

export interface SteamVentConfig {
  id: string;
  x: number; // left X of vent column
  baseY: number; // platform/grate Y where steam shoots upward from
  w: number;
  h: number; // column height above baseY
  cycleDuration: number;
  telegraphDuration: number;
  eruptDuration: number;
  phaseOffset: number;
}

export interface SteamVentState extends SteamVentConfig {
  state: SteamVentPhase;
  intensity: number; // 0..1
}

export interface AlembicNodeConfig {
  id: string;
  label: string;
  x: number; // center X
  baseY: number; // platform top Y
  phase: PhaseColor;
  plumeHeight: number;
  pipeTargetX: number;
  pipeTargetY: number;
  decayRate?: number; // volatile purity bleed %/s when not actively condensing
}

export interface AlembicNodeState extends AlembicNodeConfig {
  purity: number; // 0..100
  isolated: boolean;
  activeCondense: boolean;
  inPhaseMatch: boolean;
  isolateFlash: number; // countdown timer for visual burst
  decayRate: number;
}

export interface PhaseBarrierConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  phase: PhaseColor;
  orientation: 'vertical' | 'horizontal';
}

export type FloodgateStateKind = 'idle' | 'telegraph' | 'surge' | 'retract';

export interface FloodgateLockConfig {
  id: string;
  kind: 'vertical' | 'horizontal';
  x: number;
  y: number;
  w: number;
  h: number;
  cycleDuration: number;
  telegraphDuration: number;
  surgeDuration: number;
  phaseOffset: number;
}

export interface FloodgateLockState extends FloodgateLockConfig {
  state: FloodgateStateKind;
  progress: number; // 0..1 within current sub-state
  extension: number; // 0..1 physical extension of gate/surge
  hitCooldown: number;
}

export interface CoolingCascadeConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DiegeticHint {
  x: number;
  y: number;
  text: string;
  subtext?: string;
}

export interface LevelConfig {
  index: number; // 0..9
  name: string;
  difficulty: DifficultyTier;
  subtitle: string;
  mechanicTag?: string;
  phaseDuration: number;
  phaseWarningLead: number;
  startingPhase: PhaseColor;
  spawn: { x: number; y: number };
  collectorArch: { x: number; y: number };
  siltWaterY: number;
  siltTideAmplitude?: number; // pixels the silt basin swells upward periodically
  siltTidePeriod?: number; // seconds per tidal swell cycle
  platforms: Platform[];
  movingPlatforms?: MovingPlatformConfig[];
  alembics: AlembicNodeConfig[];
  barriers: PhaseBarrierConfig[];
  floodgates: FloodgateLockConfig[];
  steamVents?: SteamVentConfig[];
  cascades: CoolingCascadeConfig[];
  hints: DiegeticHint[];
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpHeld: boolean;
  condensing: boolean;
  condenseTargetId: string | null;
  condenseMatch: boolean;
  inCoolingCascade: boolean;
  inSteamJet: boolean;
  heat: number; // 0..100
  ghostHeat: number; // delayed trailing bar
  peakHeat: number;
  integrity: number; // 0..3
  maxIntegrity: number;
  invulnTimer: number;
  hitFlashTimer: number;
  ventCooldown: number;
  ventMaxCooldown: number;
  ventFlashTimer: number;
  safeX: number;
  safeY: number;
  scaleX: number;
  scaleY: number;
  stridePhase: number;
  aimX: number;
  aimY: number;
  usingMouseAim: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  condenseHeld: boolean;
  ventJustPressed: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
}

export type SimEventKind =
  | 'jump'
  | 'land'
  | 'footstep'
  | 'vent'
  | 'elixir_isolated'
  | 'phase_warning'
  | 'phase_switch'
  | 'barrier_pass'
  | 'barrier_scorch'
  | 'floodgate_telegraph'
  | 'floodgate_slam'
  | 'steam_erupt'
  | 'player_hurt'
  | 'overheat'
  | 'victory';

export interface SimEvent {
  kind: SimEventKind;
  x?: number;
  y?: number;
  playerX?: number;
  playerY?: number;
  phase?: PhaseColor;
  intensity?: number;
}

export interface SimulationState {
  level: LevelConfig;
  player: PlayerState;
  movingPlatforms: MovingPlatformState[];
  alembics: AlembicNodeState[];
  floodgates: FloodgateLockState[];
  steamVents: SteamVentState[];
  currentWaterY: number;
  elapsed: number;
  phaseTimer: number;
  activePhase: PhaseColor;
  nextPhase: PhaseColor;
  phaseWarning: boolean;
  isolatedCount: number;
  totalAlembics: number;
  outcome: 'none' | 'victory' | 'defeat';
  defeatReason: DefeatReason;
  outcomeDelayTimer: number;
  outcomeCommitted: boolean;
  hitstopTimer: number;
  shakeTrauma: number;
  waterTime: number;
  stepDistAccum: number;
  insideOpenBarrierIds: string[];
}

export interface HudSnapshot {
  levelIndex: number;
  levelName: string;
  difficulty: DifficultyTier;
  integrity: number;
  maxIntegrity: number;
  heat: number;
  ghostHeat: number;
  isolatedCount: number;
  totalAlembics: number;
  activePhase: PhaseColor;
  nextPhase: PhaseColor;
  phaseProgress: number; // 0..1 elapsed in current phase
  phaseWarning: boolean;
  ventReadyRatio: number; // 0..1 (1 = ready)
  elapsed: number;
  condensing: boolean;
  condenseHeld: boolean;
  inCooling: boolean;
  inSteamJet: boolean;
  isolatedPhases: Array<{
    id: string;
    phase: PhaseColor;
    isolated: boolean;
    purity: number;
    volatile: boolean;
  }>;
}

export interface RunSummary {
  levelIndex: number;
  levelName: string;
  difficulty: DifficultyTier;
  outcome: 'victory' | 'defeat';
  defeatReason: DefeatReason;
  elapsed: number;
  isolatedCount: number;
  totalAlembics: number;
  integrity: number;
  maxIntegrity: number;
  peakHeat: number;
  bestTime: number | null;
}

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

export const PHASE_PALETTE: Record<
  PhaseColor,
  {
    name: string;
    symbol: string;
    fill: string;
    bright: string;
    dark: string;
    glow: string;
    text: string;
  }
> = {
  red: {
    name: 'RED',
    symbol: '△',
    fill: '#E04F45',
    bright: '#FF857B',
    dark: '#7D221D',
    glow: 'rgba(224, 79, 69, 0.36)',
    text: '#FFD3CE',
  },
  amber: {
    name: 'AMBER',
    symbol: '◇',
    fill: '#E59B2E',
    bright: '#FFD07A',
    dark: '#7D4F11',
    glow: 'rgba(229, 155, 46, 0.36)',
    text: '#FFF0CC',
  },
  cyan: {
    name: 'CYAN',
    symbol: '○',
    fill: '#22B5C7',
    bright: '#84EEFA',
    dark: '#0E5B66',
    glow: 'rgba(34, 181, 199, 0.36)',
    text: '#D3F9FF',
  },
};
