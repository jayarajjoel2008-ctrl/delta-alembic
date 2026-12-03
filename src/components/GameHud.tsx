import React from 'react';
import { computeCoolingRateMetrics, CoolingRateMetrics } from '../game/coolingRate';
import { HudSnapshot, PHASE_PALETTE, PhaseColor } from '../game/types';

export interface CoolDownHudRefs {
  wrapRef: React.RefObject<HTMLDivElement | null>;
  pulseRef: React.RefObject<HTMLDivElement | null>;
  chevron0Ref: React.RefObject<SVGPathElement | null>;
  chevron1Ref: React.RefObject<SVGPathElement | null>;
  chevron2Ref: React.RefObject<SVGPathElement | null>;
  rateRef: React.RefObject<HTMLSpanElement | null>;
}

export interface HudLiveRefs {
  heatFillRef: React.RefObject<HTMLDivElement | null>;
  ghostHeatRef: React.RefObject<HTMLDivElement | null>;
  heatValueRef: React.RefObject<HTMLSpanElement | null>;
  phaseArcRef: React.RefObject<SVGCircleElement | null>;
  phaseRingWrapRef: React.RefObject<HTMLDivElement | null>;
  ventFillRef: React.RefObject<HTMLDivElement | null>;
  timerRef: React.RefObject<HTMLSpanElement | null>;
  coolDown: CoolDownHudRefs;
}

/**
 * Applies cool-down rate visualization metrics directly to HUD DOM nodes
 * from the 60Hz loop without triggering React re-renders.
 */
export function applyCoolDownHudDom(refs: CoolDownHudRefs, m: CoolingRateMetrics): void {
  const wrap = refs.wrapRef.current;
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

  if (refs.pulseRef.current) {
    refs.pulseRef.current.style.opacity = m.opacity.toFixed(3);
    refs.pulseRef.current.style.transform = `translate3d(0, ${m.translateY.toFixed(2)}px, 0)`;
  }

  const chevronRefs = [refs.chevron0Ref.current, refs.chevron1Ref.current, refs.chevron2Ref.current];
  for (let i = 0; i < 3; i++) {
    const el = chevronRefs[i];
    if (!el) continue;
    el.style.opacity = m.chevronOpacities[i].toFixed(3);
    if (el.getAttribute('stroke') !== m.color) {
      el.setAttribute('stroke', m.color);
    }
  }

  if (refs.rateRef.current) {
    if (refs.rateRef.current.textContent !== m.label) {
      refs.rateRef.current.textContent = m.label;
    }
    if (refs.rateRef.current.style.color !== m.color) {
      refs.rateRef.current.style.color = m.color;
    }
  }
}

interface GameHudProps {
  hud: HudSnapshot;
  liveRefs: HudLiveRefs;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

function PhaseGlyphSvg({ phase, size = 14 }: { phase: PhaseColor; size?: number }) {
  const pal = PHASE_PALETTE[phase];
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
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

function FlaskIntegrityPip({ state }: { state: 'full' | 'cracked' | 'empty' }) {
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true" className="shrink-0">
      {/* Dark outer silhouette + brass neck */}
      <path
        d="M8 2 H14 V7 L19 16 C20 18.5 18.5 23 15.5 23 H6.5 C3.5 23 2 18.5 3 16 L8 7 Z"
        fill="#0D161D"
        stroke={state === 'empty' ? '#526370' : state === 'cracked' ? '#F09B4B' : '#C9A463'}
        strokeWidth="1.8"
      />
      {state !== 'empty' && (
        <path
          d="M5.2 16.5 L8.6 10.5 H13.4 L16.8 16.5 C17.4 18 16.4 20.8 14.8 20.8 H7.2 C5.6 20.8 4.6 18 5.2 16.5 Z"
          fill={state === 'cracked' ? '#E05A47' : '#2CC0D3'}
        />
      )}
      {state === 'full' && (
        <path d="M7.5 15 L9.5 11.8" stroke="#CCF9FF" strokeWidth="1.6" strokeLinecap="round" />
      )}
      {state === 'cracked' && (
        <path
          d="M11 9 L9 14 L12.5 16.5 L10 21"
          fill="none"
          stroke="#FFF2D6"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  liveRefs,
  muted,
  onToggleMute,
  onPause,
  onRestart,
}) => {
  const activePal = PHASE_PALETTE[hud.activePhase];
  const nextPal = PHASE_PALETTE[hud.nextPhase];
  const heatStatus = hud.inSteamJet
    ? 'SCALDING'
    : hud.inCooling
      ? 'COOLING'
      : hud.heat >= 80
        ? 'CRITICAL'
        : hud.heat >= 50
          ? 'WARM'
          : 'STABLE';

  const heatBarColor =
    hud.inSteamJet || hud.heat >= 80 ? '#E54B3E' : hud.heat >= 50 ? '#E89B2D' : '#26B9CC';

  const initialCooling = computeCoolingRateMetrics({
    heat: hud.heat,
    condenseHeld: hud.condenseHeld,
    inCoolingCascade: hud.inCooling,
    inSteamJet: hud.inSteamJet,
    timeSeconds: hud.elapsed,
  });

  const circumference = 2 * Math.PI * 17;
  const dashOffset = circumference * hud.phaseProgress;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR CLUSTER: 3 compact perimeter zones */}
      <div className="flex items-start justify-between gap-3 w-full">
        {/* TOP-LEFT: Flask Integrity Pips + Flask Heat Gauge + Isolated Elixirs */}
        <div
          className="flex flex-col gap-2 px-3.5 py-2.5 rounded-md border border-[#5D523E]"
          style={{
            backgroundColor: 'rgba(13, 21, 28, 0.88)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.42)',
          }}
        >
          <div className="flex items-center gap-4">
            {/* Integrity Sockets */}
            <div className="flex flex-col gap-0.5" aria-label={`Flask Integrity ${hud.integrity} of ${hud.maxIntegrity}`}>
              <span className="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">
                Flask
              </span>
              <div className="flex items-center gap-1">
                {Array.from({ length: hud.maxIntegrity }).map((_, idx) => {
                  const pipState =
                    idx < hud.integrity
                      ? hud.integrity === 1
                        ? 'cracked'
                        : 'full'
                      : 'empty';
                  return <FlaskIntegrityPip key={idx} state={pipState} />;
                })}
              </div>
            </div>

            <div className="h-8 w-px bg-[#33434E]" aria-hidden="true" />

            {/* Pure Elixirs Counter */}
            <div
              className="flex flex-col gap-0.5"
              data-testid="elixir-counter"
              aria-label={`Elixirs isolated ${hud.isolatedCount} of ${hud.totalAlembics}`}
            >
              <span className="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">
                Elixirs
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xl font-semibold leading-none text-[#F4EBD9] hud-text-stroke">
                  {hud.isolatedCount}/{hud.totalAlembics}
                </span>
                <div className="flex items-center gap-1">
                  {hud.isolatedPhases.map((node) => {
                    const pal = PHASE_PALETTE[node.phase];
                    return (
                      <span
                        key={node.id}
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full border"
                        style={{
                          borderColor: node.isolated
                            ? pal.bright
                            : node.volatile
                              ? '#E89B2D'
                              : '#495A66',
                          backgroundColor: node.isolated ? pal.fill : '#111A22',
                          opacity: node.isolated ? 1 : 0.72,
                        }}
                        title={`${pal.name} Elixir${node.volatile ? ' (Volatile)' : ''}${node.isolated ? ' · Isolated' : ''}`}
                      >
                        <PhaseGlyphSvg phase={node.phase} size={11} />
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Flask Heat Continuous Gauge with Trailing Ghost Drain Bar */}
          <div className="flex flex-col gap-1 min-w-[218px]">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold tracking-wider text-[#B6A78A] uppercase">
                Flask Heat ·{' '}
                <span
                  style={{
                    color:
                      heatStatus === 'CRITICAL' || heatStatus === 'SCALDING'
                        ? '#FF8378'
                        : heatStatus === 'COOLING'
                          ? '#8CEEFF'
                          : heatStatus === 'WARM'
                            ? '#FFD17D'
                            : '#CBD7DE',
                  }}
                >
                  {heatStatus}
                </span>
              </span>
              <div className="flex items-center gap-2">
                <div
                  ref={liveRefs.coolDown.wrapRef}
                  data-testid="cooldown-rate-indicator"
                  data-active={initialCooling.visible ? 'true' : 'false'}
                  data-tier={initialCooling.tier}
                  data-rate={String(initialCooling.ratePerSec)}
                  title={initialCooling.ariaLabel}
                  aria-label={initialCooling.ariaLabel}
                  className="flex items-center transition-opacity duration-200 select-none"
                  style={{ opacity: initialCooling.visible ? 1 : 0 }}
                >
                  <div
                    ref={liveRefs.coolDown.pulseRef}
                    className="flex items-center gap-0.5 will-change-transform"
                    style={{
                      opacity: initialCooling.opacity,
                      transform: `translate3d(0, ${initialCooling.translateY.toFixed(2)}px, 0)`,
                    }}
                  >
                    <svg
                      width="12"
                      height="14"
                      viewBox="0 0 12 14"
                      fill="none"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <path
                        ref={liveRefs.coolDown.chevron0Ref}
                        d="M2.2 2.2 L6 5.6 L9.8 2.2"
                        stroke={initialCooling.color}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ opacity: initialCooling.chevronOpacities[0] }}
                      />
                      <path
                        ref={liveRefs.coolDown.chevron1Ref}
                        d="M2.2 5.8 L6 9.2 L9.8 5.8"
                        stroke={initialCooling.color}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ opacity: initialCooling.chevronOpacities[1] }}
                      />
                      <path
                        ref={liveRefs.coolDown.chevron2Ref}
                        d="M2.2 9.4 L6 12.8 L9.8 9.4"
                        stroke={initialCooling.color}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ opacity: initialCooling.chevronOpacities[2] }}
                      />
                    </svg>
                    <span
                      ref={liveRefs.coolDown.rateRef}
                      className="font-mono-tabular text-[10px] font-medium tracking-tight"
                      style={{ color: initialCooling.color }}
                    >
                      {initialCooling.label}
                    </span>
                  </div>
                </div>
                <span
                  ref={liveRefs.heatValueRef}
                  data-testid="heat-value"
                  className="font-mono-tabular font-semibold text-[#F4EBD9]"
                >
                  {`${Math.round(hud.heat)}%`}
                </span>
              </div>
            </div>
            <div className="relative h-2.5 w-full rounded-sm bg-[#0B1218] border border-[#344653] overflow-hidden">
              <div
                ref={liveRefs.ghostHeatRef}
                className="absolute inset-y-0 left-0 bg-[#F2DEC0]/40 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.min(1, hud.ghostHeat / 100)})`,
                }}
              />
              <div
                ref={liveRefs.heatFillRef}
                className="absolute inset-y-0 left-0 origin-left"
                style={{
                  width: '100%',
                  backgroundColor: heatBarColor,
                  transform: `scaleX(${Math.min(1, hud.heat / 100)})`,
                }}
              />
            </div>
          </div>
        </div>

        {/* TOP-CENTER: Brass Aqueduct Phase Dial (RED / AMBER / CYAN + Countdown Ring) */}
        <div
          className="flex items-center gap-3 px-3.5 py-2 rounded-md border"
          data-testid="phase-dial"
          style={{
            backgroundColor: 'rgba(13, 21, 28, 0.9)',
            borderColor: hud.phaseWarning ? activePal.bright : '#6C5D43',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.42)',
          }}
        >
          <div
            ref={liveRefs.phaseRingWrapRef}
            className="relative w-10 h-10 flex items-center justify-center shrink-0 will-change-transform"
          >
            <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90 overflow-visible">
              <circle
                cx="20"
                cy="20"
                r="17"
                fill="none"
                stroke="#253440"
                strokeWidth="3.5"
              />
              <circle
                ref={liveRefs.phaseArcRef}
                cx="20"
                cy="20"
                r="17"
                fill="none"
                stroke={activePal.fill}
                strokeWidth="3.5"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                style={{
                  transition: 'stroke 260ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <PhaseGlyphSvg phase={hud.activePhase} size={15} />
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase">
              {hud.phaseWarning ? 'Shifting Phase' : 'Open Phase'}
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className="font-mono-tabular text-base font-bold leading-tight tracking-wide"
                style={{ color: activePal.bright }}
              >
                {activePal.name}
              </span>
              <span className="text-[11px] text-[#97A9B5] whitespace-nowrap">
                {`Next ${nextPal.name}`}
              </span>
            </div>
          </div>
        </div>

        {/* TOP-RIGHT: Stage X/10 + Tier + Timer + Compact Utility Buttons */}
        <div
          className="flex items-center gap-3 px-3.5 py-2 rounded-md border border-[#5D523E]"
          style={{
            backgroundColor: 'rgba(13, 21, 28, 0.88)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.42)',
          }}
        >
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-semibold tracking-wider text-[#B6A78A] uppercase whitespace-nowrap">
              {`Stage ${hud.levelIndex + 1}/10 · ${hud.levelName}`}
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{
                  color:
                    hud.difficulty === 'Hard'
                      ? '#FF968B'
                      : hud.difficulty === 'Medium'
                        ? '#F6C667'
                        : '#8FA2AE',
                }}
              >
                {hud.difficulty}
              </span>
              <span
                ref={liveRefs.timerRef}
                className="font-mono-tabular text-lg font-semibold leading-tight text-[#F4EBD9]"
              >
                {formatTime(hud.elapsed)}
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-[#33434E]" aria-hidden="true" />

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={muted ? 'Unmute [M]' : 'Mute [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
            >
              {muted ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart stage (R)"
              title="Restart [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P)"
              title="Pause [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 flex items-center justify-center rounded border border-[#495B68] bg-[#182530] hover:bg-[#243644] text-[#E6DEC8] transition-colors cursor-pointer"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="8" y1="5" x2="8" y2="19" />
                <line x1="16" y1="5" x2="16" y2="19" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM-LEFT MINIMAL VENT READINESS CUE */}
      <div className="flex items-end justify-between w-full">
        <div
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-md border border-[#485662]"
          style={{ backgroundColor: 'rgba(13, 21, 28, 0.84)' }}
        >
          <span className="font-mono-tabular text-[11px] font-semibold text-[#D6C5A2] whitespace-nowrap">
            [Q / R-Click] Vent
          </span>
          <div className="w-16 h-1.5 rounded-sm bg-[#0B1218] overflow-hidden border border-[#344653]">
            <div
              ref={liveRefs.ventFillRef}
              className="h-full w-full bg-[#68E3F2] origin-left"
              style={{ transform: `scaleX(${hud.ventReadyRatio})` }}
            />
          </div>
        </div>

        <span className="text-[11px] text-[#B7C4CC] hud-text-stroke hidden sm:inline whitespace-nowrap">
          Hold Click / E Condense · Match Phase To Keep Flask Cool
        </span>
      </div>
    </div>
  );
};
