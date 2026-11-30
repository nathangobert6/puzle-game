import {
  applyMissionActivity,
  createInitialMissionProgress,
  getMissionEntries,
  MISSIONS,
  validateMissionProgress,
} from '../missions/missions.js';
import { awardTokens, loadTokenBalance, TOKEN_REWARD_SOURCES } from './token-wallet.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';

const STORAGE_KEY = 'pulze.missions.v1';

export function loadMissionProgress(storage) {
  return loadValidatedJSON(
    storage,
    STORAGE_KEY,
    createInitialMissionProgress,
    validateMissionProgress,
  );
}

export function saveMissionProgress(progress, storage) {
  const validProgress = validateMissionProgress(progress);
  createSafeStorage(storage).setItem(STORAGE_KEY, JSON.stringify(validProgress));
  return validProgress;
}

export function recordMissionActivity(activity, storage) {
  storage = createSafeStorage(storage);
  const updatedProgress = applyMissionActivity(loadMissionProgress(storage), activity);
  return saveMissionProgress(updatedProgress, storage);
}

export function claimMissionReward(missionId, storage) {
  storage = createSafeStorage(storage);
  const mission = MISSIONS.find(({ id }) => id === missionId);
  if (!mission) throw new RangeError(`Mission inconnue : ${missionId}`);

  const progress = loadMissionProgress(storage);
  const entry = getMissionEntries(progress).find(({ id }) => id === missionId);
  if (entry.claimed) {
    return { balance: loadTokenBalance(storage), newlyClaimed: false };
  }
  if (!entry.completed) {
    throw new Error('Cette mission n’est pas encore terminée.');
  }

  const balance = awardTokens(
    mission.reward,
    TOKEN_REWARD_SOURCES.MISSION,
    mission.id,
    storage,
  );
  const updatedProgress = {
    ...progress,
    claimedMissionIds: [...progress.claimedMissionIds, mission.id],
  };
  saveMissionProgress(updatedProgress, storage);

  return { balance, newlyClaimed: true };
}

// Réclame automatiquement les missions terminées et non réclamées ; renvoie celles réclamées.
export function claimCompletedMissionRewards(storage) {
  storage = createSafeStorage(storage);
  return getMissionEntries(loadMissionProgress(storage))
    .filter((mission) => mission.completed && !mission.claimed)
    .map((mission) => {
      claimMissionReward(mission.id, storage);
      return mission;
    });
}
