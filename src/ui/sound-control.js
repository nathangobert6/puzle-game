export function connectSoundControl(button, audioManager, preferences, onChange) {
  button.addEventListener('click', () => {
    const enabled = !audioManager.enabled;
    audioManager.setEnabled(enabled);
    preferences.soundEnabled = enabled;
    onChange(enabled);
  });
}
