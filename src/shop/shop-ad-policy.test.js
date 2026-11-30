import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { startApp } from '../app/start-app.js';
import { getCurrentEffect, loadInventory } from './shop-inventory.js';
import { SHOP_COSMETICS_EFFECTS } from './shop-config.js';
import { loadProgression, saveProgression } from '../storage/progression.js';

test('shop purchases never display or schedule either type of ad', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  const { window } = dom;
  for (const [key, value] of Object.entries({
    window, document: window.document, localStorage: window.localStorage,
    navigator: window.navigator, getComputedStyle: window.getComputedStyle,
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => descriptor
      ? Object.defineProperty(globalThis, key, descriptor)
      : delete globalThis[key]);
  }
  t.after(() => window.close());
  window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

  let interstitials = 0;
  let rewarded = 0;
  const provider = {
    isInterstitialAdReady: true,
    showInterstitialAd: async () => { interstitials += 1; return true; },
    showRewardedAd: async () => { rewarded += 1; return 'rewarded'; },
  };
  saveProgression({ ...loadProgression(), tokens: 20000 });
  const root = window.document.querySelector('#app');
  startApp(root, { interstitialAdProvider: provider, rewardedAdProvider: provider });
  root.querySelector('[data-menu-destination="shop"]').click();
  for (const id of ['bomb', 'line_pulse', 'color_pulse', 'reroll', 'neon_pulze', ...Object.values(SHOP_COSMETICS_EFFECTS).map((effect) => effect.id)]) {
    root.querySelector(`.shop-buy-button[data-item-id="${id}"]`).click();
    assert.equal(root.querySelector('.shop-confirmation').open, true);
    root.querySelector('.shop-confirmation-confirm').click();
    assert.equal(root.querySelector('.shop-confirmation').open, false);
    assert.equal(interstitials, 0);
    assert.equal(rewarded, 0);
  }
  const inventory = loadInventory();
  for (const id of ['bomb', 'line_pulse', 'color_pulse', 'reroll']) {
    assert.equal(inventory.boosters[id], 1);
  }
  assert.ok(inventory.cosmetics.unlockedThemes.includes('neon_pulze'));
  for (const effect of Object.values(SHOP_COSMETICS_EFFECTS)) {
    assert.ok(inventory.cosmetics.unlockedEffects.includes(effect.id));
    root.querySelector(`.shop-equip-button[data-item-id="${effect.id}"]`).click();
    assert.equal(getCurrentEffect(), effect.id);
    assert.ok(root.querySelector(`.shop-item[data-item-id="${effect.id}"] .shop-item__status`));
  }
  root.querySelector('.shop-back-button').click();
  assert.equal(getCurrentEffect(), 'neon_explosion');
  root.querySelector('[data-menu-destination="shop"]').click();
  assert.ok(root.querySelector('.shop-item[data-item-id="neon_explosion"] .shop-item__status'));
  t.mock.timers.tick(10000);
  await Promise.resolve();
  assert.equal(interstitials, 0);
  assert.equal(rewarded, 0);
});
