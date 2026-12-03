import { useCallback, useEffect, useRef, useState } from "react";
import { CandidateLandingOverlay } from "./components/CandidateLandingOverlay.jsx";
import {
  applyCoolDownHudDom,
  formatTime,
  GameHud
} from "./components/GameHud.jsx";
import {
  applyHeatAberrationDom,
  HeatAberrationOverlay
} from "./components/HeatAberrationOverlay.jsx";
import { applyCursorDom, PhaseCursor } from "./components/PhaseCursor.jsx";
import { ProfileSetupOverlay } from "./components/ProfileSetupOverlay.jsx";
import { StageSelectOverlay } from "./components/StageSelectOverlay.jsx";
import { StatusModal } from "./components/StatusModal.jsx";
import { TitleOverlay } from "./components/TitleOverlay.jsx";
import { SoundEngine } from "./game/audio.js";
import {
  fetchBackendProfile,
  fetchBackendProgress,
  mergeProgressStates,
  pushBackendProfile,
  pushBackendProgress,
  recordBackendStageCleared
} from "./game/api.js";
import { computeHeatChromaticAberration } from "./game/chromaticAberration.js";
import { computeCoolingRateMetrics } from "./game/coolingRate.js";
import {
  createCursorState,
  resolveCursorPhase,
  stepCursorState
} from "./game/cursorState.js";
import {
  createPhaseRingSpring,
  stepPhaseRingSpring
} from "./game/hudSpring.js";
import { LEVELS } from "./game/levels.js";
import { ParticlePool } from "./game/particles.js";
import {
  buildHudSnapshot,
  buildRunSummary,
  createIdleInput,
  createSimulationState,
  stepSimulation
} from "./game/physics.js";
import {
  loadCandidateProfile,
  saveCandidateProfile
} from "./game/profile.js";
import {
  getAllTimeBestTotal,
  getHighestUnlockedStage,
  getSafeStorage,
  isStageUnlocked,
  loadProgress,
  recordStageCleared,
  saveProgress
} from "./game/progression.js";
import {
  computeViewportTransform,
  renderScene,
  spawnAmbientParticles
} from "./game/renderer.js";
import {
  PHASE_PALETTE,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from "./game/types.js";
function mapBodyDatasetState(status) {
  if (status === "victory" || status === "defeat") return "gameover";
  return status;
}
function getHeatBand(heat, inCooling, inSteamJet) {
  if (inSteamJet) return "scalding";
  if (inCooling) return "cooling";
  if (heat >= 80) return "critical";
  if (heat >= 50) return "warm";
  return "stable";
}
function getInitialLaunchParams() {
  if (typeof window === "undefined") {
    return { autostart: false, requestedStage: null };
  }
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get("autostart") === "1";
  const rawLevel = params.get("level");
  if (rawLevel !== null) {
    const lvlParam = Number(rawLevel);
    if (Number.isInteger(lvlParam) && lvlParam >= 1 && lvlParam <= LEVELS.length) {
      return { autostart, requestedStage: lvlParam - 1 };
    }
  }
  return { autostart, requestedStage: null };
}
function App() {
  const initialSetup = useRef(null);
  if (!initialSetup.current) {
    const launch2 = getInitialLaunchParams();
    const storage = getSafeStorage();
    const loadedProgress = loadProgress(storage, LEVELS.length);
    const loadedProfile = loadCandidateProfile(storage);
    const highestUnlocked = getHighestUnlockedStage(loadedProgress.clearedStages, LEVELS.length);
    let initialStage = highestUnlocked;
    if (launch2.requestedStage !== null) {
      if (launch2.autostart || isStageUnlocked(launch2.requestedStage, loadedProgress.clearedStages, LEVELS.length)) {
        initialStage = launch2.requestedStage;
      }
    }
    initialSetup.current = {
      autostart: launch2.autostart,
      progress: loadedProgress,
      profile: loadedProfile,
      initialStage
    };
  }
  const launch = initialSetup.current;
  const [status, setStatus] = useState(launch.autostart ? "playing" : "landing");
  const [candidateProfile, setCandidateProfile] = useState(launch.profile);
  const [profileMode, setProfileMode] = useState("create");
  const profileReturnRef = useRef("landing");
  const [selectedStage, setSelectedStage] = useState(launch.initialStage);
  const [progress, setProgress] = useState(launch.progress);
  const [muted, setMuted] = useState(false);
  const [summary, setSummary] = useState(null);
  const [hud, setHud] = useState(
    () => buildHudSnapshot(createSimulationState(LEVELS[launch.initialStage]))
  );
  const highestUnlockedStage = getHighestUnlockedStage(progress.clearedStages, LEVELS.length);
  const allTimeBest = getAllTimeBestTotal(progress, LEVELS.length);
  const mountRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef(createSimulationState(LEVELS[launch.initialStage]));
  const particlesRef = useRef(new ParticlePool());
  const soundRef = useRef(new SoundEngine());
  const statusRef = useRef(launch.autostart ? "playing" : "landing");
  const stageRef = useRef(launch.initialStage);
  const progressRef = useRef(launch.progress);
  const viewportRef = useRef(computeViewportTransform(WORLD_WIDTH, WORLD_HEIGHT));
  const heatFillRef = useRef(null);
  const ghostHeatRef = useRef(null);
  const heatValueRef = useRef(null);
  const phaseArcRef = useRef(null);
  const phaseRingWrapRef = useRef(null);
  const ventFillRef = useRef(null);
  const timerRef = useRef(null);
  const coolDownWrapRef = useRef(null);
  const coolDownPulseRef = useRef(null);
  const coolDownChevron0Ref = useRef(null);
  const coolDownChevron1Ref = useRef(null);
  const coolDownChevron2Ref = useRef(null);
  const coolDownRateRef = useRef(null);
  const phaseSpringRef = useRef(createPhaseRingSpring(1));
  const coolDownRefs = {
    wrapRef: coolDownWrapRef,
    pulseRef: coolDownPulseRef,
    chevron0Ref: coolDownChevron0Ref,
    chevron1Ref: coolDownChevron1Ref,
    chevron2Ref: coolDownChevron2Ref,
    rateRef: coolDownRateRef
  };
  const liveRefs = {
    heatFillRef,
    ghostHeatRef,
    heatValueRef,
    phaseArcRef,
    phaseRingWrapRef,
    ventFillRef,
    timerRef,
    coolDown: coolDownRefs
  };
  const aberrationRootRef = useRef(null);
  const aberrationRedRef = useRef(null);
  const aberrationCyanRef = useRef(null);
  const aberrationPrismRef = useRef(null);
  const aberrationRefs = {
    rootRef: aberrationRootRef,
    redLayerRef: aberrationRedRef,
    cyanLayerRef: aberrationCyanRef,
    prismFrameRef: aberrationPrismRef
  };
  const cursorRootRef = useRef(null);
  const cursorRingWrapRef = useRef(null);
  const cursorRingSpinRef = useRef(null);
  const cursorInnerRingRef = useRef(null);
  const cursorGlowRef = useRef(null);
  const cursorTicksRef = useRef(null);
  const cursorCoreWrapRef = useRef(null);
  const cursorCoreShapeRef = useRef(null);
  const cursorPhaseBadgeRef = useRef(null);
  const cursorRefs = {
    rootRef: cursorRootRef,
    ringWrapRef: cursorRingWrapRef,
    ringSpinRef: cursorRingSpinRef,
    innerRingRef: cursorInnerRingRef,
    glowRef: cursorGlowRef,
    ticksRef: cursorTicksRef,
    coreWrapRef: cursorCoreWrapRef,
    coreShapeRef: cursorCoreShapeRef,
    phaseBadgeRef: cursorPhaseBadgeRef
  };
  const cursorStateRef = useRef(
    createCursorState(LEVELS[launch.initialStage].startingPhase)
  );
  const cursorTargetRef = useRef({
    x: -100,
    y: -100,
    visible: false,
    hoveringInteractive: false,
    overTextInput: false
  });
  const candidateAffinityRef = useRef(launch.profile?.affinityPhase ?? null);
  candidateAffinityRef.current = candidateProfile?.affinityPhase ?? null;
  const keysHeldRef = useRef(/* @__PURE__ */ new Set());
  const mouseLeftHeldRef = useRef(false);
  const jumpJustPressedRef = useRef(false);
  const ventJustPressedRef = useRef(false);
  const mouseWorldRef = useRef({
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    active: false
  });
  const lastDiscreteKeyRef = useRef("");
  const clearHeldInputs = useCallback(() => {
    keysHeldRef.current.clear();
    mouseLeftHeldRef.current = false;
    jumpJustPressedRef.current = false;
    ventJustPressedRef.current = false;
  }, []);
  const syncBodyState = useCallback((next) => {
    statusRef.current = next;
    document.body.dataset.state = mapBodyDatasetState(next);
    setStatus(next);
  }, []);
  const resetStage = useCallback(
    (stageIdx, nextStatus) => {
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, stageIdx));
      stageRef.current = clamped;
      setSelectedStage(clamped);
      const nextSim = createSimulationState(LEVELS[clamped]);
      simRef.current = nextSim;
      phaseSpringRef.current = createPhaseRingSpring(1);
      particlesRef.current.clear();
      soundRef.current.silenceLoops();
      clearHeldInputs();
      setSummary(null);
      const snap = buildHudSnapshot(nextSim);
      lastDiscreteKeyRef.current = "";
      setHud(snap);
      syncBodyState(nextStatus);
      if (nextStatus === "playing") {
        soundRef.current.unlock();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        canvasRef.current?.focus();
      }
    },
    [clearHeldInputs, syncBodyState]
  );
  const handleOpenProfileSetup = useCallback(() => {
    soundRef.current.unlock();
    soundRef.current.silenceLoops();
    clearHeldInputs();
    setProfileMode("create");
    profileReturnRef.current = "landing";
    syncBodyState("profile-setup");
  }, [clearHeldInputs, syncBodyState]);
  const handleOpenProfileEdit = useCallback(
    (returnTo) => {
      soundRef.current.unlock();
      soundRef.current.silenceLoops();
      clearHeldInputs();
      setProfileMode("edit");
      profileReturnRef.current = returnTo;
      syncBodyState("profile-setup");
    },
    [clearHeldInputs, syncBodyState]
  );
  const handleBackFromProfile = useCallback(() => {
    soundRef.current.silenceLoops();
    clearHeldInputs();
    syncBodyState(profileReturnRef.current);
  }, [clearHeldInputs, syncBodyState]);
  const handleCompleteProfile = useCallback(
    (profile) => {
      saveCandidateProfile(getSafeStorage(), profile);
      void pushBackendProfile(profile);
      setCandidateProfile(profile);
      clearHeldInputs();
      syncBodyState("title");
    },
    [clearHeldInputs, syncBodyState]
  );
  const handleContinueCandidate = useCallback(() => {
    soundRef.current.unlock();
    clearHeldInputs();
    syncBodyState("title");
  }, [clearHeldInputs, syncBodyState]);
  const handleOpenStageSelect = useCallback(() => {
    soundRef.current.unlock();
    soundRef.current.silenceLoops();
    clearHeldInputs();
    syncBodyState("stages");
  }, [clearHeldInputs, syncBodyState]);
  const handleBackToTitle = useCallback(() => {
    soundRef.current.silenceLoops();
    clearHeldInputs();
    syncBodyState("title");
  }, [clearHeldInputs, syncBodyState]);
  const handleLaunchStage = useCallback(
    (stageIdx) => {
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, stageIdx));
      if (!isStageUnlocked(clamped, progressRef.current.clearedStages, LEVELS.length)) {
        return;
      }
      resetStage(clamped, "playing");
    },
    [resetStage]
  );
  const handlePauseToggle = useCallback(() => {
    if (statusRef.current === "playing") {
      soundRef.current.silenceLoops();
      clearHeldInputs();
      syncBodyState("paused");
    } else if (statusRef.current === "paused") {
      clearHeldInputs();
      syncBodyState("playing");
      canvasRef.current?.focus();
    }
  }, [clearHeldInputs, syncBodyState]);
  const handleRestart = useCallback(() => {
    resetStage(stageRef.current, "playing");
  }, [resetStage]);
  const handleNextStage = useCallback(() => {
    const nextIdx = Math.min(LEVELS.length - 1, stageRef.current + 1);
    if (!isStageUnlocked(nextIdx, progressRef.current.clearedStages, LEVELS.length)) {
      return;
    }
    resetStage(nextIdx, "playing");
  }, [resetStage]);
  const handleReturnToStages = useCallback(() => {
    const unlocked = getHighestUnlockedStage(progressRef.current.clearedStages, LEVELS.length);
    const nextTarget = statusRef.current === "victory" ? Math.min(unlocked, stageRef.current + 1) : isStageUnlocked(stageRef.current, progressRef.current.clearedStages, LEVELS.length) ? stageRef.current : unlocked;
    resetStage(nextTarget, "stages");
  }, [resetStage]);
  const handleToggleMute = useCallback(() => {
    const nextMuted = soundRef.current.toggleMute();
    setMuted(nextMuted);
  }, []);
  const handlersRef = useRef({
    handleBackFromProfile,
    handleOpenStageSelect,
    handleBackToTitle,
    handlePauseToggle,
    handleRestart,
    handleToggleMute,
    clearHeldInputs,
    syncBodyState
  });
  handlersRef.current = {
    handleBackFromProfile,
    handleOpenStageSelect,
    handleBackToTitle,
    handlePauseToggle,
    handleRestart,
    handleToggleMute,
    clearHeldInputs,
    syncBodyState
  };
  useEffect(() => {
    document.body.dataset.state = mapBodyDatasetState(statusRef.current);
    let cancelled = false;
    const syncFromBackend = async () => {
      const storage = getSafeStorage();
      const [remoteProfile, remoteProgress] = await Promise.all([
        fetchBackendProfile(),
        fetchBackendProgress()
      ]);
      if (cancelled) return;
      if (remoteProfile) {
        saveCandidateProfile(storage, remoteProfile);
        setCandidateProfile(remoteProfile);
      } else if (launch.profile) {
        void pushBackendProfile(launch.profile);
      }
      if (remoteProgress) {
        const merged = mergeProgressStates(progressRef.current, remoteProgress);
        progressRef.current = merged;
        saveProgress(storage, merged);
        setProgress(merged);
        if (merged.clearedStages.length > remoteProgress.clearedStages.length || Object.keys(merged.bestTimes).some(
          (k) => merged.bestTimes[Number(k)] !== remoteProgress.bestTimes[Number(k)]
        )) {
          void pushBackendProgress(merged);
        }
      }
    };
    void syncFromBackend();
    return () => {
      cancelled = true;
    };
  }, [launch.profile]);
  useEffect(() => {
    const mount = mountRef.current;
    const canvas = canvasRef.current;
    if (!mount || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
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
      viewportRef.current = computeViewportTransform(w, h);
    };
    updateCanvasSize();
    const resizeObserver = new ResizeObserver(updateCanvasSize);
    resizeObserver.observe(mount);
    const screenToWorld = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const vp = viewportRef.current;
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      return {
        x: (localX - vp.offsetX) / vp.scale,
        y: (localY - vp.offsetY) / vp.scale
      };
    };
    const onKeyDown = (e) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
        return;
      }
      const code = e.code;
      if (statusRef.current === "landing") {
        return;
      }
      if (statusRef.current === "profile-setup") {
        if (code === "Escape" && !e.repeat) {
          handlersRef.current.handleBackFromProfile();
        }
        return;
      }
      if (code === "Space" || code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") {
        e.preventDefault();
      }
      if (statusRef.current === "title") {
        if ((code === "Enter" || code === "Space") && !e.repeat) {
          handlersRef.current.handleOpenStageSelect();
        }
        return;
      }
      if (statusRef.current === "stages") {
        if (code === "Escape" && !e.repeat) {
          handlersRef.current.handleBackToTitle();
        }
        return;
      }
      if (code === "KeyM" && !e.repeat) {
        handlersRef.current.handleToggleMute();
        return;
      }
      if ((code === "Escape" || code === "KeyP") && !e.repeat) {
        if (statusRef.current === "playing" || statusRef.current === "paused") {
          handlersRef.current.handlePauseToggle();
        }
        return;
      }
      if (code === "KeyR" && !e.repeat) {
        handlersRef.current.handleRestart();
        return;
      }
      if (statusRef.current !== "playing") return;
      const wasHeld = keysHeldRef.current.has(code);
      keysHeldRef.current.add(code);
      if (!wasHeld && (code === "Space" || code === "KeyW" || code === "ArrowUp")) {
        jumpJustPressedRef.current = true;
      }
      if (!wasHeld && code === "KeyQ") {
        ventJustPressedRef.current = true;
      }
    };
    const onKeyUp = (e) => {
      keysHeldRef.current.delete(e.code);
    };
    const onMouseMove = (e) => {
      const pt = screenToWorld(e.clientX, e.clientY);
      mouseWorldRef.current.x = pt.x;
      mouseWorldRef.current.y = pt.y;
      mouseWorldRef.current.active = true;
    };
    const onMouseDown = (e) => {
      if (statusRef.current !== "playing") return;
      const pt = screenToWorld(e.clientX, e.clientY);
      mouseWorldRef.current.x = pt.x;
      mouseWorldRef.current.y = pt.y;
      mouseWorldRef.current.active = true;
      if (e.button === 0) {
        soundRef.current.unlock();
        mouseLeftHeldRef.current = true;
      } else if (e.button === 2) {
        e.preventDefault();
        soundRef.current.unlock();
        ventJustPressedRef.current = true;
      }
    };
    const onMouseUp = (e) => {
      if (e.button === 0) {
        mouseLeftHeldRef.current = false;
      }
    };
    const onContextMenu = (e) => {
      if (statusRef.current === "playing") {
        e.preventDefault();
      }
    };
    const updatePointerCursorTarget = (clientX, clientY, target) => {
      const el = target instanceof Element ? target : null;
      cursorTargetRef.current.x = clientX;
      cursorTargetRef.current.y = clientY;
      cursorTargetRef.current.visible = true;
      cursorTargetRef.current.overTextInput = Boolean(el?.closest("input, textarea, select"));
      cursorTargetRef.current.hoveringInteractive = Boolean(
        el?.closest('button, a, [role="button"]')
      );
    };
    const onPointerMove = (e) => {
      if (e.pointerType === "touch") {
        cursorTargetRef.current.visible = false;
        return;
      }
      updatePointerCursorTarget(e.clientX, e.clientY, e.target);
    };
    const onPointerDown = (e) => {
      if (e.pointerType === "touch") {
        cursorTargetRef.current.visible = false;
        return;
      }
      updatePointerCursorTarget(e.clientX, e.clientY, e.target);
    };
    const onDocumentMouseLeave = () => {
      cursorTargetRef.current.visible = false;
    };
    const onFocusLoss = () => {
      handlersRef.current.clearHeldInputs();
      soundRef.current.silenceLoops();
      cursorTargetRef.current.visible = false;
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        handlersRef.current.clearHeldInputs();
        soundRef.current.silenceLoops();
        cursorTargetRef.current.visible = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onFocusLoss);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onDocumentMouseLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onContextMenu);
    const emitParticlesForEvents = (events) => {
      const pool = particlesRef.current;
      for (const ev of events) {
        const x = ev.x ?? WORLD_WIDTH / 2;
        const y = ev.y ?? WORLD_HEIGHT / 2;
        if (ev.kind === "jump") {
          pool.burst("steam", x, y, 5, 25, 85, "#D7E7ED", 2, 4, 0.18, 0.34);
        } else if (ev.kind === "land") {
          pool.burst("steam", x, y, 5, 30, 95, "#C4B395", 2, 4, 0.16, 0.3);
        } else if (ev.kind === "vent") {
          pool.burst("steam", x, y, 16, 65, 195, "#C7F8FF", 3.5, 6.5, 0.28, 0.55);
        } else if (ev.kind === "elixir_isolated") {
          const phase = ev.phase ?? "cyan";
          const pal = PHASE_PALETTE[phase];
          const sim = simRef.current;
          const px = ev.playerX ?? sim.player.x + sim.player.w / 2;
          const py = ev.playerY ?? sim.player.y + sim.player.h / 2;
          pool.burst("elixir", x, y, 22, 60, 200, pal.bright, 3, 5.5, 0.42, 0.8);
          pool.emitElixirBurst(px, py, phase);
        } else if (ev.kind === "phase_switch") {
          const sim = simRef.current;
          const phase = ev.phase ?? sim.activePhase;
          const px = ev.playerX ?? sim.player.x + sim.player.w / 2;
          const py = ev.playerY ?? sim.player.y + sim.player.h / 2;
          pool.emitPhaseRipple(px, py, phase, "phase_switch");
        } else if (ev.kind === "barrier_pass") {
          const sim = simRef.current;
          const phase = ev.phase ?? sim.activePhase;
          const pal = PHASE_PALETTE[phase];
          pool.emitPhaseRipple(x, y, phase, "barrier_pass");
          pool.burst("elixir", x, y, 8, 45, 130, pal.bright, 2, 4, 0.24, 0.45);
        } else if (ev.kind === "barrier_scorch") {
          const pal = PHASE_PALETTE[ev.phase ?? "red"];
          pool.burst("spark", x, y, 14, 70, 220, pal.bright, 2.5, 5, 0.22, 0.48);
        } else if (ev.kind === "floodgate_slam") {
          pool.burst("silt", x, y, 16, 60, 190, "#A67D42", 3, 6, 0.25, 0.52);
        } else if (ev.kind === "steam_erupt") {
          pool.burst("steam", x, y - 10, 10, 45, 135, "#FFB778", 3, 6, 0.28, 0.52);
        } else if (ev.kind === "player_hurt") {
          pool.burst("spark", x, y, 18, 90, 250, "#FF8B7A", 3, 5.5, 0.28, 0.55);
        } else if (ev.kind === "overheat") {
          pool.burst("spark", x, y, 28, 110, 310, "#FF5C4D", 3.5, 7, 0.4, 0.8);
          pool.burst("steam", x, y, 16, 60, 170, "#FFD4A3", 4, 8, 0.45, 0.85);
        } else if (ev.kind === "victory") {
          const sim = simRef.current;
          const pulsePalette = pool.emitPurificationPulse(
            sim.level.collectorArch.x,
            sim.level.collectorArch.y,
            sim.level.difficulty,
            sim.level.phaseDuration
          );
          pool.burst("purification", x, y, 22, 75, 230, pulsePalette.bright, 3, 6, 0.55, 1);
        }
      }
    };
    let lastHeatPct = -1;
    let lastGhostPct = -1;
    let lastVentStep = -1;
    let lastTimerStr = "";
    const phaseRingCircumference = 2 * Math.PI * 17;
    const reducedMotionQuery = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const updateLiveHudDom = (sim, dt) => {
      const heatPct = Math.round(Math.max(0, Math.min(100, sim.player.heat)));
      if (heatPct !== lastHeatPct) {
        lastHeatPct = heatPct;
        if (heatFillRef.current) {
          heatFillRef.current.style.transform = `scaleX(${heatPct / 100})`;
        }
        if (heatValueRef.current) {
          heatValueRef.current.textContent = `${heatPct}%`;
        }
      }
      const ghostPct = Math.round(Math.max(0, Math.min(100, sim.player.ghostHeat)));
      if (ghostPct !== lastGhostPct) {
        lastGhostPct = ghostPct;
        if (ghostHeatRef.current) {
          ghostHeatRef.current.style.transform = `scaleX(${ghostPct / 100})`;
        }
      }
      const progress2 = Math.min(1, sim.phaseTimer / sim.level.phaseDuration);
      const ringOut = stepPhaseRingSpring(
        phaseSpringRef.current,
        progress2,
        sim.phaseWarning,
        dt,
        phaseRingCircumference,
        Boolean(reducedMotionQuery?.matches)
      );
      if (phaseArcRef.current) {
        phaseArcRef.current.style.strokeDashoffset = ringOut.dashOffset.toFixed(2);
        phaseArcRef.current.style.strokeWidth = ringOut.strokeWidth.toFixed(2);
      }
      if (phaseRingWrapRef.current) {
        phaseRingWrapRef.current.style.transform = `scale(${ringOut.scale.toFixed(4)})`;
      }
      const ready = Math.max(
        0,
        Math.min(1, 1 - sim.player.ventCooldown / sim.player.ventMaxCooldown)
      );
      const ventStep = Math.round(ready * 50);
      if (ventStep !== lastVentStep) {
        lastVentStep = ventStep;
        if (ventFillRef.current) {
          ventFillRef.current.style.transform = `scaleX(${ventStep / 50})`;
        }
      }
      const timerStr = formatTime(sim.elapsed);
      if (timerStr !== lastTimerStr) {
        lastTimerStr = timerStr;
        if (timerRef.current) {
          timerRef.current.textContent = timerStr;
        }
      }
      applyCoolDownHudDom(
        coolDownRefs,
        computeCoolingRateMetrics({
          heat: sim.player.heat,
          condenseHeld: sim.player.condensing,
          inCoolingCascade: sim.player.inCoolingCascade,
          inSteamJet: sim.player.inSteamJet,
          timeSeconds: sim.waterTime,
          reducedMotion: Boolean(reducedMotionQuery?.matches)
        })
      );
    };
    let rafId = 0;
    let lastTime = performance.now();
    const updateCursorFrame = (dt, curStatus, sim) => {
      const cursorPhase = resolveCursorPhase(
        curStatus,
        sim.activePhase,
        candidateAffinityRef.current
      );
      const isCondensing = curStatus === "playing" && sim.player.condensing && sim.outcome === "none";
      const isLockedOn = isCondensing && sim.player.condenseTargetId !== null;
      const metrics = stepCursorState(
        cursorStateRef.current,
        {
          x: cursorTargetRef.current.x,
          y: cursorTargetRef.current.y,
          visible: cursorTargetRef.current.visible,
          hoveringInteractive: cursorTargetRef.current.hoveringInteractive,
          overTextInput: cursorTargetRef.current.overTextInput,
          phase: cursorPhase,
          condensing: isCondensing,
          lockedOn: isLockedOn
        },
        dt,
        Boolean(reducedMotionQuery?.matches)
      );
      applyCursorDom(cursorRefs, metrics);
    };
    const frame = (now) => {
      const rawDt = Math.min((now - lastTime) / 1e3, 0.05);
      lastTime = now;
      const sim = simRef.current;
      const curStatus = statusRef.current;
      if (curStatus === "landing" || curStatus === "title") {
        stepSimulation(sim, createIdleInput(), rawDt, true);
        spawnAmbientParticles(sim, particlesRef.current, rawDt);
        particlesRef.current.update(rawDt);
        soundRef.current.updateCondenseHum(false, 0, true);
      } else if (curStatus === "profile-setup" || curStatus === "stages") {
        soundRef.current.updateCondenseHum(false, 0, true);
        applyHeatAberrationDom(
          aberrationRefs,
          computeHeatChromaticAberration(0, sim.waterTime, curStatus, Boolean(reducedMotionQuery?.matches))
        );
        updateCursorFrame(rawDt, curStatus, sim);
        rafId = window.requestAnimationFrame(frame);
        return;
      } else if (curStatus === "playing") {
        const keys = keysHeldRef.current;
        const input = {
          left: keys.has("KeyA") || keys.has("ArrowLeft"),
          right: keys.has("KeyD") || keys.has("ArrowRight"),
          jumpHeld: keys.has("Space") || keys.has("KeyW") || keys.has("ArrowUp"),
          jumpJustPressed: jumpJustPressedRef.current,
          condenseHeld: mouseLeftHeldRef.current || keys.has("KeyE") || keys.has("KeyJ") || keys.has("ShiftLeft") || keys.has("ShiftRight"),
          ventJustPressed: ventJustPressedRef.current,
          mouseWorldX: mouseWorldRef.current.x,
          mouseWorldY: mouseWorldRef.current.y,
          mouseActive: mouseWorldRef.current.active
        };
        jumpJustPressedRef.current = false;
        ventJustPressedRef.current = false;
        const events = stepSimulation(sim, input, rawDt, false);
        emitParticlesForEvents(events);
        soundRef.current.playEvents(events);
        const activeNode = sim.alembics.find((a) => a.id === sim.player.condenseTargetId);
        soundRef.current.updateCondenseHum(
          Boolean(activeNode && sim.outcome === "none"),
          activeNode ? activeNode.purity / 100 : 0,
          Boolean(activeNode?.inPhaseMatch)
        );
        spawnAmbientParticles(sim, particlesRef.current, rawDt);
        particlesRef.current.update(rawDt);
        updateLiveHudDom(sim, rawDt);
        const discreteKey = [
          sim.level.index,
          sim.player.integrity,
          sim.isolatedCount,
          sim.activePhase,
          sim.phaseWarning ? 1 : 0,
          sim.player.condensing ? 1 : 0,
          getHeatBand(sim.player.heat, sim.player.inCoolingCascade, sim.player.inSteamJet)
        ].join("|");
        if (discreteKey !== lastDiscreteKeyRef.current) {
          lastDiscreteKeyRef.current = discreteKey;
          setHud(buildHudSnapshot(sim));
        }
        if (sim.outcome !== "none" && sim.outcomeCommitted) {
          soundRef.current.silenceLoops();
          handlersRef.current.clearHeldInputs();
          if (sim.outcome === "victory") {
            const nextProgress = recordStageCleared(
              progressRef.current,
              sim.level.index,
              sim.elapsed,
              LEVELS.length
            );
            progressRef.current = nextProgress;
            saveProgress(getSafeStorage(), nextProgress);
            void recordBackendStageCleared(sim.level.index, sim.elapsed);
            setProgress(nextProgress);
            const nextBest = nextProgress.bestTimes[sim.level.index] ?? sim.elapsed;
            setSummary(buildRunSummary(sim, nextBest));
            handlersRef.current.syncBodyState("victory");
          } else {
            const prevBest = progressRef.current.bestTimes[sim.level.index] ?? null;
            setSummary(buildRunSummary(sim, prevBest));
            handlersRef.current.syncBodyState("defeat");
          }
        }
      } else if (curStatus === "victory" || curStatus === "defeat") {
        particlesRef.current.update(rawDt);
      }
      const aberrationMetrics = computeHeatChromaticAberration(
        sim.player.heat,
        sim.waterTime,
        curStatus,
        Boolean(reducedMotionQuery?.matches)
      );
      applyHeatAberrationDom(aberrationRefs, aberrationMetrics);
      renderScene(
        ctx,
        sim,
        particlesRef.current,
        viewportRef.current,
        curStatus === "landing" || curStatus === "title",
        aberrationMetrics,
        Boolean(reducedMotionQuery?.matches)
      );
      updateCursorFrame(rawDt, curStatus, sim);
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onFocusLoss);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onDocumentMouseLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
      soundRef.current.silenceLoops();
    };
  }, []);
  return <main className="custom-cursor-surface relative w-screen h-screen overflow-hidden bg-[#0e151b]">
      {
    /* Isolated Canvas Mount Sibling (never re-mounted on HUD updates) */
  }
      <div ref={mountRef} className="fixed inset-0 w-full h-full">
        <canvas
    ref={canvasRef}
    tabIndex={0}
    data-testid="game-canvas"
    aria-label="Delta Alembic aqueduct platformer arena"
    className="block w-full h-full outline-none cursor-crosshair"
  />
      </div>

      {
    /* First Page: New Candidate Entry */
  }
      {status === "landing" && <CandidateLandingOverlay
    existingProfile={candidateProfile}
    onNewCandidate={handleOpenProfileSetup}
    onContinueCandidate={handleContinueCandidate}
    onEditCandidate={() => handleOpenProfileEdit("landing")}
  />}

      {
    /* Profile Setup / Edit Page: Candidate Details & Nickname */
  }
      {status === "profile-setup" && <ProfileSetupOverlay
    key={`${profileMode}-${candidateProfile?.createdAt ?? "new"}`}
    mode={profileMode}
    initialProfile={profileMode === "edit" ? candidateProfile : null}
    onComplete={handleCompleteProfile}
    onBack={handleBackFromProfile}
  />}

      {
    /* Game Start Page: Game Name + Start Button + All-Time Best Record */
  }
      {status === "title" && <TitleOverlay
    candidateProfile={candidateProfile}
    allTimeBest={allTimeBest}
    clearedCount={progress.clearedStages.length}
    totalStages={LEVELS.length}
    onStart={handleOpenStageSelect}
    onEditProfile={() => handleOpenProfileEdit("title")}
  />}

      {
    /* Stage Select Page: All 10 Stages with Sequential Unlock State */
  }
      {status === "stages" && <StageSelectOverlay
    clearedStages={progress.clearedStages}
    bestTimes={progress.bestTimes}
    highestUnlockedStage={highestUnlockedStage}
    allTimeBest={allTimeBest}
    onLaunchStage={handleLaunchStage}
    onBack={handleBackToTitle}
  />}

      {
    /* World-Matched Playing HUD */
  }
      {(status === "playing" || status === "paused" || status === "victory" || status === "defeat") && <GameHud
    hud={hud}
    liveRefs={liveRefs}
    muted={muted}
    onToggleMute={handleToggleMute}
    onPause={handlePauseToggle}
    onRestart={handleRestart}
  />}

      {
    /* Focused Single Status Modal for Pause / Victory / Defeat */
  }
      <StatusModal
    status={status}
    summary={summary}
    currentStage={selectedStage}
    onResume={handlePauseToggle}
    onRestart={handleRestart}
    onNextStage={handleNextStage}
    onTitle={handleReturnToStages}
  />

      {
    /* Subtle Screen-Edge Chromatic Aberration Warning (>90% Flask Heat) */
  }
      <HeatAberrationOverlay refs={aberrationRefs} />

      {
    /* Phase-Reactive Animated Custom Cursor */
  }
      <PhaseCursor
    refs={cursorRefs}
    initialPhase={LEVELS[launch.initialStage].startingPhase}
  />
    </main>;
}
export {
  App as default
};
