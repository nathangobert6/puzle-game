import test from 'node:test';
import assert from 'node:assert/strict';
import { getAchievementEntries } from '../achievements/achievements.js';
import {
  loadAchievementProgress,
  loadFeaturedAchievements,
  recordAchievementActivity,
} from './achievements.js';
import { loadProgression } from './progression.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('unlocks achievements, awards tokens, and persists progress exactly once', () => {
  const storage = createMemoryStorage();
  const firstGame = recordAchievementActivity({ gamesPlayed: 1 }, storage);

  assert.deepEqual(firstGame.newlyUnlocked.map(({ id }) => id), ['first-pulze']);
  assert.equal(loadAchievementProgress(storage).unlockedAchievementIds.includes('first-pulze'), true);
  assert.equal(loadProgression(storage).tokens, 50); // first-pulze reward

  const repeatedGame = recordAchievementActivity({ gamesPlayed: 1 }, storage);
  assert.deepEqual(repeatedGame.newlyUnlocked, []);
  assert.equal(loadProgression(storage).tokens, 50);

  const highScore = recordAchievementActivity({ score: 50000 }, storage);
  assert.deepEqual(
    highScore.newlyUnlocked.map(({ id }) => id),
    ['score-1000', 'high-score', 'mega-score'],
  );
  // score-1000: 50, high-score: 100, mega-score: 200
  assert.equal(loadProgression(storage).tokens, 50 + 50 + 100 + 200);
  assert.equal(
    getAchievementEntries(loadAchievementProgress(storage))
      .filter(({ unlocked }) => unlocked).length,
    4,
  );
});

test('awards cumulative and combo achievements from tracked activity', () => {
  const storage = createMemoryStorage();
  recordAchievementActivity({ gamesPlayed: 1 }, storage);
  recordAchievementActivity(
    { gamesPlayed: 48, blocksDestroyed: 1000, specialBlocksUsed: 50 },
    storage,
  );
  const beforeCombo = loadProgression(storage).tokens;
  const unlocked = recordAchievementActivity({ gamesPlayed: 1, combo: 15 }, storage);

  assert.deepEqual(
    unlocked.newlyUnlocked.map(({ id }) => id),
    [
      'combo-3',
      'combo-5',
      'combo-master',
      'perfect-combo',
      'pulze-addict',
    ],
  );
  assert.ok(loadProgression(storage).tokens > beforeCombo);
});

test('migrates existing achievement data without losing permanent unlocks', () => {
  const storage = createMemoryStorage();
  storage.setItem(
    'pulze.achievements.v1',
    JSON.stringify({
      metrics: {
        gamesPlayed: 50,
        blocksDestroyed: 1000,
        highestScore: 50000,
        highestCombo: 15,
        specialBlocksUsed: 50,
      },
      unlockedAchievementIds: ['first-pulze', 'perfect-combo'],
    }),
  );

  const before = loadAchievementProgress(storage);
  const result = recordAchievementActivity({ gamesPlayed: 1 }, storage);

  assert.deepEqual(before.unlockedAchievementIds, ['first-pulze', 'perfect-combo']);
  assert.ok(result.newlyUnlocked.some(({ id }) => id === 'mega-score'));
  assert.ok(loadAchievementProgress(storage).unlockedAchievementIds.includes('perfect-combo'));
});

test('featured achievements are weekly-stable and only include locked achievements', () => {
  const storage = createMemoryStorage();
  const progress = loadAchievementProgress(storage);
  const monday = new Date(2026, 10, 23, 8);
  const laterInWeek = new Date(2026, 10, 29, 22);
  const first = loadFeaturedAchievements(storage, progress, monday);
  const refreshed = loadFeaturedAchievements(storage, progress, laterInWeek);
  const nextMonday = new Date(2026, 10, 30, 8);
  const nextWeek = loadFeaturedAchievements(
    storage,
    progress,
    nextMonday,
  );

  assert.deepEqual(refreshed.map(({ id }) => id), first.map(({ id }) => id));
  assert.notDeepEqual(nextWeek.map(({ id }) => id), first.map(({ id }) => id));
  assert.ok(first.length <= 4);
  assert.ok(first.every(({ unlocked }) => !unlocked));
  const persisted = JSON.parse(storage.getItem('pulze.achievements.featured.v1'));
  assert.equal(persisted.weekKey, '2026-11-30');
});

test('night, level, multi-combo, and special-type achievements unlock from tracked play', () => {
  const storage = createMemoryStorage();
  recordAchievementActivity({ currentLevel: 5, nightGames: 1 }, storage);
  for (let count = 0; count < 10; count += 1) {
    recordAchievementActivity(
      {
        combo: 5,
        specialTypesUsed: ['bomb', 'line-pulse', 'color-pulse'],
      },
      storage,
    );
  }

  const unlocked = loadAchievementProgress(storage).unlockedAchievementIds;
  assert.ok(unlocked.includes('level-5'));
  assert.ok(unlocked.includes('night-pulze'));
  assert.ok(unlocked.includes('combo-machine'));
  assert.ok(unlocked.includes('full-arsenal'));
});
