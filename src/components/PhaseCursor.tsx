import { RefObject } from 'react';
import { CursorRenderMetrics } from '../game/cursorState';
import { PHASE_PALETTE, PhaseColor } from '../game/types';

export interface PhaseCursorRefs {
  rootRef: RefObject<HTMLDivElement | null>;
  ringWrapRef: RefObject<HTMLDivElement | null>;
  ringSpinRef: RefObject<SVGGElement | null>;
  innerRingRef: RefObject<SVGCircleElement | null>;
  glowRef: RefObject<SVGCircleElement | null>;
  ticksRef: RefObject<SVGGElement | null>;
  coreWrapRef: RefObject<HTMLDivElement | null>;
  coreShapeRef: RefObject<SVGGElement | null>;
  phaseBadgeRef: RefObject<SVGGElement | null>;
}

interface PhaseCursorProps {
  refs: PhaseCursorRefs;
  initialPhase: PhaseColor;
}

/**
 * Applies computed cursor geometry & phase color directly to DOM/SVG nodes
 * inside the 60fps rAF loop without triggering React re-renders.
 */
export function applyCursorDom(refs: PhaseCursorRefs, m: CursorRenderMetrics): void {
  const root = refs.rootRef.current;
  if (!root) return;

  root.dataset.visible = m.visible ? 'true' : 'false';
  root.dataset.phase = m.phase;
  root.dataset.condensing = m.condensing ? 'true' : 'false';
  root.dataset.locked = m.lockedOn ? 'true' : 'false';
  root.dataset.morph = m.morph.toFixed(2);
  root.style.opacity = m.visible ? '1' : '0';
  root.style.setProperty('--cursor-fill', m.colorFill);
  root.style.setProperty('--cursor-bright', m.colorBright);
  root.style.setProperty('--cursor-dark', m.colorDark);
  root.style.setProperty('--cursor-glow', m.colorGlow);

  if (refs.ringWrapRef.current) {
    refs.ringWrapRef.current.style.transform = `translate3d(${m.ringX.toFixed(2)}px, ${m.ringY.toFixed(2)}px, 0) scale(${m.outerScale.toFixed(4)})`;
  }

  if (refs.ringSpinRef.current) {
    refs.ringSpinRef.current.setAttribute('transform', `rotate(${m.outerRotationDeg.toFixed(2)} 24 24)`);
  }

  if (refs.innerRingRef.current) {
    refs.innerRingRef.current.setAttribute('opacity', m.innerRingOpacity.toFixed(3));
    refs.innerRingRef.current.setAttribute(
      'transform',
      `translate(24 24) scale(${m.innerRingScale.toFixed(3)}) translate(-24 -24)`
    );
  }

  if (refs.glowRef.current) {
    refs.glowRef.current.setAttribute('opacity', m.glowOpacity.toFixed(3));
  }

  if (refs.ticksRef.current) {
    const inset = m.tickInset;
    const tickScale = 1 - inset * 0.036;
    refs.ticksRef.current.setAttribute(
      'transform',
      `translate(24 24) scale(${tickScale.toFixed(3)}) translate(-24 -24)`
    );
  }

  if (refs.coreWrapRef.current) {
    refs.coreWrapRef.current.style.transform = `translate3d(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px, 0)`;
  }

  if (refs.coreShapeRef.current) {
    refs.coreShapeRef.current.setAttribute(
      'transform',
      `translate(16 16) rotate(${m.coreRotationDeg.toFixed(2)}) scale(${m.coreScaleX.toFixed(3)} ${m.coreScaleY.toFixed(3)}) translate(-16 -16)`
    );
  }

  if (refs.phaseBadgeRef.current) {
    // Show subtle non-hue phase micro-geometry matching red (triangle), amber (diamond), cyan (circle)
    const nodes = refs.phaseBadgeRef.current.children;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i] as SVGElement;
      el.style.opacity = el.dataset.glyph === m.phase ? '0.9' : '0';
    }
  }
}

export function PhaseCursor({ refs, initialPhase }: PhaseCursorProps) {
  const pal = PHASE_PALETTE[initialPhase];

  return (
    <div
      ref={refs.rootRef}
      data-testid="phase-cursor"
      data-visible="false"
      data-phase={initialPhase}
      data-condensing="false"
      data-locked="false"
      data-morph="0.00"
      aria-hidden="true"
      className="phase-cursor-root fixed inset-0 z-[70] pointer-events-none select-none opacity-0 transition-opacity duration-150"
      style={
        {
          '--cursor-fill': pal.fill,
          '--cursor-bright': pal.bright,
          '--cursor-dark': pal.dark,
          '--cursor-glow': pal.glow,
        } as React.CSSProperties
      }
    >
      {/* Spring-smoothed outer alchemical condenser aperture ring */}
      <div
        ref={refs.ringWrapRef}
        className="fixed top-0 left-0 -ml-6 -mt-6 w-12 h-12 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
        >
          <defs>
            <radialGradient id="phase-cursor-aura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--cursor-bright)" stopOpacity="0.62" />
              <stop offset="55%" stopColor="var(--cursor-fill)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--cursor-fill)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft phase-tinted aura behind reticle (pure radial gradient, zero blur filter cost) */}
          <circle
            ref={refs.glowRef}
            cx="24"
            cy="24"
            r="20"
            fill="url(#phase-cursor-aura)"
            opacity="0.34"
          />

          {/* Rotating segmented brass/phase outer aperture */}
          <g ref={refs.ringSpinRef}>
            {/* Dark rim shadow for crisp contrast against bright plumes */}
            <circle
              cx="24"
              cy="24"
              r="15.5"
              stroke="rgba(8, 13, 18, 0.78)"
              strokeWidth="3.2"
              strokeDasharray="16 8.3"
              strokeLinecap="round"
            />
            <circle
              cx="24"
              cy="24"
              r="15.5"
              stroke="var(--cursor-fill)"
              strokeWidth="1.75"
              strokeDasharray="16 8.3"
              strokeLinecap="round"
              className="transition-colors duration-200"
            />

            {/* 4 inward condenser prongs that tighten when condensing vapor */}
            <g ref={refs.ticksRef}>
              <path
                d="M24 5.5V10.5M24 37.5V42.5M5.5 24H10.5M37.5 24H42.5"
                stroke="rgba(8, 13, 18, 0.85)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M24 5.5V10.5M24 37.5V42.5M5.5 24H10.5M37.5 24H42.5"
                stroke="var(--cursor-bright)"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="transition-colors duration-200"
              />
            </g>
          </g>

          {/* Inner vapor-compression ring that intensifies and contracts while condensing */}
          <circle
            ref={refs.innerRingRef}
            cx="24"
            cy="24"
            r="10.2"
            stroke="var(--cursor-bright)"
            strokeWidth="1.2"
            strokeDasharray="3 3.5"
            opacity="0.24"
            className="transition-colors duration-200"
          />

          {/* Subtle non-hue phase corner glyph (bottom-right) */}
          <g ref={refs.phaseBadgeRef} transform="translate(36 36)">
            <circle
              data-glyph="cyan"
              cx="0"
              cy="0"
              r="2.6"
              fill="rgba(8, 13, 18, 0.85)"
              stroke="var(--cursor-bright)"
              strokeWidth="1.25"
              style={{ opacity: initialPhase === 'cyan' ? 0.9 : 0 }}
            />
            <polygon
              data-glyph="amber"
              points="0,-3.2 3.2,0 0,3.2 -3.2,0"
              fill="rgba(8, 13, 18, 0.85)"
              stroke="var(--cursor-bright)"
              strokeWidth="1.2"
              style={{ opacity: initialPhase === 'amber' ? 0.9 : 0 }}
            />
            <polygon
              data-glyph="red"
              points="0,-3.2 3.1,2.4 -3.1,2.4"
              fill="rgba(8, 13, 18, 0.85)"
              stroke="var(--cursor-bright)"
              strokeWidth="1.2"
              style={{ opacity: initialPhase === 'red' ? 0.9 : 0 }}
            />
          </g>
        </svg>
      </div>

      {/* Zero-lag 1:1 focal pinpoint that morphs into an elongated vapor-droplet/diamond when condensing */}
      <div
        ref={refs.coreWrapRef}
        className="fixed top-0 left-0 -ml-4 -mt-4 w-8 h-8 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
        >
          <g ref={refs.coreShapeRef}>
            {/* Dark halo for universal legibility */}
            <circle cx="16" cy="16" r="4.3" fill="rgba(8, 13, 18, 0.88)" />
            {/* Phase-tinted core crystal */}
            <circle
              cx="16"
              cy="16"
              r="3.1"
              fill="var(--cursor-fill)"
              className="transition-colors duration-200"
            />
            {/* Specular bright pinpoint */}
            <circle
              cx="16"
              cy="16"
              r="1.45"
              fill="var(--cursor-bright)"
              className="transition-colors duration-200"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
