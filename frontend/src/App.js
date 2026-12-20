import { renderCandidateLandingOverlay } from './components/CandidateLandingOverlay.js';
import {
  applyCoolDownHudDom,
  applyHeatVentPulseDom,
  applyPhaseShiftHudDom,
  applySplitHudDom,
  formatTime,
  mountGameHud,
} from './components/GameHud.js';
import { applyCrtPostProcessDom, getCrtOverlayRefs } from './components/CrtOverlay.js';
import { applyHeatAberrationDom, getHeatAberrationRefs } from './components/HeatAberrationOverlay.js';
import { renderLeaderboardModal } from './components/LeaderboardModal.js';
import { applyCursorDom, initPhaseCursor } from './components/PhaseCursor.js';
import { renderProfileSetupOverlay } from './components/ProfileSetupOverlay.js';
import { renderSettingsModal } from './components/SettingsModal.js';
import { renderStageSelectOverlay } from './components/StageSelectOverlay.js';
import { renderStatusModal } from './components/StatusModal.js';
import { renderTitleOverlay } from './components/TitleOverlay.js';
import {
  fetchBackendProfile,
  fetchBackendProgress,
  mergeProgressStates,
  pushBackendProfile,
  pushBackendProgress,
  recordBackendAttemptScore,
  recordBackendStageCleared,
} from './game/api.js';
import { SoundEngine } from './game/audio.js';
import { computeHeatChromaticAberration } from './game/chromaticAberration.js';
import {
  computeCoolingRateMetrics,
  computeHeatVentPulseMetrics,
} from './game/coolingRate.js';
import { createCursorState, resolveCursorPhase, stepCursorState } from './game/cursorState.js';
import {
  commitStagePbGhost,
  createEmptyGhostPose,
  createGhostRecorder,
  getStagePbGhost,
  loadGhostStore,
  recordGhostSample,
  sampleGhostPoseAtTime,
  saveGhostStore,
} from './game/ghostReplay.js';
import {
  createPhaseRingSpring,
  createPhaseShiftEffects,
  stepPhaseRingSpring,
  stepPhaseShiftEffects,
} from './game/hudSpring.js';
import {
  loadLeaderboard,
  recordLeaderboardRun,
  saveLeaderboard,
} from './game/leaderboard.js';
import { LEVELS } from './game/levels.js';
import { ParticlePool } from './game/particles.js';
import {
  buildHudSnapshot,
  buildRunSummary,
  createIdleInput,
  createSimulationState,
  stepSimulation,
} from './game/physics.js';
import { loadCandidateProfile, saveCandidateProfile } from './game/profile.js';
import { buildRunPacingChartData } from './game/pacingChart.js';
import {
  getAllTimeBestTotal,
  getHighestUnlockedStage,
  getSafeStorage,
  isStageUnlocked,
  loadProgress,
  recordAttemptScore,
  recordStageCleared,
  saveProgress,
} from './game/progression.js';
import { calculateRunScore, getTotalScore } from './game/scoring.js';
import {
  computeCrtPostProcessMetrics,
  loadSettings,
  sanitizeSettings,
  saveSettings,
  toggleCrtSetting,
} from './game/settings.js';
import {
  buildSegmentTimerBreakdown,
  commitRunSplits,
  computeLiveSplitHudMetrics,
  evaluateSplitComparison,
  getStageSplitRecord,
  loadSplitStore,
  saveSplitStore,
} from './game/splits.js';
import {
  computeViewportTransform,
  renderScene,
  spawnAmbientParticles,
} from './game/renderer.js';
import { PHASE_PALETTE, WORLD_HEIGHT, WORLD_WIDTH } from './game/types.js';

function mapBodyDatasetState(status) {
  if (status === 'victory' || status === 'defeat') return 'gameover';
  return status;
}

function getHeatBand(heat, inCooling, inSteamJet) {
  if (inSteamJet) return 'scalding';
  if (inCooling) return 'cooling';
  if (heat >= 80) return 'critical';
  if (heat >= 50) return 'warm';
  return 'stable';
}

function getInitialLaunchParams() {
  if (typeof window === 'undefined') {
    return { autostart: false, requestedStage: null };
  }
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';
  const rawLevel = params.get('level');
  if (rawLevel !== null) {
    const lvlParam = Number(rawLevel);
    if (Number.isInteger(lvlParam) && lvlParam >= 1 && lvlParam <= LEVELS.length) {
      return { autostart, requestedStage: lvlParam - 1 };
    }
  }
  return { autostart, requestedStage: null };
}

export function initApp() {
  const mount = document.getElementById('canvas-mount');
  const canvas = document.getElementById('game-canvas');
  const overlayLayer = document.getElementById('overlay-layer');
  const hudLayer = document.getElementById('hud-layer');
  const modalLayer = document.getElementById('modal-layer');

  if (!mount || !canvas || !overlayLayer || !hudLayer || !modalLayer) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const launchParams = getInitialLaunchParams();
  const storage = getSafeStorage();
  let progress = loadProgress(storage, LEVELS.length);
  let splitStore = loadSplitStore(storage, LEVELS.length);
  let ghostStore = loadGhostStore(storage, LEVELS.length);
  let leaderboard = loadLeaderboard(storage, LEVELS.length);
  let settings = loadSettings(storage);
  let candidateProfile = loadCandidateProfile(storage);
  const highestInitial = getHighestUnlockedStage(progress.clearedStages, LEVELS.length);
  let initialStage = highestInitial;
  if (launchParams.requestedStage !== null) {
    if (
      launchParams.autostart ||
      isStageUnlocked(launchParams.requestedStage, progress.clearedStages, LEVELS.length)
    ) {
      initialStage = launchParams.requestedStage;
    }
  }
  let leaderboardOpen = false;
  let leaderboardStageIdx = initialStage;
  let settingsOpen = false;
  const leaderboardLayer = document.createElement('div');
  const settingsLayer = document.createElement('div');
  modalLayer.parentElement?.appendChild(leaderboardLayer);
  modalLayer.parentElement?.appendChild(settingsLayer);

  let status = launchParams.autostart ? 'playing' : 'landing';
  let profileMode = 'create';
  let profileReturnTo = 'landing';
  let selectedStage = initialStage;
  let muted = false;
  let summary = null;
  let hud = buildHudSnapshot(createSimulationState(LEVELS[initialStage]));

  let sim = createSimulationState(LEVELS[initialStage]);
  const particles = new ParticlePool();
  const sound = new SoundEngine();
  let viewport = computeViewportTransform(WORLD_WIDTH, WORLD_HEIGHT);
  let phaseSpring = createPhaseRingSpring(1);
  let phaseShiftFx = createPhaseShiftEffects(LEVELS[initialStage].startingPhase);
  let activePbGhost = getStagePbGhost(ghostStore, initialStage);
  let ghostRecorder = createGhostRecorder();
  if (status === 'playing') {
    recordGhostSample(ghostRecorder, sim, true);
  }
  const replayGhostPose = createEmptyGhostPose();
  let lastDiscreteKey = '';
  let lastHeatPct = -1;
  let lastGhostPct = -1;
  let lastVentStep = -1;
  let lastTimerStr = '';
  let hudController = null;

  const aberrationRefs = getHeatAberrationRefs();
  const crtRefs = getCrtOverlayRefs();
  const cursorRefs = initPhaseCursor(LEVELS[initialStage].startingPhase);
  const cursorState = createCursorState(LEVELS[initialStage].startingPhase);
  const cursorTarget = {
    x: -100,
    y: -100,
    visible: false,
    hoveringInteractive: false,
    overTextInput: false,
  };

  const keysHeld = new Set();
  let mouseLeftHeld = false;
  let jumpJustPressed = false;
  let ventJustPressed = false;
  const mouseWorld = {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    active: false,
  };

  const clearHeldInputs = () => {
    keysHeld.clear();
    mouseLeftHeld = false;
    jumpJustPressed = false;
    ventJustPressed = false;
  };

  const renderOverlayForStatus = () => {
    const highestUnlockedStage = getHighestUnlockedStage(progress.clearedStages, LEVELS.length);
    const allTimeBest = getAllTimeBestTotal(progress, LEVELS.length);

    if (status === 'landing') {
      renderCandidateLandingOverlay(overlayLayer, {
        existingProfile: candidateProfile,
        onNewCandidate: handleOpenProfileSetup,
        onContinueCandidate: handleContinueCandidate,
        onEditCandidate: () => handleOpenProfileEdit('landing'),
      });
    } else if (status === 'profile-setup') {
      renderProfileSetupOverlay(overlayLayer, {
        mode: profileMode,
        initialProfile: profileMode === 'edit' ? candidateProfile : null,
        onComplete: handleCompleteProfile,
        onBack: handleBackFromProfile,
      });
    } else if (status === 'title') {
      renderTitleOverlay(overlayLayer, {
        candidateProfile,
        allTimeBest,
        totalScore: getTotalScore(progress),
        lastScore: progress.lastScore ?? null,
        clearedCount: progress.clearedStages.length,
        totalStages: LEVELS.length,
        onStart: handleOpenStageSelect,
        onEditProfile: () => handleOpenProfileEdit('title'),
        onOpenLeaderboard: () => handleOpenLeaderboard(selectedStage),
        onOpenSettings: handleOpenSettings,
      });
    } else if (status === 'stages') {
      renderStageSelectOverlay(overlayLayer, {
        clearedStages: progress.clearedStages,
        bestTimes: progress.bestTimes,
        highestUnlockedStage,
        allTimeBest,
        onLaunchStage: handleLaunchStage,
        onBack: handleBackToTitle,
        onOpenLeaderboard: (stageIdx) => handleOpenLeaderboard(stageIdx),
        onOpenSettings: handleOpenSettings,
      });
    } else {
      overlayLayer.innerHTML = '';
    }
  };

  const renderHudForStatus = () => {
    const showHud =
      status === 'playing' || status === 'paused' || status === 'victory' || status === 'defeat';
    if (!showHud) {
      hudLayer.innerHTML = '';
      hudController = null;
      return;
    }
    if (!hudController) {
      hudController = mountGameHud(hudLayer, {
        hud,
        muted,
        onToggleMute: handleToggleMute,
        onPause: handlePauseToggle,
        onRestart: handleRestart,
      });
    } else {
      hudController.update(hud, muted);
    }
  };

  const renderModalForStatus = () => {
    const segmentBreakdown =
      status === 'paused'
        ? buildSegmentTimerBreakdown({
            elapsed: sim.elapsed,
            splitTimes: sim.splitTimes,
            splitNodes: sim.splitNodes,
            levelAlembics: sim.level.alembics,
            baselineRecord: getStageSplitRecord(splitStore, sim.level.index),
            totalAlembics: sim.totalAlembics,
            isPaused: true,
          })
        : (summary?.segmentBreakdown ?? null);

    renderStatusModal(modalLayer, {
      status,
      summary,
      segmentBreakdown,
      settings,
      currentStage: selectedStage,
      onResume: handlePauseToggle,
      onRestart: handleRestart,
      onNextStage: handleNextStage,
      onTitle: handleReturnToStages,
      onOpenLeaderboard: (stageIdx) => handleOpenLeaderboard(stageIdx),
      onToggleCrt: handleToggleCrt,
      onOpenSettings: handleOpenSettings,
    });
  };

  const renderSettingsView = () => {
    renderSettingsModal(settingsLayer, {
      open: settingsOpen,
      settings,
      muted,
      onUpdateSettings: handleUpdateSettings,
      onToggleMute: handleToggleMute,
      onClose: handleCloseSettings,
    });
  };

  function handleUpdateSettings(nextSettings) {
    settings = sanitizeSettings(nextSettings);
    saveSettings(getSafeStorage(), settings);
    applyCrtPostProcessDom(
      crtRefs,
      canvas,
      computeCrtPostProcessMetrics(
        settings,
        sim.activePhase,
        sim.waterTime,
        Boolean(reducedMotionQuery?.matches)
      )
    );
    if (settingsOpen) {
      renderSettingsView();
    }
    if (status === 'paused') {
      renderModalForStatus();
    }
  }

  function handleToggleCrt() {
    handleUpdateSettings(toggleCrtSetting(settings));
  }

  function handleOpenSettings() {
    settingsOpen = true;
    renderSettingsView();
  }

  function handleCloseSettings() {
    settingsOpen = false;
    renderSettingsView();
  }

  const renderLeaderboardView = () => {
    renderLeaderboardModal(leaderboardLayer, {
      open: leaderboardOpen,
      leaderboard,
      splitStore,
      initialStage: leaderboardStageIdx,
      onSelectStage: (nextIdx) => {
        leaderboardStageIdx = nextIdx;
      },
      onClose: handleCloseLeaderboard,
    });
  };

  function handleOpenLeaderboard(stageIdx = selectedStage) {
    leaderboardStageIdx = Math.max(0, Math.min(LEVELS.length - 1, stageIdx));
    leaderboardOpen = true;
    renderLeaderboardView();
  }

  function handleCloseLeaderboard() {
    leaderboardOpen = false;
    renderLeaderboardView();
  }

  const syncBodyState = (nextStatus) => {
    status = nextStatus;
    document.body.dataset.state = mapBodyDatasetState(nextStatus);
    renderOverlayForStatus();
    renderHudForStatus();
    renderModalForStatus();
  };

  const resetStage = (stageIdx, nextStatus) => {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, stageIdx));
    selectedStage = clamped;
    sim = createSimulationState(LEVELS[clamped]);
    phaseSpring = createPhaseRingSpring(1);
    phaseShiftFx = createPhaseShiftEffects(sim.activePhase);
    activePbGhost = getStagePbGhost(ghostStore, clamped);
    ghostRecorder = createGhostRecorder();
    if (nextStatus === 'playing') {
      recordGhostSample(ghostRecorder, sim, true);
    }
    replayGhostPose.active = false;
    particles.clear();
    sound.silenceLoops();
    clearHeldInputs();
    summary = null;
    hud = buildHudSnapshot(sim);
    lastDiscreteKey = '';
    lastHeatPct = -1;
    lastGhostPct = -1;
    lastVentStep = -1;
    lastTimerStr = '';
    syncBodyState(nextStatus);

    if (nextStatus === 'playing') {
      sound.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      canvas.focus();
    }
  };

  function handleOpenProfileSetup() {
    sound.unlock();
    sound.silenceLoops();
    clearHeldInputs();
    profileMode = 'create';
    profileReturnTo = 'landing';
    syncBodyState('profile-setup');
  }

  function handleOpenProfileEdit(returnTo) {
    sound.unlock();
    sound.silenceLoops();
    clearHeldInputs();
    profileMode = 'edit';
    profileReturnTo = returnTo;
    syncBodyState('profile-setup');
  }

  function handleBackFromProfile() {
    sound.silenceLoops();
    clearHeldInputs();
    syncBodyState(profileReturnTo);
  }

  function handleCompleteProfile(profile) {
    saveCandidateProfile(getSafeStorage(), profile);
    void pushBackendProfile(profile);
    candidateProfile = profile;
    clearHeldInputs();
    syncBodyState('title');
  }

  function handleContinueCandidate() {
    sound.unlock();
    clearHeldInputs();
    syncBodyState('title');
  }

  function handleOpenStageSelect() {
    sound.unlock();
    sound.silenceLoops();
    clearHeldInputs();
    syncBodyState('stages');
  }

  function handleBackToTitle() {
    sound.silenceLoops();
    clearHeldInputs();
    syncBodyState('title');
  }

  function handleLaunchStage(stageIdx) {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, stageIdx));
    if (!isStageUnlocked(clamped, progress.clearedStages, LEVELS.length)) {
      return;
    }
    resetStage(clamped, 'playing');
  }

  function handlePauseToggle() {
    if (status === 'playing') {
      sound.silenceLoops();
      clearHeldInputs();
      syncBodyState('paused');
    } else if (status === 'paused') {
      clearHeldInputs();
      syncBodyState('playing');
      canvas.focus();
    }
  }

  function handleRestart() {
    resetStage(selectedStage, 'playing');
  }

  function handleNextStage() {
    const nextIdx = Math.min(LEVELS.length - 1, selectedStage + 1);
    if (!isStageUnlocked(nextIdx, progress.clearedStages, LEVELS.length)) {
      return;
    }
    resetStage(nextIdx, 'playing');
  }

  function handleReturnToStages() {
    const unlocked = getHighestUnlockedStage(progress.clearedStages, LEVELS.length);
    const nextTarget =
      status === 'victory'
        ? Math.min(unlocked, selectedStage + 1)
        : isStageUnlocked(selectedStage, progress.clearedStages, LEVELS.length)
          ? selectedStage
          : unlocked;
    resetStage(nextTarget, 'stages');
  }

  function handleToggleMute() {
    muted = sound.toggleMute();
    if (hudController) {
      hudController.update(hud, muted);
    }
    if (settingsOpen) {
      renderSettingsView();
    }
  }

  // Initial mount render + backend hydration
  syncBodyState(status);

  (async () => {
    const safeStorage = getSafeStorage();
    const [remoteProfile, remoteProgress] = await Promise.all([
      fetchBackendProfile(),
      fetchBackendProgress(),
    ]);

    let changed = false;
    if (remoteProfile) {
      saveCandidateProfile(safeStorage, remoteProfile);
      candidateProfile = remoteProfile;
      changed = true;
    } else if (candidateProfile) {
      void pushBackendProfile(candidateProfile);
    }

    if (remoteProgress) {
      const merged = mergeProgressStates(progress, remoteProgress);
      progress = merged;
      saveProgress(safeStorage, merged);
      changed = true;
      if (
        merged.clearedStages.length > remoteProgress.clearedStages.length ||
        Object.keys(merged.bestTimes).some(
          (k) => merged.bestTimes[Number(k)] !== remoteProgress.bestTimes[Number(k)]
        ) ||
        Object.keys(merged.bestScores ?? {}).some(
          (k) => merged.bestScores[Number(k)] !== remoteProgress.bestScores?.[Number(k)]
        ) ||
        (merged.lastScore !== null && merged.lastScore !== remoteProgress.lastScore)
      ) {
        void pushBackendProgress(merged);
      }
    }

    if (changed && (status === 'landing' || status === 'title' || status === 'stages')) {
      renderOverlayForStatus();
    }
  })();

  const updateCanvasSize = () => {
    const rect = mount.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    viewport = computeViewportTransform(w, h);
  };

  updateCanvasSize();
  const resizeObserver = new ResizeObserver(updateCanvasSize);
  resizeObserver.observe(mount);

  const screenToWorld = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - viewport.offsetX) / viewport.scale,
      y: (localY - viewport.offsetY) / viewport.scale,
    };
  };

  const onKeyDown = (e) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }
    const code = e.code;
    if (settingsOpen) {
      if (code === 'Escape' && !e.repeat) {
        e.preventDefault();
        handleCloseSettings();
      }
      return;
    }
    if (leaderboardOpen) {
      if (code === 'Escape' && !e.repeat) {
        e.preventDefault();
        handleCloseLeaderboard();
      }
      return;
    }
    if (status === 'landing') return;
    if (status === 'profile-setup') {
      if (code === 'Escape' && !e.repeat) handleBackFromProfile();
      return;
    }
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (status === 'title') {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        handleOpenStageSelect();
      }
      return;
    }
    if (status === 'stages') {
      if (code === 'Escape' && !e.repeat) handleBackToTitle();
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      handleToggleMute();
      return;
    }
    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (status === 'playing' || status === 'paused') {
        handlePauseToggle();
      }
      return;
    }
    if (code === 'KeyR' && !e.repeat) {
      handleRestart();
      return;
    }
    if (status !== 'playing') return;
    const wasHeld = keysHeld.has(code);
    keysHeld.add(code);
    if (!wasHeld && (code === 'Space' || code === 'KeyW' || code === 'ArrowUp')) {
      jumpJustPressed = true;
    }
    if (!wasHeld && code === 'KeyQ') {
      ventJustPressed = true;
    }
  };

  const onKeyUp = (e) => {
    keysHeld.delete(e.code);
  };

  const onMouseMove = (e) => {
    const pt = screenToWorld(e.clientX, e.clientY);
    mouseWorld.x = pt.x;
    mouseWorld.y = pt.y;
    mouseWorld.active = true;
  };

  const onMouseDown = (e) => {
    if (status !== 'playing') return;
    const pt = screenToWorld(e.clientX, e.clientY);
    mouseWorld.x = pt.x;
    mouseWorld.y = pt.y;
    mouseWorld.active = true;
    if (e.button === 0) {
      sound.unlock();
      mouseLeftHeld = true;
    } else if (e.button === 2) {
      e.preventDefault();
      sound.unlock();
      ventJustPressed = true;
    }
  };

  const onMouseUp = (e) => {
    if (e.button === 0) mouseLeftHeld = false;
  };

  const onContextMenu = (e) => {
    if (status === 'playing') e.preventDefault();
  };

  const updatePointerCursorTarget = (clientX, clientY, target) => {
    const el = target instanceof Element ? target : null;
    cursorTarget.x = clientX;
    cursorTarget.y = clientY;
    cursorTarget.visible = true;
    cursorTarget.overTextInput = Boolean(el?.closest('input, textarea, select'));
    cursorTarget.hoveringInteractive = Boolean(el?.closest('button, a, [role="button"]'));
  };

  const onPointerMove = (e) => {
    if (e.pointerType === 'touch') {
      cursorTarget.visible = false;
      return;
    }
    updatePointerCursorTarget(e.clientX, e.clientY, e.target);
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'touch') {
      cursorTarget.visible = false;
      return;
    }
    updatePointerCursorTarget(e.clientX, e.clientY, e.target);
  };

  const onDocumentMouseLeave = () => {
    cursorTarget.visible = false;
  };

  const onFocusLoss = () => {
    clearHeldInputs();
    sound.silenceLoops();
    cursorTarget.visible = false;
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      clearHeldInputs();
      sound.silenceLoops();
      cursorTarget.visible = false;
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onFocusLoss);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('mouseleave', onDocumentMouseLeave);
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  const emitParticlesForEvents = (events) => {
    for (const ev of events) {
      const x = ev.x ?? WORLD_WIDTH / 2;
      const y = ev.y ?? WORLD_HEIGHT / 2;
      if (ev.kind === 'jump') {
        particles.burst('steam', x, y, 5, 25, 85, '#D7E7ED', 2, 4, 0.18, 0.34);
        particles.emitPhaseVaporTrail(x, y - 10, -sim.player.vx * 0.15, 20, sim.activePhase, 4, 16);
      } else if (ev.kind === 'land') {
        particles.burst('steam', x, y, 5, 30, 95, '#C4B395', 2, 4, 0.16, 0.3);
        particles.emitPhaseVaporTrail(x, y - 6, 0, -20, sim.activePhase, 3, 18);
      } else if (ev.kind === 'vent') {
        particles.burst('steam', x, y, 16, 65, 195, '#C7F8FF', 3.5, 6.5, 0.28, 0.55);
      } else if (ev.kind === 'elixir_isolated') {
        const phase = ev.phase ?? 'cyan';
        const pal = PHASE_PALETTE[phase];
        const px = ev.playerX ?? sim.player.x + sim.player.w / 2;
        const py = ev.playerY ?? sim.player.y + sim.player.h / 2;
        particles.burst('elixir', x, y, 22, 60, 200, pal.bright, 3, 5.5, 0.42, 0.8);
        particles.emitElixirBurst(px, py, phase);
      } else if (ev.kind === 'phase_switch') {
        const phase = ev.phase ?? sim.activePhase;
        const px = ev.playerX ?? sim.player.x + sim.player.w / 2;
        const py = ev.playerY ?? sim.player.y + sim.player.h / 2;
        particles.emitPhaseRipple(px, py, phase, 'phase_switch');
        particles.emitPhaseGhostTrail(sim.player, phase);
        particles.emitPhaseVaporTrail(px, py, -sim.player.vx * 0.1, -30, phase, 7, 26);
      } else if (ev.kind === 'barrier_pass') {
        const phase = ev.phase ?? sim.activePhase;
        const pal = PHASE_PALETTE[phase];
        particles.emitPhaseRipple(x, y, phase, 'barrier_pass');
        particles.emitBarrierVignetteFlash(phase);
        particles.burst('elixir', x, y, 8, 45, 130, pal.bright, 2, 4, 0.24, 0.45);
        particles.emitPhaseVaporTrail(x, y, 0, -25, phase, 5, 18);
      } else if (ev.kind === 'barrier_scorch') {
        const pal = PHASE_PALETTE[ev.phase ?? 'red'];
        particles.burst('spark', x, y, 14, 70, 220, pal.bright, 2.5, 5, 0.22, 0.48);
      } else if (ev.kind === 'floodgate_slam') {
        particles.burst('silt', x, y, 16, 60, 190, '#A67D42', 3, 6, 0.25, 0.52);
      } else if (ev.kind === 'steam_erupt') {
        particles.burst('steam', x, y - 10, 10, 45, 135, '#FFB778', 3, 6, 0.28, 0.52);
      } else if (ev.kind === 'player_hurt') {
        particles.burst('spark', x, y, 18, 90, 250, '#FF8B7A', 3, 5.5, 0.28, 0.55);
      } else if (ev.kind === 'overheat') {
        particles.burst('spark', x, y, 28, 110, 310, '#FF5C4D', 3.5, 7, 0.4, 0.8);
        particles.burst('steam', x, y, 16, 60, 170, '#FFD4A3', 4, 8, 0.45, 0.85);
      } else if (ev.kind === 'victory') {
        const pulsePalette = particles.emitPurificationPulse(
          sim.level.collectorArch.x,
          sim.level.collectorArch.y,
          sim.level.difficulty,
          sim.level.phaseDuration
        );
        particles.burst('purification', x, y, 22, 75, 230, pulsePalette.bright, 3, 6, 0.55, 1);
      }
    }
  };

  const phaseRingCircumference = 2 * Math.PI * 17;
  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const updateLiveHudDom = (dt) => {
    if (!hudController) return;
    const refs = hudController.liveRefs;

    const heatPct = Math.round(Math.max(0, Math.min(100, sim.player.heat)));
    if (heatPct !== lastHeatPct) {
      lastHeatPct = heatPct;
      if (refs.heatFill) refs.heatFill.style.transform = `scaleX(${heatPct / 100})`;
      if (refs.heatValue) refs.heatValue.textContent = `${heatPct}%`;
    }

    const ghostPct = Math.round(Math.max(0, Math.min(100, sim.player.ghostHeat)));
    if (ghostPct !== lastGhostPct) {
      lastGhostPct = ghostPct;
      if (refs.ghostHeat) refs.ghostHeat.style.transform = `scaleX(${ghostPct / 100})`;
    }

    const phaseProg = Math.min(1, sim.phaseTimer / sim.level.phaseDuration);
    const ringOut = stepPhaseRingSpring(
      phaseSpring,
      phaseProg,
      sim.phaseWarning,
      dt,
      phaseRingCircumference,
      Boolean(reducedMotionQuery?.matches)
    );
    if (refs.phaseArc) {
      refs.phaseArc.style.strokeDashoffset = ringOut.dashOffset.toFixed(2);
      refs.phaseArc.style.strokeWidth = ringOut.strokeWidth.toFixed(2);
    }
    if (refs.phaseRingWrap) {
      refs.phaseRingWrap.style.transform = `scale(${ringOut.scale.toFixed(4)})`;
    }

    const phaseFxOut = stepPhaseShiftEffects(
      phaseShiftFx,
      sim.activePhase,
      dt,
      sim.phaseWarning,
      Boolean(reducedMotionQuery?.matches)
    );
    applyPhaseShiftHudDom(refs.phaseFx, phaseFxOut, sim.phaseWarning);

    const ready = Math.max(
      0,
      Math.min(1, 1 - sim.player.ventCooldown / sim.player.ventMaxCooldown)
    );
    const ventStep = Math.round(ready * 50);
    if (ventStep !== lastVentStep) {
      lastVentStep = ventStep;
      if (refs.ventFill) refs.ventFill.style.transform = `scaleX(${ventStep / 50})`;
    }

    const timerStr = formatTime(sim.elapsed);
    if (timerStr !== lastTimerStr) {
      lastTimerStr = timerStr;
      if (refs.timer) refs.timer.textContent = timerStr;
    }

    applyCoolDownHudDom(
      refs.coolDown,
      computeCoolingRateMetrics({
        heat: sim.player.heat,
        condenseHeld: sim.player.condensing,
        inCoolingCascade: sim.player.inCoolingCascade,
        inSteamJet: sim.player.inSteamJet,
        timeSeconds: sim.waterTime,
        reducedMotion: Boolean(reducedMotionQuery?.matches),
      })
    );

    applyHeatVentPulseDom(
      refs.heatVent,
      computeHeatVentPulseMetrics({
        inCoolingCascade: sim.player.inCoolingCascade,
        heat: sim.player.heat,
        timeSeconds: sim.waterTime,
        reducedMotion: Boolean(reducedMotionQuery?.matches),
      })
    );

    applySplitHudDom(
      refs.splits,
      computeLiveSplitHudMetrics({
        elapsed: sim.elapsed,
        splitTimes: sim.splitTimes,
        totalAlembics: sim.totalAlembics,
        baselineRecord: getStageSplitRecord(splitStore, sim.level.index),
      })
    );
  };

  const updateCursorFrame = (dt) => {
    const cursorPhase = resolveCursorPhase(
      status,
      sim.activePhase,
      candidateProfile?.affinityPhase ?? null
    );
    const isCondensing = status === 'playing' && sim.player.condensing && sim.outcome === 'none';
    const isLockedOn = isCondensing && sim.player.condenseTargetId !== null;
    const metrics = stepCursorState(
      cursorState,
      {
        x: cursorTarget.x,
        y: cursorTarget.y,
        visible: cursorTarget.visible,
        hoveringInteractive: cursorTarget.hoveringInteractive,
        overTextInput: cursorTarget.overTextInput,
        phase: cursorPhase,
        condensing: isCondensing,
        lockedOn: isLockedOn,
      },
      dt,
      Boolean(reducedMotionQuery?.matches)
    );
    applyCursorDom(cursorRefs, metrics);
  };

  let lastTime = performance.now();
  const frame = (now) => {
    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (status === 'landing' || status === 'title') {
      stepSimulation(sim, createIdleInput(), rawDt, true);
      spawnAmbientParticles(sim, particles, rawDt);
      particles.update(rawDt);
      sound.updateCondenseHum(false, 0, true);
    } else if (status === 'profile-setup' || status === 'stages') {
      sound.updateCondenseHum(false, 0, true);
      applyHeatAberrationDom(
        aberrationRefs,
        computeHeatChromaticAberration(
          0,
          sim.waterTime,
          status,
          Boolean(reducedMotionQuery?.matches)
        )
      );
      updateCursorFrame(rawDt);
      window.requestAnimationFrame(frame);
      return;
    } else if (status === 'playing') {
      const input = {
        left: keysHeld.has('KeyA') || keysHeld.has('ArrowLeft'),
        right: keysHeld.has('KeyD') || keysHeld.has('ArrowRight'),
        jumpHeld: keysHeld.has('Space') || keysHeld.has('KeyW') || keysHeld.has('ArrowUp'),
        jumpJustPressed,
        condenseHeld:
          mouseLeftHeld ||
          keysHeld.has('KeyE') ||
          keysHeld.has('KeyJ') ||
          keysHeld.has('ShiftLeft') ||
          keysHeld.has('ShiftRight'),
        ventJustPressed,
        mouseWorldX: mouseWorld.x,
        mouseWorldY: mouseWorld.y,
        mouseActive: mouseWorld.active,
      };
      jumpJustPressed = false;
      ventJustPressed = false;

      const events = stepSimulation(sim, input, rawDt, false);
      if (sim.outcome === 'none') {
        recordGhostSample(ghostRecorder, sim, false);
      }
      emitParticlesForEvents(events);
      sound.playEvents(events);

      const activeNode = sim.alembics.find((a) => a.id === sim.player.condenseTargetId);
      sound.updateCondenseHum(
        Boolean(activeNode && sim.outcome === 'none'),
        activeNode ? activeNode.purity / 100 : 0,
        Boolean(activeNode?.inPhaseMatch),
        sim.activePhase
      );

      spawnAmbientParticles(sim, particles, rawDt);
      particles.update(rawDt);
      updateLiveHudDom(rawDt);

      const discreteKey = [
        sim.level.index,
        sim.player.integrity,
        sim.isolatedCount,
        sim.activePhase,
        sim.phaseWarning ? 1 : 0,
        sim.player.condensing ? 1 : 0,
        getHeatBand(sim.player.heat, sim.player.inCoolingCascade, sim.player.inSteamJet),
      ].join('|');

      if (discreteKey !== lastDiscreteKey) {
        lastDiscreteKey = discreteKey;
        hud = buildHudSnapshot(sim);
        hudController?.update(hud, muted);
      }

      if (sim.outcome !== 'none' && sim.outcomeCommitted) {
        sound.silenceLoops();
        clearHeldInputs();
        if (sim.outcome === 'victory') {
          const prevBest = progress.bestTimes[sim.level.index];
          const nextBest =
            typeof prevBest === 'number' && Number.isFinite(prevBest)
              ? Math.min(prevBest, sim.elapsed)
              : sim.elapsed;
          const priorSplits = getStageSplitRecord(splitStore, sim.level.index);
          const splitComparison = evaluateSplitComparison(
            sim.splitTimes,
            sim.splitNodes,
            priorSplits,
            sim.totalAlembics
          );
          const segmentBreakdown = buildSegmentTimerBreakdown({
            elapsed: sim.elapsed,
            splitTimes: sim.splitTimes,
            splitNodes: sim.splitNodes,
            levelAlembics: sim.level.alembics,
            baselineRecord: priorSplits,
            totalAlembics: sim.totalAlembics,
            isPaused: false,
          });
          recordGhostSample(ghostRecorder, sim, true);
          const pacingChartData = buildRunPacingChartData({
            elapsed: sim.elapsed,
            runFrames: ghostRecorder.frames,
            pbGhost: activePbGhost,
            splitTimes: sim.splitTimes,
            baselineRecord: priorSplits,
            splitNodes: sim.splitNodes,
          });
          splitStore = commitRunSplits(splitStore, sim.level.index, sim.splitTimes, true);
          saveSplitStore(getSafeStorage(), splitStore);
          ghostStore = commitStagePbGhost(
            ghostStore,
            sim.level.index,
            sim.elapsed,
            ghostRecorder.frames
          );
          saveGhostStore(getSafeStorage(), ghostStore);
          activePbGhost = getStagePbGhost(ghostStore, sim.level.index);
          const baseSummary = buildRunSummary(sim, nextBest);
          const runScore = calculateRunScore(baseSummary);
          const lbResult = recordLeaderboardRun(leaderboard, {
            stageIndex: sim.level.index,
            elapsed: sim.elapsed,
            splitTimes: sim.splitTimes,
            splitNodes: sim.splitNodes,
            score: runScore,
            peakHeat: sim.player.peakHeat,
            integrity: sim.player.integrity,
            candidateName: candidateProfile?.nickname ?? 'Alchemist',
            avatar: candidateProfile?.avatar ?? null,
            recordedAt: Date.now(),
          });
          leaderboard = lbResult.board;
          saveLeaderboard(getSafeStorage(), leaderboard);
          const nextProgress = recordStageCleared(
            progress,
            sim.level.index,
            sim.elapsed,
            LEVELS.length,
            runScore
          );
          progress = nextProgress;
          saveProgress(getSafeStorage(), nextProgress);
          void recordBackendStageCleared(sim.level.index, sim.elapsed, runScore);
          summary = {
            ...baseSummary,
            score: runScore,
            splitComparison,
            segmentBreakdown,
            pacingChartData,
            leaderboardRank: lbResult.rank,
            isStageRecord: lbResult.isNewRecord,
          };
          syncBodyState('victory');
        } else {
          const prevBest = progress.bestTimes[sim.level.index] ?? null;
          const priorSplits = getStageSplitRecord(splitStore, sim.level.index);
          const splitComparison = evaluateSplitComparison(
            sim.splitTimes,
            sim.splitNodes,
            priorSplits,
            sim.totalAlembics
          );
          const segmentBreakdown = buildSegmentTimerBreakdown({
            elapsed: sim.elapsed,
            splitTimes: sim.splitTimes,
            splitNodes: sim.splitNodes,
            levelAlembics: sim.level.alembics,
            baselineRecord: priorSplits,
            totalAlembics: sim.totalAlembics,
            isPaused: false,
          });
          recordGhostSample(ghostRecorder, sim, true);
          const pacingChartData = buildRunPacingChartData({
            elapsed: sim.elapsed,
            runFrames: ghostRecorder.frames,
            pbGhost: activePbGhost,
            splitTimes: sim.splitTimes,
            baselineRecord: priorSplits,
            splitNodes: sim.splitNodes,
          });
          splitStore = commitRunSplits(splitStore, sim.level.index, sim.splitTimes, false);
          saveSplitStore(getSafeStorage(), splitStore);
          const baseSummary = buildRunSummary(sim, prevBest);
          const runScore = calculateRunScore(baseSummary);
          const nextProgress = recordAttemptScore(progress, runScore);
          progress = nextProgress;
          saveProgress(getSafeStorage(), nextProgress);
          void recordBackendAttemptScore(runScore);
          summary = {
            ...baseSummary,
            score: runScore,
            splitComparison,
            segmentBreakdown,
            pacingChartData,
          };
          syncBodyState('defeat');
        }
      }
    } else if (status === 'victory' || status === 'defeat') {
      particles.update(rawDt);
    }

    const aberrationMetrics = computeHeatChromaticAberration(
      sim.player.heat,
      sim.waterTime,
      status,
      Boolean(reducedMotionQuery?.matches)
    );
    applyHeatAberrationDom(aberrationRefs, aberrationMetrics);
    applyCrtPostProcessDom(
      crtRefs,
      canvas,
      computeCrtPostProcessMetrics(
        settings,
        sim.activePhase,
        sim.waterTime,
        Boolean(reducedMotionQuery?.matches)
      )
    );

    if (
      activePbGhost &&
      (status === 'playing' || status === 'paused' || status === 'victory' || status === 'defeat')
    ) {
      sampleGhostPoseAtTime(activePbGhost, sim.elapsed, replayGhostPose);
    } else {
      replayGhostPose.active = false;
    }

    renderScene(
      ctx,
      sim,
      particles,
      viewport,
      status === 'landing' || status === 'title',
      aberrationMetrics,
      Boolean(reducedMotionQuery?.matches),
      replayGhostPose
    );
    updateCursorFrame(rawDt);
    window.requestAnimationFrame(frame);
  };

  window.requestAnimationFrame(frame);
}
