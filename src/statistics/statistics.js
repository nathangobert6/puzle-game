// Counters only ever increase; maxima only ever rise. Both are fed by real gameplay events.
export const STATISTIC_COUNTER_FIELDS = Object.freeze([
  'gamesStarted',
  'gamesCompleted',
  'totalScore',
  'blocksDestroyed',
  'combosTotal',
  'bombsUsed',
  'linePulsesUsed',
  'colorPulsesUsed',
  'boostersUsed',
  'playTimeMs',
  'dailyCompleted',
]);

export const STATISTIC_MAXIMUM_FIELDS = Object.freeze([
  'bestCombo',
  'largestGroup',
  'bestDailyStreak',
]);

const STATISTIC_FIELDS = [...STATISTIC_COUNTER_FIELDS, ...STATISTIC_MAXIMUM_FIELDS];

function assertSafeNonNegativeInteger(value, message) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(message);
  }
}

export function createInitialStatistics() {
  return Object.fromEntries(STATISTIC_FIELDS.map((field) => [field, 0]));
}

// Fields missing from older saves default to 0 so existing progress is kept.
export function validateStatistics(statistics) {
  if (!statistics || typeof statistics !== 'object') {
    throw new TypeError('Les statistiques PULZE enregistrées sont invalides.');
  }

  const validated = {};
  for (const field of STATISTIC_FIELDS) {
    const value = statistics[field] ?? 0;
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError('Les statistiques PULZE enregistrées sont invalides.');
    }
    validated[field] = value;
  }

  return validated;
}

export function applyStatisticsUpdate(statistics, { add = {}, max = {} } = {}) {
  const current = validateStatistics(statistics);
  const next = { ...current };

  for (const [field, amount] of Object.entries(add)) {
    if (!STATISTIC_COUNTER_FIELDS.includes(field)) {
      throw new RangeError(`Statistique inconnue : ${field}`);
    }
    assertSafeNonNegativeInteger(amount, 'La valeur ajoutée aux statistiques doit être un entier positif ou nul.');
    next[field] = current[field] + amount;
    if (!Number.isSafeInteger(next[field])) {
      throw new RangeError('La statistique dépasse la valeur autorisée.');
    }
  }

  for (const [field, value] of Object.entries(max)) {
    if (!STATISTIC_MAXIMUM_FIELDS.includes(field)) {
      throw new RangeError(`Statistique inconnue : ${field}`);
    }
    assertSafeNonNegativeInteger(value, 'La valeur maximale des statistiques doit être un entier positif ou nul.');
    next[field] = Math.max(current[field], value);
  }

  return validateStatistics(next);
}

// Legacy saves only kept these totals, so every other statistic starts at 0.
export function createStatisticsFromLegacyTotals({ gamesStarted, blocksDestroyed, bestCombo, totalScore }) {
  return validateStatistics({
    ...createInitialStatistics(),
    gamesStarted,
    blocksDestroyed,
    bestCombo,
    totalScore,
  });
}
