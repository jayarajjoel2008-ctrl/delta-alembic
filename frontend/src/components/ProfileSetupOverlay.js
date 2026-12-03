import {
  ANIME_AVATARS,
  DEFAULT_AVATAR_ID,
  renderAnimePresetSvg,
  renderAvatarHtml,
  resizeImageToAvatarDataUrl,
  sanitizeAvatar,
} from '../game/avatars.js';
import { updateCandidateProfile, validateCandidateProfile } from '../game/profile.js';
import { PHASE_PALETTE } from '../game/types.js';
import { escapeHtml } from './dom.js';

const PHASE_OPTIONS = [
  { phase: 'cyan', title: 'Cyan', role: 'Precision Condenser' },
  { phase: 'amber', title: 'Amber', role: 'Harmonic Alchemist' },
  { phase: 'red', title: 'Red', role: 'Pressurized Vanguard' },
];

const EXPERIENCE_OPTIONS = ['Apprentice', 'Journeyman', 'Master'];

export function renderProfileSetupOverlay(
  container,
  { mode, initialProfile, onComplete, onBack }
) {
  const isEdit = mode === 'edit' && Boolean(initialProfile);
  const initialAvatar =
    isEdit && initialProfile?.avatar
      ? sanitizeAvatar(initialProfile.avatar)
      : { kind: 'preset', id: DEFAULT_AVATAR_ID };

  const state = {
    fullName: isEdit && initialProfile ? initialProfile.fullName : '',
    nickname: isEdit && initialProfile ? initialProfile.nickname : '',
    affinityPhase: isEdit && initialProfile ? initialProfile.affinityPhase : 'cyan',
    experience: isEdit && initialProfile ? initialProfile.experience : 'Apprentice',
    bio: isEdit && initialProfile ? initialProfile.bio : '',
    avatar: initialAvatar,
    errors: {},
    avatarError: '',
  };

  const selectedPal = PHASE_PALETTE[state.affinityPhase];

  const avatarButtonsHtml = ANIME_AVATARS.map((av) => {
    const selected = state.avatar.kind === 'preset' && state.avatar.id === av.id;
    return `
      <button
        type="button"
        data-avatar-preset="${av.id}"
        aria-pressed="${selected}"
        aria-label="${escapeHtml(`${av.name} — ${av.title}`)}"
        title="${escapeHtml(`${av.name} · ${av.title}`)}"
        class="group relative flex flex-col items-center p-1 rounded-full border-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84EEFA] ${
          selected
            ? 'bg-[#172836] scale-105 shadow-[0_0_12px_rgba(132,238,250,0.28)]'
            : 'border-[#2B3D4B] bg-[#0D1720] hover:border-[#6A8396] hover:scale-105'
        }"
        style="${selected ? `border-color: ${selectedPal.bright}` : ''}"
      >
        <span class="w-9 h-9 rounded-full overflow-hidden block">
          ${renderAnimePresetSvg(av.id, 36)}
        </span>
      </button>
    `;
  }).join('');

  const phaseButtonsHtml = PHASE_OPTIONS.map((opt) => {
    const pal = PHASE_PALETTE[opt.phase];
    const selected = state.affinityPhase === opt.phase;
    return `
      <button
        type="button"
        data-phase-option="${opt.phase}"
        aria-pressed="${selected}"
        class="flex flex-col items-start gap-1 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84EEFA] ${
          selected
            ? 'bg-[#172836] text-[#F4EBD9]'
            : 'border-[#2B3D4B] bg-[#0D1720] text-[#9EB0BC] hover:border-[#496173]'
        }"
        style="${selected ? `border-color: ${pal.bright}` : ''}"
      >
        <div class="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" class="shrink-0">
            ${
              opt.phase === 'red'
                ? `<polygon points="9,2.5 16,15 2,15" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`
                : opt.phase === 'amber'
                  ? `<polygon points="9,2 16,9 9,16 2,9" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`
                  : `<circle cx="9" cy="9" r="6" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`
            }
          </svg>
          <span
            data-phase-title="${opt.phase}"
            class="text-xs font-bold uppercase tracking-wider"
            style="color: ${selected ? pal.bright : '#D4DFE6'}"
          >${opt.title}</span>
        </div>
        <span class="text-[11px] text-[#8FA4B2] leading-tight">${opt.role}</span>
      </button>
    `;
  }).join('');

  const expOptionsHtml = EXPERIENCE_OPTIONS.map(
    (exp) =>
      `<option value="${exp}"${exp === state.experience ? ' selected' : ''}>${exp}</option>`
  ).join('');

  container.innerHTML = `
    <div
      class="fixed inset-0 z-20 flex flex-col items-center justify-center px-4 sm:px-6 py-4 overflow-y-auto animate-stage-map-enter"
      style="background: radial-gradient(ellipse 85% 75% at 50% 45%, rgba(16, 29, 39, 0.92) 0%, rgba(10, 17, 23, 0.96) 70%, rgba(7, 12, 17, 0.99) 100%)"
    >
      <div class="w-full max-w-xl animate-modal-enter my-auto">
        <div class="flex items-center justify-between mb-3">
          <button
            type="button"
            data-profile-back="true"
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#495B68] bg-[#14202A]/90 hover:bg-[#1D2D3B] hover:border-[#C9A463] text-xs font-semibold uppercase tracking-wider text-[#D8D3C6] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>

          <span class="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B6A78A]">
            ${isEdit ? 'Edit Candidate Dossier' : 'New Candidate Dossier'}
          </span>
        </div>

        <form
          id="profile-setup-form"
          novalidate
          aria-label="${isEdit ? 'Edit Candidate Profile' : 'Candidate Profile Setup'}"
          class="rounded-lg border border-[#3E515F] bg-[#101C26]/95 px-5 sm:px-7 py-5 shadow-[0_20px_50px_rgba(0,0,0,0.58)]"
        >
          <div class="border-b border-[#253643] pb-3.5 mb-4">
            <h1 class="font-display text-2xl sm:text-[26px] font-bold tracking-wide text-[#F4EBD9] leading-tight">
              ${isEdit ? 'Edit Candidate Profile' : 'Candidate Profile Setup'}
            </h1>
            <p class="text-xs sm:text-sm text-[#9FB0BC] mt-1">
              ${
                isEdit
                  ? 'Update your alchemist details, anime avatar, or phase affinity at any time.'
                  : 'Choose an anime sticker or upload a portrait, enter your details, and enter the Start Page.'
              }
            </p>
          </div>

          <fieldset class="mb-4">
            <div class="flex items-center justify-between gap-2 mb-2">
              <legend class="text-xs font-semibold uppercase tracking-wider text-[#C7B796]">
                Candidate Portrait (10 Anime Stickers or Custom Photo)
              </legend>
              <div class="flex items-center gap-1.5">
                <input
                  id="candidate-avatar-upload"
                  type="file"
                  accept="image/*"
                  class="sr-only"
                />
                <label
                  for="candidate-avatar-upload"
                  data-avatar-upload-btn="true"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#495B68] bg-[#14222E] hover:bg-[#1D303F] hover:border-[#C9A463] text-[11px] font-semibold uppercase tracking-wider text-[#E5DEC9] cursor-pointer transition-colors"
                >
                  Upload Photo
                </label>
                <button
                  type="button"
                  id="avatar-reset-btn"
                  class="px-2 py-1 rounded border border-[#3B4E5C] bg-[#101A23] hover:bg-[#1A2936] text-[11px] font-semibold uppercase tracking-wider text-[#9EB0BC] cursor-pointer transition-colors ${
                    state.avatar.kind === 'custom' ? '' : 'hidden'
                  }"
                >
                  Use Sticker
                </button>
              </div>
            </div>
            <div
              data-testid="avatar-picker"
              class="grid grid-cols-5 sm:grid-cols-10 gap-1.5 place-items-center p-2.5 rounded-md border border-[#253643] bg-[#0B141C]"
            >
              ${avatarButtonsHtml}
            </div>
            <p id="avatar-upload-error" role="alert" class="text-xs text-[#FF968B] mt-1 hidden"></p>
          </fieldset>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="candidate-full-name" class="text-xs font-semibold uppercase tracking-wider text-[#C7B796]">
                Full Name <span class="text-[#FF968B]">*</span>
              </label>
              <input
                id="candidate-full-name"
                name="fullName"
                type="text"
                autocomplete="name"
                maxlength="40"
                value="${escapeHtml(state.fullName)}"
                placeholder="e.g. Elena Vance"
                aria-invalid="false"
                class="w-full px-3.5 py-2 rounded-md border bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] transition-colors focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 border-[#334756] focus:border-[#C9A463]"
              />
              <p id="full-name-error" role="alert" class="text-xs text-[#FF968B] hidden"></p>
            </div>

            <div class="flex flex-col gap-1.5">
              <div class="flex items-baseline justify-between">
                <label for="candidate-nickname" class="text-xs font-semibold uppercase tracking-wider text-[#C7B796]">
                  Nickname <span class="text-[#FF968B]">*</span>
                </label>
                <span id="nickname-char-count" class="font-mono-tabular text-[11px] text-[#7D93A2]">
                  ${state.nickname.trim().length}/20
                </span>
              </div>
              <input
                id="candidate-nickname"
                name="nickname"
                type="text"
                autocomplete="nickname"
                maxlength="20"
                value="${escapeHtml(state.nickname)}"
                placeholder="e.g. VaporWeaver"
                aria-invalid="false"
                class="w-full px-3.5 py-2 rounded-md border bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] transition-colors focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 border-[#334756] focus:border-[#C9A463]"
              />
              <p id="nickname-error" role="alert" class="text-xs text-[#FF968B] hidden"></p>
            </div>
          </div>

          <fieldset class="mt-4">
            <legend class="text-xs font-semibold uppercase tracking-wider text-[#C7B796] mb-2">
              Preferred Phase Affinity
            </legend>
            <div class="grid grid-cols-3 gap-2.5">
              ${phaseButtonsHtml}
            </div>
          </fieldset>

          <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="candidate-experience" class="text-xs font-semibold uppercase tracking-wider text-[#C7B796]">
                Guild Experience
              </label>
              <select
                id="candidate-experience"
                name="experience"
                class="w-full px-3.5 py-2 rounded-md border border-[#334756] bg-[#0B141C] text-sm text-[#F4EBD9] focus:border-[#C9A463] focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70 cursor-pointer"
              >
                ${expOptionsHtml}
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="candidate-bio" class="text-xs font-semibold uppercase tracking-wider text-[#C7B796]">
                Field Note <span class="text-[#6F8493] font-normal">(Optional)</span>
              </label>
              <input
                id="candidate-bio"
                name="bio"
                type="text"
                maxlength="60"
                value="${escapeHtml(state.bio)}"
                placeholder="e.g. Steady flask, pure distillate"
                class="w-full px-3.5 py-2 rounded-md border border-[#334756] bg-[#0B141C] text-sm text-[#F4EBD9] placeholder-[#5F7382] focus:border-[#C9A463] focus:outline-none focus:ring-2 focus:ring-[#84EEFA]/70"
              />
            </div>
          </div>

          <div class="mt-5 pt-4 border-t border-[#253643] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <div
                id="preview-crest-wrap"
                data-testid="profile-avatar-preview"
                class="w-11 h-11 rounded-full border-2 flex items-center justify-center shrink-0 overflow-hidden bg-[#0D1720]"
                style="border-color: ${selectedPal.bright}"
              >
                ${renderAvatarHtml(state.avatar, { size: 44, alt: 'Selected candidate avatar' })}
              </div>
              <div class="min-w-0">
                <div id="preview-nickname" class="font-display text-base font-bold text-[#F4EBD9] truncate">
                  ${escapeHtml(state.nickname.trim() || 'Choose a Nickname')}
                </div>
                <div id="preview-meta" class="text-[11px] text-[#9BB0BD] truncate">
                  ${escapeHtml(`${state.experience} · ${selectedPal.name} Affinity`)}
                </div>
              </div>
            </div>

            <button
              type="submit"
              data-complete-profile="true"
              class="px-6 py-3 rounded-md bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] text-[#101820] text-xs font-bold uppercase tracking-wider border border-[#F5DFB0] shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
            >
              ${isEdit ? 'Save Changes &rarr;' : 'Complete Profile &rarr;'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  const fullNameInput = container.querySelector('#candidate-full-name');
  const fullNameErrorEl = container.querySelector('#full-name-error');
  const nicknameInput = container.querySelector('#candidate-nickname');
  const nicknameCountEl = container.querySelector('#nickname-char-count');
  const nicknameErrorEl = container.querySelector('#nickname-error');
  const expSelect = container.querySelector('#candidate-experience');
  const bioInput = container.querySelector('#candidate-bio');
  const previewCrest = container.querySelector('#preview-crest-wrap');
  const previewNickname = container.querySelector('#preview-nickname');
  const previewMeta = container.querySelector('#preview-meta');
  const avatarUploadInput = container.querySelector('#candidate-avatar-upload');
  const avatarResetBtn = container.querySelector('#avatar-reset-btn');
  const avatarErrorEl = container.querySelector('#avatar-upload-error');
  const avatarPresetBtns = container.querySelectorAll('[data-avatar-preset]');

  const syncErrorsDom = () => {
    if (fullNameInput && fullNameErrorEl) {
      const err = state.errors.fullName;
      fullNameInput.setAttribute('aria-invalid', String(Boolean(err)));
      if (err) {
        fullNameInput.setAttribute('aria-describedby', 'full-name-error');
        fullNameInput.classList.remove('border-[#334756]', 'focus:border-[#C9A463]');
        fullNameInput.classList.add('border-[#E46A63]');
        fullNameErrorEl.textContent = err;
        fullNameErrorEl.classList.remove('hidden');
      } else {
        fullNameInput.removeAttribute('aria-describedby');
        fullNameInput.classList.remove('border-[#E46A63]');
        fullNameInput.classList.add('border-[#334756]', 'focus:border-[#C9A463]');
        fullNameErrorEl.textContent = '';
        fullNameErrorEl.classList.add('hidden');
      }
    }

    if (nicknameInput && nicknameErrorEl) {
      const err = state.errors.nickname;
      nicknameInput.setAttribute('aria-invalid', String(Boolean(err)));
      if (err) {
        nicknameInput.setAttribute('aria-describedby', 'nickname-error');
        nicknameInput.classList.remove('border-[#334756]', 'focus:border-[#C9A463]');
        nicknameInput.classList.add('border-[#E46A63]');
        nicknameErrorEl.textContent = err;
        nicknameErrorEl.classList.remove('hidden');
      } else {
        nicknameInput.removeAttribute('aria-describedby');
        nicknameInput.classList.remove('border-[#E46A63]');
        nicknameInput.classList.add('border-[#334756]', 'focus:border-[#C9A463]');
        nicknameErrorEl.textContent = '';
        nicknameErrorEl.classList.add('hidden');
      }
    }
  };

  const syncAvatarPickerDom = () => {
    const pal = PHASE_PALETTE[state.affinityPhase];
    avatarPresetBtns.forEach((btn) => {
      const id = btn.dataset.avatarPreset;
      const selected = state.avatar.kind === 'preset' && state.avatar.id === id;
      btn.setAttribute('aria-pressed', String(selected));
      btn.className = `group relative flex flex-col items-center p-1 rounded-full border-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84EEFA] ${
        selected
          ? 'bg-[#172836] scale-105 shadow-[0_0_12px_rgba(132,238,250,0.28)]'
          : 'border-[#2B3D4B] bg-[#0D1720] hover:border-[#6A8396] hover:scale-105'
      }`;
      btn.style.borderColor = selected ? pal.bright : '';
    });

    if (avatarResetBtn) {
      if (state.avatar.kind === 'custom') {
        avatarResetBtn.classList.remove('hidden');
      } else {
        avatarResetBtn.classList.add('hidden');
      }
    }

    if (avatarErrorEl) {
      if (state.avatarError) {
        avatarErrorEl.textContent = state.avatarError;
        avatarErrorEl.classList.remove('hidden');
      } else {
        avatarErrorEl.textContent = '';
        avatarErrorEl.classList.add('hidden');
      }
    }
  };

  const syncPreviewDom = () => {
    const pal = PHASE_PALETTE[state.affinityPhase];
    if (previewCrest) {
      previewCrest.style.borderColor = pal.bright;
      previewCrest.innerHTML = renderAvatarHtml(state.avatar, {
        size: 44,
        alt: 'Selected candidate avatar',
      });
    }
    if (previewNickname) {
      previewNickname.textContent = state.nickname.trim() || 'Choose a Nickname';
    }
    if (previewMeta) {
      previewMeta.textContent = `${state.experience} · ${pal.name} Affinity`;
    }
    if (nicknameCountEl) {
      nicknameCountEl.textContent = `${state.nickname.trim().length}/20`;
    }
  };

  container.querySelector('[data-profile-back]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onBack();
  });

  avatarPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.avatarPreset;
      if (!id) return;
      state.avatar = { kind: 'preset', id };
      state.avatarError = '';
      syncAvatarPickerDom();
      syncPreviewDom();
    });
  });

  avatarUploadInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      const fallback =
        state.avatar.kind === 'preset'
          ? state.avatar.id
          : (state.avatar.presetFallbackId ?? DEFAULT_AVATAR_ID);
      state.avatar = { kind: 'custom', dataUrl, presetFallbackId: fallback };
      state.avatarError = '';
      syncAvatarPickerDom();
      syncPreviewDom();
    } catch (err) {
      state.avatarError = err instanceof Error ? err.message : 'Unable to process image.';
      syncAvatarPickerDom();
    } finally {
      e.target.value = '';
    }
  });

  avatarResetBtn?.addEventListener('click', () => {
    const fallbackId =
      state.avatar.kind === 'custom' && state.avatar.presetFallbackId
        ? state.avatar.presetFallbackId
        : DEFAULT_AVATAR_ID;
    state.avatar = { kind: 'preset', id: fallbackId };
    state.avatarError = '';
    syncAvatarPickerDom();
    syncPreviewDom();
  });

  fullNameInput?.addEventListener('input', (e) => {
    state.fullName = e.target.value;
    if (state.errors.fullName) {
      delete state.errors.fullName;
      syncErrorsDom();
    }
  });

  nicknameInput?.addEventListener('input', (e) => {
    state.nickname = e.target.value;
    if (state.errors.nickname) {
      delete state.errors.nickname;
      syncErrorsDom();
    }
    syncPreviewDom();
  });

  expSelect?.addEventListener('change', (e) => {
    state.experience = e.target.value;
    syncPreviewDom();
  });

  bioInput?.addEventListener('input', (e) => {
    state.bio = e.target.value;
  });

  const phaseButtons = container.querySelectorAll('[data-phase-option]');
  phaseButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.phaseOption;
      if (!chosen) return;
      state.affinityPhase = chosen;
      phaseButtons.forEach((other) => {
        const p = other.dataset.phaseOption;
        const pal = PHASE_PALETTE[p];
        const selected = p === chosen;
        other.setAttribute('aria-pressed', String(selected));
        other.className = `flex flex-col items-start gap-1 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84EEFA] ${
          selected
            ? 'bg-[#172836] text-[#F4EBD9]'
            : 'border-[#2B3D4B] bg-[#0D1720] text-[#9EB0BC] hover:border-[#496173]'
        }`;
        other.style.borderColor = selected ? pal.bright : '';
        const titleEl = other.querySelector(`[data-phase-title="${p}"]`);
        if (titleEl) {
          titleEl.style.color = selected ? pal.bright : '#D4DFE6';
        }
      });
      syncAvatarPickerDom();
      syncPreviewDom();
    });
  });

  container.querySelector('#profile-setup-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const draft = {
      fullName: state.fullName,
      nickname: state.nickname,
      affinityPhase: state.affinityPhase,
      experience: state.experience,
      bio: state.bio,
      avatar: state.avatar,
    };
    const result =
      isEdit && initialProfile
        ? updateCandidateProfile(initialProfile, draft)
        : validateCandidateProfile(draft);
    if (!result.valid || !result.profile) {
      state.errors = result.errors;
      syncErrorsDom();
      return;
    }
    state.errors = {};
    syncErrorsDom();
    onComplete(result.profile);
  });
}
