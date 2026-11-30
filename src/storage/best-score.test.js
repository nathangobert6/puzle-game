import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBestScore, saveBestScore } from './best-score.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('loads zero initially and persists a new best score across reads', () => {
  const storage = createMemoryStorage();

  assert.equal(loadBestScore(storage), 0);
  assert.equal(saveBestScore(240, storage), 240);
  assert.equal(loadBestScore(storage), 240);
});

test('keeps the existing record when a lower score is saved', () => {
  const storage = createMemoryStorage();

  saveBestScore(500, storage);
  assert.equal(saveBestScore(320, storage), 500);
  assert.equal(loadBestScore(storage), 500);
});

test('falls back for an invalid score and keeps a copy of the invalid value', () => {
  const storage = createMemoryStorage();
  const originalError = console.error;
  console.error = () => {};
  try {
    storage.setItem('pulze.best-score.v1', 'not-a-score');

    assert.equal(loadBestScore(storage), 0);
    assert.equal(
      storage.getItem('pulze.recovery.v1.pulze.best-score.v1'),
      'not-a-score',
    );
  } finally {
    console.error = originalError;
  }
});
