import { BRAND } from '../config/brand.js';
import {
  createInitialMissionProgress,
  getMissionEntries,
  getMissionSchedule,
} from '../missions/missions.js';
import { DAILY_CHALLENGE_REWARD } from '../daily-challenge/daily-challenge.js';
import {
  ACHIEVEMENT_CATEGORIES,
  createInitialAchievementProgress,
  getAchievementEntries,
} from '../achievements/achievements.js';
import {
  translate,
  translateAchievement,
  translateChallenge,
  translateMission,
  translateMissionTier,
} from '../i18n/translations.js';

function renderStreakCard(dailyBonus, t) {
  if (!dailyBonus) return '';
  const { canClaim, currentStreak, nextDay, nextTokens } = dailyBonus;
  return `
    <article class="streak-card${canClaim ? ' is-claimable' : ' is-claimed'}" aria-label="${t('streak.title', { days: currentStreak })}">
      <div class="streak-card__days" aria-hidden="true">
        ${Array.from({ length: 7 }, (_, index) => `<span class="streak-card__day${index < currentStreak ? ' is-done' : ''}${index === currentStreak - 1 ? ' is-current' : ''}"></span>`).join('')}
      </div>
      <strong class="streak-card__title">${t('streak.title', { days: currentStreak })}</strong>
      ${canClaim
        ? `<button class="streak-card__claim" type="button" data-claim-daily-bonus>${t('streak.claim', { day: nextDay, tokens: nextTokens })}</button>`
        : `<p class="streak-card__claimed">${t('streak.claimed')}</p>`}
    </article>
  `;
}

function localizedUnit(unit, language) {
  return translate(language, `unit.${unit}`);
}

function formatDateKey(dateKey, locale) {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${dateKey}T12:00:00`));
}

function renderRotatingMissionCards(period, missionSet, language) {
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const t = (key, values) => translate(language, key, values);
  return missionSet.missions
    .map((mission) => {
      const progressText =
        mission.metric === 'highestCombo'
          ? `x${mission.current} / x${mission.target}`
          : `${mission.current.toLocaleString(locale)} / ${mission.target.toLocaleString(locale)}`;
      const goalText =
        mission.metric === 'highestCombo'
          ? t('common.goal', { value: `x${mission.target}` })
          : t('common.goal', {
              value: `${mission.target.toLocaleString(locale)} ${localizedUnit(mission.unit, language)}`,
            });
      const progressPercent = Math.min(100, Math.round((mission.current / mission.target) * 100));
      const cardClasses = ['mission-card', `is-${mission.difficulty}`, mission.completed ? 'is-completed' : '']
        .filter(Boolean)
        .join(' ');
      const statusBadge = mission.completed
        ? `<span class="mission-card__status is-complete">${t('mission.completeBanner')}</span>`
        : `<span class="mission-card__status">${translateMissionTier(mission, language)}</span>`;
      const rewardControl = mission.completed
        ? `<button class="mission-claim-button" type="button" data-claim-rotating-mission="${mission.id}" data-mission-period="${period}">${t('common.claimReward')}</button>`
        : '';

      return `
        <article class="${cardClasses}" data-mission-id="${mission.id}" data-mission-difficulty="${mission.difficulty}">
          <div class="mission-card__top">
            <div>
              <span class="mission-card__tier">${translateMissionTier(mission, language)}</span>
              <h2>${translateMission(mission, language, 'name')}</h2>
              <p>${translateMission(mission, language, 'description')}</p>
            </div>
            ${statusBadge}
          </div>
          <div class="mission-card__progress-copy">
            <span>${t('mission.progress')}</span>
            <strong>${progressText}</strong>
            <small>${goalText}</small>
          </div>
          <div
            class="mission-card__progress"
            role="progressbar"
            aria-label="${translateMission(mission, language, 'name')}"
            aria-valuemin="0"
            aria-valuemax="${mission.target}"
            aria-valuenow="${Math.min(mission.current, mission.target)}"
          ><span style="width: ${progressPercent}%"></span></div>
          <div class="mission-card__bottom">
            <div class="mission-card__reward">
              <span>${t('common.reward')}</span>
              <strong>+${mission.tokens} PULZE TOKENS</strong>
            </div>
            ${rewardControl}
          </div>
          <p class="mission-card__error" role="status" aria-live="polite"></p>
        </article>
      `;
    })
    .join('');
}

function renderLegacyMissionRewards(missionProgress, language) {
  const t = (key) => translate(language, key);
  const ready = getMissionEntries(missionProgress).filter(
    ({ completed, claimed }) => completed && !claimed,
  );
  if (ready.length === 0) return '';

  return `
    <section class="rotating-mission-section legacy-mission-rewards">
      <div class="rotating-mission-section__heading">
        <h2>${t('mission.previousRewards')}</h2><span>${t('mission.previousRewardsNote')}</span>
      </div>
      <div class="mission-list">
        ${ready
          .map(
            (mission) => `
              <article class="mission-card is-completed" data-mission-id="${mission.id}">
                <div class="mission-card__top">
                  <div><h2>${translateMission(mission, language, 'name')}</h2><p>${translateMission(mission, language, 'description')}</p></div>
                  <span class="mission-card__status">${t('common.complete')}</span>
                </div>
                <div class="mission-card__bottom">
                  <div class="mission-card__reward"><span>${t('common.legacyReward')}</span><strong>+${mission.reward} ${t('common.tokens')}</strong></div>
                  <button class="mission-claim-button" type="button" data-claim-mission="${mission.id}">${t('common.claimReward')}</button>
                </div>
                <p class="mission-card__error" role="status" aria-live="polite"></p>
              </article>
            `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderActiveObjective(dailyChallenge, rotatingMissions, language) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const missions = rotatingMissions.daily.missions;
  const completedMission = missions.find(({ completed }) => completed);

  if (dailyChallenge && !dailyChallenge.claimed && dailyChallenge.completed) {
    const { challenge, completed, progress } = dailyChallenge;
    const progressText =
      challenge.metric === 'multiplier'
        ? `x${progress} / x${challenge.target}`
        : `${progress.toLocaleString(locale)} / ${challenge.target.toLocaleString(locale)}`;
    const progressPercent = Math.round((progress / challenge.target) * 100);
    const status = completed ? t('menu.rewardReady') : '';

    return `
      <button class="active-objective" type="button" data-menu-destination="daily">
        <span class="active-objective__eyebrow">${t('menu.dailyObjective')}</span>
        <span class="active-objective__main">
          <strong>${translateChallenge(challenge, language, 'title')}</strong>
          <small>${progressText} ${localizedUnit(challenge.unit, language)}${status}</small>
        </span>
        <span class="active-objective__progress" aria-hidden="true"><span style="width: ${progressPercent}%"></span></span>
        <span class="active-objective__arrow" aria-hidden="true">↗</span>
      </button>
    `;
  }

  const isDailyChallengeActive =
    dailyChallenge && !dailyChallenge.claimed && !dailyChallenge.completed;
  const mission =
    completedMission ??
    (isDailyChallengeActive
      ? {
          ...dailyChallenge.challenge,
          current: dailyChallenge.progress,
          claimed: false,
          completed: false,
        }
      : missions[0]);
  if (!mission) return '';
  const isChallenge = !completedMission && isDailyChallengeActive;

  const progressText =
    mission.metric === 'highestCombo' || mission.metric === 'multiplier'
      ? `x${mission.current} / x${mission.target}`
      : `${mission.current.toLocaleString(locale)} / ${mission.target.toLocaleString(locale)}`;
  const progressPercent = Math.round((mission.current / mission.target) * 100);
  const status = mission.completed ? t('menu.rewardReady') : '';
  const destination = completedMission || !isDailyChallengeActive ? 'missions' : 'daily';

  return `
    <button class="active-objective" type="button" data-menu-destination="${destination}">
      <span class="active-objective__eyebrow">${destination === 'missions' ? t('menu.dailyMission') : t('menu.dailyObjective')}</span>
      <span class="active-objective__main">
        <strong>${isChallenge
          ? translateChallenge(mission, language, 'title')
          : translateMission(mission, language, 'name')}</strong>
        <small>${progressText} ${localizedUnit(mission.unit, language)}${status}</small>
      </span>
      <span class="active-objective__progress" aria-hidden="true"><span style="width: ${progressPercent}%"></span></span>
      <span class="active-objective__arrow" aria-hidden="true">↗</span>
    </button>
  `;
}

function renderAchievementCard(achievement, language, featured = false) {
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const t = (key, values) => translate(language, key, values);
  const progressText =
    achievement.metric === 'highestCombo'
      ? `x${achievement.current} / x${achievement.target}`
      : `${achievement.current.toLocaleString(locale)} / ${achievement.target.toLocaleString(locale)}`;
  const goalText =
    achievement.metric === 'highestCombo'
      ? t('common.goal', { value: `x${achievement.target}` })
      : t('common.goal', {
          value: `${achievement.target.toLocaleString(locale)} ${localizedUnit(achievement.unit, language)}`,
        });
  const progressPercent = Math.round(
    (achievement.current / achievement.target) * 100,
  );
  const cardClasses = [
    'mission-card',
    'achievement-card',
    featured ? 'achievement-card--featured' : '',
    achievement.unlocked ? 'is-completed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `
    <article class="${cardClasses}" data-achievement-id="${achievement.id}">
      <div class="mission-card__top">
        <div>
          <h2>${translateAchievement(achievement, language, 'name')}</h2>
          <p>${translateAchievement(achievement, language, 'description')}</p>
        </div>
        <span class="mission-card__status">${achievement.unlocked ? t('common.unlocked') : t('common.locked')}</span>
      </div>
      <div class="mission-card__progress-copy">
        <strong>${progressText}</strong>
        <span>${goalText}</span>
      </div>
      <div
        class="mission-card__progress"
        role="progressbar"
        aria-label="${translateAchievement(achievement, language, 'name')}"
        aria-valuemin="0"
        aria-valuemax="${achievement.target}"
        aria-valuenow="${achievement.current}"
      ><span style="width: ${progressPercent}%"></span></div>
      <div class="mission-card__bottom">
        <div class="mission-card__reward">
          <span>${t('common.reward')}</span>
          <strong>${achievement.reward} ${t('common.tokens')}</strong>
        </div>
      </div>
    </article>
  `;
}

function renderAchievementCards(achievementProgress, featuredAchievements, language) {
  const t = (key, values) => translate(language, key, values);
  const achievements = getAchievementEntries(achievementProgress);
  const unlocked = achievements.filter(({ unlocked: isUnlocked }) => isUnlocked).length;
  const featured = featuredAchievements
    .map((achievement) => renderAchievementCard(achievement, language, true))
    .join('');
  const categories = ACHIEVEMENT_CATEGORIES.map((category) => {
    const entries = achievements.filter((achievement) => achievement.category === category);
    if (entries.length === 0) return '';
    return `
      <section class="achievement-category" aria-label="${t('achievement.category', { category: t(`category.${category}`) })}">
        <h2 class="achievement-category__title">${t(`category.${category}`)}</h2>
        <div class="mission-list">
          ${entries.map((achievement) => renderAchievementCard(achievement, language)).join('')}
        </div>
      </section>
    `;
  }).join('');

  return `
    <p class="achievement-unlock-count">${t('achievement.count', { unlocked, total: achievements.length })}</p>
    ${featured ? `<section class="achievement-featured"><h2>${t('achievement.featured')}</h2><div class="mission-list">${featured}</div></section>` : ''}
    ${categories}
  `;
}

function formatStatisticDuration(milliseconds, t) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return t('statistics.duration.hoursMinutes', { hours: String(hours), minutes: String(minutes) });
  }
  if (minutes > 0) {
    return t('statistics.duration.minutesSeconds', { minutes: String(minutes), seconds: String(seconds) });
  }
  return t('statistics.duration.seconds', { seconds: String(seconds) });
}

function renderStatisticsSection(title, cards, sectionIndex) {
  return `
    <section class="statistics-section" style="--section-delay: ${sectionIndex * 70}ms" aria-label="${title}">
      <h2 class="statistics-section__title">${title}</h2>
      <div class="statistics-section__grid">
        ${cards
          .map(
            ([label, value, highlight], cardIndex) => `
              <article class="statistics-card${highlight ? ' statistics-card--highlight' : ''}" style="--card-delay: ${cardIndex * 45}ms">
                <span class="statistics-card__label">${label}</span>
                <strong class="statistics-card__value">${value}</strong>
              </article>
            `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderStatisticsPage(statistics, language, records) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const format = (value) => value.toLocaleString(locale);
  const duration = (milliseconds) => formatStatisticDuration(milliseconds, t);
  const sections = [
    [t('records.section.title'), [
      [t('records.kind.best'), format(records.best), true],
      [t('records.kind.day'), format(records.day)],
      [t('records.kind.week'), format(records.week)],
      [t('records.kind.combo'), records.combo ? `×${records.combo}` : '—'],
      [t('records.kind.group'), format(records.group)],
      [t('records.kind.blocks'), format(records.blocks)],
      [t('records.kind.daily'), format(records.daily)],
      [t('records.kind.streak'), format(records.streak)],
    ]],
    [t('statistics.section.scores'), [
      [t('statistics.bestScore'), format(statistics.bestScore), true],
      [t('statistics.averageScore'), format(statistics.averageScore)],
    ]],
    [t('statistics.section.games'), [
      [t('statistics.gamesStarted'), format(statistics.gamesStarted)],
      [t('statistics.gamesCompleted'), format(statistics.gamesCompleted)],
      [t('statistics.playTime'), duration(statistics.playTimeMs)],
      [t('statistics.averageRunDuration'), duration(statistics.averageRunDurationMs)],
    ]],
    [t('statistics.section.combos'), [
      [t('statistics.bestCombo'), statistics.bestCombo ? `x${statistics.bestCombo}` : '—', true],
      [t('statistics.combosTotal'), format(statistics.combosTotal)],
    ]],
    [t('statistics.section.blocks'), [
      [t('statistics.blocksDestroyed'), format(statistics.blocksDestroyed)],
      [t('statistics.largestGroup'), format(statistics.largestGroup)],
    ]],
    [t('statistics.section.specials'), [
      [t('statistics.bombsUsed'), format(statistics.bombsUsed)],
      [t('statistics.linePulsesUsed'), format(statistics.linePulsesUsed)],
      [t('statistics.colorPulsesUsed'), format(statistics.colorPulsesUsed)],
    ]],
    [t('statistics.section.progression'), [
      [t('statistics.currentLevel'), format(statistics.currentLevel)],
      [t('statistics.xp'), format(statistics.xp)],
      [t('statistics.totalTokens'), format(statistics.totalTokensEarned)],
    ]],
    [t('statistics.section.daily'), [
      [t('statistics.dailyCompleted'), format(statistics.dailyCompleted)],
      [t('statistics.dailyBestScore'), format(statistics.dailyBestScore)],
      [t('statistics.currentStreak'), format(statistics.dailyStreak)],
      [t('statistics.bestStreak'), format(statistics.bestDailyStreak)],
    ]],
  ];

  return sections
    .map(([title, cards], sectionIndex) => renderStatisticsSection(title, cards, sectionIndex))
    .join('');
}

function renderDailyChallengeConstraint(constraint, language) {
  if (!constraint) return '';
  const t = (key, values) => translate(language, key, values);
  let label;
  if (constraint.type === 'moves') {
    label = t('daily.constraintMoves', { count: constraint.limit });
  } else if (constraint.limit === 0) {
    label = t('daily.constraintNoBoosters');
  } else {
    label = t('daily.constraintBoosters', { count: constraint.limit });
  }
  return `<span class="daily-challenge__constraint">${label}</span>`;
}

function renderDailyChallenge(dailyChallenge, language) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const { challenge, claimed, completed, progress, todayBestScore, bestScore, streak } =
    dailyChallenge;
  const progressText =
    challenge.metric === 'multiplier'
      ? `x${progress} / x${challenge.target}`
      : `${progress.toLocaleString(locale)} / ${challenge.target.toLocaleString(locale)}`;
  const progressPercent = Math.round((progress / challenge.target) * 100);
  const status = claimed ? t('common.claimed') : completed ? t('common.complete') : t('common.inProgress');
  const claimButton =
    completed && !claimed
      ? `<button class="daily-claim-button" type="button" data-claim-daily>${t('common.claim')}</button>`
      : '';
  const date = formatDateKey(dailyChallenge.dateKey, locale);

  return `
    <article class="destination-card daily-challenge-card${completed ? ' is-completed' : ''}${claimed ? ' is-claimed' : ''}">
      <div class="destination-symbol destination-symbol--daily" aria-hidden="true">✦</div>
      <p class="daily-challenge__badge">${t('daily.badge')} · ${date}</p>
      <h1 id="daily-title">${t('daily.today')}<span>.</span></h1>
      <div class="daily-challenge__objective">
        <span>${t('daily.objective')}</span>
        <strong>${translateChallenge(challenge, language, 'title')}</strong>
        <p>${translateChallenge(challenge, language, 'description')}</p>
        ${renderDailyChallengeConstraint(challenge.constraint, language)}
      </div>
      <div class="daily-challenge__scores">
        <div>
          <span>${t('daily.yourScore')}</span>
          <strong>${todayBestScore.toLocaleString(locale)}</strong>
        </div>
        <div>
          <span>${t('daily.bestScore')}</span>
          <strong>${bestScore.toLocaleString(locale)}</strong>
        </div>
      </div>
      <div class="daily-challenge__progress-header">
        <span>${t('daily.progress')}</span>
        <strong>${progressText}</strong>
      </div>
      <div
        class="daily-challenge__progress"
        role="progressbar"
        aria-label="${translateChallenge(challenge, language, 'title')}"
        aria-valuemin="0"
        aria-valuemax="${challenge.target}"
        aria-valuenow="${progress}"
      ><span style="width: ${progressPercent}%"></span></div>
      <div class="daily-challenge__reward">
        <span>${t('common.reward')}</span>
        <strong>+${DAILY_CHALLENGE_REWARD.xp} ${t('common.xp')}</strong>
        <strong>+${DAILY_CHALLENGE_REWARD.tokens} ${t('common.pulzeTokens')}</strong>
      </div>
      <p class="daily-challenge__streak">${t('daily.streak')} · ${t('daily.streakValue', { count: streak })}</p>
      <div class="daily-challenge__claim-row">
        <span class="daily-challenge__status">${status}</span>
        ${claimButton}
      </div>
      <button class="daily-play-button" type="button" data-play-daily>${t('daily.play')}</button>
      <p class="daily-challenge__countdown" data-next-challenge-countdown></p>
      <p class="daily-challenge__error" role="status" aria-live="polite"></p>
    </article>
  `;
}

export function renderMainMenu(
  root,
  {
    soundEnabled,
    musicEnabled = false,
    vibrationEnabled = true,
    bestScore,
    tokens = 0,
    level = 1,
    xp = 0,
    xpToNextLevel = 100,
    missionProgress = createInitialMissionProgress(),
    rotatingMissions = {
      daily: { periodKey: getMissionSchedule('daily').periodKey, missions: [] },
      weekly: { periodKey: getMissionSchedule('weekly').periodKey, missions: [] },
    },
    achievementProgress = createInitialAchievementProgress(),
    featuredAchievements = [],
    newlyUnlockedAchievements = [],
    statistics = {
      bestScore: 0,
      averageScore: 0,
      gamesStarted: 0,
      gamesCompleted: 0,
      playTimeMs: 0,
      averageRunDurationMs: 0,
      bestCombo: 0,
      combosTotal: 0,
      blocksDestroyed: 0,
      largestGroup: 0,
      bombsUsed: 0,
      linePulsesUsed: 0,
      colorPulsesUsed: 0,
      currentLevel: 1,
      xp: 0,
      totalTokensEarned: 0,
      dailyCompleted: 0,
      dailyBestScore: 0,
      dailyStreak: 0,
      bestDailyStreak: 0,
    },
    records = {
      best: 0,
      day: 0,
      week: 0,
      combo: 0,
      group: 0,
      blocks: 0,
      daily: 0,
      streak: 0,
    },
    dailyChallenge,
    dailyBonus = null,
    language = 'en',
  },
) {
  const t = (key, values) => translate(language, key, values);
  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const xpProgress = Math.min(100, Math.round((xp / xpToNextLevel) * 100));
  const achievementSyncNotice = newlyUnlockedAchievements.length > 0
    ? `
      <aside class="achievement-sync-notice" role="status" aria-live="polite">
        <strong>${t('menu.newAchievements', {
          count: newlyUnlockedAchievements.length,
          plural: newlyUnlockedAchievements.length === 1 ? '' : language === 'fr' ? 'X' : 'S',
        })}</strong>
        <span>${newlyUnlockedAchievements.slice(0, 2).map((achievement) => translateAchievement(achievement, language, 'name')).join(' · ')}</span>
      </aside>
    `
    : '';

  root.innerHTML = `
    <main class="main-menu">
      <div class="menu-ambient menu-ambient--violet" aria-hidden="true"></div>
      <div class="menu-ambient menu-ambient--cyan" aria-hidden="true"></div>
      ${achievementSyncNotice}

      <section class="menu-view menu-view--home" data-menu-view="home" aria-labelledby="menu-title">
        <header class="menu-header">
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
          <div class="token-counter" role="group" aria-label="${t('common.pulzeTokens')}: ${tokens.toLocaleString(locale)}">
            <span class="token-counter__icon" aria-hidden="true">✦</span>
            <strong>${tokens.toLocaleString(locale)}</strong>
          </div>
          <button class="sound-toggle" type="button" data-action="toggle-sound" aria-pressed="${soundEnabled}" aria-label="${t(soundEnabled ? 'settings.turnSoundOff' : 'settings.turnSoundOn')}">
            <span class="sound-toggle__icon" aria-hidden="true">${soundEnabled ? '♫' : '♪'}</span>
            <span class="sound-toggle__label">${t(soundEnabled ? 'settings.soundOn' : 'settings.soundOff')}</span>
          </button>
        </header>

        <div class="menu-content">
          <div class="menu-hero">
            <span class="menu-kicker"><span></span> ${t('menu.ready')}</span>
            <h1 id="menu-title">PULZE<span>.</span></h1>
            <p class="menu-slogan">${t('brand.slogan')}</p>
          </div>

          <div class="player-stats" aria-label="${t('statistics.journey')}">
            <div class="player-stat">
              <span class="player-stat__label">${t('menu.bestScore')}</span>
              <strong class="player-stat__value">${bestScore.toLocaleString(locale)}</strong>
            </div>
            <div class="player-stat player-stat--level">
              <span class="player-stat__label">${t('menu.level', { level })}</span>
              <div
                class="player-stat__progress"
                role="progressbar"
                aria-label="${t('menu.xpProgress')}"
                aria-valuemin="0"
                aria-valuemax="${xpToNextLevel}"
                aria-valuenow="${xp}"
                aria-valuetext="${t('menu.xpValue', { xp, total: xpToNextLevel })}"
              ><span style="width: ${xpProgress}%"></span></div>
              <span class="player-stat__xp">${xp.toLocaleString(locale)} / ${xpToNextLevel.toLocaleString(locale)} XP</span>
            </div>
          </div>

          ${renderStreakCard(dailyBonus, t)}

          ${renderActiveObjective(dailyChallenge, rotatingMissions, language)}

          <button class="play-button menu-play-button" type="button" data-action="play">
            <span>${t('menu.play')}</span><span class="menu-play-button__arrow" aria-hidden="true">↗</span>
          </button>

          <nav class="menu-navigation" aria-label="${t('menu.navigation')}">
            <button class="menu-link" type="button" data-menu-destination="daily">
              <span class="menu-link__icon" aria-hidden="true">✦</span>
              <span>${t('menu.daily')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
            <button class="menu-link" type="button" data-menu-destination="missions">
              <span class="menu-link__icon" aria-hidden="true">◎</span>
              <span>${t('menu.missions')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
            <button class="menu-link" type="button" data-menu-destination="achievements">
              <span class="menu-link__icon" aria-hidden="true">✧</span>
              <span>${t('menu.achievements')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
            <button class="menu-link" type="button" data-menu-destination="statistics">
              <span class="menu-link__icon" aria-hidden="true">▤</span>
              <span>${t('menu.statistics')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
            <button class="menu-link" type="button" data-menu-destination="shop">
              <span class="menu-link__icon" aria-hidden="true">◆</span>
              <span>${t('menu.shop')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
            <button class="menu-link" type="button" data-menu-destination="settings">
              <span class="menu-link__icon" aria-hidden="true">⌘</span>
              <span>${t('menu.settings')}</span><span class="menu-link__arrow" aria-hidden="true">↗</span>
            </button>
          </nav>
          <p class="menu-footer">${t('menu.tagline')}</p>
        </div>
      </section>

      <section class="menu-view destination-view" data-menu-view="daily" hidden aria-labelledby="daily-title">
        <header class="destination-header">
          <button class="back-button" type="button" data-action="back"><span aria-hidden="true">←</span> ${t('common.menu')}</button>
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
          <div class="token-counter" role="group" aria-label="${t('common.pulzeTokens')}: ${tokens.toLocaleString(locale)}">
            <span class="token-counter__icon" aria-hidden="true">✦</span>
            <strong>${tokens.toLocaleString(locale)}</strong>
          </div>
        </header>
        ${renderDailyChallenge(dailyChallenge, language)}
      </section>

      <section class="menu-view menu-view--missions" data-menu-view="missions" hidden aria-labelledby="missions-title">
        <header class="destination-header">
          <button class="back-button" type="button" data-action="back"><span aria-hidden="true">←</span> ${t('common.menu')}</button>
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
          <div class="token-counter" role="group" aria-label="${t('common.pulzeTokens')}: ${tokens.toLocaleString(locale)}">
            <span class="token-counter__icon" aria-hidden="true">✦</span>
            <strong>${tokens.toLocaleString(locale)}</strong>
          </div>
        </header>
        <div class="missions-content">
          <div class="missions-intro">
            <p class="destination-kicker">${t('mission.dailyWeeklyCount')}</p>
            <h1 id="missions-title">${t('menu.missions')}<span>.</span></h1>
            <p>${t('mission.intro')}</p>
          </div>
          <section class="rotating-mission-section">
            <div class="rotating-mission-section__heading">
              <h2>${t('mission.dailyTitle')}</h2><span>${t('mission.dailyPeriod', { date: formatDateKey(rotatingMissions.daily.periodKey, locale) })}</span>
            </div>
            <div class="mission-list">${renderRotatingMissionCards('daily', rotatingMissions.daily, language)}</div>
          </section>
          ${renderLegacyMissionRewards(missionProgress, language)}
          <section class="rotating-mission-section">
            <div class="rotating-mission-section__heading">
              <h2>${t('mission.weeklyTitle')}</h2><span>${t('mission.weeklyPeriod', { date: formatDateKey(rotatingMissions.weekly.periodKey, locale) })}</span>
            </div>
            <div class="mission-list">${renderRotatingMissionCards('weekly', rotatingMissions.weekly, language)}</div>
          </section>
        </div>
      </section>

      <section class="menu-view menu-view--achievements" data-menu-view="achievements" hidden aria-labelledby="achievements-title">
        <header class="destination-header">
          <button class="back-button" type="button" data-action="back"><span aria-hidden="true">←</span> ${t('common.menu')}</button>
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
          <div class="token-counter" role="group" aria-label="${t('common.pulzeTokens')}: ${tokens.toLocaleString(locale)}">
            <span class="token-counter__icon" aria-hidden="true">✦</span>
            <strong>${tokens.toLocaleString(locale)}</strong>
          </div>
        </header>
        <div class="missions-content">
          <div class="missions-intro">
            <p class="destination-kicker">${t('achievement.playProgressEarn')}</p>
            <h1 id="achievements-title">${t('menu.achievements')}<span>.</span></h1>
            <p>${t('achievement.intro')}</p>
          </div>
          ${renderAchievementCards(achievementProgress, featuredAchievements, language)}
        </div>
      </section>

      <section class="menu-view menu-view--statistics" data-menu-view="statistics" hidden aria-labelledby="statistics-title">
        <header class="destination-header">
          <button class="back-button" type="button" data-action="back"><span aria-hidden="true">←</span> ${t('common.menu')}</button>
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
          <div class="token-counter" role="group" aria-label="${t('common.pulzeTokens')}: ${tokens.toLocaleString(locale)}">
            <span class="token-counter__icon" aria-hidden="true">✦</span>
            <strong>${tokens.toLocaleString(locale)}</strong>
          </div>
        </header>
          <div class="statistics-content">
          <div class="missions-intro">
            <p class="destination-kicker">${t('statistics.journey')}</p>
            <h1 id="statistics-title">${t('menu.statistics')}<span>.</span></h1>
            <p>${t('statistics.intro')}</p>
          </div>
          <div class="statistics-sections">
            ${renderStatisticsPage(statistics, language, records)}
          </div>
        </div>
      </section>

      <section class="menu-view destination-view" data-menu-view="settings" hidden aria-labelledby="settings-title">
        <header class="destination-header">
          <button class="back-button" type="button" data-action="back"><span aria-hidden="true">←</span> ${t('common.menu')}</button>
          <div class="wordmark" aria-label="${BRAND.name}">
            <span class="wordmark__symbol" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>${BRAND.name}</span>
          </div>
        </header>
        <div class="settings-content">
          <p class="destination-kicker">${t('settings.preferences')}</p>
          <h1 id="settings-title">${t('settings.title')}<span>.</span></h1>
          <div class="settings-card">
            <div class="settings-row">
              <div>
                <strong>${t('settings.sound')}</strong>
                <span>${t('settings.soundDescription')}</span>
              </div>
              <button class="sound-toggle settings-sound-toggle" type="button" data-action="toggle-sound" aria-pressed="${soundEnabled}" aria-label="${t(soundEnabled ? 'settings.turnSoundOff' : 'settings.turnSoundOn')}">
                <span class="sound-toggle__icon" aria-hidden="true">${soundEnabled ? '♫' : '♪'}</span>
                <span class="sound-toggle__label">${t(soundEnabled ? 'settings.soundOn' : 'settings.soundOff')}</span>
              </button>
            </div>
            <div class="settings-row">
              <div>
                <strong>${t('settings.music')}</strong>
                <span>${t('settings.musicDescription')}</span>
              </div>
              <button class="settings-switch" type="button" data-setting="music" aria-pressed="${musicEnabled}" aria-label="${t(musicEnabled ? 'settings.musicOn' : 'settings.musicOff')}">
                <span class="settings-switch__state">${t(musicEnabled ? 'settings.on' : 'settings.off')}</span>
                <span class="settings-switch__track" aria-hidden="true"></span>
              </button>
            </div>
            <div class="settings-row">
              <div>
                <strong>${t('settings.vibration')}</strong>
                <span>${t('settings.vibrationDescription')}</span>
              </div>
              <button class="settings-switch" type="button" data-setting="vibration" aria-pressed="${vibrationEnabled}" aria-label="${t(vibrationEnabled ? 'settings.vibrationOn' : 'settings.vibrationOff')}">
                <span class="settings-switch__state">${t(vibrationEnabled ? 'settings.on' : 'settings.off')}</span>
                <span class="settings-switch__track" aria-hidden="true"></span>
              </button>
            </div>
            <div class="settings-row settings-row--language">
              <div>
                <strong>${t('settings.language')}</strong>
                <span>${t('settings.languageDescription')}</span>
              </div>
              <label class="language-select-label" for="pulze-language-select">${t('settings.language')}</label>
              <select id="pulze-language-select" class="language-select" data-language aria-label="${t('settings.language')}">
                <option value="en" ${language === 'en' ? 'selected' : ''}>English</option>
                <option value="fr" ${language === 'fr' ? 'selected' : ''}>Français</option>
              </select>
            </div>
          </div>
          <div class="settings-row settings-row--link">
            <div>
              <strong>${t('settings.privacyPolicy')}</strong>
              <span>${t('settings.privacyPolicyDescription')}</span>
            </div>
            <a class="settings-link" href="${BRAND.privacyPolicyUrl}?lang=${language}" target="_blank" rel="noopener noreferrer">${t('settings.privacyPolicyOpen')}</a>
          </div>
          <button class="reset-progress-button" type="button" data-action="reset-progress">${t('settings.resetProgress')}</button>
          <p class="settings-note">${t('settings.savedNote')}</p>
        </div>
        <dialog class="reset-progress-dialog" aria-labelledby="reset-progress-title" aria-describedby="reset-progress-description">
          <div class="reset-progress-dialog__content">
            <span class="reset-progress-dialog__icon" aria-hidden="true">!</span>
            <h2 id="reset-progress-title">${t('settings.resetTitle')}</h2>
            <p id="reset-progress-description">${t('settings.resetDescription')}</p>
            <div class="reset-progress-dialog__actions">
              <button class="reset-progress-dialog__cancel" type="button" data-action="cancel-reset">${t('settings.cancel')}</button>
              <button class="reset-progress-dialog__confirm" type="button" data-action="confirm-reset">${t('settings.reset')}</button>
            </div>
            <p class="reset-progress-dialog__error" role="status" aria-live="polite"></p>
          </div>
        </dialog>
      </section>
    </main>
  `;

  const views = [...root.querySelectorAll('[data-menu-view]')];
  const showScreen = (screen) => {
    const activeView = views.find((view) => view.dataset.menuView === screen);
    if (!activeView) throw new Error(`Écran de menu inconnu : ${screen}`);

    views.forEach((view) => {
      view.hidden = view !== activeView;
    });

    if (screen !== 'home') {
      activeView.querySelector('h1')?.focus();
    } else {
      activeView.querySelector('[data-action="play"]')?.focus();
    }
  };

  views.slice(1).forEach((view) => {
    const heading = view.querySelector('h1');
    if (heading) heading.tabIndex = -1;
  });

  return {
    showScreen,
    soundButtons: [...root.querySelectorAll('[data-action="toggle-sound"]')],
    playButton: root.querySelector('[data-action="play"]'),
    destinationButtons: [...root.querySelectorAll('[data-menu-destination]')],
    backButtons: [...root.querySelectorAll('[data-action="back"]')],
    missionClaimButtons: [...root.querySelectorAll('[data-claim-mission]')],
    rotatingMissionClaimButtons: [
      ...root.querySelectorAll('[data-claim-rotating-mission]'),
    ],
    dailyClaimButton: root.querySelector('[data-claim-daily]'),
    dailyPlayButton: root.querySelector('[data-play-daily]'),
    streakClaimButton: root.querySelector('[data-claim-daily-bonus]'),
    settingButtons: [...root.querySelectorAll('[data-setting]')],
    resetProgressButton: root.querySelector('[data-action="reset-progress"]'),
    resetDialog: root.querySelector('.reset-progress-dialog'),
    cancelResetButton: root.querySelector('[data-action="cancel-reset"]'),
    confirmResetButton: root.querySelector('[data-action="confirm-reset"]'),
    resetError: root.querySelector('.reset-progress-dialog__error'),
    languageSelect: root.querySelector('[data-language]'),
  };
}
