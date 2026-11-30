/**
 * Shop inventory management - booster quantities, cosmetics ownership
 */

import { createSafeStorage } from '../storage/safe-storage.js';
import { SHOP_BOOSTERS, SHOP_COSMETICS_THEMES, SHOP_COSMETICS_EFFECTS } from './shop-config.js';

const INVENTORY_KEY = 'pulze.shop.inventory.v1';

const DEFAULT_INVENTORY = {
  boosters: {
    bomb: 0,
    line_pulse: 0,
    color_pulse: 0,
    reroll: 0,
    continue: 0,
  },
  cosmetics: {
    unlockedThemes: ['pulze_dark'],
    equippedTheme: 'pulze_dark',
    unlockedEffects: [],
    equippedEffect: null,
  },
};

export function loadInventory(storage) {
  storage = createSafeStorage(storage);
  const saved = storage.getItem(INVENTORY_KEY);
  if (!saved) return structuredClone(DEFAULT_INVENTORY);

  try {
    const parsed = JSON.parse(saved);
    return {
      boosters: { ...DEFAULT_INVENTORY.boosters, ...parsed.boosters },
      cosmetics: {
        unlockedThemes: parsed.cosmetics?.unlockedThemes ?? DEFAULT_INVENTORY.cosmetics.unlockedThemes,
        equippedTheme: parsed.cosmetics?.equippedTheme ?? DEFAULT_INVENTORY.cosmetics.equippedTheme,
        unlockedEffects: parsed.cosmetics?.unlockedEffects ?? DEFAULT_INVENTORY.cosmetics.unlockedEffects,
        equippedEffect: parsed.cosmetics?.equippedEffect ?? DEFAULT_INVENTORY.cosmetics.equippedEffect,
      },
    };
  } catch (e) {
    console.error('Erreur de chargement de l\'inventaire PULZE:', e);
    storage.setItem(`pulze.recovery.v1.${INVENTORY_KEY}`, saved);
    return structuredClone(DEFAULT_INVENTORY);
  }
}

export function saveInventory(inventory, storage) {
  storage = createSafeStorage(storage);
  if (!inventory.boosters || !inventory.cosmetics) {
    throw new Error('L\'inventaire PULZE est invalide.');
  }

  storage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
}

export function addBoosterToInventory(boosterId, storage) {
  storage = createSafeStorage(storage);
  if (!Object.values(SHOP_BOOSTERS).some((b) => b.id === boosterId)) {
    throw new Error(`Le booster PULZE "${boosterId}" n'existe pas.`);
  }

  const inventory = loadInventory(storage);
  if (!(boosterId in inventory.boosters)) {
    throw new Error(`Le booster PULZE "${boosterId}" n'est pas dans l'inventaire.`);
  }

  inventory.boosters[boosterId] += 1;
  saveInventory(inventory, storage);
  return inventory.boosters[boosterId];
}

export function removeBoosterFromInventory(boosterId, storage) {
  storage = createSafeStorage(storage);
  if (!Object.values(SHOP_BOOSTERS).some((b) => b.id === boosterId)) {
    throw new Error(`Le booster PULZE "${boosterId}" n'existe pas.`);
  }

  const inventory = loadInventory(storage);
  if (!(boosterId in inventory.boosters)) {
    throw new Error(`Le booster PULZE "${boosterId}" n'est pas dans l'inventaire.`);
  }

  if (inventory.boosters[boosterId] < 1) {
    throw new Error(`Pas assez de boosters PULZE "${boosterId}".`);
  }

  inventory.boosters[boosterId] -= 1;
  saveInventory(inventory, storage);
  return inventory.boosters[boosterId];
}

export function getBoosterQuantity(boosterId, storage) {
  storage = createSafeStorage(storage);
  const inventory = loadInventory(storage);
  if (!(boosterId in inventory.boosters)) {
    return 0;
  }
  return inventory.boosters[boosterId];
}

export function unlockCosmetic(cosmeticId, storage) {
  storage = createSafeStorage(storage);
  const isTheme = Object.values(SHOP_COSMETICS_THEMES).some((t) => t.id === cosmeticId);
  const isEffect = Object.values(SHOP_COSMETICS_EFFECTS).some((e) => e.id === cosmeticId);

  if (!isTheme && !isEffect) {
    throw new Error(`L'élément cosmétique PULZE "${cosmeticId}" n'existe pas.`);
  }

  const inventory = loadInventory(storage);

  if (isTheme) {
    if (!inventory.cosmetics.unlockedThemes.includes(cosmeticId)) {
      inventory.cosmetics.unlockedThemes.push(cosmeticId);
    }
  } else if (isEffect) {
    if (!inventory.cosmetics.unlockedEffects.includes(cosmeticId)) {
      inventory.cosmetics.unlockedEffects.push(cosmeticId);
    }
  }

  saveInventory(inventory, storage);
  return true;
}

export function equipCosmetic(cosmeticId, storage) {
  storage = createSafeStorage(storage);
  const isTheme = Object.values(SHOP_COSMETICS_THEMES).some((t) => t.id === cosmeticId);
  const isEffect = Object.values(SHOP_COSMETICS_EFFECTS).some((e) => e.id === cosmeticId);

  if (!isTheme && !isEffect) {
    throw new Error(`L'élément cosmétique PULZE "${cosmeticId}" n'existe pas.`);
  }

  const inventory = loadInventory(storage);

  if (isTheme) {
    if (!inventory.cosmetics.unlockedThemes.includes(cosmeticId)) {
      throw new Error(`Le thème PULZE "${cosmeticId}" n'est pas débloqué.`);
    }
    inventory.cosmetics.equippedTheme = cosmeticId;
  } else if (isEffect) {
    if (!inventory.cosmetics.unlockedEffects.includes(cosmeticId)) {
      throw new Error(`L'effet PULZE "${cosmeticId}" n'est pas débloqué.`);
    }
    inventory.cosmetics.equippedEffect = cosmeticId;
  }

  saveInventory(inventory, storage);
  return true;
}

export function isCosmeticUnlocked(cosmeticId, storage) {
  storage = createSafeStorage(storage);
  const isTheme = Object.values(SHOP_COSMETICS_THEMES).some((t) => t.id === cosmeticId);
  const isEffect = Object.values(SHOP_COSMETICS_EFFECTS).some((e) => e.id === cosmeticId);

  if (!isTheme && !isEffect) {
    return false;
  }

  const inventory = loadInventory(storage);

  if (isTheme) {
    return inventory.cosmetics.unlockedThemes.includes(cosmeticId);
  }
  return inventory.cosmetics.unlockedEffects.includes(cosmeticId);
}

export function getCurrentTheme(storage) {
  storage = createSafeStorage(storage);
  const inventory = loadInventory(storage);
  return inventory.cosmetics.equippedTheme || 'pulze_dark';
}

export function getCurrentEffect(storage) {
  storage = createSafeStorage(storage);
  const inventory = loadInventory(storage);
  return inventory.cosmetics.equippedEffect || null;
}

export function getEquippedCosmetic(type, storage) {
  storage = createSafeStorage(storage);
  const inventory = loadInventory(storage);
  if (type === 'theme') {
    return inventory.cosmetics.equippedTheme || 'pulze_dark';
  } else if (type === 'effect') {
    return inventory.cosmetics.equippedEffect || null;
  }
  return null;
}
