import { createSafeStorage } from './safe-storage.js';

const PROGRESS_STORAGE_KEYS = Object.freeze([
  'pulze.best-score.v1',
  'pulze.progression.v1',
  'pulze.missions.v1',
  'pulze.daily-challenge.v1',
  'pulze.achievements.v1',
  'pulze.achievements.featured.v1',
  'pulze.missions.daily.v1',
  'pulze.missions.weekly.v1',
  'pulze.statistics.v1',
  'pulze.records.v1',
  'pulze.daily-bonus.v1',
  'pulze.onboarding.v1',
]);

export function resetProgress(storage) {
  const safeStorage = createSafeStorage(storage);
  PROGRESS_STORAGE_KEYS.forEach((key) => {
    safeStorage.removeItem(key);
    safeStorage.removeItem(`pulze.recovery.v1.${encodeURIComponent(key)}`);
  });
}
