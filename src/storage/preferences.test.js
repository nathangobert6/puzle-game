import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPreferences, savePreferences } from './preferences.js';
import { detectLanguage } from '../i18n/translations.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('loads defaults and persists all audio and vibration settings', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadPreferences(storage), {
    soundEnabled: true,
    musicEnabled: true,
    vibrationEnabled: true,
    language: detectLanguage(),
  });

  const preferences = {
    soundEnabled: true,
    musicEnabled: true,
    vibrationEnabled: false,
    language: 'fr',
  };
  savePreferences(preferences, storage);
  assert.deepEqual(loadPreferences(storage), preferences);
});

test('fills new preferences with defaults when reading an older saved profile', () => {
  const storage = createMemoryStorage();
  storage.setItem('pulze.preferences.v1', JSON.stringify({ soundEnabled: true }));

  assert.deepEqual(loadPreferences(storage), {
    soundEnabled: true,
    musicEnabled: true,
    vibrationEnabled: true,
    language: detectLanguage(),
  });
});

test('recovers malformed preferences without deleting their saved value', () => {
  const storage = createMemoryStorage();
  const originalError = console.error;
  console.error = () => {};
  try {
    storage.setItem('pulze.preferences.v1', '{');
    assert.equal(loadPreferences(storage).soundEnabled, true);
    assert.equal(
      storage.getItem('pulze.recovery.v1.pulze.preferences.v1'),
      '{',
    );
  } finally {
    console.error = originalError;
  }
});

test('save still rejects invalid preference values', () => {
  const storage = createMemoryStorage();
  assert.throws(
    () => savePreferences({ soundEnabled: true }, storage),
    /préférences PULZE enregistrées sont invalides/,
  );

  assert.throws(
    () => savePreferences({
      soundEnabled: true,
      musicEnabled: false,
      vibrationEnabled: true,
      language: 'de',
    }, storage),
    /préférences PULZE enregistrées sont invalides/,
  );
});
