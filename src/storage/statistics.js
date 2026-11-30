import { loadAchievementProgress } from './achievements.js';
import { loadMissionProgress } from './missions.js';
import { loadBestScore } from './best-score.js';
import { loadDailyChallenge } from './daily-challenge.js';
import { loadProgression, saveProgression } from './progression.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';
import {
  applyStatisticsUpdate,
  createStatisticsFromLegacyTotals,
} from '../statistics/statistics.js';

// Lifetime score from the pre-progression statistics system. Read once, during seeding.
const LEGACY_STORAGE_KEY = 'pulze.statistics.v1';

function loadLegacyTotalScore(storage) {
  const legacy = loadValidatedJSON(
    storage,
    LEGACY_STORAGE_KEY,
    () => ({ totalScore: 0 }),
    (value) => {
      if (!value || typeof value !== 'object' || !Number.isSafeInteger(value.totalScore) || value.totalScore < 0) {
        throw new TypeError('PULZE statistics are invalid.');
      }
      return { totalScore: value.totalScore };
    },
  );
  return legacy.totalScore;
}

// Runs before any gameplay write so legacy totals are never counted twice.
export function ensureStatisticsSeeded(storage) {
  storage = createSafeStorage(storage);
  const progression = loadProgression(storage);
  if (progression.statistics) return progression;

  const achievementMetrics = loadAchievementProgress(storage).metrics;
  const missionMetrics = loadMissionProgress(storage).metrics;
  const gamesStarted = Math.max(achievementMetrics.gamesPlayed, missionMetrics.gamesPlayed);
  const statistics = createStatisticsFromLegacyTotals({
    gamesStarted,
    blocksDestroyed: Math.max(achievementMetrics.blocksDestroyed, missionMetrics.blocksDestroyed),
    bestCombo: gamesStarted === 0
      ? 0
      : Math.max(achievementMetrics.highestCombo, missionMetrics.highestCombo),
    totalScore: loadLegacyTotalScore(storage),
  });
  return saveProgression({ ...progression, statistics }, storage);
}

export function recordStatisticsUpdate(update, storage) {
  storage = createSafeStorage(storage);
  const progression = ensureStatisticsSeeded(storage);
  const statistics = applyStatisticsUpdate(progression.statistics, update);
  return saveProgression({ ...progression, statistics }, storage).statistics;
}

export function loadStatistics(storage) {
  storage = createSafeStorage(storage);
  const progression = ensureStatisticsSeeded(storage);
  const statistics = progression.statistics;
  const daily = loadDailyChallenge(storage);
  const totalTokensEarned = progression.tokenClaims.reduce((total, claim) => {
    const earned = total + claim.amount;
    if (!Number.isSafeInteger(earned)) {
      throw new RangeError('The total earned token count exceeds the supported range.');
    }
    return earned;
  }, 0);
  const gamesStarted = statistics.gamesStarted;

  return {
    ...statistics,
    bestScore: loadBestScore(storage),
    averageScore: gamesStarted === 0 ? 0 : Math.floor(statistics.totalScore / gamesStarted),
    averageRunDurationMs: gamesStarted === 0 ? 0 : Math.floor(statistics.playTimeMs / gamesStarted),
    currentLevel: progression.level,
    xp: progression.xp,
    totalTokensEarned,
    dailyBestScore: daily.bestScore,
    dailyStreak: daily.streak,
    bestDailyStreak: Math.max(statistics.bestDailyStreak, daily.streak),
  };
}
