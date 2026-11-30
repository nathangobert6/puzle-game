import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { startGame } from './game-controller.js';
import { findConnectedGroup } from './game-engine.js';
import { RewardedAdService } from '../ads/rewarded-ad-service.js';
import { InterstitialAdService } from '../ads/interstitial-ad-service.js';
import { loadProgression, saveProgression } from '../storage/progression.js';
import { SHOP_BOOSTERS } from '../shop/shop-config.js';

test('paid and rewarded continues stay separate across repeated game overs', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let seed = 123456;
  t.mock.method(Math, 'random', () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error));
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test', virtualConsole });
  const { window } = dom;
  let clock = 0;
  for (const [key, value] of Object.entries({
    window, document: window.document, localStorage: window.localStorage,
    navigator: window.navigator, getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    performance: { now: () => { clock += 0.25; return clock; } },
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

  let ads = 0;
  let adResult = 'unavailable';
  const rewarded = new RewardedAdService({
    showRewardedAd: async () => { ads += 1; return adResult; },
  });
  let interstitials = 0;
  const interstitial = new InterstitialAdService({
    isInterstitialAdReady: true,
    showInterstitial: async () => { interstitials += 1; return true; },
  });
  await interstitial.beginGame();
  const root = window.document.querySelector('#app');
  startGame(root, { playCue() {}, setEnabled() {} }, {
    language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false,
  }, () => () => {}, () => {}, rewarded, undefined, interstitial);
  const board = root.querySelector('.game-board');
  const dialog = root.querySelector('.game-over');
  const setTokens = (tokens) => saveProgression({ ...loadProgression(), tokens });
  const reachGameOver = async () => {
    for (let move = 0; move < 500 && !dialog.open; move += 1) {
      const cells = [...board.children];
      const grid = Array.from({ length: 8 }, (_, row) =>
        cells.slice(row * 8, row * 8 + 8).map((cell) => ({
          color: [...cell.classList].find((name) => name.startsWith('block--')).slice(7),
          special: cell.classList.contains('is-special'),
        })),
      );
      let target = cells.find((cell) => cell.classList.contains('is-special'));
      if (!target) {
        target = cells.find((cell, index) =>
          findConnectedGroup(grid, Math.floor(index / 8), index % 8).length >= 3,
        );
      }
      assert.ok(target, 'A playable move must exist before game over');
      target.click();
      for (let phase = 0; phase < 8; phase += 1) {
        t.mock.timers.tick(1000);
        await Promise.resolve();
      }
    }
    assert.equal(dialog.open, true, 'Game over should be visible');
  };
  const paid = root.querySelector('.continue-token-button');
  const withAd = root.querySelector('.continue-ad-button');
  assert.equal(SHOP_BOOSTERS.CONTINUE.price, 500);
  assert.match(paid.textContent, /500 TOKENS/);
  assert.match(withAd.textContent, /AD.*FREE/);

  await reachGameOver();
  setTokens(1000);
  paid.click();
  paid.click();
  assert.equal(dialog.open, false);
  assert.equal(loadProgression().tokens, 500);
  assert.equal(JSON.parse(window.localStorage.getItem('pulze.progression.v1')).tokens, 500);
  assert.equal(ads, 0);
  await reachGameOver();
  setTokens(500);
  paid.click();
  assert.equal(dialog.open, false);
  assert.equal(loadProgression().tokens, 0);
  assert.equal(ads, 0);

  await reachGameOver();
  setTokens(499);
  paid.click();
  assert.equal(dialog.open, true);
  assert.equal(loadProgression().tokens, 499);
  assert.match(root.querySelector('.continue-status').textContent, /not enough/i);
  withAd.click();
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
  assert.equal(dialog.open, true);
  assert.equal(loadProgression().tokens, 499);
  adResult = 'not-rewarded';
  withAd.click();
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
  assert.equal(dialog.open, true);
  assert.equal(loadProgression().tokens, 499);
  setTokens(750);
  paid.click();
  assert.equal(dialog.open, false);
  assert.equal(loadProgression().tokens, 250);
  await reachGameOver();
  setTokens(499);
  adResult = 'rewarded';
  withAd.click();
  paid.click();
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
  assert.equal(dialog.open, false);
  assert.equal(loadProgression().tokens, 499);
  assert.equal(ads, 3);
  assert.equal(interstitials, 0);
  assert.deepEqual(errors, []);
});
