import { Capacitor } from '@capacitor/core';

let hapticsWarningShown = false;

export function triggerHapticFeedback(
  pattern,
  enabled,
  navigatorObject = globalThis.navigator,
) {
  if (!enabled) return false;

  try {
    if (Capacitor.isNativePlatform()) {
      const duration = Array.isArray(pattern)
        ? pattern.reduce((total, value) => total + value, 0)
        : pattern;
      return import('@capacitor/haptics')
        .then(async ({ Haptics, ImpactStyle, NotificationType }) => {
          if (duration >= 180) {
            await Haptics.notification({ type: NotificationType.Success });
          } else {
            await Haptics.impact({
              style: duration >= 80 ? ImpactStyle.Medium : ImpactStyle.Light,
            });
          }
          return true;
        })
        .catch((error) => {
          warnHapticsOnce(error);
          if (typeof navigatorObject?.vibrate === 'function') {
            return navigatorObject.vibrate(pattern);
          }
          return false;
        });
    }

    if (typeof navigatorObject?.vibrate !== 'function') return false;
    return navigatorObject.vibrate(pattern);
  } catch (error) {
    warnHapticsOnce(error);
    return false;
  }
}

function warnHapticsOnce(error) {
  if (hapticsWarningShown) return;
  hapticsWarningShown = true;
  console.warn('PULZE haptic feedback is unavailable on this device.', error);
}
