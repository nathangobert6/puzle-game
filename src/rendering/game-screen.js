import { GRID_SIZE } from '../gameplay/game-engine.js';
import { BRAND } from '../config/brand.js';
import { translate } from '../i18n/translations.js';
import { SHOP_PRICES } from '../config/token-economy.js';

export function renderGameScreen(root, { soundEnabled, bestScore, language = 'en' }) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const cells = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
    const row = Math.floor(index / GRID_SIZE);
    const column = index % GRID_SIZE;
    const ariaLabel = t('game.blockCellLabel', {
      row: row + 1,
      column: column + 1,
    });
    return `<button class="game-cell" type="button" data-row="${row}" data-column="${column}" aria-label="${ariaLabel}"><span class="game-cell__special" aria-hidden="true"></span></button>`;
  }).join('');

  root.innerHTML = `
    <main class="game-screen">
      <div class="game-ambient game-ambient--violet" aria-hidden="true"></div>
      <div class="game-ambient game-ambient--cyan" aria-hidden="true"></div>
      <header class="game-topbar">
        <div class="wordmark" aria-label="${BRAND.name}">
          <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
          <span>${BRAND.name}</span>
        </div>
        <div class="game-topbar__controls">
          <button class="game-pause-button" type="button" aria-label="${t('game.pause')}" title="${t('game.pause')}"><span class="game-pause-button__icon" aria-hidden="true"><span></span><span></span></span></button>
          <button class="sound-toggle" type="button" aria-pressed="${soundEnabled}" aria-label="${t(soundEnabled ? 'settings.turnSoundOff' : 'settings.turnSoundOn')}">
            <span class="sound-toggle__icon" aria-hidden="true">${soundEnabled ? '♫' : '♪'}</span>
            <span class="sound-toggle__label">${t(soundEnabled ? 'settings.soundOn' : 'settings.soundOff')}</span>
          </button>
        </div>
      </header>

      <section class="game-content" aria-labelledby="game-title">
        <div class="game-heading">
          <p class="game-eyebrow"><span></span> ${t('game.mode')}</p>
          <h1 id="game-title">${t('game.title')}<span>.</span></h1>
          <p class="game-instructions">${t('game.instructions')}</p>
          <div class="special-legend" aria-label="${t('game.specialEffects')}">
            <span><strong>${t('game.bomb')}</strong><small>${t('game.bombEffect')}</small></span>
            <span><strong>${t('game.linePulse')}</strong><small>${t('game.lineEffect')}</small></span>
            <span><strong>${t('game.colorPulse')}</strong><small>${t('game.colorEffect')}</small></span>
          </div>
        </div>

        <div class="game-metrics">
          <div class="score-card" aria-label="${t('game.scoreAndBest')}">
            <div class="score-card__topline">
              <span class="score-card__label">${t('game.score')}</span>
              <span class="score-card__record">${t('game.best')} <strong>${bestScore.toLocaleString(locale)}</strong></span>
            </div>
            <div class="score-card__bottomline">
              <strong class="score-card__value">0</strong>
              <span class="score-card__unit">${t('game.pointsShort')}</span>
              <span class="score-card__gain" aria-hidden="true"></span>
            </div>
          </div>
          <div class="combo-card" aria-label="${t('game.combo')} x1">
            <span class="combo-card__label">${t('game.combo')}</span>
            <strong class="combo-multiplier">×1</strong>
          </div>
        </div>
        <div class="mission-hud" aria-live="polite" hidden>
          <span class="mission-hud__label">${t('game.missionLabel')}</span>
          <span class="mission-hud__name"></span>
          <strong class="mission-hud__progress"></strong>
        </div>

        <div class="board-frame">
          <div class="game-board" role="group" aria-label="${t('game.grid')}" aria-busy="false">
            ${cells}
          </div>
          <div class="game-effects" aria-hidden="true"></div>
          <div class="combo-feedback" aria-hidden="true">
            <span class="combo-feedback__text"></span>
          </div>
          <div class="move-feedback" aria-hidden="true">
            <strong class="move-feedback__group"></strong>
            <span class="move-feedback__points"></span>
            <span class="move-feedback__combo"></span>
          </div>
          <div class="special-notice" aria-hidden="true">
            <span class="special-notice__text"></span>
          </div>
        </div>
        <div class="achievement-notification" role="status" aria-live="polite" aria-atomic="true" aria-hidden="true">
          <span class="achievement-notification__icon" aria-hidden="true">✧</span>
          <span class="achievement-notification__copy">
            <span class="achievement-notification__eyebrow">${t('game.achievementUnlocked')}</span>
            <strong class="achievement-notification__name"></strong>
            <span class="achievement-notification__reward"></span>
          </span>
        </div>
        <div class="record-notification" role="status" aria-live="polite" aria-atomic="true">
          <span class="record-notification__eyebrow">✦ ${t('records.newRecord')} ✦</span>
          <strong class="record-notification__label"></strong>
          <span class="record-notification__values">
            <span class="record-notification__previous"></span>
            <span class="record-notification__arrow" aria-hidden="true">→</span>
            <strong class="record-notification__current"></strong>
          </span>
        </div>
        <p class="game-hint">
          <span class="game-hint__status">${t('game.largeGroupHint')}</span>
        </p>
      </section>

      <p class="game-announcement" role="status" aria-live="polite" aria-atomic="true"></p>

      <dialog class="game-over" aria-labelledby="game-over-title">
        <div class="game-over__content">
          <span class="game-over__pulse" aria-hidden="true"></span>
          <div class="new-best" hidden><span>✦</span> ${t('game.newBest')} <span>✦</span></div>
          <div class="game-over-records" hidden>
            <span>${t('records.gameOverTitle')}</span>
            <ul class="game-over-records__list"></ul>
          </div>
          <div class="level-up-banner" role="status" aria-live="polite" hidden>
            <span class="level-up-banner__title">${t('game.levelUp')}</span>
            <strong class="level-up-banner__level">${t('game.levelNumber', { level: 2 })}</strong>
            <span class="level-up-banner__reward">+10 ${t('common.pulzeTokens')}</span>
          </div>
          <div class="game-over-missions" role="status" aria-live="polite" hidden>
            <span>${t('game.missionsCompleted')}</span>
            <p class="game-over-missions__list"></p>
          </div>
          <div class="game-over-achievements" role="status" aria-live="polite" hidden>
            <span>${t('game.achievementsUnlocked')}</span>
            <p class="game-over-achievements__list"></p>
          </div>
          <p class="game-eyebrow"><span></span> ${t('game.runComplete')}</p>
          <h2 id="game-over-title">${t('game.gameOver')}<span>.</span></h2>
          <div class="game-over__score">
            <span>${t('game.score')}</span>
            <strong class="final-score">0</strong>
          </div>
          <div class="game-over__stats">
            <div class="game-over__stat">
              <span>${t('game.best')}</span>
              <strong class="final-best">0</strong>
            </div>
            <div class="game-over__stat">
              <span>${t('game.bestCombo')}</span>
              <strong class="final-combo">×1</strong>
            </div>
            <div class="game-over__stat">
              <span>${t('game.blocksLabel')}</span>
              <strong class="final-blocks">0</strong>
            </div>
          </div>
          <p class="game-over__best-gap"></p>
          <p class="game-over__run-tokens" aria-live="polite"></p>
          <section class="game-over__progress" aria-label="${t('game.progressToNextLevel')}">
            <div class="game-over__progress-copy">
              <strong class="game-over__xp"></strong>
              <span class="game-over__level-progress"></span>
            </div>
            <div
              class="game-over__progressbar"
              role="progressbar"
              aria-label="${t('game.xpProgress')}"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow="0"
            ><span></span></div>
            <p class="game-over__next-reward"></p>
          </section>
          <div class="game-over__actions">
            <button class="play-button replay-button" type="button" autofocus>
              ${t('game.replay')} <span aria-hidden="true">↗</span>
            </button>
            <button class="continue-button continue-token-button" type="button">${t('game.continueTokens', { tokens: SHOP_PRICES.CONTINUE })}</button>
            <button class="continue-button continue-ad-button" type="button">${t('game.continueAd')}</button>
            <button class="home-button" type="button">${t('game.home')}</button>
          </div>
          <p class="continue-status" role="status" aria-live="polite" aria-atomic="true"></p>
        </div>
      </dialog>
    </main>
  `;

  return {
    screen: root.querySelector('.game-screen'),
    board: root.querySelector('.game-board'),
    pauseButton: root.querySelector('.game-pause-button'),
    score: root.querySelector('.score-card__value'),
    scoreGain: root.querySelector('.score-card__gain'),
    bestScore: root.querySelector('.score-card__record strong'),
    multiplier: root.querySelector('.combo-multiplier'),
    comboFeedback: root.querySelector('.combo-feedback'),
    comboText: root.querySelector('.combo-feedback__text'),
    specialNotice: root.querySelector('.special-notice'),
    specialNoticeText: root.querySelector('.special-notice__text'),
    achievementNotice: root.querySelector('.achievement-notification'),
    achievementNoticeName: root.querySelector('.achievement-notification__name'),
    achievementNoticeReward: root.querySelector('.achievement-notification__reward'),
    effects: root.querySelector('.game-effects'),
    moveFeedback: root.querySelector('.move-feedback'),
    moveFeedbackGroup: root.querySelector('.move-feedback__group'),
    moveFeedbackPoints: root.querySelector('.move-feedback__points'),
    moveFeedbackCombo: root.querySelector('.move-feedback__combo'),
    hintStatus: root.querySelector('.game-hint__status'),
    announcement: root.querySelector('.game-announcement'),
    soundButton: root.querySelector('.sound-toggle'),
    gameOver: root.querySelector('.game-over'),
    newBest: root.querySelector('.new-best'),
    recordNotice: root.querySelector('.record-notification'),
    recordNoticeLabel: root.querySelector('.record-notification__label'),
    recordNoticePrevious: root.querySelector('.record-notification__previous'),
    recordNoticeCurrent: root.querySelector('.record-notification__current'),
    gameOverRecords: root.querySelector('.game-over-records'),
    gameOverRecordsList: root.querySelector('.game-over-records__list'),
    levelUp: root.querySelector('.level-up-banner'),
    levelUpLevel: root.querySelector('.level-up-banner__level'),
    levelUpReward: root.querySelector('.level-up-banner__reward'),
    gameOverAchievements: root.querySelector('.game-over-achievements'),
    gameOverAchievementsList: root.querySelector('.game-over-achievements__list'),
    gameOverMissions: root.querySelector('.game-over-missions'),
    gameOverMissionsList: root.querySelector('.game-over-missions__list'),
    missionHud: root.querySelector('.mission-hud'),
    missionHudName: root.querySelector('.mission-hud__name'),
    missionHudProgress: root.querySelector('.mission-hud__progress'),
    achievementNoticeEyebrow: root.querySelector('.achievement-notification__eyebrow'),
    runXp: root.querySelector('.game-over__xp'),
    finalScore: root.querySelector('.final-score'),
    finalBest: root.querySelector('.final-best'),
    finalCombo: root.querySelector('.final-combo'),
    finalBlocks: root.querySelector('.final-blocks'),
    finalBestGap: root.querySelector('.game-over__best-gap'),
    runTokens: root.querySelector('.game-over__run-tokens'),
    replayButton: root.querySelector('.replay-button'),
    continueTokenButton: root.querySelector('.continue-token-button'),
    continueAdButton: root.querySelector('.continue-ad-button'),
    continueStatus: root.querySelector('.continue-status'),
    homeButton: root.querySelector('.home-button'),
    levelProgress: root.querySelector('.game-over__level-progress'),
    progressBar: root.querySelector('.game-over__progressbar'),
    nextReward: root.querySelector('.game-over__next-reward'),
  };
}
