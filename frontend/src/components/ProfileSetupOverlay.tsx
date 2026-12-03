import React, { useState } from 'react';
import {
  CandidateProfile,
  ExperienceLevel,
  ProfileValidationErrors,
  updateCandidateProfile,
  validateCandidateProfile,
} from '../game/profile';
import { PHASE_PALETTE, PhaseColor } from '../game/types';

interface ProfileSetupOverlayProps {
  mode: 'create' | 'edit';
  initialProfile?: CandidateProfile | null;
  onComplete: (profile: CandidateProfile) => void;
  onBack: () => void;
}

const PHASE_OPTIONS: {
  phase: PhaseColor;
  title: string;
  role: string;
}[] = [
  { phase: 'cyan', title: 'Cyan', role: 'Precision Condenser' },
  { phase: 'amber', title: 'Amber', role: 'Harmonic Alchemist' },
  { phase: 'red', title: 'Red', role: 'Pressurized Vanguard' },
];

const EXPERIENCE_OPTIONS: ExperienceLevel[] = ['Apprentice', 'Journeyman', 'Master'];

function PhaseCrest({ phase }: { phase: PhaseColor }) {
  const pal = PHASE_PALETTE[phase];
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
      {phase === 'red' && (
        <polygon points="9,2.5 16,15 2,15" fill={pal.fill} stroke={pal.bright} strokeWidth="1.5" />
      )}
      {phase === 'amber' && (
        <polygon points="9,2 16,9 9,16 2,9" fill={pal.fill} stroke={pal.bright} strokeWidth="1.5" />
      )}
      {phase === 'cyan' && (
        <circle cx="9" cy="9" r="6" fill={pal.fill} stroke={pal.bright} strokeWidth="1.5" />
      )}
    </svg>
  );
}

export const ProfileSetupOverlay: React.FC<ProfileSetupOverlayProps> = ({
  mode,
  initialProfile,
  onComplete,
  onBack,
}) => {
  const isEdit = mode === 'edit' && Boolean(initialProfile);
  const [fullName, setFullName] = useState(isEdit && initialProfile ? initialProfile.fullName : '');
  const [nickname, setNickname] = useState(isEdit && initialProfile ? initialProfile.nickname : '');
  const [affinityPhase, setAffinityPhase] = useState<PhaseColor>(
    isEdit && initialProfile ? initialProfile.affinityPhase : 'cyan'
  );
  const [experience, setExperience] = useState<ExperienceLevel>(
    isEdit && initialProfile ? initialProfile.experience : 'Apprentice'
  );
  const [bio, setBio] = useState(isEdit && initialProfile ? initialProfile.bio : '');
  const [errors, setErrors] = useState<ProfileValidationErrors>({});

  const selectedPal = PHASE_PALETTE[affinityPhase];

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const draft = {
      fullName,
      nickname,
      affinityPhase,
      experience,
      bio,
    };
    const result =
      isEdit && initialProfile
        ? updateCandidateProfile(initialProfile, draft)
        : validateCandidateProfile(draft);

    if (!result.valid || !result.profile) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    onComplete(result.profile);
  };

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-center px-4 sm:px-6 py-5 overflow-y-auto animate-stage-map-enter"
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 50% 45%, rgba(16, 29, 39, 0.92) 0%, rgba(10, 17, 23, 0.96) 70%, rgba(7, 12, 17, 0.99) 100%)',
      }}
    >
      <div className="w-full max-w-xl animate-modal-enter">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#495B68] bg-[#14202A]/90 hover:bg-[#1D2D3B] hover:border-[#C9A463] text-xs font-semibold uppercase tracking-wider text-[#D8D3C6] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>

          <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B6A78A]">
            {isEdit ? 'Edit Candidate Dossier' : 'New Candidate Dossier'}
          </span>
        </div>

        {/* Profile Setup Form Panel */}
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label={isEdit ? 'Edit Candidate Profile' : 'Candidate Profile Setup'}
          className="rounded-lg border border-[#3E515F] bg-[#101C26]/95 px-6 sm:px-7 py-6 shadow-[0_20px_50px_rgba(0,0,0,0.58)]"
        >
          <div className="border-b border-[#253643] pb-4 mb-5">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-wide text-[#F4EBD9] leading-tight">
              {isEdit ? 'Edit Candidate Profile' : 'Candidate Profile Setup'}
            </h1>
            <p className="text-xs sm:text-sm text-[#9FB0BC] mt-1">
              {isEdit
                ? 'Update your alchemist details, nickname, or phase affinity at any time.'
                : 'Enter your alchemist details and choose a nickname before entering the Start Page.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="candidate-full-name"
                className="text-xs font-semibold uppercase tracking-wider text-[#C7B796]"
              >
                Full Name <span className="text-[#FF968B]">*</span>
              </label>
              <input
                id="candidate-full-name"
                name="fullName"
                type="text"
                autoComplete="name"
                maxLength={40}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.fullName) {
                    setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                }}
                placeholder="e.g. Elena Vance"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'full-name-error' : undefined}
                className={`w-full px-3.5 py-2.5 rounded-md border bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] transition-colors focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 ${
                  errors.fullName
                    ? 'border-[#E46A63]'
                    : 'border-[#334756] focus:border-[#C9A463]'
                }`}
              />
              {errors.fullName && (
                <p id="full-name-error" role="alert" className="text-xs text-[#FF968B]">
                  {errors.fullName}
                </p>
              )}
            </div>

            {/* Nickname */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="candidate-nickname"
                  className="text-xs font-semibold uppercase tracking-wider text-[#C7B796]"
                >
                  Nickname <span className="text-[#FF968B]">*</span>
                </label>
                <span className="font-mono-tabular text-[11px] text-[#7D93A2]">
                  {`${nickname.trim().length}/20`}
                </span>
              </div>
              <input
                id="candidate-nickname"
                name="nickname"
                type="text"
                autoComplete="nickname"
                maxLength={20}
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (errors.nickname) {
                    setErrors((prev) => ({ ...prev, nickname: undefined }));
                  }
                }}
                placeholder="e.g. VaporWeaver"
                aria-invalid={Boolean(errors.nickname)}
                aria-describedby={errors.nickname ? 'nickname-error' : undefined}
                className={`w-full px-3.5 py-2.5 rounded-md border bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] transition-colors focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 ${
                  errors.nickname
                    ? 'border-[#E46A63]'
                    : 'border-[#334756] focus:border-[#C9A463]'
                }`}
              />
              {errors.nickname && (
                <p id="nickname-error" role="alert" className="text-xs text-[#FF968B]">
                  {errors.nickname}
                </p>
              )}
            </div>
          </div>

          {/* Phase Affinity Selector */}
          <fieldset className="mt-5">
            <legend className="text-xs font-semibold uppercase tracking-wider text-[#C7B796] mb-2">
              Preferred Phase Affinity
            </legend>
            <div className="grid grid-cols-3 gap-2.5">
              {PHASE_OPTIONS.map((opt) => {
                const pal = PHASE_PALETTE[opt.phase];
                const selected = affinityPhase === opt.phase;
                return (
                  <button
                    key={opt.phase}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAffinityPhase(opt.phase)}
                    className={`flex flex-col items-start gap-1 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84EEFA] ${
                      selected
                        ? 'bg-[#172836] text-[#F4EBD9]'
                        : 'border-[#2B3D4B] bg-[#0D1720] text-[#9EB0BC] hover:border-[#496173]'
                    }`}
                    style={selected ? { borderColor: pal.bright } : undefined}
                  >
                    <div className="flex items-center gap-2">
                      <PhaseCrest phase={opt.phase} />
                      <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: selected ? pal.bright : '#D4DFE6' }}
                      >
                        {opt.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8FA4B2] leading-tight">
                      {opt.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Experience Rank & Optional Motto */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="candidate-experience"
                className="text-xs font-semibold uppercase tracking-wider text-[#C7B796]"
              >
                Guild Experience
              </label>
              <select
                id="candidate-experience"
                name="experience"
                value={experience}
                onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#334756] bg-[#0B141C] text-sm text-[#F4EBD9] focus:border-[#C9A463] focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 cursor-pointer"
              >
                {EXPERIENCE_OPTIONS.map((exp) => (
                  <option key={exp} value={exp}>
                    {exp}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="candidate-bio"
                className="text-xs font-semibold uppercase tracking-wider text-[#C7B796]"
              >
                Field Note <span className="text-[#6F8493] font-normal">(Optional)</span>
              </label>
              <input
                id="candidate-bio"
                name="bio"
                type="text"
                maxLength={60}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g. Steady flask, pure distillate"
                className="w-full px-3.5 py-2.5 rounded-md border border-[#334756] bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] focus:border-[#C9A463] focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70"
              />
            </div>
          </div>

          {/* Live Candidate Credential Preview & Submit */}
          <div className="mt-6 pt-5 border-t border-[#253643] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 bg-[#0D1720]"
                style={{ borderColor: selectedPal.bright }}
              >
                <PhaseCrest phase={affinityPhase} />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-[#F4EBD9] truncate">
                  {nickname.trim() || 'Choose a Nickname'}
                </div>
                <div className="text-[11px] text-[#9BB0BD] truncate">
                  {`${experience} · ${selectedPal.name} Affinity`}
                </div>
              </div>
            </div>

            <button
              type="submit"
              data-complete-profile="true"
              className="px-6 py-3 rounded-md bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] text-[#101820] text-xs font-bold uppercase tracking-wider border border-[#F5DFB0] shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
            >
              {isEdit ? 'Save Changes →' : 'Complete Profile →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
