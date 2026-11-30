import { createSafeStorage, loadValidatedValue } from './safe-storage.js';

const STORAGE_KEY = 'pulze.best-score.v1';

export function loadBestScore(storage) {
  return loadValidatedValue(storage, STORAGE_KEY, () => 0, (saved) => {
    if (!/^(0|[1-9]\d*)$/.test(saved)) {
      throw new Error('Le meilleur score PULZE enregistré est invalide.');
    }

    const score = Number(saved);
    if (!Number.isSafeInteger(score)) {
      throw new Error('Le meilleur score PULZE dépasse la valeur autorisée.');
    }

    return score;
  });
}

export function saveBestScore(score, storage) {
  if (!Number.isSafeInteger(score) || score < 0) {
    throw new RangeError('Le meilleur score doit être un entier positif ou nul.');
  }

  const currentBest = loadBestScore(storage);
  if (score > currentBest) {
    createSafeStorage(storage).setItem(STORAGE_KEY, String(score));
    return score;
  }

  return currentBest;
}
