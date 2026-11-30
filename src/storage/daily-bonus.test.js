import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialDailyBonusState,
  validateDailyBonusState,
  loadDailyBonusState,
  saveDailyBonusState,
  calculateStreakDay,
  claimDailyBonus,
  canClaimDailyBonus,
  getDailyBonusStatus,
} from './daily-bonus.js';

test('daily-bonus', async (t) => {
  await t.test('createInitialDailyBonusState', () => {
    const state = createInitialDailyBonusState();
    assert.deepStrictEqual(state, {
      lastClaimedDateKey: null,
      currentStreak: 0,
      totalBonusesClaimed: 0,
    });
  });

  await t.test('validateDailyBonusState', async (t) => {
    await t.test('should validate correct state', () => {
      const state = {
        lastClaimedDateKey: '2025-01-15',
        currentStreak: 3,
        totalBonusesClaimed: 5,
      };
      const validated = validateDailyBonusState(state);
      assert.deepStrictEqual(validated, state);
    });

    await t.test('should allow null lastClaimedDateKey', () => {
      const state = {
        lastClaimedDateKey: null,
        currentStreak: 0,
        totalBonusesClaimed: 0,
      };
      const validated = validateDailyBonusState(state);
      assert.deepStrictEqual(validated, state);
    });

    await t.test('should reject invalid types', () => {
      assert.throws(() =>
        validateDailyBonusState({
          lastClaimedDateKey: 'invalid-date',
          currentStreak: 1,
          totalBonusesClaimed: 1,
        }),
      );
    });

    await t.test('should reject negative streak', () => {
      assert.throws(() =>
        validateDailyBonusState({
          lastClaimedDateKey: '2025-01-15',
          currentStreak: -1,
          totalBonusesClaimed: 1,
        }),
      );
    });
  });

  await t.test('calculateStreakDay', async (t) => {
    await t.test('should return 1 for first bonus', () => {
      const day = calculateStreakDay(null);
      assert.strictEqual(day, 1);
    });

    await t.test('should return 1 when claimed today', () => {
      const now = new Date('2025-01-15');
      const day = calculateStreakDay('2025-01-15', now);
      assert.strictEqual(day, 1);
    });

    await t.test('should return 2 when claimed yesterday', () => {
      const now = new Date('2025-01-16');
      const day = calculateStreakDay('2025-01-15', now);
      assert.strictEqual(day, 2);
    });

    await t.test('should return 1 when streak broken', () => {
      const now = new Date('2025-01-17');
      const day = calculateStreakDay('2025-01-15', now);
      assert.strictEqual(day, 1);
    });

    await t.test('should validate lastClaimedDateKey format', () => {
      const now = new Date('2025-01-15');
      assert.throws(() => calculateStreakDay('invalid', now));
    });

    await t.test('should validate now parameter', () => {
      assert.throws(() => calculateStreakDay('2025-01-15', 'not a date'));
    });
  });

  await t.test('claimDailyBonus', async (t) => {
    await t.test('should claim first bonus', () => {
      const storage = new Map();
      const now = new Date('2025-01-15');
      const result = claimDailyBonus(storage, now);

      assert.ok(result !== null);
      assert.strictEqual(result.newStreak, 1);
      assert.strictEqual(result.dayInSequence, 1);

      // Verify state was saved
      const state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 1);
      assert.strictEqual(state.lastClaimedDateKey, '2025-01-15');
      assert.strictEqual(state.totalBonusesClaimed, 1);
    });

    await t.test('should return null if already claimed today', () => {
      const storage = new Map();
      const now = new Date('2025-01-15');

      // First claim
      claimDailyBonus(storage, now);

      // Second attempt same day
      const result = claimDailyBonus(storage, now);
      assert.strictEqual(result, null);
    });

    await t.test('should increment streak for consecutive claims', () => {
      const storage = new Map();

      // Day 1
      claimDailyBonus(storage, new Date('2025-01-15'));
      let state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 1);

      // Day 2 (consecutive)
      const result = claimDailyBonus(storage, new Date('2025-01-16'));
      state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 2);
      assert.strictEqual(result.newStreak, 2);
    });

    await t.test('should reset streak when day is skipped', () => {
      const storage = new Map();

      // Day 1
      claimDailyBonus(storage, new Date('2025-01-15'));

      // Day 3 (skip day 2, streak broken)
      const result = claimDailyBonus(storage, new Date('2025-01-17'));
      const state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 1);
      assert.strictEqual(result.newStreak, 1);
    });

    await t.test('should cycle streak every 7 days', () => {
      const storage = new Map();

      // Build up to day 7
      for (let i = 0; i < 7; i++) {
        const date = new Date('2025-01-15');
        date.setDate(date.getDate() + i);
        claimDailyBonus(storage, date);
      }

      let state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 7);

      // Day 8 should restart to 1
      const date8 = new Date('2025-01-22');
      claimDailyBonus(storage, date8);
      state = loadDailyBonusState(storage);
      assert.strictEqual(state.currentStreak, 1); // Resets after day 7
    });

    await t.test('should increment totalBonusesClaimed', () => {
      const storage = new Map();

      claimDailyBonus(storage, new Date('2025-01-15'));
      let state = loadDailyBonusState(storage);
      assert.strictEqual(state.totalBonusesClaimed, 1);

      claimDailyBonus(storage, new Date('2025-01-16'));
      state = loadDailyBonusState(storage);
      assert.strictEqual(state.totalBonusesClaimed, 2);
    });
  });

  await t.test('canClaimDailyBonus', () => {
    const storage = new Map();
    const now = new Date('2025-01-15');

    // Should be able to claim initially
    assert.strictEqual(canClaimDailyBonus(storage, now), true);

    // Claim it
    claimDailyBonus(storage, now);

    // Should not be able to claim again same day
    assert.strictEqual(canClaimDailyBonus(storage, now), false);

    // Should be able to claim next day
    assert.strictEqual(canClaimDailyBonus(storage, new Date('2025-01-16')), true);
  });

  await t.test('getDailyBonusStatus', () => {
    const storage = new Map();
    const now = new Date('2025-01-15');

    let status = getDailyBonusStatus(storage, now);
    assert.strictEqual(status.canClaim, true);
    assert.strictEqual(status.currentStreak, 0);
    assert.strictEqual(status.lastClaimedDateKey, null);

    // Claim bonus
    claimDailyBonus(storage, now);

    // Check status same day
    status = getDailyBonusStatus(storage, now);
    assert.strictEqual(status.canClaim, false);
    assert.strictEqual(status.currentStreak, 1);
    assert.strictEqual(status.lastClaimedDateKey, '2025-01-15');
    assert.strictEqual(status.daysUntilReset, 1);

    // Check status next day
    status = getDailyBonusStatus(storage, new Date('2025-01-16'));
    assert.strictEqual(status.canClaim, true);
  });
});
