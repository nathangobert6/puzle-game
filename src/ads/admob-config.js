const TEST_AD_UNITS = Object.freeze({
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
});
const TEST_AD_UNIT_IDS = new Set(Object.values(TEST_AD_UNITS));

export function resolveAdMobConfig({
  mode = import.meta.env?.MODE ?? 'development',
  platform = 'android',
  env = import.meta.env ?? {},
} = {}) {
  const isProductionAdsEnabled =
    mode === 'production' && env.VITE_ADMOB_MODE === 'production';
  const isTesting = !isProductionAdsEnabled;
  const productionUnits = {
    rewarded: env.VITE_ADMOB_ANDROID_REWARDED_ID,
    interstitial: env.VITE_ADMOB_ANDROID_INTERSTITIAL_ID,
  };
  const productionConfigValid = !Object.values(productionUnits).some((unitId) =>
    TEST_AD_UNIT_IDS.has(unitId),
  );
  const adUnits = isTesting
    ? TEST_AD_UNITS
    : productionConfigValid
      ? productionUnits
      : { rewarded: undefined, interstitial: undefined };

  return Object.freeze({
    mode,
    platform,
    isTesting,
    productionConfigValid: isTesting || productionConfigValid,
    debug: isTesting,
    enabled: platform === 'android',
    rewardedEnabled: platform === 'android' && Boolean(adUnits.rewarded),
    interstitialEnabled: platform === 'android' && Boolean(adUnits.interstitial),
    adUnits: Object.freeze({ ...adUnits }),
  });
}
