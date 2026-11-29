// Consistent, human-friendly formatting for numbers, money and dates.
// Follows the app language (English / Urdu). Digits stay Western (0–9), which is
// what Pakistani currency, CNIC and phone numbers use in everyday Urdu.
import { getLanguage, getLocale, t } from './i18n';

const num = v => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const urdu = () => getLanguage() === 'ur';
// Numbers are always grouped the international way so prices read the same in both languages.
const fmt = (n, opts) => n.toLocaleString('en-US', opts);

/** $1,234.50 — always 2 decimals for money; compact for big values when asked. */
export function money(v, { compact = false } = {}) {
  const n = num(v);
  if (compact && Math.abs(n) >= 10000) {
    return `$${fmt(n / 1000, { maximumFractionDigits: 1 })}k`;
  }
  return `$${fmt(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 12.4 t CO₂ */
export function tons(v, { unit = true } = {}) {
  const n = num(v);
  const s = fmt(n, { maximumFractionDigits: n >= 100 ? 0 : 2 });
  if (!unit) return s;
  return urdu() ? `${s} ٹن CO₂` : `${s} t CO₂`;
}

export function acres(v) {
  if (v == null || v === '') return '—';
  const s = fmt(num(v), { maximumFractionDigits: 2 });
  return urdu() ? `${s} ایکڑ` : `${s} acres`;
}

const UR_MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

/**
 * Locale date. Urdu month names are spelled out here rather than trusting the
 * device's Intl data, which is incomplete for Urdu on some Android phones.
 */
export function date(v, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  if (!urdu()) return d.toLocaleDateString('en-US', opts);
  const parts = [];
  if (opts.day) parts.push(String(d.getDate()));
  if (opts.month) parts.push(UR_MONTHS[d.getMonth()]);
  if (opts.year) parts.push(String(d.getFullYear()));
  return parts.join(' ');
}

export function time(v) {
  if (!v) return '';
  const d = new Date(v);
  if (!urdu()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const period = h < 12 ? 'صبح' : h < 17 ? 'دوپہر' : h < 20 ? 'شام' : 'رات';
  return `${h % 12 || 12}:${m} ${period}`;
}

export function timeAgo(v) {
  if (!v) return '';
  const diff = Math.floor((Date.now() - new Date(v).getTime()) / 1000);
  if (diff < 60) return t('Just now');
  if (diff < 3600) return t('{{n}}m ago', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('{{n}}h ago', { n: Math.floor(diff / 3600) });
  if (diff < 604800) return t('{{n}}d ago', { n: Math.floor(diff / 86400) });
  return date(v, { day: 'numeric', month: 'short' });
}

/** Calendar-day label: Today / Yesterday / 3 Mar */
export function dayLabel(v) {
  const d = new Date(v);
  const today = new Date();
  const startOf = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (days === 0) return t('Today');
  if (days === 1) return t('Yesterday');
  return date(d, { day: 'numeric', month: 'short', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : null) });
}

export function greeting() {
  const h = new Date().getHours();
  return t(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
}

export function firstName(name = '') {
  return String(name).trim().split(/\s+/)[0] || '';
}

export { getLocale };
export const toNumber = num;
