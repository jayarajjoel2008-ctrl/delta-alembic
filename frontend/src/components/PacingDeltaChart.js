import { buildBaselineAreaPath, buildSmoothCurvePath } from '../game/pacingChart.js';
import { formatSplitClock, formatSplitDelta } from '../game/splits.js';
import { PHASE_PALETTE } from '../game/types.js';
import { escapeHtml } from './dom.js';

const CHART_W = 468;
const CHART_H = 158;
const PAD_L = 42;
const PAD_R = 44;
const PAD_T = 16;
const PAD_B = 24;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;

function mapY(value, domain) {
  const min = domain[0];
  const max = domain[1];
  const span = Math.max(1e-4, max - min);
  const norm = (value - min) / span;
  return PAD_T + PLOT_H * (1 - norm);
}

export function renderPacingDeltaChartHtml(chartData) {
  if (!chartData || !Array.isArray(chartData.points) || chartData.points.length < 2) {
    return '';
  }

  const { points, paceDomain, velDomain, splitMarkers, hasPbBaseline, hasPbGhost, stats, elapsed } =
    chartData;

  const paceCoords = points.map((pt, idx) => ({
    x: PAD_L + (idx / (points.length - 1)) * PLOT_W,
    y: mapY(pt.paceDelta, paceDomain),
  }));

  const velCoords = points.map((pt, idx) => ({
    x: PAD_L + (idx / (points.length - 1)) * PLOT_W,
    y: mapY(pt.velocityDelta, velDomain),
  }));

  const zeroPaceY = mapY(0, paceDomain);
  const zeroPacePct = Math.max(0, Math.min(100, ((zeroPaceY - PAD_T) / PLOT_H) * 100));
  const paceAreaPath = buildBaselineAreaPath(paceCoords, zeroPaceY);
  const paceLinePath = buildSmoothCurvePath(paceCoords);
  const velLinePath = buildSmoothCurvePath(velCoords);

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const gridLinesHtml = gridTicks
    .map((u) => {
      const y = PAD_T + PLOT_H * u;
      return `<line x1="${PAD_L}" y1="${y.toFixed(1)}" x2="${CHART_W - PAD_R}" y2="${y.toFixed(1)}" stroke="#1F2E39" stroke-width="1" stroke-dasharray="3 3" />`;
    })
    .join('');

  const leftTicksHtml = [paceDomain[1], 0, paceDomain[0]]
    .map((val) => {
      const y = mapY(val, paceDomain);
      const label = Math.abs(val) < 0.05 ? '0s' : `${val > 0 ? '+' : ''}${val.toFixed(1)}s`;
      return `<text x="${PAD_L - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#7D93A2" font-size="9" font-family="IBM Plex Mono, monospace">${escapeHtml(label)}</text>`;
    })
    .join('');

  const rightTicksHtml = [velDomain[1], 0, velDomain[0]]
    .map((val) => {
      const y = mapY(val, velDomain);
      const rounded = Math.round(val);
      const label = rounded === 0 ? '0' : `${rounded > 0 ? '+' : ''}${rounded}`;
      return `<text x="${CHART_W - PAD_R + 6}" y="${(y + 3).toFixed(1)}" text-anchor="start" fill="#B89B5B" font-size="9" font-family="IBM Plex Mono, monospace">${escapeHtml(label)}</text>`;
    })
    .join('');

  const xTicksHtml = [0, 0.5, 1]
    .map((u) => {
      const x = PAD_L + u * PLOT_W;
      const anchor = u === 0 ? 'start' : u === 1 ? 'end' : 'middle';
      return `<text x="${x.toFixed(1)}" y="${CHART_H - 6}" text-anchor="${anchor}" fill="#7D93A2" font-size="9" font-family="IBM Plex Mono, monospace">${escapeHtml(formatSplitClock(elapsed * u))}</text>`;
    })
    .join('');

  const markersHtml = splitMarkers
    .map((m) => {
      const x = PAD_L + m.u * PLOT_W;
      const pPal = m.phase ? PHASE_PALETTE[m.phase] : null;
      const color = pPal ? pPal.bright : '#84EEFA';
      return `
        <line x1="${x.toFixed(1)}" y1="${PAD_T}" x2="${x.toFixed(1)}" y2="${PAD_T + PLOT_H}" stroke="${color}" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="2 3" />
        <circle cx="${x.toFixed(1)}" cy="${PAD_T + 5}" r="3" fill="${color}" />
        <text x="${x.toFixed(1)}" y="${PAD_T - 3}" text-anchor="middle" fill="${color}" font-size="8.5" font-weight="700" font-family="IBM Plex Mono, monospace">${escapeHtml(m.label)}</text>
      `;
    })
    .join('');

  const finalPaceChip = hasPbBaseline && stats.finalPaceDelta !== null
    ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold ${
        stats.finalPaceDelta <= 0
          ? 'bg-[#113640] text-[#7CEBFA] border border-[#2A7282]'
          : 'bg-[#331B1B] text-[#FF9C8E] border border-[#6E3535]'
      }">Final ${escapeHtml(formatSplitDelta(stats.finalPaceDelta))}</span>`
    : '<span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold bg-[#182530] text-[#9EB0BC] border border-[#324452]">PB Base Set</span>';

  return `
    <div class="mt-4 rounded-md border border-[#2A3B47] bg-[#0F1921] p-3 relative" data-testid="pacing-delta-chart">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-[10px] font-semibold uppercase tracking-wider text-[#B6A78A]">
            Pacing &amp; Velocity Delta
          </span>
          <div class="flex items-center gap-2.5 text-[10px]">
            <span class="inline-flex items-center gap-1 text-[#84EEFA]">
              <span class="w-2.5 h-0.5 rounded-full bg-[#84EEFA]"></span>
              Pace Δ (s)
            </span>
            <span class="inline-flex items-center gap-1 text-[#F4D078]">
              <span class="w-2.5 h-0.5 rounded-full bg-[#F4D078] border-b border-dashed border-[#F4D078]"></span>
              ${hasPbGhost ? 'Vel Δ vs PB' : 'Vel Δ vs Avg'}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold bg-[#16232D] text-[#E5DEC9] border border-[#2D3E4B]">
            Peak ${stats.peakSpeed} px/s
          </span>
          ${finalPaceChip}
        </div>
      </div>

      <div class="relative w-full">
        <svg
          data-pacing-svg="true"
          viewBox="0 0 ${CHART_W} ${CHART_H}"
          class="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Speedrun pacing delta and velocity delta chart"
        >
          <defs>
            <linearGradient id="paceDeltaFillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FF9C8E" stop-opacity="0.34" />
              <stop offset="${zeroPacePct.toFixed(1)}%" stop-color="#FF9C8E" stop-opacity="0.06" />
              <stop offset="${zeroPacePct.toFixed(1)}%" stop-color="#7CEBFA" stop-opacity="0.08" />
              <stop offset="100%" stop-color="#7CEBFA" stop-opacity="0.38" />
            </linearGradient>
          </defs>

          ${gridLinesHtml}
          <line x1="${PAD_L}" y1="${zeroPaceY.toFixed(1)}" x2="${CHART_W - PAD_R}" y2="${zeroPaceY.toFixed(1)}" stroke="#4C6170" stroke-width="1.2" stroke-dasharray="4 3" />
          ${markersHtml}
          ${leftTicksHtml}
          ${rightTicksHtml}
          ${xTicksHtml}

          <path d="${paceAreaPath}" fill="url(#paceDeltaFillGrad)" />
          <path d="${paceLinePath}" fill="none" stroke="#7CEBFA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          <path d="${velLinePath}" fill="none" stroke="#F4D078" stroke-width="1.75" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round" />

          <g data-pacing-cursor="true" style="opacity: 0">
            <line data-cursor-line="true" x1="${PAD_L}" y1="${PAD_T}" x2="${PAD_L}" y2="${PAD_T + PLOT_H}" stroke="#D8E4EC" stroke-opacity="0.45" stroke-width="1" />
            <circle data-cursor-pace-dot="true" cx="${PAD_L}" cy="${zeroPaceY}" r="3.8" fill="#7CEBFA" stroke="#0F1921" stroke-width="1.4" />
            <circle data-cursor-vel-dot="true" cx="${PAD_L}" cy="${zeroPaceY}" r="3.5" fill="#F4D078" stroke="#0F1921" stroke-width="1.4" />
          </g>
        </svg>

        <div
          data-pacing-tooltip="true"
          class="pointer-events-none absolute top-1 z-10 rounded border border-[#5D523E] bg-[#0B1218]/95 px-2.5 py-1.5 text-[10px] font-mono-tabular shadow-lg transition-opacity duration-100"
          style="opacity: 0; left: 50%"
        ></div>
      </div>
    </div>
  `;
}

export function bindPacingDeltaChartEvents(container, chartData) {
  if (!container || !chartData?.points?.length) return;
  const svg = container.querySelector('[data-pacing-svg]');
  const cursorGroup = container.querySelector('[data-pacing-cursor]');
  const cursorLine = container.querySelector('[data-cursor-line]');
  const paceDot = container.querySelector('[data-cursor-pace-dot]');
  const velDot = container.querySelector('[data-cursor-vel-dot]');
  const tooltip = container.querySelector('[data-pacing-tooltip]');
  if (!svg || !cursorGroup || !tooltip) return;

  const { points, paceDomain, velDomain, hasPbBaseline } = chartData;

  const updateAtClientX = (clientX) => {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * CHART_W;
    const ratio = Math.max(0, Math.min(1, (svgX - PAD_L) / PLOT_W));
    const idx = Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const px = PAD_L + (idx / (points.length - 1)) * PLOT_W;
    const pyPace = mapY(pt.paceDelta, paceDomain);
    const pyVel = mapY(pt.velocityDelta, velDomain);

    cursorGroup.style.opacity = '1';
    cursorLine?.setAttribute('x1', px.toFixed(1));
    cursorLine?.setAttribute('x2', px.toFixed(1));
    paceDot?.setAttribute('cx', px.toFixed(1));
    paceDot?.setAttribute('cy', pyPace.toFixed(1));
    velDot?.setAttribute('cx', px.toFixed(1));
    velDot?.setAttribute('cy', pyVel.toFixed(1));

    const paceText = hasPbBaseline ? formatSplitDelta(pt.paceDelta) : 'Base';
    const paceColor = !hasPbBaseline ? '#97AAB6' : pt.paceDelta <= 0 ? '#7CEBFA' : '#FF9C8E';
    const velSign = pt.velocityDelta > 0 ? '+' : '';
    tooltip.style.opacity = '1';
    tooltip.style.left = px > CHART_W * 0.58 ? '12px' : 'auto';
    tooltip.style.right = px > CHART_W * 0.58 ? 'auto' : '12px';
    tooltip.innerHTML = `
      <div class="text-[#B6A78A] font-semibold mb-0.5">t = ${escapeHtml(pt.timeLabel)}</div>
      <div class="flex items-center justify-between gap-3">
        <span style="color: ${paceColor}">Pace ${escapeHtml(paceText)}</span>
        <span class="text-[#F4D078]">Vel ${velSign}${pt.velocityDelta} px/s</span>
      </div>
      <div class="text-[#9DB0BD] mt-0.5">Speed ${pt.runSpeed} px/s</div>
    `;
  };

  svg.addEventListener('pointermove', (e) => updateAtClientX(e.clientX));
  svg.addEventListener('pointerleave', () => {
    cursorGroup.style.opacity = '0';
    tooltip.style.opacity = '0';
  });
}
