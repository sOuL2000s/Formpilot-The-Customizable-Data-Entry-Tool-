// Build FormPilot:  node tools/build.mjs
// Concatenates src/*.js into one self-contained bundle, minifies it (if terser is installed) and writes
//   dist/formpilot.js           readable bundle
//   dist/formpilot.min.js       minified bundle (what the loader / CDN serves)
//   dist/bookmarklet.txt        full self-contained  javascript:  URL
//   dist/formpilot.user.js      userscript (Tampermonkey / Violentmonkey) that auto-shows a small pill on mapped pages
//   site/                       static site: installer page (index.html) + practice form + files above
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const files = readdirSync(join(root, 'src')).filter(f => f.endsWith('.js')).sort();
const body = files.map(f => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const banner = `/*! FormPilot ${pkg.version} · MIT · https://github.com/YOUR-NAME/formpilot · fills any web form from your spreadsheet */\n`;
const bundle = banner + '(function FPMAIN(){\n"use strict";\n' + body.replace(/const FP_VERSION = '[^']*'/, `const FP_VERSION = '${pkg.version}'`) + '\n})();\n';

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/formpilot.js'), bundle);

let min = bundle, minified = false;
try {
  const { minify } = await import('terser');
  const r = await minify(bundle, { compress: { passes: 2 }, mangle: { reserved: ['FPMAIN'] }, format: { ascii_only: true, comments: /^!/ } });
  if (r.code) { min = r.code; minified = true; }
} catch (e) { console.warn('terser not available -> shipping the unminified bundle (run `npm install` for a smaller bookmark)'); }
writeFileSync(join(root, 'dist/formpilot.min.js'), min);

const jsUrl = code => 'javascript:' + code.replace(/[%#\n\r\u0080-\u{10ffff}]/gu, c => encodeURIComponent(c));
const bookmarklet = jsUrl(min.replace(/^\/\*![\s\S]*?\*\/\s*/, '') + ';void 0');
writeFileSync(join(root, 'dist/bookmarklet.txt'), bookmarklet);

const userscript = `// ==UserScript==
// @name         FormPilot
// @namespace    https://github.com/
// @version      ${pkg.version}
// @description  Fill any web form from your spreadsheet. Shows a small pill on pages you have mapped; Alt+Shift+F opens it anywhere.
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==
window.__FP_QUIET = true;
${min.replace(/^\/\*![\s\S]*?\*\/\s*/, '')}
`;
writeFileSync(join(root, 'dist/formpilot.user.js'), userscript);

// ---- static site (GitHub Pages) ----
const site = join(root, 'site');
rmSync(site, { recursive: true, force: true }); mkdirSync(site, { recursive: true });
for (const f of ['formpilot.min.js', 'formpilot.js', 'formpilot.user.js', 'bookmarklet.txt']) copyFileSync(join(root, 'dist', f), join(site, f));
copyFileSync(join(root, 'web/playground.html'), join(site, 'playground.html'));
const exDir = join(root, 'examples'); mkdirSync(join(site, 'examples'), { recursive: true });
for (const f of readdirSync(exDir)) if (/\.(csv|json)$/.test(f)) copyFileSync(join(exDir, f), join(site, 'examples', f));
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let tpl = readFileSync(join(root, 'web/install.template.html'), 'utf8');
tpl = tpl.replace(/\{\{VERSION\}\}/g, pkg.version).replace('{{BOOKMARKLET_ATTR}}', esc(bookmarklet)).replace('{{BOOKMARKLET_TEXT}}', esc(bookmarklet)).replace('{{SIZE_KB}}', String(Math.round(bookmarklet.length / 1024)));
writeFileSync(join(site, 'index.html'), tpl);
console.log(`FormPilot ${pkg.version}: bundle ${(bundle.length / 1024).toFixed(0)} KB, min ${(min.length / 1024).toFixed(0)} KB${minified ? '' : ' (not minified)'}, bookmarklet ${(bookmarklet.length / 1024).toFixed(0)} KB`);
