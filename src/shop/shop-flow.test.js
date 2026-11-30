import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { renderShopScreen } from './shop-screen.js';
import { createShopController } from './shop-controller.js';
import { loadInventory } from './shop-inventory.js';
import { purchaseItem } from './shop-purchase.js';
import { loadProgression, saveProgression } from '../storage/progression.js';
import { awardTokens, TOKEN_REWARD_SOURCES } from '../storage/token-wallet.js';
import { SHOP_COSMETICS_THEMES, SHOP_ITEMS } from './shop-config.js';
import { startGame } from '../gameplay/game-controller.js';
import { applyEquippedTheme } from '../ui/theme.js';

test('purchases, persistence and purchased boosters share the actual shop and game flow', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error));
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test', virtualConsole });
  const { window } = dom;
  const globals = {
    window, document: window.document, localStorage: window.localStorage,
    navigator: window.navigator, getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    confirm: () => true,
  };
  for (const [key, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => descriptor
      ? Object.defineProperty(globalThis, key, descriptor)
      : delete globalThis[key]);
  }
  t.after(() => dom.window.close());
  window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

  const storage = window.localStorage;
  const root = window.document.querySelector('#app');
  const setTokens = (tokens) => saveProgression({ ...loadProgression(storage), tokens }, storage);
  let controller;
  t.after(() => controller?.cleanup());
  const openShop = () => {
    controller?.cleanup();
    root.replaceChildren();
    const { screen } = renderShopScreen(root, { language: 'en', storage });
    controller = createShopController(screen, storage, 'en');
    return screen;
  };
  const click = (element, selector) => {
    const target = element.querySelector(selector);
    assert.ok(target, `Missing ${selector}`);
    target.click();
  };
  const buy = (screen, id) => {
    click(screen, `.shop-buy-button[data-item-id="${id}"]`);
    assert.equal(screen.querySelector('.shop-confirmation').open, true);
    click(screen, '.shop-confirmation-confirm');
    assert.equal(screen.querySelector('.shop-confirmation').open, false);
  };

  setTokens(500);
  let shop = openShop();
  click(shop, '.shop-buy-button[data-item-id="bomb"]');
  click(shop, '.shop-confirmation-cancel');
  assert.equal(loadProgression(storage).tokens, 500);
  assert.equal(loadInventory(storage).boosters.bomb, 0);
  buy(shop, 'bomb');
  assert.equal(loadProgression(storage).tokens, 300);
  assert.equal(loadInventory(storage).boosters.bomb, 1);
  assert.equal(shop.querySelector('.shop-token-display strong').textContent, '300');
  assert.equal(shop.querySelector('[data-item-id="bomb"] .shop-item__quantity').textContent, '×1');
  assert.match(shop.querySelector('.shop-inventory-list').textContent, /×1/);
  assert.match(shop.querySelector('.shop-status').textContent, /successful/i);
  shop = openShop();
  assert.equal(shop.querySelector('.shop-token-display strong').textContent, '300');
  assert.equal(shop.querySelector('[data-item-id="bomb"] .shop-item__quantity').textContent, '×1');
  buy(shop, 'bomb');
  assert.equal(loadProgression(storage).tokens, 100);
  assert.equal(shop.querySelector('.shop-buy-button[data-item-id="bomb"]').disabled, true);
  click(shop, '.shop-buy-button[data-item-id="bomb"]');
  assert.equal(shop.querySelector('.shop-confirmation').open, false);
  assert.equal(loadInventory(storage).boosters.bomb, 2);
  assert.equal(loadProgression(storage).tokens, 100);

  setTokens(5000);
  for (const [id, price] of [['line_pulse', 300], ['color_pulse', 400], ['reroll', 150]]) {
    const balance = loadProgression(storage).tokens;
    buy(shop, id);
    assert.equal(loadProgression(storage).tokens, balance - price);
  }
  assert.deepEqual(
    ['line_pulse', 'color_pulse', 'reroll'].map((id) => loadInventory(storage).boosters[id]),
    [1, 1, 1],
  );
  buy(shop, 'neon_pulze');
  assert.equal(loadInventory(storage).cosmetics.equippedTheme, 'pulze_dark');
  click(shop, '.shop-equip-button[data-item-id="neon_pulze"]');
  assert.equal(loadInventory(storage).cosmetics.equippedTheme, 'neon_pulze');
  assert.equal(window.document.documentElement.dataset.theme, 'neon_pulze');
  setTokens(20000);
  for (const id of ['cyber_pulze', 'void_pulze']) {
    const previousTheme = loadInventory(storage).cosmetics.equippedTheme;
    buy(shop, id);
    assert.ok(loadInventory(storage).cosmetics.unlockedThemes.includes(id));
    assert.equal(loadInventory(storage).cosmetics.equippedTheme, previousTheme);
    click(shop, `.shop-equip-button[data-item-id="${id}"]`);
    assert.equal(window.document.documentElement.dataset.theme, id);
  }
  for (const theme of Object.values(SHOP_COSMETICS_THEMES)) {
    assert.ok(shop.querySelector(`.shop-theme-preview--${theme.id}`));
  }
  click(shop, '.shop-equip-button[data-item-id="pulze_dark"]');
  assert.equal(window.document.documentElement.dataset.theme, 'pulze_dark');
  click(shop, '.shop-equip-button[data-item-id="neon_pulze"]');
  setTokens(3000);
  assert.equal(purchaseItem('neon_pulze', storage).reason, 'already_owned');

  const audio = { enabled: false, playCue() {}, setEnabled() {}, setMusicEnabled() {} };
  const preferences = { language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false };
  const start = () => startGame(root, audio, preferences, () => () => {}, () => {
    root.replaceChildren();
  });
  start();
  assert.equal(window.document.documentElement.dataset.theme, 'neon_pulze');
  assert.ok(root.querySelector('.score-card'));
  assert.ok(root.querySelector('.combo-card'));
  assert.ok(root.querySelector('.game-over'));
  assert.equal(root.querySelector('[data-booster-type="bomb"] .booster-hud__quantity').textContent, '×2');
  click(root, '.game-pause-button');
  assert.ok(window.document.querySelector('.pause-panel'));
  assert.equal(window.document.documentElement.dataset.theme, 'neon_pulze');
  click(window.document, '.pause-home-button');
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  assert.equal(loadInventory(storage).boosters.bomb, 2);
  start();
  click(root, '[data-booster-type="bomb"]');
  click(root, '.game-cell[data-row="0"][data-column="0"]');
  assert.equal(loadInventory(storage).boosters.bomb, 1);
  assert.equal(root.querySelector('[data-booster-type="bomb"] .booster-hud__quantity').textContent, '×1');
  for (const delay of [90, 70, 135, 190]) {
    t.mock.timers.tick(delay);
    await Promise.resolve();
  }
  for (const id of ['line_pulse', 'color_pulse']) {
    click(root, `[data-booster-type="${id}"]`);
    click(root, '.game-cell[data-row="0"][data-column="0"]');
    assert.equal(loadInventory(storage).boosters[id], 0);
    for (const delay of [100, 135, 190]) {
      t.mock.timers.tick(delay);
      await Promise.resolve();
    }
  }
  click(root, '[data-booster-type="reroll"]');
  assert.equal(loadInventory(storage).boosters.reroll, 0);
  shop = openShop();
  assert.equal(shop.querySelector('[data-item-id="bomb"] .shop-item__quantity').textContent, '×1');
  assert.deepEqual(errors, []);
});

test('shop prices and purchase buttons follow the balance without changing owned cosmetics', (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  const { window } = dom;
  for (const [key, value] of Object.entries({
    window, document: window.document, localStorage: window.localStorage,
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

  const storage = window.localStorage;
  const root = window.document.querySelector('#app');
  const setTokens = (tokens) => saveProgression({ ...loadProgression(storage), tokens }, storage);
  let controller;
  let screen;
  const openShop = () => {
    controller?.cleanup();
    root.replaceChildren();
    ({ screen } = renderShopScreen(root, { language: 'en', storage }));
    controller = createShopController(screen, storage, 'en');
  };
  t.after(() => controller?.cleanup());
  const assertItem = (id, affordable) => {
    const card = screen.querySelector(`.shop-item[data-item-id="${id}"]`);
    const button = card.querySelector('.shop-buy-button');
    const price = card.querySelector('.shop-item__price, .shop-item__price-badge');
    assert.ok(button && price, `Missing price or buy button for ${id}`);
    assert.equal(button.disabled, !affordable, id);
    assert.equal(price.classList.contains('is-unaffordable'), !affordable, id);
    assert.ok(price.textContent.trim(), id);
  };
  const buy = (id) => {
    screen.querySelector(`.shop-buy-button[data-item-id="${id}"]`).click();
    assert.equal(screen.querySelector('.shop-confirmation').open, true);
    screen.querySelector('.shop-confirmation-confirm').click();
  };

  setTokens(0);
  openShop();
  for (const item of SHOP_ITEMS.filter((item) => item.price > 0)) assertItem(item.id, false);
  setTokens(199);
  assertItem('bomb', false);
  setTokens(200);
  assertItem('bomb', true);
  assertItem('line_pulse', false);
  setTokens(450);
  assertItem('bomb', true);
  assertItem('color_pulse', true);
  assertItem('continue', false);
  buy('bomb');
  assert.equal(screen.querySelector('.shop-token-display strong').textContent, '250');
  assertItem('bomb', true);
  assertItem('line_pulse', false);
  assertItem('color_pulse', false);
  awardTokens(150, TOKEN_REWARD_SOURCES.MISSION, 'shop-test', storage);
  assert.equal(screen.querySelector('.shop-token-display strong').textContent, '400');
  assertItem('line_pulse', true);
  assertItem('color_pulse', true);

  const externalProgression = { ...loadProgression(storage), tokens: 100 };
  storage.setItem('pulze.progression.v1', JSON.stringify(externalProgression));
  window.dispatchEvent(new window.StorageEvent('storage', { key: 'pulze.progression.v1' }));
  assert.equal(screen.querySelector('.shop-token-display strong').textContent, '100');
  assertItem('bomb', false);
  setTokens(400);
  openShop();
  assertItem('color_pulse', true);
  setTokens(2500);
  buy('neon_pulze');
  assert.equal(loadProgression(storage).tokens, 0);
  assert.ok(screen.querySelector('.shop-equip-button[data-item-id="neon_pulze"]'));
  screen.querySelector('.shop-equip-button[data-item-id="neon_pulze"]').click();
  assert.ok(screen.querySelector('.shop-item[data-item-id="neon_pulze"] .shop-item__status'));
  setTokens(750);
  buy('purple_burst');
  assert.ok(screen.querySelector('.shop-equip-button[data-item-id="purple_burst"]'));
  openShop();
  assertItem('bomb', false);
  assert.ok(screen.querySelector('.shop-item[data-item-id="neon_pulze"] .shop-item__status'));
  assert.ok(screen.querySelector('.shop-equip-button[data-item-id="purple_burst"]'));

  const reloaded = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  t.after(() => reloaded.window.close());
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    reloaded.window.localStorage.setItem(key, storage.getItem(key));
  }
  controller.cleanup();
  globalThis.window = reloaded.window;
  globalThis.document = reloaded.window.document;
  globalThis.localStorage = reloaded.window.localStorage;
  const reloadedRoot = reloaded.window.document.querySelector('#app');
  assert.equal(applyEquippedTheme(reloaded.window.document, reloaded.window.localStorage), 'neon_pulze');
  assert.equal(reloaded.window.document.documentElement.dataset.theme, 'neon_pulze');
  ({ screen } = renderShopScreen(reloadedRoot, { language: 'en', storage: reloaded.window.localStorage }));
  controller = createShopController(screen, reloaded.window.localStorage, 'en');
  assertItem('bomb', false);
  assert.ok(screen.querySelector('.shop-item[data-item-id="neon_pulze"] .shop-item__status'));
  assert.ok(screen.querySelector('.shop-equip-button[data-item-id="purple_burst"]'));
});

test('a failed inventory write does not leave a token debit or a purchased booster', (t) => {
  const values = new Map();
  const backend = {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      if (key === 'pulze.shop.inventory.v1') throw new Error('storage full');
      values.set(key, value);
    },
    removeItem: (key) => values.delete(key),
  };
  t.mock.method(console, 'error', () => {});
  saveProgression({ ...loadProgression(backend), tokens: 500 }, backend);
  assert.throws(() => purchaseItem('bomb', backend), /enregistrer/);
  assert.equal(loadProgression(backend).tokens, 500);
  assert.equal(loadInventory(backend).boosters.bomb, 0);
});

test('upcoming content teaser is display-only and never exposes purchase controls', (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  t.after(() => dom.window.close());
  const globals = { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage };
  for (const [key, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]);
  }
  const root = dom.window.document.querySelector('#app');
  const { screen } = renderShopScreen(root, { language: 'fr', storage: dom.window.localStorage });
  const upcoming = screen.querySelector('.shop-upcoming');
  assert.ok(upcoming, 'teaser section is rendered');
  assert.equal(upcoming.querySelectorAll('.shop-upcoming-card').length, 4);
  assert.equal(upcoming.querySelectorAll('button, .shop-item, [data-item-id]').length, 0);
  assert.equal(upcoming.querySelector('h2').textContent, 'ENCORE PLUS PROCHAINEMENT');
});

