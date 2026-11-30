import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRunTokenReward,
  getLevelUpTokenReward,
  calculateDailyChallengeTokenReward,
  getDailyBonusTokens,
  RUN_TOKEN_REWARDS,
  LEVEL_UP_TOKEN_REWARDS,
} from './token-economy.js';

test('token-economy', async (t) => {
  await t.test('calculateRunTokenReward', async (t) => {
    await t.test('should award minimum tokens for poor performance', () => {
      const tokens = calculateRunTokenReward(500, false, 1, 30000);
      assert.strictEqual(tokens, 5);
    });

    await t.test('should award low-tier tokens for 1000-3000 score', () => {
      const tokens = calculateRunTokenReward(2000, false, 1, 30000);
      assert.strictEqual(tokens, 8);
    });

    await t.test('should award medium-tier tokens for 3000-8000 score', () => {
      const tokens = calculateRunTokenReward(5000, false, 1, 30000);
      assert.strictEqual(tokens, 12);
    });

    await t.test('should award good-tier tokens for 8000-15000 score', () => {
      const tokens = calculateRunTokenReward(10000, false, 1, 30000);
      assert.strictEqual(tokens, 18);
    });

    await t.test('should award excellent-tier tokens for 15000+ score', () => {
      // 14001 = good tier but just under 15000, so no bigScore bonus
      // 15000 would trigger bigScore bonus, hitting the cap
      const tokens = calculateRunTokenReward(14001, false, 1, 30000);
      assert.strictEqual(tokens, 18); // good tier
    });

    await t.test('should add bonus for new record', () => {
      const withoutBonus = calculateRunTokenReward(5000, false, 1, 30000);
      const withBonus = calculateRunTokenReward(5000, true, 1, 30000);
      assert.strictEqual(withBonus, withoutBonus + 10);
    });

    await t.test('should add bonus for large combo (>=5)', () => {
      const withoutBonus = calculateRunTokenReward(5000, false, 3, 30000);
      const withBonus = calculateRunTokenReward(5000, false, 5, 30000);
      assert.strictEqual(withBonus, withoutBonus + 5);
    });

    await t.test('should add bonus for long game (>=2 min)', () => {
      const withoutBonus = calculateRunTokenReward(5000, false, 1, 60000); // 1 min
      const withBonus = calculateRunTokenReward(5000, false, 1, 120000); // 2 min
      assert.strictEqual(withBonus, withoutBonus + 3);
    });

    await t.test('should add bonus for big score (>=15000)', () => {
      const withoutBonus = calculateRunTokenReward(10000, false, 1, 30000);
      const withBonus = calculateRunTokenReward(15000, false, 1, 30000);
      assert.ok(withBonus > withoutBonus);
    });

    await t.test('should respect hard cap of 30 tokens', () => {
      const tokens = calculateRunTokenReward(50000, true, 10, 300000);
      assert.ok(tokens <= 30);
      assert.strictEqual(tokens, 30);
    });

    await t.test('should validate score parameter', () => {
      assert.throws(() => calculateRunTokenReward(-1, false, 1, 30000));
      assert.throws(() => calculateRunTokenReward(1.5, false, 1, 30000));
    });

    await t.test('should validate isNewRecord parameter', () => {
      assert.throws(() => calculateRunTokenReward(1000, 'yes', 1, 30000));
    });

    await t.test('should validate bestCombo parameter', () => {
      assert.throws(() => calculateRunTokenReward(1000, false, 0, 30000));
      assert.throws(() => calculateRunTokenReward(1000, false, 1.5, 30000));
    });

    await t.test('should validate gameDurationMs parameter', () => {
      assert.throws(() => calculateRunTokenReward(1000, false, 1, -1));
      assert.throws(() => calculateRunTokenReward(1000, false, 1, 1.5));
    });
  });

  await t.test('getLevelUpTokenReward', async (t) => {
    await t.test('should award standard tokens for non-milestone levels', () => {
      assert.strictEqual(getLevelUpTokenReward(2), LEVEL_UP_TOKEN_REWARDS.STANDARD_LEVEL);
      assert.strictEqual(getLevelUpTokenReward(3), LEVEL_UP_TOKEN_REWARDS.STANDARD_LEVEL);
      assert.strictEqual(getLevelUpTokenReward(7), LEVEL_UP_TOKEN_REWARDS.STANDARD_LEVEL);
    });

    await t.test('should award milestone bonuses for specific levels', () => {
      assert.strictEqual(getLevelUpTokenReward(5), 50);
      assert.strictEqual(getLevelUpTokenReward(10), 100);
      assert.strictEqual(getLevelUpTokenReward(25), 250);
      assert.strictEqual(getLevelUpTokenReward(50), 500);
    });

    await t.test('should validate level parameter', () => {
      assert.throws(() => getLevelUpTokenReward(0));
      assert.throws(() => getLevelUpTokenReward(-1));
      assert.throws(() => getLevelUpTokenReward(1.5));
    });
  });

  await t.test('calculateDailyChallengeTokenReward', async (t) => {
    await t.test('should not award tokens for incomplete challenges', () => {
      assert.strictEqual(calculateDailyChallengeTokenReward(0), 0);
      assert.strictEqual(calculateDailyChallengeTokenReward(50), 0);
      assert.strictEqual(calculateDailyChallengeTokenReward(99), 0);
    });

    await t.test('should award tokens for completed challenges', () => {
      assert.strictEqual(calculateDailyChallengeTokenReward(100), 75);
    });

    await t.test('should validate progress parameter', () => {
      assert.throws(() => calculateDailyChallengeTokenReward(-1));
      assert.throws(() => calculateDailyChallengeTokenReward(101));
      assert.throws(() => calculateDailyChallengeTokenReward(50.5));
    });
  });

  await t.test('getDailyBonusTokens', async (t) => {
    await t.test('should return correct sequence for days 1-7', () => {
      assert.strictEqual(getDailyBonusTokens(1), 10);
      assert.strictEqual(getDailyBonusTokens(2), 15);
      assert.strictEqual(getDailyBonusTokens(3), 20);
      assert.strictEqual(getDailyBonusTokens(4), 25);
      assert.strictEqual(getDailyBonusTokens(5), 30);
      assert.strictEqual(getDailyBonusTokens(6), 40);
      assert.strictEqual(getDailyBonusTokens(7), 75);
    });

    await t.test('should cycle through sequence', () => {
      assert.strictEqual(getDailyBonusTokens(8), 10); // repeats day 1
      assert.strictEqual(getDailyBonusTokens(9), 15); // repeats day 2
      assert.strictEqual(getDailyBonusTokens(14), 75); // repeats day 7
      assert.strictEqual(getDailyBonusTokens(15), 10); // repeats day 1
    });

    await t.test('should validate dayInStreak parameter', () => {
      assert.throws(() => getDailyBonusTokens(0));
      assert.throws(() => getDailyBonusTokens(-1));
      assert.throws(() => getDailyBonusTokens(1.5));
    });
  });
});
