import { getCurrentTheme } from '../shop/shop-inventory.js';
import { SHOP_COSMETICS_THEMES } from '../shop/shop-config.js';

export function applyEquippedTheme(document, storage, { animate = false } = {}) {
  const equipped = getCurrentTheme(storage);
  const theme = Object.values(SHOP_COSMETICS_THEMES).some((item) => item.id === equipped)
    ? equipped
    : 'pulze_dark';
  const apply = () => { document.documentElement.dataset.theme = theme; };
  const reducedMotion = document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (animate && !reducedMotion && typeof document.startViewTransition === 'function') {
    document.startViewTransition(apply);
  } else {
    apply();
  }
  return theme;
}