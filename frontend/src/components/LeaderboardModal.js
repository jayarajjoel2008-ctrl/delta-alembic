import { renderAvatarHtml } from '../game/avatars.js';
import { getLeaderboardOverview, getStageLeaderboard } from '../game/leaderboard.js';
import { LEVELS } from '../game/levels.js';
import { formatRecordTime } from '../game/progression.js';
import { formatScore } from '../game/scoring.js';
import { formatSplitClock, getStageSplitRecord } from '../game/splits.js';
import { PHASE_PALETTE } from '../game/types.js';
import { escapeHtml } from './dom.js';

function getRankBadgeStyle(rank) {
  if (rank === 1) {
    return { bg: '#3B2E12', border: '#C9A463', text: '#F4D078', label: '#1' };
  }
  if (rank === 2) {
    return { bg: '#23313C', border: '#8CA3B3', text: '#E3EEF5', label: '#2' };
  }
  if (rank === 3) {
    return { bg: '#332319', border: '#A8744E', text: '#E8B184', label: '#3' };
  }
  return { bg: '#152029', border: '#334452', text: '#94A6B3', label: `#${rank}` };
}

export function renderLeaderboardModal(
  container,
  { open, leaderboard, splitStore, initialStage = 0, onSelectStage, onClose }
) {
  if (!open) {
    container.innerHTML = '';
    return;
  }

  let selectedStage = Math.max(0, Math.min(LEVELS.length - 1, initialStage));
  const overview = getLeaderboardOverview(leaderboard, LEVELS.length);

  const renderInner = () => {
    const lvl = LEVELS[selectedStage] ?? LEVELS[0];
    const entries = getStageLeaderboard(leaderboard, selectedStage);
    const stageSplits = getStageSplitRecord(splitStore, selectedStage);

    const tabsHtml = LEVELS.map((stage, idx) => {
      const topInfo = overview.stageTops[idx];
      const active = idx === selectedStage;
      const hasBest = Boolean(topInfo?.bestEntry);
      return `
        <button
          type="button"
          data-lb-stage-tab="${idx}"
          aria-pressed="${active ? 'true' : 'false'}"
          class="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer shrink-0 border ${
            active
              ? 'bg-[#213342] border-[#DEB972] text-[#FFF3D6]'
              : 'bg-[#0F1922] border-[#293946] text-[#9EB0BC] hover:border-[#637887] hover:text-[#E8DFCE]'
          }"
        >
          <span class="font-mono-tabular">S${idx + 1}</span>
          ${
            hasBest
              ? `<span class="w-1.5 h-1.5 rounded-full ${active ? 'bg-[#F4D078]' : 'bg-[#68E3F2]'}" title="Best ${formatRecordTime(topInfo.bestEntry.elapsed)}"></span>`
              : ''
          }
        </button>
      `;
    }).join('');

    const goldStripHtml =
      stageSplits.goldSegments.length > 0
        ? `<div class="flex flex-wrap items-center gap-2 text-[11px] text-[#B8C6CF]">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-[#B6A78A]">Best Gold Segments:</span>
            ${stageSplits.goldSegments
              .map(
                (seg, idx) =>
                  `<span class="px-1.5 py-0.5 rounded bg-[#242012] border border-[#6E5923] font-mono-tabular text-[#F4D078]">S${idx + 1} ${escapeHtml(formatSplitClock(seg))}</span>`
              )
              .join('')}
          </div>`
        : '<span class="text-[11px] text-[#7F929E]">No gold segments recorded for this stage yet.</span>';

    const rowsHtml =
      entries.length > 0
        ? entries
            .map((entry, idx) => {
              const rank = idx + 1;
              const badge = getRankBadgeStyle(rank);
              const splitChipsHtml = entry.splitTimes
                .map((cum, sIdx) => {
                  const seg = entry.segments?.[sIdx];
                  const node = entry.splitNodes?.[sIdx];
                  const pal = node?.phase ? PHASE_PALETTE[node.phase] : null;
                  const segText = typeof seg === 'number' ? `${seg.toFixed(2)}s` : '';
                  const dot = pal
                    ? `<span class="inline-block w-1.5 h-1.5 rounded-full" style="background-color: ${pal.bright}"></span>`
                    : '';
                  return `
                    <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#14202A] border border-[#293A47] font-mono-tabular text-[10px] text-[#CFE0EA]" title="${escapeHtml(node?.label ?? `Split ${sIdx + 1}`)}">
                      ${dot}
                      <span class="text-[#8CA0AD]">S${sIdx + 1}</span>
                      <span class="font-semibold text-[#F4EBD9]">${escapeHtml(formatSplitClock(cum))}</span>
                      ${segText ? `<span class="text-[#88E8F5]">(${escapeHtml(segText)})</span>` : ''}
                    </span>
                  `;
                })
                .join('');

              const avatarHtml = entry.avatar
                ? `<span class="w-7 h-7 rounded-full border border-[#5D523E] overflow-hidden shrink-0 bg-[#0D161E]">${renderAvatarHtml(
                    entry.avatar,
                    { size: 28, alt: `${entry.candidateName} avatar` }
                  )}</span>`
                : '';

              return `
                <div
                  data-testid="leaderboard-entry-${rank}"
                  class="flex flex-col gap-2 rounded-md border ${
                    rank === 1 ? 'border-[#6E5923] bg-[#162229]' : 'border-[#263643] bg-[#0F1921]'
                  } px-3.5 py-2.5"
                >
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 rounded text-xs font-mono-tabular font-bold border"
                        style="background-color: ${badge.bg}; border-color: ${badge.border}; color: ${badge.text}"
                      >${badge.label}</span>
                      ${avatarHtml}
                      <div class="flex flex-col min-w-0">
                        <span class="text-sm font-semibold text-[#F4EBD9] truncate">${escapeHtml(entry.candidateName)}</span>
                        <span class="text-[10px] text-[#8396A3]">${entry.integrity}/3 Seals · ${Math.round(entry.peakHeat)}% Peak Heat</span>
                      </div>
                    </div>

                    <div class="flex items-center gap-4 shrink-0">
                      <div class="flex flex-col items-end">
                        <span class="text-[9px] font-semibold uppercase tracking-wider text-[#7A8D9A]">Score</span>
                        <span class="font-mono-tabular text-xs font-semibold text-[#84EEFA]">${formatScore(entry.score)}</span>
                      </div>
                      <div class="flex flex-col items-end min-w-[78px]">
                        <span class="text-[9px] font-semibold uppercase tracking-wider text-[#7A8D9A]">Clear Time</span>
                        <span class="font-mono-tabular text-sm font-bold" style="color: ${rank === 1 ? '#F4D078' : '#F4EBD9'}">
                          ${escapeHtml(formatRecordTime(entry.elapsed))}
                        </span>
                      </div>
                    </div>
                  </div>
                  ${
                    splitChipsHtml
                      ? `<div class="flex flex-wrap items-center gap-1.5 pl-9">${splitChipsHtml}</div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')
        : `<div class="py-8 text-center rounded-md border border-dashed border-[#2A3B47] bg-[#0D161E]/70">
            <p class="text-sm font-semibold text-[#C6D2DA]">No runs recorded for Stage ${selectedStage + 1} yet</p>
            <p class="mt-1 text-xs text-[#7D919E]">Isolate all ${lvl.alembics.length} elixirs in Stage ${selectedStage + 1} to claim the top rank.</p>
          </div>`;

    container.innerHTML = `
      <div
        class="fixed inset-0 z-40 flex items-center justify-center p-4"
        style="background-color: rgba(7, 12, 17, 0.84)"
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-modal-title"
        data-testid="leaderboard-modal"
      >
        <div
          class="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-[#8E7447] bg-[#131E27] shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden animate-modal-enter"
        >
          <header class="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#263643] bg-[#0F1921]">
            <div>
              <h2 id="leaderboard-modal-title" class="font-display text-2xl font-bold text-[#F4EBD9] tracking-wide">
                Speedrun Leaderboard
              </h2>
              <p class="text-xs text-[#9BB0BD] mt-0.5">
                Top local completion times &amp; split breakdowns across all ${LEVELS.length} aqueducts
              </p>
            </div>
            <div class="flex items-center gap-3">
              ${
                overview.sumOfStageRecords !== null
                  ? `<div class="hidden sm:flex flex-col items-end pr-2 border-r border-[#2A3B47]">
                      <span class="text-[9px] font-semibold uppercase tracking-wider text-[#B6A78A]">10-Stage Sum</span>
                      <span class="font-mono-tabular text-sm font-bold text-[#F4D078]">${escapeHtml(formatRecordTime(overview.sumOfStageRecords))}</span>
                    </div>`
                  : ''
              }
              <button
                type="button"
                data-lb-close="true"
                aria-label="Close leaderboard"
                class="px-3 py-1.5 rounded border border-[#445968] bg-[#182530] hover:bg-[#233442] text-xs font-semibold uppercase tracking-wider text-[#E5DEC9] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </header>

          <div class="px-5 py-3 border-b border-[#22313C] bg-[#101A22] flex items-center gap-1.5 overflow-x-auto">
            ${tabsHtml}
          </div>

          <div class="px-5 py-4 overflow-y-auto flex-1 flex flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#22313C]">
              <div>
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C9A463]">
                  Stage ${selectedStage + 1} · ${escapeHtml(lvl.difficulty)}
                </div>
                <div class="font-display text-lg font-bold text-[#F4EBD9]">${escapeHtml(lvl.name)}</div>
              </div>
              <div class="text-right">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#7D919E]">Stage Record</div>
                <div class="font-mono-tabular text-base font-bold" style="color: ${entries[0] ? '#F4D078' : '#718490'}">
                  ${entries[0] ? escapeHtml(formatRecordTime(entries[0].elapsed)) : '--:--.--'}
                </div>
              </div>
            </div>

            ${goldStripHtml}

            <div class="flex flex-col gap-2" data-testid="leaderboard-rows">
              ${rowsHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('[data-lb-close]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onClose();
    });

    container.querySelectorAll('[data-lb-stage-tab]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const nextStage = Number(e.currentTarget.dataset.lbStageTab);
        if (Number.isInteger(nextStage) && nextStage !== selectedStage) {
          selectedStage = nextStage;
          if (typeof onSelectStage === 'function') {
            onSelectStage(nextStage);
          }
          renderInner();
        }
      });
    });
  };

  renderInner();
}
