import { renderAvatarHtml } from '../game/avatars.js';
import { formatRecordTime } from '../game/progression.js';
import { formatScore } from '../game/scoring.js';
import { PHASE_PALETTE } from '../game/types.js';
import { escapeHtml } from './dom.js';

export function renderTitleOverlay(
  container,
  {
    candidateProfile,
    allTimeBest,
    totalScore,
    lastScore,
    clearedCount,
    totalStages,
    onStart,
    onEditProfile,
    onOpenLeaderboard,
    onOpenSettings,
  }
) {
  const phasePal = candidateProfile ? PHASE_PALETTE[candidateProfile.affinityPhase] : null;
  const candidateBlock =
    candidateProfile && phasePal
      ? `<div
          data-testid="active-candidate"
          class="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-medium tracking-wide text-[#CBD7DE]"
        >
          <span
            data-testid="title-candidate-avatar"
            class="w-9 h-9 rounded-full border-2 overflow-hidden shrink-0 bg-[#0D1720] shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
            style="border-color: ${phasePal.bright}"
          >
            ${renderAvatarHtml(candidateProfile.avatar, { size: 36, alt: `${candidateProfile.nickname} avatar` })}
          </span>
          <p class="inline-flex items-center">
            <span class="uppercase tracking-[0.14em] text-[11px] text-[#A89A7E] mr-2">Candidate</span>
            <span class="font-display font-semibold text-[#F4EBD9]">${escapeHtml(candidateProfile.nickname)}</span>
            <span class="mx-2 text-[#495C69]">&middot;</span>
            <span style="color: ${phasePal.bright}">${escapeHtml(candidateProfile.experience)}</span>
          </p>
          <button
            type="button"
            data-edit-candidate="true"
            aria-label="Edit profile for ${escapeHtml(candidateProfile.nickname)}"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#495B68] bg-[#13202A]/85 hover:bg-[#1C2E3C] hover:border-[#C9A463] text-[11px] font-semibold uppercase tracking-wider text-[#DECBA1] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Edit Profile
          </button>
        </div>`
      : '';

  const bestLabel =
    allTimeBest !== null
      ? `All-Time Best across all ${totalStages} stages: ${formatRecordTime(allTimeBest)}`
      : `All-Time Best: Not yet set (${clearedCount} of ${totalStages} stages completed)`;

  const hasAnyScore = totalScore > 0 || (typeof lastScore === 'number' && lastScore >= 0);
  const displayScore = totalScore > 0 ? totalScore : (lastScore ?? 0);
  const scoreAria = hasAnyScore
    ? `Candidate Score: ${formatScore(displayScore)} points${
        typeof lastScore === 'number' ? `, Last Run ${formatScore(lastScore)} points` : ''
      }`
    : 'Candidate Score: Not yet set';

  container.innerHTML = `
    <div
      class="fixed inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6"
      style="background: radial-gradient(ellipse at 50% 46%, rgba(10,17,24,0.82) 0%, rgba(10,16,22,0.56) 58%, rgba(8,13,18,0.84) 100%)"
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

        ${candidateBlock}

        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            class="px-12 py-3.5 text-base font-bold tracking-wider uppercase text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] rounded-md border border-[#F5DFB0] shadow-[0_10px_30px_rgba(0,0,0,0.52)] transition-transform transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            Start
          </button>
          <button
            type="button"
            data-open-leaderboard="true"
            class="px-5 py-3.5 text-sm font-bold tracking-wider uppercase text-[#E5DEC9] bg-[#16232E]/90 hover:bg-[#1F3140] hover:border-[#C9A463] rounded-md border border-[#4D6170] shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            Leaderboard
          </button>
          <button
            type="button"
            data-open-settings="true"
            class="px-5 py-3.5 text-sm font-bold tracking-wider uppercase text-[#CFE0EA] bg-[#14202A]/90 hover:bg-[#1D2D3B] hover:border-[#84EEFA] rounded-md border border-[#3E5260] shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            Settings
          </button>
        </div>

        <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
          <div
            data-testid="candidate-score"
            aria-label="${escapeHtml(scoreAria)}"
            class="inline-flex items-center gap-3 px-4 py-2 rounded-md border border-[#5D523E]"
            style="background-color: rgba(13, 21, 28, 0.86); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42)"
          >
            <span class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B6A78A]">Score</span>
            <span class="h-3.5 w-px bg-[#33434E]" aria-hidden="true"></span>
            <span
              class="font-mono-tabular text-sm font-semibold tracking-wide"
              style="color: ${hasAnyScore ? '#84EEFA' : '#8FA2AE'}"
            >${hasAnyScore ? `${formatScore(displayScore)} pts` : '0 pts'}</span>
            <span class="text-[11px] font-mono-tabular text-[#8FA2AE]">
              ${typeof lastScore === 'number' ? `Last ${formatScore(lastScore)}` : 'No runs yet'}
            </span>
          </div>

          <div
            data-testid="all-time-best"
            aria-label="${escapeHtml(bestLabel)}"
            class="inline-flex items-center gap-3 px-4 py-2 rounded-md border border-[#5D523E]"
            style="background-color: rgba(13, 21, 28, 0.86); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42)"
          >
            <span class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B6A78A]">All-Time Best</span>
            <span class="h-3.5 w-px bg-[#33434E]" aria-hidden="true"></span>
            <span
              class="font-mono-tabular text-sm font-semibold tracking-wide"
              style="color: ${allTimeBest !== null ? '#F3D28A' : '#8FA2AE'}"
            >${allTimeBest !== null ? formatRecordTime(allTimeBest) : '--:--.--'}</span>
            <span class="text-[11px] font-mono-tabular text-[#8FA2AE]">
              ${allTimeBest !== null ? `${totalStages}/${totalStages} Stages` : `${clearedCount}/${totalStages} Cleared`}
            </span>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('[data-start]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onStart();
  });

  container.querySelector('[data-edit-candidate]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onEditProfile();
  });

  container.querySelector('[data-open-leaderboard]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenLeaderboard === 'function') {
      onOpenLeaderboard();
    }
  });

  container.querySelector('[data-open-settings]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenSettings === 'function') {
      onOpenSettings();
    }
  });
}
