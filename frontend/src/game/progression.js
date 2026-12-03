const PROGRESS_STORAGE_KEY = "delta-alembic-progress-v1";
function getSafeStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function createEmptyProgress() {
  return {
    clearedStages: [],
    bestTimes: {},
    bestScores: {},
    lastScore: null
  };
}
function getHighestUnlockedStage(clearedStages, totalStages) {
  if (totalStages <= 0) return 0;
  const clearedSet = new Set(clearedStages);
  let unlocked = 0;
  while (unlocked < totalStages - 1 && clearedSet.has(unlocked)) {
    unlocked += 1;
  }
  return unlocked;
}
function isStageUnlocked(stageIdx, clearedStages, totalStages) {
  if (stageIdx < 0 || stageIdx >= totalStages) return false;
  return stageIdx <= getHighestUnlockedStage(clearedStages, totalStages);
}
function recordStageCleared(state, stageIdx, clearTime, totalStages, runScore = null) {
  if (stageIdx < 0 || stageIdx >= totalStages) return state;
  const clearedSet = new Set(state.clearedStages);
  clearedSet.add(stageIdx);
  const clearedStages = Array.from(clearedSet).sort((a, b) => a - b);
  const prevBest = state.bestTimes[stageIdx];
  const nextBest = typeof prevBest === "number" && Number.isFinite(prevBest) ? Math.min(prevBest, clearTime) : clearTime;
  const prevBestScore = state.bestScores?.[stageIdx];
  const hasScore = typeof runScore === "number" && Number.isFinite(runScore) && runScore >= 0;
  const nextBestScores = { ...(state.bestScores ?? {}) };
  if (hasScore) {
    const rounded = Math.round(runScore);
    nextBestScores[stageIdx] =
      typeof prevBestScore === "number" && Number.isFinite(prevBestScore)
        ? Math.max(prevBestScore, rounded)
        : rounded;
  }
  return {
    clearedStages,
    bestTimes: {
      ...state.bestTimes,
      [stageIdx]: nextBest
    },
    bestScores: nextBestScores,
    lastScore: hasScore ? Math.round(runScore) : (state.lastScore ?? null)
  };
}
function recordAttemptScore(state, runScore) {
  if (typeof runScore !== "number" || !Number.isFinite(runScore) || runScore < 0) {
    return state;
  }
  return {
    ...state,
    bestScores: { ...(state.bestScores ?? {}) },
    lastScore: Math.round(runScore)
  };
}
function loadProgress(storage, totalStages) {
  if (!storage) return createEmptyProgress();
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw);
    const clearedSet = /* @__PURE__ */ new Set();
    if (Array.isArray(parsed.clearedStages)) {
      for (const item of parsed.clearedStages) {
        if (typeof item === "number" && Number.isInteger(item) && item >= 0 && item < totalStages) {
          clearedSet.add(item);
        }
      }
    }
    const bestTimes = {};
    if (parsed.bestTimes && typeof parsed.bestTimes === "object") {
      for (const [k, v] of Object.entries(parsed.bestTimes)) {
        const idx = Number(k);
        if (Number.isInteger(idx) && idx >= 0 && idx < totalStages && typeof v === "number" && Number.isFinite(v) && v >= 0) {
          bestTimes[idx] = v;
        }
      }
    }
    const bestScores = {};
    if (parsed.bestScores && typeof parsed.bestScores === "object") {
      for (const [k, v] of Object.entries(parsed.bestScores)) {
        const idx = Number(k);
        if (Number.isInteger(idx) && idx >= 0 && idx < totalStages && typeof v === "number" && Number.isFinite(v) && v >= 0) {
          bestScores[idx] = Math.round(v);
        }
      }
    }
    const lastScore = typeof parsed.lastScore === "number" && Number.isFinite(parsed.lastScore) && parsed.lastScore >= 0
      ? Math.round(parsed.lastScore)
      : null;
    return {
      clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
      bestTimes,
      bestScores,
      lastScore
    };
  } catch {
    return createEmptyProgress();
  }
}
function saveProgress(storage, state) {
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}
function getAllTimeBestTotal(state, totalStages) {
  if (totalStages <= 0) return null;
  let total = 0;
  for (let i = 0; i < totalStages; i++) {
    const t = state.bestTimes[i];
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0) {
      return null;
    }
    total += t;
  }
  return total;
}
function formatRecordTime(seconds) {
  const safe = Math.max(0, seconds);
  const totalCentis = Math.round(safe * 100);
  const centis = totalCentis % 100;
  const totalSecs = Math.floor(totalCentis / 100);
  const secs = totalSecs % 60;
  const totalMins = Math.floor(totalSecs / 60);
  const mins = totalMins % 60;
  const hours = Math.floor(totalMins / 60);
  const cs = centis.toString().padStart(2, "0");
  const ss = secs.toString().padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, "0")}:${ss}.${cs}`;
  }
  return `${mins}:${ss}.${cs}`;
}
export {
  PROGRESS_STORAGE_KEY,
  createEmptyProgress,
  formatRecordTime,
  getAllTimeBestTotal,
  getHighestUnlockedStage,
  getSafeStorage,
  isStageUnlocked,
  loadProgress,
  recordAttemptScore,
  recordStageCleared,
  saveProgress
};
