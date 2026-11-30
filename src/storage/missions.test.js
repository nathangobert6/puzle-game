import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimCompletedMissionRewards,
  claimMissionReward,
  loadMissionProgress,
  recordMissionActivity,
} from './missions.js';
import { loadTokenBalance } from './token-wallet.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('persists mission progress and awards a completed mission exactly once', () => {
  const storage = createMemoryStorage();
  recordMissionActivity(
    {
      gamesPlayed: 5,
      blocksDestroyed: 100,
      score: 5000,
      combo: 5,
      specialBlocksDestroyed: 10,
    },
    storage,
  );

  assert.equal(loadMissionProgress(storage).metrics.gamesPlayed, 5);
  assert.deepEqual(claimMissionReward('destroy-100-blocks', storage), {
    balance: 50,
    newlyClaimed: true,
  });
  assert.deepEqual(claimMissionReward('destroy-100-blocks', storage), {
    balance: 50,
    newlyClaimed: false,
  });
  assert.equal(loadTokenBalance(storage), 50);
  assert.deepEqual(loadMissionProgress(storage).claimedMissionIds, ['destroy-100-blocks']);
});

test('does not allow incomplete or unknown missions to be claimed', () => {
  const storage = createMemoryStorage();

  assert.throws(() => claimMissionReward('play-5-games', storage), /pas encore terminée/);
  assert.throws(() => claimMissionReward('missing-mission', storage), /Mission inconnue/);
  assert.equal(loadTokenBalance(storage), 0);
});

test('auto-claims completed missions once and credits their tokens', () => {
  const storage = createMemoryStorage();
  const before = loadTokenBalance(storage);
  recordMissionActivity(
    { gamesPlayed: 5, blocksDestroyed: 100, score: 5000, combo: 5, specialBlocksDestroyed: 10 },
    storage,
  );

  const claimed = claimCompletedMissionRewards(storage);
  const rewarded = claimed.reduce((sum, mission) => sum + mission.reward, 0);
  assert.ok(claimed.length > 0);
  assert.equal(loadTokenBalance(storage), before + rewarded);

  assert.deepEqual(claimCompletedMissionRewards(storage), []);
  assert.equal(loadTokenBalance(storage), before + rewarded);
});
