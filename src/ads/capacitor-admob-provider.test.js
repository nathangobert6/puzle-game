import test from 'node:test';
import assert from 'node:assert/strict';
import { CapacitorAdMobProvider } from './capacitor-admob-provider.js';
import { resolveAdMobConfig } from './admob-config.js';
import { InterstitialAdService, INTERSTITIAL_MIN_COMPLETED_GAMES } from './interstitial-ad-service.js';

function createFakePlugin({
  onShowRewarded,
  onShowInterstitial,
  consentInfo = {
    status: 'NOT_REQUIRED',
    isConsentFormAvailable: false,
    canRequestAds: true,
  },
  onShowConsentForm,
  onRequestConsentInfo,
} = {}) {
  const listeners = new Map();
  const calls = [];
  const events = {
    rewarded: {
      Loaded: 'reward-loaded',
      FailedToLoad: 'reward-load-failed',
      Showed: 'reward-showed',
      Rewarded: 'reward-earned',
      Dismissed: 'reward-dismissed',
      FailedToShow: 'reward-show-failed',
    },
    interstitial: {
      Loaded: 'interstitial-loaded',
      FailedToLoad: 'interstitial-load-failed',
      Showed: 'interstitial-showed',
      Dismissed: 'interstitial-dismissed',
      FailedToShow: 'interstitial-show-failed',
    },
  };
  const emit = (event, value) => {
    for (const listener of listeners.get(event) ?? []) listener(value);
  };
  const AdMob = {
    initialize: async (options) => calls.push(['initialize', options]),
    requestConsentInfo: async () => {
      calls.push(['request-consent-info']);
      return onRequestConsentInfo
        ? onRequestConsentInfo()
        : consentInfo;
    },
    showConsentForm: async () => {
      calls.push(['show-consent-form']);
      return onShowConsentForm ? onShowConsentForm() : consentInfo;
    },
    showPrivacyOptionsForm: async () => calls.push(['show-privacy-options']),
    addListener: async (event, listener) => {
      const callbacks = listeners.get(event) ?? [];
      callbacks.push(listener);
      listeners.set(event, callbacks);
      return { remove: async () => {} };
    },
    prepareRewardVideoAd: async (options) => {
      calls.push(['prepare-rewarded', options]);
      emit(events.rewarded.Loaded);
    },
    showRewardVideoAd: async (options) => {
      calls.push(['show-rewarded', options]);
      return onShowRewarded
        ? onShowRewarded({ emit, events })
        : { type: 'coins', amount: 1 };
    },
    prepareInterstitial: async (options) => {
      calls.push(['prepare-interstitial', options]);
      emit(events.interstitial.Loaded);
    },
    showInterstitial: async (options) => {
      calls.push(['show-interstitial', options]);
      if (onShowInterstitial) return onShowInterstitial({ emit, events });
      emit(events.interstitial.Showed);
      emit(events.interstitial.Dismissed);
    },
  };

  return {
    calls,
    emit,
    events,
    module: {
      AdMob,
      AdmobConsentStatus: {
        NOT_REQUIRED: 'NOT_REQUIRED',
        OBTAINED: 'OBTAINED',
        REQUIRED: 'REQUIRED',
        UNKNOWN: 'UNKNOWN',
      },
      RewardAdPluginEvents: events.rewarded,
      InterstitialAdPluginEvents: events.interstitial,
    },
  };
}

test('preloads test ads and accepts rewarded only after the native reward callback', async () => {
  const fake = createFakePlugin({
    onShowRewarded: ({ emit, events }) => {
      emit(events.rewarded.Rewarded, { type: 'coins', amount: 1 });
    },
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  assert.equal(await provider.loadRewardedAd(), true);
  assert.equal(provider.isRewardedAdReady, true);
  assert.equal(await provider.showRewardedAd(), 'rewarded');
  assert.equal(
    fake.calls.find(([name]) => name === 'initialize')[1].initializeForTesting,
    true,
  );
  assert.ok(
    fake.calls.findIndex(([name]) => name === 'request-consent-info') <
      fake.calls.findIndex(([name]) => name === 'initialize'),
  );
  assert.equal(fake.calls.find(([name]) => name === 'prepare-rewarded')[1].isTesting, true);
});

test('a dismissed rewarded ad without a reward callback gives no reward', async () => {
  const fake = createFakePlugin({
    onShowRewarded: ({ emit, events }) => {
      emit(events.rewarded.Dismissed);
      throw Object.assign(new Error('dismissed'), { code: 'REWARDED_AD_CANCELLED' });
    },
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  await provider.loadRewardedAd();
  assert.equal(await provider.showRewardedAd(), 'not-rewarded');
});

test('a provider result alone cannot grant a reward without the native callback', async () => {
  const fake = createFakePlugin();
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  await provider.loadRewardedAd();
  assert.equal(await provider.showRewardedAd(), 'not-rewarded');
});

test('preloads and shows an interstitial only when ready', async () => {
  const fake = createFakePlugin();
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  assert.equal(await provider.showInterstitialAd(), false);
  assert.equal(await provider.loadInterstitialAd(), true);
  assert.equal(provider.isInterstitialAdReady, true);
  assert.equal(await provider.showInterstitialAd(), true);
  assert.equal(fake.calls.find(([name]) => name === 'show-interstitial')[1].isTesting, undefined);
});

test('development never passes configured production units to the native plugin', async () => {
  const fake = createFakePlugin();
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({
      mode: 'development',
      env: {
        VITE_ADMOB_MODE: 'production',
        VITE_ADMOB_ANDROID_REWARDED_ID: 'ca-app-pub-3201997584468434/5657216310',
        VITE_ADMOB_ANDROID_INTERSTITIAL_ID: 'ca-app-pub-3201997584468434/6778726290',
      },
    }),
    loadPlugin: async () => fake.module,
  });

  await provider.loadRewardedAd();
  await provider.loadInterstitialAd();
  await provider.showRewardedAd();
  await provider.showInterstitialAd();

  for (const [name, options] of fake.calls) {
    if (name === 'prepare-rewarded' || name === 'show-rewarded') {
      assert.equal(options.adId, 'ca-app-pub-3940256099942544/5224354917');
    }
    if (name === 'prepare-interstitial' || name === 'show-interstitial') {
      assert.equal(options.adId, 'ca-app-pub-3940256099942544/1033173712');
    }
  }
  assert.equal(fake.calls.find(([name]) => name === 'prepare-rewarded')[1].isTesting, true);
  assert.equal(fake.calls.find(([name]) => name === 'prepare-interstitial')[1].isTesting, true);
});

test('missing production ad units stay unavailable without importing the native SDK', async () => {
  let imports = 0;
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({
      mode: 'production',
      env: { VITE_ADMOB_MODE: 'production' },
    }),
    loadPlugin: async () => {
      imports += 1;
      throw new Error('SDK must not be loaded');
    },
  });

  assert.equal(await provider.loadRewardedAd(), false);
  assert.equal(await provider.showRewardedAd(), 'unavailable');
  assert.equal(await provider.loadInterstitialAd(), false);
  assert.equal(await provider.showInterstitialAd(), false);
  assert.equal(imports, 0);
});

test('requires a completed UMP consent decision before initialization or ad loading', async () => {
  const fake = createFakePlugin({
    consentInfo: {
      status: 'REQUIRED',
      isConsentFormAvailable: true,
      canRequestAds: false,
    },
    onShowConsentForm: async () => ({
      status: 'REQUIRED',
      isConsentFormAvailable: true,
      canRequestAds: false,
    }),
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  assert.equal(await provider.loadRewardedAd(), false);
  assert.equal(await provider.loadInterstitialAd(), false);
  assert.deepEqual(
    fake.calls.map(([name]) => name),
    ['request-consent-info', 'show-consent-form'],
  );
});

test('times out a rewarded show without granting a reward or leaving the request pending', async () => {
  const fake = createFakePlugin({
    onShowRewarded: () => new Promise(() => {}),
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
    rewardedShowTimeoutMs: 5,
  });

  await provider.loadRewardedAd();
  assert.equal(await provider.showRewardedAd(), 'unavailable');
  assert.equal(provider.isRewardedAdReady, false);
});

test('does not release an interstitial transition until the native ad closes', async () => {
  let closeAd;
  const fake = createFakePlugin({
    onShowInterstitial: ({ emit, events }) => {
      emit(events.interstitial.Showed);
      closeAd = () => emit(events.interstitial.Dismissed);
    },
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  assert.equal(await provider.loadInterstitialAd(), true);
  let completed = false;
  const show = provider.showInterstitialAd().then((result) => {
    completed = true;
    return result;
  });
  while (!closeAd) await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(completed, false);
  closeAd();
  assert.equal(await show, true);
});

test('a native interstitial invocation failure releases the transition', async () => {
  const fake = createFakePlugin({
    onShowInterstitial: () => { throw new Error('native show failed'); },
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });

  assert.equal(await provider.loadInterstitialAd(), true);
  assert.equal(await provider.showInterstitialAd(), false);
});

test('a late native display and dismissal both precede the next game', async () => {
  let presentAd;
  const fake = createFakePlugin({
    onShowInterstitial: ({ emit, events }) => new Promise((resolve) => {
      presentAd = () => {
        emit(events.interstitial.Showed);
        resolve();
      };
    }),
  });
  const provider = new CapacitorAdMobProvider({
    config: resolveAdMobConfig({ mode: 'test' }),
    loadPlugin: async () => fake.module,
  });
  const service = new InterstitialAdService(provider);
  assert.equal(await service.loadInterstitialAd(), true);
  for (let game = 0; game < INTERSTITIAL_MIN_COMPLETED_GAMES; game += 1) {
    service.noteGameCompleted();
  }

  const show = service.showBetweenGamesIfEligible();
  let started = false;
  const start = service.beginGame().then(() => { started = true; });
  while (!presentAd) await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(started, false);
  presentAd();
  await Promise.resolve();
  assert.equal(started, false);
  fake.emit(fake.events.interstitial.Dismissed);
  assert.equal(await show, 'shown');
  await start;
  assert.equal(started, true);
});
