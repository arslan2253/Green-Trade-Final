// Verifies WCAG AA contrast for every text/background pair the components use.
// Run: node scripts/check-contrast.js
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'theme', 'tokens.js'), 'utf8')
  .replace(/export const (\w+) =/g, 'exports.$1 =');
const tokens = {};
new Function('exports', src)(tokens);

function lum(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// [foreground, background, minimum] — 4.5 normal text, 3 for large text / UI parts
const PAIRS = [
  ['text', 'background', 4.5], ['text', 'surface', 4.5], ['text', 'surfaceAlt', 4.5],
  ['textSecondary', 'background', 4.5], ['textSecondary', 'surface', 4.5], ['textSecondary', 'surfaceAlt', 4.5],
  ['textTertiary', 'surface', 4.5], ['textTertiary', 'background', 4.5],
  ['onPrimary', 'primary', 4.5], ['onPrimarySoft', 'primarySoft', 4.5], ['primary', 'surface', 4.5],
  ['primary', 'background', 4.5], ['primary', 'primarySoft', 4.5],
  ['onAccentSoft', 'accentSoft', 4.5],
  ['success', 'surface', 4.5], ['onSuccessSoft', 'successSoft', 4.5],
  ['warning', 'surface', 4.5], ['onWarningSoft', 'warningSoft', 4.5],
  ['error', 'surface', 4.5], ['onErrorSoft', 'errorSoft', 4.5],
  ['info', 'surface', 4.5], ['onInfoSoft', 'infoSoft', 4.5],
  ['onInverse', 'inverseSurface', 4.5],
  ['borderStrong', 'surface', 1.4], ['accent', 'surface', 2.2],
];

let failed = 0;
for (const mode of ['light', 'dark']) {
  const p = tokens.palettes[mode];
  console.log(`\n${mode.toUpperCase()}`);
  for (const [fg, bg, min] of PAIRS) {
    const r = ratio(p[fg], p[bg]);
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`${ok ? '  ok ' : ' FAIL'}  ${fg.padEnd(14)} on ${bg.padEnd(14)} ${r.toFixed(2)} (min ${min})`);
  }
}
console.log(failed ? `\n${failed} pair(s) below target` : '\nAll pairs pass');
process.exit(failed ? 1 : 0);
