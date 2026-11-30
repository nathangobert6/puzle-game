import test from 'node:test';
import assert from 'node:assert/strict';
import { resetProgress } from './reset-progress.js';

function createMemoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test('removes all local progress while preserving audio preferences and unrelated data', () => {
  const storage = createMemoryStorage({
    'pulze.best-score.v1': '300',
    'pulze.progression.v1': '{}',
    'pulze.missions.v1': '{}',
    'pulze.daily-challenge.v1': '{}',
    'pulze.achievements.v1': '{}',
    'pulze.achievements.featured.v1': '{}',
    'pulze.missions.daily.v1': '{}',
    'pulze.missions.weekly.v1': '{}',
    'pulze.statistics.v1': '{}',
    'pulze.preferences.v1': '{"soundEnabled":true}',
    'other.application.data': 'preserve',
  });

  resetProgress(storage);

  for (const key of [
    'pulze.best-score.v1',
    'pulze.progression.v1',
    'pulze.missions.v1',
    'pulze.daily-challenge.v1',
    'pulze.achievements.v1',
    'pulze.achievements.featured.v1',
    'pulze.missions.daily.v1',
    'pulze.missions.weekly.v1',
    'pulze.statistics.v1',
  ]) {
    assert.equal(storage.getItem(key), null);
  }
  assert.notEqual(storage.getItem('pulze.preferences.v1'), null);
  assert.equal(storage.getItem('other.application.data'), 'preserve');
});
