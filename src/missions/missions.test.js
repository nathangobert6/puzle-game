import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMissionActivity,
  createInitialMissionProgress,
  getMissionEntries,
  MISSIONS,
} from './missions.js';

test('defines all requested missions with an objective and token reward', () => {
  assert.equal(MISSIONS.length, 8);
  assert.ok(MISSIONS.every(({ target, reward, metric }) => target > 0 && reward > 0 && metric));
});

test('accumulates game, score, block, combo, and special-block mission activity', () => {
  const progress = applyMissionActivity(createInitialMissionProgress(), {
    gamesPlayed: 1,
    blocksDestroyed: 72,
    score: 3600,
    combo: 5,
    specialBlocksDestroyed: 2,
  });

  assert.deepEqual(progress.metrics, {
    gamesPlayed: 1,
    blocksDestroyed: 72,
    highestScore: 3600,
    highestCombo: 5,
    specialBlocksDestroyed: 2,
  });
  assert.equal(getMissionEntries(progress).find(({ id }) => id === 'combo-5').completed, true);
  assert.equal(
    getMissionEntries(progress).find(({ id }) => id === 'destroy-100-blocks').current,
    72,
  );
});
