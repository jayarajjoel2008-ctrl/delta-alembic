import { formatSplitClock } from "./splits.js";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Estimates speed (px/s) at time `t` from `[t, x, y, ...]` ghost keyframes.
 */
function sampleSpeedAtTime(frames, t) {
  if (!Array.isArray(frames) || frames.length < 2) return 0;
  const clampedT = clamp(t, frames[0][0], frames[frames.length - 1][0]);

  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid][0] <= clampedT) lo = mid;
    else hi = mid - 1;
  }

  const i0 = Math.max(0, lo - 1);
  const i1 = Math.min(frames.length - 1, lo + 1);
  const a = frames[i0];
  const b = frames[i1];
  const dt = b[0] - a[0];
  if (dt <= 1e-4) return 0;
  return Math.hypot(b[1] - a[1], b[2] - a[2]) / dt;
}

/**
 * Evaluates piecewise-linear cumulative PB pace at timestamp `t` using recorded split timestamps.
 */
function samplePiecewiseSplitPaceDelta(t, elapsed, splitTimes = [], pbSplits = [], totalDuration = null) {
  if (!Array.isArray(pbSplits) || pbSplits.length === 0) {
    return 0;
  }
  const anchorsRun = [0];
  const anchorsPb = [0];
  const completedCount = Math.min(splitTimes.length, pbSplits.length);
  for (let i = 0; i < completedCount; i++) {
    anchorsRun.push(splitTimes[i]);
    anchorsPb.push(pbSplits[i]);
  }

  if (completedCount === 0) {
    const estEnd = typeof totalDuration === "number" && totalDuration > 0 ? totalDuration : pbSplits[pbSplits.length - 1];
    if (estEnd <= 0.01) return 0;
    const progress = clamp(t / Math.max(elapsed, estEnd), 0, 1);
    return t - estEnd * progress;
  }

  const lastRunSplit = anchorsRun[anchorsRun.length - 1];
  if (t <= lastRunSplit) {
    for (let i = 1; i < anchorsRun.length; i++) {
      if (t <= anchorsRun[i] || i === anchorsRun.length - 1) {
        const span = Math.max(1e-4, anchorsRun[i] - anchorsRun[i - 1]);
        const u = clamp((t - anchorsRun[i - 1]) / span, 0, 1);
        const expectedPbAtProgress = anchorsPb[i - 1] + (anchorsPb[i] - anchorsPb[i - 1]) * u;
        return t - expectedPbAtProgress;
      }
    }
  }

  const baseDelta = lastRunSplit - anchorsPb[anchorsPb.length - 1];
  const nextPb = pbSplits[completedCount];
  if (typeof nextPb === "number" && nextPb > anchorsPb[anchorsPb.length - 1]) {
    const overrun = Math.max(0, t - lastRunSplit - (nextPb - anchorsPb[anchorsPb.length - 1]));
    return baseDelta + overrun;
  }
  return baseDelta;
}

/**
 * Generates unified time-series buckets (`points`) and SVG geometry coordinates
 * for plotting Speedrun Pacing Delta (s) and Velocity Delta (px/s).
 */
function buildRunPacingChartData({
  elapsed = 0,
  runFrames = [],
  pbGhost = null,
  splitTimes = [],
  baselineRecord = null,
  splitNodes = [],
  bucketCount = 20
}) {
  const safeElapsed = Math.max(0.25, Number.isFinite(elapsed) ? elapsed : 0.25);
  const pbSplits = Array.isArray(baselineRecord?.pbSplits) ? baselineRecord.pbSplits : [];
  const hasPbBaseline = pbSplits.length > 0;
  const hasPbGhost = Boolean(pbGhost?.frames?.length >= 2);
  const count = Math.max(6, Math.min(36, bucketCount));

  const rawSamples = [];
  let sumRunSpeed = 0;
  let peakSpeed = 0;

  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const t = safeElapsed * u;
    const runSpeed = sampleSpeedAtTime(runFrames, t);
    const pbSpeed = hasPbGhost ? sampleSpeedAtTime(pbGhost.frames, t) : null;
    sumRunSpeed += runSpeed;
    if (runSpeed > peakSpeed) peakSpeed = runSpeed;

    const paceDelta = hasPbBaseline
      ? samplePiecewiseSplitPaceDelta(t, safeElapsed, splitTimes, pbSplits, baselineRecord?.pbTotalTime)
      : 0;

    rawSamples.push({
      idx: i,
      t,
      timeLabel: formatSplitClock(t),
      runSpeed,
      pbSpeed,
      paceDelta
    });
  }

  const avgSpeed = sumRunSpeed / rawSamples.length;
  let minPace = -0.5;
  let maxPace = 0.5;
  let minVel = -60;
  let maxVel = 60;
  let maxLead = 0;
  let maxLag = 0;

  const points = rawSamples.map((s) => {
    const velocityDelta = hasPbGhost ? s.runSpeed - s.pbSpeed : s.runSpeed - avgSpeed;
    if (s.paceDelta < minPace) minPace = s.paceDelta;
    if (s.paceDelta > maxPace) maxPace = s.paceDelta;
    if (velocityDelta < minVel) minVel = velocityDelta;
    if (velocityDelta > maxVel) maxVel = velocityDelta;
    if (s.paceDelta < maxLead) maxLead = s.paceDelta;
    if (s.paceDelta > maxLag) maxLag = s.paceDelta;

    return {
      ...s,
      velocityDelta: Math.round(velocityDelta),
      runSpeed: Math.round(s.runSpeed),
      pbSpeed: s.pbSpeed !== null ? Math.round(s.pbSpeed) : null,
      paceDelta: Math.round(s.paceDelta * 100) / 100
    };
  });

  const pacePad = Math.max(0.4, (maxPace - minPace) * 0.15);
  const velPad = Math.max(25, (maxVel - minVel) * 0.15);

  const splitMarkers = (splitTimes ?? []).map((st, i) => ({
    index: i,
    u: clamp(st / safeElapsed, 0, 1),
    t: st,
    label: `S${i + 1}`,
    nodeLabel: splitNodes?.[i]?.label ?? `Elixir ${i + 1}`,
    phase: splitNodes?.[i]?.phase ?? null,
    paceDelta: hasPbBaseline && typeof pbSplits[i] === "number" ? Math.round((st - pbSplits[i]) * 100) / 100 : null
  }));

  const finalPoint = points[points.length - 1];
  return {
    points,
    hasPbBaseline,
    hasPbGhost,
    elapsed: safeElapsed,
    paceDomain: [minPace - pacePad, maxPace + pacePad],
    velDomain: [minVel - velPad, maxVel + velPad],
    splitMarkers,
    stats: {
      avgSpeed: Math.round(avgSpeed),
      peakSpeed: Math.round(peakSpeed),
      finalPaceDelta: hasPbBaseline ? finalPoint.paceDelta : null,
      maxLead: Math.round(maxLead * 100) / 100,
      maxLag: Math.round(maxLag * 100) / 100
    }
  };
}

/**
 * Generates a smooth monotone-like cubic Bezier SVG path through `(x, y)` coordinates.
 */
function buildSmoothCurvePath(coords) {
  if (!Array.isArray(coords) || coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildBaselineAreaPath(coords, baselineY) {
  if (!Array.isArray(coords) || coords.length < 2) return "";
  const curve = buildSmoothCurvePath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${curve} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export {
  buildBaselineAreaPath,
  buildRunPacingChartData,
  buildSmoothCurvePath,
  samplePiecewiseSplitPaceDelta,
  sampleSpeedAtTime
};
