import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimDailyChallengeReward,
  loadDailyChallenge,
  recordDailyChallengeRun,
} from './daily-challenge.js';
import { DAILY_CHALLENGE_REWARD, DAILY_CHALLENGES } from '../daily-challenge/daily-challenge.js';
import { loadTokenBalance } from './token-wallet.js';

const STORAGE_KEY = 'pulze.daily-challenge.v1';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const EMPTY_RUN = {
  score: 0,
  maxMultiplier: 0,
  blocksDestroyed: 0,
  specialBlocksUsed: 0,
  largestGroup: 0,
  comboMoves: 0,
  movesUsed: 0,
  boostersUsed: 0,
};

// Completes the day's challenge with a run that satisfies its metric and constraint.
function completeToday(storage, now) {
  const current = loadDailyChallenge(storage, now);
  const { metric, target } = current.challenge;
  const stats = { ...EMPTY_RUN, movesUsed: 1 };
  const key = {
    score: 'score',
    multiplier: 'maxMultiplier',
    blocksDestroyed: 'blocksDestroyed',
    specialBlocksUsed: 'specialBlocksUsed',
    largestGroup: 'largestGroup',
    comboMoves: 'comboMoves',
  }[metric];
  stats[key] = target;
  if (current.challenge.constraint.type === 'boosters') stats.boostersUsed = 0;
  return recordDailyChallengeRun(stats, storage, now, current.challenge.id);
}

test('replaces the progress when the local date changes and keeps the best score', () => {
  const storage = createMemoryStorage();
  const today = new Date(2025, 5, 1, 14);
  recordDailyChallengeRun({ ...EMPTY_RUN, score: 1500 }, storage, today, loadDailyChallenge(storage, today).challenge.id);

  const tomorrow = loadDailyChallenge(storage, new Date(2025, 5, 2, 0, 1));
  assert.notEqual(tomorrow.challenge.id, loadDailyChallenge(storage, today).challenge.id);
  assert.equal(tomorrow.progress, 0);
  assert.equal(tomorrow.completed, false);
  assert.equal(tomorrow.claimed, false);
  assert.equal(tomorrow.bestScore, 1500);
  assert.equal(tomorrow.todayBestScore, 0);
});

test('the same local day keeps the same challenge and saved progress after a refresh', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 10, 26, 13);
  const initial = loadDailyChallenge(storage, now);
  recordDailyChallengeRun({ ...EMPTY_RUN, score: 777 }, storage, now, initial.challenge.id);

  const reloaded = loadDailyChallenge(storage, new Date(2026, 10, 26, 23, 59));
  assert.equal(reloaded.challenge.id, initial.challenge.id);
  assert.equal(reloaded.todayBestScore, 777);
  assert.equal(reloaded.bestScore, 777);
});

test('ignores a run recorded under a previous challenge', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 0, 10, 23, 59);
  const current = loadDailyChallenge(storage, now);
  const staleId = '2026-01-09:score-4000';
  recordDailyChallengeRun({ ...EMPTY_RUN, score: 9999 }, storage, now, staleId);

  assert.equal(loadDailyChallenge(storage, now).bestScore, 0);
  assert.equal(current.challenge.id !== staleId, true);
});

test('rejects claims before completion and credits the reward only once', () => {
  const storage = createMemoryStorage();
  const now = new Date(2025, 6, 14, 12);
  assert.throws(
    () => claimDailyChallengeReward(storage, now),
    /n’est pas encore terminé/,
  );

  completeToday(storage, now);
  const before = loadTokenBalance(storage);
  const firstClaim = claimDailyChallengeReward(storage, now);
  const secondClaim = claimDailyChallengeReward(storage, now);

  assert.equal(firstClaim.newlyClaimed, true);
  assert.equal(firstClaim.balance - before >= DAILY_CHALLENGE_REWARD.tokens, true);
  assert.equal(secondClaim.newlyClaimed, false);
  assert.equal(secondClaim.balance, firstClaim.balance);
  assert.equal(loadDailyChallenge(storage, now).claimed, true);
});

test('a claimed reward survives a refresh and cannot be collected again', () => {
  const storage = createMemoryStorage();
  const now = new Date(2025, 6, 15, 12);
  completeToday(storage, now);
  claimDailyChallengeReward(storage, now);

  const reloaded = new Date(2025, 6, 15, 18);
  assert.equal(loadDailyChallenge(storage, reloaded).claimed, true);
  assert.equal(claimDailyChallengeReward(storage, reloaded).newlyClaimed, false);
});

test('streak grows on consecutive completed days and resets after a missed day', () => {
  const storage = createMemoryStorage();
  completeToday(storage, new Date(2025, 8, 8, 20));
  completeToday(storage, new Date(2025, 8, 9, 20));
  assert.equal(loadDailyChallenge(storage, new Date(2025, 8, 9, 21)).streak, 2);

  const missed = loadDailyChallenge(storage, new Date(2025, 8, 11, 9));
  assert.equal(missed.streak, 0);
  assert.equal(missed.bestScore > 0, true);
});

test('a missed day never removes tokens already earned from a previous claim', () => {
  const storage = createMemoryStorage();
  completeToday(storage, new Date(2025, 8, 8, 20));
  const claim = claimDailyChallengeReward(storage, new Date(2025, 8, 8, 21));
  loadDailyChallenge(storage, new Date(2025, 8, 12, 9));

  assert.equal(loadTokenBalance(storage), claim.balance);
});

test('stores the challenge state so it persists across a refresh', () => {
  const storage = createMemoryStorage();
  loadDailyChallenge(storage, new Date(2026, 4, 2, 10));
  const saved = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.equal(saved.dateKey, '2026-05-02');
  assert.equal(saved.challengeId.startsWith('2026-05-02:'), true);
});
