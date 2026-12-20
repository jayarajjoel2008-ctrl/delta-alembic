const LEADERBOARD_STORAGE_KEY = "delta-alembic-leaderboard-v1";
const LEADERBOARD_MAX_ENTRIES_PER_STAGE = 10;

function createEmptyLeaderboard() {
  return { stages: {} };
}

function sanitizeSplitNodes(nodes) {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((n, idx) => ({
    id: typeof n?.id === "string" ? n.id : `split-${idx + 1}`,
    label: typeof n?.label === "string" ? n.label : `Elixir ${idx + 1}`,
    phase: n?.phase === "red" || n?.phase === "amber" || n?.phase === "cyan" ? n.phase : null
  }));
}

function computeSegmentDurations(splitTimes) {
  if (!Array.isArray(splitTimes) || splitTimes.length === 0) return [];
  const segs = [];
  for (let i = 0; i < splitTimes.length; i++) {
    const cum = splitTimes[i];
    const prev = i === 0 ? 0 : splitTimes[i - 1];
    if (typeof cum !== "number" || !Number.isFinite(cum) || typeof prev !== "number") break;
    segs.push(Math.max(0, cum - prev));
  }
  return segs;
}

function normalizeEntry(raw, fallbackStageIdx) {
  if (!raw || typeof raw !== "object") return null;
  const stageIndex =
    typeof raw.stageIndex === "number" && Number.isInteger(raw.stageIndex)
      ? raw.stageIndex
      : fallbackStageIdx;
  if (!Number.isInteger(stageIndex) || stageIndex < 0) return null;
  if (typeof raw.elapsed !== "number" || !Number.isFinite(raw.elapsed) || raw.elapsed < 0) {
    return null;
  }
  const splitTimes = Array.isArray(raw.splitTimes)
    ? raw.splitTimes.filter((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)
    : [];
  const segments = computeSegmentDurations(splitTimes);
  const splitNodes = sanitizeSplitNodes(raw.splitNodes);
  const score =
    typeof raw.score === "number" && Number.isFinite(raw.score) && raw.score >= 0
      ? Math.round(raw.score)
      : 0;
  const peakHeat =
    typeof raw.peakHeat === "number" && Number.isFinite(raw.peakHeat)
      ? Math.max(0, Math.min(100, raw.peakHeat))
      : 0;
  const integrity =
    typeof raw.integrity === "number" && Number.isFinite(raw.integrity)
      ? Math.max(0, Math.round(raw.integrity))
      : 3;
  const candidateName =
    typeof raw.candidateName === "string" && raw.candidateName.trim().length > 0
      ? raw.candidateName.trim().slice(0, 24)
      : "Alchemist";
  const recordedAt =
    typeof raw.recordedAt === "number" && Number.isFinite(raw.recordedAt)
      ? raw.recordedAt
      : Date.now();
  const id =
    typeof raw.id === "string" && raw.id.length > 0
      ? raw.id
      : `lb-${stageIndex}-${recordedAt}-${Math.round(raw.elapsed * 1000)}`;

  return {
    id,
    stageIndex,
    elapsed: raw.elapsed,
    splitTimes,
    segments,
    splitNodes,
    score,
    peakHeat,
    integrity,
    candidateName,
    avatar: raw.avatar && typeof raw.avatar === "object" ? raw.avatar : null,
    recordedAt
  };
}

function compareLeaderboardEntries(a, b) {
  if (Math.abs(a.elapsed - b.elapsed) > 1e-6) {
    return a.elapsed - b.elapsed;
  }
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  return a.recordedAt - b.recordedAt;
}

/**
 * Records a completed stage run into the local per-stage speedrun leaderboard,
 * maintaining the top `maxEntries` runs sorted by completion time ascending.
 */
function recordLeaderboardRun(board, run, maxEntries = LEADERBOARD_MAX_ENTRIES_PER_STAGE) {
  const baseBoard = board && typeof board.stages === "object" ? board : createEmptyLeaderboard();
  const normalized = normalizeEntry(run, run?.stageIndex ?? -1);
  if (!normalized) {
    return { board: baseBoard, rank: null, isNewRecord: false, entry: null };
  }
  const existing = Array.isArray(baseBoard.stages[normalized.stageIndex])
    ? baseBoard.stages[normalized.stageIndex].slice()
    : [];
  const combined = [...existing, normalized].sort(compareLeaderboardEntries);
  const trimmed = combined.slice(0, Math.max(1, maxEntries));
  const idx = trimmed.findIndex((item) => item.id === normalized.id);
  const rank = idx >= 0 ? idx + 1 : null;

  return {
    board: {
      stages: {
        ...baseBoard.stages,
        [normalized.stageIndex]: trimmed
      }
    },
    rank,
    isNewRecord: rank === 1,
    entry: normalized
  };
}

function getStageLeaderboard(board, stageIdx) {
  const list = board?.stages?.[stageIdx];
  if (!Array.isArray(list)) return [];
  return list.slice().sort(compareLeaderboardEntries);
}

function getLeaderboardOverview(board, totalStages = 10) {
  const stageTops = [];
  let totalRecordedRuns = 0;
  let clearedWithRecords = 0;
  let sumOfStageRecords = 0;

  for (let i = 0; i < totalStages; i++) {
    const entries = getStageLeaderboard(board, i);
    totalRecordedRuns += entries.length;
    const top = entries[0] ?? null;
    if (top) {
      clearedWithRecords += 1;
      sumOfStageRecords += top.elapsed;
    }
    stageTops.push({
      stageIndex: i,
      runCount: entries.length,
      bestEntry: top
    });
  }

  return {
    totalRecordedRuns,
    clearedWithRecords,
    sumOfStageRecords: clearedWithRecords === totalStages ? sumOfStageRecords : null,
    stageTops
  };
}

function loadLeaderboard(storage, totalStages = 10) {
  if (!storage) return createEmptyLeaderboard();
  try {
    const raw = storage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return createEmptyLeaderboard();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.stages !== "object") return createEmptyLeaderboard();
    const stages = {};
    for (const [k, rawList] of Object.entries(parsed.stages)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || idx >= totalStages || !Array.isArray(rawList)) {
        continue;
      }
      const cleaned = [];
      for (const item of rawList) {
        const entry = normalizeEntry(item, idx);
        if (entry) cleaned.push(entry);
      }
      cleaned.sort(compareLeaderboardEntries);
      if (cleaned.length > 0) {
        stages[idx] = cleaned.slice(0, LEADERBOARD_MAX_ENTRIES_PER_STAGE);
      }
    }
    return { stages };
  } catch {
    return createEmptyLeaderboard();
  }
}

function saveLeaderboard(storage, board) {
  if (!storage) return;
  try {
    storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(board));
  } catch {
  }
}

export {
  LEADERBOARD_MAX_ENTRIES_PER_STAGE,
  LEADERBOARD_STORAGE_KEY,
  computeSegmentDurations,
  createEmptyLeaderboard,
  getLeaderboardOverview,
  getStageLeaderboard,
  loadLeaderboard,
  recordLeaderboardRun,
  saveLeaderboard
};
