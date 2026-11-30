export const CONTINUE_AD_PLACEMENT = 'game-over-continue';
export const REWARDED_AD_TIMEOUT_MS = 90000;

function withTimeout(promise, timeoutMs) {
  let timeout;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve) => {
      timeout = setTimeout(() => resolve('unavailable'), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timeout));
}

export class RewardedAdService {
  #provider;
  #analytics;
  #continuationUsed = false;
  #requestPending = false;
  #timeoutMs;

  /**
   * The provider may return "rewarded" only after its native rewarded callback confirms
   * the reward. A merely closed or dismissed ad must return "not-rewarded".
   * @param {{ showRewardedAd: (placement: string) => Promise<'rewarded' | 'not-rewarded' | 'unavailable'> } | null} provider
   * @param {{ track: (eventName: string, properties?: object) => boolean }} analytics
   */
  constructor(provider = null, analytics = null, { timeoutMs = REWARDED_AD_TIMEOUT_MS } = {}) {
    if (provider && typeof provider.showRewardedAd !== 'function') {
      throw new TypeError('Le fournisseur publicitaire doit exposer showRewardedAd().');
    }
    if (analytics && typeof analytics.track !== 'function') {
      throw new TypeError('Le service analytics doit exposer track().');
    }

    this.#provider = provider;
    this.#analytics = analytics;
    this.#timeoutMs = timeoutMs;
    void this.loadRewardedAd();
  }

  get adReady() {
    return this.#provider?.isRewardedAdReady === true;
  }

  async loadRewardedAd() {
    if (typeof this.#provider?.loadRewardedAd !== 'function') return false;
    try {
      return await this.#provider.loadRewardedAd();
    } catch (error) {
      console.error('PULZE rewarded ad failed to load; continue remains available.', error);
      return false;
    }
  }

  beginGame() {
    if (this.#requestPending) {
      throw new Error('Cannot start a new game while a rewarded ad is pending.');
    }

    this.#continuationUsed = false;
  }

  get continuationUsed() {
    return this.#continuationUsed;
  }

  async requestContinue() {
    const properties = { placement: CONTINUE_AD_PLACEMENT };
    if (this.#continuationUsed) return 'already-used';
    if (this.#requestPending) return 'in-progress';

    this.#analytics?.track('ad_requested', properties);
    if (!this.#provider) {
      this.#analytics?.track('ad_unavailable', properties);
      return 'unavailable';
    }

    this.#requestPending = true;
    try {
      const result = await withTimeout(
        this.#provider.showRewardedAd(CONTINUE_AD_PLACEMENT),
        this.#timeoutMs,
      );
      if (result === 'rewarded') {
        this.#continuationUsed = true;
        this.#analytics?.track('ad_rewarded', properties);
        return 'rewarded';
      }
      if (result === 'not-rewarded') {
        this.#analytics?.track('ad_not_rewarded', properties);
        return result;
      }
      if (result === 'unavailable') {
        this.#analytics?.track('ad_unavailable', properties);
        return result;
      }

      throw new TypeError('The rewarded-ad provider returned an invalid result.');
    } catch (error) {
      this.#analytics?.track('ad_error', properties);
      console.error('PULZE rewarded ad failed; no continuation was granted.', error);
      return 'error';
    } finally {
      this.#requestPending = false;
    }
  }
}
