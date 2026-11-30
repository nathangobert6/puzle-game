import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { startGame } from './game-controller.js';
import { InterstitialAdService } from '../ads/interstitial-ad-service.js';
import { loadMissionProgress } from '../storage/missions.js';
import { findConnectedGroup } from './game-engine.js';

for (const action of ['restart', 'home']) {
  test(`pause ${action} waits for the interstitial and runs only once`, async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(error));
    const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test', virtualConsole });
    const { window } = dom;
    for (const [key, value] of Object.entries({
      window, document: window.document, localStorage: window.localStorage,
      navigator: window.navigator, getComputedStyle: window.getComputedStyle,
      requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, confirm: () => true,
    })) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      t.after(() => descriptor
        ? Object.defineProperty(globalThis, key, descriptor)
        : delete globalThis[key]);
    }

    t.after(() => window.close());

    let closeAd;
    let shows = 0;
    const provider = {
      isInterstitialAdReady: true,
      showInterstitial: () => {
        shows += 1;
        return new Promise((resolve) => { closeAd = resolve; });
      },
    };
    const service = new InterstitialAdService(provider);
    await service.beginGame();
    let homeCalls = 0;
    const root = window.document.querySelector('#app');
    const audio = { enabled: false, playCue() {}, setEnabled() {}, setMusicEnabled() {} };
    startGame(root, audio, {
      language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false,
    }, () => () => {}, () => {
      homeCalls += 1;
      root.innerHTML = '<main class="test-home"></main>';
    }, undefined, undefined, service);
    const gamesBefore = loadMissionProgress().metrics.gamesPlayed;
    root.querySelector('.game-pause-button').click();
    const panel = window.document.querySelector('.pause-panel');
    panel.querySelector(`.pause-${action}-button`).click();
    panel.querySelector('.pause-restart-button').click();
    panel.querySelector('.pause-home-button').click();
    panel.querySelector('.pause-resume-button').click();
    window.document.querySelector('.pause-overlay').click();
    await Promise.resolve();
    assert.equal(shows, 1);
    assert.equal(homeCalls, 0);
    assert.equal(loadMissionProgress().metrics.gamesPlayed, gamesBefore);
    assert.ok(window.document.querySelector('.pause-panel'));
    closeAd(true);
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    assert.equal(homeCalls, action === 'home' ? 1 : 0);
    assert.equal(loadMissionProgress().metrics.gamesPlayed, gamesBefore + (action === 'restart' ? 1 : 0));
    assert.equal(window.document.querySelector('.pause-panel'), null);
    if (action === 'restart') {
      assert.equal(root.querySelector('.game-board').classList.contains('is-paused'), false);
    } else {
      assert.ok(root.querySelector('.test-home'));
    }
    t.mock.timers.tick(5000);
    await Promise.resolve();
    assert.equal(shows, 1);
    assert.deepEqual(errors, []);
  });
}

for (const action of ['restart', 'home']) {
  for (const failure of ['unavailable', 'error']) {
    test(`pause ${action} proceeds when the ad is ${failure}`, async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
      t.mock.method(console, 'error', () => {});
      const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
      const { window } = dom;
      for (const [key, value] of Object.entries({
        window, document: window.document, localStorage: window.localStorage,
        navigator: window.navigator, getComputedStyle: window.getComputedStyle,
        requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, confirm: () => true,
      })) {
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
        t.after(() => descriptor
          ? Object.defineProperty(globalThis, key, descriptor)
          : delete globalThis[key]);
      }
      t.after(() => window.close());
      let shows = 0;
      const provider = {
        isInterstitialAdReady: failure !== 'unavailable',
        showInterstitial: async () => { shows += 1; throw new Error('ad failed'); },
      };
      const service = new InterstitialAdService(provider);
      await service.beginGame();
      let homeCalls = 0;
      const root = window.document.querySelector('#app');
      startGame(root, { playCue() {}, setEnabled() {} }, {
        language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false,
      }, () => () => {}, () => { homeCalls += 1; }, undefined, undefined, service);
      const gamesBefore = loadMissionProgress().metrics.gamesPlayed;
      root.querySelector('.game-pause-button').click();
      window.document.querySelector(`.pause-${action}-button`).click();
      for (let i = 0; i < 12; i += 1) await Promise.resolve();
      assert.equal(homeCalls, action === 'home' ? 1 : 0);
      assert.equal(loadMissionProgress().metrics.gamesPlayed, gamesBefore + (action === 'restart' ? 1 : 0));
      provider.isInterstitialAdReady = true;
      t.mock.timers.tick(5000);
      await Promise.resolve();
      assert.equal(shows, failure === 'error' ? 1 : 0);
    });
  }
}

test('returning home after game over never requests an interstitial', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let seed = 123456;
  t.mock.method(Math, 'random', () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  const { window } = dom;
  const clock = globalThis.performance;
  for (const [key, value] of Object.entries({
    window, document: window.document, localStorage: window.localStorage,
    navigator: window.navigator, getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    performance: { now: () => Math.floor(clock.now()) },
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
  let shows = 0;
  const service = new InterstitialAdService({
    isInterstitialAdReady: true,
    showInterstitial: async () => { shows += 1; return true; },
  });
  for (let i = 0; i < 3; i += 1) service.noteGameCompleted();
  await service.beginGame();
  let homeCalls = 0;
  const root = window.document.querySelector('#app');
  startGame(root, { playCue() {}, setEnabled() {} }, {
    language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false,
  }, () => () => {}, () => { homeCalls += 1; }, undefined, { track() {} }, service);
  const board = root.querySelector('.game-board');
  for (let move = 0; move < 500 && !root.querySelector('.game-over').open; move += 1) {
    const cells = [...board.children];
    const grid = Array.from({ length: 8 }, (_, row) =>
      cells.slice(row * 8, row * 8 + 8).map((cell) => ({
        color: [...cell.classList].find((name) => name.startsWith('block--')).slice(7),
        special: cell.classList.contains('is-special'),
      })),
    );
    let target = cells.find((cell) => cell.classList.contains('is-special'));
    if (!target) {
      for (let i = 0; i < cells.length; i += 1) {
        if (findConnectedGroup(grid, Math.floor(i / 8), i % 8).length >= 3) {
          target = cells[i];
          break;
        }
      }
    }
    assert.ok(target, 'A playable move must exist before game over');
    target.click();
    for (let phase = 0; phase < 8; phase += 1) {
      t.mock.timers.tick(1000);
      await Promise.resolve();
    }
  }
  assert.equal(root.querySelector('.game-over').open, true, 'Game must reach game over');
  root.querySelector('.home-button').click();
  await Promise.resolve();
  assert.equal(homeCalls, 1);
  t.mock.timers.tick(10000);
  await Promise.resolve();
  assert.equal(shows, 0);
});
