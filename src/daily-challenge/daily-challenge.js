import { getLocalDateKey, getLocalDayOrdinal } from '../config/calendar.js';

export { getLocalDateKey } from '../config/calendar.js';

export const DAILY_CHALLENGE_REWARD = Object.freeze({ xp: 75, tokens: 75 });

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NO_CONSTRAINT = Object.freeze({ type: 'none' });

// Maps each challenge metric to the run stat it reads.
const RUN_METRIC_SOURCE = Object.freeze({
  score: 'score',
  multiplier: 'maxMultiplier',
  blocksDestroyed: 'blocksDestroyed',
  specialBlocksUsed: 'specialBlocksUsed',
  largestGroup: 'largestGroup',
  comboMoves: 'comboMoves',
});

const RUN_STAT_KEYS = Object.freeze([
  'score',
  'maxMultiplier',
  'blocksDestroyed',
  'specialBlocksUsed',
  'largestGroup',
  'comboMoves',
  'movesUsed',
  'boostersUsed',
]);

// Progress keeps the best value reached in one daily run. A stride coprime
// with the template count cycles through every template before any repeat.
const SELECTION_STRIDE = 7;

export const DAILY_CHALLENGES = Object.freeze([
  {
    type: 'score-4000',
    title: 'SCORE SURGE',
    description: 'Score 4,000 points in one daily run.',
    metric: 'score',
    target: 4000,
    unit: 'POINTS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'score-12000',
    title: 'SCORE LEGEND',
    description: 'Score 12,000 points in one daily run.',
    metric: 'score',
    target: 12000,
    unit: 'POINTS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'multiplier-5',
    title: 'PULZE STREAK',
    description: 'Reach a x5 multiplier in one daily run.',
    metric: 'multiplier',
    target: 5,
    unit: 'MULTIPLIER',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'multiplier-10',
    title: 'COMBO SURGE',
    description: 'Reach a x10 multiplier in one daily run.',
    metric: 'multiplier',
    target: 10,
    unit: 'MULTIPLIER',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'blocks-150',
    title: 'BLOCK BREAKER',
    description: 'Destroy 150 blocks in one daily run.',
    metric: 'blocksDestroyed',
    target: 150,
    unit: 'BLOCKS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'specials-4',
    title: 'SPECIAL DELIVERY',
    description: 'Activate 4 special blocks in one daily run.',
    metric: 'specialBlocksUsed',
    target: 4,
    unit: 'SPECIAL BLOCKS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'large-group-7',
    title: 'BIG PULZE',
    description: 'Clear a group of 7 blocks or more in one daily run.',
    metric: 'largestGroup',
    target: 7,
    unit: 'BLOCKS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'combos-4',
    title: 'COMBO RHYTHM',
    description: 'Make 4 combo moves in one daily run.',
    metric: 'comboMoves',
    target: 4,
    unit: 'COMBOS',
    constraint: NO_CONSTRAINT,
  },
  {
    type: 'moves-25',
    title: 'QUICK PULSE',
    description: 'Score 3,000 points within 25 moves.',
    metric: 'score',
    target: 3000,
    unit: 'POINTS',
    constraint: Object.freeze({ type: 'moves', limit: 25 }),
  },
  {
    type: 'no-booster-6000',
    title: 'PURE PULZE',
    description: 'Score 6,000 points without using any booster.',
    metric: 'score',
    target: 6000,
    unit: 'POINTS',
    constraint: Object.freeze({ type: 'boosters', limit: 0 }),
  },
  {
    type: 'boosters-2',
    title: 'LEAN PULZE',
    description: 'Score 5,000 points using at most 2 boosters.',
    metric: 'score',
    target: 5000,
    unit: 'POINTS',
    constraint: Object.freeze({ type: 'boosters', limit: 2 }),
  },
]);

export function createDailyChallengeForDate(date = new Date()) {
  const dateKey = getLocalDateKey(date);
  const dayOrdinal = getLocalDayOrdinal(date);
  const count = DAILY_CHALLENGES.length;
  const challengeIndex = (((dayOrdinal * SELECTION_STRIDE) % count) + count) % count;
  const template = DAILY_CHALLENGES[challengeIndex];

  return {
    ...template,
    dateKey,
    id: `${dateKey}:${template.type}`,
  };
}

function shiftDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return getLocalDateKey(new Date(year, month - 1, day + days, 12));
}

function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function normalizePrevious(previous) {
  if (!previous || typeof previous !== 'object') {
    return {
      dateKey: null,
      claimed: false,
      todayBestScore: 0,
      bestScore: 0,
      streak: 0,
      lastCompletedDateKey: null,
    };
  }
  return {
    dateKey: typeof previous.dateKey === 'string' ? previous.dateKey : null,
    claimed: previous.claimed === true,
    todayBestScore: nonNegativeInteger(previous.todayBestScore),
    bestScore: nonNegativeInteger(previous.bestScore),
    streak: nonNegativeInteger(previous.streak),
    lastCompletedDateKey:
      typeof previous.lastCompletedDateKey === 'string' &&
      DATE_KEY_PATTERN.test(previous.lastCompletedDateKey)
        ? previous.lastCompletedDateKey
        : null,
  };
}

// Carries the best score and streak over to a new challenge. The streak only
// survives when the last completed day is today or yesterday. A claim made today
// stays claimed, so the reward cannot be collected twice.
export function createInitialDailyChallengeState(challenge, previous = null) {
  const prior = normalizePrevious(previous);
  const sameDay = prior.dateKey === challenge.dateKey;
  const streakIsAlive =
    prior.lastCompletedDateKey === challenge.dateKey ||
    prior.lastCompletedDateKey === shiftDateKey(challenge.dateKey, -1);
  const claimed = sameDay && prior.claimed;

  return {
    dateKey: challenge.dateKey,
    challengeId: challenge.id,
    progress: claimed ? challenge.target : 0,
    todayBestScore: sameDay ? prior.todayBestScore : 0,
    bestScore: prior.bestScore,
    completed: claimed,
    claimed,
    streak: streakIsAlive ? prior.streak : 0,
    lastCompletedDateKey: prior.lastCompletedDateKey,
  };
}

export function validateDailyChallengeState(state, challenge) {
  if (
    !state ||
    typeof state !== 'object' ||
    state.dateKey !== challenge.dateKey ||
    state.challengeId !== challenge.id ||
    !Number.isSafeInteger(state.progress) ||
    state.progress < 0 ||
    state.progress > challenge.target ||
    !Number.isSafeInteger(state.todayBestScore) ||
    state.todayBestScore < 0 ||
    !Number.isSafeInteger(state.bestScore) ||
    state.bestScore < 0 ||
    !Number.isSafeInteger(state.streak) ||
    state.streak < 0 ||
    (state.lastCompletedDateKey !== null &&
      (typeof state.lastCompletedDateKey !== 'string' ||
        !DATE_KEY_PATTERN.test(state.lastCompletedDateKey))) ||
    typeof state.completed !== 'boolean' ||
    state.completed !== (state.progress >= challenge.target) ||
    typeof state.claimed !== 'boolean' ||
    (state.claimed && !state.completed)
  ) {
    throw new TypeError('La progression du challenge quotidien est invalide.');
  }

  return {
    dateKey: state.dateKey,
    challengeId: state.challengeId,
    progress: state.progress,
    todayBestScore: state.todayBestScore,
    bestScore: state.bestScore,
    completed: state.completed,
    claimed: state.claimed,
    streak: state.streak,
    lastCompletedDateKey: state.lastCompletedDateKey,
  };
}

export function validateDailyRunStats(stats) {
  if (
    !stats ||
    typeof stats !== 'object' ||
    RUN_STAT_KEYS.some((key) => !Number.isSafeInteger(stats[key]) || stats[key] < 0)
  ) {
    throw new RangeError('Les statistiques de la partie quotidienne sont invalides.');
  }
  return Object.fromEntries(RUN_STAT_KEYS.map((key) => [key, stats[key]]));
}

export function getDailyRunValue(challenge, stats) {
  return validateDailyRunStats(stats)[RUN_METRIC_SOURCE[challenge.metric]];
}

export function isDailyRunWithinConstraint(challenge, stats) {
  const { constraint } = challenge;
  if (constraint.type === 'moves') return stats.movesUsed <= constraint.limit;
  if (constraint.type === 'boosters') return stats.boostersUsed <= constraint.limit;
  return true;
}

export function applyDailyRun(state, challenge, stats) {
  const current = validateDailyChallengeState(state, challenge);
  const run = validateDailyRunStats(stats);
  if (!isDailyRunWithinConstraint(challenge, run)) return current;

  const runValue = run[RUN_METRIC_SOURCE[challenge.metric]];
  const progress = Math.min(challenge.target, Math.max(current.progress, runValue));
  const completed = progress >= challenge.target;
  const justCompleted = completed && !current.completed;

  return validateDailyChallengeState(
    {
      ...current,
      progress,
      completed,
      todayBestScore: Math.max(current.todayBestScore, run.score),
      bestScore: Math.max(current.bestScore, run.score),
      // The streak was already reset at rollover if the previous day was missed.
      streak: justCompleted ? current.streak + 1 : current.streak,
      lastCompletedDateKey: justCompleted
        ? challenge.dateKey
        : current.lastCompletedDateKey,
    },
    challenge,
  );
}
