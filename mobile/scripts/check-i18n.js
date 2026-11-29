// Lists every t('…') / tp(n, '…', '…') key used in the app that has no Urdu
// translation in i18n/ur.js, plus keys built from template literals (which
// can't be translated). Exit code 1 if anything is missing.
//   node scripts/check-i18n.js            → report
//   node scripts/check-i18n.js --unused   → also list Urdu entries no code uses
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'i18n', 'ur.js'), 'utf8').replace(/export default/, 'module.exports =');
const m = { exports: {} };
new Function('module', 'exports', src)(m, m.exports);
const ur = m.exports;

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) { if (!['node_modules', 'scripts', 'assets', 'android', 'ios'].includes(f) && !f.startsWith('.')) walk(p); }
    else if (p.endsWith('.js') && !p.endsWith(path.join('services', 'i18n.js'))) files.push(p);
  }
})(root);

// A JS string literal: '…' or "…" with escapes
const STR = String.raw`'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"`;
const unquote = q => new Function(`return ${q}`)();
const used = new Set();
const missing = [];
const templates = [];

for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file);
  const lineOf = i => code.slice(0, i).split('\n').length;
  for (const mt of code.matchAll(new RegExp(String.raw`\b(?:t|tr|k)\(\s*(${STR})`, 'g'))) {
    const key = unquote(mt[1]); used.add(key);
    if (!ur[key]) missing.push(`${rel}:${lineOf(mt.index)}  ${key}`);
  }
  for (const mt of code.matchAll(new RegExp(String.raw`\b(?:tp|trp)\(\s*[^,]+,\s*(${STR})\s*,\s*(${STR})`, 'g'))) {
    for (const q of [mt[1], mt[2]]) {
      const key = unquote(q); used.add(key);
      if (!ur[key]) missing.push(`${rel}:${lineOf(mt.index)}  ${key}`);
    }
  }
  for (const mt of code.matchAll(/\b(?:t|tr)\(\s*`/g)) templates.push(`${rel}:${lineOf(mt.index)}`);
}

let bad = 0;
if (missing.length) { bad += missing.length; console.log(`Missing Urdu (${missing.length}):\n  ` + missing.join('\n  ')); }
if (templates.length) { bad += templates.length; console.log(`Template-literal keys (use {{params}} instead):\n  ` + templates.join('\n  ')); }
const placeholders = Object.entries(ur).filter(([en, u]) => {
  const a = (en.match(/\{\{\w+\}\}/g) || []).sort().join();
  const b = (u.match(/\{\{\w+\}\}/g) || []).sort().join();
  return a !== b;
});
if (placeholders.length) { bad += placeholders.length; console.log('Placeholder mismatch:\n  ' + placeholders.map(([k]) => k).join('\n  ')); }
if (process.argv.includes('--unused')) {
  const unused = Object.keys(ur).filter(k => !used.has(k));
  console.log(`Unused Urdu entries (${unused.length}) — may be used dynamically (e.g. status labels):\n  ` + unused.join('\n  '));
}
console.log(bad ? `\n${bad} problem(s)` : `All ${used.size} translated strings have Urdu`);
process.exit(bad ? 1 : 0);
