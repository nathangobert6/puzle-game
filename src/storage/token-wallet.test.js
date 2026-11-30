import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProgression, saveProgression } from './progression.js';
import {
  awardTokens,
  loadTokenBalance,
  spendTokens,
  TOKEN_REWARD_SOURCES,
} from './token-wallet.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('awards and persists tokens from each supported reward source', () => {
  const storage = createMemoryStorage();
  const sources = Object.values(TOKEN_REWARD_SOURCES);

  sources.forEach((source, index) => {
    assert.equal(
      awardTokens(index + 1, source, `test-reward-${source}`, storage),
      ((index + 1) * (index + 2)) / 2,
    );
  });

  const expectedTotal = (sources.length * (sources.length + 1)) / 2;
  assert.equal(loadTokenBalance(storage), expectedTotal);
  assert.equal(loadProgression(storage).tokens, expectedTotal);
});

test('makes repeated reward claims idempotent', () => {
  const storage = createMemoryStorage();

  assert.equal(awardTokens(50, TOKEN_REWARD_SOURCES.MISSION, 'destroy-100', storage), 50);
  assert.equal(awardTokens(50, TOKEN_REWARD_SOURCES.MISSION, 'destroy-100', storage), 50);
  assert.equal(loadTokenBalance(storage), 50);
  assert.throws(
    () => awardTokens(75, TOKEN_REWARD_SOURCES.MISSION, 'destroy-100', storage),
    /déjà été réclamée/,
  );
});

test('rejects invalid token amounts and reward sources', () => {
  const storage = createMemoryStorage();

  assert.throws(
    () => awardTokens(0, TOKEN_REWARD_SOURCES.MISSION, 'invalid', storage),
    /entier positif/,
  );
  assert.throws(
    () => awardTokens(5, 'purchase', 'invalid', storage),
    /source de récompense.*invalide/,
  );
});

test('spends only affordable amounts and persists the new balance', () => {
  const storage = createMemoryStorage();
  saveProgression({ ...loadProgression(storage), tokens: 1000 }, storage);
  assert.equal(spendTokens(500, storage), true);
  assert.equal(loadTokenBalance(storage), 500);
  assert.equal(spendTokens(500, storage), true);
  assert.equal(loadTokenBalance(storage), 0);
  assert.equal(spendTokens(500, storage), false);
  assert.equal(loadTokenBalance(storage), 0);
  assert.throws(() => spendTokens(0, storage), /entier positif/);
});

test('refuses a payment if the debit cannot be saved', (t) => {
  const storage = createMemoryStorage();
  saveProgression({ ...loadProgression(storage), tokens: 1000 }, storage);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('storage unavailable'); };
  t.mock.method(console, 'error', () => {});
  assert.throws(() => spendTokens(500, storage), /enregistrer/);
  storage.setItem = write;
  assert.equal(loadTokenBalance(storage), 1000);
});
