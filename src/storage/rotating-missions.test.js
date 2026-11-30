import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocalWeekKey } from '../config/calendar.js';
import {
  getMissionSchedule,
  DAILY_MISSION_POOL,
  WEEKLY_MISSION_POOL,
} from '../missions/missions.js';
import {
  claimRotatingMissionReward,
  loadRotatingMissions,
  recordRotatingMissionActivity,
} from './rotating-missions.js';
import { loadProgression } from './progression.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

// Les métriques absentes d'une activité valent 0 pour le stockage.
function activityFor(mission, amount) {
  return { [mission.metric]: amount };
}

test('daily and weekly schedules are stable, varied, and category-balanced', () => {
  const monday = new Date(2026, 10, 23, 8);
  const sunday = new Date(2026, 10, 29, 22);
  const mondaySchedule = getMissionSchedule('weekly', monday);
  const sundaySchedule = getMissionSchedule('weekly', sunday);
  const daily = getMissionSchedule('daily', new Date(2026, 10, 26, 10));

  assert.equal(getLocalWeekKey(monday), getLocalWeekKey(sunday));
  assert.deepEqual(mondaySchedule, sundaySchedule);
  assert.deepEqual(daily, getMissionSchedule('daily', new Date(2026, 10, 26, 23, 59)));
  assert.equal(daily.missions.length, 4);
  assert.deepEqual(
    daily.missions.map(({ difficulty }) => difficulty),
    ['easy', 'medium', 'hard', 'expert'],
  );
  assert.equal(new Set(daily.missions.map(({ family }) => family)).size, 4);
  assert.equal(new Set(mondaySchedule.missions.map(({ family }) => family)).size, 4);
  assert.ok(DAILY_MISSION_POOL.every(({ target }) => target > 0));
  assert.ok(WEEKLY_MISSION_POOL.every(({ target }) => target > 0));
  assert.ok(
    [...DAILY_MISSION_POOL, ...WEEKLY_MISSION_POOL]
      .filter(({ metric }) => metric === 'highestCombo')
      .every(({ target }) => target <= 15),
  );
});

test('refresh preserves daily mission progress and reward claims are idempotent', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 10, 26, 12);
  const before = loadRotatingMissions(storage, now);
  const mission = before.daily.missions[0];
  const completed = recordRotatingMissionActivity(
    activityFor(mission, mission.target),
    storage,
    now,
  );

  assert.equal(
    loadRotatingMissions(storage, new Date(2026, 10, 26, 23, 59)).daily.missions[0].id,
    mission.id,
  );
  assert.equal(completed.daily.missions[0].completed, true);

  const firstClaim = claimRotatingMissionReward('daily', mission.id, storage, now);
  const balanceAfterFirst = loadProgression(storage).tokens;
  const secondClaim = claimRotatingMissionReward('daily', mission.id, storage, now);
  const progressionAfterClaim = loadProgression(storage);

  assert.equal(firstClaim.newlyClaimed, true);
  assert.equal(firstClaim.balance, balanceAfterFirst);
  assert.deepEqual(secondClaim, { balance: balanceAfterFirst, newlyClaimed: false });
  assert.ok(
    progressionAfterClaim.xpClaims.some(
      ({ source, rewardId, amount }) =>
        source === 'mission' &&
        rewardId === `daily:${before.daily.periodKey}:${mission.id}` &&
        amount === mission.xp,
    ),
  );
  const afterClaim = loadRotatingMissions(storage, now).daily;
  assert.equal(afterClaim.missions.some(({ id }) => id === mission.id), false);
  assert.deepEqual(afterClaim.claimedMissionIds, [mission.id]);
  assert.equal(afterClaim.missions.length, 4);
  assert.equal(firstClaim.replacementId !== mission.id, true);
  assert.equal(
    afterClaim.missions.find(({ id }) => id === firstClaim.replacementId).difficulty,
    mission.difficulty,
  );
});

test('daily and weekly rotations expire only at their local period boundaries', () => {
  const storage = createMemoryStorage();
  const sunday = new Date(2026, 10, 29, 23, 58);
  const before = loadRotatingMissions(storage, sunday);
  const dailyMission = before.daily.missions[0];
  const weeklyMission = before.weekly.missions[0];
  recordRotatingMissionActivity(
    {
      ...activityFor(dailyMission, 1),
      ...activityFor(weeklyMission, 1),
    },
    storage,
    sunday,
  );

  const monday = loadRotatingMissions(storage, new Date(2026, 10, 30, 0, 1));
  assert.notEqual(monday.daily.periodKey, before.daily.periodKey);
  assert.notEqual(monday.weekly.periodKey, before.weekly.periodKey);
  assert.ok(monday.daily.missions.every(({ current, completed }) => current === 0 && !completed));
  assert.ok(monday.weekly.missions.every(({ current, completed }) => current === 0 && !completed));
  assert.deepEqual(monday.daily.claimedMissionIds, []);
});

test('a completed but unclaimed weekly mission remains available through Sunday', () => {
  const storage = createMemoryStorage();
  const monday = new Date(2026, 10, 23, 9);
  const mission = loadRotatingMissions(storage, monday).weekly.missions[0];
  recordRotatingMissionActivity(activityFor(mission, mission.target), storage, monday);

  const sundayDate = new Date(2026, 10, 29, 23, 59);
  const sunday = loadRotatingMissions(storage, sundayDate);
  const matchingMission = sunday.weekly.missions.find(({ id }) => id === mission.id);
  assert.equal(matchingMission.completed, true);
  assert.equal(sunday.weekly.claimedMissionIds.includes(mission.id), false);
  const firstClaim = claimRotatingMissionReward(
    'weekly',
    mission.id,
    storage,
    sundayDate,
  );
  const secondClaim = claimRotatingMissionReward(
    'weekly',
    mission.id,
    storage,
    sundayDate,
  );
  assert.equal(firstClaim.newlyClaimed, true);
  assert.equal(secondClaim.newlyClaimed, false);
  assert.ok(
    loadProgression(storage).xpClaims.some(
      ({ source, rewardId, amount }) =>
        source === 'mission' &&
        rewardId === `weekly:${sunday.weekly.periodKey}:${mission.id}` &&
        amount === mission.xp,
    ),
  );
  assert.throws(
    () =>
      claimRotatingMissionReward(
        'weekly',
        mission.id,
        storage,
        new Date(2026, 10, 30, 0, 1),
      ),
    /inconnue/,
  );
});

test('a daily rollover does not reset progress in the same weekly rotation', () => {
  const storage = createMemoryStorage();
  const thursday = new Date(2026, 10, 26, 12);
  const thursdayState = loadRotatingMissions(storage, thursday);
  const weeklyMission = thursdayState.weekly.missions[0];
  recordRotatingMissionActivity(
    activityFor(weeklyMission, Math.ceil(weeklyMission.target / 2)),
    storage,
    thursday,
  );

  const friday = loadRotatingMissions(storage, new Date(2026, 10, 27, 8));
  assert.equal(friday.weekly.periodKey, getLocalWeekKey(thursday));
  assert.equal(friday.weekly.missions[0].current, Math.ceil(weeklyMission.target / 2));
  assert.notEqual(friday.daily.periodKey, thursdayState.daily.periodKey);
  assert.equal(friday.daily.missions.every(({ current }) => current === 0), true);
});

test('v1 saves keep progress, move claimed slots to claimedMissionIds, and fill missing tiers', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 10, 26, 12);
  const { daily } = loadRotatingMissions(storage, now);
  const [active, claimed] = daily.missions;
  storage.setItem(
    'pulze.missions.daily.v1',
    JSON.stringify({
      periodKey: daily.periodKey,
      metrics: { gamesPlayed: 1 },
      missions: [
        { id: active.id, progress: 1, completed: false, claimed: false },
        { id: claimed.id, progress: claimed.target, completed: true, claimed: true },
      ],
    }),
  );

  const migrated = loadRotatingMissions(storage, now).daily;
  assert.equal(migrated.metrics.gamesPlayed, 1);
  assert.equal(migrated.metrics.blocksDestroyed, 0);
  assert.deepEqual(migrated.claimedMissionIds, [claimed.id]);
  assert.equal(migrated.missions.some(({ id }) => id === claimed.id), false);
  assert.equal(migrated.missions.find(({ id }) => id === active.id).current, 1);
  assert.deepEqual(
    migrated.missions.map(({ difficulty }) => difficulty),
    ['easy', 'medium', 'hard', 'expert'],
  );
});

test('best-run metrics keep the maximum instead of summing', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 10, 26, 12);
  recordRotatingMissionActivity({ highestRunScore: 3000 }, storage, now);
  const state = recordRotatingMissionActivity(
    { highestRunScore: 2000, gamesPlayed: 1 },
    storage,
    now,
  );
  assert.equal(state.daily.metrics.highestRunScore, 3000);
  assert.equal(state.daily.metrics.gamesPlayed, 1);
});

