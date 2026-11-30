/**
 * Pause system for PULZE
 * Handles pausing/resuming the game and showing the pause menu
 */
export class PauseManager {
  #isPaused = false;
  #pauseOverlay;
  #pausePanel;
  #onResume;
  #onRestart;
  #onHome;
  #onSettingsChange;
  #preferences;
  #feedbackManager;
  #audioManager;
  #language;
  #transitionPending = false;

  constructor(onResume, onRestart, onHome, preferences, feedbackManager, audioManager, language = 'en', onSettingsChange = null) {
    this.#onResume = onResume;
    this.#onRestart = onRestart;
    this.#onHome = onHome;
    this.#preferences = preferences;
    this.#feedbackManager = feedbackManager;
    this.#audioManager = audioManager;
    this.#language = language;
    this.#onSettingsChange = onSettingsChange;
  }

  get isPaused() {
    return this.#isPaused;
  }

  /**
   * Create and show pause UI
   */
  showPauseMenu(translate) {
    if (this.#isPaused) return;
    this.#isPaused = true;

    // Create overlay
    this.#pauseOverlay = document.createElement('div');
    this.#pauseOverlay.className = 'pause-overlay';

    // Create panel
    this.#pausePanel = document.createElement('div');
    this.#pausePanel.className = 'pause-panel';

    const t = (key) => translate(this.#language, key);

    this.#pausePanel.innerHTML = `
      <h2 class="pause-panel__title">${t('game.paused')}</h2>
      
      <div class="pause-panel__section">
        <label class="pause-panel__label">${t('settings.sound')}</label>
        <label class="pause-panel__toggle">
          <span>${t('settings.soundOn')}</span>
          <input type="checkbox" class="pause-sound-toggle" ${this.#preferences.soundEnabled ? 'checked' : ''} />
        </label>
      </div>

      <div class="pause-panel__section">
        <label class="pause-panel__label">${t('settings.music')}</label>
        <label class="pause-panel__toggle">
          <span>${t('settings.musicOn')}</span>
          <input type="checkbox" class="pause-music-toggle" ${this.#preferences.musicEnabled ? 'checked' : ''} />
        </label>
      </div>

      <div class="pause-panel__section">
        <label class="pause-panel__label">${t('settings.vibration')}</label>
        <label class="pause-panel__toggle">
          <span>${t('settings.vibrationOn')}</span>
          <input type="checkbox" class="pause-vibration-toggle" ${this.#preferences.vibrationEnabled ? 'checked' : ''} />
        </label>
      </div>

      <div class="pause-panel__buttons">
        <button class="pause-panel__button pause-panel__button--primary pause-resume-button">${t('game.resume')}</button>
        <button class="pause-panel__button pause-restart-button pause-panel__button--danger">${t('game.restart')}</button>
        <button class="pause-panel__button pause-home-button" style="grid-column: 1 / -1;">${t('game.home')}</button>
      </div>
    `;

    document.body.appendChild(this.#pauseOverlay);
    document.body.appendChild(this.#pausePanel);

    // Attach listeners
    this.#pausePanel.querySelector('.pause-resume-button').addEventListener('click', () => {
      if (this.#transitionPending) return;
      this.#feedbackManager.buttonTap();
      this.hidePauseMenu();
      this.#onResume();
    });

    this.#pausePanel.querySelector('.pause-restart-button').addEventListener('click', () => {
      if (this.#transitionPending) return;
      this.#feedbackManager.buttonTap();
      if (confirm(t('game.confirmRestart'))) {
        void this.#runTransition(this.#onRestart);
      }
    });

    this.#pausePanel.querySelector('.pause-home-button').addEventListener('click', () => {
      if (this.#transitionPending) return;
      this.#feedbackManager.buttonTap();
      if (confirm(t('game.confirmHome'))) {
        void this.#runTransition(this.#onHome);
      }
    });

    // Settings toggles
    this.#pausePanel.querySelector('.pause-sound-toggle').addEventListener('change', (e) => {
      this.#preferences.soundEnabled = e.target.checked;
      this.#audioManager.setEnabled(e.target.checked);
      this.#feedbackManager.buttonTap();
      if (this.#onSettingsChange) this.#onSettingsChange();
    });

    this.#pausePanel.querySelector('.pause-music-toggle').addEventListener('change', (e) => {
      this.#preferences.musicEnabled = e.target.checked;
      this.#audioManager.setMusicEnabled(e.target.checked);
      this.#feedbackManager.buttonTap();
      if (this.#onSettingsChange) this.#onSettingsChange();
    });

    this.#pausePanel.querySelector('.pause-vibration-toggle').addEventListener('change', (e) => {
      this.#preferences.vibrationEnabled = e.target.checked;
      this.#feedbackManager.buttonTap();
      if (this.#onSettingsChange) this.#onSettingsChange();
    });

    // Close on overlay click
    this.#pauseOverlay.addEventListener('click', () => {
      if (this.#transitionPending) return;
      this.hidePauseMenu();
      this.#onResume();
    });

    // Prevent overlay click from propagating
    this.#pausePanel.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  async #runTransition(callback) {
    this.#transitionPending = true;
    this.#pausePanel.querySelectorAll('button, input').forEach((control) => {
      control.disabled = true;
    });
    try {
      await callback();
    } finally {
      this.hidePauseMenu();
      this.#transitionPending = false;
    }
  }

  /**
   * Hide pause UI and resume game
   */
  hidePauseMenu() {
    if (!this.#isPaused) return;
    this.#isPaused = false;

    if (this.#pauseOverlay) {
      this.#pauseOverlay.remove();
      this.#pauseOverlay = null;
    }
    if (this.#pausePanel) {
      this.#pausePanel.remove();
      this.#pausePanel = null;
    }
  }

  /**
   * Check if game is currently paused
   */
  isGamePaused() {
    return this.#isPaused;
  }
}
