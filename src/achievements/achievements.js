import { getLocalDateKey } from '../config/calendar.js';

const SPECIAL_TYPES = new Set(['bomb', 'line-pulse', 'color-pulse']);
const INTEGER_METRICS = Object.freeze([
  'gamesPlayed',
  'blocksDestroyed',
  'highestScore',
  'highestCombo',
  'specialBlocksUsed',
  'currentLevel',
  'gamesToday',
  'nightGames',
  'strongCombos',
]);

export const ACHIEVEMENT_CATEGORIES = Object.freeze([
  'SCORE',
  'COMBO',
  'BLOCKS',
  'SPECIALS',
  'GAMES',
  'PROGRESSION',
  'RARE',
]);

export const ACHIEVEMENTS = Object.freeze([
  { id: 'score-1000', name: 'FIRST THOUSAND', description: 'Reach 1,000 points in one game.', category: 'SCORE', metric: 'highestScore', target: 1000, reward: 50, unit: 'POINTS' },
  { id: 'high-score', name: 'HIGH SCORE', description: 'Reach 10,000 points in one game.', category: 'SCORE', metric: 'highestScore', target: 10000, reward: 100, unit: 'POINTS' },
  { id: 'mega-score', name: 'MEGA SCORE', description: 'Reach 50,000 points in one game.', category: 'SCORE', metric: 'highestScore', target: 50000, reward: 200, unit: 'POINTS' },
  { id: 'score-100000', name: 'SCORE ELITE', description: 'Reach 100,000 points in one game.', category: 'SCORE', metric: 'highestScore', target: 100000, reward: 500, unit: 'POINTS' },
  { id: 'score-250000', name: 'SCORE LEGEND', description: 'Reach 250,000 points in one game.', category: 'SCORE', metric: 'highestScore', target: 250000, reward: 1000, unit: 'POINTS' },
  { id: 'combo-3', name: 'COMBO SPARK', description: 'Reach a x3 multiplier.', category: 'COMBO', metric: 'highestCombo', target: 3, reward: 50, unit: 'COMBO' },
  { id: 'combo-5', name: 'COMBO FLOW', description: 'Reach a x5 multiplier.', category: 'COMBO', metric: 'highestCombo', target: 5, reward: 100, unit: 'COMBO' },
  { id: 'combo-master', name: 'COMBO MASTER', description: 'Reach a x10 multiplier.', category: 'COMBO', metric: 'highestCombo', target: 10, reward: 200, unit: 'COMBO' },
  { id: 'perfect-combo', name: 'PERFECT COMBO', description: 'Reach the x15 multiplier cap.', category: 'COMBO', metric: 'highestCombo', target: 15, reward: 500, unit: 'COMBO' },
  { id: 'blocks-100', name: 'BLOCK STARTER', description: 'Destroy 100 blocks.', category: 'BLOCKS', metric: 'blocksDestroyed', target: 100, reward: 50, unit: 'BLOCKS' },
  { id: 'destroyer', name: 'DESTROYER', description: 'Destroy 1,000 blocks.', category: 'BLOCKS', metric: 'blocksDestroyed', target: 1000, reward: 150, unit: 'BLOCKS' },
  { id: 'blocks-10000', name: 'BLOCK EXPERT', description: 'Destroy 10,000 blocks.', category: 'BLOCKS', metric: 'blocksDestroyed', target: 10000, reward: 500, unit: 'BLOCKS' },
  { id: 'blocks-50000', name: 'BLOCK LEGEND', description: 'Destroy 50,000 blocks.', category: 'BLOCKS', metric: 'blocksDestroyed', target: 50000, reward: 1000, unit: 'BLOCKS' },
  { id: 'special-5', name: 'SPECIAL MOMENT', description: 'Use 5 special blocks.', category: 'SPECIALS', metric: 'specialBlocksUsed', target: 5, reward: 50, unit: 'SPECIAL BLOCKS' },
  { id: 'special-25', name: 'SPECIAL FAN', description: 'Use 25 special blocks.', category: 'SPECIALS', metric: 'specialBlocksUsed', target: 25, reward: 100, unit: 'SPECIAL BLOCKS' },
  { id: 'specialist', name: 'SPECIALIST', description: 'Use 50 special blocks.', category: 'SPECIALS', metric: 'specialBlocksUsed', target: 50, reward: 200, unit: 'SPECIAL BLOCKS' },
  { id: 'special-100', name: 'SPECIAL PRO', description: 'Use 100 special blocks.', category: 'SPECIALS', metric: 'specialBlocksUsed', target: 100, reward: 500, unit: 'SPECIAL BLOCKS' },
  { id: 'special-500', name: 'SPECIAL LEGEND', description: 'Use 500 special blocks.', category: 'SPECIALS', metric: 'specialBlocksUsed', target: 500, reward: 1000, unit: 'SPECIAL BLOCKS' },
  { id: 'first-pulze', name: 'FIRST PULZE', description: 'Play your first game.', category: 'GAMES', metric: 'gamesPlayed', target: 1, reward: 50, unit: 'GAMES' },
  { id: 'games-10', name: 'ONE MORE TIME', description: 'Play 10 games.', category: 'GAMES', metric: 'gamesPlayed', target: 10, reward: 100, unit: 'GAMES' },
  { id: 'pulze-addict', name: 'PULZE ADDICT', description: 'Play 50 games.', category: 'GAMES', metric: 'gamesPlayed', target: 50, reward: 200, unit: 'GAMES' },
  { id: 'games-100', name: 'HUNDRED CLUB', description: 'Play 100 games.', category: 'GAMES', metric: 'gamesPlayed', target: 100, reward: 500, unit: 'GAMES' },
  { id: 'games-500', name: 'PULZE FOREVER', description: 'Play 500 games.', category: 'GAMES', metric: 'gamesPlayed', target: 500, reward: 1000, unit: 'GAMES' },
  { id: 'level-5', name: 'LEVEL FIVE', description: 'Reach level 5.', category: 'PROGRESSION', metric: 'currentLevel', target: 5, reward: 100, unit: 'LEVEL' },
  { id: 'level-10', name: 'LEVEL TEN', description: 'Reach level 10.', category: 'PROGRESSION', metric: 'currentLevel', target: 10, reward: 200, unit: 'LEVEL' },
  { id: 'level-25', name: 'LEVEL TWENTY-FIVE', description: 'Reach level 25.', category: 'PROGRESSION', metric: 'currentLevel', target: 25, reward: 500, unit: 'LEVEL' },
  { id: 'level-50', name: 'LEVEL FIFTY', description: 'Reach level 50.', category: 'PROGRESSION', metric: 'currentLevel', target: 50, reward: 1000, unit: 'LEVEL' },
  { id: 'one-more-pulze', name: 'ONE MORE PULZE', description: 'Play 10 games in one local day.', category: 'RARE', metric: 'gamesToday', target: 10, reward: 200, unit: 'GAMES TODAY' },
  { id: 'night-pulze', name: 'NIGHT PULZE', description: 'Play a game between midnight and 5 AM.', category: 'RARE', metric: 'nightGames', target: 1, reward: 100, unit: 'NIGHT GAMES' },
  { id: 'combo-machine', name: 'COMBO MACHINE', description: 'Make 10 moves at x5 combo or higher.', category: 'RARE', metric: 'strongCombos', target: 10, reward: 300, unit: 'STRONG COMBOS' },
  { id: 'full-arsenal', name: 'FULL ARSENAL', description: 'Use all 3 types of special blocks.', category: 'RARE', metric: 'specialTypesCount', target: 3, reward: 200, unit: 'SPECIAL TYPES' },
]);

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map(({ id }) => id));

export function createInitialAchievementProgress() {
  return {
    metrics: {
      gamesPlayed: 0,
      blocksDestroyed: 0,
      highestScore: 0,
      highestCombo: 1,
      specialBlocksUsed: 0,
      currentLevel: 1,
      gamesToday: 0,
      gamesTodayDateKey: '',
      nightGames: 0,
      strongCombos: 0,
      specialTypesUsed: [],
    },
    unlockedAchievementIds: [],
  };
}

export function validateAchievementProgress(progress) {
  if (!progress || typeof progress !== 'object' || !progress.metrics) {
    throw new TypeError('PULZE achievement progress is invalid.');
  }

  const previous = progress.metrics;
  const defaults = createInitialAchievementProgress().metrics;
  const metrics = { ...defaults, ...previous };
  if (
    INTEGER_METRICS.some(
      (key) =>
        !Number.isSafeInteger(metrics[key]) ||
        metrics[key] < (key === 'highestCombo' || key === 'currentLevel' ? 1 : 0),
    ) ||
    (metrics.gamesTodayDateKey !== '' &&
      !/^\d{4}-\d{2}-\d{2}$/.test(metrics.gamesTodayDateKey)) ||
    !Array.isArray(metrics.specialTypesUsed) ||
    metrics.specialTypesUsed.some((type) => !SPECIAL_TYPES.has(type)) ||
    new Set(metrics.specialTypesUsed).size !== metrics.specialTypesUsed.length ||
    !Array.isArray(progress.unlockedAchievementIds) ||
    progress.unlockedAchievementIds.some((id) => !ACHIEVEMENT_IDS.has(id)) ||
    new Set(progress.unlockedAchievementIds).size !== progress.unlockedAchievementIds.length
  ) {
    throw new TypeError('PULZE achievement progress is invalid.');
  }

  return {
    metrics: { ...metrics, specialTypesUsed: [...metrics.specialTypesUsed] },
    unlockedAchievementIds: [...progress.unlockedAchievementIds],
  };
}

export function applyAchievementActivity(currentProgress, activity) {
  const progress = validateAchievementProgress(currentProgress);
  const {
    gamesPlayed = 0,
    blocksDestroyed = 0,
    score = 0,
    combo = 1,
    specialBlocksUsed = 0,
    currentLevel = 1,
    nightGames = 0,
    specialTypesUsed = [],
    activityDateKey = getLocalDateKey(),
  } = activity;

  if (
    !Number.isSafeInteger(gamesPlayed) ||
    gamesPlayed < 0 ||
    !Number.isSafeInteger(blocksDestroyed) ||
    blocksDestroyed < 0 ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    !Number.isSafeInteger(combo) ||
    combo < 1 ||
    !Number.isSafeInteger(specialBlocksUsed) ||
    specialBlocksUsed < 0 ||
    !Number.isSafeInteger(currentLevel) ||
    currentLevel < 1 ||
    !Number.isSafeInteger(nightGames) ||
    nightGames < 0 ||
    !Array.isArray(specialTypesUsed) ||
    specialTypesUsed.some((type) => !SPECIAL_TYPES.has(type)) ||
    typeof activityDateKey !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(activityDateKey)
  ) {
    throw new RangeError('PULZE achievement activity is invalid.');
  }

  const sameDay = progress.metrics.gamesTodayDateKey === activityDateKey;
  const gamesToday = (sameDay ? progress.metrics.gamesToday : 0) + gamesPlayed;
  const allSpecialTypes = new Set([
    ...progress.metrics.specialTypesUsed,
    ...specialTypesUsed,
  ]);
  const metrics = {
    ...progress.metrics,
    gamesPlayed: progress.metrics.gamesPlayed + gamesPlayed,
    blocksDestroyed: progress.metrics.blocksDestroyed + blocksDestroyed,
    highestScore: Math.max(progress.metrics.highestScore, score),
    highestCombo: Math.max(progress.metrics.highestCombo, combo),
    specialBlocksUsed: progress.metrics.specialBlocksUsed + specialBlocksUsed,
    currentLevel: Math.max(progress.metrics.currentLevel, currentLevel),
    gamesToday,
    gamesTodayDateKey: gamesPlayed > 0 ? activityDateKey : progress.metrics.gamesTodayDateKey,
    nightGames: progress.metrics.nightGames + nightGames,
    strongCombos: progress.metrics.strongCombos + (combo >= 5 ? 1 : 0),
    specialTypesUsed: [...allSpecialTypes],
  };

  if (
    INTEGER_METRICS.some(
      (key) =>
        !Number.isSafeInteger(metrics[key]) ||
        metrics[key] < (key === 'highestCombo' || key === 'currentLevel' ? 1 : 0),
    )
  ) {
    throw new RangeError('PULZE achievement activity exceeds the supported range.');
  }

  return validateAchievementProgress({
    metrics,
    unlockedAchievementIds: progress.unlockedAchievementIds,
  });
}

export function getAchievementEntries(progress, date = new Date()) {
  const validProgress = validateAchievementProgress(progress);
  const metrics = { ...validProgress.metrics };
  if (metrics.gamesTodayDateKey !== getLocalDateKey(date)) metrics.gamesToday = 0;
  metrics.specialTypesCount = metrics.specialTypesUsed.length;

  return ACHIEVEMENTS.map((achievement) => {
    const current = metrics[achievement.metric];
    return {
      ...achievement,
      current: Math.min(current, achievement.target),
      unlocked: validProgress.unlockedAchievementIds.includes(achievement.id),
    };
  });
}
