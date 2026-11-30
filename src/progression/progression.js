import { getLevelUpTokenReward } from '../config/token-economy.js';
import { validateStatistics } from '../statistics/statistics.js';

export const PROGRESSION_CONFIG = Object.freeze({
  baseXpToNextLevel: 100,
  xpGrowthPerLevel: 25,
  scorePointsPerXp: 50,
  xpPerBlock: 2,
  xpPerComboLevel: 10,
  runCompletionXp: 20,
});

export function createInitialProgression() {
  return { level: 1, xp: 0, tokens: 0, tokenClaims: [], xpClaims: [] };
}

export function xpRequiredForLevel(level) {
  if (!Number.isSafeInteger(level) || level < 1) {
    throw new RangeError('Le niveau doit être un entier positif.');
  }

  const requiredXp =
    PROGRESSION_CONFIG.baseXpToNextLevel +
    (level - 1) * PROGRESSION_CONFIG.xpGrowthPerLevel;
  if (!Number.isSafeInteger(requiredXp)) {
    throw new RangeError('Le niveau dépasse la progression autorisée.');
  }

  return requiredXp;
}

export function validateProgression(progression) {
  if (!progression || typeof progression !== 'object') {
    throw new TypeError('La progression PULZE enregistrée est invalide.');
  }

  const { level, xp, tokens } = progression;
  const tokenClaims =
    progression.tokenClaims === undefined ? [] : progression.tokenClaims;
  const xpClaims = progression.xpClaims === undefined ? [] : progression.xpClaims;
  if (
    !Number.isSafeInteger(level) ||
    level < 1 ||
    !Number.isSafeInteger(xp) ||
    xp < 0 ||
    !Number.isSafeInteger(tokens) ||
    tokens < 0 ||
    !Array.isArray(tokenClaims) ||
    tokenClaims.some(
      (claim) =>
        !claim ||
        typeof claim.source !== 'string' ||
        claim.source.trim().length === 0 ||
        typeof claim.rewardId !== 'string' ||
        claim.rewardId.trim().length === 0 ||
        !Number.isSafeInteger(claim.amount) ||
        claim.amount < 1,
    ) ||
    new Set(tokenClaims.map(({ source, rewardId }) => `${source}:${rewardId}`)).size !==
      tokenClaims.length ||
    !Array.isArray(xpClaims) ||
    xpClaims.some(
      (claim) =>
        !claim ||
        typeof claim.source !== 'string' ||
        claim.source.trim().length === 0 ||
        typeof claim.rewardId !== 'string' ||
        claim.rewardId.trim().length === 0 ||
        !Number.isSafeInteger(claim.amount) ||
        claim.amount < 1,
    ) ||
    new Set(xpClaims.map(({ source, rewardId }) => `${source}:${rewardId}`)).size !==
      xpClaims.length
  ) {
    throw new TypeError('La progression PULZE enregistrée est invalide.');
  }

  if (xp >= xpRequiredForLevel(level)) {
    throw new RangeError('Les XP enregistrés dépassent le niveau actuel.');
  }

  // Absent on saves made before statistics existed; see ensureStatisticsSeeded.
  const statistics =
    progression.statistics === undefined ? {} : { statistics: validateStatistics(progression.statistics) };

  return { level, xp, tokens, tokenClaims, xpClaims, ...statistics };
}

export function calculateRunXp({ score, blocksCleared, bestCombo }) {
  if (
    !Number.isSafeInteger(score) ||
    score < 0 ||
    !Number.isSafeInteger(blocksCleared) ||
    blocksCleared < 0 ||
    !Number.isSafeInteger(bestCombo) ||
    bestCombo < 1
  ) {
    throw new RangeError('Les statistiques de partie sont invalides.');
  }

  const earnedXp =
    Math.floor(score / PROGRESSION_CONFIG.scorePointsPerXp) +
    blocksCleared * PROGRESSION_CONFIG.xpPerBlock +
    (bestCombo - 1) * PROGRESSION_CONFIG.xpPerComboLevel +
    PROGRESSION_CONFIG.runCompletionXp;
  if (!Number.isSafeInteger(earnedXp)) {
    throw new RangeError('Les XP gagnés dépassent la valeur autorisée.');
  }

  return earnedXp;
}

export function applyXpToProgression(currentProgression, earnedXp) {
  const progression = validateProgression(currentProgression);
  if (!Number.isSafeInteger(earnedXp) || earnedXp < 0) {
    throw new RangeError('Les XP gagnés doivent être un entier positif ou nul.');
  }

  let level = progression.level;
  let xp = progression.xp + earnedXp;
  if (!Number.isSafeInteger(xp)) {
    throw new RangeError('Les XP enregistrés dépassent la valeur autorisée.');
  }

  let levelsGained = 0;

  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    levelsGained += 1;
  }

  let tokensEarned = 0;
  for (let reachedLevel = progression.level + 1; reachedLevel <= level; reachedLevel += 1) {
    tokensEarned += getLevelUpTokenReward(reachedLevel);
  }
  const updatedProgression = validateProgression({
    level,
    xp,
    tokens: progression.tokens,
    tokenClaims: progression.tokenClaims,
    xpClaims: progression.xpClaims,
    statistics: progression.statistics,
  });

  return { progression: updatedProgression, levelsGained, tokensEarned };
}

export function applyRunProgression(currentProgression, runStats) {
  const earnedXp = calculateRunXp(runStats);
  return {
    ...applyXpToProgression(currentProgression, earnedXp),
    earnedXp,
  };
}
