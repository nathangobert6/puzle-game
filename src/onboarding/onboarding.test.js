import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeOnboarding,
  isOnboardingComplete,
  ONBOARDING_STORAGE_KEY,
} from './onboarding.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('onboarding is shown until it is completed and stays completed', () => {
  const storage = createMemoryStorage();
  assert.equal(isOnboardingComplete(storage), false);

  completeOnboarding(storage);

  assert.equal(storage.getItem(ONBOARDING_STORAGE_KEY), 'completed');
  assert.equal(isOnboardingComplete(storage), true);
});
