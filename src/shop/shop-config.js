/**
 * Shop configuration - centralized prices and item definitions
 */
import { SHOP_PRICES } from '../config/token-economy.js';

export const SHOP_BOOSTERS = Object.freeze({
  BOMB: {
    id: 'bomb',
    type: 'booster',
    price: 200,
    icon: '💣',
  },
  LINE_PULSE: {
    id: 'line_pulse',
    type: 'booster',
    price: 300,
    icon: '📏',
  },
  COLOR_PULSE: {
    id: 'color_pulse',
    type: 'booster',
    price: 400,
    icon: '🎨',
  },
  REROLL: {
    id: 'reroll',
    type: 'booster',
    price: 150,
    icon: '🔄',
  },
  CONTINUE: {
    id: 'continue',
    type: 'booster',
    price: SHOP_PRICES.CONTINUE,
    icon: '▶️',
  },
});

export const SHOP_COSMETICS_THEMES = Object.freeze({
  PULZE_DARK: {
    id: 'pulze_dark',
    type: 'theme',
    price: 0,
    icon: '🌙',
    isDefault: true,
  },
  NEON_PULZE: {
    id: 'neon_pulze',
    type: 'theme',
    price: 2500,
    icon: '✨',
  },
  CYBER_PULZE: {
    id: 'cyber_pulze',
    type: 'theme',
    price: 4000,
    icon: '🤖',
  },
  VOID_PULZE: {
    id: 'void_pulze',
    type: 'theme',
    price: 7500,
    icon: '⚫',
  },
});

export const SHOP_COSMETICS_EFFECTS = Object.freeze({
  PURPLE_BURST: {
    id: 'purple_burst',
    type: 'effect',
    price: 750,
    icon: '💜',
  },
  CYAN_BURST: {
    id: 'cyan_burst',
    type: 'effect',
    price: 1000,
    icon: '💎',
  },
  NEON_EXPLOSION: {
    id: 'neon_explosion',
    type: 'effect',
    price: 1500,
    icon: '🌟',
  },
});

export const SHOP_ITEMS = [
  ...Object.values(SHOP_BOOSTERS),
  ...Object.values(SHOP_COSMETICS_THEMES),
  ...Object.values(SHOP_COSMETICS_EFFECTS),
];
