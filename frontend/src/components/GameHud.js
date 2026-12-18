import {
  computeCoolingRateMetrics,
  computeHeatVentPulseMetrics,
} from '../game/coolingRate.js';
import { HUD_PHASE_SPARK_COUNT } from '../game/hudSpring.js';
import { computeLiveSplitHudMetrics } from '../game/splits.js';
import { PHASE_ORDER, PHASE_PALETTE } from '../game/types.js';
import { escapeHtml, renderPhaseGlyphSvg } from './dom.js';

function renderFlaskIntegrityPip(state) {
  const stroke = state === 'empty' ? '#526370' : state === 'cracked' ? '#F09B4B' : '#C9A463';
  const fill =
    state !== 'empty'
      ? `<path d="M5.2 16.5 L8.6 10.5 H13.4 L16.8 16.5 C17.4 18 16.4 20.8 14.8 20.8 H7.2 C5.6 20.8 4.6 18 5.2 16.5 Z" fill="${
          state === 'cracked' ? '#E05A47' : '#2CC0D3'
        }" />`
      : '';
  const highlight =
    state === 'full'
      ? '<path d="M7.5 15 L9.5 11.8" stroke="#CCF9FF" stroke-width="1.6" stroke-linecap="round" />'
      : '';
  const crack =
    state === 'cracked'
      ? '<path d="M11 9 L9 14 L12.5 16.5 L10 21" fill="none" stroke="#FFF2D6" stroke-width="1.5" stroke-linecap="round" />'
      : '';

  return `<svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true" class="shrink-0">
    <path d="M8 2 H14 V7 L19 16 C20 18.5 18.5 23 15.5 23 H6.5 C3.5 23 2 18.5 3 16 L8 7 Z" fill="#0D161D" stroke="${stroke}" stroke-width="1.8" />
    ${fill}${highlight}${crack}
  </svg>`;
}

function renderMuteIconSvg(muted) {
  return muted
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </svg>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </svg>`;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Applies cool-down rate visualization metrics directly to HUD DOM nodes
 * from the 60Hz loop.
 */
export function applyCoolDownHudDom(refs, m) {
  const wrap = refs.wrap;
  if (wrap) {
    const activeStr = m.visible ? 'true' : 'false';
    if (wrap.dataset.active !== activeStr) {
      wrap.dataset.active = activeStr;
      wrap.style.opacity = m.visible ? '1' : '0';
      wrap.setAttribute('aria-label', m.ariaLabel);
      wrap.title = m.ariaLabel;
    }
    if (wrap.dataset.tier !== m.tier) {
      wrap.dataset.tier = m.tier;
    }
    const rateStr = String(m.ratePerSec);
    if (wrap.dataset.rate !== rateStr) {
      wrap.dataset.rate = rateStr;
    }
  }

  if (!m.visible) {
    return;
  }

  if (refs.pulse) {
    refs.pulse.style.opacity = m.opacity.toFixed(3);
    refs.pulse.style.transform = `translate3d(0, ${m.translateY.toFixed(2)}px, 0)`;
  }

  const chevronRefs = [refs.chevron0, refs.chevron1, refs.chevron2];
  for (let i = 0; i < 3; i++) {
    const el = chevronRefs[i];
    if (!el) continue;
    el.style.opacity = m.chevronOpacities[i].toFixed(3);
    if (el.getAttribute('stroke') !== m.color) {
      el.setAttribute('stroke', m.color);
    }
  }

  if (refs.rate) {
    if (refs.rate.textContent !== m.label) {
      refs.rate.textContent = m.label;
    }
    if (refs.rate.style.color !== m.color) {
      refs.rate.style.color = m.color;
    }
  }
}

/**
 * Updates the secondary small 'heat-venting' pulse icon next to the primary
 * heat bar so it glows cleanly whenever the flask enters a cooling zone.
 */
export function applyHeatVentPulseDom(refs, m) {
  const wrap = refs.wrap;
  if (!wrap) return;

  const activeStr = m.active ? 'true' : 'false';
  if (wrap.dataset.active !== activeStr) {
    wrap.dataset.active = activeStr;
    wrap.setAttribute('aria-label', m.ariaLabel);
    wrap.title = m.ariaLabel;
  }

  wrap.style.opacity = m.opacity.toFixed(3);
  wrap.style.transform = `scale(${m.scale.toFixed(3)})`;
  wrap.style.borderColor = m.active ? '#8CEEFF' : '#2C3D4A';
  wrap.style.backgroundColor = m.active ? 'rgba(22, 68, 84, 0.92)' : 'rgba(11, 18, 24, 0.72)';
  wrap.style.boxShadow = m.active
    ? `0 0 ${(6 + m.glowStrength * 8).toFixed(1)}px rgba(104, 227, 242, ${(0.45 + m.glowStrength * 0.45).toFixed(2)}), inset 0 0 4px rgba(140, 238, 255, ${(0.25 + m.glowStrength * 0.35).toFixed(2)})`
    : 'none';

  if (refs.ring) {
    refs.ring.style.opacity = m.ringOpacity.toFixed(3);
  }
  if (refs.glyph && refs.glyph.getAttribute('stroke') !== m.color) {
    refs.glyph.setAttribute('stroke', m.color);
  }
}

/**
 * Applies smooth HUD phase-cycle pulse animations, dial glow, cycle pips, and
 * radial particle sparks whenever the active phase shifts across red, amber, and cyan.
 */
export function applyPhaseShiftHudDom(refs, fxOut, phaseWarning = false) {
  if (!refs || !fxOut) return;
  const pal = PHASE_PALETTE[fxOut.activePhase] ?? PHASE_PALETTE.cyan;

  if (refs.dial) {
    const glowRgb =
      fxOut.activePhase === 'red'
        ? '224, 79, 69'
        : fxOut.activePhase === 'amber'
          ? '229, 155, 46'
          : '34, 181, 199';
    const baseShadow = '0 4px 16px rgba(0, 0, 0, 0.42)';
    refs.dial.style.boxShadow =
      fxOut.dialGlowOpacity > 0.02
        ? `${baseShadow}, 0 0 ${fxOut.dialGlowSpread.toFixed(1)}px rgba(${glowRgb}, ${fxOut.dialGlowOpacity.toFixed(3)}), inset 0 0 10px rgba(${glowRgb}, ${(fxOut.dialGlowOpacity * 0.28).toFixed(3)})`
        : baseShadow;
    refs.dial.dataset.phase = fxOut.activePhase;
    refs.dial.dataset.pulsing = fxOut.pulseActive ? 'true' : 'false';
    if (phaseWarning) {
      refs.dial.style.borderColor = pal.bright;
    }
  }

  if (refs.pulseRing) {
    refs.pulseRing.style.opacity = fxOut.ringOpacity.toFixed(3);
    refs.pulseRing.style.transform = `scale(${fxOut.ringScale.toFixed(4)})`;
    refs.pulseRing.style.borderColor = pal.bright;
  }

  if (refs.pulseHalo) {
    refs.pulseHalo.style.opacity = fxOut.haloOpacity.toFixed(3);
    refs.pulseHalo.style.transform = `scale(${fxOut.haloScale.toFixed(4)})`;
    refs.pulseHalo.style.backgroundColor = pal.glow;
  }

  if (refs.glyph) {
    refs.glyph.style.transform = `scale(${fxOut.glyphScale.toFixed(4)})`;
  }

  if (refs.sparks && fxOut.sparks) {
    const len = Math.min(refs.sparks.length, fxOut.sparks.length);
    for (let i = 0; i < len; i++) {
      const node = refs.sparks[i];
      const s = fxOut.sparks[i];
      if (!node) continue;
      if (!s.active || s.opacity <= 0.01) {
        if (node.getAttribute('opacity') !== '0') {
          node.setAttribute('opacity', '0');
        }
        continue;
      }
      node.setAttribute('cx', s.x.toFixed(2));
      node.setAttribute('cy', s.y.toFixed(2));
      node.setAttribute('r', Math.max(0.7, s.size * (0.45 + s.opacity * 0.55)).toFixed(2));
      node.setAttribute('fill', s.color);
      node.setAttribute('opacity', s.opacity.toFixed(3));
    }
  }

  if (refs.cyclePips) {
    for (let i = 0; i < refs.cyclePips.length; i++) {
      const pip = refs.cyclePips[i];
      if (!pip) continue;
      const pPhase = pip.dataset.phase;
      const isCurrent = pPhase === fxOut.activePhase;
      const pPal = PHASE_PALETTE[pPhase] ?? pal;
      pip.style.backgroundColor = isCurrent ? pPal.bright : 'rgba(51, 67, 78, 0.7)';
      pip.style.transform = isCurrent
        ? `scale(${(1.15 + (fxOut.pulseActive ? (fxOut.glyphScale - 1) * 1.4 : 0)).toFixed(3)})`
        : 'scale(0.85)';
      pip.style.boxShadow = isCurrent ? `0 0 6px ${pPal.bright}` : 'none';
      pip.style.opacity = isCurrent ? '1' : '0.52';
    }
  }
}

const SPLIT_TONE_COLORS = {
  gold: '#F4D078',
  ahead: '#7CEBFA',
  behind: '#FF9C8E',
  neutral: '#C8D3DA',
};

/**
 * Updates the compact live split-pace strip beneath the timer card at 60Hz.
 */
export function applySplitHudDom(refs, m) {
  if (!refs || !m) return;
  if (refs.heading && refs.heading.textContent !== m.splitHeading) {
    refs.heading.textContent = m.splitHeading;
  }
  if (refs.clock && refs.clock.textContent !== m.segmentClock) {
    refs.clock.textContent = m.segmentClock;
  }
  if (refs.pb) {
    if (refs.pb.textContent !== m.pbLabel) {
      refs.pb.textContent = m.pbLabel;
    }
    const c = SPLIT_TONE_COLORS[m.pbTone] ?? SPLIT_TONE_COLORS.neutral;
    if (refs.pb.style.color !== c) {
      refs.pb.style.color = c;
    }
  }
  if (refs.gold) {
    if (refs.gold.textContent !== m.goldLabel) {
      refs.gold.textContent = m.goldLabel;
    }
    const c = SPLIT_TONE_COLORS[m.goldTone] ?? SPLIT_TONE_COLORS.neutral;
    if (refs.gold.style.color !== c) {
      refs.gold.style.color = c;
    }
  }
  if (refs.wrap) {
    const toneStr = m.goldTone === 'gold' ? 'gold' : m.pbTone;
    if (refs.wrap.dataset.paceTone !== toneStr) {
      refs.wrap.dataset.paceTone = toneStr;
      refs.wrap.style.borderColor =
        toneStr === 'gold'
          ? 'rgba(244, 208, 120, 0.72)'
          : toneStr === 'ahead'
            ? 'rgba(124, 235, 250, 0.58)'
            : toneStr === 'behind'
              ? 'rgba(255, 156, 142, 0.5)'
              : '#4A5965';
    }
  }
}

export function mountGameHud(
  container,
  { hud, muted, onToggleMute, onPause, onRestart }
) {
  const circumference = 2 * Math.PI * 17;
  const activePal = PHASE_PALETTE[hud.activePhase];
  const nextPal = PHASE_PALETTE[hud.nextPhase];
  const initialCooling = computeCoolingRateMetrics({
    heat: hud.heat,
    condenseHeld: hud.condenseHeld,
    inCoolingCascade: hud.inCooling,
    inSteamJet: hud.inSteamJet,
    timeSeconds: hud.elapsed,
  });
  const initialVentPulse = computeHeatVentPulseMetrics({
    inCoolingCascade: hud.inCooling,
    heat: hud.heat,
    timeSeconds: hud.elapsed,
  });

  const sparkCirclesHtml = Array.from({ length: HUD_PHASE_SPARK_COUNT })
    .map(
      (_, i) =>
        `<circle id="hud-phase-spark-${i}" cx="20" cy="20" r="2" fill="${activePal.bright}" opacity="0" />`
    )
    .join('');

  const cyclePipsHtml = PHASE_ORDER.map((pKey) => {
    const pPal = PHASE_PALETTE[pKey];
    const isCurrent = pKey === hud.activePhase;
    return `<span
      data-phase="${pKey}"
      data-testid="phase-cycle-pip-${pKey}"
      class="w-2 h-2 rounded-full transition-all duration-200 will-change-transform"
      style="background-color: ${isCurrent ? pPal.bright : 'rgba(51, 67, 78, 0.7)'}; opacity: ${
        isCurrent ? 1 : 0.52
      }; transform: scale(${isCurrent ? 1.15 : 0.85}); box-shadow: ${
        isCurrent ? `0 0 6px ${pPal.bright}` : 'none'
      }"
      title="${pPal.name} Phase"
    ></span>`;
  }).join('');

  container.innerHTML = `
    <div class="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      <div class="flex items-start justify-between gap-3 w-full">
        <div
          class="flex flex-col gap-2 px-3.5 py-2.5 rounded-md border border-[#5D523E]"
          style="background-color: rgba(13, 21, 28, 0.88); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42)"
        >
          <div class="flex items-center gap-4">
            <div id="hud-flask-wrap" class="flex flex-col gap-0.5">
              <span class="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">Flask</span>
              <div id="hud-flask-pips" class="flex items-center gap-1"></div>
            </div>

            <div class="h-8 w-px bg-[#33434E]" aria-hidden="true"></div>

            <div id="hud-elixir-wrap" class="flex flex-col gap-0.5" data-testid="elixir-counter">
              <span class="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">Elixirs</span>
              <div class="flex items-center gap-2">
                <span id="hud-elixir-count" class="font-mono-tabular text-xl font-semibold leading-none text-[#F4EBD9] hud-text-stroke"></span>
                <div id="hud-elixir-dots" class="flex items-center gap-1"></div>
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-1 min-w-[218px]">
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="font-semibold tracking-wider text-[#B6A78A] uppercase">
                Flask Heat &middot; <span id="hud-heat-status"></span>
              </span>
              <div class="flex items-center gap-2">
                <div
                  id="hud-cooldown-wrap"
                  data-testid="cooldown-rate-indicator"
                  data-active="${initialCooling.visible ? 'true' : 'false'}"
                  data-tier="${initialCooling.tier}"
                  data-rate="${initialCooling.ratePerSec}"
                  title="${escapeHtml(initialCooling.ariaLabel)}"
                  aria-label="${escapeHtml(initialCooling.ariaLabel)}"
                  class="flex items-center transition-opacity duration-200 select-none"
                  style="opacity: ${initialCooling.visible ? 1 : 0}"
                >
                  <div
                    id="hud-cooldown-pulse"
                    class="flex items-center gap-0.5 will-change-transform"
                    style="opacity: ${initialCooling.opacity}; transform: translate3d(0, ${initialCooling.translateY.toFixed(2)}px, 0)"
                  >
                    <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true" class="shrink-0">
                      <path id="hud-cooldown-c0" d="M2.2 2.2 L6 5.6 L9.8 2.2" stroke="${initialCooling.color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="opacity: ${initialCooling.chevronOpacities[0]}" />
                      <path id="hud-cooldown-c1" d="M2.2 5.8 L6 9.2 L9.8 5.8" stroke="${initialCooling.color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="opacity: ${initialCooling.chevronOpacities[1]}" />
                      <path id="hud-cooldown-c2" d="M2.2 9.4 L6 12.8 L9.8 9.4" stroke="${initialCooling.color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="opacity: ${initialCooling.chevronOpacities[2]}" />
                    </svg>
                    <span id="hud-cooldown-rate" class="font-mono-tabular text-[10px] font-medium tracking-tight" style="color: ${initialCooling.color}">
                      ${escapeHtml(initialCooling.label)}
                    </span>
                  </div>
                </div>
                <span id="hud-heat-value" data-testid="heat-value" class="font-mono-tabular font-semibold text-[#F4EBD9]">
                  ${Math.round(hud.heat)}%
                </span>
              </div>
            </div>

            <div class="flex items-center gap-1.5 w-full">
              <div class="relative h-2.5 flex-1 rounded-sm bg-[#0B1218] border border-[#344653] overflow-hidden">
                <div
                  id="hud-ghost-heat"
                  class="absolute inset-y-0 left-0 bg-[#F2DEC0]/40 origin-left"
                  style="width: 100%; transform: scaleX(${Math.min(1, hud.ghostHeat / 100)})"
                ></div>
                <div
                  id="hud-heat-fill"
                  class="absolute inset-y-0 left-0 origin-left"
                  style="width: 100%; transform: scaleX(${Math.min(1, hud.heat / 100)})"
                ></div>
              </div>
              <div
                id="hud-heat-vent-zone"
                data-testid="heat-venting-pulse"
                data-active="${initialVentPulse.active ? 'true' : 'false'}"
                title="${escapeHtml(initialVentPulse.ariaLabel)}"
                aria-label="${escapeHtml(initialVentPulse.ariaLabel)}"
                class="relative w-4 h-4 rounded-full border flex items-center justify-center shrink-0 will-change-transform transition-colors duration-150"
                style="opacity: ${initialVentPulse.opacity}; transform: scale(${initialVentPulse.scale}); border-color: ${
                  initialVentPulse.active ? '#8CEEFF' : '#2C3D4A'
                }; background-color: ${
                  initialVentPulse.active ? 'rgba(22, 68, 84, 0.92)' : 'rgba(11, 18, 24, 0.72)'
                }"
              >
                <span
                  id="hud-heat-vent-ring"
                  aria-hidden="true"
                  class="pointer-events-none absolute -inset-0.5 rounded-full border border-[#8CEEFF]"
                  style="opacity: ${initialVentPulse.ringOpacity}"
                ></span>
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <g id="hud-heat-vent-glyph" stroke="${initialVentPulse.color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 1.6 V6.6" />
                    <path d="M3.4 4.2 L6 1.6 L8.6 4.2" />
                    <path d="M2.4 9.2 Q4.2 7.8 6 9.2 T9.6 9.2" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div
          id="hud-phase-dial"
          class="relative flex items-center gap-3 px-3.5 py-2 rounded-md border transition-colors duration-200"
          data-testid="phase-dial"
          data-phase="${hud.activePhase}"
          data-pulsing="false"
          style="background-color: rgba(13, 21, 28, 0.9); border-color: ${
            hud.phaseWarning ? activePal.bright : '#6C5D43'
          }; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42)"
        >
          <div id="hud-phase-ring-wrap" class="relative w-10 h-10 flex items-center justify-center shrink-0 will-change-transform">
            <span
              id="hud-phase-pulse-halo"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 rounded-full will-change-transform"
              style="opacity: 0; background-color: ${activePal.glow}"
            ></span>
            <span
              id="hud-phase-pulse-ring"
              data-testid="phase-pulse-ring"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 rounded-full border-2 will-change-transform"
              style="opacity: 0; border-color: ${activePal.bright}"
            ></span>
            <svg
              id="hud-phase-sparks-svg"
              data-testid="phase-sparks-layer"
              width="40"
              height="40"
              viewBox="0 0 40 40"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 overflow-visible"
            >
              ${sparkCirclesHtml}
            </svg>
            <svg width="40" height="40" viewBox="0 0 40 40" class="relative -rotate-90 overflow-visible">
              <circle cx="20" cy="20" r="17" fill="none" stroke="#253440" stroke-width="3.5" />
              <circle
                id="hud-phase-arc"
                cx="20"
                cy="20"
                r="17"
                fill="none"
                stroke="${activePal.fill}"
                stroke-width="3.5"
                stroke-dasharray="${circumference}"
                stroke-dashoffset="${circumference * hud.phaseProgress}"
                stroke-linecap="round"
                style="transition: stroke 260ms cubic-bezier(0.34, 1.56, 0.64, 1)"
              />
            </svg>
            <div id="hud-phase-glyph" class="absolute inset-0 flex items-center justify-center will-change-transform"></div>
          </div>

          <div class="flex flex-col">
            <div class="flex items-center justify-between gap-2.5">
              <span id="hud-phase-heading" class="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">
                ${hud.phaseWarning ? 'Shifting Phase' : 'Open Phase'}
              </span>
              <div id="hud-phase-cycle-pips" class="flex items-center gap-1" aria-hidden="true">
                ${cyclePipsHtml}
              </div>
            </div>
            <div class="flex items-baseline gap-2">
              <span id="hud-phase-name" class="font-mono-tabular text-base font-bold leading-tight tracking-wide transition-colors duration-200" style="color: ${activePal.bright}">
                ${activePal.name}
              </span>
              <span id="hud-phase-next" class="text-[11px] text-[#97A9B5] whitespace-nowrap">
                Next ${nextPal.name}
              </span>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-end gap-1.5">
          <div
            class="flex items-center gap-3 px-3.5 py-2 rounded-md border border-[#5D523E]"
            style="background-color: rgba(13, 21, 28, 0.88); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42)"
          >
            <div class="flex flex-col items-end">
              <span id="hud-stage-label" class="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase whitespace-nowrap"></span>
              <div class="flex items-baseline gap-2">
                <span id="hud-difficulty-label" class="text-[10px] font-semibold uppercase tracking-wider"></span>
                <span id="hud-timer" class="font-mono-tabular text-lg font-semibold leading-tight text-[#F4EBD9]">
                  ${formatTime(hud.elapsed)}
                </span>
              </div>
            </div>

            <div class="h-8 w-px bg-[#33434E]" aria-hidden="true"></div>

            <div class="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                id="hud-mute-btn"
                tabindex="-1"
                class="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
              ></button>

              <button
                type="button"
                id="hud-restart-btn"
                tabindex="-1"
                aria-label="Restart stage (R)"
                title="Restart [R]"
                class="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>

              <button
                type="button"
                id="hud-pause-btn"
                tabindex="-1"
                aria-label="Pause game (P)"
                title="Pause [P]"
                class="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <line x1="8" y1="5" x2="8" y2="19" />
                  <line x1="16" y1="5" x2="16" y2="19" />
                </svg>
              </button>
            </div>
          </div>

          <div
            id="hud-split-pace"
            data-testid="hud-split-pace"
            data-pace-tone="neutral"
            class="flex items-center gap-2.5 px-2.5 py-1 rounded border transition-colors duration-200"
            style="background-color: rgba(13, 21, 28, 0.84); border-color: #4A5965; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35)"
          >
            <div class="flex items-center gap-1.5">
              <span id="hud-split-heading" class="text-[10px] font-semibold uppercase tracking-wider text-[#B6A78A]">
                ${escapeHtml(computeLiveSplitHudMetrics({ elapsed: hud.elapsed, splitTimes: hud.splitTimes, totalAlembics: hud.totalAlembics }).splitHeading)}
              </span>
              <span id="hud-split-clock" class="font-mono-tabular text-[11px] font-semibold text-[#F4EBD9]">
                ${escapeHtml(computeLiveSplitHudMetrics({ elapsed: hud.elapsed, splitTimes: hud.splitTimes, totalAlembics: hud.totalAlembics }).segmentClock)}
              </span>
            </div>
            <div class="h-3 w-px bg-[#2C3C47]" aria-hidden="true"></div>
            <span id="hud-split-pb" data-testid="hud-split-pb" class="font-mono-tabular text-[10px] font-semibold text-[#C8D3DA]">
              PB —
            </span>
            <span id="hud-split-gold" data-testid="hud-split-gold" class="font-mono-tabular text-[10px] font-semibold text-[#C8D3DA]">
              Gold —
            </span>
          </div>
        </div>
      </div>

      <div class="flex items-end justify-between w-full">
        <div
          class="flex items-center gap-2.5 px-3 py-1.5 rounded-md border border-[#485662]"
          style="background-color: rgba(13, 21, 28, 0.84)"
        >
          <span class="font-mono-tabular text-[11px] font-semibold text-[#D6C5A2] whitespace-nowrap">
            [Q / R-Click] Vent
          </span>
          <div class="w-16 h-1.5 rounded-sm bg-[#0B1218] overflow-hidden border border-[#344653]">
            <div
              id="hud-vent-fill"
              class="h-full w-full bg-[#68E3F2] origin-left"
              style="transform: scaleX(${hud.ventReadyRatio})"
            ></div>
          </div>
        </div>

        <span class="text-[11px] text-[#B7C4CC] hud-text-stroke hidden sm:inline whitespace-nowrap">
          Hold Click / E Condense &middot; Match Phase To Keep Flask Cool
        </span>
      </div>
    </div>
  `;

  const flaskWrap = container.querySelector('#hud-flask-wrap');
  const flaskPips = container.querySelector('#hud-flask-pips');
  const elixirWrap = container.querySelector('#hud-elixir-wrap');
  const elixirCount = container.querySelector('#hud-elixir-count');
  const elixirDots = container.querySelector('#hud-elixir-dots');
  const heatStatusEl = container.querySelector('#hud-heat-status');
  const heatFill = container.querySelector('#hud-heat-fill');
  const ghostHeat = container.querySelector('#hud-ghost-heat');
  const heatValue = container.querySelector('#hud-heat-value');
  const phaseDial = container.querySelector('#hud-phase-dial');
  const phaseRingWrap = container.querySelector('#hud-phase-ring-wrap');
  const phaseArc = container.querySelector('#hud-phase-arc');
  const phaseGlyph = container.querySelector('#hud-phase-glyph');
  const phaseHeading = container.querySelector('#hud-phase-heading');
  const phaseName = container.querySelector('#hud-phase-name');
  const phaseNext = container.querySelector('#hud-phase-next');
  const stageLabel = container.querySelector('#hud-stage-label');
  const difficultyLabel = container.querySelector('#hud-difficulty-label');
  const timer = container.querySelector('#hud-timer');
  const muteBtn = container.querySelector('#hud-mute-btn');
  const restartBtn = container.querySelector('#hud-restart-btn');
  const pauseBtn = container.querySelector('#hud-pause-btn');
  const ventFill = container.querySelector('#hud-vent-fill');

  const phaseSparks = Array.from({ length: HUD_PHASE_SPARK_COUNT }).map((_, i) =>
    container.querySelector(`#hud-phase-spark-${i}`)
  );
  const phaseCyclePips = Array.from(
    container.querySelectorAll('#hud-phase-cycle-pips [data-phase]')
  );

  const liveRefs = {
    heatFill,
    ghostHeat,
    heatValue,
    phaseArc,
    phaseRingWrap,
    phaseFx: {
      dial: phaseDial,
      pulseRing: container.querySelector('#hud-phase-pulse-ring'),
      pulseHalo: container.querySelector('#hud-phase-pulse-halo'),
      glyph: phaseGlyph,
      sparks: phaseSparks,
      cyclePips: phaseCyclePips,
    },
    ventFill,
    timer,
    splits: {
      wrap: container.querySelector('#hud-split-pace'),
      heading: container.querySelector('#hud-split-heading'),
      clock: container.querySelector('#hud-split-clock'),
      pb: container.querySelector('#hud-split-pb'),
      gold: container.querySelector('#hud-split-gold'),
    },
    coolDown: {
      wrap: container.querySelector('#hud-cooldown-wrap'),
      pulse: container.querySelector('#hud-cooldown-pulse'),
      chevron0: container.querySelector('#hud-cooldown-c0'),
      chevron1: container.querySelector('#hud-cooldown-c1'),
      chevron2: container.querySelector('#hud-cooldown-c2'),
      rate: container.querySelector('#hud-cooldown-rate'),
    },
    heatVent: {
      wrap: container.querySelector('#hud-heat-vent-zone'),
      ring: container.querySelector('#hud-heat-vent-ring'),
      glyph: container.querySelector('#hud-heat-vent-glyph'),
    },
  };

  muteBtn?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onToggleMute();
  });
  restartBtn?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onRestart();
  });
  pauseBtn?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onPause();
  });

  const update = (nextHud, nextMuted) => {
    const aPal = PHASE_PALETTE[nextHud.activePhase];
    const nPal = PHASE_PALETTE[nextHud.nextPhase];
    const heatStatus = nextHud.inSteamJet
      ? 'SCALDING'
      : nextHud.inCooling
        ? 'COOLING'
        : nextHud.heat >= 80
          ? 'CRITICAL'
          : nextHud.heat >= 50
            ? 'WARM'
            : 'STABLE';
    const heatBarColor =
      nextHud.inSteamJet || nextHud.heat >= 80
        ? '#E54B3E'
        : nextHud.heat >= 50
          ? '#E89B2D'
          : '#26B9CC';

    flaskWrap?.setAttribute('aria-label', `Flask Integrity ${nextHud.integrity} of ${nextHud.maxIntegrity}`);
    if (flaskPips) {
      flaskPips.innerHTML = Array.from({ length: nextHud.maxIntegrity })
        .map((_, idx) => {
          const pipState =
            idx < nextHud.integrity ? (nextHud.integrity === 1 ? 'cracked' : 'full') : 'empty';
          return renderFlaskIntegrityPip(pipState);
        })
        .join('');
    }

    elixirWrap?.setAttribute(
      'aria-label',
      `Elixirs isolated ${nextHud.isolatedCount} of ${nextHud.totalAlembics}`
    );
    if (elixirCount) {
      elixirCount.textContent = `${nextHud.isolatedCount}/${nextHud.totalAlembics}`;
    }
    if (elixirDots) {
      elixirDots.innerHTML = nextHud.isolatedPhases
        .map((node) => {
          const pal = PHASE_PALETTE[node.phase];
          const border = node.isolated ? pal.bright : node.volatile ? '#E89B2D' : '#495A66';
          const bg = node.isolated ? pal.fill : '#111A22';
          const opacity = node.isolated ? 1 : 0.72;
          const title = `${pal.name} Elixir${node.volatile ? ' (Volatile)' : ''}${
            node.isolated ? ' · Isolated' : ''
          }`;
          return `<span class="inline-flex items-center justify-center w-5 h-5 rounded-full border" style="border-color: ${border}; background-color: ${bg}; opacity: ${opacity}" title="${escapeHtml(title)}">${renderPhaseGlyphSvg(node.phase, 11, pal)}</span>`;
        })
        .join('');
    }

    if (heatStatusEl) {
      heatStatusEl.textContent = heatStatus;
      heatStatusEl.style.color =
        heatStatus === 'CRITICAL' || heatStatus === 'SCALDING'
          ? '#FF8378'
          : heatStatus === 'COOLING'
            ? '#8CEEFF'
            : heatStatus === 'WARM'
              ? '#FFD17D'
              : '#CBD7DE';
    }
    if (heatFill) {
      heatFill.style.backgroundColor = heatBarColor;
      heatFill.style.transform = `scaleX(${Math.min(1, nextHud.heat / 100)})`;
    }
    if (ghostHeat) {
      ghostHeat.style.transform = `scaleX(${Math.min(1, nextHud.ghostHeat / 100)})`;
    }
    if (heatValue) {
      heatValue.textContent = `${Math.round(nextHud.heat)}%`;
    }
    if (ventFill) {
      ventFill.style.transform = `scaleX(${nextHud.ventReadyRatio})`;
    }
    if (timer) {
      timer.textContent = formatTime(nextHud.elapsed);
    }
    applyHeatVentPulseDom(
      liveRefs.heatVent,
      computeHeatVentPulseMetrics({
        inCoolingCascade: nextHud.inCooling,
        heat: nextHud.heat,
        timeSeconds: nextHud.elapsed,
      })
    );

    if (phaseDial) {
      phaseDial.style.borderColor = nextHud.phaseWarning ? aPal.bright : '#6C5D43';
    }
    if (phaseArc) {
      phaseArc.setAttribute('stroke', aPal.fill);
    }
    if (phaseGlyph) {
      phaseGlyph.innerHTML = renderPhaseGlyphSvg(nextHud.activePhase, 15, aPal);
    }
    if (phaseHeading) {
      phaseHeading.textContent = nextHud.phaseWarning ? 'Shifting Phase' : 'Open Phase';
    }
    if (phaseName) {
      phaseName.textContent = aPal.name;
      phaseName.style.color = aPal.bright;
    }
    if (phaseNext) {
      phaseNext.textContent = `Next ${nPal.name}`;
    }

    if (stageLabel) {
      stageLabel.textContent = `Stage ${nextHud.levelIndex + 1}/10 · ${nextHud.levelName}`;
    }
    if (difficultyLabel) {
      difficultyLabel.textContent = nextHud.difficulty;
      difficultyLabel.style.color =
        nextHud.difficulty === 'Hard'
          ? '#FF968B'
          : nextHud.difficulty === 'Medium'
            ? '#F6C667'
            : '#8FA2AE';
    }
    if (muteBtn) {
      muteBtn.setAttribute('aria-label', nextMuted ? 'Unmute audio (M)' : 'Mute audio (M)');
      muteBtn.title = nextMuted ? 'Unmute [M]' : 'Mute [M]';
      muteBtn.innerHTML = renderMuteIconSvg(nextMuted);
    }
  };

  update(hud, muted);

  return {
    liveRefs,
    update,
  };
}
