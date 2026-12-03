export const PROGRESS_STORAGE_KEY = 'delta-alembic-progress-v1';

export interface ProgressState {
  clearedStages: number[];
  bestTimes: Record<number, number>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function getSafeStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyProgress(): ProgressState {
  return {
    clearedStages: [],
    bestTimes: {},
  };
}

/**
 * Returns the highest 0-based stage index currently unlocked.
 * Stage 0 (Stage 1) is always unlocked. Stage k unlocks only once
 * every preceding stage 0..(k-1) has been completed.
 */
export function getHighestUnlockedStage(clearedStages: number[], totalStages: number): number {
  if (totalStages <= 0) return 0;
  const clearedSet = new Set(clearedStages);
  let unlocked = 0;
  while (unlocked < totalStages - 1 && clearedSet.has(unlocked)) {
    unlocked += 1;
  }
  return unlocked;
}

export function isStageUnlocked(
  stageIdx: number,
  clearedStages: number[],
  totalStages: number
): boolean {
  if (stageIdx < 0 || stageIdx >= totalStages) return false;
  return stageIdx <= getHighestUnlockedStage(clearedStages, totalStages);
}

export function recordStageCleared(
  state: ProgressState,
  stageIdx: number,
  clearTime: number,
  totalStages: number
): ProgressState {
  if (stageIdx < 0 || stageIdx >= totalStages) return state;

  const clearedSet = new Set(state.clearedStages);
  clearedSet.add(stageIdx);
  const clearedStages = Array.from(clearedSet).sort((a, b) => a - b);

  const prevBest = state.bestTimes[stageIdx];
  const nextBest =
    typeof prevBest === 'number' && Number.isFinite(prevBest)
      ? Math.min(prevBest, clearTime)
      : clearTime;

  return {
    clearedStages,
    bestTimes: {
      ...state.bestTimes,
      [stageIdx]: nextBest,
    },
  };
}

export function loadProgress(
  storage: StorageLike | null | undefined,
  totalStages: number
): ProgressState {
  if (!storage) return createEmptyProgress();
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressState>;

    const clearedSet = new Set<number>();
    if (Array.isArray(parsed.clearedStages)) {
      for (const item of parsed.clearedStages) {
        if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < totalStages) {
          clearedSet.add(item);
        }
      }
    }

    const bestTimes: Record<number, number> = {};
    if (parsed.bestTimes && typeof parsed.bestTimes === 'object') {
      for (const [k, v] of Object.entries(parsed.bestTimes)) {
        const idx = Number(k);
        if (
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < totalStages &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= 0
        ) {
          bestTimes[idx] = v;
        }
      }
    }

    return {
      clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
      bestTimes,
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveProgress(
  storage: StorageLike | null | undefined,
  state: ProgressState
): void {
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors cleanly
  }
}

/**
 * Returns the sum of personal best clear times across all stages (0..totalStages-1)
 * once every stage has been completed; returns null until all stages are cleared.
 */
export function getAllTimeBestTotal(
  state: ProgressState,
  totalStages: number
): number | null {
  if (totalStages <= 0) return null;
  let total = 0;
  for (let i = 0; i < totalStages; i++) {
    const t = state.bestTimes[i];
    if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) {
      return null;
    }
    total += t;
  }
  return total;
}

/**
 * Formats seconds with centisecond precision for cumulative speedrun records (M:SS.CC).
 */
export function formatRecordTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const totalCentis = Math.round(safe * 100);
  const centis = totalCentis % 100;
  const totalSecs = Math.floor(totalCentis / 100);
  const secs = totalSecs % 60;
  const totalMins = Math.floor(totalSecs / 60);
  const mins = totalMins % 60;
  const hours = Math.floor(totalMins / 60);

  const cs = centis.toString().padStart(2, '0');
  const ss = secs.toString().padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${ss}.${cs}`;
  }
  return `${mins}:${ss}.${cs}`;
}
