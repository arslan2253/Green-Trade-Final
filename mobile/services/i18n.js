// Lightweight i18n: the English sentence is the key, so untranslated text
// falls back to English instead of showing a broken key. Urdu lives in i18n/ur.js.
//
//   import { tr, trp } from '../services/i18n';   (components: `t` is the theme)
//   tr('Register land')
//   tr('Hello {{name}}', { name })
//   trp(n, '{{count}} credit', '{{count}} credits')
//
// Run `node scripts/check-i18n.js` to list any t('…') key missing an Urdu translation.
import { I18nManager } from 'react-native';
import { getLocales } from 'expo-localization';
import { reloadAppAsync } from 'expo';
import ur from '../i18n/ur';

export const LANGUAGES = [
  { key: 'en', label: 'English', native: 'English' },
  { key: 'ur', label: 'Urdu', native: 'اردو' },
];

const DICTS = { ur };
let current = 'en';

export const isRTLLanguage = lang => lang === 'ur';

/** 'system' | 'en' | 'ur' → 'en' | 'ur' (system follows the phone's first language). */
export function resolveLanguage(pref) {
  if (pref === 'en' || pref === 'ur') return pref;
  try {
    return getLocales()?.[0]?.languageCode === 'ur' ? 'ur' : 'en';
  } catch {
    return 'en';
  }
}

export function setLanguage(lang) { current = lang; }
export function getLanguage() { return current; }
/** BCP-47 locale for Intl formatting. */
export function getLocale() { return current === 'ur' ? 'ur-PK' : 'en-US'; }

function interpolate(s, params) {
  if (!params) return s;
  return s.replace(/\{\{(\w+)\}\}/g, (_, k) => (params[k] == null ? '' : String(params[k])));
}

/** Translate an English sentence into the current language. */
export function t(key, params) {
  const dict = DICTS[current];
  const s = (dict && dict[key]) || key;
  return interpolate(s, params);
}

/**
 * Marks an English string for translation without translating it yet — for text
 * that is stored or matched in English and translated where it's displayed.
 * The checker treats k('…') like t('…').
 */
export const k = s => s;

// Components already call the theme `t` (const t = useTheme()), so they use these names.
export { t as tr, tp as trp };

/** Pick singular/plural English key by count, then translate. `{{count}}` is filled in. */
export function tp(count, one, other, params) {
  return t(Number(count) === 1 ? one : other, { count, ...params });
}

/**
 * Make the native layout direction match the language. Direction can only change
 * on a fresh start, so this returns true when a restart is needed.
 */
export function syncDirection(lang) {
  const rtl = isRTLLanguage(lang);
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return true;
}

export async function restartApp() {
  try {
    await reloadAppAsync('Language changed');
  } catch {
    // Older runtimes: the new direction applies on the next launch.
  }
}
