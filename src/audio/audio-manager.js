import { AUDIO_ASSETS, AUDIO_CUES } from './audio-catalog.js';

// Enhanced music pattern for ambient background loop
const MUSIC_PATTERN = [
  // Base pattern repeated with variations
  { freq: 261.63, duration: 400, volume: 0.08 },   // C4
  { freq: 329.63, duration: 400, volume: 0.08 },   // E4
  { freq: 392, duration: 400, volume: 0.08 },      // G4
  { freq: 329.63, duration: 400, volume: 0.08 },   // E4
  
  // Variation - higher notes
  { freq: 329.63, duration: 300, volume: 0.07 },   // E4
  { freq: 440, duration: 300, volume: 0.07 },      // A4
  { freq: 523.25, duration: 300, volume: 0.07 },   // C5
  { freq: 440, duration: 300, volume: 0.07 },      // A4
  
  // Resolution - back to base
  { freq: 392, duration: 400, volume: 0.08 },      // G4
  { freq: 329.63, duration: 400, volume: 0.08 },   // E4
  { freq: 261.63, duration: 400, volume: 0.08 },   // C4
  { freq: 293.66, duration: 400, volume: 0.08 },   // D4
];

export class AudioManager {
  #context;
  #enabled;
  #musicEnabled;
  #musicSource;
  #musicTimer;
  #musicGeneration = 0;
  #assetBuffers = new Map();
  #assetLoads = new Map();
  #warned = new Set();
  #assets;

  constructor({ enabled = false, musicEnabled = false, assets = AUDIO_ASSETS } = {}) {
    this.#enabled = enabled;
    this.#assets = assets;
    if (musicEnabled) this.setMusicEnabled(true);
  }

  get enabled() {
    return this.#enabled;
  }

  setEnabled(enabled) {
    if (typeof enabled !== 'boolean') {
      throw new TypeError('The sound setting must be a boolean.');
    }

    this.#enabled = enabled;
  }

  setMusicEnabled(enabled) {
    if (typeof enabled !== 'boolean') {
      throw new TypeError('The music setting must be a boolean.');
    }

    if (this.#musicEnabled === enabled) return;
    this.#musicEnabled = enabled;
    if (enabled) {
      void this.#startMusic();
    } else {
      this.#stopMusic();
    }
  }

  playCue(name) {
    const cue = AUDIO_CUES[name];
    if (!cue) throw new RangeError(`Unknown PULZE audio cue: ${name}`);
    if (!this.#enabled) return;

    const context = this.#getContext();
    if (!context) return;

    const assetPath = this.#assets[name];
    if (!assetPath) {
      this.#playTone(cue, context);
      return;
    }

    return this.#loadAsset(name, assetPath, context).then((buffer) => {
      if (!this.#enabled) return;
      if (buffer) this.#playBuffer(buffer, context);
      else this.#playTone(cue, context);
    });
  }

  playPulse() {
    this.playCue('selection');
  }

  async unlock() {
    if (!this.#enabled && !this.#musicEnabled) return false;
    const context = this.#getContext();
    if (!context) return false;

    try {
      if (context.state !== 'running') await context.resume();
      return context.state === 'running';
    } catch (error) {
      this.#warnOnce('resume', 'PULZE audio could not resume after user interaction.', error);
      return false;
    }
  }

  #getContext() {
    if (typeof window === 'undefined') return null;
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return null;

    try {
      this.#context ??= new Context();
      if (this.#context.state === 'suspended') {
        void this.#context.resume().catch((error) => {
          this.#warnOnce('resume', 'PULZE audio could not resume.', error);
        });
      }
      return this.#context;
    } catch (error) {
      this.#warnOnce('context', 'PULZE audio is unavailable in this browser.', error);
      return null;
    }
  }

  async #loadAsset(name, path, context) {
    if (this.#assetBuffers.has(name)) return this.#assetBuffers.get(name);
    if (this.#assetLoads.has(name)) return this.#assetLoads.get(name);

    const loading = (async () => {
      try {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Audio asset request failed: ${response.status}`);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        this.#assetBuffers.set(name, buffer);
        return buffer;
      } catch (error) {
        this.#assetBuffers.set(name, null);
        this.#warnOnce(name, `Optional PULZE audio asset "${path}" is unavailable; using synthesized audio.`, error);
        return null;
      } finally {
        this.#assetLoads.delete(name);
      }
    })();
    this.#assetLoads.set(name, loading);
    return loading;
  }

  #playBuffer(buffer, context) {
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    } catch (error) {
      this.#warnOnce('buffer-playback', 'A PULZE audio asset could not be played.', error);
    }
  }

  #playTone(cue, context = this.#getContext()) {
    if (!context) return;

    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = cue.waveform;
      oscillator.frequency.setValueAtTime(cue.startFrequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(cue.endFrequency, now + cue.duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(cue.volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cue.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + cue.duration + 0.01);
    } catch (error) {
      this.#warnOnce('tone-playback', 'A PULZE synthesized sound could not be played.', error);
    }
  }

  async #startMusic() {
    const generation = ++this.#musicGeneration;
    const context = this.#getContext();
    if (!context) return;

    if (this.#assets.music) {
      const buffer = await this.#loadAsset('music', this.#assets.music, context);
      if (!this.#musicEnabled || generation !== this.#musicGeneration) return;
      if (buffer) {
        try {
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.connect(context.destination);
          source.start();
          this.#musicSource = source;
          return;
        } catch (error) {
          this.#warnOnce('music-playback', 'The PULZE music asset could not be played; using synthesized music.', error);
        }
      }
    }

    this.#playMusicNote(generation, 0);
  }

  #playMusicNote(generation, index) {
    if (!this.#musicEnabled || generation !== this.#musicGeneration) return;

    const context = this.#getContext();
    if (!context) return;
    
    const note = MUSIC_PATTERN[index % MUSIC_PATTERN.length];
    if (context.state === 'running') {
      this.#playTone(
        {
          waveform: 'sine',
          startFrequency: note.freq,
          endFrequency: note.freq,
          duration: note.duration / 1000, // Convert to seconds
          volume: note.volume,
        },
        context,
      );
    }
    this.#musicTimer = setTimeout(
      () => this.#playMusicNote(generation, index + 1),
      note.duration + 50, // Add slight gap between notes
    );
  }

  #stopMusic() {
    this.#musicGeneration += 1;
    clearTimeout(this.#musicTimer);
    this.#musicTimer = undefined;
    if (this.#musicSource) {
      try {
        this.#musicSource.stop();
      } catch (error) {
        this.#warnOnce('music-stop', 'PULZE music could not be stopped cleanly.', error);
      }
      this.#musicSource = undefined;
    }
  }

  #warnOnce(key, message, error) {
    if (this.#warned.has(key)) return;
    this.#warned.add(key);
    console.warn(message, error);
  }
}
