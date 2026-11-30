import { triggerHapticFeedback } from './haptics.js';

/**
 * Centralized feedback manager combining audio and haptics
 * Ensures consistent, polished feedback across all game events
 */
export class FeedbackManager {
  #audioManager;
  #preferences;
  
  constructor(audioManager, preferences) {
    this.#audioManager = audioManager;
    this.#preferences = preferences;
  }

  /**
   * UI button press - subtle feedback
   */
  buttonTap() {
    this.#audioManager.playCue('button');
    triggerHapticFeedback(10, this.#preferences.vibrationEnabled);
  }

  /**
   * Block selection/tap
   */
  blockSelected() {
    this.#audioManager.playCue('selection');
    triggerHapticFeedback(5, this.#preferences.vibrationEnabled);
  }

  /**
   * Small group destroyed (2-3 blocks)
   */
  smallGroupDestroyed() {
    this.#audioManager.playCue('destruction');
    triggerHapticFeedback(15, this.#preferences.vibrationEnabled);
  }

  /**
   * Medium group destroyed (4-5 blocks) - with combo sound
   */
  mediumCombo() {
    this.#audioManager.playCue('smallCombo');
    triggerHapticFeedback(25, this.#preferences.vibrationEnabled);
  }

  /**
   * Large combo activated (5+ multiplier)
   */
  largeCombo() {
    this.#audioManager.playCue('combo');
    triggerHapticFeedback([20, 10, 30], this.#preferences.vibrationEnabled);
  }

  /**
   * Very large combo (10+ multiplier)
   */
  megaCombo() {
    this.#audioManager.playCue('bigCombo');
    triggerHapticFeedback([30, 15, 50, 20, 70], this.#preferences.vibrationEnabled);
  }

  /**
   * GREAT achievement
   */
  great() {
    this.#audioManager.playCue('great');
    triggerHapticFeedback([40, 20, 40], this.#preferences.vibrationEnabled);
  }

  /**
   * MEGA achievement
   */
  mega() {
    this.#audioManager.playCue('mega');
    triggerHapticFeedback([50, 20, 50, 20, 60], this.#preferences.vibrationEnabled);
  }

  /**
   * PULZE achievement (maximum)
   */
  pulze() {
    this.#audioManager.playCue('pulze');
    triggerHapticFeedback([60, 30, 70, 30, 80], this.#preferences.vibrationEnabled);
  }

  /**
   * BOMB special block used
   */
  bombUsed() {
    this.#audioManager.playCue('bomb');
    triggerHapticFeedback([80, 40, 120], this.#preferences.vibrationEnabled);
  }

  /**
   * LINE PULSE special block used
   */
  linePulseUsed() {
    this.#audioManager.playCue('linePulse');
    triggerHapticFeedback([50, 25, 50], this.#preferences.vibrationEnabled);
  }

  /**
   * COLOR PULSE special block used
   */
  colorPulseUsed() {
    this.#audioManager.playCue('colorPulse');
    triggerHapticFeedback([45, 20, 45, 20, 45], this.#preferences.vibrationEnabled);
  }

  /**
   * XP gained
   */
  xpGain() {
    this.#audioManager.playCue('xpGain');
    triggerHapticFeedback(20, this.#preferences.vibrationEnabled);
  }

  /**
   * Tokens gained
   */
  tokenGain() {
    this.#audioManager.playCue('tokenGain');
    triggerHapticFeedback([25, 10, 25], this.#preferences.vibrationEnabled);
  }

  /**
   * Mission completed
   */
  missionComplete() {
    this.#audioManager.playCue('missionComplete');
    triggerHapticFeedback([50, 20, 50], this.#preferences.vibrationEnabled);
  }

  /**
   * Level up
   */
  levelUp() {
    this.#audioManager.playCue('levelUp');
    triggerHapticFeedback([60, 30, 60, 30, 80], this.#preferences.vibrationEnabled);
  }

  /**
   * Achievement unlocked
   */
  achievementUnlocked() {
    this.#audioManager.playCue('achievement');
    triggerHapticFeedback([50, 25, 50, 25, 70], this.#preferences.vibrationEnabled);
  }

  /**
   * New personal record; the global best gets a stronger, longer pattern
   */
  newRecord(isBest) {
    this.#audioManager.playCue('record');
    triggerHapticFeedback(
      isBest ? [60, 30, 60, 30, 90, 40, 140] : [40, 25, 60],
      this.#preferences.vibrationEnabled,
    );
  }

  /**
   * Game Over
   */
  gameOver() {
    this.#audioManager.playCue('gameOver');
    triggerHapticFeedback([100, 50, 100], this.#preferences.vibrationEnabled);
  }

  /**
   * Generic reward sound
   */
  reward() {
    this.#audioManager.playCue('reward');
    triggerHapticFeedback(30, this.#preferences.vibrationEnabled);
  }

  /**
   * Replay button pressed
   */
  replay() {
    this.#audioManager.playCue('replay');
    triggerHapticFeedback(15, this.#preferences.vibrationEnabled);
  }

  /**
   * Continue button pressed
   */
  continue() {
    this.#audioManager.playCue('continue');
    triggerHapticFeedback(20, this.#preferences.vibrationEnabled);
  }
}
