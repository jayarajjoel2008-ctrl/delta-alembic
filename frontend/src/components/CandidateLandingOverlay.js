import { renderAvatarHtml } from '../game/avatars.js';
import { PHASE_PALETTE } from '../game/types.js';
import { escapeHtml } from './dom.js';

export function renderCandidateLandingOverlay(
  container,
  { existingProfile, onNewCandidate, onContinueCandidate, onEditCandidate }
) {
  const affinityPal = existingProfile ? PHASE_PALETTE[existingProfile.affinityPhase] : null;
  const existingControls =
    existingProfile && affinityPal
      ? `<div class="w-full flex items-center gap-2">
          <button
            type="button"
            data-continue-candidate="true"
            class="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold tracking-wider uppercase text-[#E5DEC9] bg-[#13202A]/90 hover:bg-[#1B2D3A] border border-[#495B68] hover:border-[#C9A463] rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            <span
              class="w-6 h-6 rounded-full overflow-hidden border shrink-0 bg-[#0D1720]"
              style="border-color: ${affinityPal.bright}"
            >
              ${renderAvatarHtml(existingProfile.avatar, { size: 24, alt: `${existingProfile.nickname} avatar` })}
            </span>
            <span class="truncate">Continue as ${escapeHtml(existingProfile.nickname)}</span>
            <span
              aria-hidden="true"
              class="text-[10px] font-mono-tabular shrink-0"
              style="color: ${affinityPal.bright}"
            >&rarr;</span>
          </button>
          <button
            type="button"
            data-edit-candidate="true"
            aria-label="Edit profile for ${escapeHtml(existingProfile.nickname)}"
            class="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold tracking-wider uppercase text-[#D7C49B] bg-[#13202A]/90 hover:bg-[#1B2D3A] border border-[#495B68] hover:border-[#C9A463] rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            Edit Profile
          </button>
        </div>`
      : '';

  container.innerHTML = `
    <div
      class="fixed inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6 animate-stage-map-enter"
      style="background: radial-gradient(ellipse at 50% 46%, rgba(10,17,24,0.84) 0%, rgba(10,16,22,0.62) 58%, rgba(8,13,18,0.88) 100%)"
    >
      <div class="w-full max-w-xl flex flex-col items-center text-center pointer-events-auto">
        <svg viewBox="0 0 540 104" class="w-full max-w-[500px] h-auto" role="img" aria-label="Delta Alembic">
          <line x1="48" y1="16" x2="206" y2="16" stroke="#B69358" stroke-width="1.2" opacity="0.7" />
          <line x1="334" y1="16" x2="492" y2="16" stroke="#B69358" stroke-width="1.2" opacity="0.7" />
          <line x1="88" y1="92" x2="452" y2="92" stroke="#B69358" stroke-width="1.2" opacity="0.6" />
          <polygon points="236,8 243,21 229,21" fill="#E04F45" stroke="#FFD3CE" stroke-width="1.2" />
          <polygon points="270,6 278,15 270,24 262,15" fill="#E59B2E" stroke="#FFF0CC" stroke-width="1.2" />
          <circle cx="304" cy="15" r="6" fill="#22B5C7" stroke="#D3F9FF" stroke-width="1.2" />
          <text
            x="270"
            y="72"
            text-anchor="middle"
            fill="#F4EBD9"
            stroke="#0C141B"
            stroke-width="5.5"
            paint-order="stroke fill"
            style="font-family: 'Fraunces', Georgia, serif; font-size: 50px; font-weight: 700; letter-spacing: 0.07em"
          >DELTA ALEMBIC</text>
          <polygon points="80,92 84,88 88,92 84,96" fill="#C9A563" />
          <polygon points="452,92 456,88 460,92 456,96" fill="#C9A563" />
        </svg>

        <p class="mt-3 text-xs sm:text-sm tracking-[0.14em] uppercase text-[#B6A78A]">
          Confluent-Canal Guild Registry
        </p>

        <div class="mt-7 flex flex-col items-center gap-3 w-full max-w-xs">
          <button
            type="button"
            data-new-candidate="true"
            class="w-full inline-flex items-center justify-center gap-2.5 px-8 py-3.5 text-sm sm:text-base font-bold tracking-wider uppercase text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] rounded-md border border-[#F5DFB0] shadow-[0_10px_30px_rgba(0,0,0,0.52)] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
            New Candidate
          </button>
          ${existingControls}
        </div>
      </div>
    </div>
  `;

  container.querySelector('[data-new-candidate]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onNewCandidate();
  });

  container.querySelector('[data-continue-candidate]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onContinueCandidate();
  });

  container.querySelector('[data-edit-candidate]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onEditCandidate();
  });
}
