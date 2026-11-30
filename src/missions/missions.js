import {
  getLocalDateKey,
  getLocalWeekKey,
  sortByStableHash,
} from '../config/calendar.js';

export const MISSIONS = Object.freeze([
  {
    id: 'play-5-games',
    name: 'FIRST PULZE',
    description: 'Play 5 games.',
    metric: 'gamesPlayed',
    target: 5,
    reward: 30,
    unit: 'GAMES',
  },
  {
    id: 'destroy-100-blocks',
    name: 'DESTROYER',
    description: 'Destroy 100 blocks.',
    metric: 'blocksDestroyed',
    target: 100,
    reward: 50,
    unit: 'BLOCKS',
  },
  {
    id: 'score-5000',
    name: 'SCORER',
    description: 'Reach 5,000 points in one game.',
    metric: 'highestScore',
    target: 5000,
    reward: 50,
    unit: 'POINTS',
  },
  {
    id: 'combo-5',
    name: 'COMBO STARTER',
    description: 'Reach a combo multiplier of x5.',
    metric: 'highestCombo',
    target: 5,
    reward: 40,
    unit: 'COMBO',
  },
  {
    id: 'destroy-10-specials',
    name: 'SPECIALIST',
    description: 'Activate and destroy 10 special blocks.',
    metric: 'specialBlocksDestroyed',
    target: 10,
    reward: 50,
    unit: 'SPECIAL BLOCKS',
  },
  {
    id: 'play-20-games',
    name: 'PULZE REGULAR',
    description: 'Play 20 games.',
    metric: 'gamesPlayed',
    target: 20,
    reward: 75,
    unit: 'GAMES',
  },
  {
    id: 'score-10000',
    name: 'HIGH SCORER',
    description: 'Reach 10,000 points in one game.',
    metric: 'highestScore',
    target: 10000,
    reward: 75,
    unit: 'POINTS',
  },
  {
    id: 'combo-10',
    name: 'COMBO MASTER',
    description: 'Reach a combo multiplier of x10.',
    metric: 'highestCombo',
    target: 10,
    reward: 100,
    unit: 'COMBO',
  },
]);

export const ROTATING_MISSION_TIERS = Object.freeze(['easy', 'medium', 'hard', 'expert']);

const ROTATING_REWARDS = Object.freeze({
  daily: Object.freeze({
    easy: Object.freeze({ xp: 50, tokens: 25 }),
    medium: Object.freeze({ xp: 100, tokens: 50 }),
    hard: Object.freeze({ xp: 200, tokens: 100 }),
    expert: Object.freeze({ xp: 400, tokens: 200 }),
  }),
  weekly: Object.freeze({
    easy: Object.freeze({ xp: 300, tokens: 50 }),
    medium: Object.freeze({ xp: 500, tokens: 100 }),
    hard: Object.freeze({ xp: 700, tokens: 200 }),
    expert: Object.freeze({ xp: 1000, tokens: 300 }),
  }),
});

// Metrics that keep their best value (max) instead of accumulating (sum).
export const ROTATING_MAX_METRICS = new Set([
  'highestRunScore',
  'highestCombo',
  'noBoosterRunScore',
  'runBlocksDestroyed',
  'runCombosCompleted',
  'largestGroup',
]);

const ROTATING_TEMPLATES = Object.freeze([
  {
    template: 'play-games',
    category: 'games',
    metric: 'gamesPlayed',
    unit: 'GAMES',
    targets: {
      daily: { easy: 2, medium: 5, hard: 10, expert: 15 },
      weekly: { easy: 10, medium: 25, hard: 50, expert: 75 },
    },
  },
  {
    template: 'destroy-blocks',
    category: 'games',
    metric: 'blocksDestroyed',
    unit: 'BLOCKS',
    targets: {
      daily: { easy: 50, medium: 250, hard: 500, expert: 1000 },
      weekly: { easy: 500, medium: 1000, hard: 2000, expert: 3000 },
    },
  },
  {
    template: 'earn-points',
    category: 'games',
    metric: 'totalScore',
    unit: 'POINTS',
    targets: {
      daily: { easy: 5000, medium: 10000, hard: 25000, expert: 50000 },
      weekly: { easy: 25000, medium: 50000, hard: 100000, expert: 150000 },
    },
  },
  {
    template: 'make-combos',
    category: 'games',
    metric: 'combosCompleted',
    unit: 'COMBOS',
    targets: {
      daily: { easy: 2, medium: 5, hard: 10, expert: 15 },
      weekly: { easy: 10, medium: 20, hard: 40, expert: 60 },
    },
  },
  {
    template: 'combo-multiplier',
    category: 'games',
    metric: 'highestCombo',
    unit: 'COMBO',
    targets: {
      daily: { easy: 5, medium: 10, expert: 15 },
      weekly: { easy: 5, medium: 10, expert: 15 },
    },
  },
  {
    template: 'use-boosters',
    category: 'games',
    metric: 'boostersUsed',
    unit: 'BOOSTERS',
    targets: {
      daily: { easy: 1, medium: 3, hard: 5, expert: 8 },
      weekly: { easy: 5, medium: 10, hard: 20, expert: 30 },
    },
  },
  {
    template: 'run-points',
    category: 'performance',
    metric: 'highestRunScore',
    unit: 'POINTS',
    targets: {
      daily: { easy: 2500, medium: 5000, hard: 10000, expert: 15000 },
      weekly: { easy: 5000, medium: 10000, hard: 15000, expert: 25000 },
    },
  },
  {
    template: 'run-blocks',
    category: 'performance',
    metric: 'runBlocksDestroyed',
    unit: 'BLOCKS',
    targets: {
      daily: { easy: 30, medium: 60, hard: 100, expert: 150 },
      weekly: { easy: 60, medium: 100, hard: 150, expert: 200 },
    },
  },
  {
    template: 'no-booster-points',
    category: 'performance',
    metric: 'noBoosterRunScore',
    unit: 'POINTS',
    targets: {
      daily: { easy: 2000, medium: 4000, hard: 7000, expert: 10000 },
      weekly: { easy: 3000, medium: 6000, hard: 10000, expert: 15000 },
    },
  },
  {
    template: 'big-group',
    category: 'performance',
    metric: 'largestGroup',
    unit: 'BLOCKS',
    targets: {
      daily: { easy: 5, medium: 6, hard: 8, expert: 10 },
      weekly: { easy: 5, medium: 6, hard: 8, expert: 10 },
    },
  },
  {
    template: 'run-combos',
    category: 'performance',
    metric: 'runCombosCompleted',
    unit: 'COMBOS',
    targets: {
      daily: { easy: 2, medium: 3, hard: 5, expert: 8 },
      weekly: { easy: 3, medium: 5, hard: 8, expert: 12 },
    },
  },
  {
    template: 'bomb-uses',
    category: 'special',
    metric: 'bombUsed',
    unit: 'TIMES',
    targets: {
      daily: { easy: 1, medium: 2, hard: 3, expert: 5 },
      weekly: { easy: 3, medium: 5, hard: 8, expert: 12 },
    },
  },
  {
    template: 'line-pulse-uses',
    category: 'special',
    metric: 'linePulseUsed',
    unit: 'TIMES',
    targets: {
      daily: { easy: 1, medium: 2, hard: 3, expert: 5 },
      weekly: { easy: 3, medium: 5, hard: 8, expert: 12 },
    },
  },
  {
    template: 'color-pulse-uses',
    category: 'special',
    metric: 'colorPulseUsed',
    unit: 'TIMES',
    targets: {
      daily: { easy: 1, medium: 2, hard: 3, expert: 5 },
      weekly: { easy: 3, medium: 5, hard: 8, expert: 12 },
    },
  },
  {
    template: 'shop-purchases',
    category: 'special',
    metric: 'shopPurchases',
    unit: 'ITEMS',
    targets: {
      daily: { easy: 1, medium: 2, hard: 3, expert: 4 },
      weekly: { easy: 2, medium: 4, hard: 6, expert: 8 },
    },
  },
  {
    template: 'equip-cosmetic',
    category: 'special',
    metric: 'cosmeticsEquipped',
    unit: 'COSMETIC',
    targets: {
      daily: { easy: 1 },
      weekly: { easy: 1, medium: 2 },
    },
  },
  {
    template: 'daily-challenge',
    category: 'special',
    metric: 'dailyChallengePlays',
    unit: 'CHALLENGE',
    targets: {
      daily: { easy: 1 },
      weekly: { easy: 2, medium: 4, hard: 7 },
    },
  },
]);

function buildRotatingPool(period) {
  return Object.freeze(
    ROTATING_TEMPLATES.flatMap(({ template, category, metric, unit, targets }) =>
      Object.entries(targets[period]).map(([difficulty, target]) =>
        Object.freeze({
          id: `${period}-${template}-${difficulty}`,
          template,
          family: template,
          category,
          metric,
          target,
          unit,
          difficulty,
          period,
        }),
      ),
    ),
  );
}

// Anciennes entrées : conservées pour que les progressions déjà sauvegardées restent valides.
const LEGACY_DAILY_MISSIONS = Object.freeze([
  { id: 'daily-play-2', name: 'QUICK START', description: 'Play 2 games today.', metric: 'gamesPlayed', target: 2, unit: 'GAMES', difficulty: 'easy', category: 'games' },
  { id: 'daily-destroy-50', name: 'BLOCK BREAKER', description: 'Destroy 50 blocks today.', metric: 'blocksDestroyed', target: 50, unit: 'BLOCKS', difficulty: 'easy', category: 'blocks' },
  { id: 'daily-combo-2', name: 'COMBO RHYTHM', description: 'Make 2 combo moves today.', metric: 'combosCompleted', target: 2, unit: 'COMBOS', difficulty: 'easy', category: 'combos' },
  { id: 'daily-score-2500', name: 'SCORE SURGE', description: 'Reach 2,500 points in one game today.', metric: 'highestRunScore', target: 2500, unit: 'POINTS', difficulty: 'easy', category: 'score' },
  { id: 'daily-special-3', name: 'SPECIAL TOUCH', description: 'Use 3 special blocks today.', metric: 'specialBlocksUsed', target: 3, unit: 'SPECIAL BLOCKS', difficulty: 'easy', category: 'specials' },
  { id: 'daily-play-5', name: 'REGULAR PLAYER', description: 'Play 5 games today.', metric: 'gamesPlayed', target: 5, unit: 'GAMES', difficulty: 'medium', category: 'games' },
  { id: 'daily-destroy-250', name: 'BLOCK STORM', description: 'Destroy 250 blocks today.', metric: 'blocksDestroyed', target: 250, unit: 'BLOCKS', difficulty: 'medium', category: 'blocks' },
  { id: 'daily-combo-5', name: 'COMBO STARTER', description: 'Reach a x5 multiplier today.', metric: 'highestCombo', target: 5, unit: 'COMBO', difficulty: 'medium', category: 'combos' },
  { id: 'daily-score-5000', name: 'HIGH SCORER', description: 'Reach 5,000 points in one game today.', metric: 'highestRunScore', target: 5000, unit: 'POINTS', difficulty: 'medium', category: 'score' },
  { id: 'daily-special-3-medium', name: 'SPECIALIST', description: 'Use 3 special blocks today.', metric: 'specialBlocksUsed', target: 3, unit: 'SPECIAL BLOCKS', difficulty: 'medium', category: 'specials' },
  { id: 'daily-total-score-10000', name: 'POINTS IN MOTION', description: 'Earn 10,000 points today.', metric: 'totalScore', target: 10000, unit: 'POINTS', difficulty: 'medium', category: 'total-score' },
  { id: 'daily-play-10', name: 'PULZE SESSION', description: 'Play 10 games today.', metric: 'gamesPlayed', target: 10, unit: 'GAMES', difficulty: 'hard', category: 'games' },
  { id: 'daily-destroy-500', name: 'DESTROYER', description: 'Destroy 500 blocks today.', metric: 'blocksDestroyed', target: 500, unit: 'BLOCKS', difficulty: 'hard', category: 'blocks' },
  { id: 'daily-combo-10', name: 'COMBO MASTER', description: 'Reach a x10 multiplier today.', metric: 'highestCombo', target: 10, unit: 'COMBO', difficulty: 'hard', category: 'combos' },
  { id: 'daily-score-15000', name: 'SCORE LEGEND', description: 'Reach 15,000 points in one game today.', metric: 'highestRunScore', target: 15000, unit: 'POINTS', difficulty: 'hard', category: 'score' },
  { id: 'daily-special-10', name: 'SPECIAL POWER', description: 'Use 10 special blocks today.', metric: 'specialBlocksUsed', target: 10, unit: 'SPECIAL BLOCKS', difficulty: 'hard', category: 'specials' },
  { id: 'daily-total-score-25000', name: 'POINTS OVERDRIVE', description: 'Earn 25,000 points today.', metric: 'totalScore', target: 25000, unit: 'POINTS', difficulty: 'hard', category: 'total-score' },
]);

const LEGACY_WEEKLY_MISSIONS = Object.freeze([
  { id: 'weekly-play-10', name: 'WEEKLY WARM-UP', description: 'Play 10 games this week.', metric: 'gamesPlayed', target: 10, unit: 'GAMES', difficulty: 'easy', category: 'games' },
  { id: 'weekly-destroy-500', name: 'BLOCK COLLECTOR', description: 'Destroy 500 blocks this week.', metric: 'blocksDestroyed', target: 500, unit: 'BLOCKS', difficulty: 'easy', category: 'blocks' },
  { id: 'weekly-combo-10', name: 'COMBO GROOVE', description: 'Make 10 combo moves this week.', metric: 'combosCompleted', target: 10, unit: 'COMBOS', difficulty: 'easy', category: 'combos' },
  { id: 'weekly-score-25000', name: 'WEEKLY POINTS', description: 'Earn 25,000 points this week.', metric: 'totalScore', target: 25000, unit: 'POINTS', difficulty: 'easy', category: 'total-score' },
  { id: 'weekly-special-10', name: 'SPECIAL TOUCH', description: 'Use 10 special blocks this week.', metric: 'specialBlocksUsed', target: 10, unit: 'SPECIAL BLOCKS', difficulty: 'easy', category: 'specials' },
  { id: 'weekly-score-runs-1', name: 'RISING STAR', description: 'Finish a game with at least 10,000 points.', metric: 'highScoreRuns', target: 1, unit: 'GAMES', difficulty: 'easy', category: 'high-score-runs' },
  { id: 'weekly-play-25', name: 'WEEKLY REGULAR', description: 'Play 25 games this week.', metric: 'gamesPlayed', target: 25, unit: 'GAMES', difficulty: 'medium', category: 'games' },
  { id: 'weekly-destroy-1000', name: 'BLOCK MASTER', description: 'Destroy 1,000 blocks this week.', metric: 'blocksDestroyed', target: 1000, unit: 'BLOCKS', difficulty: 'medium', category: 'blocks' },
  { id: 'weekly-combo-20', name: 'COMBO MACHINE', description: 'Make 20 combo moves this week.', metric: 'combosCompleted', target: 20, unit: 'COMBOS', difficulty: 'medium', category: 'combos' },
  { id: 'weekly-score-50000', name: 'WEEKLY HIGH SCORE', description: 'Earn 50,000 points this week.', metric: 'totalScore', target: 50000, unit: 'POINTS', difficulty: 'medium', category: 'total-score' },
  { id: 'weekly-special-25', name: 'SPECIALIST WEEK', description: 'Use 25 special blocks this week.', metric: 'specialBlocksUsed', target: 25, unit: 'SPECIAL BLOCKS', difficulty: 'medium', category: 'specials' },
  { id: 'weekly-score-runs-3', name: 'THREE-PEAT', description: 'Finish 3 games with at least 10,000 points each.', metric: 'highScoreRuns', target: 3, unit: 'GAMES', difficulty: 'medium', category: 'high-score-runs' },
  { id: 'weekly-play-50', name: 'PULZE MARATHON', description: 'Play 50 games this week.', metric: 'gamesPlayed', target: 50, unit: 'GAMES', difficulty: 'hard', category: 'games' },
  { id: 'weekly-destroy-2000', name: 'BLOCK LEGEND', description: 'Destroy 2,000 blocks this week.', metric: 'blocksDestroyed', target: 2000, unit: 'BLOCKS', difficulty: 'hard', category: 'blocks' },
  { id: 'weekly-combo-40', name: 'COMBO OVERDRIVE', description: 'Make 40 combo moves this week.', metric: 'combosCompleted', target: 40, unit: 'COMBOS', difficulty: 'hard', category: 'combos' },
  { id: 'weekly-score-100000', name: 'POINTS OVERDRIVE', description: 'Earn 100,000 points this week.', metric: 'totalScore', target: 100000, unit: 'POINTS', difficulty: 'hard', category: 'total-score' },
  { id: 'weekly-special-50', name: 'SPECIAL POWER', description: 'Use 50 special blocks this week.', metric: 'specialBlocksUsed', target: 50, unit: 'SPECIAL BLOCKS', difficulty: 'hard', category: 'specials' },
  { id: 'weekly-score-runs-5', name: 'FIVE-STAR RUNNER', description: 'Finish 5 games with at least 10,000 points each.', metric: 'highScoreRuns', target: 5, unit: 'GAMES', difficulty: 'hard', category: 'high-score-runs' },
]);

export const DAILY_MISSION_POOL = buildRotatingPool('daily');
export const WEEKLY_MISSION_POOL = buildRotatingPool('weekly');

const ROTATING_POOLS = Object.freeze({ daily: DAILY_MISSION_POOL, weekly: WEEKLY_MISSION_POOL });
const LEGACY_ROTATING_POOLS = Object.freeze({
  daily: LEGACY_DAILY_MISSIONS,
  weekly: LEGACY_WEEKLY_MISSIONS,
});
export const LEGACY_ROTATING_MISSION_IDS = Object.freeze(
  [...LEGACY_DAILY_MISSIONS, ...LEGACY_WEEKLY_MISSIONS].map(({ id }) => id),
);

function assertRotationPeriod(period) {
  if (period !== 'daily' && period !== 'weekly') {
    throw new RangeError(`Rotation de missions inconnue : ${period}`);
  }
}

function withRotatingReward(period, mission) {
  const { xp, tokens } = ROTATING_REWARDS[period][mission.difficulty];
  return Object.freeze({ ...mission, xp, tokens });
}

export function getRotatingMissionDefinition(period, id) {
  assertRotationPeriod(period);
  const mission = [...ROTATING_POOLS[period], ...LEGACY_ROTATING_POOLS[period]].find(
    (item) => item.id === id,
  );
  if (!mission) return null;
  return withRotatingReward(period, { family: mission.category, ...mission });
}

export function pickRotatingMission(
  period,
  difficulty,
  { seed, excludedIds = [], excludedFamilies = [] },
) {
  assertRotationPeriod(period);
  const blockedIds = new Set(excludedIds);
  const blockedFamilies = new Set(excludedFamilies);
  const available = ROTATING_POOLS[period].filter(
    (mission) => mission.difficulty === difficulty && !blockedIds.has(mission.id),
  );
  const variedChoices = available.filter((mission) => !blockedFamilies.has(mission.family));
  const [selected] = sortByStableHash(
    variedChoices.length > 0 ? variedChoices : available,
    `${period}:${difficulty}:${seed}`,
  );
  if (!selected) {
    throw new Error(`Aucune mission ${period} disponible pour ${difficulty}.`);
  }
  return withRotatingReward(period, selected);
}

export function getMissionSchedule(period, date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new TypeError('La date des missions PULZE est invalide.');
  }
  assertRotationPeriod(period);

  const periodKey = period === 'daily' ? getLocalDateKey(date) : getLocalWeekKey(date);
  const missions = [];
  for (const difficulty of ROTATING_MISSION_TIERS) {
    missions.push(
      pickRotatingMission(period, difficulty, {
        seed: periodKey,
        excludedFamilies: missions.map((mission) => mission.family),
      }),
    );
  }

  return { periodKey, missions };
}

const MISSION_IDS = new Set(MISSIONS.map(({ id }) => id));

export function createInitialMissionProgress() {
  return {
    metrics: {
      gamesPlayed: 0,
      blocksDestroyed: 0,
      highestScore: 0,
      highestCombo: 1,
      specialBlocksDestroyed: 0,
    },
    claimedMissionIds: [],
  };
}

export function validateMissionProgress(progress) {
  if (!progress || typeof progress !== 'object' || !progress.metrics) {
    throw new TypeError('La progression des missions PULZE est invalide.');
  }

  const { gamesPlayed, blocksDestroyed, highestScore, highestCombo, specialBlocksDestroyed } =
    progress.metrics;
  if (
    !Number.isSafeInteger(gamesPlayed) ||
    gamesPlayed < 0 ||
    !Number.isSafeInteger(blocksDestroyed) ||
    blocksDestroyed < 0 ||
    !Number.isSafeInteger(highestScore) ||
    highestScore < 0 ||
    !Number.isSafeInteger(highestCombo) ||
    highestCombo < 1 ||
    !Number.isSafeInteger(specialBlocksDestroyed) ||
    specialBlocksDestroyed < 0 ||
    !Array.isArray(progress.claimedMissionIds) ||
    progress.claimedMissionIds.some((id) => !MISSION_IDS.has(id)) ||
    new Set(progress.claimedMissionIds).size !== progress.claimedMissionIds.length
  ) {
    throw new TypeError('La progression des missions PULZE est invalide.');
  }

  return {
    metrics: { gamesPlayed, blocksDestroyed, highestScore, highestCombo, specialBlocksDestroyed },
    claimedMissionIds: [...progress.claimedMissionIds],
  };
}

export function applyMissionActivity(currentProgress, activity) {
  const progress = validateMissionProgress(currentProgress);
  const {
    gamesPlayed = 0,
    blocksDestroyed = 0,
    score = 0,
    combo = 1,
    specialBlocksDestroyed = 0,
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
    !Number.isSafeInteger(specialBlocksDestroyed) ||
    specialBlocksDestroyed < 0
  ) {
    throw new RangeError('Les statistiques de mission sont invalides.');
  }

  const metrics = {
    gamesPlayed: progress.metrics.gamesPlayed + gamesPlayed,
    blocksDestroyed: progress.metrics.blocksDestroyed + blocksDestroyed,
    highestScore: Math.max(progress.metrics.highestScore, score),
    highestCombo: Math.max(progress.metrics.highestCombo, combo),
    specialBlocksDestroyed:
      progress.metrics.specialBlocksDestroyed + specialBlocksDestroyed,
  };

  return validateMissionProgress({
    metrics,
    claimedMissionIds: progress.claimedMissionIds,
  });
}

export function getMissionEntries(progress) {
  const validProgress = validateMissionProgress(progress);

  return MISSIONS.map((mission) => {
    const current = validProgress.metrics[mission.metric];
    const completed = current >= mission.target;
    const claimed = validProgress.claimedMissionIds.includes(mission.id);

    return {
      ...mission,
      current: Math.min(current, mission.target),
      completed,
      claimed,
    };
  });
}
