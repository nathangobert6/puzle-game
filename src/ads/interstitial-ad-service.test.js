import test from 'node:test';
import assert from 'node:assert/strict';
import {
  InterstitialAdService,
  INTERSTITIAL_MIN_COMPLETED_GAMES,
  INTERSTITIAL_MIN_INTERVAL_MS,
} from './interstitial-ad-service.js';

test('interstitials are optional and only become eligible after completed games', async () => {
  const service = new InterstitialAdService();
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES - 1; game += 1) {
    service.noteGameCompleted();
  }

  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
  service.noteGameCompleted();
  assert.equal(await service.showBetweenGamesIfEligible(), 'unavailable');
});

test('shows only at the between-games request point and enforces a three-minute cooldown', async () => {
  let now = 0;
  let providerCalls = 0;
  const service = new InterstitialAdService(
    {
      isInterstitialAdReady: true,
      showInterstitial: async (placement) => {
        assert.equal(placement, 'between-games');
        providerCalls += 1;
        return true;
      },
    },
    null,
    () => now,
  );
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }

  assert.equal(await service.showBetweenGamesIfEligible(), 'shown');
  assert.equal(providerCalls, 1);
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }
  now += INTERSTITIAL_MIN_INTERVAL_MS - 1;
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
  now += 1;
  assert.equal(await service.showBetweenGamesIfEligible(), 'shown');
  assert.equal(providerCalls, 2);
});

test('a rewarded ad starts the interstitial cooldown and completed-game count over', async () => {
  let now = 1000;
  let providerCalls = 0;
  const service = new InterstitialAdService(
    { isInterstitialAdReady: true, showInterstitial: async () => { providerCalls += 1; return true; } },
    null,
    () => now,
  );
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }
  service.noteRewardedAdShown();
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');

  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }
  now += INTERSTITIAL_MIN_INTERVAL_MS - 1;
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
  now += 1;
  assert.equal(await service.showBetweenGamesIfEligible(), 'shown');
  assert.equal(providerCalls, 1);
});

test('a failed or unshown interstitial never blocks returning to the app', async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const service = new InterstitialAdService({
      isInterstitialAdReady: true,
      showInterstitial: async () => {
        throw new Error('plugin unavailable');
      },
    });
    for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
      service.noteGameCompleted();
    }

    assert.equal(await service.showBetweenGamesIfEligible(), 'error');
  } finally {
    console.error = originalError;
  }
});

test('tracks interstitial events through the centralized analytics interface', async () => {
  const events = [];
  const service = new InterstitialAdService(
    { isInterstitialAdReady: true, showInterstitial: async () => true },
    { track: (name, properties) => events.push({ name, properties }) },
  );
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }

  await service.showBetweenGamesIfEligible();
  assert.deepEqual(events.map(({ name }) => name), [
    'interstitial_requested',
    'interstitial_shown',
  ]);
  assert.ok(events.every(({ properties }) => properties.placement === 'between-games'));
});

test('a new game waits for a delayed interstitial to close and prevents new requests', async () => {
  let closeAd;
  let calls = 0;
  const service = new InterstitialAdService({
    isInterstitialAdReady: true,
    showInterstitial: () => {
      calls += 1;
      return new Promise((resolve) => { closeAd = resolve; });
    },
  });
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }

  const show = service.showBetweenGamesIfEligible();
  let started = false;
  const start = service.beginGame().then(() => { started = true; });
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.equal(started, false);
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
  closeAd(true);
  assert.equal(await show, 'shown');
  await start;
  assert.equal(started, true);
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
  assert.equal(calls, 1);
});

test('an unready ad is abandoned before a new game and cannot show later', async () => {
  const provider = {
    isInterstitialAdReady: false,
    showInterstitial: async () => { throw new Error('must not show'); },
  };
  const service = new InterstitialAdService(provider);
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }

  assert.equal(await service.showBetweenGamesIfEligible(), 'unavailable');
  await service.beginGame();
  provider.isInterstitialAdReady = true;
  assert.equal(await service.showBetweenGamesIfEligible(), 'not-eligible');
});

test('pause actions use the shared cooldown without requiring completed games', async () => {
  let now = 0;
  let calls = 0;
  const provider = {
    isInterstitialAdReady: true,
    showInterstitial: async () => { calls += 1; return true; },
  };
  const service = new InterstitialAdService(provider, null, () => now);
  await service.beginGame();
  assert.equal(await service.showAfterPauseActionIfEligible(), 'shown');
  await service.beginGame();
  now += INTERSTITIAL_MIN_INTERVAL_MS - 1;
  assert.equal(await service.showAfterPauseActionIfEligible(), 'not-eligible');
  await service.beginGame();
  now += 1;
  assert.equal(await service.showAfterPauseActionIfEligible(), 'shown');
  assert.equal(calls, 2);
  service.noteRewardedAdShown();
  await service.beginGame();
  assert.equal(await service.showAfterPauseActionIfEligible(), 'not-eligible');
  assert.equal(calls, 2);
});

test('an unready pause ad is not queued when it becomes ready later', async () => {
  let calls = 0;
  const provider = {
    isInterstitialAdReady: false,
    showInterstitial: async () => { calls += 1; return true; },
  };
  const service = new InterstitialAdService(provider);
  await service.beginGame();
  assert.equal(await service.showAfterPauseActionIfEligible(), 'unavailable');
  await service.beginGame();
  provider.isInterstitialAdReady = true;
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(calls, 0);
});
