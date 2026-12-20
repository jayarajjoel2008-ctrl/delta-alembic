import { LEVELS } from '../game/levels.js';
import { formatRecordTime } from '../game/progression.js';
import { escapeHtml } from './dom.js';

const MAP_W = 1120;
const MAP_H = 442;
const PATH_NODES = [
  { x: 112, y: 110 },
  { x: 310, y: 74 },
  { x: 508, y: 114 },
  { x: 706, y: 74 },
  { x: 904, y: 112 },
  { x: 904, y: 306 },
  { x: 706, y: 342 },
  { x: 508, y: 302 },
  { x: 310, y: 342 },
  { x: 112, y: 306 },
];

function buildSegmentPath(fromIdx) {
  const a = PATH_NODES[fromIdx];
  const b = PATH_NODES[fromIdx + 1];
  if (fromIdx === 4) {
    return `M ${a.x} ${a.y} C 1072 ${a.y}, 1072 ${b.y}, ${b.x} ${b.y}`;
  }
  const midX = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
}

function getSegmentMidpoint(fromIdx) {
  const a = PATH_NODES[fromIdx];
  const b = PATH_NODES[fromIdx + 1];
  if (fromIdx === 4) {
    return { x: 1030, y: (a.y + b.y) / 2, angle: 90 };
  }
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * 1.35;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x: mx, y: my, angle };
}

function getTierAccent(tier) {
  if (tier === 'Hard') {
    return { text: '#FF968B', stroke: '#E46A63', ringBg: 'rgba(228, 106, 99, 0.14)' };
  }
  if (tier === 'Medium') {
    return { text: '#F6C667', stroke: '#E2AC4C', ringBg: 'rgba(226, 172, 76, 0.14)' };
  }
  return { text: '#88E8F5', stroke: '#60D5E6', ringBg: 'rgba(96, 213, 230, 0.14)' };
}

const SEGMENTS = Array.from({ length: LEVELS.length - 1 }, (_, i) => ({
  index: i,
  d: buildSegmentPath(i),
  mid: getSegmentMidpoint(i),
  toTier: LEVELS[i + 1].difficulty,
}));

function buildBriefingInnerHtml(lvl, clearedSet, bestTimes, highestUnlockedStage) {
  const locked = lvl.index > highestUnlockedStage;
  const cleared = clearedSet.has(lvl.index);
  const best = bestTimes[lvl.index];
  const accent = getTierAccent(lvl.difficulty);

  const mechanicHtml = lvl.mechanicTag
    ? `<span class="text-[#445866]">&middot;</span><span class="text-[#9AB0BE]">${escapeHtml(lvl.mechanicTag)}</span>`
    : '';

  const actionHtml = locked
    ? `<div class="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#2A3A46] bg-[#0D161E] text-xs font-semibold tracking-wide text-[#718694] whitespace-nowrap">
        <svg width="12" height="13" viewBox="0 0 10 11" fill="none" aria-hidden="true">
          <rect x="1.5" y="4.8" width="7" height="5.2" rx="1" fill="currentColor" />
          <path d="M3 4.8V3.4C3 2.2 3.9 1.3 5 1.3C6.1 1.3 7 2.2 7 3.4V4.8" stroke="currentColor" stroke-width="1.2" />
        </svg>
        Clear Stage ${lvl.index} to Unlock
      </div>`
    : `<button
        type="button"
        data-briefing-launch="${lvl.index}"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#D6AD60] hover:bg-[#E3BC70] active:translate-y-[1px] text-[#0D161E] text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(214,173,96,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
      >
        Play Stage ${lvl.index + 1}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>`;

  return `
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
        <span class="font-mono-tabular text-[#C9A463]">Stage ${String(lvl.index + 1).padStart(2, '0')} of ${LEVELS.length}</span>
        <span class="text-[#445866]">&middot;</span>
        <span style="color: ${locked ? '#6E8290' : accent.text}">${escapeHtml(lvl.difficulty)}</span>
        ${mechanicHtml}
      </div>
      <div class="flex items-baseline gap-3 mt-1">
        <h2 class="font-display text-lg font-bold text-[#F5ECDA] whitespace-nowrap">${escapeHtml(lvl.name)}</h2>
        <p class="text-xs text-[#9BB0BD] truncate">${escapeHtml(lvl.subtitle)}</p>
      </div>
    </div>

    <div class="flex items-center gap-6 shrink-0 border-l border-[#253643] pl-6">
      <div class="flex flex-col">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">Elixirs</span>
        <span class="font-mono-tabular text-sm font-semibold text-[#E8E2D2]">${lvl.alembics.length}</span>
      </div>
      <div class="flex flex-col">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">Phase Cycle</span>
        <span class="font-mono-tabular text-sm font-semibold text-[#E8E2D2]">${lvl.phaseDuration.toFixed(1)}s</span>
      </div>
      <div class="flex flex-col min-w-[74px]">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">Best Time</span>
        <span class="font-mono-tabular text-sm font-semibold" style="color: ${cleared ? '#88E8F5' : '#6D818E'}">
          ${cleared && typeof best === 'number' ? formatRecordTime(best) : '--:--.--'}
        </span>
      </div>
    </div>

    <div class="shrink-0">${actionHtml}</div>
  `;
}

export function renderStageSelectOverlay(
  container,
  { clearedStages, bestTimes, highestUnlockedStage, allTimeBest, onLaunchStage, onBack, onOpenLeaderboard, onOpenSettings }
) {
  const clearedSet = new Set(clearedStages);
  let inspectedIdx = Math.min(highestUnlockedStage, LEVELS.length - 1);

  const segmentsSvg = SEGMENTS.map((seg) => {
    const fromCleared = clearedSet.has(seg.index);
    const toUnlocked = seg.index + 1 <= highestUnlockedStage;
    const isFrontierFeed =
      fromCleared && seg.index + 1 === highestUnlockedStage && !clearedSet.has(seg.index + 1);
    const isActiveFlow = fromCleared && toUnlocked;
    const isHardSegment = seg.toTier === 'Hard';

    const innerFlow = isActiveFlow
      ? `<path d="${seg.d}" fill="none" stroke="${isHardSegment ? 'url(#conduitHardGrad)' : 'url(#conduitClearedGrad)'}" stroke-width="${isFrontierFeed ? '3.4' : '3'}" stroke-linecap="round" opacity="${isFrontierFeed ? 0.95 : 0.78}" />
         <path d="${seg.d}" fill="none" stroke="${isFrontierFeed ? '#FCE4A6' : '#C9FAFF'}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="10 26" class="animate-canal-flow" opacity="0.92" />
         <path d="${seg.d}" fill="none" stroke="#FFF6DD" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 157" class="animate-canal-spark" opacity="0.85" />`
      : `<path d="${seg.d}" fill="none" stroke="#344653" stroke-width="2" stroke-dasharray="5 8" stroke-linecap="round" opacity="0.7" />`;

    const midChevron =
      seg.index !== 2
        ? `<g transform="translate(${seg.mid.x}, ${seg.mid.y}) rotate(${seg.mid.angle})" opacity="${isActiveFlow ? 0.9 : 0.55}">
            ${
              isActiveFlow
                ? `<polyline points="-4,-4.5 2,0 -4,4.5" fill="none" stroke="${isFrontierFeed ? '#F7D78C' : '#9CF4FC'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`
                : `<line x1="0" y1="-6" x2="0" y2="6" stroke="#485B69" stroke-width="2" stroke-linecap="round" />`
            }
          </g>`
        : '';

    return `<g>
      <path d="${seg.d}" fill="none" stroke="#0C141B" stroke-width="14" stroke-linecap="round" />
      <path d="${seg.d}" fill="none" stroke="${isActiveFlow ? '#2E4959' : '#1D2C37'}" stroke-width="9" stroke-linecap="round" />
      ${innerFlow}
      ${midChevron}
    </g>`;
  }).join('');

  const desktopNodesHtml = LEVELS.map((lvl, idx) => {
    const coord = PATH_NODES[idx];
    const cleared = clearedSet.has(lvl.index);
    const locked = lvl.index > highestUnlockedStage;
    const isFrontier = lvl.index === highestUnlockedStage && !cleared;
    const isApex = lvl.index === LEVELS.length - 1;
    const isInspected = inspectedIdx === lvl.index;
    const best = bestTimes[lvl.index];
    const accent = getTierAccent(lvl.difficulty);
    const leftPct = `${(coord.x / MAP_W) * 100}%`;
    const topPct = `${(coord.y / MAP_H) * 100}%`;

    const ariaLabel = locked
      ? `Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty}, Locked — complete Stage ${lvl.index} to unlock)`
      : `Play Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty})${
          cleared && typeof best === 'number' ? `, Best ${formatRecordTime(best)}` : ''
        }`;

    const btnStyle =
      !locked && !isFrontier
        ? `border-color: ${accent.stroke}; background-image: radial-gradient(circle at 35% 28%, ${accent.ringBg}, rgba(15, 27, 36, 0.96) 72%)`
        : isFrontier
          ? 'background-image: radial-gradient(circle at 35% 28%, rgba(235, 194, 108, 0.28), rgba(20, 36, 48, 0.98) 72%)'
          : '';

    const frontierRings = isFrontier
      ? `<span aria-hidden="true" class="pointer-events-none absolute inset-[-11px] rounded-full border border-[#F0CA7A]/75 animate-frontier-ring"></span>
         <span aria-hidden="true" class="pointer-events-none absolute inset-[-11px] rounded-full border border-[#84EEFA]/55 animate-frontier-ring-delayed"></span>`
      : '';

    const apexHalo = isApex
      ? `<span aria-hidden="true" class="pointer-events-none absolute inset-[-7px] rotate-45 rounded-[10px] border transition-colors duration-200" style="border-color: ${
          locked ? 'rgba(72, 92, 108, 0.45)' : 'rgba(240, 202, 122, 0.72)'
        }"></span>`
      : '';

    const inspectStroke = locked ? 'rgba(130, 152, 168, 0.5)' : accent.stroke;

    const innerContent = locked
      ? `<div class="flex flex-col items-center justify-center gap-0.5">
          <svg width="12" height="13" viewBox="0 0 10 11" fill="none" aria-hidden="true" class="text-[#5C707E]">
            <rect x="1.5" y="4.8" width="7" height="5.2" rx="1" fill="currentColor" />
            <path d="M3 4.8V3.4C3 2.2 3.9 1.3 5 1.3C6.1 1.3 7 2.2 7 3.4V4.8" stroke="currentColor" stroke-width="1.2" />
          </svg>
          <span class="font-mono-tabular text-[11px] font-semibold leading-none text-[#647886]">
            ${String(lvl.index + 1).padStart(2, '0')}
          </span>
        </div>`
      : `<span class="font-display text-xl font-bold leading-none tracking-tight">${lvl.index + 1}</span>`;

    const clearedBadge = cleared
      ? `<span aria-hidden="true" class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#0E202B] border flex items-center justify-center" style="border-color: ${accent.stroke}">
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="${accent.text}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="2.2 6.4 4.9 9 9.8 3.2" />
          </svg>
        </span>`
      : '';

    const bestSub =
      cleared && typeof best === 'number'
        ? `<span class="text-[#4B606E]">&middot;</span><span class="font-mono-tabular text-[#D9D2C1]">${formatRecordTime(best)}</span>`
        : '';

    const frontierSub = isFrontier
      ? `<span class="text-[#5C6B74]">&middot;</span><span class="text-[#F0CA7A]">Next</span>`
      : '';

    return `
      <div
        data-node-wrap="${lvl.index}"
        class="absolute animate-node-pop"
        style="left: ${leftPct}; top: ${topPct}; animation-delay: ${idx * 48}ms"
      >
        ${frontierRings}
        ${apexHalo}
        <span
          aria-hidden="true"
          data-inspect-halo="${lvl.index}"
          data-inspect-stroke="${inspectStroke}"
          class="pointer-events-none absolute inset-[-6px] rounded-full border transition-all duration-150"
          style="border-color: ${isInspected ? inspectStroke : 'transparent'}; transform: ${
            isInspected ? 'scale(1.04)' : 'scale(0.94)'
          }; opacity: ${isInspected ? 1 : 0}"
        ></span>
        <button
          type="button"
          ${locked ? 'disabled' : ''}
          data-stage-card="${lvl.index + 1}"
          data-stage-idx="${lvl.index}"
          aria-label="${escapeHtml(ariaLabel)}"
          class="group relative flex flex-col items-center justify-center rounded-full border-2 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#84EEFA] ${
            isApex || isFrontier ? 'w-[66px] h-[66px]' : 'w-[60px] h-[60px]'
          } ${
            locked
              ? 'border-[#2E3F4C] bg-[#101A22] text-[#607381] cursor-not-allowed'
              : isFrontier
                ? 'border-[#E7C06D] bg-[#192C3A] text-[#FFF4DC] cursor-pointer hover:scale-110 shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
                : 'bg-[#132430] text-[#F4EBD9] cursor-pointer hover:scale-110 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
          }"
          style="${btnStyle}"
        >
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-[4px] rounded-full border"
            style="border-color: ${
              locked
                ? 'rgba(72, 92, 106, 0.25)'
                : isFrontier
                  ? 'rgba(244, 211, 134, 0.48)'
                  : 'rgba(255, 255, 255, 0.14)'
            }"
          ></span>
          ${innerContent}
          ${clearedBadge}
        </button>

        <div class="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(100%+9px)] w-[186px] text-center">
          <div
            data-node-title="${lvl.index}"
            data-locked="${locked ? '1' : '0'}"
            data-frontier="${isFrontier ? '1' : '0'}"
            class="font-display text-[12.5px] font-semibold leading-tight transition-colors ${
              locked
                ? 'text-[#677A88]'
                : isInspected || isFrontier
                  ? 'text-[#FFF6E4]'
                  : 'text-[#DCE5EC]'
            }"
          >${escapeHtml(lvl.name)}</div>
          <div class="mt-0.5 flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
            <span style="color: ${locked ? '#536572' : accent.text}">${escapeHtml(lvl.difficulty)}</span>
            ${bestSub}
            ${frontierSub}
          </div>
        </div>
      </div>
    `;
  }).join('');

  const mobileNodesHtml = LEVELS.map((lvl, idx) => {
    const cleared = clearedSet.has(lvl.index);
    const locked = lvl.index > highestUnlockedStage;
    const isFrontier = lvl.index === highestUnlockedStage && !cleared;
    const best = bestTimes[lvl.index];
    const accent = getTierAccent(lvl.difficulty);
    const ariaLabel = locked
      ? `Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty}, Locked — complete Stage ${lvl.index} to unlock)`
      : `Play Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty})${
          cleared && typeof best === 'number' ? `, Best ${formatRecordTime(best)}` : ''
        }`;

    return `
      <div class="relative animate-mobile-node" style="animation-delay: ${idx * 35}ms">
        <span
          aria-hidden="true"
          class="absolute -left-[29px] top-1/2 -translate-y-1/2 w-[15px] h-[15px] rounded-full border-2 flex items-center justify-center bg-[#0F1922]"
          style="border-color: ${locked ? '#334552' : isFrontier ? '#F0CA7A' : accent.stroke}"
        >
          ${
            !locked
              ? `<span class="w-[5px] h-[5px] rounded-full" style="background-color: ${
                  isFrontier ? '#F0CA7A' : accent.text
                }"></span>`
              : ''
          }
        </span>
        <button
          type="button"
          ${locked ? 'disabled' : ''}
          data-stage-card="${lvl.index + 1}"
          data-stage-idx="${lvl.index}"
          aria-label="${escapeHtml(ariaLabel)}"
          class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
            locked
              ? 'border-[#22313C] bg-[#0F1820]/75 text-[#647683] cursor-not-allowed'
              : isFrontier
                ? 'border-[#D5AE64] bg-[#182936]/95 text-[#F4EBD9] cursor-pointer'
                : 'border-[#334857] bg-[#13212C]/90 text-[#F4EBD9] hover:border-[#C9A463] cursor-pointer'
          }"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
              <span class="font-mono-tabular text-[#C9A463]">Stage ${lvl.index + 1}</span>
              <span style="color: ${locked ? '#596C79' : accent.text}">${escapeHtml(lvl.difficulty)}</span>
            </div>
            <div class="font-display text-sm font-semibold truncate mt-0.5">${escapeHtml(lvl.name)}</div>
          </div>
          <div class="shrink-0 text-right text-xs font-semibold">
            ${
              locked
                ? `<span class="text-[#5C6F7C]">Clear ${lvl.index}</span>`
                : cleared && typeof best === 'number'
                  ? `<span class="font-mono-tabular text-[#88E8F5]">${formatRecordTime(best)}</span>`
                  : `<span class="text-[#F0CA7A]">Play &rarr;</span>`
            }
          </div>
        </button>
      </div>
    `;
  }).join('');

  const mobileRailFill =
    highestUnlockedStage > 0
      ? `<div
          aria-hidden="true"
          class="absolute left-[15px] top-4 w-[3px] rounded-full"
          style="height: ${(Math.min(highestUnlockedStage, LEVELS.length - 1) / (LEVELS.length - 1)) * 92}%; background: linear-gradient(180deg, #68DFEF 0%, #E7C06D 55%, #E86E66 100%)"
        ></div>`
      : '';

  const inspectedLevel = LEVELS[inspectedIdx] ?? LEVELS[0];

  container.innerHTML = `
    <div
      class="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 sm:px-8 py-4 sm:py-5 overflow-y-auto animate-stage-map-enter"
      style="background: radial-gradient(ellipse 85% 70% at 50% 42%, rgba(18, 32, 42, 0.90) 0%, rgba(10, 17, 23, 0.95) 68%, rgba(7, 12, 17, 0.98) 100%)"
    >
      <header class="w-full max-w-[1120px] flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          data-stages-back="true"
          class="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#495B68] bg-[#14202A]/90 hover:bg-[#1D2D3B] hover:border-[#C9A463] text-xs font-semibold uppercase tracking-wider text-[#D8D3C6] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>

        <div class="flex flex-col items-center text-center">
          <h1 class="font-display text-2xl sm:text-[30px] font-bold tracking-wide text-[#F4EBD9] leading-tight">
            Aqueduct Expedition
          </h1>
          <p class="text-xs text-[#9FB0BC] mt-0.5 tracking-wide">
            Purify each confluence along the delta to unseal the next sluice
          </p>
        </div>

        <div class="flex items-center gap-3 text-right">
          <button
            type="button"
            data-stages-settings="true"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#425563] bg-[#14202A]/90 hover:bg-[#1E2E3B] hover:border-[#84EEFA] text-xs font-semibold uppercase tracking-wider text-[#CFE0EA] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
          >
            Settings
          </button>
          <button
            type="button"
            data-stages-leaderboard="true"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#5D523E] bg-[#14202A]/90 hover:bg-[#1E2E3B] hover:border-[#C9A463] text-xs font-semibold uppercase tracking-wider text-[#F2D99A] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
          >
            Leaderboard
          </button>
          <div class="hidden sm:flex flex-col items-end">
            <span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B6A78A]">
              ${allTimeBest !== null ? 'All-Time Best' : 'Route Progress'}
            </span>
            <span
              class="font-mono-tabular text-sm font-semibold"
              style="color: ${allTimeBest !== null ? '#F3D28A' : '#E5DEC9'}"
            >
              ${allTimeBest !== null ? formatRecordTime(allTimeBest) : `${clearedStages.length} / ${LEVELS.length} Purified`}
            </span>
          </div>
        </div>
      </header>

      <div
        class="hidden lg:block relative w-full max-w-[1120px] my-2 shrink-0 select-none"
        style="aspect-ratio: ${MAP_W} / ${MAP_H}"
        role="group"
        aria-label="All 10 Stages Expedition Path"
      >
        <svg viewBox="0 0 ${MAP_W} ${MAP_H}" class="absolute inset-0 w-full h-full overflow-visible pointer-events-none" aria-hidden="true">
          <defs>
            <linearGradient id="conduitClearedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#62DCEB" />
              <stop offset="50%" stop-color="#9AF3FA" />
              <stop offset="100%" stop-color="#E4C178" />
            </linearGradient>
            <linearGradient id="conduitHardGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#E4C178" />
              <stop offset="50%" stop-color="#F59E84" />
              <stop offset="100%" stop-color="#E86E66" />
            </linearGradient>
          </defs>
          <line x1="44" y1="208" x2="968" y2="208" stroke="#273A48" stroke-width="1" stroke-dasharray="3 9" opacity="0.5" />
          <text x="48" y="24" fill="#667D8D" font-size="10" font-weight="600" letter-spacing="2.2">UPPER CONFLUENCE · STAGES 1–5</text>
          <text x="48" y="236" fill="#8D6E6B" font-size="10" font-weight="600" letter-spacing="2.2">ABYSSAL TERRACE · STAGES 6–10 (HARD)</text>
          <g transform="translate(607, 94)">
            <line x1="0" y1="-30" x2="0" y2="28" stroke="${highestUnlockedStage >= 3 ? '#E47B73' : '#3C4E5B'}" stroke-width="1" stroke-dasharray="2 4" opacity="0.7" />
            <polygon points="0,-9 7,0 0,9 -7,0" fill="#121E28" stroke="${highestUnlockedStage >= 3 ? '#FF968B' : '#4C606E'}" stroke-width="1.5" />
            <rect x="-38" y="-48" width="76" height="15" rx="3" fill="#0D1720" opacity="0.88" />
            <text x="0" y="-37" text-anchor="middle" fill="${highestUnlockedStage >= 3 ? '#FF968B' : '#7B909F'}" font-size="9.5" font-weight="700" letter-spacing="1.8">HARD TIER</text>
          </g>
          ${segmentsSvg}
        </svg>
        ${desktopNodesHtml}
      </div>

      <div class="lg:hidden relative w-full max-w-lg my-3 pl-9 pr-1 flex flex-col gap-2.5" role="group" aria-label="All 10 Stages Expedition Trail">
        <div aria-hidden="true" class="absolute left-[15px] top-4 bottom-4 w-[3px] rounded-full bg-[#1E2E3A]"></div>
        ${mobileRailFill}
        ${mobileNodesHtml}
      </div>

      <footer class="w-full max-w-[1120px] flex flex-col gap-2.5 shrink-0">
        <div
          id="stage-briefing-bar"
          class="hidden lg:flex items-center justify-between gap-6 px-5 py-3.5 rounded-lg border border-[#324654]/90 bg-[#101C26]/92 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-briefing-reveal"
        >
          ${buildBriefingInnerHtml(inspectedLevel, clearedSet, bestTimes, highestUnlockedStage)}
        </div>
        <p class="text-[11px] text-[#8EA1AE] tracking-wide text-center">
          A / D Move &middot; Space Jump &middot; Hold Click or E Condense &middot; Q or Right-Click Vent &middot; P Pause &middot; R Restart
        </p>
      </footer>
    </div>
  `;

  const briefingBar = container.querySelector('#stage-briefing-bar');

  const bindBriefingLaunch = () => {
    briefingBar?.querySelector('[data-briefing-launch]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      const idx = Number(e.currentTarget.dataset.briefingLaunch);
      if (Number.isInteger(idx) && idx <= highestUnlockedStage) {
        onLaunchStage(idx);
      }
    });
  };
  bindBriefingLaunch();

  const updateInspected = (nextIdx) => {
    if (nextIdx === inspectedIdx) return;
    inspectedIdx = nextIdx;

    container.querySelectorAll('[data-inspect-halo]').forEach((halo) => {
      const idx = Number(halo.dataset.inspectHalo);
      const active = idx === inspectedIdx;
      halo.style.borderColor = active ? halo.dataset.inspectStroke : 'transparent';
      halo.style.transform = active ? 'scale(1.04)' : 'scale(0.94)';
      halo.style.opacity = active ? '1' : '0';
    });

    container.querySelectorAll('[data-node-title]').forEach((titleEl) => {
      const idx = Number(titleEl.dataset.nodeTitle);
      const locked = titleEl.dataset.locked === '1';
      const frontier = titleEl.dataset.frontier === '1';
      const active = idx === inspectedIdx;
      titleEl.className = `font-display text-[12.5px] font-semibold leading-tight transition-colors ${
        locked ? 'text-[#677A88]' : active || frontier ? 'text-[#FFF6E4]' : 'text-[#DCE5EC]'
      }`;
    });

    if (briefingBar) {
      const lvl = LEVELS[inspectedIdx] ?? LEVELS[0];
      briefingBar.innerHTML = buildBriefingInnerHtml(
        lvl,
        clearedSet,
        bestTimes,
        highestUnlockedStage
      );
      bindBriefingLaunch();
    }
  };

  container.querySelector('[data-stages-back]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onBack();
  });

  container.querySelector('[data-stages-leaderboard]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenLeaderboard === 'function') {
      onOpenLeaderboard(inspectedIdx);
    }
  });

  container.querySelector('[data-stages-settings]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (typeof onOpenSettings === 'function') {
      onOpenSettings();
    }
  });

  container.querySelectorAll('[data-node-wrap]').forEach((wrap) => {
    wrap.addEventListener('mouseenter', () => {
      updateInspected(Number(wrap.dataset.nodeWrap));
    });
  });

  container.querySelectorAll('[data-stage-card]').forEach((btn) => {
    btn.addEventListener('focus', () => {
      updateInspected(Number(btn.dataset.stageIdx));
    });
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      const idx = Number(e.currentTarget.dataset.stageIdx);
      if (Number.isInteger(idx) && idx <= highestUnlockedStage) {
        onLaunchStage(idx);
      }
    });
  });
}
