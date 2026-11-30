import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  applyAchievementActivity,
  createInitialAchievementProgress,
  getAchievementEntries,
} from './achievements.js';

test('defines permanent achievements across the requested categories', () => {
  assert.ok(ACHIEVEMENTS.length >= 30);
  assert.deepEqual(ACHIEVEMENT_CATEGORIES, [
    'SCORE',
    'COMBO',
    'BLOCKS',
    'SPECIALS',
    'GAMES',
    'PROGRESSION',
    'RARE',
  ]);
  assert.ok(ACHIEVEMENTS.every(({ id, category, target, reward, metric }) =>
    id && ACHIEVEMENT_CATEGORIES.includes(category) && target > 0 && reward > 0 && metric));
  assert.equal(ACHIEVEMENTS.some(({ metric, target }) => metric === 'highestCombo' && target > 15), false);
  assert.ok(ACHIEVEMENTS.every(({ target, reward, metric }) => target > 0 && reward > 0 && metric));
});

test('tracks cumulative play, block, and special usage plus peak score and combo', () => {
  const progress = applyAchievementActivity(createInitialAchievementProgress(), {
    gamesPlayed: 1,
    blocksDestroyed: 72,
    score: 3600,
    combo: 5,
    specialBlocksUsed: 2,
  });

  assert.deepEqual(progress.metrics, {
    gamesPlayed: 1,
    blocksDestroyed: 72,
    highestScore: 3600,
    highestCombo: 5,
    specialBlocksUsed: 2,
    currentLevel: 1,
    gamesToday: 1,
    gamesTodayDateKey: progress.metrics.gamesTodayDateKey,
    nightGames: 0,
    strongCombos: 1,
    specialTypesUsed: [],
  });
  assert.equal(getAchievementEntries(progress).find(({ id }) => id === 'first-pulze').current, 1);
  assert.equal(
    getAchievementEntries(progress).find(({ id }) => id === 'high-score').current,
    3600,
  );
  assert.equal(
    getAchievementEntries(progress).find(({ id }) => id === 'one-more-pulze').current,
    1,
  );
});

test('retains the highest score and combo across later lower activity', () => {
  const initial = createInitialAchievementProgress();
  const peak = applyAchievementActivity(initial, { score: 12000, combo: 12 });
  const next = applyAchievementActivity(peak, { score: 500, combo: 2 });

  assert.equal(next.metrics.highestScore, 12000);
  assert.equal(next.metrics.highestCombo, 12);
});

test('rejects invalid activity rather than corrupting saved counters', () => {
  assert.throws(
    () => applyAchievementActivity(createInitialAchievementProgress(), { specialBlocksUsed: -1 }),
    /achievement activity is invalid/,
  );
});

test('daily-only progress rolls over without affecting permanent milestones', () => {
  const firstDay = new Date(2026, 10, 26, 10);
  const nextDay = new Date(2026, 10, 27, 10);
  const oneMorePulze = applyAchievementActivity(createInitialAchievementProgress(), {
    gamesPlayed: 10,
    activityDateKey: '2026-11-26',
  });

  assert.equal(
    getAchievementEntries(oneMorePulze, firstDay).find(({ id }) => id === 'one-more-pulze')
      .current,
    10,
  );
  assert.equal(
    getAchievementEntries(oneMorePulze, nextDay).find(({ id }) => id === 'one-more-pulze')
      .current,
    0,
  );
  assert.equal(oneMorePulze.unlockedAchievementIds.length, 0);
});
