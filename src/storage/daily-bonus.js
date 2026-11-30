/**
 * Daily Login Bonus System
 * Manages login streak rewards and progression
 */

import { getLocalDateKey } from '../config/calendar.js';
import { getDailyBonusTokens } from '../config/token-economy.js';
import { awardTokens, TOKEN_REWARD_SOURCES } from './token-wallet.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';

const STORAGE_KEY = 'pulze.daily-bonus.v1';
const MS_PER_DAY = 1000 * 60 * 60 * 24;

function dayNumberFromKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

function daysBetweenKeys(fromKey, toKey) {
  return dayNumberFromKey(toKey) - dayNumberFromKey(fromKey);
}

export function createInitialDailyBonusState() {
  return {
    lastClaimedDateKey: null,
    currentStreak: 0,
    totalBonusesClaimed: 0,
  };
}

export function validateDailyBonusState(state) {
  if (!state || typeof state !== 'object') {
    throw new TypeError('Le bonus quotidien enregistré est invalide.');
  }

  const { lastClaimedDateKey, currentStreak, totalBonusesClaimed } = state;

  if (
    (lastClaimedDateKey !== null && typeof lastClaimedDateKey !== 'string') ||
    (lastClaimedDateKey !== null && !/^\d{4}-\d{2}-\d{2}$/.test(lastClaimedDateKey)) ||
    !Number.isSafeInteger(currentStreak) ||
    currentStreak < 0 ||
    !Number.isSafeInteger(totalBonusesClaimed) ||
    totalBonusesClaimed < 0
  ) {
    throw new TypeError('Le bonus quotidien enregistré est invalide.');
  }

  return { lastClaimedDateKey, currentStreak, totalBonusesClaimed };
}

export function loadDailyBonusState(storage) {
  storage = createSafeStorage(storage);
  return loadValidatedJSON(
    storage,
    STORAGE_KEY,
    createInitialDailyBonusState,
    validateDailyBonusState,
  );
}

export function saveDailyBonusState(state, storage) {
  storage = createSafeStorage(storage);
  const validState = validateDailyBonusState(state);
  storage.setItem(STORAGE_KEY, JSON.stringify(validState));
  return validState;
}

/**
 * Calculate the current day in the streak based on last claimed date
 * @param {string} lastClaimedDateKey - last claimed date in YYYY-MM-DD format
 * @param {Date} now - current date
 * @returns {number} 1-based day in streak (1-7, then repeats)
 */
export function calculateStreakDay(lastClaimedDateKey, now = new Date()) {
  if (lastClaimedDateKey === null) {
    return 1; // First bonus ever
  }

  if (typeof lastClaimedDateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(lastClaimedDateKey)) {
    throw new TypeError('Le dernier bonus réclamé doit être au format YYYY-MM-DD ou null.');
  }

  if (!(now instanceof Date)) {
    throw new TypeError('now doit être une instance de Date');
  }

  const currentDateKey = getLocalDateKey(now);
  const daysDiff = daysBetweenKeys(lastClaimedDateKey, currentDateKey);

  // If claimed today, day 1
  if (daysDiff === 0) {
    return 1;
  }

  // If missed a day, streak resets
  if (daysDiff > 1) {
    return 1;
  }

  // Consecutive day, so increment streak
  return 2; // Will be computed based on current streak value
}

/**
 * Claim daily bonus for the current day
 * Returns null if already claimed today
 * @param {Object} storage - localStorage instance
 * @param {Date} now - current date
 * @returns {Object|null} { tokensAwarded, newStreak, canClaimAgain } or null if already claimed
 */
function computeNextStreak(state, currentDateKey) {
  if (state.lastClaimedDateKey === null) return 1; // First bonus ever
  if (daysBetweenKeys(state.lastClaimedDateKey, currentDateKey) === 1) {
    return (state.currentStreak % 7) + 1; // Consecutive day, cycles 1..7
  }
  return 1; // Streak broken, restart
}

/**
 * Preview of the bonus the player will receive on their next claim.
 */
export function previewDailyBonus(storage, now = new Date()) {
  const state = loadDailyBonusState(createSafeStorage(storage));
  const newStreak = computeNextStreak(state, getLocalDateKey(now));
  return { dayInSequence: newStreak, tokens: getDailyBonusTokens(newStreak) };
}

export function claimDailyBonus(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const state = loadDailyBonusState(storage);
  const currentDateKey = getLocalDateKey(now);

  // Check if already claimed today
  if (state.lastClaimedDateKey === currentDateKey) {
    return null; // Already claimed today
  }

  const newStreak = computeNextStreak(state, currentDateKey);
  const tokensAwarded = getDailyBonusTokens(newStreak);
  // The date key is the reward id, so a retried claim cannot pay twice.
  awardTokens(tokensAwarded, TOKEN_REWARD_SOURCES.DAILY_BONUS, `daily-bonus-${currentDateKey}`, storage);

  const newState = {
    lastClaimedDateKey: currentDateKey,
    currentStreak: newStreak,
    totalBonusesClaimed: state.totalBonusesClaimed + 1,
  };

  saveDailyBonusState(newState, storage);

  return {
    tokensAwarded,
    newStreak,
    dayInSequence: newStreak, // 1-7 repeating
  };
}

/**
 * Check if player can claim bonus today
 * @param {Object} storage - localStorage instance
 * @param {Date} now - current date
 * @returns {boolean}
 */
export function canClaimDailyBonus(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const state = loadDailyBonusState(storage);
  const currentDateKey = getLocalDateKey(now);
  return state.lastClaimedDateKey !== currentDateKey;
}

/**
 * Get current bonus status without claiming
 * @param {Object} storage - localStorage instance
 * @param {Date} now - current date
 * @returns {Object} { canClaim, currentStreak, lastClaimedDateKey, daysUntilReset }
 */
export function getDailyBonusStatus(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const state = loadDailyBonusState(storage);
  const currentDateKey = getLocalDateKey(now);
  const canClaim = state.lastClaimedDateKey !== currentDateKey;

  let daysUntilReset = 0;
  if (!canClaim && state.lastClaimedDateKey === currentDateKey) {
    // Already claimed today, reset tomorrow
    daysUntilReset = 1;
  }

  return {
    canClaim,
    currentStreak: state.currentStreak,
    lastClaimedDateKey: state.lastClaimedDateKey,
    daysUntilReset,
  };
}
