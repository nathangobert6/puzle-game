import { getLocalDateKey, getLocalWeekKey } from '../config/calendar.js';
import { loadBestScore, saveBestScore } from './best-score.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';
import { loadStatistics } from './statistics.js';

const STORAGE_KEY = 'pulze.records.v1';

// Ordre de priorité : le premier record cassé est celui affiché en priorité.
export const RECORD_KINDS = Object.freeze(['best', 'day', 'week', 'combo', 'group', 'blocks', 'daily']);

function createDefaultRecords() {
  return { day: null, week: null, blocksInRun: 0, dailyBestScore: 0 };
}

function isNonNegativeSafeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validatePeriod(value) {
  if (value === null) {
    return null;
  }

  if (!value || typeof value.key !== 'string' || !isNonNegativeSafeInteger(value.score)) {
    throw new Error('Le record de période PULZE enregistré est invalide.');
  }

  return { key: value.key, score: value.score };
}

function validateRecords(saved) {
  if (!saved || typeof saved !== 'object'
    || !isNonNegativeSafeInteger(saved.blocksInRun)
    || !isNonNegativeSafeInteger(saved.dailyBestScore)) {
    throw new Error('Les records PULZE enregistrés sont invalides.');
  }

  return {
    day: validatePeriod(saved.day ?? null),
    week: validatePeriod(saved.week ?? null),
    blocksInRun: saved.blocksInRun,
    dailyBestScore: saved.dailyBestScore,
  };
}

function loadStoredRecords(storage) {
  return loadValidatedJSON(storage, STORAGE_KEY, createDefaultRecords, validateRecords);
}

// Un record de période ne compte que pour la période dont il porte la clé.
function currentPeriodScore(period, key) {
  return period && period.key === key ? period.score : 0;
}

function mergePeriodScore(period, key, score) {
  return { key, score: Math.max(currentPeriodScore(period, key), score) };
}

export function getRecordsSnapshot(storage, now = new Date()) {
  const stored = loadStoredRecords(storage);
  const statistics = loadStatistics(storage);

  return {
    best: loadBestScore(storage),
    day: currentPeriodScore(stored.day, getLocalDateKey(now)),
    week: currentPeriodScore(stored.week, getLocalWeekKey(now)),
    combo: statistics.bestCombo,
    group: statistics.largestGroup,
    blocks: stored.blocksInRun,
    daily: stored.dailyBestScore,
    streak: statistics.bestDailyStreak,
  };
}

// Ne met jamais un record à une valeur inférieure. `dailyScore` ne doit être
// fourni que pour une partie du Daily Challenge en cours.
export function updateRecords({ score, blocksCleared = 0, dailyScore = null }, storage, now = new Date()) {
  const stored = loadStoredRecords(storage);
  const next = {
    day: mergePeriodScore(stored.day, getLocalDateKey(now), score),
    week: mergePeriodScore(stored.week, getLocalWeekKey(now), score),
    blocksInRun: Math.max(stored.blocksInRun, blocksCleared),
    dailyBestScore: dailyScore === null ? stored.dailyBestScore : Math.max(stored.dailyBestScore, dailyScore),
  };

  saveBestScore(score, storage);
  createSafeStorage(storage).setItem(STORAGE_KEY, JSON.stringify(next));
}

// Compare deux snapshots et renvoie les records battus entre les deux.
export function getNewRecords(before, after) {
  return RECORD_KINDS
    .filter((kind) => after[kind] > 0 && after[kind] > before[kind])
    .map((kind) => ({ kind, previous: before[kind], value: after[kind] }));
}
