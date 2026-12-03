import { sanitizeAvatar } from "./avatars.js";

const CANDIDATE_PROFILE_STORAGE_KEY = "delta-alembic-candidate-v1";
const VALID_PHASES = ["cyan", "amber", "red"];
const VALID_EXPERIENCES = ["Apprentice", "Journeyman", "Master"];
const NICKNAME_PATTERN = /^[A-Za-z0-9 _-]+$/;
function validateCandidateProfile(draft, now = Date.now()) {
  const fullName = draft.fullName.trim().replace(/\s+/g, " ");
  const nickname = draft.nickname.trim().replace(/\s+/g, " ");
  const bio = draft.bio.trim().slice(0, 60);
  const errors = {};
  if (!fullName) {
    errors.fullName = "Please enter your full name.";
  } else if (fullName.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (fullName.length > 40) {
    errors.fullName = "Full name must be 40 characters or fewer.";
  }
  if (!nickname) {
    errors.nickname = "Please choose a nickname.";
  } else if (nickname.length < 2) {
    errors.nickname = "Nickname must be at least 2 characters.";
  } else if (nickname.length > 20) {
    errors.nickname = "Nickname must be 20 characters or fewer.";
  } else if (!NICKNAME_PATTERN.test(nickname)) {
    errors.nickname = "Use letters, numbers, spaces, hyphens, or underscores only.";
  }
  if (errors.fullName || errors.nickname) {
    return { valid: false, errors };
  }
  const affinityPhase = VALID_PHASES.includes(draft.affinityPhase) ? draft.affinityPhase : "cyan";
  const experience = VALID_EXPERIENCES.includes(draft.experience) ? draft.experience : "Apprentice";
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
      createdAt: now
    }
  };
}
function updateCandidateProfile(existing, draft) {
  return validateCandidateProfile({ avatar: existing.avatar, ...draft }, existing.createdAt);
}
function loadCandidateProfile(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CANDIDATE_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const validated = validateCandidateProfile(
      {
        fullName: typeof parsed.fullName === "string" ? parsed.fullName : "",
        nickname: typeof parsed.nickname === "string" ? parsed.nickname : "",
        affinityPhase: parsed.affinityPhase ?? "cyan",
        experience: parsed.experience ?? "Apprentice",
        bio: typeof parsed.bio === "string" ? parsed.bio : "",
        avatar: parsed.avatar
      },
      typeof parsed.createdAt === "number" && Number.isFinite(parsed.createdAt) ? parsed.createdAt : Date.now()
    );
    return validated.valid && validated.profile ? validated.profile : null;
  } catch {
    return null;
  }
}
function saveCandidateProfile(storage, profile) {
  if (!storage) return;
  try {
    storage.setItem(CANDIDATE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
  }
}
export {
  CANDIDATE_PROFILE_STORAGE_KEY,
  loadCandidateProfile,
  saveCandidateProfile,
  updateCandidateProfile,
  validateCandidateProfile
};
