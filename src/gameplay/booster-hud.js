import { loadInventory, removeBoosterFromInventory } from '../shop/shop-inventory.js';
import { SHOP_BOOSTERS } from '../shop/shop-config.js';
import { translate } from '../i18n/translations.js';
import { withCheckedStorageWrites } from '../storage/safe-storage.js';

const TYPES = ['bomb', 'line_pulse', 'color_pulse', 'reroll'];

export function createBoosterHUD(gameScreen, language = 'en', storage) {
  const hud = document.createElement('div');
  hud.className = 'booster-hud';
  hud.setAttribute('aria-label', translate(language, 'shop.boosters'));
  const list = document.createElement('div');
  list.className = 'booster-hud__list';
  hud.append(list);
  let selected = null;
  let onSelect = () => {};

  for (const id of TYPES) {
    const item = Object.values(SHOP_BOOSTERS).find((booster) => booster.id === id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'booster-hud__button';
    button.dataset.boosterType = id;
    button.innerHTML = `<span class="booster-hud__icon" aria-hidden="true">${item.icon}</span>
      <span class="booster-hud__label">${translate(language, `shop.booster.${id}.name`)}</span>
      <span class="booster-hud__quantity"></span>`;
    button.addEventListener('click', () => onSelect(id));
    list.append(button);
  }
  gameScreen.querySelector('.board-frame').before(hud);

  function update() {
    const inventory = loadInventory(storage);
    for (const button of list.children) {
      const id = button.dataset.boosterType;
      const quantity = inventory.boosters[id];
      button.disabled = quantity < 1;
      button.classList.toggle('is-selected', selected === id);
      button.setAttribute('aria-pressed', String(selected === id));
      button.querySelector('.booster-hud__quantity').textContent = `×${quantity}`;
    }
  }

  update();
  return {
    get selected() { return selected; },
    set onSelect(callback) { onSelect = callback; },
    select(id) {
      selected = selected === id ? null : id;
      update();
    },
    consume(id) {
      withCheckedStorageWrites(storage, (checkedStorage) =>
        removeBoosterFromInventory(id, checkedStorage),
      );
      selected = null;
      update();
    },
    reset() {
      selected = null;
      update();
    },
  };
}
