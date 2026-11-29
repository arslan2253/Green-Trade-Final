// Rendering for text the server writes (notifications, flag/warning reasons).
// The server stores English sentences plus, for new rows, translation keys:
//   notifications: title_key / body_key (English templates) + params (JSONB)
//   land_plots:    flag_codes / warning_codes ([{ key, params }], index-aligned
//                  with flag_reasons / warning_reasons)
// Keys are translated with tr(); rows without keys (old data, or free text
// written by people) keep their stored English, exactly as written.
import { tr } from './i18n';

// Some stored flag sentences end with "[source: …]" — an internal detail that
// farmers should never see. Keys never contain it; legacy English text does.
const stripSource = s => String(s ?? '').replace(/\s*\[source:[^\]]*\]\s*/g, '').trim();

/**
 * Localise a server-stored reason list for display.
 *   reasons — the English strings (flag_reasons / warning_reasons)
 *   codes   — [{ key, params }] written alongside them (flag_codes / warning_codes)
 * Old rows have no codes and fall back to the (source-stripped) English text.
 */
export function localizedReasons(reasons, codes) {
  const list = Array.isArray(reasons) ? reasons : [];
  return list.map((reason, i) => {
    const code = Array.isArray(codes) ? codes[i] : null;
    if (code?.key) return tr(code.key, code.params || {});
    return stripSource(reason);
  });
}

/**
 * Localise a notification row for display.
 *   title_key / body_key + params → translated; otherwise the stored English.
 * Message notifications have no body_key: the body is the sender's own words
 * and is shown exactly as typed.
 */
export function localizedNotification(item) {
  const params = item.params || {};
  return {
    title: item.title_key ? tr(item.title_key, params) : item.title,
    body: item.body_key ? tr(item.body_key, params) : item.body,
  };
}
