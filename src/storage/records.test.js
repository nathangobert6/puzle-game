import test from 'node:test';
import assert from 'node:assert/strict';
import { getNewRecords, getRecordsSnapshot, updateRecords } from './records.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const MONDAY = new Date(2025, 0, 6, 12);
const TUESDAY = new Date(2025, 0, 7, 12);
const NEXT_MONDAY = new Date(2025, 0, 13, 12);

test('keeps the best score at 50 000 after a lower run and raises it on a higher run', () => {
  const storage = createMemoryStorage();

  updateRecords({ score: 50000 }, storage, MONDAY);
  updateRecords({ score: 30000 }, storage, MONDAY);
  assert.equal(getRecordsSnapshot(storage, MONDAY).best, 50000);

  updateRecords({ score: 70000 }, storage, MONDAY);
  assert.equal(getRecordsSnapshot(storage, MONDAY).best, 70000);
});

test('resets day and week records by period while keeping the global best', () => {
  const storage = createMemoryStorage();

  updateRecords({ score: 900 }, storage, MONDAY);
  assert.equal(getRecordsSnapshot(storage, TUESDAY).day, 0);
  assert.equal(getRecordsSnapshot(storage, TUESDAY).week, 900);
  assert.equal(getRecordsSnapshot(storage, NEXT_MONDAY).week, 0);
  assert.equal(getRecordsSnapshot(storage, NEXT_MONDAY).best, 900);
});

test('detects new combo, largest group, blocks and daily records against the run start', () => {
  const storage = createMemoryStorage();
  const runStart = getRecordsSnapshot(storage, MONDAY);

  updateRecords({ score: 400, blocksCleared: 12, dailyScore: 400 }, storage, MONDAY);
  const after = getRecordsSnapshot(storage, MONDAY);
  const kinds = getNewRecords(runStart, after).map((record) => record.kind);

  assert.deepEqual(kinds, ['best', 'day', 'week', 'blocks', 'daily']);
  assert.deepEqual(getNewRecords(runStart, after).find((record) => record.kind === 'blocks'), {
    kind: 'blocks',
    previous: 0,
    value: 12,
  });
  assert.deepEqual(getNewRecords(after, after), []);
});

test('never lowers the blocks or daily records when a later run is weaker', () => {
  const storage = createMemoryStorage();

  updateRecords({ score: 500, blocksCleared: 40, dailyScore: 500 }, storage, MONDAY);
  updateRecords({ score: 200, blocksCleared: 5, dailyScore: 200 }, storage, MONDAY);
  const snapshot = getRecordsSnapshot(storage, MONDAY);

  assert.equal(snapshot.blocks, 40);
  assert.equal(snapshot.daily, 500);
});

test('persists records across a simulated refresh on the same storage', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };

  updateRecords({ score: 1200, blocksCleared: 9 }, storage, MONDAY);
  const afterRefresh = getRecordsSnapshot({ ...storage }, MONDAY);

  assert.equal(afterRefresh.best, 1200);
  assert.equal(afterRefresh.week, 1200);
  assert.equal(afterRefresh.blocks, 9);
});

test('recovers from a corrupt records value without losing the global best', () => {
  const storage = createMemoryStorage();
  const originalError = console.error;
  console.error = () => {};
  try {
    storage.setItem('pulze.records.v1', '{"day":"broken"}');
    updateRecords({ score: 300 }, storage, MONDAY);

    assert.equal(getRecordsSnapshot(storage, MONDAY).day, 300);
    assert.equal(storage.getItem('pulze.recovery.v1.pulze.records.v1'), '{"day":"broken"}');
  } finally {
    console.error = originalError;
  }
});
