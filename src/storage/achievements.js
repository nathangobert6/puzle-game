import {
  ACHIEVEMENTS,
  applyAchievementActivity,
  createInitialAchievementProgress,
  validateAchievementProgress,
  getAchievementEntries,
} from '../achievements/achievements.js';
import { getLocalWeekKey, sortByStableHash } from '../config/calendar.js';
import { awardTokens, TOKEN_REWARD_SOURCES } from './token-wallet.js';
import {
  createSafeStorage,
  loadValidatedJSON,
  preserveCorruptValue,
} from './safe-storage.js';

const STORAGE_KEY = 'pulze.achievements.v1';
const FEATURED_STORAGE_KEY = 'pulze.achievements.featured.v1';
const FEATURED_COUNT = 4;

export function loadAchievementProgress(storage) {
  return loadValidatedJSON(
    storage,
    STORAGE_KEY,
    createInitialAchievementProgress,
    validateAchievementProgress,
  );
}

export function saveAchievementProgress(progress, storage) {
  const validProgress = validateAchievementProgress(progress);
  createSafeStorage(storage).setItem(STORAGE_KEY, JSON.stringify(validProgress));
  return validProgress;
}

export function recordAchievementActivity(activity, storage) {
  storage = createSafeStorage(storage);
  const current = loadAchievementProgress(storage);
  const updated = applyAchievementActivity(current, activity);
  const unlockedIds = new Set(updated.unlockedAchievementIds);
  const newlyUnlocked = getAchievementEntries(updated).filter(
    ({ id, current, target }) =>
      current >= target && !unlockedIds.has(id),
  );

  newlyUnlocked.forEach((achievement) => {
    awardTokens(
      achievement.reward,
      TOKEN_REWARD_SOURCES.ACHIEVEMENT,
      achievement.id,
      storage,
    );
    unlockedIds.add(achievement.id);
  });

  const progress = saveAchievementProgress(
    { ...updated, unlockedAchievementIds: [...unlockedIds] },
    storage,
  );
  return { progress, newlyUnlocked };
}

export function loadFeaturedAchievements(
  storage,
  progress,
  now = new Date(),
) {
  storage = createSafeStorage(storage);
  progress ??= loadAchievementProgress(storage);
  const weekKey = getLocalWeekKey(now);
  const saved = storage.getItem(FEATURED_STORAGE_KEY);
  let achievementIds;

  if (saved !== null) {
    try {
      const featured = JSON.parse(saved);
      const validFeatured =
        typeof featured?.weekKey === 'string' &&
        Array.isArray(featured.achievementIds) &&
        featured.achievementIds.length <= FEATURED_COUNT &&
        featured.achievementIds.every((id) =>
          ACHIEVEMENTS.some((achievement) => achievement.id === id),
        ) &&
        new Set(featured.achievementIds).size === featured.achievementIds.length;
      if (!validFeatured) {
        preserveCorruptValue(
          storage,
          FEATURED_STORAGE_KEY,
          saved,
          new TypeError('La rotation des achievements mis en avant est invalide.'),
        );
      } else if (featured.weekKey === weekKey) {
        achievementIds = featured.achievementIds;
      }
    } catch (error) {
      preserveCorruptValue(storage, FEATURED_STORAGE_KEY, saved, error);
    }
  }

  if (!achievementIds) {
    const locked = getAchievementEntries(progress, now).filter(
      ({ unlocked }) => !unlocked,
    );
    const ordered = sortByStableHash(locked, weekKey);
    const selected = [];
    const categories = new Set();
    for (const achievement of ordered) {
      if (categories.has(achievement.category)) continue;
      selected.push(achievement.id);
      categories.add(achievement.category);
      if (selected.length === FEATURED_COUNT) break;
    }
    for (const achievement of ordered) {
      if (selected.length === FEATURED_COUNT) break;
      if (!selected.includes(achievement.id)) selected.push(achievement.id);
    }
    achievementIds = selected;
    storage.setItem(
      FEATURED_STORAGE_KEY,
      JSON.stringify({ weekKey, achievementIds }),
    );
  }

  const entries = new Map(
    getAchievementEntries(progress, now).map((achievement) => [
      achievement.id,
      achievement,
    ]),
  );
  return achievementIds
    .map((id) => entries.get(id))
    .filter((achievement) => achievement && !achievement.unlocked);
}
