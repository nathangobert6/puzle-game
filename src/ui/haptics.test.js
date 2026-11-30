import test from 'node:test';
import assert from 'node:assert/strict';
import { triggerHapticFeedback } from './haptics.js';

test('respects the vibration setting and safely handles unsupported devices', () => {
  let called = false;
  const navigatorObject = {
    vibrate: () => {
      called = true;
      return true;
    },
  };

  assert.equal(triggerHapticFeedback(12, false, navigatorObject), false);
  assert.equal(called, false);
  assert.equal(triggerHapticFeedback(12, true, {}), false);
  assert.equal(triggerHapticFeedback(12, true, navigatorObject), true);
  assert.equal(called, true);
});
