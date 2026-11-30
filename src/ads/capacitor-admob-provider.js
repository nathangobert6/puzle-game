import { Capacitor } from '@capacitor/core';
import { resolveAdMobConfig } from './admob-config.js';

const CONSENT_REQUEST_TIMEOUT_MS = 15000;
const REWARDED_SHOW_TIMEOUT_MS = 90000;

function withTimeout(promise, timeoutMs, message) {
  let timeout;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timeout));
}

export class CapacitorAdMobProvider {
  #config;
  #loadPlugin;
  #pluginPromise;
  #consentPromise;
  #adsAllowed = false;
  #initializePromise;
  #rewardedReady = false;
  #interstitialReady = false;
  #rewardedLoadPromise;
  #interstitialLoadPromise;
  #rewardedShowing = false;
  #rewardConfirmed = false;
  #interstitialShowing = false;
  #interstitialShowResolver;
  #consentRequestTimeoutMs;
  #rewardedShowTimeoutMs;

  constructor({
    config,
    loadPlugin = () => import('@capacitor-community/admob'),
    consentRequestTimeoutMs = CONSENT_REQUEST_TIMEOUT_MS,
    rewardedShowTimeoutMs = REWARDED_SHOW_TIMEOUT_MS,
  }) {
    this.#config = config;
    this.#loadPlugin = loadPlugin;
    this.#consentRequestTimeoutMs = consentRequestTimeoutMs;
    this.#rewardedShowTimeoutMs = rewardedShowTimeoutMs;
    if (config.productionConfigValid === false) {
      console.error('PULZE AdMob production configuration contains a Google test ad unit; ads are disabled.');
    }
  }

  async #ensureConsent() {
    if (!this.#config.enabled || !this.#config.productionConfigValid) return false;
    if (this.#adsAllowed) return true;
    if (!this.#consentPromise) {
      this.#consentPromise = this.#requestConsent();
    }
    return this.#consentPromise;
  }

  async #requestConsent() {
    try {
      const { AdMob, AdmobConsentStatus } = await this.#getPlugin();
      if (
        typeof AdMob.requestConsentInfo !== 'function' ||
        typeof AdMob.showConsentForm !== 'function' ||
        !AdmobConsentStatus
      ) {
        throw new Error('The AdMob plugin does not expose User Messaging Platform consent APIs.');
      }

      let consent = await withTimeout(
        AdMob.requestConsentInfo(),
        this.#consentRequestTimeoutMs,
        'AdMob consent information request timed out.',
      );
      if (
        consent?.isConsentFormAvailable &&
        consent.status === AdmobConsentStatus.REQUIRED
      ) {
        consent = await AdMob.showConsentForm();
      }
      this.#adsAllowed = consent?.canRequestAds === true;
      this.#log(
        this.#adsAllowed ? 'ad consent permits requests' : 'ad consent unavailable or denied',
      );
      return this.#adsAllowed;
    } catch (error) {
      this.#adsAllowed = false;
      this.#log('ad consent request failed; ads remain disabled', error);
      return false;
    }
  }

  async #getPlugin() {
    if (!this.#pluginPromise) {
      this.#pluginPromise = Promise.resolve()
        .then(() => this.#loadPlugin())
        .catch((error) => {
          this.#pluginPromise = null;
          throw error;
        });
    }
    return this.#pluginPromise;
  }

  get isRewardedAdReady() {
    return this.#rewardedReady;
  }

  get debug() {
    return this.#config.debug;
  }

  get isInterstitialAdReady() {
    return this.#interstitialReady;
  }

  async loadRewardedAd() {
    if (!this.#config.rewardedEnabled) return false;
    if (!(await this.#ensureConsent())) return false;
    if (this.#rewardedReady) return true;
    if (this.#rewardedLoadPromise) return this.#rewardedLoadPromise;

    this.#rewardedLoadPromise = this.#prepareRewardedAd();
    try {
      return await this.#rewardedLoadPromise;
    } finally {
      this.#rewardedLoadPromise = null;
    }
  }

  async showRewardedAd() {
    if (!this.#config.rewardedEnabled || !this.#rewardedReady || this.#rewardedShowing) {
      return 'unavailable';
    }

    let timedOut = false;
    let timeout;

    try {
      const { AdMob } = await this.#ensureInitialized();
      this.#rewardedReady = false;
      this.#rewardedShowing = true;
      this.#rewardConfirmed = false;
      this.#log('rewarded ad shown');
      const showPromise = AdMob.showRewardVideoAd({
        adId: this.#config.adUnits.rewarded,
        isTesting: this.#config.isTesting,
      }).then(
        () => this.#rewardConfirmed ? 'rewarded' : 'not-rewarded',
        (error) => {
          if (this.#rewardConfirmed) return 'rewarded';
          if (error?.code === 'REWARDED_AD_CANCELLED') return 'not-rewarded';
          throw error;
        },
      );
      const result = await Promise.race([
        showPromise,
        new Promise((resolve) => {
          timeout = setTimeout(() => {
            timedOut = true;
            this.#log('rewarded ad timed out');
            resolve('unavailable');
          }, this.#rewardedShowTimeoutMs);
        }),
      ]);
      if (result === 'unavailable') return result;
      return this.#rewardConfirmed ? 'rewarded' : result;
    } catch (error) {
      this.#log('rewarded ad failed to show', error);
      void this.loadRewardedAd();
      return 'unavailable';
    } finally {
      clearTimeout(timeout);
      if (!timedOut) this.#rewardedShowing = false;
    }
  }

  async loadInterstitialAd() {
    if (!this.#config.interstitialEnabled) return false;
    if (!(await this.#ensureConsent())) return false;
    if (this.#interstitialReady) return true;
    if (this.#interstitialLoadPromise) return this.#interstitialLoadPromise;

    this.#interstitialLoadPromise = this.#prepareInterstitialAd();
    try {
      return await this.#interstitialLoadPromise;
    } finally {
      this.#interstitialLoadPromise = null;
    }
  }

  async showInterstitialAd() {
    if (
      !this.#config.interstitialEnabled ||
      !this.#interstitialReady ||
      this.#interstitialShowing
    ) return false;
    this.#interstitialReady = false;

    try {
      const { AdMob } = await this.#ensureInitialized();
      this.#interstitialShowing = true;
      let finishShow;
      const completed = new Promise((resolve) => {
        finishShow = (result) => {
          if (this.#interstitialShowResolver !== finishShow) return;
          this.#interstitialShowResolver = null;
          resolve(result);
        };
        this.#interstitialShowResolver = finishShow;
      });
      void Promise.resolve()
        .then(() => AdMob.showInterstitial({ adId: this.#config.adUnits.interstitial }))
        .catch((error) => {
          this.#log('interstitial ad failed to show', error);
          finishShow(false);
          void this.loadInterstitialAd();
        });
      return await completed;
    } catch (error) {
      this.#resolveInterstitialShow(false);
      this.#log('interstitial ad failed to show', error);
      void this.loadInterstitialAd();
      return false;
    } finally {
      this.#interstitialShowing = false;
    }
  }

  showInterstitial() {
    return this.showInterstitialAd();
  }

  async #prepareRewardedAd() {
    try {
      const { AdMob } = await this.#ensureInitialized();
      await AdMob.prepareRewardVideoAd({
        adId: this.#config.adUnits.rewarded,
        isTesting: this.#config.isTesting,
      });
      this.#rewardedReady = true;
      this.#log('rewarded ad loaded');
      return true;
    } catch (error) {
      this.#rewardedReady = false;
      this.#log('rewarded ad failed to load', error);
      return false;
    }
  }

  async #prepareInterstitialAd() {
    try {
      const { AdMob } = await this.#ensureInitialized();
      await AdMob.prepareInterstitial({
        adId: this.#config.adUnits.interstitial,
        isTesting: this.#config.isTesting,
      });
      this.#interstitialReady = true;
      this.#log('interstitial ad loaded');
      return true;
    } catch (error) {
      this.#interstitialReady = false;
      this.#log('interstitial ad failed to load', error);
      return false;
    }
  }

  async #ensureInitialized() {
    if (!(await this.#ensureConsent())) {
      throw new Error('AdMob consent is not available.');
    }
    if (!this.#initializePromise) {
      this.#initializePromise = this.#getPlugin().then(async (module) => {
        const { AdMob, InterstitialAdPluginEvents, RewardAdPluginEvents } = module;
        if (!AdMob || !InterstitialAdPluginEvents || !RewardAdPluginEvents) {
          throw new Error('The Capacitor AdMob plugin is incomplete.');
        }

        await withTimeout(
          AdMob.initialize({ initializeForTesting: this.#config.isTesting }),
          this.#consentRequestTimeoutMs,
          'AdMob initialization timed out.',
        );
        await Promise.all([
          AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
            this.#rewardedReady = true;
            this.#log('rewarded ad loaded');
          }),
          AdMob.addListener(RewardAdPluginEvents.FailedToLoad, (error) => {
            this.#rewardedReady = false;
            this.#log('rewarded ad failed to load', error);
          }),
          AdMob.addListener(RewardAdPluginEvents.Showed, () => {
            this.#rewardedShowing = true;
            this.#log('rewarded ad shown');
          }),
          AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward) => {
            this.#rewardConfirmed = true;
            this.#log('reward received', reward);
          }),
          AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
            this.#rewardedShowing = false;
            this.#log('rewarded ad closed');
            void this.loadRewardedAd();
          }),
          AdMob.addListener(RewardAdPluginEvents.FailedToShow, (error) => {
            this.#rewardedShowing = false;
            this.#log('rewarded ad failed to show', error);
            void this.loadRewardedAd();
          }),
          AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
            this.#interstitialReady = true;
            this.#log('interstitial ad loaded');
          }),
          AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, (error) => {
            this.#interstitialReady = false;
            this.#log('interstitial ad failed to load', error);
          }),
          AdMob.addListener(InterstitialAdPluginEvents.Showed, () => {
            this.#log('interstitial ad shown');
          }),
          AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
            this.#log('interstitial ad closed');
            this.#interstitialShowing = false;
            this.#resolveInterstitialShow(true);
            void this.loadInterstitialAd();
          }),
          AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, (error) => {
            this.#log('interstitial ad failed to show', error);
            this.#interstitialShowing = false;
            this.#resolveInterstitialShow(false);
            void this.loadInterstitialAd();
          }),
        ]);
        this.#log('AdMob initialized', { testing: this.#config.isTesting });
        return { AdMob };
      });
    }

    try {
      return await this.#initializePromise;
    } catch (error) {
      this.#initializePromise = null;
      throw error;
    }
  }

  #log(message, details) {
    if (!this.#config.debug) return;
    if (details === undefined) {
      console.info(`[PULZE AdMob] ${message}`);
    } else {
      console.info(`[PULZE AdMob] ${message}`, details);
    }
  }

  #resolveInterstitialShow(shown) {
    this.#interstitialShowResolver?.(shown);
  }
}

export function createCapacitorAdMobProvider({
  isNative = Capacitor.isNativePlatform(),
  platform = Capacitor.getPlatform(),
  mode = import.meta.env?.MODE ?? 'development',
  env = import.meta.env ?? {},
  loadPlugin,
} = {}) {
  if (!isNative || platform !== 'android') return null;

  const config = resolveAdMobConfig({ mode, platform, env });
  return new CapacitorAdMobProvider({
    config,
    ...(loadPlugin ? { loadPlugin } : {}),
  });
}
