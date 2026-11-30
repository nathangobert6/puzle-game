import { AudioManager } from '../audio/audio-manager.js';
import { loadPreferences, savePreferences } from '../storage/preferences.js';
import { loadBestScore } from '../storage/best-score.js';
import { loadProgression } from '../storage/progression.js';
import { loadMissionProgress, claimMissionReward } from '../storage/missions.js';
import {
  loadAchievementProgress,
  loadFeaturedAchievements,
  recordAchievementActivity,
} from '../storage/achievements.js';
import { ensureStatisticsSeeded, loadStatistics } from '../storage/statistics.js';
import { getRecordsSnapshot } from '../storage/records.js';
import {
  claimDailyChallengeReward,
  loadDailyChallenge,
} from '../storage/daily-challenge.js';
import { getLocalDateKey, DAILY_CHALLENGE_REWARD } from '../daily-challenge/daily-challenge.js';
import { RewardedAdService } from '../ads/rewarded-ad-service.js';
import { InterstitialAdService } from '../ads/interstitial-ad-service.js';
import { xpRequiredForLevel } from '../progression/progression.js';
import { renderMainMenu } from '../rendering/main-menu.js';
import { connectSoundControl } from '../ui/sound-control.js';
import { startGame } from '../gameplay/game-controller.js';
import { resetProgress } from '../storage/reset-progress.js';
import { Analytics } from '../analytics/analytics.js';
import {
  claimRotatingMissionReward,
  loadRotatingMissions,
} from '../storage/rotating-missions.js';
import { translate, translateChallenge } from '../i18n/translations.js';
import { createCapacitorAdMobProvider } from '../ads/capacitor-admob-provider.js';
import { createSafeStorage } from '../storage/safe-storage.js';
import { setupShopIntegration } from '../shop/shop-integration.js';
import { applyEquippedTheme } from '../ui/theme.js';
import {
  claimDailyBonus,
  getDailyBonusStatus,
  previewDailyBonus,
} from '../storage/daily-bonus.js';
import { isOnboardingComplete, showOnboarding } from '../onboarding/onboarding.js';

function showRewardCelebration({ title, name, reward, language }) {
  const overlay = document.createElement('div');
  overlay.className = 'mission-celebration';
  overlay.setAttribute('role', 'status');
  overlay.innerHTML = `
    <div class="mission-celebration__card">
      <span class="mission-celebration__burst" aria-hidden="true"></span>
      <strong class="mission-celebration__title"></strong>
      <span class="mission-celebration__name"></span>
      <span class="mission-celebration__reward"></span>
    </div>
  `;
  overlay.querySelector('.mission-celebration__title').textContent = title;
  overlay.querySelector('.mission-celebration__name').textContent = name;
  overlay.querySelector('.mission-celebration__reward').textContent = reward;
  document.body.append(overlay);
  setTimeout(() => overlay.classList.add('is-leaving'), 2200);
  setTimeout(() => overlay.remove(), 2700);
}

function showMissionCelebration({ name, tokens, language }) {
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  showRewardCelebration({
    title: translate(language, 'mission.completeBanner'),
    name,
    reward: translate(language, 'mission.rewardAdded', {
      tokens: Number(tokens).toLocaleString(locale),
    }),
    language,
  });
}

export function startApp(
  root,
  {
    analyticsProvider = null,
    rewardedAdProvider = null,
    interstitialAdProvider = null,
  } = {},
) {
  if (!root) throw new Error('Le conteneur de l’application PULZE est introuvable.');

  applyEquippedTheme(root.ownerDocument);
  ensureStatisticsSeeded();

  const analytics = new Analytics({ provider: analyticsProvider });
  analytics.track('app_started');
  analytics.startSession();
  const preferences = loadPreferences();
  const setDocumentLanguage = () => {
    const language = preferences.language;
    document.documentElement.lang = language;
    document.title = `PULZE — ${translate(language, 'brand.slogan')}`;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = translate(language, 'brand.description');
  };
  setDocumentLanguage();
  const audioManager = new AudioManager({
    enabled: preferences.soundEnabled,
    musicEnabled: preferences.musicEnabled,
  });
  const nativeAdProvider = createCapacitorAdMobProvider();
  const resolvedRewardedAdProvider = rewardedAdProvider ?? nativeAdProvider;
  const resolvedInterstitialAdProvider =
    interstitialAdProvider ?? nativeAdProvider;
  const rewardedAdService = new RewardedAdService(
    resolvedRewardedAdProvider,
    analytics,
  );
  const interstitialAdService = new InterstitialAdService(
    resolvedInterstitialAdProvider,
    analytics,
  );
  root.addEventListener('click', (event) => {
    if (audioManager.enabled || preferences.musicEnabled) {
      void audioManager.unlock();
    }
    const button = event.target.closest('button');
    if (!button || button.disabled || button.classList.contains('game-cell')) return;
    audioManager.playCue('button');
  });
  let activeScreen = 'home';
  let gameStartPending = false;
  let activeRotationDateKey;
  let dailyRefreshTimer;
  let countdownTimer;
  const showMenu = (initialScreen = 'home') => {
    activeScreen = initialScreen;
    const levelAtStartup = loadProgression().level;
    const achievementSync = recordAchievementActivity({
      currentLevel: levelAtStartup,
    });
    achievementSync.newlyUnlocked.forEach(({ id }) => {
      analytics.track('achievement_unlocked', { achievement_id: id });
    });
    const progression = loadProgression();
    const dailyChallenge = loadDailyChallenge();
    activeRotationDateKey = dailyChallenge.dateKey;
    const achievementProgress = loadAchievementProgress();
    const streakStorage = createSafeStorage();
    const dailyBonusStatus = getDailyBonusStatus(streakStorage);
    const dailyBonusPreview = previewDailyBonus(streakStorage);
    const menu = renderMainMenu(root, {
      soundEnabled: preferences.soundEnabled,
      musicEnabled: preferences.musicEnabled,
      vibrationEnabled: preferences.vibrationEnabled,
      language: preferences.language,
      bestScore: loadBestScore(),
      tokens: progression.tokens,
      level: progression.level,
      xp: progression.xp,
      xpToNextLevel: xpRequiredForLevel(progression.level),
      missionProgress: loadMissionProgress(),
      rotatingMissions: loadRotatingMissions(),
      achievementProgress,
      newlyUnlockedAchievements: achievementSync.newlyUnlocked,
      featuredAchievements: loadFeaturedAchievements(
        createSafeStorage(),
        achievementProgress,
      ),
      statistics: loadStatistics(),
      records: getRecordsSnapshot(),
      dailyChallenge,
      dailyBonus: {
        canClaim: dailyBonusStatus.canClaim,
        currentStreak: dailyBonusStatus.currentStreak,
        nextDay: dailyBonusPreview.dayInSequence,
        nextTokens: dailyBonusPreview.tokens,
      },
    });

    clearTimeout(dailyRefreshTimer);
    const now = new Date();
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    dailyRefreshTimer = setTimeout(() => {
      if (activeScreen === 'game') return;
      showMenu(activeScreen);
    }, nextDay.getTime() - now.getTime() + 50);
    clearInterval(countdownTimer);
    if (activeScreen === 'daily') {
      const updateCountdown = () => {
        const remaining = Math.max(
          0,
          new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
            Date.now(),
        );
        const totalSeconds = Math.ceil(remaining / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const countdown = root.querySelector('[data-next-challenge-countdown]');
        if (countdown) {
          countdown.textContent = translate(preferences.language, 'daily.nextIn', {
            time: [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':'),
          });
        }
      };
      updateCountdown();
      countdownTimer = setInterval(updateCountdown, 1000);
    }

    const updateSoundButtons = (enabled, activeButton) => {
      const buttons = new Set([...menu.soundButtons, activeButton].filter(Boolean));
      buttons.forEach((button) => {
        button.setAttribute('aria-pressed', String(enabled));
        button.setAttribute(
          'aria-label',
          translate(preferences.language, enabled ? 'settings.turnSoundOff' : 'settings.turnSoundOn'),
        );
        button.querySelector('.sound-toggle__icon').textContent = enabled ? '♫' : '♪';
        button.querySelector('.sound-toggle__label').textContent = enabled
          ? translate(preferences.language, 'settings.soundOn')
          : translate(preferences.language, 'settings.soundOff');
      });
      savePreferences(preferences);
    };

    const handleSoundChange = (button) => (enabled) =>
      updateSoundButtons(enabled, button);

    menu.soundButtons.forEach((button) => {
      connectSoundControl(button, audioManager, preferences, handleSoundChange(button));
    });

    menu.settingButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const setting = button.dataset.setting === 'music'
          ? 'musicEnabled'
          : 'vibrationEnabled';
        preferences[setting] = !preferences[setting];
        button.setAttribute('aria-pressed', String(preferences[setting]));
        button.setAttribute(
          'aria-label',
          translate(
            preferences.language,
            `${button.dataset.setting === 'music' ? 'settings.music' : 'settings.vibration'}${preferences[setting] ? 'On' : 'Off'}`,
          ),
        );
        button.querySelector('.settings-switch__state').textContent =
          translate(preferences.language, preferences[setting] ? 'settings.on' : 'settings.off');
        if (setting === 'musicEnabled') {
          audioManager.setMusicEnabled(preferences.musicEnabled);
        }
        savePreferences(preferences);
      });
    });
    menu.languageSelect.addEventListener('change', () => {
      preferences.language = menu.languageSelect.value;
      savePreferences(preferences);
      setDocumentLanguage();
      showMenu(activeScreen);
    });

    menu.destinationButtons.forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.menuDestination === 'daily') {
          showMenu('daily');
          return;
        }

        if (button.dataset.menuDestination === 'shop') {
          activeScreen = 'shop';
          setupShopIntegration(root, {
            language: preferences.language,
            onBack: () => {
              // Clean up shop screen
              const shopScreen = root.querySelector('.shop-screen');
              if (shopScreen) {
                shopScreen.remove();
              }
              
              showMenu('home');
            },
          });
          return;
        }

        activeScreen = button.dataset.menuDestination;
        menu.showScreen(activeScreen);
      });
    });
    menu.backButtons.forEach((button) => {
      button.addEventListener('click', () => {
        activeScreen = 'home';
        menu.showScreen('home');
      });
    });
    menu.missionClaimButtons.forEach((button) => {
      button.addEventListener('click', () => {
        try {
          const result = claimMissionReward(button.dataset.claimMission);
          if (result.newlyClaimed) {
            analytics.track('mission_claimed', {
              mission_id: button.dataset.claimMission,
            });
          }
        } catch (error) {
          console.error('Impossible de récupérer la récompense de mission.', error);
          button
            .closest('.mission-card')
            .querySelector('.mission-card__error').textContent =
            translate(preferences.language, 'error.reward');
          return;
        }

        audioManager.playCue('reward');
        showMenu('missions');
      });
    });
    menu.rotatingMissionClaimButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const { missionPeriod, claimRotatingMission } = button.dataset;
        const missionName =
          button.closest('.mission-card')?.querySelector('h2')?.textContent ?? '';
        try {
          const result = claimRotatingMissionReward(
            missionPeriod,
            claimRotatingMission,
          );
          if (result.newlyClaimed) {
            analytics.track('mission_claimed', {
              mission_id: claimRotatingMission,
            });
            showMissionCelebration({
              name: missionName,
              tokens: result.tokens,
              language: preferences.language,
            });
          }
        } catch (error) {
          console.error('Impossible de récupérer la récompense de mission rotative.', error);
          button
            .closest('.mission-card')
            .querySelector('.mission-card__error').textContent =
            translate(preferences.language, 'error.reward');
          return;
        }

        audioManager.playCue('reward');
        showMenu('missions');
      });
    });
    menu.streakClaimButton?.addEventListener('click', () => {
      try {
        const result = claimDailyBonus(createSafeStorage());
        if (result) {
          analytics.track('daily_bonus_claimed', {
            streak_day: result.dayInSequence,
            tokens: result.tokensAwarded,
          });
        }
      } catch (error) {
        console.error('Impossible de récupérer le bonus quotidien.', error);
        return;
      }

      audioManager.playCue('reward');
      showMenu(activeScreen);
    });
    menu.dailyClaimButton?.addEventListener('click', (event) => {
      const button = event.currentTarget;
      const challengeBeforeClaim = loadDailyChallenge();
      try {
        const result = claimDailyChallengeReward();
        if (result.newlyClaimed) {
          analytics.track('daily_challenge_claimed', {
            challenge_type: challengeBeforeClaim.challenge.type,
          });
          showRewardCelebration({
            title: translate(preferences.language, 'daily.claimedBanner'),
            name: translateChallenge(challengeBeforeClaim.challenge, preferences.language, 'title'),
            reward: translate(preferences.language, 'daily.rewardAdded', {
              tokens: DAILY_CHALLENGE_REWARD.tokens.toLocaleString(
                preferences.language === 'fr' ? 'fr-FR' : 'en-US',
              ),
            }),
            language: preferences.language,
          });
        }
      } catch (error) {
        console.error('Impossible de récupérer la récompense du challenge quotidien.', error);
        button
          .closest('.daily-challenge-card')
          .querySelector('.daily-challenge__error').textContent =
          translate(preferences.language, 'error.reward');
        return;
      }

      audioManager.playCue('reward');
      showMenu('daily');
    });
    menu.resetProgressButton.addEventListener('click', () => {
      menu.resetError.textContent = '';
      menu.resetDialog.showModal();
    });
    menu.cancelResetButton.addEventListener('click', () => {
      menu.resetDialog.close();
      menu.resetProgressButton.focus();
    });
    menu.confirmResetButton.addEventListener('click', () => {
      try {
        resetProgress();
      } catch (error) {
        console.error('Impossible de réinitialiser la progression PULZE.', error);
        menu.resetError.textContent = translate(preferences.language, 'error.reset');
        return;
      }

      menu.resetDialog.close();
      showMenu('home');
    });
    const launchGame = async (gameOptions) => {
      if (gameStartPending) return;
      gameStartPending = true;
      menu.playButton.disabled = true;
      if (menu.dailyPlayButton) menu.dailyPlayButton.disabled = true;
      try {
        await interstitialAdService.beginGame();
        activeScreen = 'game';
        startGame(
          root,
          audioManager,
          preferences,
          handleSoundChange,
          showMenu,
          rewardedAdService,
          analytics,
          interstitialAdService,
          gameOptions,
        );
      } finally {
        gameStartPending = false;
        menu.playButton.disabled = false;
        if (menu.dailyPlayButton) menu.dailyPlayButton.disabled = false;
      }
    };
    menu.playButton.addEventListener('click', () => launchGame({}));
    menu.dailyPlayButton?.addEventListener('click', () => launchGame({ daily: true }));

    if (initialScreen !== 'home') menu.showScreen(initialScreen);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      analytics.endSession();
      return;
    }
    analytics.startSession();
    if (
      document.visibilityState === 'visible' &&
      activeScreen !== 'game' &&
      getLocalDateKey() !== activeRotationDateKey
    ) {
      showMenu(activeScreen);
    }
  });
  window.addEventListener('pagehide', () => analytics.endSession());

  showMenu();

  const onboardingStorage = createSafeStorage();
  if (!isOnboardingComplete(onboardingStorage)) {
    showOnboarding(document, {
      language: preferences.language,
      storage: onboardingStorage,
    });
  }
}
