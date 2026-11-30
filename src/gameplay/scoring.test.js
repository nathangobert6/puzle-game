import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceMultiplier,
  calculateBaseScore,
  calculateMoveScore,
  getComboMessage,
  SCORING_CONFIG,
} from './scoring.js';

test('awards the configured base score for each supported group size', () => {
  assert.equal(calculateBaseScore(3), 20);
  assert.equal(calculateBaseScore(4), 40);
  assert.equal(calculateBaseScore(5), 70);
  assert.equal(calculateBaseScore(6), 105);
  assert.equal(calculateBaseScore(7), 145);
  assert.equal(calculateBaseScore(8), 185);
  assert.equal(calculateBaseScore(2), 0);
});

test('applies the active multiplier to the base score', () => {
  assert.equal(calculateMoveScore(3, 1), 20);
  assert.equal(calculateMoveScore(4, 2), 80);
  assert.equal(calculateMoveScore(7, 5), 725);
});

test('raising the multiplier takes progressively larger groups and remains capped at x15', () => {
  const multipliers = [SCORING_CONFIG.startingMultiplier];
  while (multipliers.at(-1) < 9) {
    multipliers.push(advanceMultiplier(multipliers.at(-1), 6));
  }
  while (multipliers.at(-1) < SCORING_CONFIG.maxMultiplier) {
    multipliers.push(advanceMultiplier(multipliers.at(-1), 7));
  }

  assert.equal(multipliers.at(-1), 15);
  assert.ok(multipliers.length > 10);
  assert.equal(advanceMultiplier(15, 7), 15);
  assert.equal(advanceMultiplier(1, 3), 1);
  assert.equal(advanceMultiplier(8, 5, 40000), 7);
  assert.equal(advanceMultiplier(8, 3, 40000), 6);
  assert.equal(advanceMultiplier(8, 1), 8);
  assert.equal(advanceMultiplier(10, 5), 9);
  assert.equal(advanceMultiplier(10, 6), 11);
  assert.equal(advanceMultiplier(15, 7), 15);
  assert.equal(advanceMultiplier(15, 7, 40000), 13);
});

test('difficulty progresses smoothly across the score bands', async () => {
  const { getDifficultyProgress } = await import('./game-engine.js');
  const scores = [0, 2500, 5000, 10000, 15000, 22500, 30000, 40000, 50000, 100000];
  const values = scores.map(getDifficultyProgress);
  assert.deepEqual(values, [0, 0.1, 0.2, 0.3, 0.4, 0.525, 0.65, 0.75, 0.85, 1]);
  assert.ok(values.every((value, index) => index === 0 || value >= values[index - 1]));
});

test('selects feedback automatically from group size and combo strength', () => {
  assert.equal(getComboMessage(3, 1), null);
  assert.equal(getComboMessage(5, 1), 'GREAT');
  assert.equal(getComboMessage(3, 2), 'COMBO');
  assert.equal(getComboMessage(7, 1), 'MEGA');
  assert.equal(getComboMessage(8, 1), 'PULZE');
  assert.equal(getComboMessage(3, 5), 'PULZE');
});
