import test from 'node:test';
import assert from 'node:assert/strict';
import { FeedbackManager } from './feedback-manager.js';

test('FeedbackManager provides feedback for all game events', () => {
  let audioPlayCount = 0;
  let hapticTriggerCount = 0;

  const mockAudioManager = {
    playCue: () => {
      audioPlayCount += 1;
    },
  };

  const mockPreferences = {
    vibrationEnabled: true,
  };

  const feedback = new FeedbackManager(mockAudioManager, mockPreferences);

  // Test various feedback methods
  feedback.buttonTap();
  assert.equal(audioPlayCount, 1);

  feedback.blockSelected();
  assert.equal(audioPlayCount, 2);

  feedback.smallGroupDestroyed();
  assert.equal(audioPlayCount, 3);

  feedback.megaCombo();
  assert.equal(audioPlayCount, 4);

  feedback.bombUsed();
  assert.equal(audioPlayCount, 5);

  feedback.levelUp();
  assert.equal(audioPlayCount, 6);

  feedback.gameOver();
  assert.equal(audioPlayCount, 7);
});

test('FeedbackManager respects vibration disabled setting', () => {
  const mockAudioManager = {
    playCue: () => {},
  };

  const mockPreferences = {
    vibrationEnabled: false,
  };

  const feedback = new FeedbackManager(mockAudioManager, mockPreferences);

  // Should not throw when vibration is disabled
  feedback.buttonTap();
  feedback.megaCombo();
  feedback.gameOver();
});
