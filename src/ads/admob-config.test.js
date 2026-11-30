import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdMobConfig } from './admob-config.js';
import { createCapacitorAdMobProvider } from './capacitor-admob-provider.js';

test('uses Google test ad units for every non-production build', () => {
  const config = resolveAdMobConfig({ mode: 'development' });

  assert.equal(config.isTesting, true);
  assert.equal(config.enabled, true);
  assert.equal(config.adUnits.rewarded, 'ca-app-pub-3940256099942544/5224354917');
  assert.equal(config.adUnits.interstitial, 'ca-app-pub-3940256099942544/1033173712');
});

test('test IDs remain active by default, and production needs an explicit mode and ad units', () => {
  const defaultConfig = resolveAdMobConfig({ mode: 'production' });
  const developmentConfig = resolveAdMobConfig({
    mode: 'development',
    env: {
      VITE_ADMOB_MODE: 'production',
      VITE_ADMOB_ANDROID_REWARDED_ID: 'must-not-be-used',
    },
  });
  const enabled = resolveAdMobConfig({
    mode: 'production',
    env: {
      VITE_ADMOB_MODE: 'production',
      VITE_ADMOB_ANDROID_REWARDED_ID: 'rewarded-production-id',
      VITE_ADMOB_ANDROID_INTERSTITIAL_ID: 'interstitial-production-id',
    },
  });

  assert.equal(defaultConfig.isTesting, true);
  assert.equal(defaultConfig.rewardedEnabled, true);
  assert.equal(defaultConfig.adUnits.rewarded, 'ca-app-pub-3940256099942544/5224354917');
  assert.equal(developmentConfig.isTesting, true);
  assert.equal(
    developmentConfig.adUnits.rewarded,
    'ca-app-pub-3940256099942544/5224354917',
  );
  assert.equal(enabled.isTesting, false);
  assert.equal(enabled.rewardedEnabled, true);
  assert.equal(enabled.interstitialEnabled, true);
});

test('production placements can be enabled independently', () => {
  const config = resolveAdMobConfig({
    mode: 'production',
    env: {
      VITE_ADMOB_MODE: 'production',
      VITE_ADMOB_ANDROID_REWARDED_ID: 'rewarded-production-id',
    },
  });

  test('disables the whole production config rather than mixing test and production units', () => {
    const config = resolveAdMobConfig({
      mode: 'production',
      env: {
        VITE_ADMOB_MODE: 'production',
        VITE_ADMOB_ANDROID_REWARDED_ID: 'ca-app-pub-3940256099942544/5224354917',
        VITE_ADMOB_ANDROID_INTERSTITIAL_ID: 'interstitial-production-id',
      },
    });

    assert.equal(config.isTesting, false);
    assert.equal(config.productionConfigValid, false);
    assert.equal(config.rewardedEnabled, false);
    assert.equal(config.interstitialEnabled, false);
  });

  assert.equal(config.rewardedEnabled, true);
  assert.equal(config.interstitialEnabled, false);
});

test('rejects production ad units on non-Android platforms', () => {
  const enabled = resolveAdMobConfig({
    mode: 'production',
    platform: 'ios',
    env: {
      VITE_ADMOB_MODE: 'production',
      VITE_ADMOB_ANDROID_REWARDED_ID: 'rewarded-production-id',
      VITE_ADMOB_ANDROID_INTERSTITIAL_ID: 'interstitial-production-id',
    },
  });

  assert.equal(enabled.enabled, false);
  assert.equal(enabled.rewardedEnabled, false);
});

test('uses the supplied Android production units only when production is explicitly enabled', () => {
  const env = {
    VITE_ADMOB_MODE: 'production',
    VITE_ADMOB_ANDROID_REWARDED_ID: 'ca-app-pub-3201997584468434/5657216310',
    VITE_ADMOB_ANDROID_INTERSTITIAL_ID: 'ca-app-pub-3201997584468434/6778726290',
  };
  const config = resolveAdMobConfig({ mode: 'production', env });
  assert.equal(config.isTesting, false);
  assert.equal(config.adUnits.rewarded, env.VITE_ADMOB_ANDROID_REWARDED_ID);
  assert.equal(config.adUnits.interstitial, env.VITE_ADMOB_ANDROID_INTERSTITIAL_ID);
});

test('does not activate the Android provider on web or unsupported platforms', () => {
  assert.equal(createCapacitorAdMobProvider({ isNative: false, platform: 'web' }), null);
  assert.equal(createCapacitorAdMobProvider({ isNative: true, platform: 'ios' }), null);
});
