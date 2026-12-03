export function getHeatAberrationRefs() {
  return {
    root: document.getElementById('heat-aberration'),
    redLayer: document.getElementById('aberration-red'),
    cyanLayer: document.getElementById('aberration-cyan'),
    prismFrame: document.getElementById('aberration-prism'),
  };
}

/**
 * Updates the screen-edge chromatic aberration DOM layers directly from the
 * 60fps requestAnimationFrame loop.
 */
export function applyHeatAberrationDom(refs, m) {
  const root = refs.root;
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

  if (refs.redLayer) {
    refs.redLayer.style.transform = `translate3d(${(-ox).toFixed(2)}px, ${(-oy).toFixed(2)}px, 0)`;
    refs.redLayer.style.opacity = m.redAlpha.toFixed(3);
    refs.redLayer.style.boxShadow = `inset ${Math.round(ox * 2.2)}px 0 ${blur}px ${spread * 0.35}px rgba(255, 58, 48, 0.92), inset ${-Math.round(ox * 0.9)}px 0 ${Math.round(blur * 0.7)}px 0px rgba(255, 134, 48, 0.55), inset 0 ${Math.round(oy * 2.4)}px ${Math.round(blur * 0.8)}px 0px rgba(255, 62, 52, 0.7)`;
  }

  if (refs.cyanLayer) {
    refs.cyanLayer.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
    refs.cyanLayer.style.opacity = m.cyanAlpha.toFixed(3);
    refs.cyanLayer.style.boxShadow = `inset ${-Math.round(ox * 2.2)}px 0 ${blur}px ${spread * 0.35}px rgba(34, 218, 255, 0.92), inset ${Math.round(ox * 0.9)}px 0 ${Math.round(blur * 0.7)}px 0px rgba(72, 140, 255, 0.55), inset 0 ${-Math.round(oy * 2.4)}px ${Math.round(blur * 0.8)}px 0px rgba(38, 224, 255, 0.68)`;
  }

  if (refs.prismFrame) {
    refs.prismFrame.style.opacity = (m.intensity * 0.65).toFixed(3);
    refs.prismFrame.style.boxShadow = `inset ${ox.toFixed(1)}px 0 0 rgba(255, 68, 56, 0.55), inset ${(-ox).toFixed(1)}px 0 0 rgba(36, 224, 255, 0.52), inset 0 ${oy.toFixed(1)}px 0 rgba(255, 138, 60, 0.38), inset 0 ${(-oy).toFixed(1)}px 0 rgba(56, 178, 255, 0.36)`;
  }
}
