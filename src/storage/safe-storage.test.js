import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSafeStorage,
  loadValidatedJSON,
} from './safe-storage.js';

test('keeps session reads and writes working when the storage backend throws', () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const storage = createSafeStorage({
      getItem() {
        throw new Error('storage is blocked');
      },
      setItem() {
        throw new Error('storage is full');
      },
      removeItem() {
        throw new Error('storage is blocked');
      },
    });

    assert.equal(storage.getItem('key'), null);
    assert.equal(storage.setItem('key', 'value'), false);
    assert.equal(storage.getItem('key'), 'value');
    assert.equal(storage.removeItem('key'), false);
    assert.equal(storage.getItem('key'), null);
  } finally {
    console.error = originalError;
  }
});

test('preserves invalid persisted JSON while returning a safe default', () => {
  const values = new Map([['progress', '{']]);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(
      loadValidatedJSON(storage, 'progress', () => ({ score: 0 }), (value) => value),
      { score: 0 },
    );
    assert.equal(values.get('progress'), '{');
    assert.equal(values.get('pulze.recovery.v1.progress'), '{');
  } finally {
    console.error = originalError;
  }
});
