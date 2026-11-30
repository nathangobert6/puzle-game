import { detectLanguage, SUPPORTED_LANGUAGES } from '../i18n/translations.js';
import { createSafeStorage, loadValidatedJSON } from './safe-storage.js';

const STORAGE_KEY = 'pulze.preferences.v1';

const DEFAULT_PREFERENCES = Object.freeze({
  soundEnabled: true,
  musicEnabled: true,
  vibrationEnabled: true,
});

function validatePreferences(preferences) {
  if (
    !preferences ||
    typeof preferences.soundEnabled !== 'boolean' ||
    typeof preferences.musicEnabled !== 'boolean' ||
    typeof preferences.vibrationEnabled !== 'boolean' ||
    !SUPPORTED_LANGUAGES.includes(preferences.language ?? detectLanguage())
  ) {
    throw new Error('Les préférences PULZE enregistrées sont invalides.');
  }

  return {
    soundEnabled: preferences.soundEnabled,
    musicEnabled: preferences.musicEnabled,
    vibrationEnabled: preferences.vibrationEnabled,
    language: preferences.language ?? detectLanguage(),
  };
}

export function loadPreferences(storage) {
  const safeStorage = createSafeStorage(storage);
  const defaults = () => validatePreferences({
    ...DEFAULT_PREFERENCES,
    language: detectLanguage(),
  });
  return loadValidatedJSON(safeStorage, STORAGE_KEY, defaults, (preferences) =>
    validatePreferences({
      ...DEFAULT_PREFERENCES,
      language: detectLanguage(),
      ...preferences,
    }),
  );
}

export function savePreferences(preferences, storage) {
  createSafeStorage(storage).setItem(
    STORAGE_KEY,
    JSON.stringify(validatePreferences(preferences)),
  );
}
