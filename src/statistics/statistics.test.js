import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStatisticsUpdate,
  createInitialStatistics,
  validateStatistics,
} from './statistics.js';

test('missing statistics from older saves default to zero', () => {
  assert.deepEqual(validateStatistics({ totalScore: 150 }), { ...createInitialStatistics(), totalScore: 150 });
});

test('counters add up and maxima only rise', () => {
  const afterFirst = applyStatisticsUpdate(createInitialStatistics(), {
    add: { totalScore: 250, blocksDestroyed: 4 },
    max: { bestCombo: 6, largestGroup: 5 },
  });
  const afterSecond = applyStatisticsUpdate(afterFirst, {
    add: { totalScore: 900 },
    max: { bestCombo: 3, largestGroup: 7 },
  });

  assert.equal(afterSecond.totalScore, 1150);
  assert.equal(afterSecond.blocksDestroyed, 4);
  assert.equal(afterSecond.bestCombo, 6);
  assert.equal(afterSecond.largestGroup, 7);
});

test('rejects unknown fields, negative amounts, and overflow', () => {
  assert.throws(() => applyStatisticsUpdate(createInitialStatistics(), { add: { unknown: 1 } }), /Statistique inconnue/);
  assert.throws(() => applyStatisticsUpdate(createInitialStatistics(), { add: { totalScore: -1 } }), /entier positif/);
  assert.throws(
    () => applyStatisticsUpdate({ ...createInitialStatistics(), totalScore: Number.MAX_SAFE_INTEGER }, { add: { totalScore: 1 } }),
    /dépasse/,
  );
  assert.throws(() => validateStatistics({ totalScore: 0.5 }), /invalides/);
});
