export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPhaseGlyphSvg(phase, size = 14, pal) {
  let shape = '';
  if (phase === 'red') {
    shape = `<polygon points="9,2.5 16,15 2,15" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`;
  } else if (phase === 'amber') {
    shape = `<polygon points="9,2 16,9 9,16 2,9" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`;
  } else {
    shape = `<circle cx="9" cy="9" r="6" fill="${pal.fill}" stroke="${pal.bright}" stroke-width="1.5" />`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 18 18" aria-hidden="true" class="shrink-0">${shape}</svg>`;
}
