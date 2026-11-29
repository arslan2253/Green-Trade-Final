import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureFeedback } from '../services/feedback';

// User preferences: theme, language, sounds, haptics, motion. Persisted per device.
export const SETTINGS_STORAGE_KEY = 'greentrade_settings_v1';
const STORAGE_KEY = SETTINGS_STORAGE_KEY;

export const DEFAULT_SETTINGS = {
  themePreference: 'system', // 'system' | 'light' | 'dark'
  language: 'system',        // 'system' | 'en' | 'ur'
  soundsEnabled: false,      // sounds start OFF
  hapticsEnabled: true,
  reduceMotion: false,       // manual override on top of the OS setting
  inAppAlerts: true,         // toast when new notifications arrive
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  ready: false,
  update: () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw);
        setSettings(prev => ({ ...prev, ...saved }));
      })
      .catch(() => {})
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  // Keep the non-React feedback service in sync
  useEffect(() => {
    configureFeedback({ sounds: settings.soundsEnabled, haptics: settings.hapticsEnabled });
  }, [settings.soundsEnabled, settings.hapticsEnabled]);

  const update = useCallback(patch => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, ready, update }), [settings, ready, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}
