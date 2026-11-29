// Lists imported names that are never used in the file. Run: node scripts/check-unused-imports.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', 'android', 'ios', '.expo', 'scripts', 'assets']);
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.js') && !/components[\\/]ui[\\/](icons|index)\.js$/.test(p) && !/theme[\\/]index\.js$/.test(p)) files.push(p);
  }
})(root);

let count = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const body = src.replace(/^import[\s\S]*?from\s*['"][^'"]+['"];?/gm, '');
  for (const m of src.matchAll(/import\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"][^'"]+['"]/g)) {
    const names = [];
    if (m[1]) names.push(m[1]);
    if (m[2]) m[2].split(',').forEach(x => { const n = x.trim().split(/\s+as\s+/).pop().trim(); if (n) names.push(n); });
    for (const n of names) {
      if (n === 'React') continue; // JSX runtime
      if (!new RegExp(`\\b${n.replace(/\$/g, '\\$')}\\b`).test(body)) {
        console.log(`${path.relative(root, f)}: unused import '${n}'`);
        count++;
      }
    }
  }
}
console.log(count ? `\n${count} unused import(s)` : 'No unused imports');
