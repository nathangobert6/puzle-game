import {
  applyDailyRun,
  createDailyChallengeForDate,
  createInitialDailyChallengeState,
  validateDailyChallengeState,
  DAILY_CHALLENGE_REWARD,
} from '../daily-challenge/daily-challenge.js';
import { loadTokenBalance } from './token-wallet.js';
import { claimProgressionReward } from './progression.js';
import {
  createSafeStorage,
  preserveCorruptValue,
} from './safe-storage.js';

const STORAGE_KEY = 'pulze.daily-challenge.v1';
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// One reward per calendar day, whatever the challenge template of that day.
function getDailyRewardId(challenge) {
  return `daily-challenge:${challenge.dateKey}`;
}

export function loadDailyChallenge(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const challenge = createDailyChallengeForDate(now);
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === null) {
    const initialState = createInitialDailyChallengeState(challenge);
    storage.setItem(STORAGE_KEY, JSON.stringify(initialState));
    return { ...initialState, challenge };
  }

  let state;
  try {
    state = JSON.parse(saved);
  } catch (error) {
    preserveCorruptValue(storage, STORAGE_KEY, saved, error);
    const initialState = createInitialDailyChallengeState(challenge);
    return { ...initialState, challenge };
  }

  // A new day or a challenge format change carries progress-independent data forward.
  const isNewChallenge = state?.challengeId !== challenge.id;
  if (isNewChallenge && DATE_KEY_PATTERN.test(state?.dateKey)) {
    const initialState = createInitialDailyChallengeState(challenge, state);
    storage.setItem(STORAGE_KEY, JSON.stringify(initialState));
    return { ...initialState, challenge };
  }

  try {
    return { ...validateDailyChallengeState(state, challenge), challenge };
  } catch (error) {
    preserveCorruptValue(storage, STORAGE_KEY, saved, error);
    const initialState = createInitialDailyChallengeState(challenge, state);
    return { ...initialState, challenge };
  }
}

export function saveDailyChallenge(state, challenge, storage) {
  storage = createSafeStorage(storage);
  const validState = validateDailyChallengeState(state, challenge);
  storage.setItem(STORAGE_KEY, JSON.stringify(validState));
  return { ...validState, challenge };
}

// Ignores runs started under a previous challenge (e.g. a run that crossed midnight).
export function recordDailyChallengeRun(
  stats,
  storage,
  now = new Date(),
  runChallengeId,
) {
  storage = createSafeStorage(storage);
  const current = loadDailyChallenge(storage, now);
  if (runChallengeId !== current.challenge.id) return current;

  const updatedState = applyDailyRun(current, current.challenge, stats);
  return saveDailyChallenge(updatedState, current.challenge, storage);
}

export function claimDailyChallengeReward(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const current = loadDailyChallenge(storage, now);
  if (current.claimed) {
    return { balance: loadTokenBalance(storage), newlyClaimed: false };
  }
  if (!current.completed) {
    throw new Error('Le challenge quotidien n’est pas encore terminé.');
  }

  const reward = claimProgressionReward(
    {
      xp: DAILY_CHALLENGE_REWARD.xp,
      tokens: DAILY_CHALLENGE_REWARD.tokens,
      source: 'daily-challenge',
      rewardId: getDailyRewardId(current.challenge),
    },
    storage,
  );
  saveDailyChallenge({ ...current, claimed: true }, current.challenge, storage);

  return {
    balance: reward.progression.tokens,
    newlyClaimed: !reward.alreadyClaimed,
  };
}
