import { getLevelUpTokenReward } from '../config/token-economy.js';
import {
  applyXpToProgression,
  createInitialProgression,
  validateProgression,
} from '../progression/progression.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';

export const PROGRESSION_STORAGE_KEY = 'pulze.progression.v1';
export const PROGRESSION_CHANGED_EVENT = 'pulze:progression-changed';

export function loadProgression(storage) {
  return loadValidatedJSON(
    storage,
    PROGRESSION_STORAGE_KEY,
    createInitialProgression,
    validateProgression,
  );
}

export function saveProgression(progression, storage) {
  const validProgression = validateProgression(progression);
  createSafeStorage(storage).setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(validProgression));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new window.Event(PROGRESSION_CHANGED_EVENT));
  }
  return validProgression;
}

export function claimProgressionReward(
  { xp, tokens, source, rewardId },
  storage,
) {
  storage = createSafeStorage(storage);
  if (
    !Number.isSafeInteger(xp) ||
    xp < 1 ||
    !Number.isSafeInteger(tokens) ||
    tokens < 1 ||
    typeof source !== 'string' ||
    source.trim().length === 0 ||
    typeof rewardId !== 'string' ||
    rewardId.trim().length === 0
  ) {
    throw new RangeError('La récompense de progression est invalide.');
  }

  const current = loadProgression(storage);
  const xpClaim = current.xpClaims.find(
    (claim) => claim.source === source && claim.rewardId === rewardId,
  );
  const tokenClaim = current.tokenClaims.find(
    (claim) => claim.source === source && claim.rewardId === rewardId,
  );
  if (xpClaim || tokenClaim) {
    if (xpClaim?.amount !== xp || tokenClaim?.amount !== tokens) {
      throw new Error('Cette récompense a déjà été réclamée avec un montant différent.');
    }

    return { progression: current, alreadyClaimed: true, levelsGained: 0 };
  }

  const xpResult = applyXpToProgression(current, xp);
  let tokensFromLevels = 0;
  const tokenClaims = [...xpResult.progression.tokenClaims];
  for (let level = current.level + 1; level <= xpResult.progression.level; level += 1) {
    const levelRewardId = `level-${level}`;
    const existingClaim = tokenClaims.find(
      (claim) => claim.source === 'level' && claim.rewardId === levelRewardId,
    );
    if (!existingClaim) {
      const levelTokens = getLevelUpTokenReward(level);
      tokensFromLevels += levelTokens;
      tokenClaims.push({
        source: 'level',
        rewardId: levelRewardId,
        amount: levelTokens,
      });
    }
  }

  const totalTokens = current.tokens + tokens + tokensFromLevels;
  if (!Number.isSafeInteger(totalTokens)) {
    throw new RangeError('Le solde PULZE TOKENS dépasse la valeur autorisée.');
  }

  const progression = saveProgression(
    {
      ...xpResult.progression,
      tokens: totalTokens,
      tokenClaims: [...tokenClaims, { source, rewardId, amount: tokens }],
      xpClaims: [...current.xpClaims, { source, rewardId, amount: xp }],
    },
    storage,
  );

  return { progression, alreadyClaimed: false, levelsGained: xpResult.levelsGained };
}
