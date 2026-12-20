import { computeHeatChromaticAberration } from "./chromaticAberration.js";
import { isBarrierOpen } from "./physics.js";
import {
  PHASE_PALETTE,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from "./types.js";
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
function computePhaseSwitchEnergy(sim) {
  const tempoEnergy = Math.max(0.2, Math.min(1, (6 - sim.level.phaseDuration) / 3.4));
  const barrierEnergy = Math.max(0.25, Math.min(1, sim.level.barriers.length / 4));
  const phaseWeight = sim.activePhase === "red" ? 1 : sim.activePhase === "amber" ? 0.72 : 0.48;
  const heatResonance = clamp01(sim.player.heat / 100);
  const condenseBoost = sim.player.condensing ? 0.15 : 0;
  return Math.max(
    0.15,
    Math.min(
      1,
      tempoEnergy * 0.42 + barrierEnergy * 0.28 + phaseWeight * 0.18 + heatResonance * 0.12 + condenseBoost
    )
  );
}
function computePhaseSwitchShake(sim, isTitleMode = false, reducedMotion = false) {
  if (isTitleMode || reducedMotion || sim.outcome !== "none" || sim.elapsed < sim.level.phaseDuration || sim.phaseTimer < 0) {
    return { active: false, energy: 0, amplitude: 0, duration: 0, x: 0, y: 0 };
  }
  const energy = computePhaseSwitchEnergy(sim);
  const duration = 0.18 + 0.08 * energy;
  if (sim.phaseTimer >= duration) {
    return { active: false, energy, amplitude: 0, duration, x: 0, y: 0 };
  }
  const progress = sim.phaseTimer / duration;
  const envelope = (1 - progress) * (1 - progress);
  const amplitude = 0.75 + energy * 2.25;
  const t = sim.phaseTimer;
  const x = amplitude * envelope * (0.78 * Math.cos(t * 82) + 0.22 * Math.sin(t * 131));
  const y = amplitude * envelope * (0.72 * Math.sin(t * 68 + 0.55) + 0.28 * Math.cos(t * 107)) * 0.85;
  return {
    active: true,
    energy,
    amplitude,
    duration,
    x,
    y
  };
}
function computeViewportTransform(canvasCssWidth, canvasCssHeight) {
  const safeW = Math.max(1, canvasCssWidth);
  const safeH = Math.max(1, canvasCssHeight);
  const scale = Math.min(safeW / WORLD_WIDTH, safeH / WORLD_HEIGHT);
  const offsetX = (safeW - WORLD_WIDTH * scale) / 2;
  const offsetY = (safeH - WORLD_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY, width: safeW, height: safeH };
}
const VANISH_X = WORLD_WIDTH * 0.5;
const VANISH_Y = 295;
function smoothstep01(v) {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}
function parseHexColor(hex) {
  if (typeof hex !== "string") return { r: 34, g: 181, b: 199 };
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return { r: 34, g: 181, b: 199 };
  const num = Number.parseInt(clean, 16);
  if (!Number.isFinite(num)) return { r: 34, g: 181, b: 199 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}
function lerpColorRGB(hexA, hexB, t) {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  const k = clamp01(t);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k)
  };
}
function rgbString(c, alpha = 1) {
  if (alpha >= 0.999) {
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(3)})`;
}
function computeSmoothPhaseColor(sim) {
  const activeKey = sim?.activePhase ?? "cyan";
  const activePal = PHASE_PALETTE[activeKey] ?? PHASE_PALETTE.cyan;
  const pt = sim?.phaseTransition;
  let fromPal = activePal;
  let toPal = activePal;
  let blend = 1;
  if (pt && pt.fromPhase && pt.toPhase && pt.progress < 1) {
    fromPal = PHASE_PALETTE[pt.fromPhase] ?? activePal;
    toPal = PHASE_PALETTE[pt.toPhase] ?? activePal;
    blend = smoothstep01(pt.progress);
  } else if (sim?.phaseWarning && sim?.nextPhase && PHASE_PALETTE[sim.nextPhase]) {
    const remaining = Math.max(0, (sim.level?.phaseDuration ?? 6) - (sim.phaseTimer ?? 0));
    if (remaining < 0.45) {
      toPal = PHASE_PALETTE[sim.nextPhase];
      blend = 0.22 * (1 - remaining / 0.45);
    }
  }
  const fillRgb = lerpColorRGB(fromPal.fill, toPal.fill, blend);
  const brightRgb = lerpColorRGB(fromPal.bright, toPal.bright, blend);
  const darkRgb = lerpColorRGB(fromPal.dark, toPal.dark, blend);
  return {
    fill: rgbString(fillRgb),
    bright: rgbString(brightRgb),
    dark: rgbString(darkRgb),
    fillRgb: `${fillRgb.r}, ${fillRgb.g}, ${fillRgb.b}`,
    brightRgb: `${brightRgb.r}, ${brightRgb.g}, ${brightRgb.b}`,
    r: fillRgb.r,
    g: fillRgb.g,
    b: fillRgb.b
  };
}
function computeEntityGroundShadow(entityX, entityW, entityBottomY, level, movingPlatforms = [], waterY = WORLD_HEIGHT) {
  const cx = entityX + entityW / 2;
  let bestSurfaceY = waterY;
  let onWater = true;
  const allPlats = level?.platforms ?? [];
  for (let i = 0; i < allPlats.length; i++) {
    const p = allPlats[i];
    if (cx >= p.x - 6 && cx <= p.x + p.w + 6 && p.y >= entityBottomY - 8 && p.y < bestSurfaceY) {
      bestSurfaceY = p.y;
      onWater = false;
    }
  }
  for (let i = 0; i < movingPlatforms.length; i++) {
    const mp = movingPlatforms[i];
    if (cx >= mp.x - 6 && cx <= mp.x + mp.w + 6 && mp.y >= entityBottomY - 8 && mp.y < bestSurfaceY) {
      bestSurfaceY = mp.y;
      onWater = false;
    }
  }
  const height = Math.max(0, bestSurfaceY - entityBottomY);
  if (height > 260) {
    return { active: false, surfaceY: bestSurfaceY, centerX: cx, radiusX: 0, radiusY: 0, alpha: 0, onWater };
  }
  const heightNorm = clamp01(1 - height / 260);
  const radiusX = Math.max(7, entityW * 0.56 * (0.48 + 0.52 * heightNorm));
  const radiusY = Math.max(2.2, 4.8 * (0.45 + 0.55 * heightNorm));
  const alpha = (onWater ? 0.26 : 0.46) * heightNorm * heightNorm;
  const lightShiftX = Math.min(18, height * 0.08);
  return {
    active: alpha > 0.02,
    surfaceY: bestSurfaceY,
    centerX: cx + lightShiftX,
    radiusX,
    radiusY,
    alpha,
    onWater
  };
}
let cachedLevelIndex = -1;
let cachedBackdropCanvas = null;
let cachedPlatformsCanvas = null;
function ensureStaticLayers(level) {
  if (typeof document === "undefined") {
    return { backdrop: null, platforms: null };
  }
  if (cachedBackdropCanvas && cachedPlatformsCanvas && cachedLevelIndex === level.index) {
    return { backdrop: cachedBackdropCanvas, platforms: cachedPlatformsCanvas };
  }
  const backdrop = document.createElement("canvas");
  backdrop.width = WORLD_WIDTH;
  backdrop.height = WORLD_HEIGHT;
  const bctx = backdrop.getContext("2d");
  if (!bctx) return { backdrop: null, platforms: null };
  const bgGrad = bctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bgGrad.addColorStop(0, "#0A1118");
  bgGrad.addColorStop(0.38, "#12202B");
  bgGrad.addColorStop(0.78, "#16262F");
  bgGrad.addColorStop(1, "#0D151B");
  bctx.fillStyle = bgGrad;
  bctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Subtle perspective depth radial light focused near upper chamber center
  const chamberGlow = bctx.createRadialGradient(VANISH_X, VANISH_Y - 40, 40, VANISH_X, VANISH_Y, 720);
  chamberGlow.addColorStop(0, "rgba(70, 122, 138, 0.14)");
  chamberGlow.addColorStop(0.55, "rgba(24, 46, 58, 0.07)");
  chamberGlow.addColorStop(1, "rgba(6, 10, 14, 0.45)");
  bctx.fillStyle = chamberGlow;
  bctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Far depth recessed colonnade gallery (aerial perspective layer)
  bctx.save();
  bctx.fillStyle = "#101B24";
  bctx.strokeStyle = "rgba(130, 168, 184, 0.09)";
  bctx.lineWidth = 1.2;
  const farSpan = 152;
  for (let i = 0; i <= 8; i++) {
    const fx = i * farSpan + 18;
    const perspPull = (VANISH_X - fx) * 0.06;
    const xPos = fx + perspPull;
    bctx.fillRect(xPos, 155, 20, 470);
    bctx.beginPath();
    bctx.arc(xPos + farSpan / 2, 232, farSpan / 2 - 12, Math.PI, 0);
    bctx.stroke();
  }
  bctx.restore();
  // Recessed perspective masonry side walls (left & right depth wings)
  bctx.save();
  const drawSideWing = (isLeft) => {
    const xOuter = isLeft ? 0 : WORLD_WIDTH;
    const xInner = isLeft ? 88 : WORLD_WIDTH - 88;
    const wingGrad = bctx.createLinearGradient(xOuter, 0, xInner, 0);
    wingGrad.addColorStop(0, "#0A1016");
    wingGrad.addColorStop(1, "#16242F");
    bctx.fillStyle = wingGrad;
    bctx.beginPath();
    bctx.moveTo(xOuter, 68);
    bctx.lineTo(xInner, 118);
    bctx.lineTo(xInner, 620);
    bctx.lineTo(xOuter, 690);
    bctx.closePath();
    bctx.fill();
    bctx.strokeStyle = "rgba(182, 164, 132, 0.14)";
    bctx.lineWidth = 1.2;
    for (let row = 0; row < 9; row++) {
      const t = row / 8;
      const yOuter = 80 + t * 580;
      const yInner = yOuter + (VANISH_Y - yOuter) * 0.14;
      bctx.beginPath();
      bctx.moveTo(xOuter, yOuter);
      bctx.lineTo(xInner, yInner);
      bctx.stroke();
    }
  };
  drawSideWing(true);
  drawSideWing(false);
  bctx.restore();
  // Main 3D-extruded stone arcade colonnade with perspective bevel returns
  bctx.save();
  const archSpan = 214;
  for (let i = -1; i <= 6; i++) {
    const ax = i * archSpan + 24;
    const pierCenter = ax + 17;
    const bevelDir = pierCenter < VANISH_X ? 1 : -1;
    const bevelW = Math.max(6, Math.min(13, Math.abs(VANISH_X - pierCenter) * 0.02));
    // Side 3D perspective return facing vanishing point
    bctx.fillStyle = "#101A22";
    bctx.fillRect(bevelDir > 0 ? ax + 34 : ax - bevelW, 124, bevelW, 550);
    // Front pier face with depth gradient
    const pierGrad = bctx.createLinearGradient(ax, 120, ax + 34, 120);
    pierGrad.addColorStop(0, "#1D2C38");
    pierGrad.addColorStop(0.65, "#17242E");
    pierGrad.addColorStop(1, "#121C25");
    bctx.fillStyle = pierGrad;
    bctx.fillRect(ax, 120, 34, 560);
    // Subtle sunlit pier edge highlight
    bctx.fillStyle = "rgba(218, 198, 160, 0.16)";
    bctx.fillRect(ax + 1, 124, 2, 540);
    // Pier capital stone cap
    bctx.fillStyle = "#263846";
    bctx.fillRect(ax - 4, 118, 42, 12);
    // Vaulted stone arch with 3D soffit rim
    bctx.fillStyle = "#16242F";
    bctx.strokeStyle = "rgba(218, 198, 160, 0.2)";
    bctx.lineWidth = 1.8;
    bctx.beginPath();
    bctx.moveTo(ax, 130);
    bctx.lineTo(ax + archSpan, 130);
    bctx.lineTo(ax + archSpan, 240);
    bctx.arc(ax + archSpan / 2 + 17, 240, archSpan / 2 - 17, 0, Math.PI, true);
    bctx.closePath();
    bctx.fill();
    bctx.stroke();
    // Recessed soffit depth arc
    bctx.strokeStyle = "rgba(8, 14, 19, 0.65)";
    bctx.lineWidth = 5;
    bctx.beginPath();
    bctx.arc(ax + archSpan / 2 + 17, 240, archSpan / 2 - 20, Math.PI * 1.03, Math.PI * 1.97);
    bctx.stroke();
  }
  bctx.restore();
  // Lower submerged aqueduct culvert arches (depth backdrop behind silt basin)
  bctx.save();
  bctx.fillStyle = "rgba(12, 19, 25, 0.58)";
  for (let cx = 64; cx < WORLD_WIDTH; cx += 192) {
    bctx.beginPath();
    bctx.arc(cx, 660, 56, Math.PI, 0);
    bctx.lineTo(cx + 56, WORLD_HEIGHT);
    bctx.lineTo(cx - 56, WORLD_HEIGHT);
    bctx.closePath();
    bctx.fill();
  }
  bctx.restore();
  // Vaulted perspective ceiling soffit & converging rafters
  bctx.fillStyle = "#131D26";
  bctx.fillRect(0, 0, WORLD_WIDTH, 74);
  bctx.save();
  bctx.strokeStyle = "rgba(182, 165, 134, 0.14)";
  bctx.lineWidth = 2;
  for (let x = 0; x <= WORLD_WIDTH; x += 128) {
    const topX = x + (VANISH_X - x) * 0.12;
    bctx.beginPath();
    bctx.moveTo(topX, 0);
    bctx.lineTo(x, 70);
    bctx.stroke();
  }
  bctx.restore();
  const beamGrad = bctx.createLinearGradient(0, 64, 0, 76);
  beamGrad.addColorStop(0, "#354654");
  beamGrad.addColorStop(0.55, "#23313D");
  beamGrad.addColorStop(1, "#0E161D");
  bctx.fillStyle = beamGrad;
  bctx.fillRect(0, 64, WORLD_WIDTH, 12);
  // Subtle corner ambient occlusion shadow around chamber frame
  const aoTop = bctx.createLinearGradient(0, 74, 0, 122);
  aoTop.addColorStop(0, "rgba(5, 9, 13, 0.55)");
  aoTop.addColorStop(1, "rgba(5, 9, 13, 0)");
  bctx.fillStyle = aoTop;
  bctx.fillRect(0, 74, WORLD_WIDTH, 48);
  const platforms = document.createElement("canvas");
  platforms.width = WORLD_WIDTH;
  platforms.height = WORLD_HEIGHT;
  const pctx = platforms.getContext("2d");
  if (pctx) {
    for (const plat of level.platforms) {
      drawPlatform(pctx, plat);
    }
  }
  cachedLevelIndex = level.index;
  cachedBackdropCanvas = backdrop;
  cachedPlatformsCanvas = platforms;
  return { backdrop, platforms };
}
function drawPhaseGlyph(ctx, phase, cx, cy, r, strokeColor, fillColor) {
  ctx.beginPath();
  if (phase === "red") {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy + r * 0.78);
    ctx.lineTo(cx - r * 0.92, cy + r * 0.78);
    ctx.closePath();
  } else if (phase === "amber") {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  }
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.stroke();
}
function spawnAmbientParticles(sim, particles, dt) {
  for (const node of sim.alembics) {
    const pal = PHASE_PALETTE[node.phase];
    const rate = node.activeCondense ? 24 : node.isolated ? 5 : 10;
    if (Math.random() < rate * dt) {
      const px = node.x + (Math.random() - 0.5) * 34;
      const py = node.baseY - 26 - Math.random() * 20;
      if (node.phase === sim.activePhase && typeof particles.emitPhaseVaporTrail === "function") {
        particles.emitPhaseVaporTrail(px, py, (Math.random() - 0.5) * 16, -24, sim.activePhase, 1, 10);
      } else {
        particles.spawn(
          "vapor",
          px,
          py,
          (Math.random() - 0.5) * 14,
          -48 - Math.random() * 44,
          0.9 + Math.random() * 0.5,
          3 + Math.random() * 3.5,
          node.isolated ? pal.bright : pal.fill
        );
      }
    }
    if (node.activeCondense && Math.random() < 30 * dt) {
      const p = sim.player;
      const startX = p.x + p.w / 2 + p.facing * 12;
      const startY = p.y + p.h * 0.44;
      particles.spawn(
        "condense_arc",
        startX + (Math.random() - 0.5) * 16,
        startY + (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 90,
        -60 + (Math.random() - 0.5) * 90,
        0.38,
        3.5,
        node.inPhaseMatch ? pal.bright : "#FFB169",
        node.x,
        node.baseY - 46
      );
    }
  }
  // Emit color-coded player vapor trail wisps synchronized with active phase frequency
  if (typeof particles.emitPhaseVaporTrail === "function") {
    const p = sim.player;
    const speed = Math.hypot(p.vx ?? 0, p.vy ?? 0);
    const trailRate = p.condensing ? 24 : !p.grounded ? 20 : speed > 35 ? 18 : 4;
    if (Math.random() < trailRate * dt) {
      const originX = p.x + p.w / 2 - p.facing * 8;
      const originY = p.y + p.h * 0.56;
      particles.emitPhaseVaporTrail(
        originX,
        originY,
        -(p.vx ?? 0) * 0.16,
        -(p.vy ?? 0) * 0.08,
        sim.activePhase,
        1,
        12
      );
    }
  }
  for (const c of sim.level.cascades) {
    if (Math.random() < 12 * dt) {
      particles.spawn(
        "cool_mist",
        c.x + Math.random() * c.w,
        c.y + Math.random() * 14,
        (Math.random() - 0.5) * 10,
        140 + Math.random() * 75,
        0.55 + Math.random() * 0.25,
        2.5 + Math.random() * 2,
        "#A6F4FF"
      );
    }
  }
  for (const lock of sim.floodgates) {
    if (lock.state === "telegraph" && Math.random() < 16 * dt) {
      particles.spawn(
        "silt",
        lock.x + Math.random() * lock.w,
        lock.y + (lock.kind === "vertical" ? 14 : Math.random() * lock.h),
        (Math.random() - 0.5) * 45,
        -25 + Math.random() * 35,
        0.42,
        3.2,
        "#C59B58"
      );
    } else if (lock.state === "surge" && Math.random() < 24 * dt) {
      const sx = lock.kind === "vertical" ? lock.x + Math.random() * lock.w : lock.x + lock.w * lock.extension;
      const sy = lock.kind === "vertical" ? lock.y + lock.h * lock.extension : lock.y + Math.random() * lock.h;
      particles.spawn(
        "silt",
        sx,
        sy,
        (Math.random() - 0.5) * 120,
        -60 - Math.random() * 65,
        0.48,
        3.8,
        "#9A723B"
      );
    }
  }
  for (const vent of sim.steamVents) {
    if (vent.state === "telegraph" && Math.random() < 14 * dt) {
      particles.spawn(
        "steam",
        vent.x + 6 + Math.random() * (vent.w - 12),
        vent.baseY - 4,
        (Math.random() - 0.5) * 18,
        -55 - Math.random() * 45,
        0.38,
        3,
        "#FFD08A"
      );
    } else if (vent.state === "erupt" && Math.random() < 34 * dt) {
      particles.spawn(
        "steam",
        vent.x + 5 + Math.random() * (vent.w - 10),
        vent.baseY - Math.random() * (vent.h * 0.45),
        (Math.random() - 0.5) * 26,
        -190 - Math.random() * 110,
        0.44,
        4 + Math.random() * 2.5,
        Math.random() < 0.45 ? "#FF9259" : "#FFEAD0"
      );
    }
  }
  if (sim.player.heat > 58 && Math.random() < (sim.player.heat - 52) * 0.42 * dt) {
    particles.spawn(
      "steam",
      sim.player.x + sim.player.w / 2 - sim.player.facing * 9,
      sim.player.y + 10,
      (Math.random() - 0.5) * 28,
      -42 - Math.random() * 35,
      0.45,
      3.5,
      sim.player.heat > 85 ? "#FF7961" : "#FFE0A3"
    );
    if (Math.random() < 0.45) {
      particles.spawn(
        "smoke",
        sim.player.x + sim.player.w / 2 - sim.player.facing * 10,
        sim.player.y + 6,
        (Math.random() - 0.5) * 18,
        -22 - Math.random() * 20,
        0.95 + Math.random() * 0.4,
        6 + Math.random() * 4,
        sim.player.heat > 82 ? "rgba(255, 130, 102, 0.36)" : "rgba(210, 224, 232, 0.28)"
      );
    }
  }
  // Subtle billowing thermal smoke off erupting steam vents
  for (const vent of sim.steamVents) {
    if (vent.state === "erupt" && Math.random() < 16 * dt) {
      particles.spawn(
        "smoke",
        vent.x + vent.w * (0.2 + Math.random() * 0.6),
        vent.baseY - vent.h * (0.25 + Math.random() * 0.45),
        (Math.random() - 0.5) * 24,
        -52 - Math.random() * 38,
        0.85 + Math.random() * 0.35,
        8 + Math.random() * 5,
        "rgba(236, 206, 174, 0.32)"
      );
    }
  }
  if (typeof particles.capturePhaseGhostTrail === "function") {
    particles.capturePhaseGhostTrail(sim.player, dt);
  }
}
function renderScene(ctx, sim, particles, vp, isTitleMode, chromaticAberration, reducedMotion = false, replayPose = null) {
  const { width, height, scale, offsetX, offsetY } = vp;
  ctx.save();
  ctx.fillStyle = "#0D151C";
  ctx.fillRect(0, 0, width, height);
  drawViewportPhaseRippleAmbient(ctx, particles, vp);
  const shakeMag = sim.shakeTrauma * sim.shakeTrauma * 12;
  const traumaX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
  const traumaY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
  const phaseShake = computePhaseSwitchShake(sim, isTitleMode, reducedMotion);
  const shakeX = traumaX + phaseShake.x;
  const shakeY = traumaY + phaseShake.y;
  ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
  ctx.scale(scale, scale);
  const { backdrop, platforms } = ensureStaticLayers(sim.level);
  if (backdrop) {
    ctx.drawImage(backdrop, 0, 0);
  }
  drawPhaseBackgroundRipples(ctx, particles);
  drawDynamicBackdropAccents(ctx, sim, reducedMotion);
  drawBackgroundSiltDrift(ctx, particles);
  if (platforms) {
    ctx.drawImage(platforms, 0, 0);
  }
  drawDynamicShadows(ctx, sim);
  drawConfluentPipesAndCollector(ctx, sim);
  for (const cascade of sim.level.cascades) {
    drawCoolingCascade(ctx, cascade, sim.waterTime);
  }
  if (!isTitleMode && sim.level.hints.length > 0) {
    drawDiegeticHints(ctx, sim);
  }
  for (const mp of sim.movingPlatforms) {
    drawMovingPlatform(ctx, mp, sim.waterTime);
  }
  for (const vent of sim.steamVents) {
    drawSteamVent(ctx, vent, sim.waterTime);
  }
  for (const node of sim.alembics) {
    drawAlembicNode(ctx, node, sim.activePhase, sim.waterTime);
  }
  for (const bar of sim.level.barriers) {
    drawPhaseBarrier(ctx, bar, sim.activePhase, sim.phaseWarning, sim.waterTime);
  }
  for (const lock of sim.floodgates) {
    drawFloodgateLock(ctx, lock, sim.waterTime);
  }
  drawPhaseGhostTrails(ctx, particles, isTitleMode, reducedMotion);
  drawReplayGhost(ctx, replayPose, sim, isTitleMode, reducedMotion);
  drawPlayer(ctx, sim, isTitleMode);
  drawDynamicLightingPools(ctx, sim, isTitleMode, reducedMotion);
  drawElixirBursts(ctx, particles);
  drawParticles(ctx, particles);
  if (particles.purificationPulse.active) {
    drawPurificationPulse(ctx, particles);
  }
  drawSiltBasin(
    ctx,
    sim.currentWaterY,
    sim.level.siltWaterY,
    sim.level.siltTideAmplitude ?? 0,
    sim.waterTime,
    sim.waterRipples,
    sim.player,
    reducedMotion
  );
  const fogOfWar = computeHeatFogOfWar(sim, isTitleMode, reducedMotion);
  if (fogOfWar.active) {
    drawHeatFogOfWar(ctx, sim, fogOfWar, reducedMotion);
  }
  if (!isTitleMode && (sim.player.heat > 74 || sim.player.integrity === 1)) {
    drawCriticalVignette(ctx, sim);
  }
  if (!isTitleMode && particles.barrierVignette?.active) {
    drawBarrierVignetteFlash(ctx, particles, reducedMotion);
  }
  const aberration = chromaticAberration ?? computeHeatChromaticAberration(
    sim.player.heat,
    sim.waterTime,
    isTitleMode ? "title" : "playing",
    false
  );
  if (!isTitleMode && aberration.active) {
    drawHeatChromaticAberration(ctx, aberration);
  }
  ctx.restore();
}
function drawDynamicBackdropAccents(ctx, sim, reducedMotion = false) {
  const t = sim.waterTime;
  const smoothPal = computeSmoothPhaseColor(sim);
  ctx.save();
  // Animated volumetric skylight shafts with phase-tinted atmospheric scatter
  const shaftXs = [210, 640, 1070];
  for (let i = 0; i < shaftXs.length; i++) {
    const sway = reducedMotion ? 0 : Math.sin(t * 0.42 + i * 1.9) * 14;
    const sx = shaftXs[i] + sway;
    const grad = ctx.createLinearGradient(sx, 68, sx + 48, 590);
    grad.addColorStop(0, `rgba(${smoothPal.brightRgb}, 0.11)`);
    grad.addColorStop(0.42, "rgba(130, 198, 212, 0.05)");
    grad.addColorStop(1, "rgba(14, 21, 27, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - 58, 72);
    ctx.lineTo(sx + 58, 72);
    ctx.lineTo(sx + 132, 600);
    ctx.lineTo(sx - 96, 600);
    ctx.closePath();
    ctx.fill();
  }
  // Swaying hanging brass chains & alchemical censers from vaulted ceiling
  const chainXs = [152, 434, 846, 1128];
  for (let i = 0; i < chainXs.length; i++) {
    const cx = chainXs[i];
    const len = 46 + (i % 2) * 22;
    const swayAngle = reducedMotion ? 0 : Math.sin(t * 1.15 + i * 1.65) * 0.075;
    const bobX = cx + Math.sin(swayAngle) * len;
    const bobY = 74 + Math.cos(swayAngle) * len;
    ctx.strokeStyle = "rgba(188, 158, 104, 0.28)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, 74);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#5D4B32";
    ctx.beginPath();
    ctx.arc(bobX, bobY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${smoothPal.brightRgb}, 0.48)`;
    ctx.beginPath();
    ctx.arc(bobX, bobY, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swaying mineral reeds along stone ledges near aqueduct waterline
  const reedBaseY = Math.min(WORLD_HEIGHT - 12, sim.level.siltWaterY + 14);
  const reedClusters = [78, 344, 936, 1202];
  ctx.strokeStyle = "rgba(86, 148, 140, 0.26)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < reedClusters.length; i++) {
    const rx = reedClusters[i];
    for (let r = -1; r <= 1; r++) {
      const h = 34 + ((i + r) & 1) * 14;
      const sway = reducedMotion ? r * 4 : Math.sin(t * 1.6 + i * 1.3 + r * 0.7) * 7 + r * 4;
      ctx.beginPath();
      ctx.moveTo(rx + r * 5, reedBaseY);
      ctx.quadraticCurveTo(rx + r * 5 + sway * 0.4, reedBaseY - h * 0.55, rx + r * 5 + sway, reedBaseY - h);
      ctx.stroke();
    }
  }
  // Periodic vaulted arch condensation droplets falling toward the silt basin
  const dripXs = [265, 550, 735, 1020];
  for (let i = 0; i < dripXs.length; i++) {
    const period = 3.2 + i * 0.7;
    const cycle = (t + i * 1.35) % period;
    const dx = dripXs[i];
    const startY = 76;
    const waterY = sim.currentWaterY;
    const fallDur = 1.05;
    if (cycle < fallDur) {
      const u = cycle / fallDur;
      const dy = startY + (waterY - startY) * (u * u);
      ctx.fillStyle = "rgba(182, 240, 250, 0.65)";
      ctx.beginPath();
      ctx.ellipse(dx, dy, 1.8, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (cycle < fallDur + 0.45) {
      const rProg = (cycle - fallDur) / 0.45;
      ctx.strokeStyle = `rgba(196, 244, 250, ${(1 - rProg) * 0.42})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(dx, waterY + 2, 3 + rProg * 14, 1.2 + rProg * 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Background aqueduct siphon pipe & flowing fluid pulse
  ctx.strokeStyle = "rgba(54, 132, 148, 0.14)";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 444);
  ctx.bezierCurveTo(310, 416, 480, 482, 640, 456);
  ctx.bezierCurveTo(840, 424, 1020, 478, 1280, 446);
  ctx.stroke();
  ctx.strokeStyle = "rgba(130, 215, 224, 0.16)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 24]);
  ctx.lineDashOffset = reducedMotion ? 0 : -t * 36;
  ctx.stroke();
  ctx.setLineDash([]);
  // Smooth phase-interpolated upper lintel trim
  ctx.fillStyle = smoothPal.fill;
  ctx.globalAlpha = 0.34;
  ctx.fillRect(0, 72, WORLD_WIDTH, 2.5);
  ctx.restore();
}
function drawDynamicShadows(ctx, sim) {
  ctx.save();
  // Cast ground shadow beneath moving barges onto platforms/water below
  for (let i = 0; i < sim.movingPlatforms.length; i++) {
    const mp = sim.movingPlatforms[i];
    const mpShadow = computeEntityGroundShadow(mp.x, mp.w, mp.y + mp.h, sim.level, [], sim.currentWaterY);
    if (mpShadow.active) {
      ctx.fillStyle = `rgba(4, 8, 12, ${(mpShadow.alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(mpShadow.centerX, mpShadow.surfaceY + 2, mp.w * 0.44, mpShadow.radiusY * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Directional pedestal contact shadows under each Alembic
  for (let i = 0; i < sim.alembics.length; i++) {
    const node = sim.alembics[i];
    ctx.fillStyle = "rgba(5, 9, 13, 0.44)";
    ctx.beginPath();
    ctx.ellipse(node.x + 6, node.baseY + 1, 26, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Elevation-responsive directional ground shadow for player
  const p = sim.player;
  const pShadow = computeEntityGroundShadow(p.x, p.w, p.y + p.h, sim.level, sim.movingPlatforms, sim.currentWaterY);
  if (pShadow.active) {
    ctx.fillStyle = `rgba(5, 9, 14, ${pShadow.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(pShadow.centerX, pShadow.surfaceY + 1.5, pShadow.radiusX, pShadow.radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawDynamicLightingPools(ctx, sim, isTitleMode, reducedMotion = false) {
  const t = sim.waterTime;
  const smoothPal = computeSmoothPhaseColor(sim);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  // Phase-tinted light pools around alembics
  for (let i = 0; i < sim.alembics.length; i++) {
    const node = sim.alembics[i];
    const pal = PHASE_PALETTE[node.phase];
    const bulbY = node.baseY - 46;
    const matched = node.phase === sim.activePhase;
    const radius = node.activeCondense ? 116 : matched || node.isolated ? 88 : 54;
    const alpha = node.activeCondense ? 0.32 : node.isolated ? 0.24 : matched ? 0.2 : 0.08;
    const g = ctx.createRadialGradient(node.x, bulbY, 4, node.x, bulbY, radius);
    g.addColorStop(0, pal.bright);
    g.addColorStop(0.35, pal.glow);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(node.x, bulbY, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  // Erupting / telegraphing steam vent thermal glow
  for (let i = 0; i < sim.steamVents.length; i++) {
    const vent = sim.steamVents[i];
    if (vent.state === "idle") continue;
    const vx = vent.x + vent.w / 2;
    const vy = vent.baseY - Math.min(48, vent.h * Math.max(0.25, vent.intensity) * 0.45);
    const rad = vent.state === "erupt" ? 112 : 64;
    const g = ctx.createRadialGradient(vx, vy, 4, vx, vy, rad);
    g.addColorStop(0, "rgba(255, 198, 128, 0.42)");
    g.addColorStop(0.5, "rgba(255, 114, 54, 0.16)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = vent.state === "erupt" ? 0.72 * Math.max(0.35, vent.intensity) : 0.38;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(vx, vy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cooling cascade mist glow
  for (let i = 0; i < sim.level.cascades.length; i++) {
    const c = sim.level.cascades[i];
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.55;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(c.w, c.h) * 0.75);
    g.addColorStop(0, "rgba(132, 238, 250, 0.18)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = g;
    ctx.fillRect(c.x - 42, c.y - 20, c.w + 84, c.h + 48);
  }
  // Player ambient brass-lantern & heat/condenser aura
  const p = sim.player;
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h * 0.44;
  const flicker = reducedMotion ? 1 : 0.94 + 0.06 * Math.sin(t * 7.5);
  const playerLightR = (p.condensing ? 104 : 74) * flicker;
  const pg = ctx.createRadialGradient(pcx, pcy, 4, pcx, pcy, playerLightR);
  const pLightRgb = p.heat > 74 ? "255, 118, 84" : p.condensing ? smoothPal.brightRgb : "245, 206, 132";
  pg.addColorStop(0, `rgba(${pLightRgb}, 0.28)`);
  pg.addColorStop(0.5, `rgba(${pLightRgb}, 0.09)`);
  pg.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(pcx, pcy, playerLightR, 0, Math.PI * 2);
  ctx.fill();
  if (!isTitleMode && p.condensing) {
    const targetNode = sim.alembics.find((a) => a.id === p.condenseTargetId);
    const lx = targetNode ? targetNode.x : p.aimX;
    const ly = targetNode ? targetNode.baseY - 46 : p.aimY;
    const tipG = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    tipG.addColorStop(0, `rgba(${smoothPal.brightRgb}, 0.42)`);
    tipG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = tipG;
    ctx.beginPath();
    ctx.arc(lx, ly, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawViewportPhaseRippleAmbient(ctx, particles, vp) {
  const ripples = particles.phaseRipples;
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;
    const envelope = r.progress < 0.16 ? r.progress / 0.16 : Math.max(0, 1 - (r.progress - 0.16) / 0.84);
    const sx = vp.offsetX + r.originX * vp.scale;
    const sy = vp.offsetY + r.originY * vp.scale;
    const sr = Math.max(32, r.radius * vp.scale);
    ctx.save();
    const grad = ctx.createRadialGradient(sx, sy, Math.max(0, sr - 140 * vp.scale), sx, sy, sr + 80 * vp.scale);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.55, r.primary);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = envelope * 0.18;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.restore();
  }
}
function drawPhaseBackgroundRipples(ctx, particles) {
  const ripples = particles.phaseRipples;
  let hasActive = false;
  for (let i = 0; i < ripples.length; i++) {
    if (ripples[i].active) {
      hasActive = true;
      break;
    }
  }
  if (!hasActive) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.clip();
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;
    const fade = Math.max(0, 1 - r.progress);
    const envelope = r.progress < 0.14 ? r.progress / 0.14 : Math.max(0, 1 - (r.progress - 0.14) / 0.86);
    const boost = r.source === "barrier_pass" ? 1.15 : 1;
    const washGrad = ctx.createRadialGradient(
      r.originX,
      r.originY,
      0,
      r.originX,
      r.originY,
      Math.max(120, r.radius * 1.12)
    );
    washGrad.addColorStop(0, r.primary);
    washGrad.addColorStop(0.68, r.primary);
    washGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = Math.min(0.26, envelope * 0.17 * boost);
    ctx.fillStyle = washGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const bandHalfW = 108 + r.progress * 44;
    const innerEdge = Math.max(0, r.radius - bandHalfW);
    const outerEdge = r.radius + bandHalfW * 0.65;
    const waveGrad = ctx.createRadialGradient(
      r.originX,
      r.originY,
      innerEdge,
      r.originX,
      r.originY,
      outerEdge
    );
    waveGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    waveGrad.addColorStop(0.45, r.primary);
    waveGrad.addColorStop(0.68, r.bright);
    waveGrad.addColorStop(0.84, r.primary);
    waveGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = Math.min(0.46, fade * 0.36 * boost);
    ctx.fillStyle = waveGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.beginPath();
    ctx.arc(r.originX, r.originY, r.radius, 0, Math.PI * 2);
    ctx.strokeStyle = r.bright;
    ctx.globalAlpha = Math.min(0.82, fade * 0.72 * boost);
    ctx.lineWidth = 2.5 + fade * 2.5;
    ctx.stroke();
    if (r.innerRadius > 16) {
      const echoBand = 58 + r.progress * 24;
      const echoGrad = ctx.createRadialGradient(
        r.originX,
        r.originY,
        Math.max(0, r.innerRadius - echoBand),
        r.originX,
        r.originY,
        r.innerRadius + echoBand * 0.55
      );
      echoGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      echoGrad.addColorStop(0.58, r.primary);
      echoGrad.addColorStop(0.76, r.bright);
      echoGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = Math.min(0.32, fade * 0.24 * boost);
      ctx.fillStyle = echoGrad;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.beginPath();
      ctx.arc(r.originX, r.originY, r.innerRadius, 0, Math.PI * 2);
      ctx.strokeStyle = r.bright;
      ctx.globalAlpha = Math.min(0.55, fade * 0.44 * boost);
      ctx.lineWidth = 1.6 + fade * 1.4;
      ctx.stroke();
    }
  }
  ctx.restore();
}
function drawBackgroundSiltDrift(ctx, particles) {
  const slots = particles.siltDriftSlots;
  let hasActive = false;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].active && slots[i].alpha > 4e-3) {
      hasActive = true;
      break;
    }
  }
  if (!hasActive) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s.active || s.alpha <= 4e-3) continue;
    const dir = s.vx >= 0 ? 1 : -1;
    const tailX = s.x - dir * s.length;
    const tailY = s.y - Math.cos(s.age * s.waveFreq + s.wavePhase) * s.waveAmp * 0.08;
    ctx.globalAlpha = s.alpha * 0.65;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.thickness;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.thickness * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawConfluentPipesAndCollector(ctx, sim) {
  const { x: cx, y: cy } = sim.level.collectorArch;
  const t = sim.waterTime;
  ctx.save();
  for (const node of sim.alembics) {
    const pal = PHASE_PALETTE[node.phase];
    const startX = node.x;
    const startY = node.baseY - 62;
    const midY = Math.min(startY - 70, (startY + node.pipeTargetY) / 2);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(startX, midY, node.pipeTargetX, midY, node.pipeTargetX, node.pipeTargetY);
    ctx.strokeStyle = "#334149";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = node.isolated ? pal.fill : "#1B252C";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    if (node.isolated) {
      ctx.strokeStyle = pal.bright;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = t * 55;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  const boxW = Math.max(128, sim.alembics.length * 32 + 36);
  const boxH = 38;
  ctx.fillStyle = "#1D2933";
  ctx.strokeStyle = "#9B7D4C";
  ctx.lineWidth = 2;
  roundRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#C9A96E";
  ctx.beginPath();
  ctx.arc(cx - boxW / 2 + 9, cy, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + boxW / 2 - 9, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const spacing = 28;
  const startSocketX = cx - (sim.alembics.length - 1) * spacing / 2;
  sim.alembics.forEach((node, idx) => {
    const sx = startSocketX + idx * spacing;
    const pal = PHASE_PALETTE[node.phase];
    ctx.beginPath();
    ctx.arc(sx, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = node.isolated ? pal.fill : "#10181F";
    ctx.fill();
    ctx.strokeStyle = node.isolated ? pal.bright : "#5C6C77";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawPhaseGlyph(ctx, node.phase, sx, cy, 4.5, node.isolated ? "#0E151B" : pal.fill);
  });
  ctx.restore();
}
function drawCoolingCascade(ctx, c, t) {
  ctx.save();
  ctx.fillStyle = "#4B5B66";
  ctx.strokeStyle = "#798C96";
  ctx.lineWidth = 1.5;
  ctx.fillRect(c.x - 4, c.y - 10, c.w + 8, 12);
  ctx.strokeRect(c.x - 4, c.y - 10, c.w + 8, 12);
  ctx.fillStyle = "rgba(98, 222, 238, 0.17)";
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.strokeStyle = "rgba(202, 250, 255, 0.44)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([14, 16]);
  ctx.lineDashOffset = -t * 140;
  for (let i = 1; i <= 3; i++) {
    const lx = c.x + c.w * i / 4;
    ctx.beginPath();
    ctx.moveTo(lx, c.y + 2);
    ctx.lineTo(lx, c.y + c.h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}
function drawDiegeticHints(ctx, sim) {
  ctx.save();
  ctx.textAlign = "center";
  for (const hint of sim.level.hints) {
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = "rgba(229, 217, 193, 0.78)";
    ctx.fillText(hint.text, hint.x, hint.y);
    if (hint.subtext) {
      ctx.font = '500 10px "Manrope", sans-serif';
      ctx.fillStyle = "rgba(162, 189, 200, 0.68)";
      ctx.fillText(hint.subtext, hint.x, hint.y + 15);
    }
  }
  ctx.restore();
}
function drawPlatform(ctx, p) {
  ctx.save();
  const center = p.x + p.w / 2;
  const perspDX = Math.max(-9, Math.min(9, (VANISH_X - center) * 0.018));
  const perspDY = 6;
  if (p.oneWay) {
    // 3D depth under-rail shadow
    ctx.fillStyle = "rgba(8, 13, 18, 0.55)";
    roundRectPath(ctx, p.x + perspDX * 0.5, p.y + 4, p.w, p.h, 4);
    ctx.fill();
    // Diagonal perspective support trusses
    ctx.strokeStyle = "#5B4D38";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y + p.h);
    ctx.lineTo(p.x + 18, p.y + p.h + 12);
    ctx.moveTo(p.x + p.w - 12, p.y + p.h);
    ctx.lineTo(p.x + p.w - 18, p.y + p.h + 12);
    ctx.stroke();
    const grateGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    grateGrad.addColorStop(0, "#50616E");
    grateGrad.addColorStop(1, "#2A353E");
    ctx.fillStyle = grateGrad;
    roundRectPath(ctx, p.x, p.y, p.w, p.h, 4);
    ctx.fill();
    // Beveled brass top rail + rim specular
    ctx.fillStyle = "#B39F7E";
    ctx.fillRect(p.x + 2, p.y, p.w - 4, 5);
    ctx.fillStyle = "#E6D7B9";
    ctx.fillRect(p.x + 4, p.y, p.w - 8, 1.8);
    // Grate perforations
    ctx.fillStyle = "rgba(12, 18, 24, 0.55)";
    for (let gx = p.x + 12; gx < p.x + p.w - 12; gx += 14) {
      ctx.fillRect(gx, p.y + 7, 6, Math.max(3, p.h - 10));
    }
    ctx.restore();
    return;
  }
  if (p.style === "plinth" || p.style === "arch") {
    const legL = p.x + 14;
    const legR = p.x + p.w - 38;
    const legTop = p.y + p.h;
    const legH = WORLD_HEIGHT - legTop;
    // 3D pier side returns
    ctx.fillStyle = "#101820";
    ctx.fillRect(legL + 24, legTop, 6, legH);
    ctx.fillRect(legR - 6, legTop, 6, legH);
    const legGrad = ctx.createLinearGradient(legL, legTop, legL + 24, legTop);
    legGrad.addColorStop(0, "#24313D");
    legGrad.addColorStop(1, "#162028");
    ctx.fillStyle = legGrad;
    ctx.fillRect(legL, legTop, 24, legH);
    ctx.fillRect(legR, legTop, 24, legH);
    // Cast contact shadow right underneath platform overhang onto piers
    const underShadow = ctx.createLinearGradient(0, legTop, 0, legTop + 26);
    underShadow.addColorStop(0, "rgba(6, 10, 14, 0.85)");
    underShadow.addColorStop(1, "rgba(6, 10, 14, 0)");
    ctx.fillStyle = underShadow;
    ctx.fillRect(legL, legTop, 24, 26);
    ctx.fillRect(legR, legTop, 24, 26);
    ctx.strokeStyle = "rgba(186, 166, 134, 0.2)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(center, legTop + 44, Math.max(18, p.w / 2 - 38), Math.PI, 0);
    ctx.stroke();
  } else {
    // 3D extruded floating slab underside & stone support corbels
    ctx.fillStyle = "rgba(7, 11, 15, 0.65)";
    ctx.beginPath();
    ctx.moveTo(p.x + 4, p.y + p.h);
    ctx.lineTo(p.x + p.w - 4, p.y + p.h);
    ctx.lineTo(p.x + p.w - 4 + perspDX, p.y + p.h + perspDY);
    ctx.lineTo(p.x + 4 + perspDX, p.y + p.h + perspDY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#222E38";
    ctx.fillRect(p.x + 12, p.y + p.h, 8, 9);
    ctx.fillRect(p.x + p.w - 20, p.y + p.h, 8, 9);
  }
  // 3D perspective side return polygon on floating/solid blocks
  if (Math.abs(perspDX) > 1.2) {
    const sideX = perspDX > 0 ? p.x + p.w - 2 : p.x + 2;
    ctx.fillStyle = "#172028";
    ctx.beginPath();
    ctx.moveTo(sideX, p.y + 3);
    ctx.lineTo(sideX + perspDX, p.y + 3 + perspDY);
    ctx.lineTo(sideX + perspDX, p.y + p.h + perspDY - 1);
    ctx.lineTo(sideX, p.y + p.h - 2);
    ctx.closePath();
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  grad.addColorStop(0, "#63727B");
  grad.addColorStop(0.24, "#3F4E58");
  grad.addColorStop(0.82, "#28343E");
  grad.addColorStop(1, "#1C252D");
  ctx.fillStyle = grad;
  roundRectPath(ctx, p.x, p.y, p.w, p.h, 4);
  ctx.fill();
  // Beveled top 3D slab lip facing skylights
  const topLipGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 7);
  topLipGrad.addColorStop(0, "#DFD2B7");
  topLipGrad.addColorStop(0.4, "#B8A688");
  topLipGrad.addColorStop(1, "#8C7B60");
  ctx.fillStyle = topLipGrad;
  ctx.fillRect(p.x + 2, p.y, p.w - 4, 6);
  ctx.fillStyle = "rgba(255, 248, 232, 0.55)";
  ctx.fillRect(p.x + 4, p.y, p.w - 8, 1.6);
  // Subtle underside shadow rim
  ctx.fillStyle = "rgba(7, 11, 15, 0.52)";
  ctx.fillRect(p.x + 3, p.y + p.h - 3, p.w - 6, 3);
  ctx.strokeStyle = "rgba(14, 21, 27, 0.48)";
  ctx.lineWidth = 1.5;
  for (let bx = p.x + 44; bx < p.x + p.w - 20; bx += 44) {
    ctx.beginPath();
    ctx.moveTo(bx, p.y + 6);
    ctx.lineTo(bx, p.y + p.h - 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#C49D5E";
  ctx.fillRect(p.x + 6, p.y + 12, 4, 4);
  ctx.fillRect(p.x + p.w - 10, p.y + 12, 4, 4);
  ctx.restore();
}
function drawAlembicNode(ctx, node, activePhase, t) {
  const pal = PHASE_PALETTE[node.phase];
  const matched = node.phase === activePhase;
  const cx = node.x;
  const baseY = node.baseY;
  const bulbY = baseY - 46;
  ctx.save();
  if (!node.isolated) {
    ctx.fillStyle = matched ? pal.glow : "rgba(180, 198, 206, 0.08)";
    ctx.globalAlpha = matched ? 0.45 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 12);
    ctx.lineTo(cx + 24, baseY - 12);
    ctx.lineTo(cx + 38, baseY - node.plumeHeight);
    ctx.lineTo(cx - 38, baseY - node.plumeHeight);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (matched && !node.isolated) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 5);
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = 0.38 * pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, bulbY, 31 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = "#8F6F3E";
  ctx.strokeStyle = "#D1B174";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 24, baseY);
  ctx.lineTo(cx - 16, baseY - 18);
  ctx.lineTo(cx + 16, baseY - 18);
  ctx.lineTo(cx + 24, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#C98C4B";
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const cy = baseY - 22 - i * 8;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.quadraticCurveTo(cx, cy - 4, cx + 14, cy);
    ctx.stroke();
  }
  const bulbR = 19;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, bulbY, bulbR, 0, Math.PI * 2);
  const glassDepth = ctx.createRadialGradient(cx - 5, bulbY - 6, 2, cx, bulbY, bulbR);
  glassDepth.addColorStop(0, "#1F3240");
  glassDepth.addColorStop(0.65, "#111D25");
  glassDepth.addColorStop(1, "#0A1217");
  ctx.fillStyle = glassDepth;
  ctx.fill();
  ctx.clip();
  const fillRatio = node.isolated ? 1 : node.purity / 100;
  if (fillRatio > 0.01) {
    const liquidTop = bulbY + bulbR - fillRatio * (bulbR * 2);
    const liqGrad = ctx.createLinearGradient(cx - bulbR, liquidTop, cx + bulbR, bulbY + bulbR);
    liqGrad.addColorStop(0, pal.bright);
    liqGrad.addColorStop(0.45, node.isolated ? pal.bright : pal.fill);
    liqGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = liqGrad;
    ctx.beginPath();
    ctx.moveTo(cx - bulbR, bulbY + bulbR);
    const waveAmp = node.activeCondense ? 2.4 : 1.2;
    for (let wx = -bulbR; wx <= bulbR; wx += 4) {
      const wy = liquidTop + Math.sin(wx * 0.25 + t * (node.activeCondense ? 9 : 3.5)) * waveAmp;
      ctx.lineTo(cx + wx, wy);
    }
    ctx.lineTo(cx + bulbR, bulbY + bulbR);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, bulbY, bulbR, 0, Math.PI * 2);
  ctx.strokeStyle = node.isolated ? pal.bright : matched ? pal.fill : "#7B8E9B";
  ctx.lineWidth = node.activeCondense ? 3 : 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 6, bulbY - 6, 4.5, Math.PI * 1.1, Math.PI * 1.65);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const crestY = bulbY - 30;
  ctx.fillStyle = "#19242E";
  ctx.strokeStyle = node.isolated ? pal.bright : pal.fill;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, crestY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (node.isolated) {
    ctx.strokeStyle = pal.bright;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 5, crestY);
    ctx.lineTo(cx - 1.5, crestY + 4);
    ctx.lineTo(cx + 5.5, crestY - 4);
    ctx.stroke();
  } else {
    drawPhaseGlyph(ctx, node.phase, cx, crestY, 5.5, pal.bright, pal.fill);
  }
  if (node.decayRate > 0 && !node.isolated) {
    const blink = 0.55 + 0.45 * Math.sin(t * 9);
    ctx.strokeStyle = `rgba(255, 168, 76, ${blink})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, bulbY - 4);
    ctx.lineTo(cx - 29, bulbY);
    ctx.lineTo(cx - 24, bulbY + 4);
    ctx.moveTo(cx + 24, bulbY - 4);
    ctx.lineTo(cx + 29, bulbY);
    ctx.lineTo(cx + 24, bulbY + 4);
    ctx.stroke();
  }
  if (!node.isolated && node.purity > 0.5) {
    const startA = -Math.PI / 2;
    const endA = startA + node.purity / 100 * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + 7, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(14, 21, 27, 0.65)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + 7, startA, endA);
    ctx.strokeStyle = node.inPhaseMatch ? pal.bright : "#FFB169";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (node.isolateFlash > 0) {
    const expand = (1 - node.isolateFlash) * 48;
    ctx.beginPath();
    ctx.arc(cx, bulbY, bulbR + expand, 0, Math.PI * 2);
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = node.isolateFlash;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}
function drawPhaseBarrier(ctx, bar, activePhase, phaseWarning, t) {
  const pal = PHASE_PALETTE[bar.phase];
  const open = isBarrierOpen(bar, activePhase);
  ctx.save();
  // 3D brass emitter housings with beveled side depth
  const drawEmitterCap = (ey) => {
    ctx.fillStyle = "#2E251A";
    ctx.fillRect(bar.x - 1, ey + 2, bar.w + 8, 10);
    const capGrad = ctx.createLinearGradient(bar.x - 4, ey, bar.x + bar.w + 4, ey);
    capGrad.addColorStop(0, "#756045");
    capGrad.addColorStop(0.5, "#534532");
    capGrad.addColorStop(1, "#352B1E");
    ctx.fillStyle = capGrad;
    ctx.strokeStyle = "#C9A56B";
    ctx.lineWidth = 1.5;
    ctx.fillRect(bar.x - 4, ey, bar.w + 8, 10);
    ctx.strokeRect(bar.x - 4, ey, bar.w + 8, 10);
  };
  drawEmitterCap(bar.y - 6);
  drawEmitterCap(bar.y + bar.h - 4);
  if (open) {
    ctx.strokeStyle = pal.bright;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(bar.x + bar.w / 2, bar.y + 4);
    ctx.lineTo(bar.x + bar.w / 2, bar.y + bar.h - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.55;
    drawPhaseGlyph(ctx, bar.phase, bar.x + bar.w / 2, bar.y + bar.h / 2, 5.5, pal.bright);
  } else {
    const flicker = phaseWarning ? 0.65 + 0.35 * Math.sin(t * 26) : 0.92;
    ctx.globalAlpha = flicker;
    ctx.fillStyle = pal.glow;
    ctx.fillRect(bar.x - 6, bar.y + 4, bar.w + 12, bar.h - 8);
    ctx.fillStyle = pal.fill;
    ctx.fillRect(bar.x + 2, bar.y + 4, bar.w - 4, bar.h - 8);
    ctx.fillStyle = pal.bright;
    ctx.fillRect(bar.x + bar.w / 2 - 2, bar.y + 4, 4, bar.h - 8);
    // Animated dual-helix energy filament inside plasma column
    const cx = bar.x + bar.w / 2;
    ctx.strokeStyle = "#FFFFFF";
    ctx.globalAlpha = flicker * 0.55;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let sy = bar.y + 6; sy <= bar.y + bar.h - 6; sy += 8) {
      const wave = Math.sin((sy - bar.y) * 0.09 - t * 9) * (bar.w * 0.28);
      if (sy === bar.y + 6) ctx.moveTo(cx + wave, sy);
      else ctx.lineTo(cx + wave, sy);
    }
    ctx.stroke();
    const midY = bar.y + bar.h / 2;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#111A22";
    ctx.beginPath();
    ctx.arc(cx, midY, 10, 0, Math.PI * 2);
    ctx.fill();
    drawPhaseGlyph(ctx, bar.phase, cx, midY, 5.8, pal.bright, pal.fill);
  }
  ctx.restore();
}
function drawFloodgateLock(ctx, lock, t) {
  ctx.save();
  if (lock.state === "telegraph" || lock.state === "surge") {
    const pulse = lock.state === "telegraph" ? 0.24 + 0.2 * Math.sin(t * 22) : 0.22;
    ctx.fillStyle = `rgba(214, 146, 54, ${pulse})`;
    ctx.fillRect(lock.x, lock.y, lock.w, lock.h);
    ctx.strokeStyle = lock.state === "telegraph" ? "#F0B34E" : "#C97F2E";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(lock.x + 1, lock.y + 1, lock.w - 2, lock.h - 2);
    ctx.setLineDash([]);
  }
  if (lock.kind === "vertical") {
    const jitter = lock.state === "telegraph" ? (Math.random() - 0.5) * 4 : 0;
    ctx.fillStyle = "#333C42";
    ctx.strokeStyle = "#6A757D";
    ctx.lineWidth = 2;
    ctx.fillRect(lock.x - 4, lock.y - 16, lock.w + 8, 18);
    ctx.strokeRect(lock.x - 4, lock.y - 16, lock.w + 8, 18);
    ctx.fillStyle = lock.state === "telegraph" ? "#F2B144" : "#7E6440";
    ctx.fillRect(lock.x + 4, lock.y - 6, lock.w - 8, 4);
    const gateH = Math.max(8, lock.h * lock.extension);
    if (lock.extension > 0.02) {
      ctx.fillStyle = "#735329";
      ctx.fillRect(lock.x + 6 + jitter, lock.y, lock.w - 12, gateH);
      ctx.fillStyle = "#99723C";
      ctx.fillRect(lock.x + lock.w * 0.35 + jitter, lock.y, lock.w * 0.3, gateH);
      ctx.fillStyle = "#404A52";
      ctx.strokeStyle = "#9E855C";
      ctx.lineWidth = 2;
      ctx.fillRect(lock.x + 2 + jitter, lock.y + gateH - 18, lock.w - 4, 18);
      ctx.strokeRect(lock.x + 2 + jitter, lock.y + gateH - 18, lock.w - 4, 18);
    }
  } else {
    const jitter = lock.state === "telegraph" ? (Math.random() - 0.5) * 4 : 0;
    ctx.fillStyle = "#333C42";
    ctx.strokeStyle = "#6A757D";
    ctx.lineWidth = 2;
    ctx.fillRect(lock.x - 14, lock.y - 2, 16, lock.h + 4);
    ctx.strokeRect(lock.x - 14, lock.y - 2, 16, lock.h + 4);
    if (lock.state === "telegraph") {
      ctx.strokeStyle = "#F2B144";
      ctx.lineWidth = 2.5;
      for (let ax = lock.x + 36; ax < lock.x + lock.w - 24; ax += 64) {
        const ay = lock.y + lock.h / 2;
        ctx.beginPath();
        ctx.moveTo(ax - 10, ay - 9);
        ctx.lineTo(ax + 4, ay);
        ctx.lineTo(ax - 10, ay + 9);
        ctx.stroke();
      }
    }
    if (lock.extension > 0.02) {
      const surgeW = Math.max(12, lock.w * lock.extension);
      ctx.fillStyle = "#7A572B";
      ctx.fillRect(lock.x, lock.y + 6 + jitter, surgeW, lock.h - 10);
      ctx.fillStyle = "#A67F44";
      ctx.fillRect(lock.x, lock.y + 8 + jitter, surgeW, 12);
      ctx.fillStyle = "#D9B67A";
      ctx.fillRect(lock.x + surgeW - 8, lock.y + 6 + jitter, 8, lock.h - 10);
    }
  }
  ctx.restore();
}
function computePhaseGhostMetrics(ghost) {
  if (!ghost || !ghost.active) {
    return {
      active: false,
      alpha: 0,
      scaleExpand: 1,
      cx: 0,
      bottomY: 0,
      phase: "cyan",
      fillColor: PHASE_PALETTE.cyan.fill,
      brightColor: PHASE_PALETTE.cyan.bright,
      glowColor: PHASE_PALETTE.cyan.glow
    };
  }
  const maxAge = Math.max(0.01, ghost.maxAge ?? 0.78);
  const remaining = clamp01(1 - (ghost.age ?? 0) / maxAge);
  const alpha = remaining * remaining * 0.62;
  const pal = PHASE_PALETTE[ghost.phase] ?? PHASE_PALETTE.cyan;
  return {
    active: alpha > 0.015,
    alpha,
    scaleExpand: 1 + (1 - remaining) * 0.14,
    cx: ghost.x + (ghost.w ?? 28) / 2,
    bottomY: ghost.y + (ghost.h ?? 42),
    phase: ghost.phase ?? "cyan",
    fillColor: pal.fill,
    brightColor: pal.bright,
    glowColor: pal.glow
  };
}
function drawPlayerSilhouetteShape(ctx, facing, stride, fillColor, strokeColor, visorColor, alpha) {
  ctx.globalAlpha = alpha * 0.78;
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.6;
  const flaskX = -facing * 12;
  const flaskY = -24;
  roundRectPath(ctx, flaskX - 6, flaskY - 10, 12, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-9 + stride, -7, 7, 7);
  ctx.fillRect(2 - stride, -7, 7, 7);
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(12, -6);
  ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -33, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.92;
  ctx.fillStyle = visorColor;
  ctx.fillRect(facing > 0 ? 1 : -8, -36, 7, 4.5);
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(facing * 4, -20);
  ctx.lineTo(facing * 15, -22);
  ctx.stroke();
}
function drawPhaseGhostTrails(ctx, particles, isTitleMode, reducedMotion = false) {
  if (isTitleMode || reducedMotion || !particles?.phaseGhostSlots?.length) {
    return;
  }
  const slots = particles.phaseGhostSlots;
  ctx.save();
  for (let i = 0; i < slots.length; i++) {
    const ghost = slots[i];
    const m = computePhaseGhostMetrics(ghost);
    if (!m.active) continue;
    const facing = ghost.facing ?? 1;
    const stride = Math.sin(ghost.stridePhase ?? 0) * 3.5;
    ctx.save();
    ctx.translate(m.cx, m.bottomY);
    ctx.scale((ghost.scaleX ?? 1) * m.scaleExpand, (ghost.scaleY ?? 1) * m.scaleExpand);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = m.alpha * 0.45;
    ctx.fillStyle = m.glowColor;
    ctx.beginPath();
    ctx.ellipse(0, -21, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPlayerSilhouetteShape(ctx, facing, stride, m.fillColor, m.brightColor, m.brightColor, m.alpha);
    ctx.restore();
  }
  ctx.restore();
}
/**
 * Renders the personal-best replay ghost pacemaker interpolated from recorded
 * stage keyframes so players can race directly against their PB route.
 */
function drawReplayGhost(ctx, replayPose, sim, isTitleMode, reducedMotion = false) {
  if (isTitleMode || !replayPose || !replayPose.active) {
    return;
  }
  const w = replayPose.w ?? 28;
  const h = replayPose.h ?? 42;
  const cx = replayPose.x + w / 2;
  const bottomY = replayPose.y + h;
  const facing = replayPose.facing ?? 1;
  const stride = Math.sin(replayPose.stridePhase ?? 0) * 4.2;
  const shimmer = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin((sim?.waterTime ?? 0) * 6);
  const alpha = Math.max(0, Math.min(1, (replayPose.alpha ?? 0.56) * shimmer));

  // Subtle projected ground shadow under PB replay ghost
  const shadow = computeEntityGroundShadow(
    replayPose.x,
    w,
    bottomY,
    sim?.level,
    sim?.movingPlatforms ?? [],
    sim?.currentWaterY ?? WORLD_HEIGHT
  );
  ctx.save();
  if (shadow.active) {
    ctx.fillStyle = `rgba(116, 212, 232, ${(shadow.alpha * 0.35).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(shadow.centerX, shadow.surfaceY + 1.5, shadow.radiusX * 0.88, shadow.radiusY * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(cx, bottomY);
  ctx.scale(replayPose.scaleX ?? 1, replayPose.scaleY ?? 1);
  // Pearlescent cyan-gold aura distinguishing PB Ghost from phase echo silhouettes
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = alpha * 0.34;
  ctx.fillStyle = "rgba(186, 240, 255, 0.38)";
  ctx.beginPath();
  ctx.ellipse(0, -21, 18, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  if (replayPose.condensing) {
    ctx.strokeStyle = "rgba(244, 208, 120, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(facing * 15, -22, 5.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawPlayerSilhouetteShape(
    ctx,
    facing,
    stride,
    "rgba(196, 234, 245, 0.42)",
    "rgba(244, 208, 120, 0.92)",
    "#FCE594",
    alpha
  );
  // Crisp floating "PB" racer tag directly above ghost helmet
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = Math.min(0.9, alpha * 1.45);
  ctx.fillStyle = "rgba(13, 22, 30, 0.78)";
  roundRectPath(ctx, -11, -56, 22, 12, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(244, 208, 120, 0.72)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '700 8px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F4D078";
  ctx.fillText("PB", 0, -49.5);
  ctx.restore();
}
function drawPlayer(ctx, sim, isTitleMode) {
  const p = sim.player;
  const cx = p.x + p.w / 2;
  const bottomY = p.y + p.h;
  if (!isTitleMode && p.condensing) {
    const targetNode = sim.alembics.find((a) => a.id === p.condenseTargetId);
    const pal = targetNode ? PHASE_PALETTE[targetNode.phase] : PHASE_PALETTE[sim.activePhase];
    const nozzleX = cx + p.facing * 13;
    const nozzleY = p.y + 20;
    const tx = targetNode ? targetNode.x : p.aimX;
    const ty = targetNode ? targetNode.baseY - 46 : p.aimY;
    ctx.save();
    const ctrlX = (nozzleX + tx) / 2;
    const ctrlY = Math.min(nozzleY, ty) - 24 + Math.sin(sim.waterTime * 18) * 6;
    ctx.strokeStyle = targetNode ? targetNode.inPhaseMatch ? pal.glow : "rgba(255, 145, 77, 0.35)" : "rgba(132, 238, 250, 0.2)";
    ctx.lineWidth = targetNode ? 11 : 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(nozzleX, nozzleY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
    ctx.stroke();
    ctx.strokeStyle = targetNode ? targetNode.inPhaseMatch ? pal.bright : "#FFB06B" : "#A4E9F5";
    ctx.lineWidth = targetNode ? 3.5 : 2;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -sim.waterTime * 110;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 && p.hitFlashTimer <= 0) {
    return;
  }
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(p.scaleX, p.scaleY);
  const stride = p.grounded && Math.abs(p.vx) > 20 ? Math.sin(p.stridePhase) * 4.5 : 0;
  const hitWhite = p.hitFlashTimer > 0;
  const flaskX = -p.facing * 12;
  const flaskY = -24;
  ctx.fillStyle = "#142029";
  ctx.strokeStyle = "#C9A463";
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, flaskX - 6, flaskY - 10, 12, 20, 4);
  ctx.fill();
  ctx.stroke();
  const heatRatio = Math.min(1, p.heat / 100);
  const heatColor = p.heat > 80 ? "#FF574A" : p.heat > 50 ? "#F2A33B" : "#35C8DB";
  if (heatRatio > 0.04) {
    const fh = 16 * heatRatio;
    ctx.fillStyle = heatColor;
    ctx.fillRect(flaskX - 4, flaskY + 8 - fh, 8, fh);
  }
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.fillRect(flaskX - 4, flaskY - 8, 2, 14);
  ctx.fillStyle = hitWhite ? "#FFFFFF" : "#2E2620";
  ctx.fillRect(-9 + stride, -7, 7, 7);
  ctx.fillRect(2 - stride, -7, 7, 7);
  // 3D cylindrical tunic shading
  if (hitWhite) {
    ctx.fillStyle = "#FFFFFF";
  } else {
    const tunicGrad = ctx.createLinearGradient(-12, -28, 12, -6);
    tunicGrad.addColorStop(0, "#38556B");
    tunicGrad.addColorStop(0.55, "#263B4B");
    tunicGrad.addColorStop(1, "#182631");
    ctx.fillStyle = tunicGrad;
  }
  ctx.strokeStyle = hitWhite ? "#FFFFFF" : "#B8975E";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(12, -6);
  ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 3D spherical helmet dome shading
  if (hitWhite) {
    ctx.fillStyle = "#FFFFFF";
  } else {
    const helmGrad = ctx.createRadialGradient(-3, -36, 1.5, 0, -33, 10);
    helmGrad.addColorStop(0, "#334C5E");
    helmGrad.addColorStop(0.65, "#1E2F3C");
    helmGrad.addColorStop(1, "#111C24");
    ctx.fillStyle = helmGrad;
  }
  ctx.beginPath();
  ctx.arc(0, -33, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hitWhite ? "#FFFFFF" : "#F4D484";
  ctx.fillRect(p.facing > 0 ? 1 : -8, -36, 7, 4.5);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(p.facing > 0 ? 2 : -7, -35.5, 4, 1.5);
  ctx.strokeStyle = "#D6B26D";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p.facing * 4, -20);
  ctx.lineTo(p.facing * 15, -22);
  ctx.stroke();
  if (p.ventFlashTimer > 0) {
    ctx.strokeStyle = "rgba(205, 248, 255, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -22, 18 + (0.28 - p.ventFlashTimer) * 75, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (!isTitleMode && p.heat > 64) {
    ctx.save();
    const arcR = 29;
    const ratio = (p.heat - 64) / 36;
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h / 2, arcR, -Math.PI * 0.8, -Math.PI * 0.8 + Math.PI * 0.6 * ratio);
    ctx.strokeStyle = p.heat > 84 ? "#FF594D" : "#F2A93E";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}
function drawParticles(ctx, particles) {
  ctx.save();
  for (let i = 0; i < particles.slots.length; i++) {
    const p = particles.slots[i];
    if (!p.active) continue;
    const alpha = Math.max(0, Math.min(1, p.alpha));
    if (p.kind === "purification") {
      const r = Math.max(1.5, p.size);
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 1.35);
      ctx.lineTo(p.x + r * 0.9, p.y);
      ctx.lineTo(p.x, p.y + r * 1.35);
      ctx.lineTo(p.x - r * 0.9, p.y);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    if (p.kind === "elixir_burst") {
      const r = Math.max(1.5, p.size);
      ctx.globalAlpha = alpha * 0.32;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(p.x - r * 0.28, p.y - r * 0.28, Math.max(0.8, r * 0.34), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.kind === "vapor_trail") {
      const r = Math.max(1.5, p.size);
      const dx = p.x - (p.prevX ?? p.x);
      const dy = p.y - (p.prevY ?? p.y);
      const tailX = p.x - dx * 2.8 - p.vx * 0.032;
      const tailY = p.y - dy * 2.8 - p.vy * 0.032;
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha * 0.34;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 2.1;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = p.brightColor ?? p.color;
      ctx.lineWidth = Math.max(1.1, r * 0.82);
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = p.brightColor ?? "#FFFFFF";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, r * 0.58), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.kind === "smoke") {
      const r = Math.max(3, p.size);
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(p.x - r * 0.35, p.y + r * 0.2, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.kind === "steam") {
      const r = Math.max(2, p.size);
      ctx.globalAlpha = alpha * 0.26;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawElixirBursts(ctx, particles) {
  const bursts = particles.elixirBursts;
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    if (!b.active) continue;
    const fade = Math.max(0, 1 - b.progress);
    const coreFade = Math.max(0, 1 - b.progress * 2.1);
    ctx.save();
    if (coreFade > 0.01) {
      const coreR = 14 + b.progress * 38;
      const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, coreR);
      grad.addColorStop(0, b.accent);
      grad.addColorStop(0.5, b.bright);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.globalAlpha = coreFade * 0.55;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, coreR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.strokeStyle = b.primary;
    ctx.globalAlpha = fade * 0.42;
    ctx.lineWidth = 5 + fade * 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.strokeStyle = b.bright;
    ctx.globalAlpha = fade * 0.92;
    ctx.lineWidth = 1.4 + fade * 2.2;
    ctx.stroke();
    const rayCount = 8;
    const innerR = Math.max(8, b.radius * 0.56);
    const outerR = b.radius * (1.06 + (1 - fade) * 0.14);
    ctx.lineCap = "round";
    for (let rIdx = 0; rIdx < rayCount; rIdx++) {
      const angle = b.rotation + Math.PI * 2 * rIdx / rayCount;
      const isGold = rIdx % 2 === 1;
      const rIn = isGold ? innerR * 1.12 : innerR;
      const rOut = isGold ? outerR * 0.92 : outerR;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(angle) * rIn, b.y + Math.sin(angle) * rIn);
      ctx.lineTo(b.x + Math.cos(angle) * rOut, b.y + Math.sin(angle) * rOut);
      ctx.strokeStyle = isGold ? b.accent : b.bright;
      ctx.globalAlpha = fade * (isGold ? 0.85 : 0.95);
      ctx.lineWidth = isGold ? 1.8 : 2.4;
      ctx.stroke();
    }
    ctx.restore();
  }
}
function drawPurificationPulse(ctx, particles) {
  const pulse = particles.purificationPulse;
  if (!pulse.active) return;
  const { originX, originY, radius, secondaryRadius, progress, palette } = pulse;
  const fade = Math.max(0, 1 - progress);
  const washFade = progress < 0.14 ? progress / 0.14 : Math.max(0, 1 - (progress - 0.14) / 0.86);
  ctx.save();
  ctx.fillStyle = palette.primary;
  ctx.globalAlpha = washFade * (0.14 + palette.intensity * 0.08);
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  if (radius > 4) {
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.primary;
    ctx.globalAlpha = fade * 0.32;
    ctx.lineWidth = 22 + palette.intensity * 10;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.bright;
    ctx.globalAlpha = fade * 0.88;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (secondaryRadius > 4) {
    ctx.beginPath();
    ctx.arc(originX, originY, secondaryRadius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = fade * 0.58;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = palette.bright;
  ctx.globalAlpha = washFade * 0.48;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, WORLD_WIDTH - 10, WORLD_HEIGHT - 10);
  ctx.restore();
}
function drawMovingPlatform(ctx, mp, t = 0) {
  ctx.save();
  const sx = mp.startX + mp.w / 2;
  const sy = mp.startY + mp.h / 2;
  const ex = mp.endX + mp.w / 2;
  const ey = mp.endY + mp.h / 2;
  ctx.strokeStyle = "rgba(196, 163, 102, 0.34)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#8F7343";
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.arc(ex, ey, 4, 0, Math.PI * 2);
  ctx.fill();
  // Hover thruster glow beneath moving barge
  const thrPulse = 0.25 + 0.14 * Math.sin(t * 9);
  ctx.fillStyle = `rgba(95, 216, 232, ${thrPulse})`;
  ctx.beginPath();
  ctx.ellipse(mp.x + 16, mp.y + mp.h + 4, 10, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(mp.x + mp.w - 16, mp.y + mp.h + 4, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // 3D beveled barge hull
  const hullGrad = ctx.createLinearGradient(mp.x, mp.y, mp.x, mp.y + mp.h);
  hullGrad.addColorStop(0, "#465E6E");
  hullGrad.addColorStop(0.6, "#2D3E4A");
  hullGrad.addColorStop(1, "#19242C");
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = "#C9A463";
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, mp.x, mp.y, mp.w, mp.h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#DECAA4";
  ctx.fillRect(mp.x + 3, mp.y + 1, mp.w - 6, 4);
  ctx.fillStyle = "#5FD8E8";
  ctx.fillRect(mp.x + 8, mp.y + 9, 6, 3);
  ctx.fillRect(mp.x + mp.w - 14, mp.y + 9, 6, 3);
  ctx.restore();
}
function drawSteamVent(ctx, vent, t) {
  ctx.save();
  ctx.fillStyle = "#5C3A23";
  ctx.strokeStyle = vent.state === "idle" ? "#A47143" : "#FFAD5C";
  ctx.lineWidth = 1.8;
  ctx.fillRect(vent.x, vent.baseY - 6, vent.w, 8);
  ctx.strokeRect(vent.x, vent.baseY - 6, vent.w, 8);
  ctx.fillStyle = vent.state === "erupt" ? "#FFE2B8" : "#261A12";
  for (let gx = vent.x + 6; gx < vent.x + vent.w - 6; gx += 9) {
    ctx.fillRect(gx, vent.baseY - 4, 4, 4);
  }
  if (vent.state === "telegraph") {
    const pulse = 0.2 + 0.22 * Math.sin(t * 24);
    ctx.fillStyle = `rgba(255, 138, 66, ${pulse})`;
    ctx.fillRect(vent.x + 4, vent.baseY - vent.h, vent.w - 8, vent.h - 6);
    ctx.strokeStyle = "rgba(255, 179, 98, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(vent.x + 4, vent.baseY - vent.h, vent.w - 8, vent.h - 6);
    ctx.setLineDash([]);
  } else if (vent.state === "erupt" && vent.intensity > 0.05) {
    const colH = vent.h * vent.intensity;
    const topY = vent.baseY - colH;
    ctx.fillStyle = "rgba(255, 130, 68, 0.34)";
    ctx.fillRect(vent.x + 3, topY, vent.w - 6, colH - 4);
    ctx.fillStyle = "rgba(255, 224, 184, 0.56)";
    ctx.fillRect(vent.x + vent.w * 0.28, topY, vent.w * 0.44, colH - 4);
    ctx.strokeStyle = "rgba(255, 245, 225, 0.75)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = t * 240;
    for (let i = 1; i <= 2; i++) {
      const lx = vent.x + vent.w * i / 3;
      ctx.beginPath();
      ctx.moveTo(lx, vent.baseY - 6);
      ctx.lineTo(lx, topY);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}
function drawSiltBasin(ctx, waterY, baseWaterY, tideAmplitude, t, waterRipples = [], player = null, reducedMotion = false) {
  ctx.save();
  if (tideAmplitude > 0) {
    const crestY = baseWaterY - tideAmplitude;
    ctx.strokeStyle = "rgba(218, 172, 96, 0.26)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(0, crestY);
    ctx.lineTo(WORLD_WIDTH, crestY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const waveSample = (x) => {
    const primary = Math.sin(x * 0.024 + t * 2.4) * 3.2 + Math.cos(x * 0.048 - t * 1.7) * 1.3;
    let rippleOffset = 0;
    for (let i = 0; i < waterRipples.length; i++) {
      const r = waterRipples[i];
      const dist = Math.abs(x - r.x);
      const radius = 18 + r.age * 140;
      const band = Math.max(0, 1 - Math.abs(dist - radius) / 36);
      const decay = Math.max(0, 1 - r.age / r.maxAge);
      rippleOffset += Math.sin((dist - radius) * 0.16) * band * decay * 7 * (r.strength ?? 1);
    }
    if (player) {
      const pcx = player.x + player.w / 2;
      const pBottom = player.y + player.h;
      const nearY = Math.abs(pBottom - waterY);
      if (nearY < 48) {
        const dx = Math.abs(x - pcx);
        if (dx < 85) {
          const proximity = (1 - nearY / 48) * (1 - dx / 85);
          rippleOffset += Math.sin(dx * 0.14 - t * 7) * proximity * 3.5;
        }
      }
    }
    return primary + rippleOffset;
  };
  // Far 3D depth water backplane (recessed slightly higher behind foreground crest)
  ctx.fillStyle = "rgba(32, 34, 28, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, WORLD_HEIGHT);
  for (let x = 0; x <= WORLD_WIDTH; x += 40) {
    const backWave = Math.sin(x * 0.02 - t * 1.4) * 2.2;
    ctx.lineTo(x, waterY - 6 + backWave);
  }
  ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
  ctx.closePath();
  ctx.fill();
  // Main 3D fluid silt basin with depth gradient & underwater caustics
  const waterGrad = ctx.createLinearGradient(0, waterY - 4, 0, WORLD_HEIGHT);
  waterGrad.addColorStop(0, "rgba(74, 58, 36, 0.92)");
  waterGrad.addColorStop(0.35, "rgba(49, 38, 25, 0.96)");
  waterGrad.addColorStop(1, "rgba(22, 18, 13, 0.99)");
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(0, WORLD_HEIGHT);
  for (let x = 0; x <= WORLD_WIDTH; x += 24) {
    ctx.lineTo(x, waterY + waveSample(x));
  }
  ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
  ctx.closePath();
  ctx.fill();
  // Subtle shimmering underwater caustic light ribbons & rising mineral bubbles
  if (!reducedMotion) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(182, 212, 198, 0.09)";
    ctx.lineWidth = 3;
    for (let cx = 60; cx < WORLD_WIDTH; cx += 130) {
      const shift = Math.sin(t * 1.1 + cx * 0.03) * 22;
      ctx.beginPath();
      ctx.moveTo(cx + shift, waterY + 6);
      ctx.quadraticCurveTo(cx + shift + 28, waterY + 34, cx + shift - 12, WORLD_HEIGHT);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(218, 186, 124, 0.24)";
    for (let bi = 0; bi < 10; bi++) {
      const bx = (bi * 137 + 42) % WORLD_WIDTH;
      const bProg = ((t * (0.28 + (bi % 3) * 0.09) + bi * 0.37) % 1);
      const by = WORLD_HEIGHT - bProg * Math.max(24, WORLD_HEIGHT - waterY);
      ctx.beginPath();
      ctx.arc(bx + Math.sin(t * 2 + bi) * 5, by, 1.5 + (bi % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Glowing surface meniscus + specular wave glints
  ctx.strokeStyle = tideAmplitude > 0 ? "rgba(232, 184, 104, 0.72)" : "rgba(214, 175, 112, 0.58)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 24) {
    const wy = waterY + waveSample(x);
    if (x === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 240, 206, 0.28)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([28, 62]);
  ctx.lineDashOffset = reducedMotion ? 0 : -t * 24;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
function computeBarrierVignetteMetrics(flash, reducedMotion = false) {
  if (!flash || !flash.active || !(flash.duration > 0)) {
    return {
      active: false,
      progress: 0,
      alpha: 0,
      innerRadius: 0,
      outerRadius: 0,
      primary: PHASE_PALETTE.cyan.fill,
      bright: PHASE_PALETTE.cyan.bright,
      glow: PHASE_PALETTE.cyan.glow,
    };
  }
  const progress = Math.max(0, Math.min(1, flash.elapsed / flash.duration));
  if (progress >= 1) {
    return {
      active: false,
      progress: 1,
      alpha: 0,
      innerRadius: 0,
      outerRadius: 0,
      primary: flash.primary,
      bright: flash.bright,
      glow: flash.glow,
    };
  }
  const attack = progress < 0.14 ? 1 - Math.pow(1 - progress / 0.14, 2) : 1;
  const decay = progress < 0.14 ? 1 : Math.pow(1 - (progress - 0.14) / 0.86, 2.1);
  const peakAlpha = reducedMotion ? 0.14 : 0.24;
  const alpha = peakAlpha * attack * decay;
  const pal = PHASE_PALETTE[flash.phase] ?? PHASE_PALETTE.cyan;

  return {
    active: alpha > 0.002,
    progress,
    alpha,
    innerRadius: Math.min(WORLD_WIDTH, WORLD_HEIGHT) * (reducedMotion ? 0.38 : 0.34 + 0.08 * progress),
    outerRadius: Math.hypot(WORLD_WIDTH / 2, WORLD_HEIGHT / 2) * 1.04,
    primary: pal.fill,
    bright: pal.bright,
    glow: pal.glow,
  };
}
function drawBarrierVignetteFlash(ctx, particles, reducedMotion = false) {
  const m = computeBarrierVignetteMetrics(particles.barrierVignette, reducedMotion);
  if (!m.active) return;

  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = m.alpha;
  const grad = ctx.createRadialGradient(cx, cy, m.innerRadius, cx, cy, m.outerRadius);
  grad.addColorStop(0, "rgba(0, 0, 0, 0)");
  grad.addColorStop(0.45, m.glow);
  grad.addColorStop(0.84, m.primary);
  grad.addColorStop(1, m.bright);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.restore();
}
const HEAT_FOG_THRESHOLD = 70;

function computeHeatFogOfWar(sim, isTitleMode = false, reducedMotion = false) {
  const heat = sim?.player?.heat;
  if (isTitleMode || !Number.isFinite(heat) || heat <= HEAT_FOG_THRESHOLD) {
    return {
      active: false,
      intensity: 0,
      playerX: sim?.player ? sim.player.x + sim.player.w / 2 : WORLD_WIDTH / 2,
      playerY: sim?.player ? sim.player.y + sim.player.h / 2 : WORLD_HEIGHT / 2,
      clearRadius: WORLD_WIDTH,
      fogOuterRadius: WORLD_WIDTH,
      outerOpacity: 0,
      steamVeilAlpha: 0,
    };
  }

  const normalized = clamp01((heat - HEAT_FOG_THRESHOLD) / (100 - HEAT_FOG_THRESHOLD));
  const intensity = 0.25 + 0.75 * Math.pow(normalized, 0.8);
  const breath = reducedMotion
    ? 0
    : Math.sin((sim.waterTime || 0) * 2.6) * 8 * (0.4 + 0.6 * normalized);
  const clearRadius = Math.max(115, 270 - 135 * Math.pow(normalized, 0.85) + breath);
  const fogOuterRadius = clearRadius + (210 - 65 * normalized);
  const outerOpacity = Math.min(0.94, 0.56 + 0.38 * intensity);
  const steamVeilAlpha = 0.08 + 0.14 * intensity;

  return {
    active: true,
    intensity,
    playerX: sim.player.x + sim.player.w / 2,
    playerY: sim.player.y + sim.player.h / 2,
    clearRadius,
    fogOuterRadius,
    outerOpacity,
    steamVeilAlpha,
  };
}

function drawHeatFogOfWar(ctx, sim, fog, reducedMotion = false) {
  if (!fog || !fog.active) return;

  ctx.save();
  // 1. Player-centered radial fog-of-war shroud obscuring distant aqueduct geometry
  const grad = ctx.createRadialGradient(
    fog.playerX,
    fog.playerY,
    fog.clearRadius,
    fog.playerX,
    fog.playerY,
    fog.fogOuterRadius
  );
  grad.addColorStop(0, "rgba(8, 13, 19, 0)");
  grad.addColorStop(0.45, `rgba(11, 17, 24, ${(fog.outerOpacity * 0.58).toFixed(3)})`);
  grad.addColorStop(1, `rgba(7, 11, 16, ${fog.outerOpacity.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Drifting thermal-steam haze pockets outside the player's clear pocket
  const t = reducedMotion ? 0 : sim.waterTime || 0;
  const puffCount = 6;
  for (let i = 0; i < puffCount; i++) {
    const angle = (Math.PI * 2 * i) / puffCount + t * (i % 2 === 0 ? 0.18 : -0.14);
    const dist = fog.fogOuterRadius * (0.85 + 0.28 * ((i * 37) % 5) / 4);
    const px = fog.playerX + Math.cos(angle) * dist;
    const py = fog.playerY + Math.sin(angle) * dist * 0.7;
    const pr = 175 + 45 * Math.sin(t * 1.4 + i);
    const puffGrad = ctx.createRadialGradient(px, py, 10, px, py, pr);
    const tint = i % 2 === 0 ? "44, 58, 70" : "138, 78, 52";
    puffGrad.addColorStop(0, `rgba(${tint}, ${fog.steamVeilAlpha.toFixed(3)})`);
    puffGrad.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = puffGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
  ctx.restore();
}

function drawCriticalVignette(ctx, sim) {
  const heatFactor = Math.max(0, (sim.player.heat - 74) / 26);
  const lowHpFactor = sim.player.integrity === 1 ? 0.3 : 0;
  const alpha = Math.min(0.38, Math.max(heatFactor * 0.34, lowHpFactor)) * (0.75 + 0.25 * Math.sin(sim.waterTime * 9));
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = `rgba(220, 62, 48, ${alpha})`;
  ctx.lineWidth = 26;
  ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.restore();
}
function drawHeatChromaticAberration(ctx, m) {
  const bandW = WORLD_WIDTH * m.edgeBandRatio;
  const bandH = WORLD_HEIGHT * m.edgeBandRatio * 0.85;
  const ox = m.offsetPx;
  const oy = m.verticalOffsetPx;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const leftRed = ctx.createLinearGradient(0, 0, bandW, 0);
  leftRed.addColorStop(0, `rgba(255, 58, 48, ${(m.redAlpha * 0.9).toFixed(3)})`);
  leftRed.addColorStop(0.38, `rgba(255, 118, 52, ${(m.amberAlpha * 0.72).toFixed(3)})`);
  leftRed.addColorStop(1, "rgba(255, 58, 48, 0)");
  ctx.fillStyle = leftRed;
  ctx.fillRect(0, 0, bandW, WORLD_HEIGHT);
  const leftCyan = ctx.createLinearGradient(ox * 1.4, 0, ox * 1.4 + bandW * 0.62, 0);
  leftCyan.addColorStop(0, `rgba(38, 224, 255, ${(m.cyanAlpha * 0.65).toFixed(3)})`);
  leftCyan.addColorStop(0.45, `rgba(64, 150, 255, ${(m.cyanAlpha * 0.28).toFixed(3)})`);
  leftCyan.addColorStop(1, "rgba(38, 224, 255, 0)");
  ctx.fillStyle = leftCyan;
  ctx.fillRect(ox * 1.4, 0, bandW * 0.62, WORLD_HEIGHT);
  const rightCyan = ctx.createLinearGradient(WORLD_WIDTH, 0, WORLD_WIDTH - bandW, 0);
  rightCyan.addColorStop(0, `rgba(34, 218, 255, ${(m.cyanAlpha * 0.92).toFixed(3)})`);
  rightCyan.addColorStop(0.42, `rgba(74, 146, 255, ${(m.cyanAlpha * 0.36).toFixed(3)})`);
  rightCyan.addColorStop(1, "rgba(34, 218, 255, 0)");
  ctx.fillStyle = rightCyan;
  ctx.fillRect(WORLD_WIDTH - bandW, 0, bandW, WORLD_HEIGHT);
  const rightRed = ctx.createLinearGradient(
    WORLD_WIDTH - ox * 1.4,
    0,
    WORLD_WIDTH - ox * 1.4 - bandW * 0.62,
    0
  );
  rightRed.addColorStop(0, `rgba(255, 62, 50, ${(m.redAlpha * 0.68).toFixed(3)})`);
  rightRed.addColorStop(0.45, `rgba(255, 134, 58, ${(m.amberAlpha * 0.36).toFixed(3)})`);
  rightRed.addColorStop(1, "rgba(255, 62, 50, 0)");
  ctx.fillStyle = rightRed;
  ctx.fillRect(WORLD_WIDTH - ox * 1.4 - bandW * 0.62, 0, bandW * 0.62, WORLD_HEIGHT);
  const topRed = ctx.createLinearGradient(0, 0, 0, bandH);
  topRed.addColorStop(0, `rgba(255, 68, 52, ${(m.redAlpha * 0.48).toFixed(3)})`);
  topRed.addColorStop(1, "rgba(255, 68, 52, 0)");
  ctx.fillStyle = topRed;
  ctx.fillRect(0, 0, WORLD_WIDTH, bandH);
  const bottomCyan = ctx.createLinearGradient(0, WORLD_HEIGHT, 0, WORLD_HEIGHT - bandH);
  bottomCyan.addColorStop(0, `rgba(38, 216, 255, ${(m.cyanAlpha * 0.5).toFixed(3)})`);
  bottomCyan.addColorStop(1, "rgba(38, 216, 255, 0)");
  ctx.fillStyle = bottomCyan;
  ctx.fillRect(0, WORLD_HEIGHT - bandH, WORLD_WIDTH, bandH);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = `rgba(255, 66, 54, ${(m.redAlpha * 1.15).toFixed(3)})`;
  ctx.strokeRect(2 - ox * 0.7, 2 - oy * 0.7, WORLD_WIDTH - 4, WORLD_HEIGHT - 4);
  ctx.strokeStyle = `rgba(42, 224, 255, ${(m.cyanAlpha * 1.15).toFixed(3)})`;
  ctx.strokeRect(2 + ox * 0.7, 2 + oy * 0.7, WORLD_WIDTH - 4, WORLD_HEIGHT - 4);
  ctx.restore();
}
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
export {
  HEAT_FOG_THRESHOLD,
  computeBarrierVignetteMetrics,
  computeEntityGroundShadow,
  computeHeatFogOfWar,
  computePhaseGhostMetrics,
  computePhaseSwitchEnergy,
  computePhaseSwitchShake,
  computeSmoothPhaseColor,
  computeViewportTransform,
  drawPhaseGhostTrails,
  drawPhaseGlyph,
  drawReplayGhost,
  lerpColorRGB,
  parseHexColor,
  renderScene,
  spawnAmbientParticles
};
