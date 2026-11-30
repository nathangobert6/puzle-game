import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDailyRun,
  DAILY_CHALLENGES,
  createDailyChallengeForDate,
  createInitialDailyChallengeState,
  getLocalDateKey,
} from './daily-challenge.js';

const EMPTY_RUN = Object.freeze({
  score: 0,
  maxMultiplier: 0,
  blocksDestroyed: 0,
  specialBlocksUsed: 0,
  largestGroup: 0,
  comboMoves: 0,
  movesUsed: 0,
  boostersUsed: 0,
});

const run = (overrides) => ({ ...EMPTY_RUN, ...overrides });

function challengeOfType(type) {
  const template = DAILY_CHALLENGES.find((entry) => entry.type === type);
  return { ...template, dateKey: '2026-03-04', id: `2026-03-04:${type}` };
}

test('uses the phone local calendar date rather than a UTC date string', () => {
  const localDate = new Date(2025, 0, 2, 23, 45);
  assert.equal(getLocalDateKey(localDate), '2025-01-02');
  assert.equal(createDailyChallengeForDate(localDate).dateKey, '2025-01-02');
});

test('keeps the same challenge throughout one local day and rotates the next day', () => {
  const today = new Date(2025, 4, 17, 8);
  const laterToday = new Date(2025, 4, 17, 23, 59);
  const tomorrow = new Date(2025, 4, 18, 0, 1);

  assert.deepEqual(createDailyChallengeForDate(today), createDailyChallengeForDate(laterToday));
  assert.notEqual(
    createDailyChallengeForDate(today).type,
    createDailyChallengeForDate(tomorrow).type,
  );
});

test('cycles through every template before repeating and keeps targets reachable', () => {
  const types = Array.from({ length: DAILY_CHALLENGES.length }, (_, offset) =>
    createDailyChallengeForDate(new Date(2026, 0, 1 + offset, 12)).type,
  );
  assert.equal(new Set(types).size, DAILY_CHALLENGES.length);
  assert.ok(
    DAILY_CHALLENGES.every(({ metric, target }) => !(metric === 'multiplier' && target > 15)),
  );
});

test('progress keeps the best single run instead of summing runs', () => {
  const challenge = challengeOfType('score-4000');
  const state = createInitialDailyChallengeState(challenge);
  const first = applyDailyRun(state, challenge, run({ score: 2500 }));
  const second = applyDailyRun(first, challenge, run({ score: 1200 }));

  assert.equal(second.progress, 2500);
  assert.equal(second.completed, false);
  assert.equal(second.todayBestScore, 2500);
});

test('completing the goal increments the streak once and clamps progress', () => {
  const challenge = challengeOfType('score-4000');
  const state = createInitialDailyChallengeState(challenge);
  const complete = applyDailyRun(state, challenge, run({ score: 9999 }));
  const again = applyDailyRun(complete, challenge, run({ score: 12000 }));

  assert.equal(complete.progress, 4000);
  assert.equal(complete.completed, true);
  assert.equal(complete.streak, 1);
  assert.equal(again.streak, 1);
  assert.equal(again.bestScore, 12000);
});

test('a run that breaks the move limit does not count toward the challenge', () => {
  const challenge = challengeOfType('moves-25');
  const state = createInitialDailyChallengeState(challenge);
  const tooLong = applyDailyRun(state, challenge, run({ score: 5000, movesUsed: 26 }));
  const withinLimit = applyDailyRun(state, challenge, run({ score: 3000, movesUsed: 25 }));

  assert.equal(tooLong.progress, 0);
  assert.equal(tooLong.bestScore, 0);
  assert.equal(withinLimit.completed, true);
});

test('a run that uses a forbidden booster does not count toward the challenge', () => {
  const challenge = challengeOfType('no-booster-6000');
  const state = createInitialDailyChallengeState(challenge);
  const withBooster = applyDailyRun(state, challenge, run({ score: 7000, boostersUsed: 1 }));

  assert.equal(withBooster.completed, false);
  assert.equal(withBooster.progress, 0);
});

test('rejects invalid run statistics', () => {
  const challenge = challengeOfType('score-4000');
  const state = createInitialDailyChallengeState(challenge);
  assert.throws(
    () => applyDailyRun(state, challenge, run({ score: -1 })),
    /statistiques.*invalides/i,
  );
  assert.throws(() => getLocalDateKey(new Date(Number.NaN)), /date.*invalide/i);
});
