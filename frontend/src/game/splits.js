const SPLITS_STORAGE_KEY = "delta-alembic-splits-v1";
const EPSILON = 0.005;

function createEmptySplitStore() {
  return { stages: {} };
}

function getStageSplitRecord(store, stageIdx) {
  const rec = store?.stages?.[stageIdx];
  if (!rec) {
    return {
      pbTotalTime: null,
      pbSplits: [],
      goldSegments: []
    };
  }
  return {
    pbTotalTime: typeof rec.pbTotalTime === "number" && Number.isFinite(rec.pbTotalTime) ? rec.pbTotalTime : null,
    pbSplits: Array.isArray(rec.pbSplits) ? rec.pbSplits.slice() : [],
    goldSegments: Array.isArray(rec.goldSegments) ? rec.goldSegments.slice() : []
  };
}

function formatSplitClock(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalCentis = Math.round(safe * 100);
  const centis = totalCentis % 100;
  const totalSecs = Math.floor(totalCentis / 100);
  const secs = totalSecs % 60;
  const mins = Math.floor(totalSecs / 60);
  return `${mins}:${secs.toString().padStart(2, "0")}.${centis.toString().padStart(2, "0")}`;
}

function formatSplitDelta(deltaSeconds) {
  if (typeof deltaSeconds !== "number" || !Number.isFinite(deltaSeconds)) {
    return "—";
  }
  if (Math.abs(deltaSeconds) < EPSILON) {
    return "0.00s";
  }
  const sign = deltaSeconds < 0 ? "-" : "+";
  const abs = Math.abs(deltaSeconds);
  if (abs >= 60) {
    return `${sign}${formatSplitClock(abs)}`;
  }
  return `${sign}${abs.toFixed(2)}s`;
}

/**
 * Compares recorded split timestamps for a run against the prior stage
 * personal-best split cumulative times and best individual segment (gold) times.
 */
function evaluateSplitComparison(splitTimes = [], splitNodes = [], baselineRecord = null, totalSplits = 0) {
  const count = Math.max(totalSplits, splitTimes.length, baselineRecord?.pbSplits?.length ?? 0);
  const rows = [];
  let goldCount = 0;

  for (let i = 0; i < count; i++) {
    const completed = i < splitTimes.length && typeof splitTimes[i] === "number" && Number.isFinite(splitTimes[i]);
    const node = splitNodes?.[i] ?? null;
    const prevCum = i === 0 ? 0 : splitTimes[i - 1];
    const cumulative = completed ? splitTimes[i] : null;
    const segment = completed && typeof prevCum === "number" ? Math.max(0, cumulative - prevCum) : null;

    const pbTarget =
      typeof baselineRecord?.pbSplits?.[i] === "number" && Number.isFinite(baselineRecord.pbSplits[i])
        ? baselineRecord.pbSplits[i]
        : null;
    const goldTarget =
      typeof baselineRecord?.goldSegments?.[i] === "number" && Number.isFinite(baselineRecord.goldSegments[i])
        ? baselineRecord.goldSegments[i]
        : null;

    const pbDelta = completed && pbTarget !== null ? cumulative - pbTarget : null;
    const goldDelta = completed && goldTarget !== null ? segment - goldTarget : null;
    const isGold = completed && (goldTarget === null || goldDelta < -EPSILON);
    const beatExistingGold = completed && goldTarget !== null && goldDelta < -EPSILON;
    const isAheadOfPb = pbDelta !== null && pbDelta < -EPSILON;

    if (beatExistingGold) {
      goldCount += 1;
    }

    rows.push({
      index: i,
      label: node?.label ?? `Elixir ${i + 1}`,
      phase: node?.phase ?? null,
      completed,
      cumulative,
      segment,
      pbTarget,
      goldTarget,
      pbDelta,
      goldDelta,
      isGold,
      beatExistingGold,
      isAheadOfPb
    });
  }

  const finalCompleted = count > 0 && rows[count - 1]?.completed === true;
  const finalTime = finalCompleted ? rows[count - 1].cumulative : null;
  const prevTotal =
    typeof baselineRecord?.pbTotalTime === "number" && Number.isFinite(baselineRecord.pbTotalTime)
      ? baselineRecord.pbTotalTime
      : null;
  const isNewPb = finalTime !== null && (prevTotal === null || finalTime < prevTotal - EPSILON);

  return {
    rows,
    goldCount,
    isNewPb,
    hasPbBaseline: prevTotal !== null || (baselineRecord?.pbSplits?.length ?? 0) > 0,
    hasGoldBaseline: (baselineRecord?.goldSegments?.length ?? 0) > 0
  };
}

/**
 * Updates persisted split store with improved gold segment durations and (on victory)
 * new personal-best cumulative split timestamps.
 */
function commitRunSplits(store, stageIdx, splitTimes = [], isVictory = false) {
  if (!Number.isInteger(stageIdx) || stageIdx < 0) return store ?? createEmptySplitStore();
  const baseStore = store && typeof store.stages === "object" ? store : createEmptySplitStore();
  const prev = getStageSplitRecord(baseStore, stageIdx);
  const nextGoldSegments = prev.goldSegments.slice();

  for (let i = 0; i < splitTimes.length; i++) {
    const cum = splitTimes[i];
    const prevCum = i === 0 ? 0 : splitTimes[i - 1];
    if (typeof cum !== "number" || !Number.isFinite(cum) || typeof prevCum !== "number") continue;
    const seg = Math.max(0, cum - prevCum);
    const existingGold = nextGoldSegments[i];
    if (typeof existingGold !== "number" || !Number.isFinite(existingGold) || seg < existingGold) {
      nextGoldSegments[i] = seg;
    }
  }

  let nextPbTotal = prev.pbTotalTime;
  let nextPbSplits = prev.pbSplits.slice();
  if (isVictory && splitTimes.length > 0) {
    const total = splitTimes[splitTimes.length - 1];
    if (
      typeof total === "number" &&
      Number.isFinite(total) &&
      (prev.pbTotalTime === null || total <= prev.pbTotalTime)
    ) {
      nextPbTotal = total;
      nextPbSplits = splitTimes.slice();
    }
  }

  return {
    stages: {
      ...baseStore.stages,
      [stageIdx]: {
        pbTotalTime: nextPbTotal,
        pbSplits: nextPbSplits,
        goldSegments: nextGoldSegments
      }
    }
  };
}

/**
 * Computes real-time HUD split pacing metrics combining current segment stopwatch,
 * live pace delta against PB / Gold targets, and latest completed split delta.
 */
function computeLiveSplitHudMetrics({
  elapsed = 0,
  splitTimes = [],
  totalAlembics = 3,
  baselineRecord = null
}) {
  const safeTotal = Math.max(1, totalAlembics);
  const completedCount = Array.isArray(splitTimes) ? splitTimes.length : 0;
  const activeIdx = Math.min(safeTotal - 1, completedCount);
  const prevSplitEnd = completedCount > 0 ? splitTimes[completedCount - 1] : 0;
  const currentSegmentElapsed = completedCount >= safeTotal ? 0 : Math.max(0, elapsed - prevSplitEnd);

  const curPbTarget =
    typeof baselineRecord?.pbSplits?.[activeIdx] === "number" && Number.isFinite(baselineRecord.pbSplits[activeIdx])
      ? baselineRecord.pbSplits[activeIdx]
      : null;
  const curGoldTarget =
    typeof baselineRecord?.goldSegments?.[activeIdx] === "number" && Number.isFinite(baselineRecord.goldSegments[activeIdx])
      ? baselineRecord.goldSegments[activeIdx]
      : null;

  let pbLabel = "PB —";
  let pbDelta = null;
  let pbTone = "neutral";

  let goldLabel = "Gold —";
  let goldDelta = null;
  let goldTone = "neutral";

  if (completedCount > 0) {
    const lastIdx = completedCount - 1;
    const lastCum = splitTimes[lastIdx];
    const lastPrev = lastIdx === 0 ? 0 : splitTimes[lastIdx - 1];
    const lastSeg = Math.max(0, lastCum - lastPrev);
    const lastPbTarget =
      typeof baselineRecord?.pbSplits?.[lastIdx] === "number" ? baselineRecord.pbSplits[lastIdx] : null;
    const lastGoldTarget =
      typeof baselineRecord?.goldSegments?.[lastIdx] === "number" ? baselineRecord.goldSegments[lastIdx] : null;

    if (lastPbTarget !== null) {
      pbDelta = lastCum - lastPbTarget;
      pbLabel = `PB ${formatSplitDelta(pbDelta)}`;
      pbTone = pbDelta < -EPSILON ? "ahead" : pbDelta > EPSILON ? "behind" : "neutral";
    } else if (curPbTarget !== null) {
      pbLabel = `PB ${formatSplitClock(curPbTarget)}`;
    } else {
      pbLabel = `PB ${formatSplitClock(lastCum)}`;
    }

    if (lastGoldTarget !== null) {
      goldDelta = lastSeg - lastGoldTarget;
      const isGold = goldDelta < -EPSILON;
      goldLabel = isGold ? `★ ${formatSplitDelta(goldDelta)}` : `Gold ${formatSplitDelta(goldDelta)}`;
      goldTone = isGold ? "gold" : "behind";
    } else {
      goldLabel = `Seg ${formatSplitClock(lastSeg)}`;
    }
  } else {
    if (curPbTarget !== null) {
      if (elapsed > curPbTarget + EPSILON) {
        pbDelta = elapsed - curPbTarget;
        pbLabel = `PB ${formatSplitDelta(pbDelta)}`;
        pbTone = "behind";
      } else {
        pbLabel = `PB ${formatSplitClock(curPbTarget)}`;
      }
    }
    if (curGoldTarget !== null) {
      if (currentSegmentElapsed > curGoldTarget + EPSILON) {
        goldDelta = currentSegmentElapsed - curGoldTarget;
        goldLabel = `Gold ${formatSplitDelta(goldDelta)}`;
        goldTone = "behind";
      } else {
        goldLabel = `Gold ${formatSplitClock(curGoldTarget)}`;
      }
    }
  }

  return {
    splitHeading:
      completedCount >= safeTotal
        ? `Splits ${safeTotal}/${safeTotal}`
        : `Split ${activeIdx + 1}/${safeTotal}`,
    segmentClock: completedCount >= safeTotal ? formatSplitClock(prevSplitEnd) : formatSplitClock(currentSegmentElapsed),
    pbLabel,
    pbDelta,
    pbTone,
    goldLabel,
    goldDelta,
    goldTone
  };
}

/**
 * Builds a dedicated per-segment speedrun timer breakdown for the Pause Menu
 * and End-of-Run Summary Modal, including segment durations, relative share %,
 * Gold targets/deltas, active in-progress segment clock, and Sum of Best (SoB).
 */
function buildSegmentTimerBreakdown({
  elapsed = 0,
  splitTimes = [],
  splitNodes = [],
  levelAlembics = [],
  baselineRecord = null,
  totalAlembics = 3,
  isPaused = false
}) {
  const safeTotal = Math.max(1, totalAlembics, Array.isArray(splitTimes) ? splitTimes.length : 0);
  const completedCount = Array.isArray(splitTimes) ? splitTimes.length : 0;
  const safeElapsed = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const lastCompletedTime = completedCount > 0 ? splitTimes[completedCount - 1] : 0;
  const segments = [];
  let maxDuration = 0;
  let totalSegmentTime = 0;
  let fastestIndex = -1;
  let fastestDuration = Infinity;

  for (let i = 0; i < safeTotal; i++) {
    const completed = i < completedCount && typeof splitTimes[i] === "number" && Number.isFinite(splitTimes[i]);
    const isActiveSeg = !completed && i === completedCount && safeElapsed > lastCompletedTime;
    const prevCum = i === 0 ? 0 : (splitTimes[i - 1] ?? lastCompletedTime);
    const duration = completed
      ? Math.max(0, splitTimes[i] - (i === 0 ? 0 : splitTimes[i - 1]))
      : isActiveSeg
        ? Math.max(0, safeElapsed - prevCum)
        : null;

    const status = completed
      ? "completed"
      : isActiveSeg
        ? isPaused
          ? "active"
          : "stopped"
        : "pending";

    const node = splitNodes?.[i] ?? levelAlembics?.[i] ?? null;
    const goldTarget =
      typeof baselineRecord?.goldSegments?.[i] === "number" && Number.isFinite(baselineRecord.goldSegments[i])
        ? baselineRecord.goldSegments[i]
        : null;
    const pbCum =
      typeof baselineRecord?.pbSplits?.[i] === "number" && Number.isFinite(baselineRecord.pbSplits[i])
        ? baselineRecord.pbSplits[i]
        : null;
    const pbPrev =
      i === 0
        ? 0
        : typeof baselineRecord?.pbSplits?.[i - 1] === "number" && Number.isFinite(baselineRecord.pbSplits[i - 1])
          ? baselineRecord.pbSplits[i - 1]
          : null;
    const pbSegmentTarget = pbCum !== null && pbPrev !== null ? Math.max(0, pbCum - pbPrev) : null;

    let goldDelta = null;
    if (completed && goldTarget !== null) {
      goldDelta = duration - goldTarget;
    } else if (isActiveSeg && goldTarget !== null && duration > goldTarget + EPSILON) {
      goldDelta = duration - goldTarget;
    }

    const beatExistingGold = completed && goldTarget !== null && goldDelta < -EPSILON;
    const isFirstGold = completed && goldTarget === null;

    if (typeof duration === "number") {
      maxDuration = Math.max(maxDuration, duration);
      totalSegmentTime += duration;
      if (completed && duration < fastestDuration) {
        fastestDuration = duration;
        fastestIndex = i;
      }
    }

    segments.push({
      index: i,
      label: completed ? (node?.label ?? `Segment ${i + 1}`) : `Segment ${i + 1}`,
      phase: completed ? (node?.phase ?? null) : null,
      status,
      duration,
      cumulative: completed ? splitTimes[i] : isActiveSeg ? safeElapsed : null,
      goldTarget,
      pbSegmentTarget,
      goldDelta,
      beatExistingGold,
      isFirstGold,
      sharePct: 0,
      barPct: 0,
      isFastest: false
    });
  }

  const denomShare = Math.max(0.001, totalSegmentTime, safeElapsed);
  const denomBar = Math.max(0.001, maxDuration);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (typeof seg.duration === "number") {
      seg.sharePct = Math.round((seg.duration / denomShare) * 100);
      seg.barPct = Math.max(6, Math.min(100, Math.round((seg.duration / denomBar) * 100)));
    }
    seg.isFastest = i === fastestIndex;
  }

  let sumOfBest = null;
  if (
    baselineRecord &&
    Array.isArray(baselineRecord.goldSegments) &&
    baselineRecord.goldSegments.length >= safeTotal
  ) {
    let sob = 0;
    let valid = true;
    for (let i = 0; i < safeTotal; i++) {
      const g = baselineRecord.goldSegments[i];
      if (typeof g !== "number" || !Number.isFinite(g)) {
        valid = false;
        break;
      }
      sob += g;
    }
    if (valid) sumOfBest = sob;
  }

  return {
    segments,
    completedCount,
    totalSegments: safeTotal,
    elapsed: safeElapsed,
    activeSegmentElapsed: completedCount < safeTotal ? Math.max(0, safeElapsed - lastCompletedTime) : 0,
    fastestIndex,
    fastestDuration: fastestIndex >= 0 ? fastestDuration : null,
    sumOfBest,
    pbTotalTime: baselineRecord?.pbTotalTime ?? null
  };
}

function loadSplitStore(storage, totalStages = 10) {
  if (!storage) return createEmptySplitStore();
  try {
    const raw = storage.getItem(SPLITS_STORAGE_KEY);
    if (!raw) return createEmptySplitStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.stages !== "object") return createEmptySplitStore();
    const stages = {};
    for (const [k, v] of Object.entries(parsed.stages)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || idx >= totalStages || !v || typeof v !== "object") continue;
      const pbTotalTime =
        typeof v.pbTotalTime === "number" && Number.isFinite(v.pbTotalTime) && v.pbTotalTime >= 0
          ? v.pbTotalTime
          : null;
      const pbSplits = Array.isArray(v.pbSplits)
        ? v.pbSplits.filter((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)
        : [];
      const goldSegments = Array.isArray(v.goldSegments)
        ? v.goldSegments.filter((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)
        : [];
      stages[idx] = { pbTotalTime, pbSplits, goldSegments };
    }
    return { stages };
  } catch {
    return createEmptySplitStore();
  }
}

function saveSplitStore(storage, store) {
  if (!storage) return;
  try {
    storage.setItem(SPLITS_STORAGE_KEY, JSON.stringify(store));
  } catch {
  }
}

export {
  SPLITS_STORAGE_KEY,
  buildSegmentTimerBreakdown,
  commitRunSplits,
  computeLiveSplitHudMetrics,
  createEmptySplitStore,
  evaluateSplitComparison,
  formatSplitClock,
  formatSplitDelta,
  getStageSplitRecord,
  loadSplitStore,
  saveSplitStore
};
