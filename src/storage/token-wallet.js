import { loadProgression, saveProgression } from './progression.js';
import { createSafeStorage, withCheckedStorageWrites } from './safe-storage.js';

export const TOKEN_REWARD_SOURCES = Object.freeze({
  LEVEL: 'level',
  MISSION: 'mission',
  DAILY_CHALLENGE: 'daily-challenge',
  ACHIEVEMENT: 'achievement',
  DAILY_BONUS: 'daily-bonus',
});

const VALID_SOURCES = new Set(Object.values(TOKEN_REWARD_SOURCES));

export function loadTokenBalance(storage) {
  storage = createSafeStorage(storage);
  return loadProgression(storage).tokens;
}

export function spendTokens(amount, storage) {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new RangeError('Le nombre de tokens à dépenser doit être un entier positif.');
  }
  const progression = loadProgression(storage);
  if (progression.tokens < amount) return false;
  withCheckedStorageWrites(storage, (checkedStorage) => {
    saveProgression({ ...progression, tokens: progression.tokens - amount }, checkedStorage);
  });
  return true;
}

export function awardTokens(amount, source, rewardId, storage) {
  storage = createSafeStorage(storage);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new RangeError('Le nombre de tokens à attribuer doit être un entier positif.');
  }
  if (!VALID_SOURCES.has(source)) {
    throw new TypeError('La source de récompense PULZE TOKENS est invalide.');
  }
  if (typeof rewardId !== 'string' || rewardId.trim().length === 0) {
    throw new TypeError('L’identifiant de récompense PULZE TOKENS est invalide.');
  }

  const progression = loadProgression(storage);
  const existingClaim = progression.tokenClaims.find(
    (claim) => claim.source === source && claim.rewardId === rewardId,
  );
  if (existingClaim) {
    if (existingClaim.amount !== amount) {
      throw new Error('Cette récompense a déjà été réclamée avec un montant différent.');
    }

    return progression.tokens;
  }

  const balance = progression.tokens + amount;
  if (!Number.isSafeInteger(balance)) {
    throw new RangeError('Le solde PULZE TOKENS dépasse la valeur autorisée.');
  }

  saveProgression(
    {
      ...progression,
      tokens: balance,
      tokenClaims: [...progression.tokenClaims, { source, rewardId, amount }],
    },
    storage,
  );
  return balance;
}
