import fs from 'node:fs';
import path from 'node:path';

export const TOTAL_STAGES = 10;

const VALID_PHASES = ['cyan', 'amber', 'red'];
const VALID_EXPERIENCES = ['Apprentice', 'Journeyman', 'Master'];
const VALID_AVATAR_IDS = [
  'aqua-mina',
  'amber-ren',
  'crimson-akane',
  'kitsune-yori',
  'neko-momo',
  'knight-sora',
  'sage-haru',
  'star-yuna',
  'tinker-kai',
  'sovereign-rei',
];
const MAX_CUSTOM_AVATAR_DATA_URL_LENGTH = 180000;
const NICKNAME_PATTERN = /^[A-Za-z0-9 _-]+$/;

export function sanitizeAvatar(raw) {
  if (!raw || typeof raw !== 'object') {
    return { kind: 'preset', id: VALID_AVATAR_IDS[0] };
  }
  if (
    raw.kind === 'custom' &&
    typeof raw.dataUrl === 'string' &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw.dataUrl) &&
    raw.dataUrl.length <= MAX_CUSTOM_AVATAR_DATA_URL_LENGTH
  ) {
    const presetFallbackId =
      typeof raw.presetFallbackId === 'string' && VALID_AVATAR_IDS.includes(raw.presetFallbackId)
        ? raw.presetFallbackId
        : VALID_AVATAR_IDS[0];
    return {
      kind: 'custom',
      dataUrl: raw.dataUrl,
      presetFallbackId,
    };
  }
  const id =
    typeof raw.id === 'string' && VALID_AVATAR_IDS.includes(raw.id) ? raw.id : VALID_AVATAR_IDS[0];
  return { kind: 'preset', id };
}

export function createEmptyProgress() {
  return { clearedStages: [], bestTimes: {}, bestScores: {}, lastScore: null };
}

export function validateProfileDraft(draft, existingCreatedAt) {
  const rawName = typeof draft.fullName === 'string' ? draft.fullName : '';
  const rawNick = typeof draft.nickname === 'string' ? draft.nickname : '';
  const rawBio = typeof draft.bio === 'string' ? draft.bio : '';

  const fullName = rawName.trim().replace(/\s+/g, ' ');
  const nickname = rawNick.trim().replace(/\s+/g, ' ');
  const bio = rawBio.trim().slice(0, 60);
  const errors = {};

  if (!fullName) {
    errors.fullName = 'Please enter your full name.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (fullName.length > 40) {
    errors.fullName = 'Full name must be 40 characters or fewer.';
  }

  if (!nickname) {
    errors.nickname = 'Please choose a nickname.';
  } else if (nickname.length < 2) {
    errors.nickname = 'Nickname must be at least 2 characters.';
  } else if (nickname.length > 20) {
    errors.nickname = 'Nickname must be 20 characters or fewer.';
  } else if (!NICKNAME_PATTERN.test(nickname)) {
    errors.nickname = 'Use letters, numbers, spaces, hyphens, or underscores only.';
  }

  if (errors.fullName || errors.nickname) {
    return { valid: false, errors };
  }

  const affinityPhase = VALID_PHASES.includes(draft.affinityPhase)
    ? draft.affinityPhase
    : 'cyan';
  const experience = VALID_EXPERIENCES.includes(draft.experience)
    ? draft.experience
    : 'Apprentice';

  const createdAt =
    typeof existingCreatedAt === 'number' && Number.isFinite(existingCreatedAt)
      ? existingCreatedAt
      : Date.now();
  const avatar = sanitizeAvatar(draft.avatar);

  return {
    valid: true,
    errors: {},
    profile: {
      fullName,
      nickname,
      affinityPhase,
      experience,
      bio,
      avatar,
      createdAt,
    },
  };
}

export function sanitizeProgress(raw, totalStages = TOTAL_STAGES) {
  if (!raw || typeof raw !== 'object') {
    return createEmptyProgress();
  }
  const obj = raw;
  const clearedSet = new Set();

  if (Array.isArray(obj.clearedStages)) {
    for (const item of obj.clearedStages) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < totalStages) {
        clearedSet.add(item);
      }
    }
  }

  const bestTimes = {};
  if (obj.bestTimes && typeof obj.bestTimes === 'object') {
    for (const [k, v] of Object.entries(obj.bestTimes)) {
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

  const bestScores = {};
  if (obj.bestScores && typeof obj.bestScores === 'object') {
    for (const [k, v] of Object.entries(obj.bestScores)) {
      const idx = Number(k);
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < totalStages &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v >= 0
      ) {
        bestScores[idx] = Math.round(v);
      }
    }
  }

  const lastScore =
    typeof obj.lastScore === 'number' && Number.isFinite(obj.lastScore) && obj.lastScore >= 0
      ? Math.round(obj.lastScore)
      : null;

  return {
    clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
    bestTimes,
    bestScores,
    lastScore,
  };
}

export function mergeProgress(a, b) {
  const clearedSet = new Set([...a.clearedStages, ...b.clearedStages]);
  const bestTimes = { ...a.bestTimes };
  for (const [k, v] of Object.entries(b.bestTimes)) {
    const idx = Number(k);
    const prev = bestTimes[idx];
    bestTimes[idx] =
      typeof prev === 'number' && Number.isFinite(prev) ? Math.min(prev, v) : v;
  }
  const bestScores = { ...(a.bestScores ?? {}) };
  for (const [k, v] of Object.entries(b.bestScores ?? {})) {
    const idx = Number(k);
    const prev = bestScores[idx];
    bestScores[idx] =
      typeof prev === 'number' && Number.isFinite(prev) ? Math.max(prev, v) : v;
  }
  const lastScore =
    typeof b.lastScore === 'number' && Number.isFinite(b.lastScore)
      ? b.lastScore
      : (a.lastScore ?? null);
  return {
    clearedStages: Array.from(clearedSet).sort((aIdx, bIdx) => aIdx - bIdx),
    bestTimes,
    bestScores,
    lastScore,
  };
}

export function getHighestUnlockedStage(clearedStages, totalStages = TOTAL_STAGES) {
  if (totalStages <= 0) return 0;
  const clearedSet = new Set(clearedStages);
  let unlocked = 0;
  while (unlocked < totalStages - 1 && clearedSet.has(unlocked)) {
    unlocked += 1;
  }
  return unlocked;
}

export function isStageUnlocked(stageIdx, clearedStages, totalStages = TOTAL_STAGES) {
  if (stageIdx < 0 || stageIdx >= totalStages) return false;
  return stageIdx <= getHighestUnlockedStage(clearedStages, totalStages);
}

/**
 * File-backed JSON store for candidate profile and stage progression.
 */
export class StateStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.state = this.loadFromDisk();
  }

  loadFromDisk() {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { profile: null, progress: createEmptyProgress() };
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      let profile = null;
      if (parsed.profile && typeof parsed.profile === 'object') {
        const validated = validateProfileDraft(parsed.profile, parsed.profile.createdAt);
        if (validated.valid && validated.profile) {
          profile = validated.profile;
        }
      }
      const progress = sanitizeProgress(parsed.progress);
      return { profile, progress };
    } catch {
      return { profile: null, progress: createEmptyProgress() };
    }
  }

  persistToDisk() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  getProfile() {
    return this.state.profile;
  }

  saveProfile(draft) {
    const existingCreatedAt = this.state.profile?.createdAt;
    const mergedDraft =
      draft && typeof draft === 'object' && !('avatar' in draft) && this.state.profile?.avatar
        ? { avatar: this.state.profile.avatar, ...draft }
        : draft;
    const result = validateProfileDraft(mergedDraft, existingCreatedAt);
    if (!result.valid || !result.profile) {
      return result;
    }
    this.state = { ...this.state, profile: result.profile };
    this.persistToDisk();
    return result;
  }

  clearProfile() {
    this.state = { ...this.state, profile: null };
    this.persistToDisk();
    return null;
  }

  getProgress() {
    return this.state.progress;
  }

  replaceOrMergeProgress(incoming) {
    const sanitized = sanitizeProgress(incoming);
    const merged = mergeProgress(this.state.progress, sanitized);
    this.state = { ...this.state, progress: merged };
    this.persistToDisk();
    return merged;
  }

  recordStageCleared(stageIdx, clearTime, runScore = null) {
    if (
      !Number.isInteger(stageIdx) ||
      stageIdx < 0 ||
      stageIdx >= TOTAL_STAGES ||
      typeof clearTime !== 'number' ||
      !Number.isFinite(clearTime) ||
      clearTime < 0
    ) {
      return { ok: false, error: 'Invalid stageIdx or clearTime.' };
    }

    if (!isStageUnlocked(stageIdx, this.state.progress.clearedStages, TOTAL_STAGES)) {
      return { ok: false, error: `Stage ${stageIdx + 1} is locked.` };
    }

    const clearedSet = new Set(this.state.progress.clearedStages);
    clearedSet.add(stageIdx);
    const clearedStages = Array.from(clearedSet).sort((a, b) => a - b);

    const prevBest = this.state.progress.bestTimes[stageIdx];
    const nextBest =
      typeof prevBest === 'number' && Number.isFinite(prevBest)
        ? Math.min(prevBest, clearTime)
        : clearTime;

    const bestScores = { ...(this.state.progress.bestScores ?? {}) };
    const hasScore = typeof runScore === 'number' && Number.isFinite(runScore) && runScore >= 0;
    if (hasScore) {
      const rounded = Math.round(runScore);
      const prevScore = bestScores[stageIdx];
      bestScores[stageIdx] =
        typeof prevScore === 'number' && Number.isFinite(prevScore)
          ? Math.max(prevScore, rounded)
          : rounded;
    }

    const progress = {
      clearedStages,
      bestTimes: {
        ...this.state.progress.bestTimes,
        [stageIdx]: nextBest,
      },
      bestScores,
      lastScore: hasScore ? Math.round(runScore) : (this.state.progress.lastScore ?? null),
    };

    this.state = { ...this.state, progress };
    this.persistToDisk();
    return { ok: true, progress };
  }

  recordAttemptScore(runScore) {
    if (typeof runScore !== 'number' || !Number.isFinite(runScore) || runScore < 0) {
      return { ok: false, error: 'Invalid score.' };
    }
    const progress = {
      ...this.state.progress,
      bestScores: { ...(this.state.progress.bestScores ?? {}) },
      lastScore: Math.round(runScore),
    };
    this.state = { ...this.state, progress };
    this.persistToDisk();
    return { ok: true, progress };
  }
}
