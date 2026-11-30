/**
 * Token Economy Configuration
 * Centralized configuration for all token rewards and shop prices
 */

/**
 * Run Reward Configuration
 * Tokens earned at the end of a game based on performance
 */
export const RUN_TOKEN_REWARDS = Object.freeze({
  MIN_TOKENS: 5,
  BASE_TOKENS: {
    poor: 5,      // score < 1000
    low: 8,       // 1000-3000
    medium: 12,   // 3000-8000
    good: 18,     // 8000-15000
    excellent: 25, // 15000+
  },
  PERFORMANCE_BONUSES: {
    newRecord: 10,        // bonus if new personal best
    largeCombo: 5,        // bonus for combo >= 5
    longGame: 3,          // bonus for game duration >= 2 min
    bigScore: 15,         // bonus for score >= 15000
  },
  MAX_TOKENS_PER_RUN: 30, // hard cap on tokens per single game
});

/**
 * Level Up Configuration
 * Tokens earned when leveling up
 */
export const LEVEL_UP_TOKEN_REWARDS = Object.freeze({
  STANDARD_LEVEL: 25,
  MILESTONE_LEVELS: {
    5: 50,
    10: 100,
    25: 250,
    50: 500,
  },
});

/**
 * Mission Configuration
 * Tokens earned from mission completions
 */
export const MISSION_TOKEN_REWARDS = Object.freeze({
  play3Games: 30,
  score10k: 50,
  score25k: 75,
  combo5x: 40,
  destroy500Blocks: 50,
  useSpecialBlock: 25,
  // Add more missions as needed
});

/**
 * Daily Challenge Configuration
 * Tokens from daily challenge completions
 */
export const DAILY_CHALLENGE_TOKEN_REWARDS = Object.freeze({
  COMPLETION: 75,
  EXCELLENT_PERFORMANCE: 150, // for exceptional completion
  MAX_DAILY: 150,              // hard cap per day
});

/**
 * Achievement Configuration
 * Tokens earned from achievement unlocks
 */
export const ACHIEVEMENT_TOKEN_REWARDS = Object.freeze({
  EASY: 100,
  MEDIUM: 200,
  HARD: 500,
  LEGENDARY: 1000,
});

/**
 * Daily Bonus Configuration
 * Login streak rewards
 */
export const DAILY_BONUS_TOKEN_REWARDS = Object.freeze({
  SEQUENCE: [10, 15, 20, 25, 30, 40, 75],
  // Cycle repeats after day 7
  MAX_DAILY: 75,
});

/**
 * Shop Configuration
 * All item prices in tokens
 */
export const SHOP_PRICES = Object.freeze({
  // Boosters
  CONTINUE: 500,
  REROLL: 150,
  BOMB: 200,
  LINE_PULSE: 300,
  COLOR_PULSE: 400,

  // Effects
  PURPLE_BURST: 750,
  CYAN_BURST: 1000,
  NEON_EXPLOSION: 1500,

  // Themes
  NEON_PULZE: 2500,
  CYBER_PULZE: 4000,
  VOID_PULZE: 7500,

  // Long-term objectives
  MASTER_PULZE_THEME: 10000,
  LEGENDARY_BLOCK_EFFECT: 15000,
  ULTIMATE_PULZE_EFFECT: 25000,
});

/**
 * Calculate tokens earned for a single run based on performance
 * @param {number} score - final game score
 * @param {boolean} isNewRecord - whether this is a new personal best
 * @param {number} bestCombo - highest combo multiplier reached
 * @param {number} gameDurationMs - game duration in milliseconds
 * @returns {number} tokens to award
 */
export function calculateRunTokenReward(score, isNewRecord, bestCombo, gameDurationMs) {
  if (!Number.isSafeInteger(score) || score < 0) {
    throw new RangeError('Score must be a non-negative integer');
  }
  if (typeof isNewRecord !== 'boolean') {
    throw new TypeError('isNewRecord must be a boolean');
  }
  if (!Number.isSafeInteger(bestCombo) || bestCombo < 1) {
    throw new RangeError('bestCombo must be a positive integer');
  }
  if (!Number.isSafeInteger(gameDurationMs) || gameDurationMs < 0) {
    throw new RangeError('gameDurationMs must be a non-negative integer');
  }

  let tokens = RUN_TOKEN_REWARDS.MIN_TOKENS;

  // Base tokens based on score performance
  if (score >= 15000) {
    tokens = RUN_TOKEN_REWARDS.BASE_TOKENS.excellent;
  } else if (score >= 8000) {
    tokens = RUN_TOKEN_REWARDS.BASE_TOKENS.good;
  } else if (score >= 3000) {
    tokens = RUN_TOKEN_REWARDS.BASE_TOKENS.medium;
  } else if (score >= 1000) {
    tokens = RUN_TOKEN_REWARDS.BASE_TOKENS.low;
  } else {
    tokens = RUN_TOKEN_REWARDS.BASE_TOKENS.poor;
  }

  // Bonuses for special achievements
  if (isNewRecord) {
    tokens += RUN_TOKEN_REWARDS.PERFORMANCE_BONUSES.newRecord;
  }
  if (bestCombo >= 5) {
    tokens += RUN_TOKEN_REWARDS.PERFORMANCE_BONUSES.largeCombo;
  }
  if (gameDurationMs >= 120000) {
    // 2 minutes
    tokens += RUN_TOKEN_REWARDS.PERFORMANCE_BONUSES.longGame;
  }
  if (score >= 15000) {
    tokens += RUN_TOKEN_REWARDS.PERFORMANCE_BONUSES.bigScore;
  }

  // Apply hard cap
  return Math.min(tokens, RUN_TOKEN_REWARDS.MAX_TOKENS_PER_RUN);
}

/**
 * Get level up token reward for a specific level
 * @param {number} level - the level reached
 * @returns {number} tokens to award
 */
export function getLevelUpTokenReward(level) {
  if (!Number.isSafeInteger(level) || level < 1) {
    throw new RangeError('Level must be a positive integer');
  }

  return LEVEL_UP_TOKEN_REWARDS.MILESTONE_LEVELS[level] ?? LEVEL_UP_TOKEN_REWARDS.STANDARD_LEVEL;
}

/**
 * Calculate daily challenge token reward based on completion quality
 * @param {number} progressPercentage - 0-100 indicating how much of challenge was completed
 * @returns {number} tokens to award
 */
export function calculateDailyChallengeTokenReward(progressPercentage) {
  if (!Number.isSafeInteger(progressPercentage) || progressPercentage < 0 || progressPercentage > 100) {
    throw new RangeError('progressPercentage must be an integer between 0 and 100');
  }

  if (progressPercentage < 100) {
    return 0; // No reward for incomplete challenges
  }

  // For now, all completions get the same reward
  // Can be enhanced later with performance tiers
  return DAILY_CHALLENGE_TOKEN_REWARDS.COMPLETION;
}

/**
 * Get daily bonus for a specific streak day
 * @param {number} dayInStreak - 1-based day number (1-7, then repeats)
 * @returns {number} tokens to award
 */
export function getDailyBonusTokens(dayInStreak) {
  if (!Number.isSafeInteger(dayInStreak) || dayInStreak < 1) {
    throw new RangeError('dayInStreak must be a positive integer');
  }

  const sequence = DAILY_BONUS_TOKEN_REWARDS.SEQUENCE;
  const index = ((dayInStreak - 1) % sequence.length);
  return sequence[index];
}
