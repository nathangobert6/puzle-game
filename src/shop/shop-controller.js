/**
 * Shop Controller
 *
 * Manages all shop interactions:
 * - Tab switching
 * - Item purchases
 * - Cosmetic equipment
 * - Confirmation dialogs
 * - Event binding
 */

import { translate } from '../i18n/translations.js';
import { loadProgression, PROGRESSION_CHANGED_EVENT, PROGRESSION_STORAGE_KEY } from '../storage/progression.js';
import { shopPurchase } from './shop-purchase.js';
import { equipCosmetic } from './shop-inventory.js';
import { SHOP_ITEMS } from './shop-config.js';
import { refreshShopContents } from './shop-screen.js';
import { applyEquippedTheme } from '../ui/theme.js';
import { recordRotatingMissionActivity } from '../storage/rotating-missions.js';

class ShopController {
  constructor(shopScreenDom, storage, language = 'en') {
    this.shopScreenDom = shopScreenDom;
    this.storage = storage || localStorage;
    this.language = language;
    this.pendingConfirmation = null;
    this.window = shopScreenDom.ownerDocument.defaultView;
    this.onProgressionChange = () => {
      this.updateTokenDisplay();
      this.updateItemButtons();
    };
    this.onStorageChange = (event) => {
      if (event.key === PROGRESSION_STORAGE_KEY || event.key === null) {
        this.onProgressionChange();
      }
    };

    this.initialize();
  }

  initialize() {
    this.bindBackButton();
    this.bindTabButtons();
    this.window.addEventListener(PROGRESSION_CHANGED_EVENT, this.onProgressionChange);
    this.window.addEventListener('storage', this.onStorageChange);
    this.onProgressionChange();
    this.shopScreenDom.addEventListener('click', (event) => {
      const buyButton = event.target.closest('.shop-buy-button');
      const equipButton = event.target.closest('.shop-equip-button');
      if (buyButton) this.onBuyClick(buyButton.dataset.itemId);
      if (equipButton) this.onEquipClick(equipButton.dataset.itemId);
    });
  }

  /**
   * Get localized text with fallback support
   * @param {string} key - Translation key
   * @param {string} fallback - Fallback text if translation not found
   * @returns {string} Translated or fallback text
   */
  getLocalizedText(key, fallback = '') {
    return translate(this.language, key) || fallback;
  }

  bindBackButton() {
    const backButton = this.shopScreenDom.querySelector('.shop-back-button');
    if (backButton) {
      backButton.addEventListener('click', () => {
        this.onBackClick();
      });
    }
  }

  bindTabButtons() {
    const tabButtons = this.shopScreenDom.querySelectorAll('.shop-tab-button');
    tabButtons.forEach((button) => {
      button.addEventListener('click', () => {
        this.switchTab(button.dataset.tab);
      });
    });
  }

  switchTab(tabName) {
    const tabs = this.shopScreenDom.querySelectorAll('.shop-tab-button');
    tabs.forEach((tab) => {
      tab.classList.remove('is-active');
      if (tab.dataset.tab === tabName) {
        tab.classList.add('is-active');
      }
    });

    const contents = this.shopScreenDom.querySelectorAll('.shop-tab-content');
    contents.forEach((content) => {
      content.classList.remove('is-active');
      if (content.dataset.tab === tabName) {
        content.classList.add('is-active');
      }
    });
  }

  onBuyClick(itemId) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;

    const progression = loadProgression(this.storage);
    if (progression.tokens < item.price) {
      this.showStatus('shop.notEnoughTokens');
      return;
    }

    this.showStatus('');
    this.showConfirmation({
      itemId,
      itemName: translate(this.language, `shop.${item.type}.${itemId}.name`),
      price: item.price,
      onConfirm: () => this.completePurchase(itemId),
    });
  }

  completePurchase(itemId) {
    try {
      const result = shopPurchase(itemId, this.storage);
      if (result.success) {
        recordRotatingMissionActivity({ shopPurchases: 1 }, this.storage);
        refreshShopContents(this.shopScreenDom, this.language, this.storage);
        this.showStatus('shop.purchaseSuccess');
      } else {
        this.showStatus(result.reason === 'insufficient_tokens' ? 'shop.notEnoughTokens' : 'shop.purchaseError');
      }
    } catch (error) {
      console.error('Purchase failed:', error);
      this.showStatus('shop.purchaseError');
    }

    this.onProgressionChange();
    this.hideConfirmation();
  }

  onEquipClick(itemId) {
    try {
      equipCosmetic(itemId, this.storage);
      recordRotatingMissionActivity({ cosmeticsEquipped: 1 }, this.storage);
      if (SHOP_ITEMS.find((item) => item.id === itemId)?.type === 'theme') {
        applyEquippedTheme(this.shopScreenDom.ownerDocument, this.storage, { animate: true });
      }
      refreshShopContents(this.shopScreenDom, this.language, this.storage);
      this.updateItemButtons();
    } catch (error) {
      console.error('[PULZE Shop] Equip failed:', error.message);
    }
  }

  showConfirmation(options) {
    const dialog = this.shopScreenDom.querySelector('.shop-confirmation');
    if (!dialog) return;

    // Close any existing dialog first
    if (dialog.open) {
      dialog.close();
    }

    this.pendingConfirmation = {
      itemId: options.itemId,
      onConfirm: options.onConfirm,
    };

    // Update confirmation content
    const title = dialog.querySelector('.shop-confirmation__content h2');
    if (title) {
      title.textContent = translate(this.language, 'common.buy') + ' ' + options.itemName + '?';
    }

    const price = dialog.querySelector('.shop-confirmation__price');
    if (price) {
      price.innerHTML = `<span>💎</span> ${options.price}`;
    }

    // Handle confirmation button with fresh listeners
    const confirmBtn = dialog.querySelector('.shop-confirmation-confirm');
    if (confirmBtn) {
      // Clone to remove all old listeners
      const newConfirmBtn = confirmBtn.cloneNode(true);
      confirmBtn.replaceWith(newConfirmBtn);
      
      // Add fresh listener
      newConfirmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.pendingConfirmation?.onConfirm) {
          this.pendingConfirmation.onConfirm();
        }
        this.hideConfirmation();
      });
    }

    // Handle cancel button with fresh listeners
    const cancelBtn = dialog.querySelector('.shop-confirmation-cancel');
    if (cancelBtn) {
      // Clone to remove all old listeners
      const newCancelBtn = cancelBtn.cloneNode(true);
      cancelBtn.replaceWith(newCancelBtn);
      
      // Add fresh listener
      newCancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hideConfirmation();
      });
    }

    // Show the dialog
    if (dialog.showModal) {
      dialog.showModal();
    }
  }

  hideConfirmation() {
    const dialog = this.shopScreenDom.querySelector('.shop-confirmation');
    if (dialog) {
      // Only close if dialog is open
      if (dialog.open) {
        dialog.close();
      }
    }
    this.pendingConfirmation = null;
  }

  showStatus(key) {
    this.shopScreenDom.querySelector('.shop-status').textContent =
      key ? translate(this.language, key) : '';
  }

  updateTokenDisplay() {
    const display = this.shopScreenDom.querySelector('.shop-token-display');
    if (display) {
      const progression = loadProgression(this.storage);
      const tokens = progression.tokens;
      const tokenValue = display.querySelector('strong');
      if (tokenValue) {
        tokenValue.textContent = tokens.toLocaleString(this.language === 'fr' ? 'fr-FR' : 'en-US');
      }
    }
  }

  updateItemButtons() {
    const progression = loadProgression(this.storage);
    const currentTokens = progression.tokens;

    // Update buy buttons
    const buyButtons = this.shopScreenDom.querySelectorAll('.shop-buy-button');
    buyButtons.forEach((button) => {
      const itemId = button.dataset.itemId;
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return;

      const canBuy = currentTokens >= item.price;

      button.disabled = !canBuy;
      button.title = canBuy ? '' : translate(this.language, 'shop.notEnoughTokens');
      const price = button.closest('.shop-item').querySelector('.shop-item__price, .shop-item__price-badge');
      price?.classList.toggle('is-unaffordable', !canBuy);
    });

  }

  cleanup() {
    this.hideConfirmation();
    this.window.removeEventListener(PROGRESSION_CHANGED_EVENT, this.onProgressionChange);
    this.window.removeEventListener('storage', this.onStorageChange);
  }

  onBackClick() {
    // This will be handled by the calling code (main menu)
    if (this.onBack) {
      this.onBack();
    }
  }
}

export function createShopController(shopScreenDom, storage, language = 'en') {
  return new ShopController(shopScreenDom, storage || localStorage, language);
}
