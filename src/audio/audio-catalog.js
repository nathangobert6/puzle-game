export const AUDIO_CUES = Object.freeze({
  // UI interactions
  button: Object.freeze({
    waveform: 'sine',
    startFrequency: 690,
    endFrequency: 520,
    duration: 0.055,
    volume: 0.035,
  }),
  
  // Block selection and validation
  selection: Object.freeze({
    waveform: 'sine',
    startFrequency: 490,
    endFrequency: 610,
    duration: 0.075,
    volume: 0.04,
  }),
  
  // Block destruction - short, satisfying pop
  destruction: Object.freeze({
    waveform: 'triangle',
    startFrequency: 340,
    endFrequency: 150,
    duration: 0.12,
    volume: 0.055,
  }),
  
  // Small group cleared
  smallCombo: Object.freeze({
    waveform: 'sine',
    startFrequency: 540,
    endFrequency: 720,
    duration: 0.1,
    volume: 0.045,
  }),
  
  // Medium combo (3-4 validations)
  combo: Object.freeze({
    waveform: 'triangle',
    startFrequency: 520,
    endFrequency: 760,
    duration: 0.16,
    volume: 0.05,
  }),
  
  // Large combo (5+)
  bigCombo: Object.freeze({
    waveform: 'sawtooth',
    startFrequency: 390,
    endFrequency: 880,
    duration: 0.3,
    volume: 0.06,
  }),
  
  // GREAT achievement
  great: Object.freeze({
    waveform: 'sine',
    startFrequency: 660,
    endFrequency: 880,
    duration: 0.25,
    volume: 0.055,
  }),
  
  // MEGA achievement
  mega: Object.freeze({
    waveform: 'sine',
    startFrequency: 550,
    endFrequency: 1100,
    duration: 0.35,
    volume: 0.065,
  }),
  
  // PULZE achievement (highest)
  pulze: Object.freeze({
    waveform: 'sine',
    startFrequency: 440,
    endFrequency: 1320,
    duration: 0.5,
    volume: 0.08,
  }),
  
  // Bomb activation
  bomb: Object.freeze({
    waveform: 'sawtooth',
    startFrequency: 180,
    endFrequency: 55,
    duration: 0.34,
    volume: 0.08,
  }),
  
  // Line Pulse activation
  linePulse: Object.freeze({
    waveform: 'square',
    startFrequency: 620,
    endFrequency: 940,
    duration: 0.2,
    volume: 0.045,
  }),
  
  // Color Pulse activation
  colorPulse: Object.freeze({
    waveform: 'sine',
    startFrequency: 800,
    endFrequency: 600,
    duration: 0.18,
    volume: 0.05,
  }),
  
  // Generic special block effect
  specialBlock: Object.freeze({
    waveform: 'square',
    startFrequency: 620,
    endFrequency: 940,
    duration: 0.2,
    volume: 0.045,
  }),
  
  // XP gain
  xpGain: Object.freeze({
    waveform: 'sine',
    startFrequency: 660,
    endFrequency: 880,
    duration: 0.15,
    volume: 0.04,
  }),
  
  // Token gain
  tokenGain: Object.freeze({
    waveform: 'sine',
    startFrequency: 880,
    endFrequency: 1100,
    duration: 0.18,
    volume: 0.045,
  }),
  
  // Mission completed
  missionComplete: Object.freeze({
    waveform: 'sine',
    startFrequency: 540,
    endFrequency: 1080,
    duration: 0.3,
    volume: 0.06,
  }),
  
  // Level up
  levelUp: Object.freeze({
    waveform: 'sine',
    startFrequency: 440,
    endFrequency: 990,
    duration: 0.48,
    volume: 0.06,
  }),
  
  // Achievement unlocked
  achievement: Object.freeze({
    waveform: 'sine',
    startFrequency: 660,
    endFrequency: 1320,
    duration: 0.42,
    volume: 0.065,
  }),
  
  // New personal record
  record: Object.freeze({
    waveform: 'sine',
    startFrequency: 523,
    endFrequency: 1568,
    duration: 0.6,
    volume: 0.07,
  }),

  // Game Over
  gameOver: Object.freeze({
    waveform: 'triangle',
    startFrequency: 390,
    endFrequency: 130,
    duration: 0.48,
    volume: 0.055,
  }),
  
  // Generic reward/token
  reward: Object.freeze({
    waveform: 'sine',
    startFrequency: 780,
    endFrequency: 1120,
    duration: 0.25,
    volume: 0.05,
  }),
  
  // Replay button
  replay: Object.freeze({
    waveform: 'sine',
    startFrequency: 550,
    endFrequency: 770,
    duration: 0.12,
    volume: 0.04,
  }),
  
  // Continue button
  continue: Object.freeze({
    waveform: 'sine',
    startFrequency: 660,
    endFrequency: 880,
    duration: 0.15,
    volume: 0.045,
  }),
});

export const AUDIO_ASSETS = Object.freeze({
  button: null,
  selection: null,
  destruction: null,
  smallCombo: null,
  combo: null,
  bigCombo: null,
  great: null,
  mega: null,
  pulze: null,
  bomb: null,
  linePulse: null,
  colorPulse: null,
  specialBlock: null,
  xpGain: null,
  tokenGain: null,
  missionComplete: null,
  levelUp: null,
  achievement: null,
  record: null,
  gameOver: null,
  reward: null,
  replay: null,
  continue: null,
  music: null,
});
