import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelUpTokenReward } from '../config/token-economy.js';
import {
  applyRunProgression,
  calculateRunXp,
  createInitialProgression,
  xpRequiredForLevel,
} from './progression.js';

test('awards XP for score, blocks, combos, and completing a run', () => {
  assert.equal(calculateRunXp({ score: 100, blocksCleared: 10, bestCombo: 3 }), 62);
});

test('increases the XP requirement with each level', () => {
  assert.equal(xpRequiredForLevel(1), 100);
  assert.equal(xpRequiredForLevel(4), 175);
});

test('carries excess XP across levels and grants tokens for each level', () => {
  const result = applyRunProgression(
    { level: 1, xp: 80, tokens: 4 },
    { score: 5000, blocksCleared: 30, bestCombo: 5 },
  );

  assert.equal(result.earnedXp, 220);
  assert.equal(result.levelsGained, 2);
  assert.equal(result.tokensEarned, getLevelUpTokenReward(2) + getLevelUpTokenReward(3));
  assert.deepEqual(result.progression, {
    level: 3,
    xp: 75,
    tokens: 4,
    tokenClaims: [],
    xpClaims: [],
  });
});

test('starts a new profile at level one with no XP or tokens', () => {
  assert.deepEqual(createInitialProgression(), {
    level: 1,
    xp: 0,
    tokens: 0,
    tokenClaims: [],
    xpClaims: [],
  });
});

test('grants the first level within two short runs using the guaranteed opening', () => {
  const shortRun = { score: 930, blocksCleared: 18, bestCombo: 3 };
  const firstRun = applyRunProgression(createInitialProgression(), shortRun);
  const secondRun = applyRunProgression(firstRun.progression, shortRun);

  assert.equal(firstRun.earnedXp, 94);
  assert.equal(firstRun.levelsGained, 0);
  assert.equal(secondRun.levelsGained, 1);
  assert.equal(secondRun.tokensEarned, getLevelUpTokenReward(2));
});
