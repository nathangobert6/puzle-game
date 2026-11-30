/**
 * Shop purchase system - handle buying items and spending tokens
 */

import { createSafeStorage, withCheckedStorageWrites } from '../storage/safe-storage.js';
import { loadProgression, saveProgression } from '../storage/progression.js';
import { addBoosterToInventory, unlockCosmetic, loadInventory } from './shop-inventory.js';
import { SHOP_ITEMS } from './shop-config.js';

export function purchaseItem(itemId, storage) {
  storage = createSafeStorage(storage);
  
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) {
    throw new Error(`L'article PULZE "${itemId}" n'existe pas.`);
  }

  if (item.price < 0) {
    throw new Error('Le prix de l\'article PULZE est invalide.');
  }

  const progression = loadProgression(storage);
  const inventory = loadInventory(storage);

  if (progression.tokens < item.price) {
    return { success: false, reason: 'insufficient_tokens' };
  }
  if (
    (item.type === 'theme' && inventory.cosmetics.unlockedThemes.includes(item.id)) ||
    (item.type === 'effect' && inventory.cosmetics.unlockedEffects.includes(item.id))
  ) {
    return { success: false, reason: 'already_owned' };
  }

  const newBalance = progression.tokens - item.price;
  withCheckedStorageWrites(storage, (checkedStorage) => {
    saveProgression({ ...progression, tokens: newBalance }, checkedStorage);
    if (item.type === 'booster') {
      addBoosterToInventory(item.id, checkedStorage);
    } else if (item.type === 'theme' || item.type === 'effect') {
      unlockCosmetic(item.id, checkedStorage);
    }
  });

  return {
    success: true,
    newBalance,
    item,
  };
}

export function canAffordItem(itemId, storage) {
  storage = createSafeStorage(storage);
  
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) {
    return false;
  }

  const progression = loadProgression(storage);
  return progression.tokens >= item.price;
}

export function getItemPrice(itemId) {
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  return item ? item.price : 0;
}

export function getItemStatus(itemId, storage) {
  storage = createSafeStorage(storage);
  
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) {
    return 'unknown';
  }

  const inventory = loadInventory(storage);

  // For boosters, check if owned
  if (item.type === 'booster') {
    return 'buyable'; // Always buyable, can have multiples
  }

  // For cosmetics, check if unlocked or equipped
  if (item.type === 'theme') {
    if (inventory.cosmetics.unlockedThemes.includes(item.id)) {
      if (inventory.cosmetics.equippedTheme === item.id) {
        return 'equipped';
      }
      return 'owned';
    }
    return 'buyable';
  }

  if (item.type === 'effect') {
    if (inventory.cosmetics.unlockedEffects.includes(item.id)) {
      if (inventory.cosmetics.equippedEffect === item.id) {
        return 'equipped';
      }
      return 'owned';
    }
    return 'buyable';
  }

  return 'unknown';
}

// Alias for compatibility
export const shopPurchase = purchaseItem;
