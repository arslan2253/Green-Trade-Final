// Server-side localisation for push notifications. English text is stored and
// sent as today; users whose profile language is 'ur' get the same message
// rendered from the Urdu dictionary in ./ur.js.
const UR = require('./ur');

const DICTS = { ur: UR };

// Fills {{placeholders}} — kept in sync with the mobile client's interpolator.
function interpolate(template, params = {}) {
  return String(template).replace(/\{\{(\w+)\}\}/g, (_, k) =>
    params[k] == null ? '' : String(params[k])
  );
}

/**
 * Translate a stored message key into the user's language.
 * Falls back to the English key when the language or the entry is missing,
 * so old rows and unknown keys keep working unchanged.
 */
function translate(lang, key, params) {
  if (!key) return key;
  if (lang !== 'ur') return interpolate(key, params);
  const dict = DICTS[lang];
  const s = (dict && dict[key]) || key;
  return interpolate(s, params);
}

module.exports = { translate, interpolate };
