/**
 * Shop UI rendering
 */

import { translate } from '../i18n/translations.js';
import { loadProgression } from '../storage/progression.js';
import { loadInventory } from './shop-inventory.js';
import { SHOP_BOOSTERS, SHOP_COSMETICS_THEMES, SHOP_COSMETICS_EFFECTS } from './shop-config.js';

export function renderShopScreen(root, { language = 'en', storage } = {}) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';

  const progression = loadProgression(storage);
  const inventory = loadInventory(storage);

  const tokenBalance = progression.tokens.toLocaleString(locale);

  // Check if shop screen already exists
  let existingShop = root.querySelector('.shop-screen');
  if (existingShop) {
    existingShop.remove();
  }

  // Create shop screen as a new element (don't replace root.innerHTML)
  const shopHTML = `
    <main class="shop-screen">
      <div class="shop-ambient shop-ambient--violet" aria-hidden="true"></div>
      <div class="shop-ambient shop-ambient--cyan" aria-hidden="true"></div>

      <header class="shop-topbar">
        <button class="shop-back-button" type="button" aria-label="${t('common.back')}">←</button>
        <h1>${t('shop.title')}</h1>
        <div class="shop-token-display">
          <span class="shop-token-icon">◆</span>
          <strong>${tokenBalance}</strong>
        </div>
      </header>

      <section class="shop-content">
        <p class="shop-status" role="status" aria-live="polite"></p>
        <div class="shop-tabs">
          <button class="shop-tab-button is-active" data-tab="boosters" type="button">
            ${t('shop.boosters')}
          </button>
          <button class="shop-tab-button" data-tab="cosmetics" type="button">
            ${t('shop.cosmetics')}
          </button>
          <button class="shop-tab-button" data-tab="inventory" type="button">
            ${t('shop.inventory')}
          </button>
        </div>

        <div class="shop-tab-content is-active" data-tab="boosters">
          <h2>${t('shop.boosters')}</h2>
          <div class="shop-items-grid">
            ${renderBoosterItems(language, inventory)}
          </div>
        </div>

        <div class="shop-tab-content" data-tab="cosmetics">
          <div class="shop-cosmetics-section">
            <h2>${t('shop.themes')}</h2>
            <div class="shop-items-grid">
              ${renderThemeItems(language, inventory)}
            </div>
          </div>
          <div class="shop-cosmetics-section">
            <h2>${t('shop.effects')}</h2>
            <div class="shop-items-grid">
              ${renderEffectItems(language, inventory)}
            </div>
          </div>
        </div>

        <div class="shop-tab-content" data-tab="inventory">
          <h2>${t('shop.inventory')}</h2>
          <div class="shop-inventory-list">
            ${renderInventoryList(language, inventory)}
          </div>
        </div>

        ${renderUpcomingSection(language)}
      </section>

      <dialog class="shop-confirmation" aria-labelledby="shop-confirmation-title">
        <div class="shop-confirmation__content">
          <h2 id="shop-confirmation-title"></h2>
          <p class="shop-confirmation__price"></p>
          <div class="shop-confirmation__actions">
            <button class="shop-confirmation-cancel" type="button">${t('common.cancel')}</button>
            <button class="shop-confirmation-confirm" type="button">${t('common.buy')}</button>
          </div>
        </div>
      </dialog>
    </main>
  `;

  // Create a temporary container to parse the HTML
  const temp = document.createElement('div');
  temp.innerHTML = shopHTML;
  const screen = temp.firstElementChild;

  // Append the shop screen to root WITHOUT replacing existing content
  root.appendChild(screen);

  return {
    screen,
    backButton: screen.querySelector('.shop-back-button'),
    tabButtons: screen.querySelectorAll('.shop-tab-button'),
    tabContents: screen.querySelectorAll('.shop-tab-content'),
    confirmationDialog: screen.querySelector('.shop-confirmation'),
    confirmationTitle: screen.querySelector('#shop-confirmation-title'),
    confirmationPrice: screen.querySelector('.shop-confirmation__price'),
    confirmationCancel: screen.querySelector('.shop-confirmation-cancel'),
    confirmationConfirm: screen.querySelector('.shop-confirmation-confirm'),
    buyButtons: screen.querySelectorAll('.shop-buy-button'),
    equipButtons: screen.querySelectorAll('.shop-equip-button'),
  };
}

export function refreshShopContents(screen, language, storage) {
  const inventory = loadInventory(storage);
  screen.querySelector('[data-tab="boosters"].shop-tab-content .shop-items-grid').innerHTML =
    renderBoosterItems(language, inventory);
  const cosmeticGrids = screen.querySelectorAll('[data-tab="cosmetics"].shop-tab-content .shop-items-grid');
  cosmeticGrids[0].innerHTML = renderThemeItems(language, inventory);
  cosmeticGrids[1].innerHTML = renderEffectItems(language, inventory);
  screen.querySelector('.shop-inventory-list').innerHTML = renderInventoryList(language, inventory);
}

const UPCOMING_CARDS = [
  { id: 'themes', accent: 'violet' },
  { id: 'effects', accent: 'cyan' },
  { id: 'boosters', accent: 'violet' },
  { id: 'content', accent: 'cyan' },
];

// Vitrine uniquement : aucun bouton, aucun identifiant d'article, rien d'équipable.
function renderUpcomingSection(language) {
  const t = (key, values) => translate(language, key, values);
  const lock = '<svg class="shop-upcoming-card__lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  const cards = UPCOMING_CARDS.map(
    ({ id, accent }) => `
        <article class="shop-upcoming-card shop-upcoming-card--${accent}" data-upcoming="${id}">
          <div class="shop-upcoming-card__preview" aria-hidden="true"></div>
          <div class="shop-upcoming-card__body">
            <span class="shop-upcoming-card__badge">${lock}${t('shop.upcoming.badge')}</span>
            <h3>${t(`shop.upcoming.${id}.title`)}</h3>
            <p>${t(`shop.upcoming.${id}.description`)}</p>
          </div>
        </article>
      `,
  ).join('');

  return `
    <section class="shop-upcoming" aria-labelledby="shop-upcoming-title">
      <header class="shop-upcoming__header">
        <h2 id="shop-upcoming-title">${t('shop.upcoming.title')}</h2>
        <p>${t('shop.upcoming.subtitle')}</p>
      </header>
      <div class="shop-upcoming__grid">${cards}
      </div>
    </section>
  `;
}

function renderBoosterItems(language, inventory) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';

  return Object.values(SHOP_BOOSTERS)
    .map((booster) => {
      const quantity = inventory.boosters[booster.id] || 0;
      const price = booster.price.toLocaleString(locale);
      const name = t(`shop.booster.${booster.id}.name`);
      const description = t(`shop.booster.${booster.id}.description`);

      return `
        <article class="shop-item" data-item-id="${booster.id}" data-item-type="booster">
          <div class="shop-item__icon">${booster.icon}</div>
          <div class="shop-item__content">
            <h3>${name}</h3>
            <p class="shop-item__description">${description}</p>
            <div class="shop-item__info">
              <span class="shop-item__quantity">×${quantity}</span>
              <span class="shop-item__price">◆ ${price}</span>
            </div>
          </div>
          <button class="shop-buy-button" data-item-id="${booster.id}" type="button">
            ${t('common.buy')}
          </button>
        </article>
      `;
    })
    .join('');
}

function renderThemeItems(language, inventory) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';

  return Object.values(SHOP_COSMETICS_THEMES)
    .map((theme) => {
      const isUnlocked = inventory.cosmetics.unlockedThemes.includes(theme.id);
      const isEquipped = inventory.cosmetics.equippedTheme === theme.id;
      const price = theme.price.toLocaleString(locale);
      const name = t(`shop.theme.${theme.id}.name`);
      const description = t(`shop.theme.${theme.id}.description`);

      let buttonHtml = '';
      if (isEquipped) {
        buttonHtml = `<span class="shop-item__status">${t('common.equipped')}</span>`;
      } else if (isUnlocked) {
        buttonHtml = `<button class="shop-equip-button" data-item-id="${theme.id}" type="button">${t('common.equip')}</button>`;
      } else if (theme.price === 0) {
        buttonHtml = `<span class="shop-item__status">${t('common.owned')}</span>`;
      } else {
        buttonHtml = `
          <button class="shop-buy-button" data-item-id="${theme.id}" type="button">
            ${t('common.buy')}
          </button>
          <span class="shop-item__price-badge">◆ ${price}</span>
        `;
      }

      return `
        <article class="shop-item" data-item-id="${theme.id}" data-item-type="theme">
          <div class="shop-theme-preview shop-theme-preview--${theme.id}" aria-hidden="true">
            <span class="shop-theme-preview__header"></span>
            <span class="shop-theme-preview__panel"></span>
            <span class="shop-theme-preview__action"></span>
          </div>
          <div class="shop-item__content">
            <h3>${name}</h3>
            <p class="shop-item__description">${description}</p>
          </div>
          ${buttonHtml}
        </article>
      `;
    })
    .join('');
}

function renderEffectItems(language, inventory) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';

  return Object.values(SHOP_COSMETICS_EFFECTS)
    .map((effect) => {
      const isUnlocked = inventory.cosmetics.unlockedEffects.includes(effect.id);
      const isEquipped = inventory.cosmetics.equippedEffect === effect.id;
      const price = effect.price.toLocaleString(locale);
      const name = t(`shop.effect.${effect.id}.name`);
      const description = t(`shop.effect.${effect.id}.description`);

      let buttonHtml = '';
      if (isEquipped) {
        buttonHtml = `<span class="shop-item__status">${t('common.equipped')}</span>`;
      } else if (isUnlocked) {
        buttonHtml = `<button class="shop-equip-button" data-item-id="${effect.id}" type="button">${t('common.equip')}</button>`;
      } else {
        buttonHtml = `
          <button class="shop-buy-button" data-item-id="${effect.id}" type="button">
            ${t('common.buy')}
          </button>
          <span class="shop-item__price-badge">◆ ${price}</span>
        `;
      }

      return `
        <article class="shop-item" data-item-id="${effect.id}" data-item-type="effect">
          <div class="shop-item__icon">${effect.icon}</div>
          <div class="shop-item__content">
            <h3>${name}</h3>
            <p class="shop-item__description">${description}</p>
          </div>
          ${buttonHtml}
        </article>
      `;
    })
    .join('');
}

function renderInventoryList(language, inventory) {
  const t = (key, values) => translate(language, key, values);

  const hasItems = Object.values(inventory.boosters).some((q) => q > 0) ||
                   inventory.cosmetics.unlockedThemes.length > 1 ||
                   inventory.cosmetics.unlockedEffects.length > 0;

  if (!hasItems) {
    return `<p class="shop-inventory__empty">${t('shop.inventoryEmpty')}</p>`;
  }

  let html = '';

  // Boosters
  Object.entries(inventory.boosters).forEach(([boosterId, quantity]) => {
    if (quantity > 0) {
      const booster = Object.values(SHOP_BOOSTERS).find((b) => b.id === boosterId);
      if (booster) {
        const name = t(`shop.booster.${boosterId}.name`);
        html += `
          <div class="shop-inventory-item">
            <span class="shop-inventory-item__icon">${booster.icon}</span>
            <span class="shop-inventory-item__name">${name}</span>
            <span class="shop-inventory-item__quantity">×${quantity}</span>
          </div>
        `;
      }
    }
  });

  // Themes
  inventory.cosmetics.unlockedThemes.forEach((themeId) => {
    const theme = Object.values(SHOP_COSMETICS_THEMES).find((t) => t.id === themeId);
    if (theme && !theme.isDefault) {
      const name = t(`shop.theme.${themeId}.name`);
      const equipped = inventory.cosmetics.equippedTheme === themeId ? ' (✓)' : '';
      html += `
        <div class="shop-inventory-item">
          <span class="shop-inventory-item__icon">${theme.icon}</span>
          <span class="shop-inventory-item__name">${name}${equipped}</span>
        </div>
      `;
    }
  });

  // Effects
  inventory.cosmetics.unlockedEffects.forEach((effectId) => {
    const effect = Object.values(SHOP_COSMETICS_EFFECTS).find((e) => e.id === effectId);
    if (effect) {
      const name = t(`shop.effect.${effectId}.name`);
      const equipped = inventory.cosmetics.equippedEffect === effectId ? ' (✓)' : '';
      html += `
        <div class="shop-inventory-item">
          <span class="shop-inventory-item__icon">${effect.icon}</span>
          <span class="shop-inventory-item__name">${name}${equipped}</span>
        </div>
      `;
    }
  });

  return html;
}
