import { LEVELS } from '../game/levels.js';
import { calculateRunScore, formatScore, getScoreGrade } from '../game/scoring.js';
import { formatSplitClock, formatSplitDelta } from '../game/splits.js';
import { PHASE_PALETTE } from '../game/types.js';
import { formatTime } from './GameHud.js';
import { bindPacingDeltaChartEvents, renderPacingDeltaChartHtml } from './PacingDeltaChart.js';
import { escapeHtml } from './dom.js';

function renderSegmentTimerBreakdownHtml(breakdown, isPaused) {
  if (!breakdown?.segments?.length) return '';

  const badgesHtml = [
    breakdown.sumOfBest !== null
      ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold bg-[#242012] text-[#F4D078] border border-[#6E5923]" title="Sum of Best Segments">SoB ${escapeHtml(formatSplitClock(breakdown.sumOfBest))}</span>`
      : '',
    breakdown.fastestDuration !== null
      ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold bg-[#132934] text-[#84EEFA] border border-[#2B6275]" title="Fastest Completed Segment">Best Seg ${escapeHtml(formatSplitClock(breakdown.fastestDuration))}</span>`
      : '',
    isPaused
      ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold bg-[#16222B] text-[#E6DEC8] border border-[#3C4F5C]">Run ${escapeHtml(formatSplitClock(breakdown.elapsed))}</span>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  const rowsHtml = breakdown.segments
    .map((seg) => {
      const pPal = seg.phase ? PHASE_PALETTE[seg.phase] : null;
      const barColor =
        seg.beatExistingGold || seg.isFirstGold
          ? '#F4D078'
          : pPal
            ? pPal.fill
            : seg.status === 'active'
              ? '#68E3F2'
              : '#4E616E';
      const dotHtml =
        seg.status === 'active'
          ? '<span class="inline-block w-2 h-2 rounded-full shrink-0 bg-[#68E3F2] shadow-[0_0_6px_#68E3F2]"></span>'
          : pPal
            ? `<span class="inline-block w-2 h-2 rounded-full shrink-0" style="background-color: ${pPal.bright}"></span>`
            : '<span class="inline-block w-2 h-2 rounded-full shrink-0 bg-[#40515C]"></span>';

      const statusTag =
        seg.status === 'active'
          ? '<span class="ml-1 px-1 py-px rounded text-[8px] font-bold uppercase tracking-wider bg-[#123642] text-[#84EEFA]">LIVE</span>'
          : seg.beatExistingGold
            ? '<span class="ml-1 px-1 py-px rounded text-[8px] font-bold uppercase tracking-wider bg-[#3B2E12] text-[#F4D078]">GOLD</span>'
            : seg.isFastest && seg.status === 'completed'
              ? '<span class="ml-1 px-1 py-px rounded text-[8px] font-bold uppercase tracking-wider bg-[#182C38] text-[#A8EEF7]">FASTEST</span>'
              : '';

      const durStr = typeof seg.duration === 'number' ? formatSplitClock(seg.duration) : '—';
      const pctStr = typeof seg.duration === 'number' ? `${seg.sharePct}%` : '—';
      const deltaStr =
        seg.status === 'pending'
          ? seg.goldTarget !== null
            ? `Goal ${formatSplitClock(seg.goldTarget)}`
            : '—'
          : seg.goldDelta !== null
            ? `${seg.beatExistingGold ? '★ ' : ''}${formatSplitDelta(seg.goldDelta)}`
            : seg.isFirstGold
              ? '★ Gold'
              : seg.goldTarget !== null
                ? `Goal ${formatSplitClock(seg.goldTarget)}`
                : '—';

      const deltaColor =
        seg.beatExistingGold || seg.isFirstGold
          ? '#F4D078'
          : seg.goldDelta !== null && seg.goldDelta > 0.005
            ? '#FF9C8E'
            : seg.status === 'active'
              ? '#84EEFA'
              : '#90A3AF';

      return `
        <div class="flex flex-col gap-0.5 min-w-0">
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center gap-1.5 min-w-0">
              ${dotHtml}
              <span class="truncate text-[#DFD5C0] font-medium">${escapeHtml(seg.label)}</span>
              ${statusTag}
            </div>
            <div class="flex items-center gap-2.5 shrink-0 font-mono-tabular">
              <span class="text-[10px] text-[#8396A3] w-7 text-right">${escapeHtml(pctStr)}</span>
              <span class="text-[#F4EBD9] font-semibold w-14 text-right">${escapeHtml(durStr)}</span>
              <span class="font-semibold w-16 text-right" style="color: ${deltaColor}">${escapeHtml(deltaStr)}</span>
            </div>
          </div>
          <div class="h-1 w-full rounded-full bg-[#091015] overflow-hidden">
            <div class="h-full rounded-full" style="width: ${seg.barPct}%; background-color: ${barColor}; opacity: ${
              seg.status === 'pending' ? 0.25 : 0.88
            }"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="mt-4 rounded-md border border-[#2A3B47] bg-[#0F1921] p-3" data-testid="segment-timer-breakdown">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-[#B6A78A]">
          Segment Timer Breakdown
        </span>
        <div class="flex flex-wrap items-center gap-1.5">
          ${badgesHtml}
        </div>
      </div>
      <div class="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-[#728592] mb-1.5">
        <span>Segment</span>
        <div class="flex items-center gap-2.5 shrink-0">
          <span class="w-7 text-right">Share</span>
          <span class="w-14 text-right">Seg Time</span>
          <span class="w-16 text-right">vs Gold</span>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        ${rowsHtml}
      </div>
    </div>
  `;
}

export function renderStatusModal(
  container,
  { status, summary, segmentBreakdown, settings, currentStage, onResume, onRestart, onNextStage, onTitle, onOpenLeaderboard, onToggleCrt, onOpenSettings }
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

  const rankBannerHtml =
    isVictory && summary?.leaderboardRank
      ? `<div class="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full border ${
          summary.isStageRecord
            ? 'bg-[#3B2E12] border-[#C9A463] text-[#F4D078]'
            : 'bg-[#122B36] border-[#2C6475] text-[#84EEFA]'
        } text-[11px] font-bold uppercase tracking-wider" data-testid="run-leaderboard-rank">
          ${summary.isStageRecord ? '★ Stage Record · Rank #1' : `Leaderboard Rank #${summary.leaderboardRank}`}
        </div>`
      : '';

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

  const splitComp = !isPaused ? summary?.splitComparison : null;
  const splitRowsHtml = splitComp?.rows?.length
    ? `<div class="mt-4 rounded-md border border-[#2A3B47] bg-[#0F1921] p-3" data-testid="split-comparison-table">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="text-[10px] font-semibold uppercase tracking-wider text-[#B6A78A]">Split Pace Comparison</span>
          <div class="flex items-center gap-1.5">
            ${
              splitComp.goldCount > 0
                ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#3B2E12] text-[#F4D078] border border-[#7B6124]">${splitComp.goldCount} GOLD</span>`
                : ''
            }
            ${
              splitComp.isNewPb && isVictory
                ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#113640] text-[#7CEBFA] border border-[#2A7282]">NEW PB</span>'
                : ''
            }
          </div>
        </div>
        <div class="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-1.5 items-center text-[11px]">
          <span class="text-[9px] font-semibold uppercase tracking-wider text-[#728592]">Split</span>
          <span class="text-[9px] font-semibold uppercase tracking-wider text-[#728592] text-right">Time</span>
          <span class="text-[9px] font-semibold uppercase tracking-wider text-[#728592] text-right">vs PB</span>
          <span class="text-[9px] font-semibold uppercase tracking-wider text-[#728592] text-right">vs Gold</span>
          ${splitComp.rows
            .map((row) => {
              const pPal = row.phase ? PHASE_PALETTE[row.phase] : null;
              const dotHtml = pPal
                ? `<span class="inline-block w-2 h-2 rounded-full shrink-0" style="background-color: ${pPal.bright}"></span>`
                : '<span class="inline-block w-2 h-2 rounded-full shrink-0 bg-[#4E616E]"></span>';
              const timeStr = row.completed ? formatSplitClock(row.cumulative) : '—';
              const pbStr = !row.completed
                ? '—'
                : row.pbDelta !== null
                  ? formatSplitDelta(row.pbDelta)
                  : 'PB Base';
              const pbColor = !row.completed
                ? '#5F717D'
                : row.pbDelta === null
                  ? '#97AAB6'
                  : row.isAheadOfPb
                    ? '#7CEBFA'
                    : '#FF9C8E';
              const goldStr = !row.completed
                ? '—'
                : row.goldDelta !== null
                  ? `${row.beatExistingGold ? '★ ' : ''}${formatSplitDelta(row.goldDelta)}`
                  : '★ Gold';
              const goldColor = !row.completed
                ? '#5F717D'
                : row.beatExistingGold || row.goldDelta === null
                  ? '#F4D078'
                  : '#97AAB6';
              return `
                <div class="flex items-center gap-1.5 min-w-0">
                  ${dotHtml}
                  <span class="truncate text-[#DFD5C0] font-medium">${escapeHtml(row.label)}</span>
                </div>
                <span class="font-mono-tabular text-right text-[#F4EBD9]">${escapeHtml(timeStr)}</span>
                <span class="font-mono-tabular text-right font-semibold" style="color: ${pbColor}">${escapeHtml(pbStr)}</span>
                <span class="font-mono-tabular text-right font-semibold" style="color: ${goldColor}">${escapeHtml(goldStr)}</span>
              `;
            })
            .join('')}
        </div>
      </div>`
    : '';

  const effectiveBreakdown = !isPaused
    ? (summary?.segmentBreakdown ?? segmentBreakdown ?? null)
    : (segmentBreakdown ?? null);
  const segmentBreakdownHtml = renderSegmentTimerBreakdownHtml(effectiveBreakdown, isPaused);
  const pacingChartHtml = !isPaused ? renderPacingDeltaChartHtml(summary?.pacingChartData) : '';

  const crtEnabled = Boolean(settings?.crtEnabled);
  const pauseSettingsHtml = isPaused
    ? `<div class="mt-4 rounded-md border border-[#2A3B47] bg-[#0F1921] px-3 py-2.5 flex items-center justify-between gap-3" data-testid="pause-settings-panel">
        <div class="min-w-0">
          <div class="text-xs font-semibold text-[#F4EBD9]">Retro CRT &amp; Phosphor Bloom</div>
          <div class="text-[10px] text-[#8FA2AE]">Scanline &amp; arcade phosphor post-processing</div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked="${crtEnabled ? 'true' : 'false'}"
            data-pause-crt-toggle="true"
            data-testid="pause-crt-toggle"
            class="px-2.5 py-1 rounded border text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              crtEnabled
                ? 'bg-[#2C7888] border-[#84EEFA] text-[#FFF8E6]'
                : 'bg-[#16212A] border-[#3B4E5C] text-[#9EB0BC]'
            }"
          >
            ${crtEnabled ? 'CRT ON' : 'CRT OFF'}
          </button>
          <button
            type="button"
            data-modal-settings="true"
            class="px-2.5 py-1 rounded border border-[#3B4E5C] bg-[#18242E] hover:bg-[#233442] text-[10px] font-semibold uppercase tracking-wider text-[#CFE0EA] transition-colors cursor-pointer"
          >
            Tune
          </button>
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
        class="w-full ${splitRowsHtml || segmentBreakdownHtml || pacingChartHtml ? 'max-w-xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto rounded-lg border border-[#8E7447] p-6 sm:p-7 animate-modal-enter"
        style="background-color: #131E27; box-shadow: 0 22px 60px rgba(0, 0, 0, 0.65)"
      >
        <div class="flex flex-col items-center text-center">
          <h2
            id="status-modal-title"
            class="font-display text-3xl font-bold tracking-wide"
            style="color: ${isVictory ? '#F2D086' : isPaused ? '#F4EBD9' : '#F48C82'}"
          >${escapeHtml(heading)}</h2>
          ${rankBannerHtml}
          <p class="mt-2 text-sm text-[#BAC7CF] leading-relaxed">${escapeHtml(subtitle)}</p>
        </div>

        ${statsHtml}
        ${pacingChartHtml}
        ${splitRowsHtml}
        ${segmentBreakdownHtml}
        ${pauseSettingsHtml}

        <div class="mt-6 flex flex-col gap-2.5">
          ${primaryButtons}
          <div class="flex items-center gap-2.5">
            ${secondaryRestart}
            <button
              type="button"
              data-modal-leaderboard="true"
              class="flex-1 py-2.5 px-4 rounded-md font-semibold text-sm text-[#F2D99A] bg-[#18242E] hover:bg-[#233442] border border-[#5D523E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Leaderboard
            </button>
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
  container.querySelector('[data-modal-leaderboard]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenLeaderboard === 'function') {
      onOpenLeaderboard(currentStage);
    }
  });
  container.querySelector('[data-pause-crt-toggle]')?.addEventListener('click', () => {
    if (typeof onToggleCrt === 'function') {
      onToggleCrt();
    }
  });
  container.querySelector('[data-modal-settings]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenSettings === 'function') {
      onOpenSettings();
    }
  });
  if (!isPaused && summary?.pacingChartData) {
    bindPacingDeltaChartEvents(container, summary.pacingChartData);
  }
}
