import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { palettes, space, radius, typeScale, fontFiles, urduFontFiles, urduType, motion, elevation, layout } from './tokens';
import { useSettings, SETTINGS_STORAGE_KEY } from './settings';
import { resolveLanguage, setLanguage, isRTLLanguage, syncDirection, restartApp, t as translate, tp as translatePlural } from '../services/i18n';
import { usersApi } from '../services/api';

const RTL_GUARD_KEY = 'greentrade_rtl_restart';

function buildType(fontsLoaded, lang) {
  const urdu = lang === 'ur';
  const out = {};
  for (const [key, t] of Object.entries(typeScale)) {
    const fallbackWeight = { regular: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800', display: '700' }[t.weight];
    if (urdu) {
      const heavy = ['semibold', 'bold', 'extrabold', 'display'].includes(t.weight);
      const fontSize = Math.round(t.fontSize * urduType.sizeScale);
      out[key] = {
        fontSize,
        lineHeight: Math.round(fontSize * urduType.lineHeightRatio),
        letterSpacing: 0,
        ...(fontsLoaded ? { fontFamily: heavy ? urduFontFiles.bold : urduFontFiles.regular } : { fontWeight: fallbackWeight }),
      };
      continue;
    }
    const family = fontsLoaded ? fontFiles[t.weight] : undefined;
    // System fallback keeps hierarchy via fontWeight when custom fonts are missing
    out[key] = {
      fontSize: t.fontSize,
      lineHeight: t.lineHeight,
      letterSpacing: t.letterSpacing,
      ...(family ? { fontFamily: family } : { fontWeight: fallbackWeight }),
      ...(t.uppercase ? { textTransform: 'uppercase' } : null),
    };
  }
  return out;
}

function buildTheme(scheme, fontsLoaded, reducedMotion, lang = 'en') {
  const colors = palettes[scheme];
  const isDark = scheme === 'dark';
  return {
    scheme,
    isDark,
    colors,
    space,
    radius,
    layout,
    type: buildType(fontsLoaded, lang),
    font: fontsLoaded ? fontFiles : {},
    lang,
    isRTL: isRTLLanguage(lang),
    reducedMotion,
    motion: {
      ...motion,
      // Reduced motion: near-instant, no travel
      fast: reducedMotion ? 0 : motion.fast,
      base: reducedMotion ? 0 : motion.base,
      slow: reducedMotion ? 0 : motion.slow,
      stagger: reducedMotion ? 0 : motion.stagger,
    },
    elevation: level => ({
      shadowColor: colors.shadow,
      ...elevation[level],
      // Dark mode: shadows are invisible, so rely on surface tint + hairline
      ...(isDark ? { shadowOpacity: elevation[level].shadowOpacity * 1.6 } : null),
    }),
  };
}

const ThemeContext = createContext(buildTheme('light', false, false));

export function ThemeProvider({ children, fontsLoaded }) {
  const system = useColorScheme();
  const systemReduced = useReducedMotion();
  const { settings, ready } = useSettings();
  const scheme = settings.themePreference === 'system'
    ? (system === 'dark' ? 'dark' : 'light')
    : settings.themePreference;
  const reduced = !!(systemReduced || settings.reduceMotion);
  const lang = resolveLanguage(settings.language);
  setLanguage(lang); // keep non-React helpers (t(), date formatting) in step before children render

  const theme = useMemo(() => buildTheme(scheme, fontsLoaded, reduced, lang), [scheme, fontsLoaded, reduced, lang]);

  // Urdu is right-to-left. The native layout direction only changes on a fresh
  // start, so restart once when it doesn't match — guarded so a runtime that
  // ignores forceRTL can never get stuck in a restart loop.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      if (!syncDirection(lang)) {
        AsyncStorage.removeItem(RTL_GUARD_KEY).catch(() => {});
        return;
      }
      const tried = await AsyncStorage.getItem(RTL_GUARD_KEY).catch(() => null);
      if (cancelled || tried === lang) return;
      await AsyncStorage.setItem(RTL_GUARD_KEY, lang).catch(() => {});
      if (!cancelled) restartApp();
    })();
    return () => { cancelled = true; };
  }, [ready, lang]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Switch app language. The choice is written to storage first, because moving
 * between English and Urdu flips the layout direction and restarts the app
 * (the restart is triggered by the direction sync in ThemeProvider).
 * Also saved to the user's profile (when logged in) so push notifications are
 * written in the language they actually read.
 */
export function useChangeLanguage() {
  const { settings, update } = useSettings();
  return useCallback(async lang => {
    await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...settings, language: lang })).catch(() => {});
    update({ language: lang });
    usersApi.setLanguage(lang); // non-fatal; a logged-out visitor simply 401s
  }, [settings, update]);
}

/** Translation helpers bound to the current language (re-renders when it changes). */
export function useI18n() {
  const { lang, isRTL } = useContext(ThemeContext);
  return useMemo(() => ({ tr: translate, trp: translatePlural, lang, isRTL }), [lang, isRTL]);
}

/**
 * Memoised StyleSheet factory bound to the current theme.
 *   const useStyles = makeStyles(t => ({ root: { backgroundColor: t.colors.surface } }));
 *   const st = useStyles();
 */
export function makeStyles(factory) {
  return function useStyles() {
    const theme = useTheme();
    return useMemo(() => factory(theme), [theme]);
  };
}
