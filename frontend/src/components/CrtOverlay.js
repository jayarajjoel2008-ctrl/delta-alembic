export function getCrtOverlayRefs() {
  return {
    root: document.getElementById('crt-overlay'),
    scanlines: document.getElementById('crt-scanlines'),
    bloom: document.getElementById('crt-bloom'),
    sweep: document.getElementById('crt-sweep'),
    vignette: document.getElementById('crt-vignette'),
  };
}

/**
 * Applies optional retro CRT scanlines, phosphor bloom, monitor curvature
 * vignette, and subtle canvas phosphor glow cleanly at 60Hz.
 */
export function applyCrtPostProcessDom(refs, canvasEl, metrics) {
  const root = refs?.root;
  if (!root || !metrics) return;

  if (!metrics.active) {
    if (root.dataset.enabled !== 'false') {
      root.dataset.enabled = 'false';
      root.style.opacity = '0';
      if (canvasEl && canvasEl.style.filter !== '') {
        canvasEl.style.filter = '';
      }
    }
    return;
  }

  if (root.dataset.enabled !== 'true') {
    root.dataset.enabled = 'true';
    root.style.opacity = '1';
  }

  if (refs.scanlines) {
    refs.scanlines.style.opacity = metrics.scanlineOpacity.toFixed(3);
  }
  if (refs.bloom) {
    refs.bloom.style.opacity = metrics.bloomOpacity.toFixed(3);
    refs.bloom.style.background = `radial-gradient(ellipse at 50% 48%, rgba(${metrics.bloomTintRgb}, 0.16) 0%, rgba(${metrics.bloomTintRgb}, 0.05) 56%, rgba(0, 0, 0, 0) 88%)`;
    refs.bloom.style.boxShadow = `inset 0 0 46px rgba(${metrics.bloomTintRgb}, 0.22)`;
  }
  if (refs.sweep) {
    refs.sweep.style.opacity = metrics.sweepOpacity.toFixed(3);
    refs.sweep.style.transform = `translate3d(0, ${metrics.sweepOffsetPct.toFixed(1)}vh, 0)`;
  }
  if (refs.vignette) {
    refs.vignette.style.opacity = metrics.vignetteOpacity.toFixed(3);
  }
  if (canvasEl && canvasEl.style.filter !== metrics.canvasFilter) {
    canvasEl.style.filter = metrics.canvasFilter;
  }
}
