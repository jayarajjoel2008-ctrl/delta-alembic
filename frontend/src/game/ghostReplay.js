const GHOST_STORAGE_KEY = "delta-alembic-pb-ghosts-v1";
const GHOST_SAMPLE_INTERVAL = 1 / 20;
const GHOST_MAX_FRAMES = 3600;
const GHOST_POST_FINISH_FADE = 0.45;

function round2(n) {
  return Math.round(n * 100) / 100;
}

function createEmptyGhostStore() {
  return { stages: {} };
}

function createGhostRecorder() {
  return {
    frames: [],
    lastRecordedTime: -Infinity,
    lastFacing: null,
    lastCondensing: null
  };
}

function createEmptyGhostPose() {
  return {
    active: false,
    x: 0,
    y: 0,
    w: 28,
    h: 42,
    facing: 1,
    scaleX: 1,
    scaleY: 1,
    stridePhase: 0,
    condensing: false,
    alpha: 0,
    finished: false,
    elapsed: 0,
    duration: 0
  };
}

/**
 * Records a quantized player state keyframe into the ghost recorder at ~20Hz
 * (or immediately when facing/condensing toggles or force=true).
 */
function recordGhostSample(recorder, sim, force = false) {
  if (!recorder || !sim?.player || !Array.isArray(recorder.frames)) return false;
  if (recorder.frames.length >= GHOST_MAX_FRAMES && !force) return false;

  const p = sim.player;
  const t = Math.max(0, sim.elapsed ?? 0);
  const facing = p.facing >= 0 ? 1 : -1;
  const condensing = p.condensing ? 1 : 0;

  const isFirst = recorder.frames.length === 0;
  const dueByTime = t - recorder.lastRecordedTime >= GHOST_SAMPLE_INTERVAL - 1e-6;
  const eventChanged = facing !== recorder.lastFacing || condensing !== recorder.lastCondensing;

  if (!isFirst && !force && !dueByTime && !eventChanged) {
    return false;
  }

  // Avoid duplicate identical timestamps unless replacing the final pose
  if (!isFirst && Math.abs(t - recorder.lastRecordedTime) < 1e-5) {
    const prev = recorder.frames[recorder.frames.length - 1];
    prev[1] = round2(p.x);
    prev[2] = round2(p.y);
    prev[3] = facing;
    prev[4] = round2(p.scaleX ?? 1);
    prev[5] = round2(p.scaleY ?? 1);
    prev[6] = round2(p.stridePhase ?? 0);
    prev[7] = condensing;
  } else {
    if (recorder.frames.length >= GHOST_MAX_FRAMES) {
      recorder.frames.pop();
    }
    recorder.frames.push([
      round2(t),
      round2(p.x),
      round2(p.y),
      facing,
      round2(p.scaleX ?? 1),
      round2(p.scaleY ?? 1),
      round2(p.stridePhase ?? 0),
      condensing
    ]);
  }

  recorder.lastRecordedTime = t;
  recorder.lastFacing = facing;
  recorder.lastCondensing = condensing;
  return true;
}

/**
 * Samples and linearly interpolates the personal-best ghost pose at `elapsed`.
 * Mutates and returns `outPose` when supplied for zero-allocation 60Hz playback.
 */
function sampleGhostPoseAtTime(pbGhost, elapsed, outPose = createEmptyGhostPose()) {
  const frames = pbGhost?.frames;
  if (!pbGhost || !Array.isArray(frames) || frames.length === 0) {
    outPose.active = false;
    outPose.alpha = 0;
    return outPose;
  }

  const safeElapsed = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const duration = Math.max(0, pbGhost.duration ?? frames[frames.length - 1][0]);

  if (safeElapsed >= duration) {
    const fadeOut = 1 - Math.min(1, (safeElapsed - duration) / GHOST_POST_FINISH_FADE);
    if (fadeOut <= 0.01) {
      outPose.active = false;
      outPose.alpha = 0;
      outPose.finished = true;
      return outPose;
    }
    const last = frames[frames.length - 1];
    outPose.active = true;
    outPose.x = last[1];
    outPose.y = last[2];
    outPose.w = 28;
    outPose.h = 42;
    outPose.facing = last[3] >= 0 ? 1 : -1;
    outPose.scaleX = last[4];
    outPose.scaleY = last[5];
    outPose.stridePhase = last[6];
    outPose.condensing = Boolean(last[7]);
    outPose.alpha = fadeOut * 0.56;
    outPose.finished = true;
    outPose.elapsed = safeElapsed;
    outPose.duration = duration;
    return outPose;
  }

  if (frames.length === 1 || safeElapsed <= frames[0][0]) {
    const f = frames[0];
    outPose.active = true;
    outPose.x = f[1];
    outPose.y = f[2];
    outPose.w = 28;
    outPose.h = 42;
    outPose.facing = f[3] >= 0 ? 1 : -1;
    outPose.scaleX = f[4];
    outPose.scaleY = f[5];
    outPose.stridePhase = f[6];
    outPose.condensing = Boolean(f[7]);
    outPose.alpha = 0.56;
    outPose.finished = false;
    outPose.elapsed = safeElapsed;
    outPose.duration = duration;
    return outPose;
  }

  // Binary search for highest frame index with t <= safeElapsed
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid][0] <= safeElapsed) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  const a = frames[lo];
  const b = frames[Math.min(frames.length - 1, lo + 1)];
  const span = Math.max(1e-5, b[0] - a[0]);
  const u = lo === frames.length - 1 ? 0 : Math.max(0, Math.min(1, (safeElapsed - a[0]) / span));

  outPose.active = true;
  outPose.x = a[1] + (b[1] - a[1]) * u;
  outPose.y = a[2] + (b[2] - a[2]) * u;
  outPose.w = 28;
  outPose.h = 42;
  outPose.facing = (u < 0.5 ? a[3] : b[3]) >= 0 ? 1 : -1;
  outPose.scaleX = a[4] + (b[4] - a[4]) * u;
  outPose.scaleY = a[5] + (b[5] - a[5]) * u;
  outPose.stridePhase = a[6] + (b[6] - a[6]) * u;
  outPose.condensing = Boolean(u < 0.5 ? a[7] : b[7]);
  outPose.alpha = 0.56;
  outPose.finished = false;
  outPose.elapsed = safeElapsed;
  outPose.duration = duration;
  return outPose;
}

function getStagePbGhost(store, stageIdx) {
  const entry = store?.stages?.[stageIdx];
  if (!entry || !Array.isArray(entry.frames) || entry.frames.length === 0) {
    return null;
  }
  return entry;
}

/**
 * Commits a stage's recorded ghost frames if there is no existing PB ghost or
 * if the new clear duration is faster than or equal to the recorded PB.
 */
function commitStagePbGhost(store, stageIdx, duration, frames) {
  if (!Number.isInteger(stageIdx) || stageIdx < 0 || !Array.isArray(frames) || frames.length === 0) {
    return store ?? createEmptyGhostStore();
  }
  if (typeof duration !== "number" || !Number.isFinite(duration) || duration < 0) {
    return store ?? createEmptyGhostStore();
  }
  const base = store && typeof store.stages === "object" ? store : createEmptyGhostStore();
  const prev = getStagePbGhost(base, stageIdx);
  if (prev && prev.duration < duration) {
    return base;
  }
  const compactFrames = frames
    .slice(0, GHOST_MAX_FRAMES)
    .map((f) => [
      round2(f[0]),
      round2(f[1]),
      round2(f[2]),
      f[3] >= 0 ? 1 : -1,
      round2(f[4] ?? 1),
      round2(f[5] ?? 1),
      round2(f[6] ?? 0),
      f[7] ? 1 : 0
    ]);
  return {
    stages: {
      ...base.stages,
      [stageIdx]: {
        stageIndex: stageIdx,
        duration: round2(duration),
        frames: compactFrames
      }
    }
  };
}

function loadGhostStore(storage, totalStages = 10) {
  if (!storage) return createEmptyGhostStore();
  try {
    const raw = storage.getItem(GHOST_STORAGE_KEY);
    if (!raw) return createEmptyGhostStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.stages !== "object") return createEmptyGhostStore();
    const stages = {};
    for (const [k, v] of Object.entries(parsed.stages)) {
      const idx = Number(k);
      if (
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= totalStages ||
        !v ||
        typeof v !== "object" ||
        typeof v.duration !== "number" ||
        !Number.isFinite(v.duration) ||
        !Array.isArray(v.frames) ||
        v.frames.length === 0
      ) {
        continue;
      }
      const validFrames = [];
      for (let i = 0; i < Math.min(v.frames.length, GHOST_MAX_FRAMES); i++) {
        const f = v.frames[i];
        if (!Array.isArray(f) || f.length < 7) continue;
        if (!Number.isFinite(f[0]) || !Number.isFinite(f[1]) || !Number.isFinite(f[2])) continue;
        validFrames.push([
          f[0],
          f[1],
          f[2],
          f[3] >= 0 ? 1 : -1,
          Number.isFinite(f[4]) ? f[4] : 1,
          Number.isFinite(f[5]) ? f[5] : 1,
          Number.isFinite(f[6]) ? f[6] : 0,
          f[7] ? 1 : 0
        ]);
      }
      if (validFrames.length > 0) {
        stages[idx] = {
          stageIndex: idx,
          duration: v.duration,
          frames: validFrames
        };
      }
    }
    return { stages };
  } catch {
    return createEmptyGhostStore();
  }
}

function saveGhostStore(storage, store) {
  if (!storage) return;
  try {
    storage.setItem(GHOST_STORAGE_KEY, JSON.stringify(store));
  } catch {
  }
}

export {
  GHOST_MAX_FRAMES,
  GHOST_POST_FINISH_FADE,
  GHOST_SAMPLE_INTERVAL,
  GHOST_STORAGE_KEY,
  commitStagePbGhost,
  createEmptyGhostPose,
  createEmptyGhostStore,
  createGhostRecorder,
  getStagePbGhost,
  loadGhostStore,
  recordGhostSample,
  sampleGhostPoseAtTime,
  saveGhostStore
};
