import { RefObject } from 'react';
import { ChromaticAberrationMetrics } from '../game/chromaticAberration';

export interface HeatAberrationRefs {
  rootRef: RefObject<HTMLDivElement | null>;
  redLayerRef: RefObject<HTMLDivElement | null>;
  cyanLayerRef: RefObject<HTMLDivElement | null>;
  prismFrameRef: RefObject<HTMLDivElement | null>;
}

interface HeatAberrationOverlayProps {
  refs: HeatAberrationRefs;
}

/**
 * Updates the screen-edge chromatic aberration DOM layers directly from the
 * 60fps requestAnimationFrame loop with zero React re-renders.
 */
export function applyHeatAberrationDom(
  refs: HeatAberrationRefs,
  m: ChromaticAberrationMetrics
): void {
  const root = refs.rootRef.current;
  if (!root) return;

  if (!m.active) {
    if (root.dataset.active !== 'false') {
      root.dataset.active = 'false';
      root.dataset.intensity = '0.00';
      root.dataset.offset = '0.00';
      root.style.opacity = '0';
    }
    return;
  }

  root.dataset.active = 'true';
  root.dataset.intensity = m.intensity.toFixed(2);
  root.dataset.offset = m.offsetPx.toFixed(2);
  root.style.opacity = '1';

  const ox = m.offsetPx;
  const oy = m.verticalOffsetPx;
  const spread = Math.round(28 + m.intensity * 36);
  const blur = Math.round(32 + m.intensity * 40);

  if (refs.redLayerRef.current) {
    refs.redLayerRef.current.style.transform = `translate3d(${(-ox).toFixed(2)}px, ${(-oy).toFixed(2)}px, 0)`;
    refs.redLayerRef.current.style.opacity = m.redAlpha.toFixed(3);
    refs.redLayerRef.current.style.boxShadow = `inset ${Math.round(ox * 2.2)}px 0 ${blur}px ${spread * 0.35}px rgba(255, 58, 48, 0.92), inset ${(-Math.round(ox * 0.9))}px 0 ${Math.round(blur * 0.7)}px 0px rgba(255, 134, 48, 0.55), inset 0 ${Math.round(oy * 2.4)}px ${Math.round(blur * 0.8)}px 0px rgba(255, 62, 52, 0.7)`;
  }

  if (refs.cyanLayerRef.current) {
    refs.cyanLayerRef.current.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
    refs.cyanLayerRef.current.style.opacity = m.cyanAlpha.toFixed(3);
    refs.cyanLayerRef.current.style.boxShadow = `inset ${(-Math.round(ox * 2.2))}px 0 ${blur}px ${spread * 0.35}px rgba(34, 218, 255, 0.92), inset ${Math.round(ox * 0.9)}px 0 ${Math.round(blur * 0.7)}px 0px rgba(72, 140, 255, 0.55), inset 0 ${(-Math.round(oy * 2.4))}px ${Math.round(blur * 0.8)}px 0px rgba(38, 224, 255, 0.68)`;
  }

  if (refs.prismFrameRef.current) {
    refs.prismFrameRef.current.style.opacity = (m.intensity * 0.65).toFixed(3);
    refs.prismFrameRef.current.style.boxShadow = `inset ${ox.toFixed(1)}px 0 0 rgba(255, 68, 56, 0.55), inset ${(-ox).toFixed(1)}px 0 0 rgba(36, 224, 255, 0.52), inset 0 ${oy.toFixed(1)}px 0 rgba(255, 138, 60, 0.38), inset 0 ${(-oy).toFixed(1)}px 0 rgba(56, 178, 255, 0.36)`;
  }
}

export function HeatAberrationOverlay({ refs }: HeatAberrationOverlayProps) {
  return (
    <div
      ref={refs.rootRef}
      data-testid="heat-aberration"
      data-active="false"
      data-intensity="0.00"
      data-offset="0.00"
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none select-none overflow-hidden opacity-0 transition-opacity duration-150"
    >
      {/* Opposing Red/Warm spectral dispersion channel shifted outward-left */}
      <div
        ref={refs.redLayerRef}
        className="absolute -inset-3 will-change-transform mix-blend-screen"
        style={{ opacity: 0 }}
      />

      {/* Opposing Cyan/Blue spectral dispersion channel shifted outward-right */}
      <div
        ref={refs.cyanLayerRef}
        className="absolute -inset-3 will-change-transform mix-blend-screen"
        style={{ opacity: 0 }}
      />

      {/* Crisp thin prismatic edge separation rim right along viewport perimeter */}
      <div
        ref={refs.prismFrameRef}
        className="absolute inset-0 mix-blend-screen"
        style={{ opacity: 0 }}
      />
    </div>
  );
}
