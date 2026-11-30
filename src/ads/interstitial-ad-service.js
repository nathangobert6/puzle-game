export const BETWEEN_GAMES_AD_PLACEMENT = 'between-games';
export const INTERSTITIAL_MIN_COMPLETED_GAMES = 3;
export const INTERSTITIAL_MIN_INTERVAL_MS = 3 * 60 * 1000;
export class InterstitialAdService {
  #provider;
  #analytics;
  #clock;
  #completedGames = 0;
  #lastShownAt = null;
  #pendingShow = null;
  #gameActive = false;
  #debug;

  /**
   * The provider must resolve only after dismissal or a definite failure to display.
   * @param {{ showInterstitialAd?: (placement: string) => Promise<boolean>, showInterstitial?: (placement: string) => Promise<boolean> } | null} provider
   * @param {{ track: (eventName: string, properties?: object) => boolean }} analytics
   * @param {() => number} clock
   */
  constructor(
    provider = null,
    analytics = null,
    clock = () => globalThis.performance?.now?.() ?? Date.now(),
  ) {
    if (
      provider &&
      typeof provider.showInterstitialAd !== 'function' &&
      typeof provider.showInterstitial !== 'function'
    ) {
      throw new TypeError('The interstitial provider must expose showInterstitialAd().');
    }
    if (analytics && typeof analytics.track !== 'function') {
      throw new TypeError('The analytics service must expose track().');
    }

    this.#provider = provider;
    this.#analytics = analytics;
    this.#clock = clock;
    this.#debug = provider?.debug === true;
    void this.loadInterstitialAd();
  }

  get adReady() {
    return this.#provider?.isInterstitialAdReady === true;
  }

  async loadInterstitialAd() {
    if (typeof this.#provider?.loadInterstitialAd !== 'function') return false;
    try {
      return await this.#provider.loadInterstitialAd();
    } catch (error) {
      console.error('PULZE interstitial failed to load; continuing without an ad.', error);
      return false;
    }
  }

  noteGameCompleted() {
    this.#gameActive = false;
    this.#completedGames += 1;
  }

  beginGame() {
    this.#gameActive = true;
    return this.#pendingShow ?? Promise.resolve();
  }

  noteRewardedAdShown() {
    this.#completedGames = 0;
    this.#lastShownAt = this.#clock();
  }

  showBetweenGamesIfEligible() {
    return this.#showIfEligible(true);
  }

  showAfterPauseActionIfEligible() {
    if (!this.#gameActive || this.#pendingShow) return Promise.resolve('not-eligible');
    this.#gameActive = false;
    return this.#showIfEligible(false);
  }

  #showIfEligible(requireCompletedGames) {
    const cooldownActive =
      this.#lastShownAt !== null &&
      this.#clock() - this.#lastShownAt < INTERSTITIAL_MIN_INTERVAL_MS;
    if (cooldownActive && this.#debug) {
      console.info('[PULZE AdMob] interstitial cooldown active');
    }
    if (
      (requireCompletedGames && this.#completedGames < INTERSTITIAL_MIN_COMPLETED_GAMES) ||
      this.#pendingShow ||
      this.#gameActive ||
      cooldownActive
    ) {
      return Promise.resolve('not-eligible');
    }

    const properties = { placement: BETWEEN_GAMES_AD_PLACEMENT };
    this.#completedGames = 0;
    this.#analytics?.track('interstitial_requested', properties);
    if (!this.#provider || !this.adReady) {
      this.#analytics?.track('interstitial_unavailable', properties);
      return Promise.resolve('unavailable');
    }

    this.#pendingShow = Promise.resolve().then(() => this.#showInterstitial(properties));
    return this.#pendingShow;
  }

  async #showInterstitial(properties) {
    try {
      const showInterstitialAd =
        this.#provider.showInterstitialAd ?? this.#provider.showInterstitial;
      const shown = await showInterstitialAd.call(
        this.#provider,
        BETWEEN_GAMES_AD_PLACEMENT,
      );
      if (shown !== true) {
        this.#analytics?.track('interstitial_not_shown', properties);
        return 'not-shown';
      }

      this.#completedGames = 0;
      this.#lastShownAt = this.#clock();
      this.#analytics?.track('interstitial_shown', properties);
      return 'shown';
    } catch (error) {
      this.#analytics?.track('interstitial_error', properties);
      console.error('PULZE interstitial ad failed; continuing without an ad.', error);
      return 'error';
    } finally {
      this.#pendingShow = null;
    }
  }
}
