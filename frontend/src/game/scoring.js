/**
 * Automatic gameplay performance score calculation and formatting helpers.
 */

const DIFFICULTY_MULTIPLIER = {
  Starter: 1.0,
  Standard: 1.1,
  Medium: 1.25,
  Hard: 1.5,
};

export function calculateRunScore(summary) {
  if (!summary || typeof summary !== 'object') {
    return 0;
  }
  const levelIndex = Number.isFinite(summary.levelIndex) ? Math.max(0, summary.levelIndex) : 0;
  const elapsed = Number.isFinite(summary.elapsed) ? Math.max(0, summary.elapsed) : 0;
  const isolatedCount = Number.isFinite(summary.isolatedCount) ? Math.max(0, summary.isolatedCount) : 0;
  const totalAlembics = Number.isFinite(summary.totalAlembics) ? Math.max(1, summary.totalAlembics) : 1;
  const integrity = Number.isFinite(summary.integrity) ? Math.max(0, summary.integrity) : 0;
  const peakHeat = Number.isFinite(summary.peakHeat) ? Math.max(0, Math.min(100, summary.peakHeat)) : 100;

  if (summary.outcome === 'victory') {
    const mult = DIFFICULTY_MULTIPLIER[summary.difficulty] ?? 1.0;
    const basePoints = Math.round((1000 + levelIndex * 150) * mult);
    const speedBonus = Math.round(Math.max(0, 800 - elapsed * 14));
    const integrityBonus = integrity * 200;
    const thermalBonus = Math.round(Math.max(0, (100 - peakHeat) * 4));
    return basePoints + speedBonus + integrityBonus + thermalBonus;
  }

  // Defeat attempt still rewards partial distillation progress
  const progressRatio = Math.min(1, isolatedCount / totalAlembics);
  const partialPoints = Math.round(progressRatio * 350);
  const survivalBonus = Math.round(Math.min(150, elapsed * 5));
  return partialPoints + survivalBonus;
}

export function getScoreGrade(score, outcome) {
  if (outcome !== 'victory') return 'D';
  if (score >= 2400) return 'S';
  if (score >= 2000) return 'A';
  if (score >= 1600) return 'B';
  return 'C';
}

export function getTotalScore(progress) {
  if (!progress || !progress.bestScores || typeof progress.bestScores !== 'object') {
    return 0;
  }
  let total = 0;
  for (const val of Object.values(progress.bestScores)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      total += Math.round(val);
    }
  }
  return total;
}

export function formatScore(score) {
  const safe = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
  return safe.toLocaleString('en-US');
}
