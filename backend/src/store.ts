import fs from 'node:fs';
import path from 'node:path';

export type PhaseColor = 'red' | 'amber' | 'cyan';
export type ExperienceLevel = 'Apprentice' | 'Journeyman' | 'Master';

export interface CandidateProfile {
  fullName: string;
  nickname: string;
  affinityPhase: PhaseColor;
  experience: ExperienceLevel;
  bio: string;
  createdAt: number;
}

export interface ProfileDraft {
  fullName: string;
  nickname: string;
  affinityPhase: PhaseColor;
  experience: ExperienceLevel;
  bio: string;
}

export interface ProfileValidationErrors {
  fullName?: string;
  nickname?: string;
}

export interface ProfileValidationResult {
  valid: boolean;
  errors: ProfileValidationErrors;
  profile?: CandidateProfile;
}

export interface ProgressState {
  clearedStages: number[];
  bestTimes: Record<number, number>;
}

export interface PersistedAppState {
  profile: CandidateProfile | null;
  progress: ProgressState;
}

export const TOTAL_STAGES = 10;

const VALID_PHASES: readonly PhaseColor[] = ['cyan', 'amber', 'red'];
const VALID_EXPERIENCES: readonly ExperienceLevel[] = ['Apprentice', 'Journeyman', 'Master'];
const NICKNAME_PATTERN = /^[A-Za-z0-9 _-]+$/;

export function createEmptyProgress(): ProgressState {
  return { clearedStages: [], bestTimes: {} };
}

export function validateProfileDraft(
  draft: Partial<ProfileDraft>,
  existingCreatedAt?: number
): ProfileValidationResult {
  const rawName = typeof draft.fullName === 'string' ? draft.fullName : '';
  const rawNick = typeof draft.nickname === 'string' ? draft.nickname : '';
  const rawBio = typeof draft.bio === 'string' ? draft.bio : '';

  const fullName = rawName.trim().replace(/\s+/g, ' ');
  const nickname = rawNick.trim().replace(/\s+/g, ' ');
  const bio = rawBio.trim().slice(0, 60);
  const errors: ProfileValidationErrors = {};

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

  const affinityPhase: PhaseColor = VALID_PHASES.includes(draft.affinityPhase as PhaseColor)
    ? (draft.affinityPhase as PhaseColor)
    : 'cyan';
  const experience: ExperienceLevel = VALID_EXPERIENCES.includes(
    draft.experience as ExperienceLevel
  )
    ? (draft.experience as ExperienceLevel)
    : 'Apprentice';

  const createdAt =
    typeof existingCreatedAt === 'number' && Number.isFinite(existingCreatedAt)
      ? existingCreatedAt
      : Date.now();

  return {
    valid: true,
    errors: {},
    profile: {
      fullName,
      nickname,
      affinityPhase,
      experience,
      bio,
      createdAt,
    },
  };
}

export function sanitizeProgress(raw: unknown, totalStages = TOTAL_STAGES): ProgressState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyProgress();
  }
  const obj = raw as Partial<ProgressState>;
  const clearedSet = new Set<number>();

  if (Array.isArray(obj.clearedStages)) {
    for (const item of obj.clearedStages) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < totalStages) {
        clearedSet.add(item);
      }
    }
  }

  const bestTimes: Record<number, number> = {};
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

  return {
    clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
    bestTimes,
  };
}

export function mergeProgress(a: ProgressState, b: ProgressState): ProgressState {
  const clearedSet = new Set<number>([...a.clearedStages, ...b.clearedStages]);
  const bestTimes: Record<number, number> = { ...a.bestTimes };
  for (const [k, v] of Object.entries(b.bestTimes)) {
    const idx = Number(k);
    const prev = bestTimes[idx];
    bestTimes[idx] =
      typeof prev === 'number' && Number.isFinite(prev) ? Math.min(prev, v) : v;
  }
  return {
    clearedStages: Array.from(clearedSet).sort((aIdx, bIdx) => aIdx - bIdx),
    bestTimes,
  };
}

export function getHighestUnlockedStage(clearedStages: number[], totalStages = TOTAL_STAGES): number {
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
  totalStages = TOTAL_STAGES
): boolean {
  if (stageIdx < 0 || stageIdx >= totalStages) return false;
  return stageIdx <= getHighestUnlockedStage(clearedStages, totalStages);
}

/**
 * File-backed JSON store for candidate profile and stage progression.
 */
export class StateStore {
  private readonly filePath: string;
  private state: PersistedAppState;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): PersistedAppState {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { profile: null, progress: createEmptyProgress() };
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      let profile: CandidateProfile | null = null;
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

  private persistToDisk(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  getProfile(): CandidateProfile | null {
    return this.state.profile;
  }

  saveProfile(draft: Partial<ProfileDraft>): ProfileValidationResult {
    const existingCreatedAt = this.state.profile?.createdAt;
    const result = validateProfileDraft(draft, existingCreatedAt);
    if (!result.valid || !result.profile) {
      return result;
    }
    this.state = { ...this.state, profile: result.profile };
    this.persistToDisk();
    return result;
  }

  clearProfile(): null {
    this.state = { ...this.state, profile: null };
    this.persistToDisk();
    return null;
  }

  getProgress(): ProgressState {
    return this.state.progress;
  }

  replaceOrMergeProgress(incoming: unknown): ProgressState {
    const sanitized = sanitizeProgress(incoming);
    const merged = mergeProgress(this.state.progress, sanitized);
    this.state = { ...this.state, progress: merged };
    this.persistToDisk();
    return merged;
  }

  recordStageCleared(stageIdx: number, clearTime: number): { ok: true; progress: ProgressState } | { ok: false; error: string } {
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

    const progress: ProgressState = {
      clearedStages,
      bestTimes: {
        ...this.state.progress.bestTimes,
        [stageIdx]: nextBest,
      },
    };

    this.state = { ...this.state, progress };
    this.persistToDisk();
    return { ok: true, progress };
  }
}
