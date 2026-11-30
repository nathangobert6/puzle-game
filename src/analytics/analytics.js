import { ACHIEVEMENTS } from '../achievements/achievements.js';
import { DAILY_CHALLENGES } from '../daily-challenge/daily-challenge.js';
import {
  DAILY_MISSION_POOL,
  LEGACY_ROTATING_MISSION_IDS,
  MISSIONS,
  WEEKLY_MISSION_POOL,
} from '../missions/missions.js';
import { SPECIAL_TYPES } from '../gameplay/special-blocks.js';

const MISSION_IDS = new Set([
  ...MISSIONS.map(({ id }) => id),
  ...DAILY_MISSION_POOL.map(({ id }) => id),
  ...WEEKLY_MISSION_POOL.map(({ id }) => id),
  ...LEGACY_ROTATING_MISSION_IDS,
]);

const ACHIEVEMENT_IDS = new Set([
  ...ACHIEVEMENTS.map(({ id }) => id),
]);

const DAILY_CHALLENGE_TYPES = new Set(DAILY_CHALLENGES.map(({ type }) => type));
const SPECIAL_BLOCK_TYPES = new Set(Object.values(SPECIAL_TYPES));

const EVENT_SCHEMAS = Object.freeze({
  app_started: {},
  app_session_started: {},
  app_session_ended: { duration_ms: 'integer' },
  game_started: { game_number: 'positiveInteger' },
  first_game_started: {},
  game_over: {
    score: 'integer',
    best_score: 'integer',
    best_combo: 'positiveInteger',
    blocks_cleared: 'integer',
    duration_ms: 'integer',
    new_best: 'boolean',
  },
  high_score_achieved: { score: 'integer' },
  level_up: { level: 'positiveInteger', levels_gained: 'positiveInteger' },
  progression_updated: {
    level: 'positiveInteger',
    xp: 'integer',
    xp_to_next_level: 'positiveInteger',
    xp_earned: 'integer',
    levels_gained: 'integer',
  },
  mission_progressed: {
    mission_id: MISSION_IDS,
    progress: 'integer',
    target: 'positiveInteger',
  },
  daily_challenge_completed: {
    challenge_type: DAILY_CHALLENGE_TYPES,
  },
  daily_challenge_claimed: {
    challenge_type: DAILY_CHALLENGE_TYPES,
  },
  daily_challenge_progressed: {
    challenge_type: DAILY_CHALLENGE_TYPES,
    progress: 'integer',
    target: 'positiveInteger',
  },
  mission_completed: { mission_id: MISSION_IDS },
  mission_claimed: { mission_id: MISSION_IDS },
  achievement_unlocked: { achievement_id: ACHIEVEMENT_IDS },
  special_block_used: {
    special_type: SPECIAL_BLOCK_TYPES,
  },
  ad_requested: { placement: new Set(['game-over-continue']) },
  ad_unavailable: { placement: new Set(['game-over-continue']) },
  ad_rewarded: { placement: new Set(['game-over-continue']) },
  ad_not_rewarded: { placement: new Set(['game-over-continue']) },
  ad_error: { placement: new Set(['game-over-continue']) },
  interstitial_requested: { placement: new Set(['between-games']) },
  interstitial_unavailable: { placement: new Set(['between-games']) },
  interstitial_not_shown: { placement: new Set(['between-games']) },
  interstitial_shown: { placement: new Set(['between-games']) },
  interstitial_error: { placement: new Set(['between-games']) },
});

function isValidValue(rule, value) {
  if (rule instanceof Set) return rule.has(value);
  if (rule === 'integer') return Number.isSafeInteger(value) && value >= 0;
  if (rule === 'positiveInteger') return Number.isSafeInteger(value) && value >= 1;
  if (rule === 'boolean') return typeof value === 'boolean';
  return false;
}

function validateEventProperties(eventName, properties) {
  const schema = EVENT_SCHEMAS[eventName];
  if (!schema) throw new RangeError(`Unknown PULZE analytics event: ${eventName}`);
  if (!properties || typeof properties !== 'object' || Array.isArray(properties)) {
    throw new TypeError('Analytics event properties must be an object.');
  }

  const keys = Object.keys(properties);
  if (
    keys.length !== Object.keys(schema).length ||
    keys.some((key) => !(key in schema) || !isValidValue(schema[key], properties[key]))
  ) {
    throw new TypeError(`Invalid properties for PULZE analytics event: ${eventName}`);
  }

  return { ...properties };
}

export class Analytics {
  #provider;
  #clock;
  #now;
  #sessionStartedAt = null;

  constructor({
    provider = null,
    clock = () => globalThis.performance?.now?.() ?? Date.now(),
    now = () => new Date(),
  } = {}) {
    if (provider && typeof provider.track !== 'function') {
      throw new TypeError('An analytics provider must expose track(event).');
    }

    this.#provider = provider;
    this.#clock = clock;
    this.#now = now;
  }

  track(eventName, properties = {}) {
    const event = Object.freeze({
      name: eventName,
      occurred_at: this.#now().toISOString(),
      properties: Object.freeze(validateEventProperties(eventName, properties)),
    });
    if (!this.#provider) return false;

    try {
      const result = this.#provider.track(event);
      if (result && typeof result.then === 'function') {
        result.catch((error) => this.#reportProviderFailure(error));
      }
      return true;
    } catch (error) {
      this.#reportProviderFailure(error);
      return false;
    }
  }

  startSession() {
    if (this.#sessionStartedAt !== null) return;
    this.#sessionStartedAt = this.#clock();
    this.track('app_session_started');
  }

  endSession() {
    if (this.#sessionStartedAt === null) return;
    const duration = Math.max(0, Math.round(this.#clock() - this.#sessionStartedAt));
    this.#sessionStartedAt = null;
    this.track('app_session_ended', { duration_ms: duration });
  }

  #reportProviderFailure(error) {
    console.error('PULZE analytics provider failed to record an event.', error);
  }
}
