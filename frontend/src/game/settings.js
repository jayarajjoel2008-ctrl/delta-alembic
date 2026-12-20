const SETTINGS_STORAGE_KEY = "delta-alembic-settings-v1";

const DEFAULT_SETTINGS = {
  crtEnabled: false,
  crtScanlineIntensity: 0.48,
  crtBloomIntensity: 0.42
};

function clampUnit(value, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function createDefaultSettings() {
  return { ...DEFAULT_SETTINGS };
}

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== "object") {
    return createDefaultSettings();
  }
  return {
    crtEnabled: Boolean(raw.crtEnabled),
    crtScanlineIntensity: clampUnit(raw.crtScanlineIntensity, DEFAULT_SETTINGS.crtScanlineIntensity),
    crtBloomIntensity: clampUnit(raw.crtBloomIntensity, DEFAULT_SETTINGS.crtBloomIntensity)
  };
}

function toggleCrtSetting(settings, explicitValue = null) {
  const safe = sanitizeSettings(settings);
  return {
    ...safe,
    crtEnabled: typeof explicitValue === "boolean" ? explicitValue : !safe.crtEnabled
  };
}

function loadSettings(storage) {
  if (!storage) return createDefaultSettings();
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return createDefaultSettings();
  }
}

function saveSettings(storage, settings) {
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
  }
}

/**
 * Computes retro CRT scanline, subpixel grille, curved vignette, and phosphor
 * bloom post-processing parameters synchronized with active phase luminescence.
 */
function computeCrtPostProcessMetrics(
  settings,
  activePhase = "cyan",
  timeSeconds = 0,
  reducedMotion = false
) {
  const safe = sanitizeSettings(settings);
  if (!safe.crtEnabled) {
    return {
      active: false,
      scanlineOpacity: 0,
      grilleOpacity: 0,
      bloomOpacity: 0,
      vignetteOpacity: 0,
      sweepOpacity: 0,
      sweepOffsetPct: 0,
      bloomTintRgb: "132, 238, 250",
      canvasFilter: "none"
    };
  }

  const scanPower = Math.max(0.15, safe.crtScanlineIntensity);
  const bloomPower = Math.max(0.15, safe.crtBloomIntensity);
  const flicker = reducedMotion ? 1 : 0.96 + 0.04 * Math.sin(timeSeconds * 38);
  const sweepOffsetPct = reducedMotion ? 35 : ((timeSeconds * 18) % 120) - 10;

  const bloomTintRgb =
    activePhase === "red"
      ? "255, 132, 120"
      : activePhase === "amber"
        ? "255, 208, 122"
        : "132, 238, 250";

  const contrast = (1.03 + bloomPower * 0.07).toFixed(3);
  const saturate = (1.06 + bloomPower * 0.14).toFixed(3);
  const brightness = (1.02 + bloomPower * 0.06).toFixed(3);
  const glowPx = (1.5 + bloomPower * 2.5).toFixed(1);

  return {
    active: true,
    scanlineOpacity: Math.min(0.65, (0.22 + scanPower * 0.36) * flicker),
    grilleOpacity: Math.min(0.32, 0.08 + scanPower * 0.18),
    bloomOpacity: Math.min(0.55, (0.14 + bloomPower * 0.32) * flicker),
    vignetteOpacity: 0.42 + scanPower * 0.22,
    sweepOpacity: reducedMotion ? 0 : 0.06 + bloomPower * 0.05,
    sweepOffsetPct,
    bloomTintRgb,
    canvasFilter: `contrast(${contrast}) saturate(${saturate}) brightness(${brightness}) drop-shadow(0 0 ${glowPx}px rgba(${bloomTintRgb}, 0.28))`
  };
}

export {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  computeCrtPostProcessMetrics,
  createDefaultSettings,
  loadSettings,
  sanitizeSettings,
  saveSettings,
  toggleCrtSetting
};
