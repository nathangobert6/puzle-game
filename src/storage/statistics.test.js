import test from 'node:test';
import assert from 'node:assert/strict';
import { TOKEN_REWARD_SOURCES, awardTokens } from './token-wallet.js';
import { recordAchievementActivity } from './achievements.js';
import { recordMissionActivity } from './missions.js';
import { loadProgression, saveProgression } from './progression.js';
import { saveBestScore } from './best-score.js';
import { loadStatistics, recordStatisticsUpdate } from './statistics.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('seeds legacy totals once and never counts them twice', () => {
  const storage = createMemoryStorage();
  recordAchievementActivity(
    { gamesPlayed: 3, blocksDestroyed: 120, score: 3500, combo: 7, specialBlocksUsed: 4 },
    storage,
  );
  recordMissionActivity(
    { gamesPlayed: 4, blocksDestroyed: 250, score: 4200, combo: 8, specialBlocksDestroyed: 6 },
    storage,
  );
  saveBestScore(4200, storage);
  awardTokens(50, TOKEN_REWARD_SOURCES.MISSION, 'test-reward', storage);
  const progression = loadProgression(storage);
  saveProgression({ ...progression, level: 2, xp: 10 }, storage);

  const seeded = loadStatistics(storage);
  assert.equal(seeded.gamesStarted, 4);
  assert.equal(seeded.blocksDestroyed, 250);
  assert.equal(seeded.bestCombo, 8);
  assert.equal(seeded.currentLevel, 2);
  assert.equal(seeded.bestScore, 4200);
  assert.equal(seeded.largestGroup, 0);
  assert.equal(seeded.bombsUsed, 0);

  recordStatisticsUpdate({ add: { gamesStarted: 1 } }, storage);
  assert.equal(loadStatistics(storage).gamesStarted, 5);
});

test('real gameplay updates survive a reload of the same storage', () => {
  const storage = createMemoryStorage();
  recordStatisticsUpdate({ add: { gamesStarted: 1, totalScore: 800, bombsUsed: 2 }, max: { bestCombo: 5 } }, storage);

  const reloaded = loadStatistics(storage);
  assert.equal(reloaded.gamesStarted, 1);
  assert.equal(reloaded.totalScore, 800);
  assert.equal(reloaded.bombsUsed, 2);
  assert.equal(reloaded.bestCombo, 5);
  assert.equal(reloaded.averageScore, 800);
});

test('empty storage reports zero games and zero averages without NaN', () => {
  const stats = loadStatistics(createMemoryStorage());
  assert.equal(stats.gamesStarted, 0);
  assert.equal(stats.averageScore, 0);
  assert.equal(stats.averageRunDurationMs, 0);
  assert.equal(stats.totalTokensEarned, 0);
  assert.equal(stats.currentLevel, 1);
});
