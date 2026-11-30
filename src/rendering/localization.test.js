import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialAchievementProgress, getAchievementEntries } from '../achievements/achievements.js';
import { createDailyChallengeForDate, createInitialDailyChallengeState } from '../daily-challenge/daily-challenge.js';
import { createInitialMissionProgress, getMissionSchedule } from '../missions/missions.js';
import { renderGameScreen } from './game-screen.js';
import { renderMainMenu } from './main-menu.js';

function createRoot() {
  return {
    markup: '',
    set innerHTML(markup) {
      this.markup = markup;
    },
    querySelectorAll: () => [],
    querySelector: () => ({}),
  };
}

function renderMenu(language) {
  const date = new Date(2026, 10, 26);
  const challenge = createDailyChallengeForDate(date);
  const dailyChallenge = { ...createInitialDailyChallengeState(challenge), challenge };
  const rotatingMissions = Object.fromEntries(
    ['daily', 'weekly'].map((period) => {
      const schedule = getMissionSchedule(period, date);
      return [
        period,
        {
          ...schedule,
          missions: schedule.missions.map((mission) => ({
            ...mission,
            current: 0,
            completed: false,
            claimed: false,
          })),
        },
      ];
    }),
  );
  const achievementProgress = createInitialAchievementProgress();
  const root = createRoot();
  renderMainMenu(root, {
    language,
    soundEnabled: false,
    bestScore: 0,
    dailyChallenge,
    rotatingMissions,
    missionProgress: createInitialMissionProgress(),
    achievementProgress,
    featuredAchievements: getAchievementEntries(achievementProgress).slice(0, 4),
  });
  return root.markup;
}

test('renders menu, missions, daily challenge, achievements, statistics, and settings in French', () => {
  const markup = renderMenu('fr');
  for (const text of [
    'JOUER',
    'DÉFI QUOTIDIEN',
    'MISSIONS QUOTIDIENNES',
    'MISSIONS HEBDOMADAIRES',
    'SUCCÈS',
    'STATISTIQUES',
    'PARAMÈTRES',
    'LANGUE',
    'RÉINITIALISER',
  ]) {
    assert.ok(markup.includes(text), `Expected French UI text: ${text}`);
  }
  for (const untranslated of [
    'GAME OVER',
    'DAILY CHALLENGE',
    'DAILY MISSIONS',
    'FEATURED ACHIEVEMENTS',
    'STATISTICS',
    'RESET PROGRESS',
    'SCORE SURGE',
    'FIRST THOUSAND',
    'SOUND OFF',
  ]) {
    assert.ok(!markup.includes(untranslated), `Unexpected English UI text: ${untranslated}`);
  }
});

test('renders menu and game-over labels in English without French UI fragments', () => {
  const menuMarkup = renderMenu('en');
  for (const text of [
    'PLAY',
    'DAILY CHALLENGE',
    'DAILY MISSIONS',
    'FEATURED ACHIEVEMENTS',
    'STATISTICS',
    'SETTINGS',
    'RESET PROGRESS',
  ]) {
    assert.ok(menuMarkup.includes(text), `Expected English UI text: ${text}`);
  }
  assert.ok(!menuMarkup.includes('DÉFI QUOTIDIEN'));
  assert.ok(!menuMarkup.includes('PARAMÈTRES'));

  const root = createRoot();
  renderGameScreen(root, { language: 'en', soundEnabled: false, bestScore: 0 });
  for (const text of ['GAME OVER', 'REPLAY', 'CONTINUE', 'HOME', 'BOMB', 'LINE PULSE']) {
    assert.ok(root.markup.includes(text), `Expected English game UI text: ${text}`);
  }
  assert.ok(!root.markup.includes('FIN DE PARTIE'));
});

test('renders game controls and special-block help in French', () => {
  const root = createRoot();
  renderGameScreen(root, { language: 'fr', soundEnabled: false, bestScore: 0 });
  for (const text of [
    'FIN DE PARTIE',
    'REJOUER',
    'CONTINUER',
    'ACCUEIL',
    'BOMBE',
    'IMPULSION LIGNE',
    'IMPULSION COULEUR',
    'Effets des blocs spéciaux',
  ]) {
    assert.ok(root.markup.includes(text), `Expected French game UI text: ${text}`);
  }
  for (const untranslated of ['GAME OVER', 'REPLAY', '>CONTINUE<', 'LINE PULSE', 'COLOR PULSE']) {
    assert.ok(!root.markup.includes(untranslated), `Unexpected English game UI text: ${untranslated}`);
  }
});
