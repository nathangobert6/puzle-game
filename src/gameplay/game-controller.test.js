import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { startGame } from './game-controller.js';
import { findConnectedGroup } from './game-engine.js';
import { getSpecialAffectedCells } from './special-blocks.js';
import { SHOP_COSMETICS_EFFECTS } from '../shop/shop-config.js';
import { MAX_COSMETIC_NODES } from './cosmetic-explosions.js';
import { purchaseItem } from '../shop/shop-purchase.js';
import { addBoosterToInventory, equipCosmetic, getCurrentEffect, loadInventory, saveInventory } from '../shop/shop-inventory.js';
import { loadProgression, saveProgression } from '../storage/progression.js';
import { loadStatistics } from '../storage/statistics.js';

test('purchased effects follow actual normal and special destruction and persist', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const dom = new JSDOM('<div id="app"></div>', { url: 'https://pulze.test' });
  const { window } = dom;
  for (const [key, value] of Object.entries({
    window, document: window.document, localStorage: window.localStorage,
    navigator: window.navigator, getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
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

  const values = Array.from({ length: 64 }, (_, index) => {
    const row = Math.floor(index / 8);
    const column = index % 8;
    let color = (row + column * 2) % 4;
    if (row % 2 === 0 && column < 3) color = row / 2;
    if (row === 7 && column === 7) color = 4;
    return (color + 0.1) / 5;
  });
  let randomIndex = 0;
  t.mock.method(Math, 'random', () => values[randomIndex++ % values.length]);
  const root = window.document.querySelector('#app');
  const begin = () => {
    randomIndex = 0;
    startGame(root, { playCue() {}, setEnabled() {} }, {
      language: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false,
    }, () => () => {}, () => {});
    const board = root.querySelector('.game-board');
    const effects = root.querySelector('.game-effects');
    board.getBoundingClientRect = () => ({ left: 10, top: 10, width: 320, height: 320 });
    effects.getBoundingClientRect = () => ({ left: 0, top: 0, width: 340, height: 340 });
    return { board, effects };
  };
  const gridFrom = (board) => Array.from({ length: 8 }, (_, row) =>
    Array.from({ length: 8 }, (_, column) => {
      const cell = board.children[row * 8 + column];
      return {
        color: [...cell.classList].find((name) => name.startsWith('block--')).slice(7),
        special: cell.classList.contains('is-special'),
      };
    }),
  );
  const advance = async (count) => {
    for (let phase = 0; phase < count; phase += 1) {
      t.mock.timers.tick(1000);
      await Promise.resolve();
    }
  };
  const checkMove = async (effect, special = null, currentGame = null) => {
    if (special) addBoosterToInventory(special);
    const { board, effects } = currentGame ?? begin();
    const grid = gridFrom(board);
    const row = special === 'color_pulse' ? 7 : 0;
    const column = special === 'color_pulse' ? 7 : 0;
    const cells = special
      ? getSpecialAffectedCells(grid, row, column, special.replaceAll('_', '-'))
      : findConnectedGroup(grid, row, column);
    if (special === 'color_pulse') assert.equal(cells.length, 1);
    if (!special) assert.ok(cells.length >= 3);
    if (special) root.querySelector(`[data-booster-type="${special}"]`).click();
    board.children[row * 8 + column].click();
    await advance(special === 'bomb' ? 3 : 2);
    const particles = [...effects.querySelectorAll('.game-particle')];
    if (!effect) {
      assert.equal(particles.length, 8);
      assert.equal(effects.querySelectorAll('.game-particle--cosmetic').length, 0);
      assert.equal(effects.querySelectorAll('.cosmetic-glow, .cosmetic-ring, .cosmetic-beam').length, 0);
    } else {
      assert.ok(particles.length > 0 && particles.length <= MAX_COSMETIC_NODES);
      assert.ok(effects.querySelectorAll('.cosmetic-glow').length >= 1);
      if (special !== 'line_pulse') assert.ok(effects.querySelectorAll('.cosmetic-ring').length >= 1);
      const coreCount = effects.querySelectorAll('.cosmetic-glow--core').length;
      if (effect === 'neon_explosion') assert.ok(coreCount >= 1);
      else assert.equal(coreCount, 0);
      if (special === 'line_pulse') assert.equal(effects.querySelectorAll('.cosmetic-beam--row').length, 1);
    }
    await advance(2);
    assert.equal(effects.querySelectorAll('.game-particle').length, 0);
    return { board, effects };
  };

  assert.equal(getCurrentEffect(), null);
  await checkMove(null);
  saveProgression({ ...loadProgression(), tokens: 10000 });
  let runningGame = null;
  for (const item of Object.values(SHOP_COSMETICS_EFFECTS)) {
    const balance = loadProgression().tokens;
    const purchase = purchaseItem(item.id);
    assert.equal(purchase.success, true);
    assert.equal(purchase.newBalance, balance - item.price);
    assert.ok(loadInventory().cosmetics.unlockedEffects.includes(item.id));
    equipCosmetic(item.id);
    assert.equal(getCurrentEffect(), item.id);
    if (runningGame) await checkMove(item.id, null, runningGame);
    await checkMove(item.id);
    for (const special of ['bomb', 'line_pulse', 'color_pulse']) {
      runningGame = await checkMove(item.id, special);
    }
    const reloaded = new JSDOM('', { url: 'https://pulze.test' });
    reloaded.window.localStorage.setItem('pulze.shop.inventory.v1', window.localStorage.getItem('pulze.shop.inventory.v1'));
    assert.equal(getCurrentEffect(reloaded.window.localStorage), item.id);
    reloaded.window.close();
  }
  const inventory = loadInventory();
  inventory.cosmetics.equippedEffect = null;
  saveInventory(inventory);
  await checkMove(null);

  // Each shop item ran one BOMB, LINE PULSE and COLOR PULSE through the booster path.
  const itemCount = Object.keys(SHOP_COSMETICS_EFFECTS).length;
  const stats = loadStatistics();
  assert.equal(stats.bombsUsed, itemCount);
  assert.equal(stats.linePulsesUsed, itemCount);
  assert.equal(stats.colorPulsesUsed, itemCount);
  assert.equal(stats.boostersUsed, itemCount * 3);
  assert.ok(stats.gamesStarted >= 1);
  assert.ok(stats.blocksDestroyed > 0);
  assert.ok(stats.totalScore > 0);
  assert.ok(stats.largestGroup >= 3);
  assert.ok(stats.playTimeMs >= 0);
  assert.deepEqual(loadStatistics(), stats);
});
