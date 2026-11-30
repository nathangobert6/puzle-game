import test from 'node:test';
import assert from 'node:assert/strict';
import { RewardedAdService } from './rewarded-ad-service.js';

test('reports rewarded continue as unavailable when no ad provider is integrated', async () => {
  const service = new RewardedAdService();

  assert.equal(await service.requestContinue(), 'unavailable');
});

test('routes rewarded-ad lifecycle events through the central analytics service', async () => {
  const events = [];
  const analytics = { track: (name, properties) => events.push({ name, properties }) };
  const rewardedService = new RewardedAdService(
    { showRewardedAd: async () => 'rewarded' },
    analytics,
  );
  const unavailableService = new RewardedAdService(null, analytics);

  assert.equal(await rewardedService.requestContinue(), 'rewarded');
  assert.equal(await unavailableService.requestContinue(), 'unavailable');
  assert.deepEqual(events.map(({ name }) => name), [
    'ad_requested',
    'ad_rewarded',
    'ad_requested',
    'ad_unavailable',
  ]);
  assert.ok(events.every(({ properties }) => properties.placement === 'game-over-continue'));
});

test('grants one verified continuation per game and resets the limit on a new game', async () => {
  let providerCalls = 0;
  const outcomes = ['unavailable', 'not-rewarded', 'rewarded', 'rewarded'];
  const service = new RewardedAdService({
    showRewardedAd: async () => {
      providerCalls += 1;
      return outcomes.shift();
    },
  });
  service.beginGame();

  assert.equal(await service.requestContinue(), 'unavailable');
  assert.equal(await service.requestContinue(), 'not-rewarded');
  assert.equal(await service.requestContinue(), 'rewarded');
  assert.equal(service.continuationUsed, true);
  assert.equal(await service.requestContinue(), 'already-used');
  assert.equal(providerCalls, 3);

  service.beginGame();
  assert.equal(await service.requestContinue(), 'rewarded');
  assert.equal(providerCalls, 4);
});

test('does not trust truthy or invalid provider results as ad reward confirmation', async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const service = new RewardedAdService({
      showRewardedAd: async () => true,
    });

    assert.equal(await service.requestContinue(), 'error');
    assert.equal(service.continuationUsed, false);
  } finally {
    console.error = originalError;
  }
});

test('prevents concurrent rewarded-ad requests from creating duplicate rewards', async () => {
  let resolveAd;
  let providerCalls = 0;
  const service = new RewardedAdService({
    showRewardedAd: () => {
      providerCalls += 1;
      return new Promise((resolve) => {
        resolveAd = resolve;
      });
    },
  });

  const firstRequest = service.requestContinue();
  assert.equal(await service.requestContinue(), 'in-progress');
  resolveAd('rewarded');
  assert.equal(await firstRequest, 'rewarded');
  assert.equal(providerCalls, 1);
});

test('times out a stalled provider and never grants a late reward', async () => {
  let resolveAd;
  const service = new RewardedAdService(
    {
      showRewardedAd: () =>
        new Promise((resolve) => {
          resolveAd = resolve;
        }),
    },
    null,
    { timeoutMs: 5 },
  );

  assert.equal(await service.requestContinue(), 'unavailable');
  assert.equal(service.continuationUsed, false);
  resolveAd('rewarded');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(service.continuationUsed, false);
});
