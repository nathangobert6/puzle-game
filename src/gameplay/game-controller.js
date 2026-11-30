import { connectSoundControl } from '../ui/sound-control.js';
import { renderGameScreen } from '../rendering/game-screen.js';
import { loadBestScore, saveBestScore } from '../storage/best-score.js';
import { loadPreferences, savePreferences } from '../storage/preferences.js';
import { RewardedAdService } from '../ads/rewarded-ad-service.js';
import {
  advanceMultiplier,
  calculateMoveScore,
  getComboMessage,
  SCORING_CONFIG,
} from './scoring.js';
import {
  GRID_SIZE,
  MIN_GROUP_SIZE,
  collapseAndRefill,
  createGame,
  findLargestGroup,
  findConnectedGroup,
  isGameOver,
} from './game-engine.js';
import {
  getSpecialAffectedCells,
  getSpecialReward,
  SPECIAL_TYPES,
  placeSpecialReward,
} from './special-blocks.js';
import { SPECIAL_ICONS } from '../rendering/special-icons.js';
import {
  applyXpToProgression,
  calculateRunXp,
  PROGRESSION_CONFIG,
  xpRequiredForLevel,
} from '../progression/progression.js';
import { loadProgression, saveProgression } from '../storage/progression.js';
import { awardTokens, spendTokens, TOKEN_REWARD_SOURCES } from '../storage/token-wallet.js';
import {
  calculateRunTokenReward,
  getLevelUpTokenReward,
  SHOP_PRICES,
} from '../config/token-economy.js';
import {
  loadMissionProgress,
  claimCompletedMissionRewards,
  recordMissionActivity,
} from '../storage/missions.js';
import {
  loadDailyChallenge,
  claimDailyChallengeReward,
  recordDailyChallengeRun,
} from '../storage/daily-challenge.js';
import { getDailyRunValue, DAILY_CHALLENGE_REWARD } from '../daily-challenge/daily-challenge.js';
import { recordAchievementActivity } from '../storage/achievements.js';
import { recordStatisticsUpdate } from '../storage/statistics.js';
import { getNewRecords, getRecordsSnapshot, updateRecords } from '../storage/records.js';
import { triggerHapticFeedback } from '../ui/haptics.js';
import { FeedbackManager } from '../ui/feedback-manager.js';
import { PauseManager } from '../ui/pause-manager.js';
import { Analytics } from '../analytics/analytics.js';
import { getMissionEntries } from '../missions/missions.js';
import { InterstitialAdService } from '../ads/interstitial-ad-service.js';
import { getLocalDateKey } from '../config/calendar.js';
import {
  loadRotatingMissions,
  claimCompletedRotatingMissionRewards,
  recordRotatingMissionActivity,
} from '../storage/rotating-missions.js';
import {
  translate,
  translateAchievement,
  translateChallenge,
  translateMission,
} from '../i18n/translations.js';
import { createContinuedBoard } from './continued-board.js';
import { createBoosterHUD } from './booster-hud.js';
import { getCurrentEffect } from '../shop/shop-inventory.js';
import { isCosmeticExplosion, playCosmeticExplosion } from './cosmetic-explosions.js';

const POP_DURATION = 135;
const FALL_DURATION = 190;
const HINT_IDLE_DELAY = 6000;
const INVALID_SELECTIONS_FOR_HINT = 3;

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const SPECIAL_USAGE_METRICS = Object.freeze({
  [SPECIAL_TYPES.BOMB]: 'bombUsed',
  [SPECIAL_TYPES.LINE_PULSE]: 'linePulseUsed',
  [SPECIAL_TYPES.COLOR_PULSE]: 'colorPulseUsed',
});

const SPECIAL_STATISTIC_FIELDS = Object.freeze({
  [SPECIAL_TYPES.BOMB]: 'bombsUsed',
  [SPECIAL_TYPES.LINE_PULSE]: 'linePulsesUsed',
  [SPECIAL_TYPES.COLOR_PULSE]: 'colorPulsesUsed',
});

export function startGame(
  root,
  audioManager,
  preferences,
  onSoundChange,
  onHome,
  rewardedAdService = new RewardedAdService(),
  analytics = new Analytics(),
  interstitialAdService = new InterstitialAdService(),
  options = {},
) {
  const language = preferences.language ?? 'en';
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const t = (key, values) => translate(language, key, values);
  const specialName = (type) => t(`special.${type}.name`);
  const specialDescription = (type) => t(`special.${type}.description`);
  let bestScore = loadBestScore();
  const ui = renderGameScreen(root, { ...preferences, bestScore, language });
  const boosterHUD = createBoosterHUD(ui.screen, language);
  
  // Create feedback manager for audio and haptics
  const feedback = new FeedbackManager(audioManager, preferences);
  
  let game = createGame();
  let comboMultiplier = SCORING_CONFIG.startingMultiplier;
  let bestCombo = SCORING_CONFIG.startingMultiplier;
  let bestScoreAtRunStart = bestScore;
  let blocksCleared = 0;
  let newBest = false;
  let runRecordsStart = getRecordsSnapshot();
  const announcedRecordKinds = new Set();
  let runReward = { earnedXp: 0, levelsGained: 0, tokensEarned: 0, levelTokensEarned: 0 };
  let runXpAwarded = 0;
  let runTokensAwarded = 0;
  let gameStartTime = performance.now();
  let busy = false;
  let gainTimer;
  let messageTimer;
  let bigComboTimer;
  let specialNoticeTimer;
  let continueMessageTimer;
  let scoreAnimationFrame;
  let achievementNoticeTimer;
  let hintTimer;
  let moveFeedbackTimer;
  let invalidSelectionCount = 0;
  let achievementQueue = [];
  let runAchievements = [];
  // Récompenses de missions / Daily réclamées pendant la partie (affichées au Game Over).
  let runClaimedRewards = [];
  let runComboMoves = 0;
  let runBoosterUsed = false;
  let runLargestGroup = 0;
  let runContinued = false;
  let gameOverChallengeFinalized = false;
  const dailyMode = Boolean(options.daily);
  let dailyRun = dailyMode ? loadDailyChallenge().challenge : null;
  let runMoves = 0;
  let runBoostersUsed = 0;
  let runSpecialsUsed = 0;
  let boardHasEntered = false;
  let gameStartedAt = performance.now();
  let homeTransitionPending = false;
  let continueRequestPending = false;
  let playClockStartedAt = null;
  let runCompletionRecorded = false;

  // Time only counts while the board is active: paused, home and game over stop the clock.
  function startPlayClock() {
    if (playClockStartedAt === null) playClockStartedAt = performance.now();
  }

  function stopPlayClock() {
    if (playClockStartedAt === null) return;
    const elapsedMs = Math.max(0, Math.round(performance.now() - playClockStartedAt));
    playClockStartedAt = null;
    recordStatisticsUpdate({ add: { playTimeMs: elapsedMs } });
  }

  function recordGameStart() {
    recordStatisticsUpdate({ add: { gamesStarted: 1 } });
    const missionProgress = recordMissionActivityWithAnalytics({
      gamesPlayed: 1,
      dailyChallengePlays: dailyMode ? 1 : 0,
    });
    const gameNumber = missionProgress.metrics.gamesPlayed;
    analytics.track('game_started', { game_number: gameNumber });
    if (gameNumber === 1) analytics.track('first_game_started');

    if (dailyMode) analytics.track('daily_challenge_started', { challenge_type: dailyRun.type });
    const now = new Date();
    recordAchievements({
      gamesPlayed: 1,
      nightGames: now.getHours() < 5 ? 1 : 0,
      activityDateKey: getLocalDateKey(now),
    });
  }

  function recordMissionActivityWithAnalytics(activity) {
    const before = getMissionEntries(loadMissionProgress());
    const currentById = new Map(before.map((mission) => [mission.id, mission]));
    const progress = recordMissionActivity(activity);
    getMissionEntries(progress).forEach((mission) => {
      const previous = currentById.get(mission.id);
      if (mission.current > previous.current) {
        analytics.track('mission_progressed', {
          mission_id: mission.id,
          progress: mission.current,
          target: mission.target,
        });
      }
      if (mission.completed && !previous.completed) {
        analytics.track('mission_completed', { mission_id: mission.id });
      }
    });
    const rotatingBefore = loadRotatingMissions();
    const rotatingAfter = recordRotatingMissionActivity({
      gamesPlayed: activity.gamesPlayed ?? 0,
      blocksDestroyed: activity.blocksDestroyed ?? 0,
      totalScore: activity.scoreEarned ?? 0,
      highestRunScore: activity.score ?? 0,
      highestCombo: activity.combo ?? 1,
      combosCompleted: activity.combosCompleted ?? 0,
      specialBlocksUsed: activity.specialBlocksDestroyed ?? 0,
      highScoreRuns: activity.highScoreRuns ?? 0,
      boostersUsed: activity.boostersUsed ?? 0,
      bombUsed: activity.bombUsed ?? 0,
      linePulseUsed: activity.linePulseUsed ?? 0,
      colorPulseUsed: activity.colorPulseUsed ?? 0,
      dailyChallengePlays: activity.dailyChallengePlays ?? 0,
      runBlocksDestroyed: activity.runBlocksDestroyed ?? 0,
      noBoosterRunScore: activity.noBoosterRunScore ?? 0,
      runCombosCompleted: activity.runCombosCompleted ?? 0,
      largestGroup: activity.largestGroup ?? 0,
    });
    for (const period of ['daily', 'weekly']) {
      const previous = new Map(
        rotatingBefore[period].missions.map((mission) => [mission.id, mission]),
      );
      rotatingAfter[period].missions.forEach((mission) => {
        const old = previous.get(mission.id);
        if (mission.current > old.current) {
          analytics.track('mission_progressed', {
            mission_id: mission.id,
            progress: mission.current,
            target: mission.target,
          });
        }
        if (mission.completed && !old.completed) {
          analytics.track('mission_completed', { mission_id: mission.id });
        }
      });
    }
    return progress;
  }

  function getDailyRunStats() {
    return {
      score: game.score,
      maxMultiplier: bestCombo,
      blocksDestroyed: blocksCleared,
      specialBlocksUsed: runSpecialsUsed,
      largestGroup: runLargestGroup,
      comboMoves: runComboMoves,
      movesUsed: runMoves,
      boostersUsed: runBoostersUsed,
    };
  }

  function recordDailyRunWithAnalytics() {
    if (!dailyMode) return;
    const before = loadDailyChallenge();
    const after = recordDailyChallengeRun(getDailyRunStats(), undefined, new Date(), dailyRun.id);
    if (after.challenge.id !== dailyRun.id) return;
    if (after.progress > before.progress) {
      analytics.track('daily_challenge_progressed', {
        challenge_type: after.challenge.type,
        progress: after.progress,
        target: after.challenge.target,
      });
    }
    if (!before.completed && after.completed) {
      analytics.track('daily_challenge_completed', { challenge_type: after.challenge.type });
      recordStatisticsUpdate({
        add: { dailyCompleted: 1 },
        max: { bestDailyStreak: after.streak },
      });
    }
  }

  function isDailyBoosterLimitReached() {
    const constraint = dailyRun?.constraint;
    return constraint?.type === 'boosters' && runBoostersUsed >= constraint.limit;
  }

  function renderDailyHud() {
    if (!dailyMode) return;
    const chip = document.createElement('div');
    chip.className = 'daily-run-chip';
    chip.innerHTML = `
      <span class="daily-run-chip__label">${t('daily.badge')}</span>
      <strong class="daily-run-chip__title"></strong>
      <span class="daily-run-chip__progress"></span>
      <span class="daily-run-chip__constraint"></span>
    `;
    ui.screen.querySelector('.game-metrics')?.prepend(chip);
    ui.dailyHud = chip;
    updateDailyHud();
  }

  function updateDailyHud() {
    if (!ui.dailyHud) return;
    const value = getDailyRunValue(dailyRun, getDailyRunStats());
    const constraint = dailyRun.constraint;
    ui.dailyHud.querySelector('.daily-run-chip__title').textContent = translateChallenge(
      dailyRun,
      language,
      'title',
    );
    ui.dailyHud.querySelector('.daily-run-chip__progress').textContent =
      `${Math.min(value, dailyRun.target).toLocaleString(locale)} / ${dailyRun.target.toLocaleString(locale)}`;
    ui.dailyHud.querySelector('.daily-run-chip__constraint').textContent =
      constraint.type === 'moves'
        ? t('daily.movesLeft', { count: Math.max(0, constraint.limit - runMoves) })
        : constraint.type === 'boosters'
          ? t('daily.boostersLeft', { count: Math.max(0, constraint.limit - runBoostersUsed) })
          : '';
  }


  function drawBoard(falls = []) {
    const fallById = new Map(falls.map((fall) => [fall.id, fall]));
    const isBoardIntro = !boardHasEntered;
    const boardWidth = ui.board.getBoundingClientRect().width;
    const gap = Number.parseFloat(getComputedStyle(ui.board).gap) || 0;
    const rowHeight = (boardWidth + gap) / GRID_SIZE;

    for (const button of ui.board.children) {
      const row = Number(button.dataset.row);
      const column = Number(button.dataset.column);
      const block = game.grid[row][column];
      const fall = fallById.get(block.id);
      const colorLabel = t(`color.${block.color}`);
      const specialIcon = button.querySelector('.game-cell__special');

      button.className = `game-cell block--${block.color}`;
      button.disabled = busy || game.gameOver;
      button.style.removeProperty('--entry-delay');
      button.style.removeProperty('--spawn-delay');
      if (isBoardIntro) {
        button.classList.add('is-entering');
        button.style.setProperty('--entry-delay', `${(row + column) * 4}ms`);
      }

      if (block.special) {
        button.classList.add('is-special', `special--${block.special}`);
        specialIcon.innerHTML = SPECIAL_ICONS[block.special];
        button.style.setProperty('--target-color', `var(--block-${block.color})`);
        button.title = t('game.specialTitle', {
          name: specialName(block.special),
          description: specialDescription(block.special),
        });
      } else {
        specialIcon.textContent = '';
        button.style.removeProperty('--target-color');
        button.removeAttribute('title');
      }
      button.setAttribute(
        'aria-label',
        block.special
          ? t('game.specialCellLabel', {
              name: specialName(block.special),
              description: specialDescription(block.special),
              colorText: block.special === SPECIAL_TYPES.COLOR_PULSE
                ? t('game.colorLabel', { color: colorLabel })
                : '',
              row: row + 1,
              column: column + 1,
            })
          : t('game.colorCellLabel', {
              color: colorLabel,
              row: row + 1,
              column: column + 1,
            }),
      );
      button.style.removeProperty('--fall-offset');

      if (fall) {
        const fromRow = fall.fromRow;
        const offset = (fromRow - fall.toRow) * rowHeight;
        button.style.setProperty('--fall-offset', `${offset}px`);
        button.classList.add('is-falling');
        if (fall.fromRow < 0) {
          button.classList.add('is-spawning');
          button.style.setProperty('--spawn-delay', `${(column % 4) * 8}ms`);
        }
      }
    }

    boardHasEntered = true;
  }

  function setScore() {
    ui.score.textContent = game.score.toLocaleString(locale);
  }

  function restartAnimation(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  function animateScore(startScore, points) {
    const targetScore = game.score;
    let startTime;
    const updateScore = (timestamp) => {
      startTime ??= timestamp;
      const progress = Math.min((timestamp - startTime) / 220, 1);
      const currentScore = Math.round(startScore + (targetScore - startScore) * progress);
      ui.score.textContent = currentScore.toLocaleString(locale);
      if (progress < 1) scoreAnimationFrame = requestAnimationFrame(updateScore);
    };

    cancelAnimationFrame(scoreAnimationFrame);
    scoreAnimationFrame = requestAnimationFrame(updateScore);
    restartAnimation(ui.score, 'is-scoring');
    restartAnimation(ui.score.closest('.score-card'), 'is-scoring');
    ui.scoreGain.textContent = `+${points.toLocaleString(locale)}`;
    restartAnimation(ui.scoreGain, 'is-visible');
    clearTimeout(gainTimer);
    gainTimer = setTimeout(() => ui.scoreGain.classList.remove('is-visible'), 650);
  }

  function updateMultiplier() {
    ui.multiplier.textContent = `×${comboMultiplier}`;
    ui.multiplier.parentElement.setAttribute(
      'aria-label',
      `${t('game.combo')} x${comboMultiplier}`,
    );
    restartAnimation(ui.multiplier, 'is-boosted');
    restartAnimation(ui.multiplier.parentElement, 'is-boosted');
  }

  function showComboMessage(message) {
    ui.comboFeedback.className = 'combo-feedback';
    if (!message) return;

    if (message === 'MEGA') {
      feedback.mega();
    } else if (message === 'PULZE') {
      feedback.pulze();
    } else if (message === 'COMBO') {
      feedback.largeCombo();
    } else if (message === 'GREAT') {
      feedback.great();
    }
    ui.comboText.textContent = t(`game.comboMessage.${message}`);
    void ui.comboFeedback.offsetWidth;
    ui.comboFeedback.classList.add('is-visible', `combo-feedback--${message.toLowerCase()}`);
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => ui.comboFeedback.classList.remove('is-visible'), 650);

    if (message === 'MEGA' || message === 'PULZE') {
      ui.screen.classList.remove('is-big-combo');
      void ui.screen.offsetWidth;
      ui.screen.classList.add('is-big-combo');
      clearTimeout(bigComboTimer);
      bigComboTimer = setTimeout(() => ui.screen.classList.remove('is-big-combo'), 460);
    }
  }

  function showSpecialNotice(message) {
    ui.specialNotice.classList.remove('is-visible');
    ui.specialNoticeText.textContent = message;
    void ui.specialNotice.offsetWidth;
    ui.specialNotice.classList.add('is-visible');
    clearTimeout(specialNoticeTimer);
    specialNoticeTimer = setTimeout(
      () => ui.specialNotice.classList.remove('is-visible'),
      850,
    );
  }

  function clearHintPresentation() {
    clearTimeout(hintTimer);
    ui.board.querySelectorAll('.is-hinted').forEach((button) => {
      button.classList.remove('is-hinted');
    });
    ui.hintStatus.textContent = t('game.largeGroupHint');
  }

  function showHint() {
    clearTimeout(hintTimer);
    if (busy || game.gameOver) return;

    clearHintPresentation();
    const group = findLargestGroup(game.grid);
    if (group.length >= MIN_GROUP_SIZE) {
      group.forEach(({ row, column }) => {
        ui.board
          .querySelector(`[data-row="${row}"][data-column="${column}"]`)
          ?.classList.add('is-hinted');
      });
      ui.hintStatus.textContent = t('game.groupHint');
      return;
    }

    const special = game.grid.flatMap((line, row) =>
      line.flatMap((block, column) => (block.special ? [{ row, column }] : [])),
    )[0];
    if (special) {
      ui.board
        .querySelector(`[data-row="${special.row}"][data-column="${special.column}"]`)
        ?.classList.add('is-hinted');
      ui.hintStatus.textContent = t('game.specialHint');
    }
  }

  function scheduleHint() {
    clearTimeout(hintTimer);
    if (!busy && !game.gameOver) {
      hintTimer = setTimeout(showHint, HINT_IDLE_DELAY);
    }
  }

  function showMoveFeedback(groupSize, points, multiplier, nextMultiplier) {
    ui.moveFeedback.classList.remove('is-visible', 'is-big');
    if (groupSize < 5) return;

    ui.moveFeedbackGroup.textContent = t('game.blocks', { count: groupSize });
    ui.moveFeedbackPoints.textContent = t('game.points', { points: points.toLocaleString(locale) });
    ui.moveFeedbackCombo.textContent = t('game.comboChange', {
      before: multiplier,
      after: nextMultiplier,
    });
    void ui.moveFeedback.offsetWidth;
    ui.moveFeedback.classList.add('is-visible');
    if (groupSize >= 7) ui.moveFeedback.classList.add('is-big');
    clearTimeout(moveFeedbackTimer);
    moveFeedbackTimer = setTimeout(() => {
      ui.moveFeedback.classList.remove('is-visible', 'is-big');
    }, 850);
  }

  // Réclame les missions terminées ; ces récompenses sont ajoutées à la partie et au Game Over.
  function claimCompletedMissions() {
    const permanent = claimCompletedMissionRewards().map((mission) => ({
      kind: 'mission',
      name: translateMission(mission, language, 'name'),
      reward: mission.reward,
    }));
    const rotating = claimCompletedRotatingMissionRewards().map((mission) => ({
      kind: 'mission',
      name: translateMission(mission, language, 'name'),
      reward: mission.tokens,
    }));
    return [...permanent, ...rotating];
  }

  function claimCompletedDailyChallenge() {
    const state = loadDailyChallenge();
    if (!state.completed || state.claimed) return [];
    if (!claimDailyChallengeReward().newlyClaimed) return [];
    return [
      {
        kind: 'daily',
        name: t('game.dailyRewardClaimed'),
        reward: DAILY_CHALLENGE_REWARD.tokens,
      },
    ];
  }

  function registerClaimedRewards(rewards, { notify }) {
    if (rewards.length === 0) return;
    runClaimedRewards.push(...rewards);
    if (!notify) return;
    achievementQueue.push(...rewards);
    if (!ui.achievementNotice.classList.contains('is-visible')) {
      showNextAchievementNotice();
    }
  }

  // Discret : seule la mission permanente non terminée la plus avancée est affichée.
  function renderMissionHud() {
    const next = getMissionEntries(loadMissionProgress())
      .filter((mission) => !mission.completed && mission.target > 0)
      .sort((a, b) => b.current / b.target - a.current / a.target)[0];
    ui.missionHud.hidden = !next;
    if (!next) return;
    ui.missionHudName.textContent = translateMission(next, language, 'name');
    ui.missionHudProgress.textContent =
      `${next.current.toLocaleString(locale)} / ${next.target.toLocaleString(locale)}`;
  }

  function showNextAchievementNotice() {
    const achievement = achievementQueue.shift();
    if (!achievement) return;

    const isMission = achievement.kind === 'mission';
    ui.achievementNoticeEyebrow.textContent = t(
      isMission ? 'game.missionCompleted' : 'game.achievementUnlocked',
    );
    ui.achievementNoticeName.textContent = isMission
      ? achievement.name
      : translateAchievement(achievement, language, 'name');
    ui.achievementNoticeReward.textContent = `+${achievement.reward} ${t('common.pulzeTokens')}`;
    ui.achievementNotice.setAttribute('aria-hidden', 'false');
    ui.achievementNotice.classList.remove('is-visible');
    void ui.achievementNotice.offsetWidth;
    ui.achievementNotice.classList.add('is-visible');
    clearTimeout(achievementNoticeTimer);
    achievementNoticeTimer = setTimeout(() => {
      ui.achievementNotice.classList.remove('is-visible');
      ui.achievementNotice.setAttribute('aria-hidden', 'true');
      showNextAchievementNotice();
    }, 2600);
  }

  function notifyAchievements(achievements) {
    if (achievements.length === 0) return;
    runAchievements.push(...achievements);
    achievementQueue.push(...achievements);
    if (!ui.achievementNotice.classList.contains('is-visible')) {
      showNextAchievementNotice();
    }
  }

  function recordAchievements(activity) {
    const result = recordAchievementActivity({
      ...activity,
      activityDateKey: activity.activityDateKey ?? getLocalDateKey(),
    });
    result.newlyUnlocked.forEach(({ id }) => {
      analytics.track('achievement_unlocked', { achievement_id: id });
    });
    if (result.newlyUnlocked.length > 0) {
      feedback.achievementUnlocked();
    }
    notifyAchievements(result.newlyUnlocked);
  }

  function explosionKindFor(specialTypesUsed, cellCount) {
    const special = specialTypesUsed[0];
    if (special === SPECIAL_TYPES.BOMB) return 'bomb';
    if (special === SPECIAL_TYPES.LINE_PULSE) return 'line';
    if (special === SPECIAL_TYPES.COLOR_PULSE) return 'color';
    return cellCount >= 7 ? 'group' : 'normal';
  }

  function emitParticles(group, multiplier, color = 'violet', kind = 'normal') {
    const boardRect = ui.board.getBoundingClientRect();
    const effectsRect = ui.effects.getBoundingClientRect();
    const effect = getCurrentEffect();
    if (isCosmeticExplosion(effect)) {
      playCosmeticExplosion(ui.effects, {
        effectId: effect,
        cells: group,
        boardRect,
        layerRect: effectsRect,
        kind,
      });
      return;
    }
    const centerColumn = group.reduce((sum, cell) => sum + cell.column + 0.5, 0) / group.length;
    const centerRow = group.reduce((sum, cell) => sum + cell.row + 0.5, 0) / group.length;
    const originX = boardRect.left - effectsRect.left + (centerColumn / GRID_SIZE) * boardRect.width;
    const originY = boardRect.top - effectsRect.top + (centerRow / GRID_SIZE) * boardRect.height;
    const particleCount = multiplier >= 4 ? 12 : 8;
    const radius = 19 + Math.min(multiplier, SCORING_CONFIG.maxMultiplier) * 5;
    const particles = [];

    for (let index = 0; index < particleCount; index += 1) {
      const particle = document.createElement('span');
      const angle = (Math.PI * 2 * index) / particleCount;
      const distance = radius + (index % 3) * 5;
      particle.className = `game-particle game-particle--${color}`;
      particle.style.left = `${originX}px`;
      particle.style.top = `${originY}px`;
      particle.style.setProperty('--particle-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--particle-y', `${Math.sin(angle) * distance}px`);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
      particles.push(particle);
      ui.effects.append(particle);
    }
    setTimeout(() => particles.forEach((particle) => particle.remove()), 600);
  }

  function finalizeGameOverChallengeActivity() {
    if (!game.gameOver || gameOverChallengeFinalized) return;
    gameOverChallengeFinalized = true;
    recordDailyRunWithAnalytics();
  }

  function formatRecordValue(kind, value) {
    return kind === 'combo' ? `×${value}` : value.toLocaleString(locale);
  }

  // Met à jour les records à chaque coup ; chaque record n'est annoncé qu'une fois par partie.
  function updateRunRecords() {
    const dailyRunIsCurrent = dailyMode && dailyRun.id === loadDailyChallenge().challenge.id;
    updateRecords({
      score: game.score,
      blocksCleared,
      dailyScore: dailyRunIsCurrent ? game.score : null,
    });
    const unannounced = getNewRecords(runRecordsStart, getRecordsSnapshot())
      .filter((record) => !announcedRecordKinds.has(record.kind));
    if (unannounced.length === 0) return;

    unannounced.forEach((record) => announcedRecordKinds.add(record.kind));
    showRecordNotice(unannounced[0]);
  }

  function showRecordNotice({ kind, previous, value }) {
    const isBest = kind === 'best';
    ui.recordNotice.classList.toggle('is-best', isBest);
    ui.recordNoticeLabel.textContent = t(`records.kind.${kind}`);
    ui.recordNoticePrevious.textContent = formatRecordValue(kind, previous);
    ui.recordNoticeCurrent.textContent = formatRecordValue(kind, value);
    restartAnimation(ui.recordNotice, 'is-visible');
    feedback.newRecord(isBest);
  }

  function renderGameOverRecords() {
    const brokenRecords = getNewRecords(runRecordsStart, getRecordsSnapshot());
    ui.gameOverRecords.hidden = brokenRecords.length === 0;
    ui.gameOverRecordsList.replaceChildren(...brokenRecords.map(({ kind, previous, value }) => {
      const item = document.createElement('li');
      item.textContent = t('records.gameOverItem', {
        label: t(`records.kind.${kind}`),
        previous: formatRecordValue(kind, previous),
        value: formatRecordValue(kind, value),
      });
      return item;
    }));
  }

  function showGameOver() {
    feedback.gameOver();
    clearHintPresentation();
    finalizeGameOverChallengeActivity();
    stopPlayClock();
    if (!runCompletionRecorded) {
      runCompletionRecorded = true;
      recordStatisticsUpdate({ add: { gamesCompleted: 1 } });
    }
    recordMissionActivityWithAnalytics({
      score: game.score,
      highScoreRuns: game.score >= 10000 ? 1 : 0,
    });
    registerClaimedRewards(
      [...claimCompletedMissions(), ...claimCompletedDailyChallenge()],
      { notify: false },
    );
    renderMissionHud();
    analytics.track('game_over', {
      score: game.score,
      best_score: bestScore,
      best_combo: bestCombo,
      blocks_cleared: blocksCleared,
      duration_ms: Math.max(0, Math.round(performance.now() - gameStartedAt)),
      new_best: newBest,
    });
    if (newBest) analytics.track('high_score_achieved', { score: game.score });
    ui.finalScore.textContent = game.score.toLocaleString(locale);
    ui.finalBest.textContent = bestScore.toLocaleString(locale);
    ui.finalCombo.textContent = `×${bestCombo}`;
    ui.finalBlocks.textContent = blocksCleared.toLocaleString(locale);
    ui.finalBestGap.textContent = newBest
      ? t('game.recordAbove', {
          points: (game.score - bestScoreAtRunStart).toLocaleString(locale),
        })
      : game.score === bestScoreAtRunStart
        ? t('game.recordTied')
        : t('game.pointsFromBest', {
            points: (bestScoreAtRunStart - game.score).toLocaleString(locale),
          });
    ui.newBest.hidden = !newBest;
    renderGameOverRecords();
    ui.runXp.textContent = t('game.runXp', { xp: runReward.earnedXp.toLocaleString(locale) });
    const progression = runReward.progression;
    const xpRequired = xpRequiredForLevel(progression.level);
    const xpProgress = Math.min(100, Math.round((progression.xp / xpRequired) * 100));
    ui.levelProgress.textContent =
      t('game.levelProgress', {
        level: progression.level,
        xp: progression.xp.toLocaleString(locale),
        total: xpRequired.toLocaleString(locale),
      });
    ui.progressBar.setAttribute('aria-valuemax', String(xpRequired));
    ui.progressBar.setAttribute('aria-valuenow', String(progression.xp));
    ui.progressBar.firstElementChild.style.width = `${xpProgress}%`;
    ui.nextReward.textContent =
      t('game.nextReward', {
        level: progression.level + 1,
        tokens: getLevelUpTokenReward(progression.level + 1),
      });
    ui.levelUp.hidden = runReward.levelsGained === 0;
    ui.gameOverAchievements.hidden = runAchievements.length === 0;
    ui.gameOverAchievementsList.textContent = runAchievements
      .map((achievement) =>
        `${translateAchievement(achievement, language, 'name')} · +${achievement.reward} ${t('common.tokens')}`,
      )
      .join('  /  ');
    if (runReward.levelsGained > 0) {
      ui.levelUpLevel.textContent = t('game.levelNumber', {
        level: runReward.progression.level,
      });
      ui.levelUpReward.textContent =
        t('game.levelUpTokens', {
          tokens: runReward.levelTokensEarned.toLocaleString(locale),
        });
    }
    const claimedTokens = runClaimedRewards.reduce((sum, reward) => sum + reward.reward, 0);
    ui.runTokens.textContent = t('game.runTokens', {
      tokens: (runReward.tokensEarned + claimedTokens).toLocaleString(locale),
    });
    ui.gameOverMissions.hidden = runClaimedRewards.length === 0;
    ui.gameOverMissionsList.textContent = runClaimedRewards
      .map((reward) => `${reward.name} · +${reward.reward} ${t('common.tokens')}`)
      .join('  /  ');
    ui.gameOver.classList.toggle('is-new-best', newBest);
    ui.announcement.textContent = newBest
      ? t('game.gameOverNewBest', { score: game.score.toLocaleString(locale) })
      : t('game.gameOverFinalScore', { score: game.score.toLocaleString(locale) });
    ui.continueTokenButton.disabled = dailyMode;
    ui.continueAdButton.disabled = dailyMode || rewardedAdService.continuationUsed;
    ui.continueStatus.textContent = dailyMode ? t('daily.noContinue') : '';
    ui.gameOver.showModal();
  }

  function resumeContinuedGame(grid) {
    game.grid = grid;
    game.gameOver = false;
    comboMultiplier = SCORING_CONFIG.startingMultiplier;
    runContinued = true;
    busy = false;
    ui.board.setAttribute('aria-busy', 'false');
    ui.gameOver.close();
    drawBoard();
    updateMultiplier();
    ui.announcement.textContent = t('game.selectGroupAnnouncement');
    startPlayClock();
    scheduleHint();
  }

  function setContinuePending(pending) {
    continueRequestPending = pending;
    ui.continueTokenButton.disabled = pending;
    ui.continueAdButton.disabled = pending || rewardedAdService.continuationUsed;
    ui.homeButton.disabled = pending;
    ui.replayButton.disabled = pending;
  }

  function payForContinue() {
    if (dailyMode || !game.gameOver || continueRequestPending || homeTransitionPending) return;
    setContinuePending(true);
    try {
      if (loadProgression().tokens < SHOP_PRICES.CONTINUE) {
        ui.continueStatus.textContent = t('shop.notEnoughTokens');
        return;
      }
      const grid = createContinuedBoard(game.grid);
      if (!spendTokens(SHOP_PRICES.CONTINUE)) {
        ui.continueStatus.textContent = t('shop.notEnoughTokens');
        return;
      }
      resumeContinuedGame(grid);
    } catch (error) {
      console.error('Unable to continue with PULZE TOKENS.', error);
      ui.continueStatus.textContent = t('game.continueSaveError');
    } finally {
      setContinuePending(false);
    }
  }

  async function requestContinue() {
    if (dailyMode || !game.gameOver || continueRequestPending || rewardedAdService.continuationUsed) return;
    setContinuePending(true);
    let result;
    try {
      result = await rewardedAdService.requestContinue();
      if (result === 'rewarded') {
        interstitialAdService.noteRewardedAdShown();
        resumeContinuedGame(createContinuedBoard(game.grid));
      } else if (result === 'not-rewarded') {
        interstitialAdService.noteRewardedAdShown();
      }
    } finally {
      setContinuePending(false);
    }
    const messages = {
      unavailable: t('game.adFailed'),
      'not-rewarded': t('game.rewardNotCompleted'),
      rewarded: '',
      'already-used': t('game.continueAlreadyUsed'),
      'in-progress': t('game.adInProgress'),
      error: t('game.adFailed'),
    };

    ui.continueStatus.textContent = messages[result];
    clearTimeout(continueMessageTimer);
    continueMessageTimer = setTimeout(() => {
      ui.continueStatus.textContent = '';
    }, 2400);
  }

  function returnHome(allowActiveGame = false) {
    if (homeTransitionPending || continueRequestPending || (!game.gameOver && !allowActiveGame)) return;
    homeTransitionPending = true;
    finalizeGameOverChallengeActivity();
    stopPlayClock();
    ui.homeButton.disabled = true;
    ui.replayButton.disabled = true;
    ui.continueTokenButton.disabled = true;
    ui.continueAdButton.disabled = true;
    if (game.gameOver) interstitialAdService.noteGameCompleted();
    clearTimeout(gainTimer);
    clearTimeout(messageTimer);
    clearTimeout(bigComboTimer);
    clearTimeout(specialNoticeTimer);
    clearTimeout(continueMessageTimer);
    clearTimeout(achievementNoticeTimer);
    clearTimeout(moveFeedbackTimer);
    clearHintPresentation();
    achievementQueue = [];
    ui.achievementNotice.classList.remove('is-visible');
    ui.achievementNotice.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(scoreAnimationFrame);
    if (ui.gameOver.open) ui.gameOver.close();
    onHome();
  }

  function awardRunProgression() {
    const currentProgression = loadProgression();
    const earnedXp = calculateRunXp({
      score: game.score,
      blocksCleared,
      bestCombo,
    });
    const result = {
      ...applyXpToProgression(currentProgression, earnedXp - runXpAwarded),
      earnedXp: earnedXp - runXpAwarded,
    };
    runXpAwarded = earnedXp;

    // Calculate tokens earned from this run based on performance
    const gameDurationMs = Math.max(0, Math.floor(performance.now() - gameStartTime));
    const runTokensForThisGame = calculateRunTokenReward(
      game.score,
      newBest, // isNewRecord
      bestCombo,
      gameDurationMs,
    );

    // Award tokens for run performance (only once per game)
    if (runTokensAwarded === 0 && runTokensForThisGame > 0) {
      awardTokens(
        runTokensForThisGame,
        TOKEN_REWARD_SOURCES.LEVEL, // Using LEVEL source as it's a game completion reward
        `run-${Date.now()}`, // Unique ID for this run
      );
      runTokensAwarded = runTokensForThisGame;
    }

    // Award tokens for level-ups with new tier system
    let levelTokensEarned = 0;
    for (
      let level = currentProgression.level + 1;
      level <= result.progression.level;
      level += 1
    ) {
      const levelTokens = getLevelUpTokenReward(level);
      awardTokens(
        levelTokens,
        TOKEN_REWARD_SOURCES.LEVEL,
        `level-${level}`,
      );
      levelTokensEarned += levelTokens;
    }

    const afterRewards = loadProgression();
    const progression = saveProgression(
      {
        ...result.progression,
        tokens: afterRewards.tokens,
        tokenClaims: afterRewards.tokenClaims,
      },
    );
    const tokensEarned = afterRewards.tokens - currentProgression.tokens;
    runReward = {
      ...result,
      tokensEarned,
      levelTokensEarned,
      runTokensEarned: tokensEarned - levelTokensEarned,
      progression,
    };
    analytics.track('progression_updated', {
      level: progression.level,
      xp: progression.xp,
      xp_to_next_level: xpRequiredForLevel(progression.level),
      xp_earned: result.earnedXp,
      levels_gained: result.levelsGained,
    });
    if (result.levelsGained > 0) {
      analytics.track('level_up', {
        level: progression.level,
        levels_gained: result.levelsGained,
      });
      feedback.levelUp();
    }
  }

  async function completeMove(
    clearedCells,
    multiplier,
    points,
    comboMessage,
    rewardType,
    specialsDestroyed = 0,
    particleColor = 'violet',
    specialTypesUsed = [],
  ) {
    const projectedScore = game.score + points;
    const result = collapseAndRefill(
      game.grid,
      clearedCells,
      game.nextId,
      Math.random,
      projectedScore,
    );
    const previousScore = game.score;
    const nextMultiplier = advanceMultiplier(
      multiplier,
      clearedCells.length,
      projectedScore,
    );
    let rewardedBlock = null;

    if (rewardType) {
      rewardedBlock = placeSpecialReward(result.grid, result.falls, rewardType, clearedCells);
    }

    game.grid = result.grid;
    game.nextId = result.nextId;
    game.score += points;
    blocksCleared += clearedCells.length;
    bestCombo = Math.max(bestCombo, nextMultiplier);
    if (nextMultiplier >= 2) runComboMoves += 1;
    if (specialsDestroyed === 0) runLargestGroup = Math.max(runLargestGroup, clearedCells.length);
    runMoves += 1;
    runSpecialsUsed += specialsDestroyed;
    if (game.score > bestScore) newBest = true;
    game.gameOver = isGameOver(game.grid);
    if (dailyMode && dailyRun.constraint.type === 'moves' && runMoves >= dailyRun.constraint.limit) {
      game.gameOver = true;
    }
    recordMissionActivityWithAnalytics({
      blocksDestroyed: clearedCells.length,
      score: game.score,
      scoreEarned: points,
      combo: nextMultiplier,
      specialBlocksDestroyed: specialsDestroyed,
      combosCompleted: nextMultiplier >= 2 ? 1 : 0,
      runBlocksDestroyed: blocksCleared,
      runCombosCompleted: runComboMoves,
      largestGroup: runLargestGroup,
      noBoosterRunScore: runBoosterUsed ? 0 : game.score,
    });
    registerClaimedRewards(claimCompletedMissions(), { notify: true });
    renderMissionHud();

    recordAchievements({
      blocksDestroyed: clearedCells.length,
      score: game.score,
      combo: nextMultiplier,
      specialBlocksUsed: specialsDestroyed,
      specialTypesUsed,
    });
    recordStatisticsUpdate({
      add: {
        totalScore: points,
        blocksDestroyed: clearedCells.length,
        combosTotal: nextMultiplier >= 2 ? 1 : 0,
      },
      max: {
        bestCombo: nextMultiplier,
        largestGroup: specialsDestroyed === 0 ? clearedCells.length : 0,
      },
    });
    updateRunRecords();
    
    // Audio and haptic feedback for destruction
    if (clearedCells.length >= 5) {
      feedback.smallGroupDestroyed();
    } else {
      feedback.smallGroupDestroyed();
    }
    
    comboMultiplier = nextMultiplier;
    bestScore = saveBestScore(Math.max(bestScore, game.score));
    animateScore(previousScore, points);
    updateMultiplier();
    updateDailyHud();
    ui.bestScore.textContent = bestScore.toLocaleString(locale);
    showComboMessage(comboMessage);
    showMoveFeedback(clearedCells.length, points, multiplier, nextMultiplier);
    emitParticles(clearedCells, multiplier, particleColor, explosionKindFor(specialTypesUsed, clearedCells.length));
    drawBoard(result.falls);
    const rewardMessage = rewardedBlock
      ? t('game.specialRewardSentence', {
          name: specialName(rewardedBlock.special),
        })
      : '';
    ui.announcement.textContent = t('game.moveAnnouncement', {
      points: points.toLocaleString(locale),
      multiplier,
      score: game.score.toLocaleString(locale),
      reward: rewardMessage,
    });
    if (rewardedBlock) {
      showSpecialNotice(t('game.specialObtained', {
        name: specialName(rewardedBlock.special),
      }));
    }

    await wait(FALL_DURATION);
    ui.board.setAttribute('aria-busy', 'false');

    if (game.gameOver) {
      awardRunProgression();
      recordAchievements({ currentLevel: runReward.progression.level });
      showGameOver();
      return;
    }

    busy = false;
    drawBoard();
    scheduleHint();
  }

  async function activateSpecial(row, column, button, purchasedType = null) {
    const block = game.grid[row][column];
    const specialType = purchasedType ?? block.special;
    analytics.track('special_block_used', { special_type: specialType });
    const affectedCells = getSpecialAffectedCells(game.grid, row, column, specialType);
    const usageMetric = SPECIAL_USAGE_METRICS[specialType];
    if (usageMetric) recordMissionActivityWithAnalytics({ [usageMetric]: 1 });
    const statisticField = SPECIAL_STATISTIC_FIELDS[specialType];
    if (statisticField) recordStatisticsUpdate({ add: { [statisticField]: 1 } });
    const multiplier = comboMultiplier;
    const points = calculateMoveScore(affectedCells.length, multiplier);
    const comboMessage = getComboMessage(affectedCells.length, multiplier);

    busy = true;
    
    // Special block audio and haptics
    if (specialType === SPECIAL_TYPES.BOMB) {
      feedback.bombUsed();
    } else if (specialType === SPECIAL_TYPES.LINE_PULSE) {
      feedback.linePulseUsed();
    } else if (specialType === SPECIAL_TYPES.COLOR_PULSE) {
      feedback.colorPulseUsed();
    } else {
      audioManager.playCue('specialBlock');
    }
    
    ui.board.setAttribute('aria-busy', 'true');
    const colorLabel = t(`color.${block.color}`);
    const effectDescription =
      specialType === SPECIAL_TYPES.COLOR_PULSE
        ? t('game.colorBlocks', { color: colorLabel.toLocaleUpperCase(locale) })
        : specialDescription(specialType).toLocaleUpperCase(locale);
    showSpecialNotice(
      `${specialName(specialType)} · ${effectDescription}`,
    );
    button.classList.add('is-special-activating');
    affectedCells.forEach(({ row: targetRow, column: targetColumn }) => {
      ui.board
        .querySelector(`[data-row="${targetRow}"][data-column="${targetColumn}"]`)
        ?.classList.add('is-special-target', `special-target--${specialType}`);
    });
    ui.announcement.textContent = t('game.specialActivated', {
      name: specialName(specialType),
      description: specialDescription(specialType),
      count: affectedCells.length,
    });
    if (specialType === SPECIAL_TYPES.BOMB) {
      await wait(90);
      button.classList.add('is-exploding');
      await wait(70);
    } else {
      await wait(100);
    }

    affectedCells.forEach(({ row: targetRow, column: targetColumn }) => {
      ui.board
        .querySelector(`[data-row="${targetRow}"][data-column="${targetColumn}"]`)
        ?.classList.add('is-clearing');
    });
    await wait(POP_DURATION);
    await completeMove(
      affectedCells,
      multiplier,
      points,
      comboMessage,
      null,
      1,
      block.color,
      [specialType],
    );
  }

  function restart() {
    if (continueRequestPending || homeTransitionPending) return;
    finalizeGameOverChallengeActivity();
    stopPlayClock();
    if (ui.gameOver.open) ui.gameOver.close();
    clearTimeout(gainTimer);
    clearTimeout(messageTimer);
    clearTimeout(bigComboTimer);
    clearTimeout(specialNoticeTimer);
    clearTimeout(continueMessageTimer);
    clearTimeout(moveFeedbackTimer);
    clearTimeout(achievementNoticeTimer);
    clearHintPresentation();
    achievementQueue = [];
    ui.achievementNotice.classList.remove('is-visible');
    ui.achievementNotice.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(scoreAnimationFrame);
    ui.effects.replaceChildren();
    game = createGame();
    rewardedAdService.beginGame();
    gameStartedAt = performance.now();
    gameStartTime = performance.now();
    comboMultiplier = SCORING_CONFIG.startingMultiplier;
    bestCombo = SCORING_CONFIG.startingMultiplier;
    bestScoreAtRunStart = bestScore;
    blocksCleared = 0;
    invalidSelectionCount = 0;
    newBest = false;
    runRecordsStart = getRecordsSnapshot();
    announcedRecordKinds.clear();
    ui.recordNotice.classList.remove('is-visible');
    runReward = { earnedXp: 0, levelsGained: 0, tokensEarned: 0, levelTokensEarned: 0 };
    runXpAwarded = 0;
    runTokensAwarded = 0;
    runAchievements = [];
    runClaimedRewards = [];
    runComboMoves = 0;
    runBoosterUsed = false;
    runLargestGroup = 0;
    runContinued = false;
    gameOverChallengeFinalized = false;
    runCompletionRecorded = false;
    runMoves = 0;
    runBoostersUsed = 0;
    runSpecialsUsed = 0;
    dailyRun = dailyMode ? loadDailyChallenge().challenge : null;
    boardHasEntered = false;
    busy = false;
    boosterHUD.reset();
    setScore();
    renderMissionHud();
    ui.bestScore.textContent = bestScore.toLocaleString(locale);
    ui.scoreGain.classList.remove('is-visible');
    ui.comboFeedback.className = 'combo-feedback';
    ui.moveFeedback.classList.remove('is-visible', 'is-big');
    ui.specialNotice.classList.remove('is-visible');
    ui.continueStatus.textContent = '';
    ui.continueTokenButton.disabled = false;
    ui.continueAdButton.disabled = false;
    ui.homeButton.disabled = false;
    ui.replayButton.disabled = false;
    ui.screen.classList.remove('is-big-combo');
    ui.gameOver.classList.remove('is-new-best');
    updateMultiplier();
    updateDailyHud();
    drawBoard();
    recordGameStart();
    startPlayClock();
    ui.announcement.textContent = t('game.newGameAnnouncement');
    ui.board.querySelector('.game-cell')?.focus();
    scheduleHint();
  }

  async function selectBlock(row, column, button) {
    if (busy || game.gameOver || pauseManager.isPaused) return;
    clearHintPresentation();
    feedback.blockSelected();

    if (boosterHUD.selected) {
      const boosterId = boosterHUD.selected;
      const specialType = boosterId.replaceAll('_', '-');
      try {
        boosterHUD.consume(boosterId);
      } catch (error) {
        console.error('Unable to use PULZE booster:', error);
        ui.announcement.textContent = t('game.boosterError');
        boosterHUD.reset();
        return;
      }
      runBoosterUsed = true;
      runBoostersUsed += 1;
      updateDailyHud();
      recordMissionActivityWithAnalytics({ boostersUsed: 1 });
      recordStatisticsUpdate({ add: { boostersUsed: 1 } });
      await activateSpecial(row, column, button, specialType);
      return;
    }

    if (game.grid[row][column].special) {
      invalidSelectionCount = 0;
      await activateSpecial(row, column, button);
      return;
    }

    const group = findConnectedGroup(game.grid, row, column);
    if (group.length < MIN_GROUP_SIZE) {
      invalidSelectionCount += 1;
      button.classList.remove('is-invalid');
      void button.offsetWidth;
      button.classList.add('is-invalid');
      ui.announcement.textContent = t('game.invalidGroupAnnouncement');
      if (invalidSelectionCount >= INVALID_SELECTIONS_FOR_HINT) {
        invalidSelectionCount = 0;
        showHint();
      } else {
        scheduleHint();
      }
      return;
    }

    invalidSelectionCount = 0;
    const moveMultiplier = comboMultiplier;
    const points = calculateMoveScore(group.length, moveMultiplier);
    const comboMessage = getComboMessage(group.length, moveMultiplier);
    const hasExistingSpecial = game.grid.some((line) =>
      line.some((block) => Boolean(block.special)),
    );
    const rewardType = getSpecialReward(
      group.length,
      moveMultiplier,
      hasExistingSpecial,
      game.score,
    );
    busy = true;
    ui.board.setAttribute('aria-busy', 'true');
    group.forEach(({ row: selectedRow, column: selectedColumn }) => {
      ui.board.querySelector(
        `[data-row="${selectedRow}"][data-column="${selectedColumn}"]`,
      )?.classList.add('is-selected');
    });
    await wait(40);

    group.forEach(({ row: selectedRow, column: selectedColumn }) => {
      ui.board.querySelector(
        `[data-row="${selectedRow}"][data-column="${selectedColumn}"]`,
      )?.classList.add('is-clearing');
    });
    await wait(POP_DURATION);
    await completeMove(
      group,
      moveMultiplier,
      points,
      comboMessage,
      rewardType,
      0,
      game.grid[group[0].row][group[0].column].color,
    );
  }

  // Create pause manager
  const pauseManager = new PauseManager(
    () => {
      // Resume callback
      ui.board.classList.remove('is-paused');
      busy = false;
      startPlayClock();
    },
    async () => {
      await interstitialAdService.showAfterPauseActionIfEligible();
      await interstitialAdService.beginGame();
      ui.board.classList.remove('is-paused');
      restart();
    },
    async () => {
      await interstitialAdService.showAfterPauseActionIfEligible();
      returnHome(true);
    },
    preferences,
    feedback,
    audioManager,
    language,
    () => {
      // Settings change callback - save preferences
      savePreferences(preferences);
    },
  );

  boosterHUD.onSelect = (id) => {
    if (busy || game.gameOver || pauseManager.isPaused) return;
    if (isDailyBoosterLimitReached()) {
      ui.announcement.textContent = t('daily.boosterLimitReached');
      return;
    }
    if (id === 'reroll') {
      try {
        const grid = createContinuedBoard(game.grid);
        boosterHUD.consume(id);
        runBoostersUsed += 1;
        recordStatisticsUpdate({ add: { boostersUsed: 1 } });
        updateDailyHud();
        game.grid = grid;
        clearHintPresentation();
        drawBoard();
        scheduleHint();
        feedback.buttonTap();
      } catch (error) {
        console.error('Unable to use PULZE booster:', error);
        ui.announcement.textContent = t('game.boosterError');
      }
      return;
    }
    boosterHUD.select(id);
    ui.announcement.textContent = boosterHUD.selected ? t('game.boosterSelectTarget') : t('game.selectGroupAnnouncement');
    feedback.buttonTap();
  };

  ui.board.addEventListener('click', (event) => {
    const button = event.target.closest('.game-cell');
    if (!button || !ui.board.contains(button)) return;
    void selectBlock(Number(button.dataset.row), Number(button.dataset.column), button);
  });

  ui.board.addEventListener('animationend', (event) => {
    if (event.animationName !== 'block-enter') return;
    event.target.classList.remove('is-entering');
    event.target.style.removeProperty('--entry-delay');
  });

  ui.board.addEventListener('keydown', (event) => {
    const button = event.target.closest('.game-cell');
    if (!button) return;

    const directions = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;

    event.preventDefault();
    const row = Number(button.dataset.row) + direction[0];
    const column = Number(button.dataset.column) + direction[1];
    if (row >= 0 && row < GRID_SIZE && column >= 0 && column < GRID_SIZE) {
      ui.board.querySelector(`[data-row="${row}"][data-column="${column}"]`)?.focus();
    }
  });

  ui.replayButton.addEventListener('click', restart);
  ui.continueTokenButton.addEventListener('click', payForContinue);
  ui.continueAdButton.addEventListener('click', () => void requestContinue());
  ui.homeButton.addEventListener('click', () => returnHome());
  ui.gameOver.addEventListener('cancel', (event) => event.preventDefault());
  
  // Pause button
  ui.pauseButton.addEventListener('click', () => {
    if (busy || game.gameOver || pauseManager.isPaused) return;
    feedback.buttonTap();
    stopPlayClock();
    ui.board.classList.add('is-paused');
    busy = true;
    pauseManager.showPauseMenu(translate);
  });
  
  connectSoundControl(
    ui.soundButton,
    audioManager,
    preferences,
    onSoundChange(ui.soundButton),
  );

  rewardedAdService.beginGame();
  drawBoard();
  renderDailyHud();
  recordGameStart();
  startPlayClock();
  setScore();
  ui.announcement.textContent = t('game.selectGroupAnnouncement');
  ui.board.querySelector('.game-cell')?.focus();
  scheduleHint();
}
