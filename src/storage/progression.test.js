import test from 'node:test';
import assert from 'node:assert/strict';
import { claimProgressionReward, loadProgression, saveProgression } from './progression.js';
import { getLevelUpTokenReward } from '../config/token-economy.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('persists level, XP, and tokens between progression reads', () => {
  const storage = createMemoryStorage();
  const progression = {
    level: 3,
    xp: 45,
    tokens: 20,
    tokenClaims: [],
    xpClaims: [],
  };

  assert.deepEqual(loadProgression(storage), {
    level: 1,
    xp: 0,
    tokens: 0,
    tokenClaims: [],
    xpClaims: [],
  });
  saveProgression(progression, storage);
  assert.deepEqual(loadProgression(storage), progression);
});

test('falls back safely for malformed or out-of-range progression and preserves its raw value', () => {
  const storage = createMemoryStorage();
  const originalError = console.error;
  console.error = () => {};
  try {
    storage.setItem('pulze.progression.v1', '{');
    assert.deepEqual(loadProgression(storage), {
      level: 1,
      xp: 0,
      tokens: 0,
      tokenClaims: [],
      xpClaims: [],
    });
    assert.equal(
      storage.getItem('pulze.recovery.v1.pulze.progression.v1'),
      '{',
    );

    storage.setItem(
      'pulze.progression.v1',
      JSON.stringify({
        level: 1,
        xp: 100,
        tokens: 0,
        tokenClaims: [],
        xpClaims: [],
      }),
    );
    assert.equal(loadProgression(storage).level, 1);
  } finally {
    console.error = originalError;
  }
});

test('level-up tokens from claimed rewards match the shared level reward rules', () => {
  const storage = createMemoryStorage();
  saveProgression(
    { level: 4, xp: 0, tokens: 0, tokenClaims: [], xpClaims: [] },
    storage,
  );
  const xpToLevelFive = 100 + 25 * 3;
  const result = claimProgressionReward({ xp: xpToLevelFive, tokens: 5, source: 'mission', rewardId: 'm-1' }, storage);

  assert.equal(result.progression.level, 5);
  assert.equal(result.progression.tokens, 5 + getLevelUpTokenReward(5));
  assert.deepEqual(
    result.progression.tokenClaims.find((claim) => claim.rewardId === 'level-5'),
    { source: 'level', rewardId: 'level-5', amount: getLevelUpTokenReward(5) },
  );
});

test('an existing level claim from an earlier version is not awarded twice', () => {
  const storage = createMemoryStorage();
  saveProgression(
    {
      level: 1,
      xp: 0,
      tokens: 10,
      tokenClaims: [{ source: 'level', rewardId: 'level-2', amount: 10 }],
      xpClaims: [],
    },
    storage,
  );
  const result = claimProgressionReward({ xp: 100, tokens: 5, source: 'mission', rewardId: 'm-2' }, storage);

  assert.equal(result.progression.level, 2);
  assert.equal(result.progression.tokens, 15);
});
