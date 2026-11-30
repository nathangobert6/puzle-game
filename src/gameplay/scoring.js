import { MIN_GROUP_SIZE } from './game-engine.js';
import { getDifficultyProgress } from './game-engine.js';

export const SCORING_CONFIG = Object.freeze({
  groupPoints: Object.freeze({
    3: 20,
    4: 40,
    5: 70,
    6: 105,
  }),
  extendedGroupStart: 7,
  extendedGroupIncrement: 40,
  startingMultiplier: 1,
  maxMultiplier: 15,
  feedbackThresholds: Object.freeze({
    pulzeMultiplier: 5,
    pulzeGroupSize: 8,
    megaMultiplier: 4,
    megaGroupSize: 7,
    comboMultiplier: 2,
    comboGroupSize: 6,
    greatGroupSize: 5,
  }),
});

export function calculateBaseScore(groupSize) {
  if (!Number.isInteger(groupSize) || groupSize < MIN_GROUP_SIZE) return 0;
  if (groupSize < SCORING_CONFIG.extendedGroupStart) {
    return SCORING_CONFIG.groupPoints[groupSize];
  }

  return (
    SCORING_CONFIG.groupPoints[6] +
    (groupSize - 6) * SCORING_CONFIG.extendedGroupIncrement
  );
}

export function calculateMoveScore(groupSize, multiplier) {
  if (!Number.isInteger(multiplier) || multiplier < 1) {
    throw new RangeError('Le multiplicateur doit être un entier positif.');
  }

  return calculateBaseScore(groupSize) * multiplier;
}

export function advanceMultiplier(multiplier, groupSize, score = 0) {
  if (!Number.isInteger(multiplier) || multiplier < 1) {
    throw new RangeError('Le multiplicateur doit être un entier positif.');
  }
  if (!Number.isInteger(groupSize) || groupSize < 1) {
    throw new RangeError('La taille du groupe doit être un entier positif.');
  }
  const difficulty = getDifficultyProgress(score);
  const requiredGroupSize =
    4 + Math.max(0, Math.min(1, (multiplier - 1) / 14)) * 3 + difficulty * 1.5;

  if (groupSize >= requiredGroupSize) {
    return Math.min(SCORING_CONFIG.maxMultiplier, multiplier + 1);
  }

  const comboPressure = multiplier >= 10 ? 1 : 0;
  const decaySteps =
    Math.floor(difficulty * (groupSize <= 3 ? 3 : 2)) + comboPressure;
  return Math.max(1, multiplier - decaySteps);
}


export function getComboMessage(groupSize, multiplier) {
  const { feedbackThresholds } = SCORING_CONFIG;
  if (
    multiplier >= feedbackThresholds.pulzeMultiplier ||
    groupSize >= feedbackThresholds.pulzeGroupSize
  ) {
    return 'PULZE';
  }
  if (
    multiplier >= feedbackThresholds.megaMultiplier ||
    groupSize >= feedbackThresholds.megaGroupSize
  ) {
    return 'MEGA';
  }
  if (
    multiplier >= feedbackThresholds.comboMultiplier ||
    groupSize >= feedbackThresholds.comboGroupSize
  ) {
    return 'COMBO';
  }
  if (groupSize >= feedbackThresholds.greatGroupSize) return 'GREAT';
  return null;
}
