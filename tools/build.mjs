// Build FormPilot:  node tools/build.mjs
// Concatenates src/*.js into one self-contained bundle, minifies it (if terser is installed) and writes
//   dist/formpilot.js           readable bundle
//   dist/formpilot.min.js       minified bundle (what the loader / CDN serves)
//   dist/bookmarklet.txt        full self-contained  javascript:  URL
//   dist/formpilot.user.js      userscript (Tampermonkey / Violentmonkey) that auto-shows a small pill on mapped pages
//   site/                       static site: installer page (index.html) + practice form + files above
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const files = readdirSync(join(root, 'src')).filter(f => f.endsWith('.js')).sort();
const body = files.map(f => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const banner = `/*! FormPilot ${pkg.version} · MIT · ${(pkg.repository && pkg.repository.url) || "https://github.com/"} · fills any web form from your spreadsheet */\n`;
const bundle = banner + '(function FPMAIN(){\n"use strict";\n' + body.replace(/const FP_VERSION = '[^']*'/, `const FP_VERSION = '${pkg.version}'`) + '\n})();\n';

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/formpilot.js'), bundle);

let min = bundle, minified = false;
try {
  const { minify } = await import('terser');
  const r = await minify(bundle, { compress: { passes: 2 }, mangle: { reserved: ['FPMAIN'] }, format: { ascii_only: true, comments: /^!/ } });
  if (r.code) { min = r.code; minified = true; }
} catch (e) {
  if (!process.argv.includes('--allow-unminified')) { console.error('\nterser is not installed, so the bookmark would be 40% bigger than intended.\nRun `npm install` first (or pass --allow-unminified).'); process.exit(1); }
  console.warn('terser not available -> shipping the unminified bundle');
}
writeFileSync(join(root, 'dist/formpilot.min.js'), min);

const jsUrl = code => 'javascript:' + code.replace(/[%#\n\r\u0080-\u{10ffff}]/gu, c => encodeURIComponent(c));
const plainBookmarklet = jsUrl(min.replace(/^\/\*![\s\S]*?\*\/\s*/, '') + ';void 0');
// Firefox refuses to save bookmarks longer than 65,536 characters, so the real bookmark carries the code gzip-compressed
// and unpacks it itself (DecompressionStream: Chrome 80+, Firefox 113+, Safari 16.4+). Same loader as src/60-store.js gzLoader().
const gzLoader = b64 => 'javascript:(async()=>{try{var b=Uint8Array.from(atob("' + b64 + '"),function(c){return c.charCodeAt(0)});var t=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();(0,eval)(t)}catch(e){alert("FormPilot could not start: "+e.message)}})();void 0';
const bookmarklet = gzLoader(gzipSync(Buffer.from(min.replace(/^\/\*![\s\S]*?\*\/\s*/, '') + ';void 0', 'utf8'), { level: 9 }).toString('base64'));
if (bookmarklet.length > 60000) { console.error('Bookmark is ' + bookmarklet.length + ' characters; Firefox only accepts up to 65,536.'); process.exit(1); }
writeFileSync(join(root, 'dist/bookmarklet-plain.txt'), plainBookmarklet);
writeFileSync(join(root, 'dist/bookmarklet.txt'), bookmarklet);

const userscript = `// ==UserScript==
// @name         FormPilot
// @namespace    ${(pkg.repository && pkg.repository.url) || 'https://github.com/'}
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
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// IMPORTANT: use function replacers. A plain string replacement treats "$&", "$'" and "$`" specially, and the
// bookmarklet code contains them - that once pasted half of the template into the page.
const repoUrl = String((pkg.repository && pkg.repository.url) || pkg.homepage || 'https://github.com/').replace(/\.git$/, '').replace(/\/$/, '');
const fill = (t, vars) => t.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in vars)) throw new Error('Unknown placeholder {{' + k + '}} in install template'); return vars[k]; });
const tpl = fill(readFileSync(join(root, 'web/install.template.html'), 'utf8'), {
  VERSION: pkg.version, BOOKMARKLET_ATTR: esc(bookmarklet), SIZE_KB: String(Math.round(bookmarklet.length / 1024)),
  REPO: repoUrl, DOCS: repoUrl + '/blob/main/docs',
});
// sanity checks on the generated page
{
  const count = (re) => (tpl.match(re) || []).length;
  const problems = [];
  if (count(/<textarea\b/g) !== count(/<\/textarea>/g)) problems.push('unbalanced <textarea>');
  if (count(/<script\b/g) !== count(/<\/script>/g)) problems.push('unbalanced <script>');
  if (/\{\{\w+\}\}/.test(tpl)) problems.push('unfilled placeholder');
  if (tpl.length > readFileSync(join(root, 'web/install.template.html'), 'utf8').length + 4 * bookmarklet.length) problems.push('page is far larger than expected (text injected twice?)');
  const m = tpl.match(/id="bm" href="([^"]*)"/); if (!m || !m[1].startsWith('javascript:')) problems.push('bookmark link missing');
  if (problems.length) { console.error('Generated site/index.html is broken: ' + problems.join(', ')); process.exit(1); }
}
mkdirSync(join(site, 'img'), { recursive: true });
if (existsSync(join(root, 'web/img'))) for (const f of readdirSync(join(root, 'web/img'))) copyFileSync(join(root, 'web/img', f), join(site, 'img', f));
writeFileSync(join(site, 'index.html'), tpl);
console.log(`FormPilot ${pkg.version}: bundle ${(bundle.length / 1024).toFixed(0)} KB, min ${(min.length / 1024).toFixed(0)} KB${minified ? '' : ' (not minified)'}, bookmarklet ${(bookmarklet.length / 1024).toFixed(0)} KB`);
