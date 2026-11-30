import test from 'node:test';
import assert from 'node:assert/strict';
import { Analytics } from './analytics.js';

test('analytics is a no-op without a provider while maintaining session lifecycle safely', () => {
  let time = 10;
  const analytics = new Analytics({ clock: () => time });

  assert.equal(analytics.track('app_started'), false);
  analytics.startSession();
  analytics.startSession();
  time = 185;
  analytics.endSession();
  analytics.endSession();
});

test('sends validated gameplay events through the injected provider without identifiers', () => {
  const events = [];
  const analytics = new Analytics({
    provider: { track: (event) => events.push(event) },
    now: () => new Date('2026-11-26T12:00:00.000Z'),
  });

  analytics.track('game_over', {
    score: 1200,
    best_score: 1400,
    best_combo: 5,
    blocks_cleared: 42,
    duration_ms: 90000,
    new_best: false,
  });

  assert.equal(events.length, 1);
  assert.deepEqual(events[0], {
    name: 'game_over',
    occurred_at: '2026-11-26T12:00:00.000Z',
    properties: {
      score: 1200,
      best_score: 1400,
      best_combo: 5,
      blocks_cleared: 42,
      duration_ms: 90000,
      new_best: false,
    },
  });
  assert.equal(Object.hasOwn(events[0].properties, 'user_id'), false);
});

test('rejects unknown events, unapproved properties, and invalid categorical values', () => {
  const analytics = new Analytics();

  assert.throws(() => analytics.track('unknown_event'), /Unknown PULZE analytics event/);
  assert.throws(
    () => analytics.track('app_started', { email: 'player@example.com' }),
    /Invalid properties/,
  );
  assert.throws(
    () => analytics.track('special_block_used', { special_type: 'unknown' }),
    /Invalid properties/,
  );
});

test('accepts explicit progress events for objectives and level progression', () => {
  const events = [];
  const analytics = new Analytics({
    provider: { track: (event) => events.push(event.name) },
  });

  analytics.track('mission_progressed', {
    mission_id: 'destroy-100-blocks',
    progress: 40,
    target: 100,
  });
  analytics.track('mission_completed', { mission_id: 'weekly-score-runs-3' });
  analytics.track('daily_challenge_progressed', {
    challenge_type: 'blocks-150',
    progress: 25,
    target: 150,
  });
  analytics.track('progression_updated', {
    level: 2,
    xp: 20,
    xp_to_next_level: 125,
    xp_earned: 90,
    levels_gained: 1,
  });
  analytics.track('interstitial_shown', { placement: 'between-games' });

  assert.deepEqual(events, [
    'mission_progressed',
    'mission_completed',
    'daily_challenge_progressed',
    'progression_updated',
    'interstitial_shown',
  ]);
});

test('logs provider errors without propagating them into the game', async () => {
  const originalError = console.error;
  const loggedErrors = [];
  console.error = (...args) => loggedErrors.push(args);
  try {
    const analytics = new Analytics({
      provider: { track: () => Promise.reject(new Error('offline')) },
    });

    assert.equal(analytics.track('app_started'), true);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(loggedErrors.length, 1);
  } finally {
    console.error = originalError;
  }
});
