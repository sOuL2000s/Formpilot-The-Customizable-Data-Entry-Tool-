// Checks that every relative link in the Markdown files points to a file that exists (and, for #anchors, a heading that exists).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skip = new Set(['node_modules', '.git', 'dist', 'site']);
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { if (skip.has(n)) continue; const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.md$/.test(n) && files.push(p); } })(root);
const slug = h => h.toLowerCase().replace(/[`*_~]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');
const anchors = p => new Set([...readFileSync(p, 'utf8').matchAll(/^#{1,6}\s+(.+)$/gm)].map(m => slug(m[1])));
let bad = 0;
for (const f of files) {
  const text = readFileSync(f, 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const link = m[1]; if (/^(https?:|mailto:)/.test(link)) continue;
    const [path, hash] = link.split('#'); const target = path ? resolve(dirname(f), path) : f;
    if (!existsSync(target)) { console.error(`${relative(root, f)}: broken link ${link}`); bad++; continue; }
    if (hash && /\.md$/.test(target) && !anchors(target).has(hash)) { console.error(`${relative(root, f)}: missing anchor ${link}`); bad++; }
  }
}
console.log(`checked ${files.length} Markdown files, ${bad} broken link(s)`); process.exit(bad ? 1 : 0);
