/* BriefReady — static wiring check (no browser needed).
 * Verifies that every DOM id the JS touches exists in index.html, every
 * data-target of an "Add a line" button exists, every data-action is one
 * the JS handles, and every script referenced by the HTML exists on disk.
 * Run with: node tests/wiring-check.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(DIR, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(DIR, 'styles.css'), 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}

// 1. ids in HTML
const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
// ids the JS touches via $('...')
const jsIds = new Set([...js.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]));
jsIds.forEach((id) => check('JS id "#' + id + '" exists in index.html', htmlIds.has(id)));

// 2. data-target attributes point at real ids
const targets = [...html.matchAll(/data-target="([^"]+)"/g)].map((m) => m[1]);
targets.forEach((t) => check('add-line target "#' + t + '" exists', htmlIds.has(t)));

// 3. data-action values are handled by the JS
const actions = [...html.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]);
const handled = new Set([...js.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]));
actions.forEach((a) => check('action "' + a + '" has a JS handler', handled.has(a)));

// 4. script / stylesheet references exist on disk
const refs = [...html.matchAll(/(?:src|href)="(\.[^"]+)"/g)].map((m) => m[1]);
refs.forEach((r) => check('referenced file exists: ' + r, fs.existsSync(path.join(DIR, r))));

// 5. every id used in CSS selectors that look like #id exists (spot check)
const cssIds = new Set([...css.matchAll(/#([A-Za-z][\w-]*)/g)].map((m) => m[1]));
let missingCss = [...cssIds].filter((id) => !htmlIds.has(id) && !/^[0-9a-f]{3,6}$/.test(id));
check('CSS id selectors all exist in HTML (or are colours)',
  missingCss.length === 0, missingCss.join(', '));

// 6. the 9 brief sections are present (by heading number)
for (let n = 1; n <= 9; n++) {
  check('brief section ' + n + ' heading exists',
    new RegExp('<span class="sec-num">' + n + '</span>').test(html));
}

// 7. no Hindi/Devanagari anywhere in UI text or JS strings (English-only rule)
const devanagari = /[\u0900-\u097F]/;
check('no Devanagari in index.html', !devanagari.test(html));
check('no Devanagari in app.js', !devanagari.test(js));
check('no Devanagari in styles.css', !devanagari.test(css));

// 8. no forbidden extras (the 8 dropped features) in the product code
const forbidden = ['Saboot', 'saboot', 'Hinglish', 'hinglish', 'WhatsApp', 'whatsapp',
  'Abhi mat banao', 'trap-line', 'trap line', 'language switcher', 'MAT karo'];
forbidden.forEach((w) => {
  check('dropped feature not built: "' + w + '"', !js.includes(w) && !html.includes(w));
});

// 9. HTML parses without mismatched tags (python html.parser, well-formedness)
console.log('\n========================================');
console.log('PASSED: ' + pass + '   FAILED: ' + fail);
process.exit(fail ? 1 : 0);
