import { StorageLike } from './progression';
import { PhaseColor } from './types';

export const CANDIDATE_PROFILE_STORAGE_KEY = 'delta-alembic-candidate-v1';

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

const VALID_PHASES: readonly PhaseColor[] = ['cyan', 'amber', 'red'];
const VALID_EXPERIENCES: readonly ExperienceLevel[] = ['Apprentice', 'Journeyman', 'Master'];
const NICKNAME_PATTERN = /^[A-Za-z0-9 _-]+$/;

export function validateCandidateProfile(
  draft: ProfileDraft,
  now = Date.now()
): ProfileValidationResult {
  const fullName = draft.fullName.trim().replace(/\s+/g, ' ');
  const nickname = draft.nickname.trim().replace(/\s+/g, ' ');
  const bio = draft.bio.trim().slice(0, 60);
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

  const affinityPhase: PhaseColor = VALID_PHASES.includes(draft.affinityPhase)
    ? draft.affinityPhase
    : 'cyan';
  const experience: ExperienceLevel = VALID_EXPERIENCES.includes(draft.experience)
    ? draft.experience
    : 'Apprentice';

  return {
    valid: true,
    errors: {},
    profile: {
      fullName,
      nickname,
      affinityPhase,
      experience,
      bio,
      createdAt: now,
    },
  };
}

export function updateCandidateProfile(
  existing: CandidateProfile,
  draft: ProfileDraft
): ProfileValidationResult {
  return validateCandidateProfile(draft, existing.createdAt);
}

export function loadCandidateProfile(storage: StorageLike | null): CandidateProfile | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CANDIDATE_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CandidateProfile>;
    if (!parsed || typeof parsed !== 'object') return null;

    const validated = validateCandidateProfile(
      {
        fullName: typeof parsed.fullName === 'string' ? parsed.fullName : '',
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
        affinityPhase: (parsed.affinityPhase as PhaseColor) ?? 'cyan',
        experience: (parsed.experience as ExperienceLevel) ?? 'Apprentice',
        bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      },
      typeof parsed.createdAt === 'number' && Number.isFinite(parsed.createdAt)
        ? parsed.createdAt
        : Date.now()
    );

    return validated.valid && validated.profile ? validated.profile : null;
  } catch {
    return null;
  }
}

export function saveCandidateProfile(
  storage: StorageLike | null,
  profile: CandidateProfile
): void {
  if (!storage) return;
  try {
    storage.setItem(CANDIDATE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or sandbox errors cleanly
  }
}
