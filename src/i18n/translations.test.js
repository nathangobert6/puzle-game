import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS } from '../achievements/achievements.js';
import { DAILY_CHALLENGES } from '../daily-challenge/daily-challenge.js';
import {
  DAILY_MISSION_POOL,
  MISSIONS,
  WEEKLY_MISSION_POOL,
} from '../missions/missions.js';
import {
  detectLanguage,
  TRANSLATIONS,
  translate,
  translateMission,
} from './translations.js';

test('English and French dictionaries contain the same complete set of keys', () => {
  assert.deepEqual(
    Object.keys(TRANSLATIONS.en).sort(),
    Object.keys(TRANSLATIONS.fr).sort(),
  );
  assert.ok(Object.values(TRANSLATIONS.en).every((value) => value.length > 0));
  assert.ok(Object.values(TRANSLATIONS.fr).every((value) => value.length > 0));
});

test('all rotating content has a translated title and description in both languages', () => {
  const content = [
    ...MISSIONS.map((item) => [`mission.${item.id}`, ['name', 'description']]),
    ...[...new Set([...DAILY_MISSION_POOL, ...WEEKLY_MISSION_POOL].map((item) => item.template))]
      .map((template) => [`mission.template.${template}`, ['name', 'description']]),
    ...DAILY_CHALLENGES.map((item) => [`challenge.${item.type}`, ['title', 'description']]),
    ...ACHIEVEMENTS.map((item) => [`achievement.${item.id}`, ['name', 'description']]),
  ];

  for (const [prefix, fields] of content) {
    for (const language of ['en', 'fr']) {
      for (const field of fields) {
        assert.ok(TRANSLATIONS[language][`${prefix}.${field}`], `${language}.${prefix}.${field}`);
      }
    }
  }
});

test('translates rotating mission text with localized targets and periods', () => {
  const mission = { id: 'daily-x-hard', template: 'run-points', target: 2500, period: 'daily', difficulty: 'hard' };
  assert.equal(
    translateMission(mission, 'fr', 'description'),
    `Atteins ${(2500).toLocaleString('fr-FR')} points en une seule partie aujourd’hui.`,
  );
  assert.equal(
    translateMission(mission, 'en', 'description'),
    'Reach 2,500 points in one game today.',
  );
});

test('detects supported browser languages and defaults unsupported languages to English', () => {
  assert.equal(detectLanguage('fr-CA'), 'fr');
  assert.equal(detectLanguage('en-GB'), 'en');
  assert.equal(detectLanguage('es-MX'), 'en');
});

test('translates interpolated UI text and rejects missing translation data', () => {
  assert.equal(
    translate('fr', 'game.pointsFromBest', { points: '1 200' }),
    'À 1 200 PTS DU RECORD',
  );
  assert.throws(() => translate('fr', 'missing.key'), /Missing PULZE translation/);
  assert.throws(() => translate('fr', 'game.levelNumber'), /Missing translation value/);
});
