import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// ─────────────────────────────────────────────────────────────────────────────
// Haptics + UI sounds. Call from anywhere: feedback.tap(), feedback.success()…
// Preferences are pushed in by SettingsProvider (sounds OFF by default).
// ─────────────────────────────────────────────────────────────────────────────

const SOURCES = {
  tap: require('../assets/sounds/tap.wav'),
  toggle: require('../assets/sounds/toggle.wav'),
  success: require('../assets/sounds/success.wav'),
  error: require('../assets/sounds/error.wav'),
  notify: require('../assets/sounds/notify.wav'),
};
const VOLUME = 0.45;

let prefs = { sounds: false, haptics: true };
let players = null;

function preloadSounds() {
  if (players) return;
  players = {};
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  for (const [key, src] of Object.entries(SOURCES)) {
    try {
      const p = createAudioPlayer(src);
      p.volume = VOLUME;
      players[key] = p;
    } catch {
      // A failed sound must never break the UI.
    }
  }
}

function releaseSounds() {
  if (!players) return;
  Object.values(players).forEach(p => { try { p.remove(); } catch {} });
  players = null;
}

export function configureFeedback(next) {
  prefs = { ...prefs, ...next };
  if (prefs.sounds) preloadSounds();
  else releaseSounds();
}

function play(key) {
  if (!prefs.sounds || !players?.[key]) return;
  const p = players[key];
  try {
    p.seekTo(0);
    p.play();
  } catch {}
}

function haptic(fn) {
  if (!prefs.haptics || Platform.OS === 'web') return;
  fn().catch(() => {});
}

export const feedback = {
  /** Light tap — buttons, list rows */
  tap() {
    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    play('tap');
  },
  /** Selection change — chips, tabs, segmented controls */
  select() {
    haptic(() => Haptics.selectionAsync());
  },
  toggle() {
    haptic(() => Haptics.selectionAsync());
    play('toggle');
  },
  success() {
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    play('success');
  },
  warning() {
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    play('error');
  },
  error() {
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
    play('error');
  },
  notify() {
    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
    play('notify');
  },
  /** Heavier thud for destructive confirmations / drag snaps */
  impact() {
    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },
};
