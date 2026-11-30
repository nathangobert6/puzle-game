import {
  getMissionSchedule,
  getRotatingMissionDefinition,
  pickRotatingMission,
  ROTATING_MAX_METRICS,
  ROTATING_MISSION_TIERS,
} from '../missions/missions.js';
import { claimProgressionReward, loadProgression } from './progression.js';
import {
  createSafeStorage,
  preserveCorruptValue,
} from './safe-storage.js';

const DAILY_STORAGE_KEY = 'pulze.missions.daily.v1';
const WEEKLY_STORAGE_KEY = 'pulze.missions.weekly.v1';
const PERIODS = Object.freeze(['daily', 'weekly']);

const METRIC_NAMES = Object.freeze([
  'gamesPlayed',
  'blocksDestroyed',
  'totalScore',
  'highestRunScore',
  'highestCombo',
  'combosCompleted',
  'specialBlocksUsed',
  'highScoreRuns',
  'boostersUsed',
  'bombUsed',
  'linePulseUsed',
  'colorPulseUsed',
  'shopPurchases',
  'cosmeticsEquipped',
  'dailyChallengePlays',
  'runBlocksDestroyed',
  'noBoosterRunScore',
  'runCombosCompleted',
  'largestGroup',
]);

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function invalidStateError() {
  return new TypeError('La progression des missions rotatives est invalide.');
}

function mergeMetric(metric, current, value) {
  return ROTATING_MAX_METRICS.has(metric) ? Math.max(current, value) : current + value;
}

function getStorageKey(period) {
  if (period === 'daily') return DAILY_STORAGE_KEY;
  if (period === 'weekly') return WEEKLY_STORAGE_KEY;
  throw new RangeError(`Rotation de missions inconnue : ${period}`);
}

function tierIndex(difficulty) {
  return ROTATING_MISSION_TIERS.indexOf(difficulty);
}

function sortByTier(missions) {
  return missions.sort(
    (a, b) => tierIndex(a.difficulty) - tierIndex(b.difficulty),
  );
}

// Une mission active par palier. Les familles déjà actives sont évitées
// pour éviter de proposer deux fois la même mission sous un autre niveau.
function pickFor(period, periodKey, state, difficulty) {
  const excludedFamilies = state.missions
    .map(({ id }) => getRotatingMissionDefinition(period, id)?.family)
    .filter(Boolean);
  const mission = pickRotatingMission(period, difficulty, {
    seed: `${periodKey}:${state.claimedMissionIds.length}`,
    excludedIds: [
      ...state.missions.map(({ id }) => id),
      ...state.claimedMissionIds,
    ],
    excludedFamilies,
  });
  return mission.id;
}

// Complète les paliers manquants (nouvelle sauvegarde ou ancienne sauvegarde).
function fillMissingTiers(state, period) {
  for (const difficulty of ROTATING_MISSION_TIERS) {
    const hasTier = state.missions.some(
      ({ id }) => getRotatingMissionDefinition(period, id)?.difficulty === difficulty,
    );
    if (hasTier) continue;
    state.missions.push({
      id: pickFor(period, state.periodKey, state, difficulty),
      progress: 0,
    });
  }
  state.missions.sort(
    (a, b) =>
      tierIndex(getRotatingMissionDefinition(period, a.id).difficulty) -
      tierIndex(getRotatingMissionDefinition(period, b.id).difficulty),
  );
  return state;
}

function createInitialState(period, now) {
  const { periodKey } = getMissionSchedule(period, now);
  const state = {
    periodKey,
    metrics: Object.fromEntries(METRIC_NAMES.map((metric) => [metric, 0])),
    claimedMissionIds: [],
    missions: [],
  };
  return fillMissingTiers(state, period);
}

// Accepte les sauvegardes v1 (flag `claimed` par slot, sans `claimedMissionIds`)
// et les complète sans perdre la progression déjà acquise.
function normalizeSavedState(raw, period, periodKey) {
  if (
    !raw ||
    typeof raw !== 'object' ||
    raw.periodKey !== periodKey ||
    !raw.metrics ||
    typeof raw.metrics !== 'object' ||
    !Array.isArray(raw.missions) ||
    (raw.claimedMissionIds !== undefined && !Array.isArray(raw.claimedMissionIds))
  ) {
    throw invalidStateError();
  }

  const metrics = {};
  for (const metric of METRIC_NAMES) {
    const value = raw.metrics[metric] ?? 0;
    if (!isCount(value)) throw invalidStateError();
    metrics[metric] = value;
  }

  const claimedMissionIds = [...new Set(raw.claimedMissionIds ?? [])];
  if (claimedMissionIds.some((id) => typeof id !== 'string')) {
    throw invalidStateError();
  }

  const missions = [];
  for (const entry of raw.missions) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') {
      throw invalidStateError();
    }
    const definition = getRotatingMissionDefinition(period, entry.id);
    if (!definition) continue;
    if (entry.claimed === true) {
      if (!claimedMissionIds.includes(entry.id)) claimedMissionIds.push(entry.id);
      continue;
    }
    const progress = entry.progress ?? 0;
    if (!isCount(progress)) throw invalidStateError();
    if (missions.some((mission) => mission.difficulty === definition.difficulty)) {
      continue;
    }
    missions.push({
      id: entry.id,
      progress: Math.min(progress, definition.target),
      difficulty: definition.difficulty,
    });
  }

  const state = {
    periodKey,
    metrics,
    claimedMissionIds,
    missions: sortByTier(missions).map(({ id, progress }) => ({ id, progress })),
  };
  return fillMissingTiers(state, period);
}

function assertValidState(period, state) {
  if (
    !state ||
    typeof state !== 'object' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(state.periodKey ?? '') ||
    !state.metrics ||
    !Array.isArray(state.claimedMissionIds) ||
    !Array.isArray(state.missions) ||
    state.missions.length !== ROTATING_MISSION_TIERS.length
  ) {
    throw invalidStateError();
  }
  for (const metric of METRIC_NAMES) {
    if (!isCount(state.metrics[metric])) throw invalidStateError();
  }
  const seen = new Set();
  const tiers = new Set();
  for (const entry of state.missions) {
    const definition = getRotatingMissionDefinition(period, entry?.id);
    if (
      !definition ||
      seen.has(entry.id) ||
      tiers.has(definition.difficulty) ||
      !isCount(entry.progress) ||
      entry.progress > definition.target ||
      state.claimedMissionIds.includes(entry.id)
    ) {
      throw invalidStateError();
    }
    seen.add(entry.id);
    tiers.add(definition.difficulty);
  }
  if (new Set(state.claimedMissionIds).size !== state.claimedMissionIds.length) {
    throw invalidStateError();
  }
}

function loadPeriodState(period, storage, now) {
  storage = createSafeStorage(storage);
  const key = getStorageKey(period);
  const { periodKey } = getMissionSchedule(period, now);
  const saved = storage.getItem(key);
  if (saved === null) {
    const initial = createInitialState(period, now);
    storage.setItem(key, JSON.stringify(initial));
    return initial;
  }

  try {
    const raw = JSON.parse(saved);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw?.periodKey) && raw.periodKey !== periodKey) {
      const initial = createInitialState(period, now);
      storage.setItem(key, JSON.stringify(initial));
      return initial;
    }

    const state = normalizeSavedState(raw, period, periodKey);
    assertValidState(period, state);
    if (JSON.stringify(state) !== JSON.stringify(raw)) {
      storage.setItem(key, JSON.stringify(state));
    }
    return state;
  } catch (error) {
    preserveCorruptValue(storage, key, saved, error);
    const initial = createInitialState(period, now);
    storage.setItem(key, JSON.stringify(initial));
    return initial;
  }
}

function savePeriodState(period, state, storage) {
  assertValidState(period, state);
  storage.setItem(getStorageKey(period), JSON.stringify(state));
  return state;
}

function decorateState(state, period) {
  return {
    periodKey: state.periodKey,
    metrics: { ...state.metrics },
    claimedMissionIds: [...state.claimedMissionIds],
    missions: state.missions.map((slot) => {
      const definition = getRotatingMissionDefinition(period, slot.id);
      return {
        ...definition,
        current: slot.progress,
        completed: slot.progress >= definition.target,
      };
    }),
  };
}

export function loadRotatingMissions(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  return {
    daily: decorateState(loadPeriodState('daily', storage, now), 'daily'),
    weekly: decorateState(loadPeriodState('weekly', storage, now), 'weekly'),
  };
}

export function recordRotatingMissionActivity(
  activity,
  storage,
  now = new Date(),
) {
  storage = createSafeStorage(storage);
  const values = Object.fromEntries(
    METRIC_NAMES.map((metric) => [metric, activity[metric] ?? 0]),
  );
  if (Object.values(values).some((value) => !isCount(value))) {
    throw new RangeError('Les statistiques des missions rotatives sont invalides.');
  }

  const updated = {};
  for (const period of PERIODS) {
    const current = loadPeriodState(period, storage, now);
    const metrics = Object.fromEntries(
      METRIC_NAMES.map((metric) => [
        metric,
        mergeMetric(metric, current.metrics[metric], values[metric]),
      ]),
    );
    if (Object.values(metrics).some((value) => !Number.isSafeInteger(value))) {
      throw new RangeError('La progression des missions rotatives dépasse la limite autorisée.');
    }

    const state = {
      ...current,
      metrics,
      missions: current.missions.map((slot) => {
        const definition = getRotatingMissionDefinition(period, slot.id);
        if (slot.progress >= definition.target) return slot;
        const progress = Math.min(
          definition.target,
          mergeMetric(definition.metric, slot.progress, values[definition.metric]),
        );
        return { ...slot, progress };
      }),
    };
    updated[period] = decorateState(savePeriodState(period, state, storage), period);
  }

  return updated;
}

// Une mission rotative terminée reste dans sa période tant qu'elle n'est pas réclamée.
export function claimCompletedRotatingMissionRewards(storage, now = new Date()) {
  storage = createSafeStorage(storage);
  const loaded = loadRotatingMissions(storage, now);
  return ['daily', 'weekly'].flatMap((period) =>
    loaded[period].missions
      .filter((mission) => mission.completed)
      .map((mission) => {
        const result = claimRotatingMissionReward(period, mission.id, storage, now);
        return { ...mission, newlyClaimed: result.newlyClaimed, tokens: result.tokens };
      })
      .filter((mission) => mission.newlyClaimed),
  );
}

export function claimRotatingMissionReward(
  period,
  missionId,
  storage,
  now = new Date(),
) {
  storage = createSafeStorage(storage);
  const state = loadPeriodState(period, storage, now);
  const index = state.missions.findIndex(({ id }) => id === missionId);
  if (index < 0) {
    if (state.claimedMissionIds.includes(missionId)) {
      return { balance: loadProgression(storage).tokens, newlyClaimed: false };
    }
    throw new RangeError(`Mission rotative inconnue : ${missionId}`);
  }

  const definition = getRotatingMissionDefinition(period, missionId);
  if (state.missions[index].progress < definition.target) {
    throw new Error('Cette mission n’est pas encore terminée.');
  }

  const reward = claimProgressionReward(
    {
      xp: definition.xp,
      tokens: definition.tokens,
      source: 'mission',
      rewardId: `${period}:${state.periodKey}:${missionId}`,
    },
    storage,
  );

  const remaining = {
    ...state,
    claimedMissionIds: [...state.claimedMissionIds, missionId],
    missions: state.missions.filter((_, entryIndex) => entryIndex !== index),
  };
  const replacementId = pickFor(period, state.periodKey, remaining, definition.difficulty);
  remaining.missions.push({ id: replacementId, progress: 0 });
  remaining.missions.sort(
    (a, b) =>
      tierIndex(getRotatingMissionDefinition(period, a.id).difficulty) -
      tierIndex(getRotatingMissionDefinition(period, b.id).difficulty),
  );
  savePeriodState(period, remaining, storage);

  return {
    balance: reward.progression.tokens,
    newlyClaimed: !reward.alreadyClaimed,
    replacementId,
    tokens: definition.tokens,
  };
}
