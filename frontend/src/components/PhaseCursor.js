import { PHASE_PALETTE } from '../game/types.js';

export function initPhaseCursor(initialPhase) {
  const root = document.getElementById('phase-cursor');
  const pal = PHASE_PALETTE[initialPhase] ?? PHASE_PALETTE.cyan;

  if (root) {
    root.dataset.phase = initialPhase;
    root.style.setProperty('--cursor-fill', pal.fill);
    root.style.setProperty('--cursor-bright', pal.bright);
    root.style.setProperty('--cursor-dark', pal.dark);
    root.style.setProperty('--cursor-glow', pal.glow);
  }

  const phaseBadge = document.getElementById('cursor-phase-badge');
  if (phaseBadge) {
    const nodes = phaseBadge.children;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      el.style.opacity = el.dataset.glyph === initialPhase ? '0.9' : '0';
    }
  }

  return {
    root,
    ringWrap: document.getElementById('cursor-ring-wrap'),
    ringSpin: document.getElementById('cursor-ring-spin'),
    innerRing: document.getElementById('cursor-inner-ring'),
    glow: document.getElementById('cursor-glow'),
    ticks: document.getElementById('cursor-ticks'),
    coreWrap: document.getElementById('cursor-core-wrap'),
    coreShape: document.getElementById('cursor-core-shape'),
    phaseBadge,
  };
}

export function applyCursorDom(refs, m) {
  const root = refs.root;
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

  if (refs.ringWrap) {
    refs.ringWrap.style.transform = `translate3d(${m.ringX.toFixed(2)}px, ${m.ringY.toFixed(2)}px, 0) scale(${m.outerScale.toFixed(4)})`;
  }
  if (refs.ringSpin) {
    refs.ringSpin.setAttribute('transform', `rotate(${m.outerRotationDeg.toFixed(2)} 24 24)`);
  }
  if (refs.innerRing) {
    refs.innerRing.setAttribute('opacity', m.innerRingOpacity.toFixed(3));
    refs.innerRing.setAttribute(
      'transform',
      `translate(24 24) scale(${m.innerRingScale.toFixed(3)}) translate(-24 -24)`
    );
  }
  if (refs.glow) {
    refs.glow.setAttribute('opacity', m.glowOpacity.toFixed(3));
  }
  if (refs.ticks) {
    const tickScale = 1 - m.tickInset * 0.036;
    refs.ticks.setAttribute(
      'transform',
      `translate(24 24) scale(${tickScale.toFixed(3)}) translate(-24 -24)`
    );
  }
  if (refs.coreWrap) {
    refs.coreWrap.style.transform = `translate3d(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px, 0)`;
  }
  if (refs.coreShape) {
    refs.coreShape.setAttribute(
      'transform',
      `translate(16 16) rotate(${m.coreRotationDeg.toFixed(2)}) scale(${m.coreScaleX.toFixed(3)} ${m.coreScaleY.toFixed(3)}) translate(-16 -16)`
    );
  }
  if (refs.phaseBadge) {
    const nodes = refs.phaseBadge.children;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      el.style.opacity = el.dataset.glyph === m.phase ? '0.9' : '0';
    }
  }
}
