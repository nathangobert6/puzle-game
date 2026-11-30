import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_ASSETS, AUDIO_CUES } from './audio-catalog.js';
import { AudioManager } from './audio-manager.js';

test('prepares distinct cues for every requested game event', () => {
  assert.deepEqual(Object.keys(AUDIO_CUES), [
    'button',
    'selection',
    'destruction',
    'smallCombo',
    'combo',
    'bigCombo',
    'great',
    'mega',
    'pulze',
    'bomb',
    'linePulse',
    'colorPulse',
    'specialBlock',
    'xpGain',
    'tokenGain',
    'missionComplete',
    'levelUp',
    'achievement',
    'record',
    'gameOver',
    'reward',
    'replay',
    'continue',
  ]);
  assert.ok(Object.values(AUDIO_ASSETS).every((asset) => asset === null));
});

test('does not throw when Web Audio is unavailable or a configured sound file is missing', async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const previousWarn = console.warn;
  let oscillatorStarts = 0;
  let warningCount = 0;

  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};

    createOscillator() {
      return {
        frequency: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start() {
          oscillatorStarts += 1;
        },
        stop() {},
      };
    }

    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    }
  }

  try {
    globalThis.window = {};
    globalThis.fetch = async () => ({ ok: false, status: 404 });
    console.warn = () => {
      warningCount += 1;
    };

    const unavailableAudio = new AudioManager({ enabled: true });
    assert.doesNotThrow(() => unavailableAudio.playCue('button'));

    globalThis.window = { AudioContext: FakeAudioContext };
    const audio = new AudioManager({
      enabled: true,
      assets: { ...AUDIO_ASSETS, button: '/audio/button.ogg' },
    });
    const oscillatorStartsBeforeFallback = oscillatorStarts;
    await audio.playCue('button');
    assert.equal(oscillatorStarts, oscillatorStartsBeforeFallback + 1);
    assert.equal(warningCount, 1);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
    console.warn = previousWarn;
  }
});

test('unlocks Web Audio after a user gesture for mobile autoplay policies', async () => {
  const previousWindow = globalThis.window;
  let resumeCount = 0;

  class GestureAudioContext {
    state = 'suspended';

    resume() {
      resumeCount += 1;
      this.state = 'running';
      return Promise.resolve();
    }
  }

  try {
    globalThis.window = { AudioContext: GestureAudioContext };
    const audio = new AudioManager({ enabled: true });

    assert.equal(await audio.unlock(), true);
    assert.equal(resumeCount, 1);
    assert.equal(await new AudioManager().unlock(), false);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('validates cue names and setting values', () => {
  const audio = new AudioManager();
  assert.throws(() => audio.playCue('missing'), /Unknown PULZE audio cue/);
  assert.throws(() => audio.setEnabled('yes'), /must be a boolean/);
  assert.throws(() => audio.setMusicEnabled(1), /must be a boolean/);
});
