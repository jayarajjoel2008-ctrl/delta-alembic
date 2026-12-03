import { LEVELS } from '../game/levels.js';
import { calculateRunScore, formatScore, getScoreGrade } from '../game/scoring.js';
import { formatTime } from './GameHud.js';
import { escapeHtml } from './dom.js';

export function renderStatusModal(
  container,
  { status, summary, currentStage, onResume, onRestart, onNextStage, onTitle }
) {
  if (status !== 'paused' && status !== 'victory' && status !== 'defeat') {
    container.innerHTML = '';
    return;
  }

  const isPaused = status === 'paused';
  const isVictory = status === 'victory';
  const hasNextStage = isVictory && currentStage < LEVELS.length - 1;
  const nextLevel = hasNextStage ? LEVELS[currentStage + 1] : null;
  const curLevel = LEVELS[currentStage] ?? LEVELS[0];

  const heading = isPaused
    ? 'Paused'
    : isVictory
      ? currentStage === LEVELS.length - 1
        ? 'All 10 Stages Mastered'
        : `Stage ${currentStage + 1} Cleared`
      : summary?.defeatReason === 'overheat'
        ? 'Flask Overheated'
        : 'Flask Shattered';

  const subtitle = isPaused
    ? `Stage ${currentStage + 1}/10 · ${curLevel.name} (${curLevel.difficulty})`
    : isVictory
      ? nextLevel
        ? `Pure elixirs isolated! Stage ${nextLevel.index + 1} (${nextLevel.name} · ${nextLevel.difficulty}) is now unlocked.`
        : 'Pure elixirs isolated across all 10 braided delta aqueducts.'
      : summary?.defeatReason === 'overheat'
        ? 'Flask temperature reached 100%. Match the open phase, dodge steam vents, or vent heat with Q.'
        : 'Floodgate locks or silt tides breached all flask seals. Watch the rattle telegraph before surging.';

  const runScore =
    !isPaused && summary
      ? typeof summary.score === 'number'
        ? summary.score
        : calculateRunScore(summary)
      : 0;
  const grade = !isPaused && summary ? getScoreGrade(runScore, summary.outcome) : '';

  const statsHtml =
    !isPaused && summary
      ? `<div class="mt-6 grid grid-cols-4 gap-2 border-y border-[#2A3B47] py-4">
          <div class="flex flex-col items-center">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">Elixirs</span>
            <span class="mt-1 font-mono-tabular text-lg font-semibold text-[#F4EBD9]">
              ${summary.isolatedCount}/${summary.totalAlembics}
            </span>
          </div>
          <div class="flex flex-col items-center border-l border-[#2A3B47]">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">
              ${isVictory ? 'Time' : 'Time'}
            </span>
            <span class="mt-1 font-mono-tabular text-lg font-semibold text-[#F4EBD9]">
              ${formatTime(summary.elapsed)}
            </span>
          </div>
          <div class="flex flex-col items-center border-l border-[#2A3B47]">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">Peak Heat</span>
            <span class="mt-1 font-mono-tabular text-lg font-semibold text-[#F4EBD9]">
              ${Math.round(summary.peakHeat)}%
            </span>
          </div>
          <div class="flex flex-col items-center border-l border-[#2A3B47]" data-testid="run-score">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">Score (${grade})</span>
            <span class="mt-1 font-mono-tabular text-lg font-semibold text-[#84EEFA]">
              ${formatScore(runScore)}
            </span>
          </div>
        </div>`
      : '';

  const primaryButtons = [
    isPaused
      ? `<button type="button" data-modal-resume="true" class="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap">Resume</button>`
      : '',
    hasNextStage && nextLevel
      ? `<button type="button" data-start="true" data-modal-next="true" class="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap">Next Stage ${nextLevel.index + 1}: ${escapeHtml(nextLevel.name)}</button>`
      : '',
    !isPaused && !hasNextStage
      ? `<button type="button" data-start="true" data-modal-restart="true" class="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap">${isVictory ? 'Play Again' : 'Try Again'}</button>`
      : '',
  ].join('');

  const secondaryRestart =
    isPaused || hasNextStage
      ? `<button type="button" data-modal-restart="true" class="flex-1 py-2.5 px-4 rounded-md font-semibold text-sm text-[#E5DEC9] bg-[#1D2C38] hover:bg-[#273B4A] border border-[#445968] transition-colors cursor-pointer whitespace-nowrap">Restart</button>`
      : '';

  container.innerHTML = `
    <div
      class="fixed inset-0 z-30 flex items-center justify-center p-4"
      style="background-color: rgba(8, 13, 18, 0.76)"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div
        class="w-full max-w-md rounded-lg border border-[#8E7447] p-6 sm:p-7 animate-modal-enter"
        style="background-color: #131E27; box-shadow: 0 22px 60px rgba(0, 0, 0, 0.65)"
      >
        <div class="flex flex-col items-center text-center">
          <h2
            id="status-modal-title"
            class="font-display text-3xl font-bold tracking-wide"
            style="color: ${isVictory ? '#F2D086' : isPaused ? '#F4EBD9' : '#F48C82'}"
          >${escapeHtml(heading)}</h2>
          <p class="mt-2 text-sm text-[#BAC7CF] leading-relaxed">${escapeHtml(subtitle)}</p>
        </div>

        ${statsHtml}

        <div class="mt-6 flex flex-col gap-2.5">
          ${primaryButtons}
          <div class="flex items-center gap-2.5">
            ${secondaryRestart}
            <button
              type="button"
              data-modal-stages="true"
              class="flex-1 py-2.5 px-4 rounded-md font-semibold text-sm text-[#C7D3DB] bg-[#18242E] hover:bg-[#233442] border border-[#3B4E5C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Stages
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('[data-modal-resume]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onResume();
  });
  container.querySelector('[data-modal-next]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onNextStage();
  });
  container.querySelectorAll('[data-modal-restart]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onRestart();
    });
  });
  container.querySelector('[data-modal-stages]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onTitle();
  });
}
