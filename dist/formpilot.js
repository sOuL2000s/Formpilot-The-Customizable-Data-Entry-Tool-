/*! FormPilot 1.0.2 · MIT · https://github.com/sOuL2000s/Formpilot-The-Customizable-Data-Entry-Tool- · fills any web form from your spreadsheet */
(function FPMAIN(){
"use strict";
/* ───────── FormPilot · 00 util ───────── */
const FP_VERSION = '1.0.2';
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
/** lowercase, accent-free, punctuation-free (Unicode aware, so Bengali/Hindi/etc. labels still work) */
const norm = s => clean(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = (() => { let n = 0; return p => (p || 'id') + (++n).toString(36) + Math.random().toString(36).slice(2, 5); })();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function bigrams(s) { const t = s.replace(/ /g, ''), m = new Map(); for (let i = 0; i < t.length - 1; i++) { const g = t.substr(i, 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
function dice(a, b) {
  const A = bigrams(a), B = bigrams(b); let inter = 0, ta = 0, tb = 0;
  A.forEach(v => ta += v); B.forEach(v => tb += v);
  A.forEach((v, k) => { if (B.has(k)) inter += Math.min(v, B.get(k)); });
  return ta + tb ? 2 * inter / (ta + tb) : 0;
}
/** fuzzy similarity 0..1 between two phrases (token overlap, bigram dice, containment) */
function sim(a, b) {
  const x = norm(a), y = norm(b); if (!x || !y) return 0; if (x === y) return 1;
  const tx = x.split(' '), ty = y.split(' '), sy = new Set(ty);
  const jac = tx.filter(t => sy.has(t)).length / new Set([...tx, ...ty]).size;
  const cont = (x.includes(y) || y.includes(x)) ? Math.min(x.length, y.length) / Math.max(x.length, y.length) : 0;
  return Math.max(dice(x, y), jac, cont * 0.9);
}

/** tiny DOM builder */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'placeholder' || k === 'title' || k === 'type' || k === 'rows') { try { e[k] = v; } catch (_) { e.setAttribute(k, v); } }
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}

/** storage that never throws (private windows, sandboxed iframes, quota) */
const _mem = {};
const store = {
  get(area, key) { try { const v = (area === 'session' ? sessionStorage : localStorage).getItem(key); return v == null ? undefined : JSON.parse(v); } catch (e) { return _mem[area + key]; } },
  set(area, key, val) { try { (area === 'session' ? sessionStorage : localStorage).setItem(key, JSON.stringify(val)); delete _mem[area + key]; return true; } catch (e) { _mem[area + key] = val; return false; } },
  del(area, key) { try { (area === 'session' ? sessionStorage : localStorage).removeItem(key); } catch (e) { } delete _mem[area + key]; },
};
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { } t.remove(); return ok;
  }
}
const cssEsc = s => (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^\w\u00a0-\uffff-]/g, c => '\\' + c);
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ───────── FormPilot · 10 data import (CSV / TSV / JSON / XLSX / pasted cells) ───────── */
function parseDelimited(text, d) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') q = true;
    else if (c === d) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
function sniffDelimiter(text) {
  let best = ',', bs = -1;
  for (const d of ['\t', ',', ';', '|']) {
    const rows = parseDelimited(text.slice(0, 30000), d).slice(0, 12); if (!rows.length) continue;
    const n = rows[0].length; if (n < 2) continue;
    const same = rows.filter(r => r.length === n).length, sc = same * 10 + n + (d === '\t' ? 3 : 0);
    if (sc > bs) { bs = sc; best = d; }
  }
  return best;
}

/** rows2d -> {columns, rows}.  Header row optional. Duplicate/empty headers are made unique. */
function buildTable(rows2d, header = true) {
  let rows = rows2d.filter(r => r.some(c => clean(c) !== ''));
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  rows = rows.map(r => Array.from({ length: width }, (_, i) => r[i] == null ? '' : String(r[i]).trim()));
  let cols = header && rows.length ? rows[0].map((c, i) => clean(c) || 'Column ' + (i + 1)) : Array.from({ length: width }, (_, i) => 'Column ' + (i + 1));
  const seen = {}; cols = cols.map(c => { seen[c] = (seen[c] || 0) + 1; return seen[c] > 1 ? c + ' (' + seen[c] + ')' : c; });
  return { columns: cols, rows: header ? rows.slice(1) : rows };
}

function jsonToRows(v) {
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { throw new Error('That is not valid JSON: ' + e.message); } }
  if (v && !Array.isArray(v) && typeof v === 'object') {
    const arrKey = Object.keys(v).find(k => Array.isArray(v[k]));
    if (arrKey && Object.keys(v).length <= 3) v = v[arrKey];
    else if (Object.values(v).every(x => x && typeof x === 'object' && !Array.isArray(x))) v = Object.entries(v).map(([k, o]) => Object.assign({ _key: k }, o));
    else if (Object.values(v).every(Array.isArray)) { const ks = Object.keys(v), n = Math.max(...ks.map(k => v[k].length)); return [ks].concat(Array.from({ length: n }, (_, i) => ks.map(k => v[k][i]))); }
    else v = [v];
  }
  if (!Array.isArray(v)) throw new Error('JSON must be a list of records.');
  if (!v.length) return [];
  if (Array.isArray(v[0])) return v.map(r => r.map(x => x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x)));
  const keys = []; v.forEach(o => Object.keys(o || {}).forEach(k => { if (!keys.includes(k)) keys.push(k); }));
  return [keys].concat(v.map(o => keys.map(k => { const x = (o || {})[k]; return x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); })));
}

/* ---- minimal XLSX reader (zip + DecompressionStream; no libraries) ---- */
const u16 = (v, o) => v[o] | v[o + 1] << 8, u32 = (v, o) => (v[o] | v[o + 1] << 8 | v[o + 2] << 16 | v[o + 3] << 24) >>> 0;
async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
}
async function unzip(buf) {
  const v = new Uint8Array(buf); let e = -1;
  for (let i = v.length - 22; i >= Math.max(0, v.length - 66000); i--) if (u32(v, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Not a valid .xlsx file.');
  const n = u16(v, e + 10); let p = u32(v, e + 16); const files = {};
  for (let i = 0; i < n; i++) {
    if (u32(v, p) !== 0x02014b50) break;
    const method = u16(v, p + 10), csize = u32(v, p + 20), nl = u16(v, p + 28), el = u16(v, p + 30), cl = u16(v, p + 32), lho = u32(v, p + 42);
    const name = new TextDecoder().decode(v.subarray(p + 46, p + 46 + nl));
    const start = lho + 30 + u16(v, lho + 26) + u16(v, lho + 28);
    files[name] = { method, data: v.subarray(start, start + csize) };
    p += 46 + nl + el + cl;
  }
  return files;
}
async function zipText(files, name) {
  const f = files[name]; if (!f) return null;
  const bytes = f.method === 0 ? f.data : await inflateRaw(f.data);
  return new TextDecoder('utf-8').decode(bytes);
}
const colIndex = ref => { let n = 0; for (const c of ref.replace(/[^A-Z]/gi, '').toUpperCase()) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
const BUILTIN_DATE_FMT = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
function excelSerialToStr(x) {
  const ms = Math.round((x - 25569) * 86400000), d = new Date(ms), p = n => String(n).padStart(2, '0');
  const date = d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  return (x % 1) ? date + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) : date;
}
async function parseXlsx(buf) {
  const files = await unzip(buf), X = s => new DOMParser().parseFromString(s, 'application/xml');
  const wb = X(await zipText(files, 'xl/workbook.xml')), rels = X(await zipText(files, 'xl/_rels/workbook.xml.rels'));
  const relMap = {}; rels.querySelectorAll('Relationship').forEach(r => relMap[r.getAttribute('Id')] = r.getAttribute('Target'));
  const shared = []; const ss = await zipText(files, 'xl/sharedStrings.xml');
  if (ss) X(ss).querySelectorAll('si').forEach(si => shared.push([...si.querySelectorAll('t')].map(t => t.textContent).join('')));
  const dateXf = new Set(); const st = await zipText(files, 'xl/styles.xml');
  if (st) {
    const sd = X(st), custom = {}; sd.querySelectorAll('numFmts > numFmt').forEach(n => custom[n.getAttribute('numFmtId')] = n.getAttribute('formatCode'));
    [...sd.querySelectorAll('cellXfs > xf')].forEach((xf, i) => {
      const id = +xf.getAttribute('numFmtId'), code = (custom[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      if (BUILTIN_DATE_FMT.has(id) || (custom[id] && /[dmyhs]/i.test(code) && !/^[#0.,%\s]*$/.test(code))) dateXf.add(i);
    });
  }
  const sheets = [];
  for (const s of wb.querySelectorAll('sheets > sheet')) {
    const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let target = relMap[rid] || ''; target = target.replace(/^\//, ''); if (!/^xl\//.test(target)) target = 'xl/' + target;
    const xml = await zipText(files, target); if (!xml) continue;
    const rows = [];
    X(xml).querySelectorAll('sheetData > row').forEach((rw, ri) => {
      const r = parseInt(rw.getAttribute('r'), 10) - 1; const row = rows[isNaN(r) ? ri : r] = [];
      rw.querySelectorAll('c').forEach(c => {
        const ref = c.getAttribute('r'), t = c.getAttribute('t'), vEl = c.querySelector('v'), v = vEl ? vEl.textContent : '';
        let val = '';
        if (t === 's') val = shared[+v] || ''; else if (t === 'inlineStr') val = [...c.querySelectorAll('t')].map(x => x.textContent).join('');
        else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE'; else if (t === 'str' || t === 'e') val = v;
        else if (v !== '') val = dateXf.has(+c.getAttribute('s')) ? excelSerialToStr(+v) : String(+Number(v).toPrecision(15));
        row[ref ? colIndex(ref) : row.length] = val;
      });
    });
    sheets.push({ name: s.getAttribute('name'), rows: Array.from(rows, r => r ? Array.from(r, c => c == null ? '' : c) : []) });
  }
  if (!sheets.length) throw new Error('No sheets found in that workbook.');
  return sheets;
}

/** Any file or pasted text -> {sheets:[{name, rows}], delimiter?, kind}. Throws friendly errors. */
async function parseAny(input, filename) {
  const name = (filename || '').toLowerCase();
  if (input instanceof ArrayBuffer || ArrayBuffer.isView(input)) {
    const u = new Uint8Array(input.buffer || input);
    if (u[0] === 0x50 && u[1] === 0x4b) return { kind: 'xlsx', sheets: await parseXlsx(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)) };
    if (/\.xls$/.test(name)) throw new Error('Old .xls files are not supported. In Excel choose Save As → .xlsx or CSV.');
    input = new TextDecoder('utf-8').decode(u);
  }
  const text = String(input);
  if (/\.json$/.test(name) || /^\s*[\[{]/.test(text)) { try { return { kind: 'json', sheets: [{ name: 'JSON', rows: jsonToRows(text) }] }; } catch (e) { if (/\.json$/.test(name)) throw e; } }
  const d = sniffDelimiter(text);
  return { kind: 'text', delimiter: d, sheets: [{ name: 'Data', rows: parseDelimited(text, d) }] };
}

/** search rows: every typed word must appear somewhere in the row; best (exact/prefix) matches first */
function searchRows(table, q, limit = 200) {
  const toks = norm(q).split(' ').filter(Boolean); if (!toks.length) return null;
  if (!table._blobs) table._blobs = table.rows.map(r => norm(r.join(' ')));
  const out = [];
  table._blobs.forEach((b, i) => {
    if (!toks.every(t => b.includes(t))) return;
    const cells = table.rows[i].map(norm); let score = 1;
    if (cells.some(c => c === toks.join(' '))) score = 4; else if (cells.some(c => c.startsWith(toks[0]))) score = 2;
    out.push([i, score]);
  });
  out.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return out.slice(0, limit).map(x => x[0]);
}

/** guess what kind of values a column holds (used to improve auto-mapping) */
function inferColumnType(values) {
  const v = values.map(clean).filter(Boolean).slice(0, 60); if (!v.length) return 'empty';
  const frac = f => v.filter(f).length / v.length;
  if (frac(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) > .8) return 'email';
  if (frac(x => /^https?:\/\//i.test(x)) > .8) return 'url';
  if (frac(x => /^(yes|no|y|n|true|false|1|0)$/i.test(x)) === 1) return 'yesno';
  if (frac(x => /^(male|female|m|f|other|transgender|non-binary)$/i.test(x)) === 1) return 'gender';
  if (frac(x => parseDate(x, 'DMY') && /[-\/. ]|[a-z]/i.test(x) && !/^\d+(\.\d+)?$/.test(x)) > .8) return 'date';
  if (frac(x => /^\+?[\d\s\-()]{8,16}$/.test(x) && x.replace(/\D/g, '').length >= 8) > .8) return 'phone';
  if (frac(x => /^-?[\d,]*\.?\d+$/.test(x)) > .9) return 'number';
  if (v.reduce((a, x) => a + x.length, 0) / v.length > 60) return 'longtext';
  return 'text';
}

/* ───────── FormPilot · 20 values: dates, templates, filters ───────── */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MON3 = MONTHS.map(m => m.slice(0, 3));

/** parse many date notations -> {y,m,d,H,M} or null. order = 'DMY' | 'MDY' | 'YMD' for ambiguous numeric dates */
function parseDate(s, order) {
  s = clean(s); if (!s) return null; order = order || 'DMY';
  let m, y, mo, d, H = 0, M = 0;
  const tm = s.match(/[T\s](\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (tm) { H = +tm[1]; M = +tm[2]; if (tm[3]) { if (/pm/i.test(tm[3]) && H < 12) H += 12; if (/am/i.test(tm[3]) && H === 12) H = 0; } s = s.slice(0, tm.index); }
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2}|\d{4})$/))) {
    let a = +m[1], b = +m[2]; y = +m[3]; if (y < 100) y += y < 70 ? 2000 : 1900;
    if (a > 12) { d = a; mo = b; } else if (b > 12) { d = b; mo = a; } else if (order === 'MDY') { mo = a; d = b; } else { d = a; mo = b; }
  }
  else if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-\/.,]+([A-Za-z]{3,9})[\s\-\/.,]+(\d{2,4})$/))) { d = +m[1]; mo = MON3.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; y = +m[3]; if (y < 100) y += y < 70 ? 2000 : 1900; }
  else if ((m = s.match(/^([A-Za-z]{3,9})[\s\-\/.,]+(\d{1,2})(?:st|nd|rd|th)?[\s,.\-\/]+(\d{2,4})$/))) { mo = MON3.indexOf(m[1].slice(0, 3).toLowerCase()) + 1; d = +m[2]; y = +m[3]; if (y < 100) y += y < 70 ? 2000 : 1900; }
  else if (/^\d{5}(\.\d+)?$/.test(s) && +s > 20000 && +s < 80000) { const t = excelSerialToStr(+s).split(/[- :]/); y = +t[0]; mo = +t[1]; d = +t[2]; if (t[3]) { H = +t[3]; M = +t[4]; } }
  else return null;
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1000)) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCMonth() !== mo - 1) return null;
  return { y, m: mo, d, H, M };
}
function formatDate(p, fmt) {
  const z = (n, l) => String(n).padStart(l || 2, '0');
  return fmt.replace(/YYYY|YY|MMMM|MMM|MM|M|DD|D|HH|mm/g, t => ({
    YYYY: z(p.y, 4), YY: z(p.y % 100), MMMM: MONTHS[p.m - 1][0].toUpperCase() + MONTHS[p.m - 1].slice(1), MMM: MON3[p.m - 1][0].toUpperCase() + MON3[p.m - 1].slice(1),
    MM: z(p.m), M: p.m, DD: z(p.d), D: p.d, HH: z(p.H), mm: z(p.M)
  }[t]));
}

const titleCase = s => s.toLowerCase().replace(/(^|[\s\-'.(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
/** template filters, used as {Column|filter:arg|filter2} */
const FILTERS = {
  trim: v => v.trim(), upper: v => v.toUpperCase(), lower: v => v.toLowerCase(), title: titleCase,
  upperfirst: v => v.charAt(0).toUpperCase() + v.slice(1),
  digits: v => v.replace(/\D+/g, ''), num: v => v.replace(/[^\d.\-]/g, ''), int: v => { const n = parseFloat(v.replace(/[^\d.\-]/g, '')); return isNaN(n) ? '' : String(Math.round(n)); },
  round: (v, a) => { const n = parseFloat(v.replace(/[^\d.\-]/g, '')); return isNaN(n) ? '' : String(+n.toFixed(+a || 0)); },
  nospace: v => v.replace(/\s+/g, ''), collapse: v => clean(v),
  first: v => clean(v).split(' ')[0] || '', last: v => { const t = clean(v).split(' '); return t.length > 1 ? t[t.length - 1] : ''; },
  rest: v => clean(v).split(' ').slice(1).join(' '), initials: v => clean(v).split(' ').map(w => w[0] || '').join('').toUpperCase(),
  pad: (v, a) => { const [n, c] = String(a).split(','); return v === '' ? '' : v.padStart(+n || 0, c === undefined ? '0' : c); },
  slice: (v, a) => { const [s, e] = String(a).split(',').map(x => x === '' || x === undefined ? undefined : +x); return v.slice(s, e); },
  replace: (v, a) => { const i = String(a).indexOf(','); return i < 0 ? v : v.split(a.slice(0, i)).join(a.slice(i + 1)); },
  default: (v, a) => v === '' ? String(a) : v, when: (v, a) => v === '' ? '' : String(a),
  prefix: (v, a) => v === '' ? '' : a + v, suffix: (v, a) => v === '' ? '' : v + a,
  date: (v, a, cx) => { const p = parseDate(v, cx.dateOrder); return p ? formatDate(p, a || 'YYYY-MM-DD') : v; },
  yes: v => /^(y|yes|true|1|x|✓|checked)$/i.test(v.trim()) ? 'yes' : 'no',
  phone10: v => { const d = v.replace(/\D+/g, ''); return d.length > 10 ? d.slice(-10) : d; },
};
const FILTER_HELP = {
  trim: 'remove outer spaces', upper: 'UPPERCASE', lower: 'lowercase', title: 'Title Case', upperfirst: 'Capitalise first letter', digits: 'keep digits only', num: 'keep number characters', int: 'round to whole number', round: 'round:2 → decimals',
  nospace: 'remove all spaces', collapse: 'squash spaces', first: 'first word', last: 'last word', rest: 'all but first word', initials: 'first letters', pad: 'pad:6 or pad:6,0 → left pad', slice: 'slice:0,3 → substring',
  replace: 'replace:a,b → swap text', default: 'default:N/A → if empty', when: 'when:Yes → output this only if not empty', prefix: 'prefix:+91 ', suffix: 'suffix:%', date: 'date:DD/MM/YYYY → reformat dates', yes: 'make yes/no', phone10: 'last 10 digits'
};

/** find a column by exact name, then case/space/punctuation-insensitive */
function colLookup(cols, name) {
  let i = cols.indexOf(name); if (i >= 0) return i;
  const n = norm(name); i = cols.findIndex(c => norm(c) === n); if (i >= 0) return i;
  return -1;
}
/** render "{First} {Last|upper}" against a row. Returns {text, missing:[unknown columns]} */
function render(tpl, row, cols, cx) {
  cx = cx || {}; const missing = [];
  const text = String(tpl == null ? '' : tpl).replace(/\{([^{}]+)\}/g, (all, inner) => {
    const parts = inner.split('|'), head = parts[0].trim(); let v;
    if (head === '#') v = String((cx.index || 0) + 1);
    else if (head.toLowerCase() === 'today') v = formatDate(((d) => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), H: d.getHours(), M: d.getMinutes() }))(new Date()), 'YYYY-MM-DD');
    else { const i = colLookup(cols, head); if (i < 0) { missing.push(head); return ''; } v = row[i] == null ? '' : String(row[i]); }
    for (const f of parts.slice(1)) {
      const k = f.indexOf(':'), name = (k < 0 ? f : f.slice(0, k)).trim(), arg = k < 0 ? undefined : f.slice(k + 1);
      if (FILTERS[name]) v = FILTERS[name](v, arg, cx);
    }
    return v;
  });
  return { text, missing };
}
/** is this mapping source a plain single column?  returns column name or null */
const plainColumn = tpl => { const m = /^\{([^{}|]+)\}$/.exec(String(tpl || '').trim()); return m ? m[1].trim() : null; };

/** post-format picked from the "Format" menu (applied after the template) */
const FORMATS = { '': 'As is', upper: 'UPPERCASE', lower: 'lowercase', title: 'Title Case', digits: 'Digits only', num: 'Number (strip , and text)', date: 'Date (auto format)', phone10: 'Phone (last 10 digits)', trim: 'Trim spaces' };
function applyFormat(v, fmt, cx) {
  if (!fmt || v === '') return v;
  if (fmt === 'date') {
    const p = parseDate(v, cx.dateOrder); if (!p) return v;
    if (cx.targetType === 'date') return formatDate(p, 'YYYY-MM-DD');
    if (cx.targetType === 'datetime-local') return formatDate(p, 'YYYY-MM-DD') + 'T' + formatDate(p, 'HH:mm');
    return formatDate(p, cx.dateOut || 'DD/MM/YYYY');
  }
  return FILTERS[fmt] ? FILTERS[fmt](v, undefined, cx) : v;
}

/* ───────── FormPilot · 30 scan: find fields, understand their labels, describe & re-find them ───────── */
const FIELD_SEL = 'input,select,textarea,[contenteditable=""],[contenteditable="true"],[role="textbox"],[role="combobox"]';
const SKIP_TYPES = /^(hidden|submit|button|reset|image|file)$/i;
const HOST_ID = 'formpilot-host';

/** every element on the page, including open shadow roots and same-origin iframes, in document order */
function allElements(root, out) {
  out = out || [];
  root.querySelectorAll('*').forEach(el => {
    if (el.id === HOST_ID) return;
    out.push(el);
    if (el.shadowRoot) allElements(el.shadowRoot, out);
    if (el.tagName === 'IFRAME' || el.tagName === 'FRAME') { try { const d = el.contentDocument; if (d && d.documentElement) allElements(d, out); } catch (e) { /* cross-origin */ } }
  });
  return out;
}
function isFieldEl(el) {
  const t = el.tagName;
  if (el.disabled) return false;
  if (t === 'INPUT') return !SKIP_TYPES.test(el.type || 'text');
  if (t === 'SELECT' || t === 'TEXTAREA') return true;
  return el.matches && el.matches('[contenteditable=""],[contenteditable="true"],[role="textbox"],[role="combobox"]') && !el.closest('input,select,textarea');
}
function isVisible(el) {
  if (!el.isConnected) return false;
  const r = el.getClientRects(); if (!r.length) return false;
  const w = el.ownerDocument.defaultView || window, cs = w.getComputedStyle(el);
  if (cs.visibility === 'hidden' || cs.display === 'none') return false;
  return r[0].width > 0 || r[0].height > 0 || r.length > 0 && el.tagName === 'INPUT' && /^(radio|checkbox)$/.test(el.type);
}

const SKIP_TAG = /^(INPUT|SELECT|TEXTAREA|SCRIPT|STYLE|SVG|NOSCRIPT|OPTION|BUTTON)$/i;
function textExcl(node) {
  if (!node) return ''; let out = '';
  (function w(n) {
    if (n.nodeType === 3) { out += n.nodeValue; return; } if (n.nodeType !== 1) return;
    if (SKIP_TAG.test(n.tagName) || n.id === HOST_ID) return;
    n.childNodes.forEach(w);
  })(node);
  return clean(out);
}
const tidyLabel = s => clean(String(s).replace(/\s*\((required|optional)\)\s*/ig, ' ').replace(/[*:：]+\s*$/g, '').replace(/^\s*[*]+\s*/, '')).slice(0, 90);
function humanize(s) {
  s = String(s || ''); s = s.split(/[$.\[\]]/).filter(Boolean).pop() || s;
  s = s.replace(/^(ctl\d+|ContentPlaceHolder\d*|MainContent|ctl)_?/i, '').replace(/^(txt|ddl|chk|rb|rbl|cb|lst|tb|inp|input|sel|dd)(?=[A-Z_])/, '');
  return clean(s.replace(/[_\-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'));
}
const fieldsIn = n => n.querySelectorAll ? n.querySelectorAll(FIELD_SEL).length : 0;

/** work out a human label (and sub-label such as a column header) for a field */
function labelInfo(el, group) {
  const doc = el.ownerDocument; let t = '', sub = '';
  const lb = el.getAttribute('aria-labelledby');
  if (lb) t = lb.split(/\s+/).map(i => { const n = doc.getElementById(i); return n ? textExcl(n) : ''; }).join(' ');
  if (!clean(t) && el.labels && el.labels.length && !group) t = [...el.labels].map(textExcl).join(' ');
  if (!clean(t) && el.id) { try { const l = doc.querySelector('label[for="' + cssEsc(el.id) + '"]'); if (l) t = textExcl(l); } catch (e) { } }
  if (!clean(t)) t = el.getAttribute('aria-label') || '';
  const tr = el.closest && el.closest('tr');
  if (!clean(t) && tr) {
    const cells = [...tr.children], own = cells.findIndex(c => c.contains(el));
    let lab = null;
    for (let i = own - 1; i >= 0; i--) if (textExcl(cells[i]) && !fieldsIn(cells[i])) { lab = cells[i]; break; }
    if (!lab) lab = cells.find((c, i) => i !== own && textExcl(c) && !fieldsIn(c));
    if (lab) {
      t = textExcl(lab);
      const table = tr.closest('table'); if (table) {
        const hr = table.tHead && table.tHead.rows[table.tHead.rows.length - 1] || [...table.rows].find(r => r !== tr && r.querySelector('th'));
        if (hr && hr !== tr) { const hc = hr.cells[own]; if (hc && hc !== lab) sub = tidyLabel(textExcl(hc)); }
      }
    }
  }
  if (!clean(t)) {
    let a = el.parentElement;
    for (let i = 0; i < 4 && a; i++, a = a.parentElement) {
      const n = fieldsIn(a); if (n > 6) break;
      const x = textExcl(a); if (x && x.length <= 80) { t = x; break; }
    }
  }
  const ph = el.getAttribute('placeholder') || '';
  if (!clean(t)) t = ph || el.getAttribute('title') || humanize(el.getAttribute('name') || el.id) || '';
  else if (!sub && ph && norm(ph) !== norm(t)) sub = tidyLabel(ph);
  return { label: tidyLabel(t), sub };
}

/** is this element a "section heading"? (used to tell the 10th-marks table from the 12th-marks table) */
function isHeadingLike(el) {
  const t = el.tagName, short = () => { const x = textExcl(el); return x && x.length <= 70 && el.children.length <= 4 && !el.querySelector(FIELD_SEL); };
  if (/^(H[1-6]|LEGEND|CAPTION|SUMMARY)$/.test(t) || el.getAttribute('role') === 'heading') return short();
  if (/^(TH|TD)$/.test(t) && el.colSpan >= 2) return short();
  if (/^(B|STRONG)$/.test(t)) return short() && el.parentElement && textExcl(el.parentElement) === textExcl(el);
  if (el.getAttribute('role') === 'tab') return el.getAttribute('aria-selected') === 'true' && short();
  if (/^(DIV|SPAN|P|A|LI|LABEL)$/.test(t) && /(head|title|legend|caption|banner|section|panel-h|card-h)/i.test(typeof el.className === 'string' ? el.className : '')) return short();
  return false;
}
const precedes = (a, b) => a.getRootNode() === b.getRootNode() && !a.contains(b) && !!(a.compareDocumentPosition(b) & 4);

function cssPath(el) {
  const parts = []; let n = el, d = 0;
  while (n && n.nodeType === 1 && d < 7) {
    if (n.id && /^[A-Za-z][\w\-:.]*$/.test(n.id)) { parts.unshift('#' + cssEsc(n.id)); break; }
    let s = n.tagName.toLowerCase(), i = 1, sib = n; while ((sib = sib.previousElementSibling)) if (sib.tagName === n.tagName) i++;
    parts.unshift(s + ':nth-of-type(' + i + ')'); n = n.parentElement; d++;
  }
  return parts.join('>');
}
const DYNAMIC_ID = /^(ember|react|rc[-_]|mui[-_]|ui-id|:r|__|ng-|id_?\d{3,}|\w*\d{5,})/i;
const stableId = id => id && !DYNAMIC_ID.test(id) ? id : '';

/**
 * scan the page -> [{kind, el, els, label, sub, ctx, name, domId, ph, type, options, nth, key, pos}]
 *   kind: text number date time select multiselect radio checkbox checkgroup textarea rich combo
 */
function scanPage(opts) {
  opts = opts || {};
  const els = allElements(document), heads = els.filter(isHeadingLike);
  const raw = els.filter(isFieldEl);
  const seenGroups = new Set(), fields = [];
  const vis = el => opts.includeHidden || isVisible(el) || (/^(radio|checkbox)$/.test(el.type) && ((el.labels && [...el.labels].some(isVisible)) || (el.parentElement && isVisible(el.parentElement))));
  const sameName = e => [...e.getRootNode().querySelectorAll('input[name="' + cssEsc(e.name) + '"]')].filter(x => x.type === e.type && x.form === e.form);
  for (const el of raw) {
    if (!vis(el)) continue;
    let kind, type = (el.type || '').toLowerCase(), group = null;
    if (el.tagName === 'SELECT') kind = el.multiple ? 'multiselect' : 'select';
    else if (el.tagName === 'TEXTAREA') kind = 'textarea';
    else if (el.tagName === 'INPUT') {
      if (type === 'radio') { if (!el.name) group = [el]; else { const k = (el.form ? 'f' : '') + el.name + '|' + (el.getRootNode() === document ? 'd' : 'x'); if (seenGroups.has(k + (el.form && el.form.id))) continue; seenGroups.add(k + (el.form && el.form.id)); group = sameName(el); } kind = 'radio'; }
      else if (type === 'checkbox') { const g = el.name ? sameName(el) : [el]; if (g.length > 1) { const k = 'c' + el.name + (el.form && el.form.id); if (seenGroups.has(k)) continue; seenGroups.add(k); group = g; kind = 'checkgroup'; } else kind = 'checkbox'; }
      else if (type === 'number' || type === 'range') kind = 'number';
      else if (/^(date|datetime-local|month|week)$/.test(type)) kind = 'date';
      else if (type === 'time') kind = 'time';
      else kind = (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-autocomplete') || el.getAttribute('list')) ? 'combo' : 'text';
    } else kind = el.getAttribute('role') === 'combobox' ? 'combo' : 'rich';
    const f = { kind, type, el, els: group || [el], name: el.getAttribute('name') || '', domId: stableId(el.id), ph: el.getAttribute('placeholder') || '', readOnly: !!(el.readOnly), options: null };
    // label
    if (group) {
      const fs = el.closest('fieldset'), lg = fs && fs.querySelector('legend');
      let t = lg && fieldsIn(fs) === group.length ? textExcl(lg) : '';
      const optTexts = group.map(r => tidyLabel([...(r.labels || [])].map(textExcl).join(' ') || r.getAttribute('aria-label') || '')).filter(Boolean);
      if (!t) {
        for (let a = group[0], i = 0; a && a.nodeType === 1 && i < 5 && !t; a = a.parentElement, i++) {
          const pv = a.previousElementSibling; if (pv && !fieldsIn(pv) && textExcl(pv) && textExcl(pv).length <= 80) t = textExcl(pv);
        }
      }
      if (!t) { let a = group[0].parentElement; for (let i = 0; i < 4 && a; i++, a = a.parentElement) { if (fieldsIn(a) > group.length) break; let x = textExcl(a); optTexts.forEach(o => { x = x.split(o).join(' '); }); x = clean(x); if (x && x.length <= 80 && !/^(yes|no)$/i.test(x)) { t = x; break; } } }
      f.label = tidyLabel(t || humanize(el.name)); f.sub = '';
      f.options = group.map(r => ({ text: tidyLabel([...(r.labels || [])].map(textExcl).join(' ') || r.getAttribute('aria-label') || (r.nextSibling && r.nextSibling.nodeValue) || r.value), value: r.value, el: r }));
      if (f.options.length && f.options.every(o => norm(o.text) === norm(f.label))) f.label = tidyLabel(humanize(el.name));
    } else {
      const li = labelInfo(el); f.label = li.label; f.sub = li.sub;
      if (kind === 'select' || kind === 'multiselect') f.options = [...el.options].map(o => ({ text: clean(o.text), value: o.value, el: o }));
      if (kind === 'checkbox' && !f.label) f.label = humanize(el.name || el.id);
    }
    // section / context
    const fs = el.closest && el.closest('fieldset'), lg = fs && fs.querySelector('legend');
    let ctx = lg && !lg.contains(el) ? textExcl(lg) : '';
    if (!ctx) { for (let i = heads.length - 1; i >= 0; i--) if (precedes(heads[i], el)) { ctx = textExcl(heads[i]); break; } }
    f.ctx = tidyLabel(ctx);
    f.key = norm(f.label) + '|' + norm(f.sub) + '|' + norm(f.ctx);
    f.pos = fields.length;
    fields.push(f);
  }
  const counts = {};
  fields.forEach(f => { f.nth = counts[f.key] = (counts[f.key] === undefined ? 0 : counts[f.key] + 1); });
  fields.forEach(f => { f.nthTotal = counts[f.key] + 1; });
  return fields;
}

/** a portable description of a field: what we store in the mapping */
function describe(f) {
  const d = { label: f.label, kind: f.kind, nth: f.nth };
  if (f.sub) d.sub = f.sub; if (f.ctx) d.ctx = f.ctx;
  if (f.domId) d.id = f.domId; if (f.name) d.name = f.name;
  if (f.ph) d.ph = f.ph; if (f.type) d.type = f.type;
  try { d.css = cssPath(f.el); } catch (e) { }
  return d;
}

/* ---- matching a stored description against the live page ---- */
/** label alternatives: "bengali|bangla"; negative parts "!higher" are allowed for contexts */
function altList(s) { return String(s || '').split('|').map(x => x.trim()).filter(Boolean); }
function labelScore(descLabel, fLabel) {
  const f = norm(fLabel); if (!descLabel) return 0.5; if (!f) return 0;
  let best = 0;
  for (const alt of altList(descLabel)) {
    const a = norm(alt); if (!a) continue;
    if (a === f) return 1;
    if (f.startsWith(a + ' ') || f.endsWith(' ' + a) || (' ' + f + ' ').includes(' ' + a + ' ')) best = Math.max(best, .88);
    else best = Math.max(best, sim(a, f) * .85);
  }
  return best;
}
function ctxScore(descCtx, fCtx) {
  if (!descCtx) return 0; const f = ' ' + norm(fCtx) + ' ', alts = altList(descCtx);
  const neg = alts.filter(a => a[0] === '!').map(a => norm(a.slice(1))), pos = alts.filter(a => a[0] !== '!').map(norm);
  if (neg.some(n => n && f.includes(' ' + n + ' '))) return -1;
  if (!pos.length) return 1;
  if (pos.some(p => p && f.includes(' ' + p + ' '))) return 1;
  return pos.some(p => sim(p, fCtx) > .8) ? .8 : -1;
}
function scoreField(d, f, o) {
  o = o || {}; let s = 0;
  if (d.kind && f.kind && d.kind !== f.kind && !(/^(text|combo|rich|textarea)$/.test(d.kind) && /^(text|combo|rich|textarea)$/.test(f.kind))) s -= 12;
  if (!o.ignoreId && d.id && f.domId === d.id) s += 45;
  if (!o.ignoreId && d.name && f.name === d.name && !/^(ctl\d+|__)/.test(d.name)) s += 12;
  const ls = labelScore(d.label, f.label); s += 32 * ls; if (d.label && ls < .45) s -= 18;
  if (d.sub) { const ss = labelScore(d.sub, f.sub || f.ph); s += ss > .6 ? 8 : -6; }
  if (d.ctx) { const cs = ctxScore(d.ctx, f.ctx); s += cs >= .8 ? 20 : -26; }
  if (!o.ignoreId && d.css && cssPath(f.el) === d.css) s += 12;
  return s;
}
/** -> {field, score, group:[tied candidates in page order]} or null */
function resolveField(d, fields, o) {
  let best = -1e9, scored = [];
  for (const f of fields) { const s = scoreField(d, f, o); scored.push([f, s]); if (s > best) best = s; }
  if (best < 30) return null;
  const group = scored.filter(x => x[1] >= best - 1.5).map(x => x[0]);
  let i = 0;
  if (group.length > 1) { const n = d.nth == null ? 0 : d.nth; i = n < 0 ? group.length + n : n; if (i < 0 || i >= group.length) i = Math.min(Math.max(i, 0), group.length - 1); }
  return { field: group[i], score: best, group, index: i };
}

function getFieldValue(f) {
  const el = f.el;
  switch (f.kind) {
    case 'select': return el.selectedIndex >= 0 ? clean(el.options[el.selectedIndex].text) : '';
    case 'multiselect': return [...el.selectedOptions].map(o => clean(o.text)).join('; ');
    case 'radio': { const c = f.els.find(r => r.checked); return c ? ((f.options.find(o => o.el === c) || {}).text || c.value) : ''; }
    case 'checkbox': return el.checked ? 'yes' : '';
    case 'checkgroup': return f.options.filter(o => o.el.checked).map(o => o.text).join('; ');
    case 'rich': return clean(el.textContent);
    default: return el.value == null ? '' : String(el.value);
  }
}
function fieldTitle(f) { return (f.ctx ? f.ctx + ' › ' : '') + (f.label || '(no label)') + (f.sub ? ' · ' + f.sub : '') + (f.nthTotal > 1 && !f.sub ? ' #' + (f.nth + 1) : ''); }

/* ───────── FormPilot · 40 match: suggest which column belongs to which field ───────── */
const SYN = [
  ['name', 'name|full name|fullname|student name|candidate name|applicant name|customer name|person name|your name|contact name|employee name|patient name|member name'],
  ['first name', 'first name|firstname|fname|given name|forename'], ['middle name', 'middle name|middlename|mname'],
  ['last name', 'last name|lastname|lname|surname|family name'],
  ['email', 'email|e mail|email id|email address|mail id|mail|emailid'],
  ['phone', 'phone|mobile|mobile no|mobile number|phone number|contact|contact no|contact number|telephone|tel|cell|cell phone|whatsapp|whatsapp number'],
  ['dob', 'dob|date of birth|birth date|birthdate|birthday|born on'], ['gender', 'gender|sex'],
  ['address', 'address|street address|address line 1|address 1|residential address|permanent address|current address'],
  ['address2', 'address line 2|address 2|apartment|suite|landmark'], ['city', 'city|town|city town'],
  ['state', 'state|province|region|state province'], ['pin', 'pin|pincode|pin code|zip|zipcode|zip code|postal code|postcode'],
  ['country', 'country|nation|nationality'], ['id', 'id|student id|employee id|emp id|roll no|roll number|registration no|registration number|reg no|enrollment no|enrolment no|member id|customer id|code'],
  ['age', 'age'], ['company', 'company|organization|organisation|employer|firm|business name'], ['job', 'job title|designation|position|occupation|role|profession'],
  ['department', 'department|dept|division|branch'], ['qty', 'quantity|qty|count|units|no of items'], ['price', 'price|rate|cost|unit price|amount|total|value|fee|salary'],
  ['notes', 'notes|remarks|comments|comment|description|message|details|additional information|feedback'], ['date', 'date|date of|on date'],
  ['website', 'website|url|web|site|link|homepage'], ['username', 'username|user name|login|user id|userid'], ['percentage', 'percentage|percent|overall|overall percentage|aggregate|marks percentage'],
];
const SYN_MAP = (() => { const m = {}; SYN.forEach(([k, list]) => list.split('|').forEach(p => m[norm(p)] = k)); return m; })();
const canon = s => { const n = norm(s); if (SYN_MAP[n]) return SYN_MAP[n]; const t = n.replace(/\b(no|number|id)$/, '').trim(); return SYN_MAP[t] || null; };

function fieldDataType(f) {
  const o = (f.options || []).map(x => norm(x.text));
  if (f.type === 'email') return 'email'; if (f.type === 'tel') return 'phone'; if (f.kind === 'date') return 'date';
  if (f.type === 'url') return 'url'; if (f.kind === 'textarea') return 'longtext'; if (f.kind === 'number') return 'number';
  if (o.length && o.every(x => /^(yes|no|y|n|true|false|select|choose|)$/.test(x))) return 'yesno';
  if (o.some(x => /^(male|female)$/.test(x))) return 'gender';
  const c = canon(f.label) || canon(f.name);
  return ({ email: 'email', phone: 'phone', dob: 'date', date: 'date', pin: 'number', age: 'number', qty: 'number', website: 'url', notes: 'longtext' })[c] || 'text';
}
/** score 0..1 for how well a column fits a field */
function matchScore(col, colType, f, bonusCtx) {
  const names = [f.label, humanize(f.name), f.ph].filter(Boolean);
  let s = 0;
  for (const nm of names) {
    const cc = canon(col), cf = canon(nm);
    let x = cc && cf && cc === cf ? .96 : sim(col, nm);
    // column "10th Bengali" vs field label "Bengali" in section "10th": strip section words from the column
    if (f.ctx) { const stripped = norm(col).replace(new RegExp('(^| )(' + altList(norm(f.ctx)).map(a => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')( |$)', 'g'), ' ').trim(); if (stripped && stripped !== norm(col)) x = Math.max(x, sim(stripped, nm) + .08); }
    if (x > s) s = x;
  }
  const ft = fieldDataType(f);
  if (colType && ft !== 'text' && colType !== 'text' && colType !== 'empty') s += colType === ft ? .12 : -.3;
  if (f.kind === 'date' && colType === 'date') s += .1;
  return clamp(s, 0, 1);
}
/** suggest columns for all fields -> Map(fieldIndex -> {col, score}) ; each column is used at most once per section label unless fixed */
function suggestMapping(fields, table) {
  if (!table) return new Map();
  const types = table.columns.map((_, i) => inferColumnType(table.rows.map(r => r[i])));
  const cand = [];
  fields.forEach((f, fi) => table.columns.forEach((c, ci) => { const s = matchScore(c, types[ci], f); if (s >= .5) cand.push({ fi, ci, s }); }));
  cand.sort((a, b) => b.s - a.s);
  const out = new Map(), usedF = new Set(), usedC = new Set();
  for (const c of cand) { if (usedF.has(c.fi) || usedC.has(c.ci + '|' + (fields[c.fi].ctx || ''))) continue; usedF.add(c.fi); usedC.add(c.ci + '|' + (fields[c.fi].ctx || '')); out.set(c.fi, { col: table.columns[c.ci], score: c.s }); }
  return out;
}

/** read back what is currently typed in the page and find which record it is (and which columns it matches) */
function detectRecord(table, mappings, fields, ctx) {
  const scores = new Map(); let used = 0;
  const colN = {}; table.columns.forEach((c, i) => { const vals = new Set(table.rows.map(r => norm(r[i]))); colN[c] = vals.size / Math.max(1, table.rows.length); });
  for (const m of mappings) {
    const col = plainColumn(m.from); if (!col) continue; const ci = colLookup(table.columns, col); if (ci < 0) continue;
    const r = resolveField(m.to, fields); if (!r) continue;
    const cur = norm(getFieldValue(r.field)); if (!cur) continue; used++;
    const weight = colN[table.columns[ci]] || 0; // unique-ish columns (IDs, names) weigh more than e.g. "100"
    table.rows.forEach((row, ri) => { if (norm(row[ci]) === cur) scores.set(ri, (scores.get(ri) || 0) + weight); });
  }
  let best = -1, bs = 0; scores.forEach((s, ri) => { if (s > bs) { bs = s; best = ri; } });
  return best >= 0 && bs >= .5 ? { row: best, score: bs, used } : null;
}

/** "teach by example": the form is already filled in for record #row -> infer mapping from equal values */
function learnFromPage(table, rowIndex, fields) {
  const row = table.rows[rowIndex], found = [];
  fields.forEach((f, fi) => {
    const cur = norm(getFieldValue(f)); if (!cur || f.kind === 'checkbox') return;
    const cands = table.columns.map((c, ci) => ({ c, ci, v: norm(row[ci]) })).filter(x => x.v && x.v === cur);
    if (!cands.length) return;
    cands.forEach(x => x.s = matchScore(x.c, null, f));
    cands.sort((a, b) => b.s - a.s);
    found.push({ fi, col: cands[0].c, score: cands[0].s, ambiguous: cands.length > 1 && cands[0].s - cands[1].s < .1 });
  });
  return found;
}

/* ───────── FormPilot · 50 fill engine ───────── */
const nativeSet = (el, v) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const w = el.ownerDocument.defaultView, P = w ? (el.tagName === 'SELECT' ? w.HTMLSelectElement : el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : w.HTMLInputElement).prototype : proto;
  const d = Object.getOwnPropertyDescriptor(P, 'value'); if (d && d.set) d.set.call(el, v); else el.value = v;
};
function fire(el, type, init) {
  const w = el.ownerDocument.defaultView || window;
  let ev; try { ev = type === 'input' ? new w.InputEvent('input', Object.assign({ bubbles: true, composed: true }, init)) : /^key/.test(type) ? new w.KeyboardEvent(type, Object.assign({ bubbles: true }, init)) : new w.Event(type, { bubbles: true }); } catch (e) { ev = new w.Event(type, { bubbles: true }); }
  el.dispatchEvent(ev);
}
function flash(el, color) {
  if (!el || !el.style) return;
  const t = el.type === 'radio' || el.type === 'checkbox' ? (el.parentElement || el) : el;
  const prev = t.style.getPropertyValue('outline'), prevP = t.style.getPropertyPriority('outline'), prevO = t.style.getPropertyValue('outline-offset');
  t.style.setProperty('outline', '2px solid ' + color, 'important'); t.style.setProperty('outline-offset', '1px', 'important');
  setTimeout(() => { prev ? t.style.setProperty('outline', prev, prevP) : t.style.removeProperty('outline'); prevO ? t.style.setProperty('outline-offset', prevO) : t.style.removeProperty('outline-offset'); }, 1600);
}

const TRUE_RX = /^(y|yes|true|1|x|✓|✔|checked|on|t)$/i, FALSE_RX = /^(n|no|false|0|off|f|unchecked|-)$/i;
const OPT_SYN = { y: 'yes', t: 'yes', true: 'yes', 1: 'yes', n: 'no', f: 'no', false: 'no', 0: 'no', m: 'male', f_: 'female' };
/** choose the best option for a value: exact → word → prefix → contains → fuzzy */
function matchOption(value, options) {
  const v = norm(value); if (!v) return null;
  const syn = x => { const n = norm(x); return OPT_SYN[n] || n; };
  const sv = syn(value);
  const tests = [
    o => norm(o.text) === v || norm(o.value) === v, o => syn(o.text) === sv || syn(o.value) === sv,
    o => /^-?\d+(\.\d+)?$/.test(v) && (parseFloat(o.text) === parseFloat(v) || parseFloat(o.value) === parseFloat(v)),
    o => norm(o.text).startsWith(v) && norm(o.text) !== '', o => v.length > 2 && norm(o.text).includes(v), o => norm(o.text).length > 2 && v.includes(norm(o.text)),
  ];
  for (const t of tests) { const hit = options.filter(t); if (hit.length === 1 || (hit.length > 1 && t === tests[0])) return hit[0]; if (hit.length > 1) return hit[0]; }
  let best = null, bs = 0; options.forEach(o => { const s = sim(o.text, value); if (s > bs) { bs = s; best = o; } });
  return bs >= .72 ? best : null;
}

/** read the current value so it can be restored by Undo */
function snapshot(f) {
  switch (f.kind) {
    case 'select': return { v: f.el.value };
    case 'multiselect': return { v: [...f.el.options].map(o => o.selected) };
    case 'radio': case 'checkgroup': return { v: f.els.map(e => e.checked) };
    case 'checkbox': return { v: f.el.checked };
    case 'rich': return { v: f.el.textContent };
    default: return { v: f.el.value };
  }
}
function restore(f, s) {
  const el = f.el;
  switch (f.kind) {
    case 'select': nativeSet(el, s.v); fire(el, 'input'); fire(el, 'change'); break;
    case 'multiselect': [...el.options].forEach((o, i) => o.selected = s.v[i]); fire(el, 'change'); break;
    case 'radio': case 'checkgroup': f.els.forEach((e, i) => { if (e.checked !== s.v[i]) { e.checked = s.v[i]; fire(e, 'input'); fire(e, 'change'); } }); break;
    case 'checkbox': if (el.checked !== s.v) el.click(); break;
    case 'rich': el.textContent = s.v; fire(el, 'input'); break;
    default: nativeSet(el, s.v); fire(el, 'input'); fire(el, 'change');
  }
}
function setBool(el, want) { if (el.checked !== want) el.click(); if (el.checked !== want) { el.checked = want; fire(el, 'input'); fire(el, 'change'); } }

/** normalise a value for the target control type */
function coerceFor(f, value, cx) {
  const t = f.type;
  if (f.kind === 'date' || t === 'date' || t === 'datetime-local' || t === 'month' || t === 'week') {
    const p = parseDate(value, cx.dateOrder);
    if (p) { if (t === 'datetime-local') return formatDate(p, 'YYYY-MM-DD') + 'T' + formatDate(p, 'HH:mm'); if (t === 'month') return formatDate(p, 'YYYY-MM'); return formatDate(p, 'YYYY-MM-DD'); }
  }
  if (f.kind === 'time') { const m = value.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i); if (m) { let H = +m[1]; if (m[3]) { if (/pm/i.test(m[3]) && H < 12) H += 12; if (/am/i.test(m[3]) && H === 12) H = 0; } return String(H).padStart(2, '0') + ':' + m[2]; } }
  if (f.kind === 'number' && value !== '') { const n = value.replace(/[,\s]/g, ''); if (/^-?\d*\.?\d+$/.test(n)) return n; }
  return value;
}

/** put a value into one field. returns {ok, note} */
async function putValue(f, value, cx) {
  const el = f.el; value = coerceFor(f, String(value), cx);
  try {
    switch (f.kind) {
      case 'select': {
        const o = matchOption(value, f.options.filter(x => x.value !== '' || norm(x.text) !== ''));
        if (!o) return { ok: false, note: 'no option matches "' + value + '" (options: ' + f.options.slice(0, 6).map(x => x.text).join(', ') + (f.options.length > 6 ? '…' : '') + ')' };
        el.focus && el.focus(); nativeSet(el, o.value); if (el.value !== o.value) el.selectedIndex = [...el.options].indexOf(o.el);
        fire(el, 'input'); fire(el, 'change'); el.blur && el.blur(); return { ok: true, note: o.text !== value ? '→ ' + o.text : '' };
      }
      case 'multiselect': {
        const want = value.split(/[;|]|,(?!\d)/).map(clean).filter(Boolean); let miss = [];
        [...el.options].forEach(o => o.selected = false);
        want.forEach(w => { const o = matchOption(w, f.options); if (o) o.el.selected = true; else miss.push(w); });
        fire(el, 'input'); fire(el, 'change'); return miss.length ? { ok: false, note: 'no option for: ' + miss.join(', ') } : { ok: true };
      }
      case 'radio': {
        const o = matchOption(value, f.options); if (!o) return { ok: false, note: 'no choice matches "' + value + '" (' + f.options.map(x => x.text).join(' / ') + ')' };
        if (!o.el.checked) o.el.click(); if (!o.el.checked) { o.el.checked = true; fire(o.el, 'input'); fire(o.el, 'change'); }
        return { ok: true, note: o.text !== value ? '→ ' + o.text : '' };
      }
      case 'checkbox': {
        if (TRUE_RX.test(value.trim())) setBool(el, true); else if (FALSE_RX.test(value.trim()) || value === '') setBool(el, false);
        else setBool(el, true); return { ok: true };
      }
      case 'checkgroup': {
        const want = value.split(/[;|\/]|,(?!\d)/).map(clean).filter(Boolean); const miss = [];
        f.options.forEach(o => { if (o.el.checked) setBool(o.el, false); });
        want.forEach(w => { const o = matchOption(w, f.options); if (o) setBool(o.el, true); else miss.push(w); });
        return miss.length ? { ok: false, note: 'no checkbox for: ' + miss.join(', ') } : { ok: true };
      }
      case 'rich': {
        el.focus && el.focus();
        const sel = el.ownerDocument.getSelection(); if (sel) { sel.selectAllChildren(el); }
        let done = false; try { done = el.ownerDocument.execCommand('insertText', false, value); } catch (e) { }
        if (!done || clean(el.textContent) !== clean(value)) { el.textContent = value; fire(el, 'input', { inputType: 'insertText', data: value }); }
        el.blur && el.blur(); return { ok: true };
      }
      default: {
        if (f.readOnly) return { ok: false, note: 'field is read-only' };
        const max = parseInt(el.getAttribute('maxlength'), 10); let note = '';
        if (max > 0 && value.length > max) { value = value.slice(0, max); note = 'cut to ' + max + ' characters'; }
        el.focus && el.focus();
        if (cx.typing && !/^(date|time|datetime-local|month|week|color|range)$/.test(f.type)) {
          nativeSet(el, ''); fire(el, 'input');
          let cur = '';
          for (const ch of value) { fire(el, 'keydown', { key: ch }); fire(el, 'keypress', { key: ch }); cur += ch; nativeSet(el, cur); fire(el, 'input', { inputType: 'insertText', data: ch }); fire(el, 'keyup', { key: ch }); await sleep(cx.typingDelay || 12); }
        } else { nativeSet(el, value); fire(el, 'input', { inputType: 'insertText', data: value }); }
        fire(el, 'change');
        if (f.kind === 'combo' && cx.commit) { await sleep(250); fire(el, 'keydown', { key: 'Enter', code: 'Enter', keyCode: 13 }); fire(el, 'keyup', { key: 'Enter', code: 'Enter', keyCode: 13 }); }
        el.blur && el.blur();
        return { ok: true, note };
      }
    }
  } catch (e) { return { ok: false, note: 'error: ' + e.message }; }
}

/**
 * Build the plan for one record: for every enabled mapping -> {mapping, field, value, current, status}
 * status: ok | empty (nothing to enter) | missing (field not on page) | skip (only-empty) | nolabel
 */
function planRecord(page, table, rowIndex, fields, settings, opts) {
  opts = opts || {}; const row = table.rows[rowIndex], plan = [];
  const cxBase = { dateOrder: settings.dateOrder, dateOut: settings.dateOut, index: rowIndex };
  for (const m of page.mappings) {
    if (m.enabled === false) continue;
    const e = { mapping: m, field: null, value: '', current: '', status: 'ok', note: '' };
    const r = render(m.from, row, table.columns, cxBase);
    if (r.missing.length) { e.status = 'missing-col'; e.note = 'column not found: ' + r.missing.join(', '); plan.push(e); continue; }
    const res = resolveField(m.to, fields, { ignoreId: !!opts.grid });
    let f = res && res.field;
    if (res && opts.grid && res.group.length > 1) { const i = (m.to.nth < 0 ? res.group.length + m.to.nth : (m.to.nth || 0)) + opts.grid; f = res.group[i]; if (!f) { e.status = 'missing'; e.note = 'not enough rows on the page'; plan.push(e); continue; } }
    if (!f) { e.status = 'missing'; e.note = 'field not found on this page'; plan.push(e); continue; }
    e.field = f; e.current = getFieldValue(f);
    e.value = applyFormat(r.text, m.fmt, Object.assign({ targetType: f.type }, cxBase));
    if (e.value === '') { e.status = 'empty'; plan.push(e); continue; }
    if (settings.onlyEmpty && clean(e.current) !== '') { e.status = 'skip'; e.note = 'already has a value'; }
    plan.push(e);
  }
  plan.sort((a, b) => (a.field ? a.field.pos : 1e9) - (b.field ? b.field.pos : 1e9));
  return plan;
}

/** run a plan. Returns {filled, problems:[...], undo:[...]} */
async function executePlan(plan, settings, onProgress) {
  const undo = [], problems = []; let filled = 0;
  const cx = { dateOrder: settings.dateOrder, typing: settings.typing, typingDelay: settings.typingDelay };
  let rescanned = null;
  for (const e of plan) {
    if (e.status === 'missing' || e.status === 'missing-col') { problems.push(e); continue; }
    if (e.status !== 'ok') continue;
    let f = e.field;
    if (!f.el.isConnected) { rescanned = rescanned || scanPage({ includeHidden: settings.includeHidden }); const r = resolveField(e.mapping.to, rescanned); if (!r) { e.status = 'missing'; e.note = 'field disappeared (page changed while filling)'; problems.push(e); continue; } f = e.field = r.field; }
    undo.push({ f, snap: snapshot(f) });
    const r = await putValue(f, e.value, Object.assign({ commit: e.mapping.commit }, cx));
    e.result = r; if (r.ok) { filled++; if (settings.highlight !== false) flash(f.els[0] || f.el, '#16a34a'); if (r.note) e.note = r.note; }
    else { e.status = 'failed'; e.note = r.note; problems.push(e); if (settings.highlight !== false) flash(f.els[0] || f.el, '#dc2626'); }
    if (f.kind === 'select' && settings.selectDelay) await sleep(settings.selectDelay);
    onProgress && onProgress(e);
  }
  return { filled, problems, undo };
}
function undoAll(undo) { undo.slice().reverse().forEach(u => { try { restore(u.f, u.snap); } catch (e) { } }); }

/* ───────── FormPilot · 60 state, profiles, persistence ───────── */
const DEFAULT_SETTINGS = {
  dateOrder: 'DMY', dateOut: 'DD/MM/YYYY', onlyEmpty: false, highlight: true, typing: false, typingDelay: 12, selectDelay: 150,
  includeHidden: false, persistData: 'session', autoAdvance: true, hotkeys: true, theme: 'auto', keyCols: [], queueDelay: 1800, afterConfirm: false,
};
const FP = {
  profile: null, table: null, status: {}, cursor: 0, ui: { tab: 'data', min: false, x: null, y: null, w: null }, undo: null,
  queue: null, listeners: [],
};
const on = fn => FP.listeners.push(fn);
const emit = what => FP.listeners.forEach(f => { try { f(what); } catch (e) { console.error('[FormPilot]', e); } });

const K = { index: 'fp1:index', profile: n => 'fp1:profile:' + n, data: n => 'fp1:data:' + n, prog: n => 'fp1:prog:' + n, ui: 'fp1:ui', boot: n => 'fp1:boot:' + n };
const blankProfile = name => ({ formpilot: 1, name, created: Date.now(), settings: Object.assign({}, DEFAULT_SETTINGS), pages: [] });
const settings = () => FP.profile.settings;

function listProfiles() { const i = store.get('local', K.index) || {}; return i.names || []; }
function saveIndex(active, names) { store.set('local', K.index, { active, names }); }
function dataArea() { return settings().persistData === 'local' ? 'local' : 'session'; }

const _saveProfile = () => { if (FP.profile) store.set('local', K.profile(FP.profile.name), FP.profile); };
const _saveProgress = () => { if (FP.profile) store.set(dataArea(), K.prog(FP.profile.name), { status: FP.status, cursor: FP.cursor }); };
const saveProfile = debounce(_saveProfile, 250), saveProgress = debounce(_saveProgress, 250);
/* flush pending debounced saves when the page is left or reloaded */
try { addEventListener('pagehide', () => { _saveProfile(); _saveProgress(); }); } catch (e) { }
function saveData() {
  const n = FP.profile.name, other = dataArea() === 'local' ? 'session' : 'local';
  store.del(other, K.data(n)); store.del(other, K.prog(n));
  if (!FP.table) { store.del('session', K.data(n)); store.del('local', K.data(n)); return true; }
  const ok = store.set(dataArea(), K.data(n), { columns: FP.table.columns, rows: FP.table.rows, source: FP.table.source, bootHash: FP.table.bootHash });
  saveProgress(); return ok;
}
function saveUi() { store.set('local', K.ui, { min: FP.ui.min, x: FP.ui.x, y: FP.ui.y, w: FP.ui.w }); }

function loadProfile(name) {
  let p = store.get('local', K.profile(name)); if (!p) p = blankProfile(name);
  p.settings = Object.assign({}, DEFAULT_SETTINGS, p.settings || {}); p.pages = p.pages || [];
  FP.profile = p; FP.table = null; FP.status = {}; FP.cursor = 0;
  const d = store.get('session', K.data(name)) || store.get('local', K.data(name));
  if (d && d.columns) { FP.table = { columns: d.columns, rows: d.rows, source: d.source, bootHash: d.bootHash }; const pr = store.get('session', K.prog(name)) || store.get('local', K.prog(name)); if (pr) { FP.status = pr.status || {}; FP.cursor = clamp(pr.cursor || 0, 0, Math.max(0, d.rows.length - 1)); } }
}
function initState(boot) {
  const idx = store.get('local', K.index) || {}; let names = idx.names || [], active = idx.active;
  FP.ui = Object.assign(FP.ui, store.get('local', K.ui) || {});
  if (boot && boot.profile && boot.profile.name) {
    const n = boot.profile.name; if (!names.includes(n)) names.push(n); active = n;
    const bh = hash(JSON.stringify(boot.profile) + (boot.data ? JSON.stringify(boot.data) : ''));
    if (store.get('local', K.boot(n)) !== bh) { store.set('local', K.boot(n), bh); const p = boot.profile; p.settings = Object.assign({}, DEFAULT_SETTINGS, p.settings || {}); store.set('local', K.profile(n), p); if (boot.data) { store.set(p.settings.persistData === 'local' ? 'local' : 'session', K.data(n), Object.assign({ bootHash: bh, source: 'bookmark' }, boot.data)); store.del('session', K.prog(n)); } }
    else if (boot.data && !store.get('session', K.data(n)) && !store.get('local', K.data(n))) store.set('session', K.data(n), Object.assign({ bootHash: bh, source: 'bookmark' }, boot.data));
  }
  if (!active || !names.includes(active)) { active = names[0] || 'My profile'; if (!names.includes(active)) names.push(active); }
  saveIndex(active, names); loadProfile(active);
  if (!store.get('local', K.profile(active))) store.set('local', K.profile(active), FP.profile);
}
function switchProfile(name) { saveIndex(name, listProfiles().includes(name) ? listProfiles() : listProfiles().concat(name)); loadProfile(name); emit('profile'); }
function newProfile(name) { name = clean(name) || 'Profile'; let n = name, i = 2; while (listProfiles().includes(n)) n = name + ' ' + i++; const p = blankProfile(n); store.set('local', K.profile(n), p); saveIndex(n, listProfiles().concat(n)); loadProfile(n); emit('profile'); return n; }
function deleteProfile(name) {
  const names = listProfiles().filter(x => x !== name); store.del('local', K.profile(name)); store.del('local', K.data(name)); store.del('session', K.data(name)); store.del('local', K.prog(name)); store.del('session', K.prog(name));
  if (!names.length) names.push('My profile'); saveIndex(names[0], names); loadProfile(names[0]); emit('profile');
}
function renameProfile(to) {
  to = clean(to); if (!to || to === FP.profile.name || listProfiles().includes(to)) return false;
  const from = FP.profile.name; store.del('local', K.profile(from)); const d = store.get(dataArea(), K.data(from)), pr = store.get(dataArea(), K.prog(from)); store.del(dataArea(), K.data(from)); store.del(dataArea(), K.prog(from));
  FP.profile.name = to; saveIndex(to, listProfiles().map(x => x === from ? to : x)); store.set('local', K.profile(to), FP.profile); if (d) store.set(dataArea(), K.data(to), d); if (pr) store.set(dataArea(), K.prog(to), pr); emit('profile'); return true;
}

/* ---- pages: a profile can hold mappings for several pages (steps of a wizard, different forms) ---- */
function globToRx(g) { return new RegExp('^' + String(g).toLowerCase().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'); }
const locKey = () => (location.host + location.pathname).toLowerCase().replace(/\/+$/, '');
function pageForLocation(p) { p = p || FP.profile; return p.pages.find(pg => { try { return globToRx(pg.match.replace(/\/+$/, '')).test(locKey()); } catch (e) { return false; } }) || null; }
function currentPage() { return pageForLocation(); }
function createPage(from) {
  const pg = { id: uid('pg'), name: clean(document.title).slice(0, 50) || location.pathname, match: locKey(), mappings: [], after: null };
  if (from) pg.mappings = JSON.parse(JSON.stringify(from.mappings)).map(m => (m.id = uid('m'), m));
  FP.profile.pages.push(pg); saveProfile(); emit('page'); return pg;
}
function ensurePage() { return currentPage() || createPage(); }
function upsertMapping(page, to, from, extra) {
  let m = page.mappings.find(x => x.to.label === to.label && (x.to.ctx || '') === (to.ctx || '') && (x.to.sub || '') === (to.sub || '') && x.to.nth === to.nth && (x.to.id || '') === (to.id || ''));
  if (m) { m.from = from; m.to = to; if (extra) Object.assign(m, extra); }
  else { m = Object.assign({ id: uid('m'), from, fmt: '', enabled: true, to }, extra || {}); page.mappings.push(m); }
  saveProfile(); return m;
}
function removeMapping(page, id) { page.mappings = page.mappings.filter(m => m.id !== id); saveProfile(); }

/* ---- progress per record ---- */
const stateOf = i => FP.status[i] || '';
function setState(i, s) { if (s) FP.status[i] = s; else delete FP.status[i]; saveProgress(); emit('status'); }
function stats() { const n = FP.table ? FP.table.rows.length : 0; const c = { done: 0, skip: 0, flag: 0 }; Object.values(FP.status).forEach(s => { if (c[s] !== undefined) c[s]++; }); return Object.assign(c, { total: n, pending: n - c.done - c.skip - c.flag }); }
function nextPending(from, dir) {
  const n = FP.table ? FP.table.rows.length : 0; dir = dir || 1;
  for (let k = 1; k <= n; k++) { const i = (from + dir * k + n * 2) % n; if (!stateOf(i)) return i; }
  return -1;
}

/* ---- export / import ---- */
function exportProfileObject(withData) {
  const o = JSON.parse(JSON.stringify(FP.profile)); o.exportedBy = 'FormPilot ' + FP_VERSION;
  if (withData && FP.table) { o.data = { columns: FP.table.columns, rows: FP.table.rows }; o.progress = { status: FP.status }; }
  return o;
}
function importProfileObject(o, asName) {
  if (!o || !o.formpilot || !Array.isArray(o.pages)) throw new Error('This file is not a FormPilot profile.');
  const names = listProfiles(); let n = clean(asName || o.name) || 'Imported'; let i = 2, base = n; while (names.includes(n)) n = base + ' ' + i++;
  const p = Object.assign(blankProfile(n), o, { name: n }); delete p.data; delete p.progress; delete p.exportedBy;
  p.settings = Object.assign({}, DEFAULT_SETTINGS, o.settings || {});
  store.set('local', K.profile(n), p); saveIndex(n, names.concat(n)); loadProfile(n);
  if (o.data && o.data.columns) { FP.table = { columns: o.data.columns, rows: o.data.rows, source: 'imported profile' }; FP.status = (o.progress && o.progress.status) || {}; saveData(); }
  emit('profile'); return n;
}
function csvOf(table, extraCols) {
  const q = v => /[",\n\r]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  return [table.columns.concat(extraCols.map(c => c.name)).map(q).join(',')].concat(table.rows.map((r, i) => r.concat(extraCols.map(c => c.val(i))).map(q).join(','))).join('\r\n');
}

/** a ready-to-save bookmark that carries this profile (and optionally the data) inside it */
const jsUrl = code => 'javascript:' + code.replace(/[%#\n\r\u0080-\u{10ffff}]/gu, c => encodeURIComponent(c));
/* Firefox refuses bookmarks over 65,536 characters, so the code is gzip-compressed and unpacks itself when clicked. */
const gzLoader = b64 => 'javascript:(async()=>{try{var b=Uint8Array.from(atob("' + b64 + '"),function(c){return c.charCodeAt(0)});var t=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();(0,eval)(t)}catch(e){alert("FormPilot could not start: "+e.message)}})();void 0';
async function gzBase64(text) {
  const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
async function personalBookmarklet(withData) {
  const boot = { profile: exportProfileObject(false) }; if (withData && FP.table) boot.data = { columns: FP.table.columns, rows: FP.table.rows };
  const json = JSON.stringify(boot).replace(/</g, '\\u003c');
  const code = 'window.__FP_BOOT=' + json + ';(' + FPMAIN.toString() + ')();void 0';
  if (typeof CompressionStream === 'undefined') return jsUrl(code);
  return gzLoader(await gzBase64(code));
}

/* ───────── FormPilot · 70 UI shell (Shadow DOM panel, styles, toasts, sheets) ───────── */
const PANEL_CSS = `
:host{all:initial}*{box-sizing:border-box}
.fp{--bg:#fff;--fg:#0f172a;--mut:#64748b;--line:#e2e8f0;--soft:#f1f5f9;--soft2:#f8fafc;--acc:#4f46e5;--acc2:#7c3aed;--accfg:#fff;--ok:#16a34a;--okbg:#dcfce7;--warn:#b45309;--warnbg:#fef3c7;--bad:#dc2626;--badbg:#fee2e2;--shadow:0 18px 50px rgba(2,6,23,.30);
font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color:var(--fg)}
.fp.dark{--bg:#0b1220;--fg:#e5e7eb;--mut:#94a3b8;--line:#1f2a44;--soft:#162036;--soft2:#101a2e;--acc:#818cf8;--acc2:#a78bfa;--accfg:#0b1220;--okbg:#0f3d24;--warn:#fbbf24;--warnbg:#3b2f0b;--badbg:#4a1620;--shadow:0 18px 50px rgba(0,0,0,.6)}
@media(prefers-color-scheme:dark){.fp.auto{--bg:#0b1220;--fg:#e5e7eb;--mut:#94a3b8;--line:#1f2a44;--soft:#162036;--soft2:#101a2e;--acc:#818cf8;--acc2:#a78bfa;--accfg:#0b1220;--okbg:#0f3d24;--warn:#fbbf24;--warnbg:#3b2f0b;--badbg:#4a1620;--shadow:0 18px 50px rgba(0,0,0,.6)}}
button,input,select,textarea{font:inherit;color:inherit}
.panel{position:fixed;top:16px;right:16px;width:410px;max-width:calc(100vw - 20px);max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden;z-index:2}
.panel.hide,.pill.hide{display:none}
.head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;cursor:grab;user-select:none}
.head:active{cursor:grabbing}.logo{width:26px;height:26px;flex:none}
.ttl{font-weight:700;font-size:14px;line-height:1.1}.sub{font-size:11px;opacity:.85;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp{flex:1}.ib{border:0;background:rgba(255,255,255,.16);color:#fff;width:26px;height:26px;border-radius:8px;cursor:pointer;font-size:14px;line-height:1}.ib:hover{background:rgba(255,255,255,.3)}
.tabs{display:flex;border-bottom:1px solid var(--line);background:var(--soft2)}
.tab{flex:1;border:0;background:none;padding:9px 4px 8px;cursor:pointer;color:var(--mut);font-weight:600;border-bottom:2px solid transparent;display:flex;gap:5px;align-items:center;justify-content:center;white-space:nowrap}
.tab:hover{color:var(--fg)}.tab.on{color:var(--acc);border-bottom-color:var(--acc);background:var(--bg)}
.tab .n{width:17px;height:17px;border-radius:50%;background:var(--soft);display:inline-flex;align-items:center;justify-content:center;font-size:10px}.tab.on .n{background:var(--acc);color:var(--accfg)}.tab.done .n{background:var(--ok);color:#fff}
.body{overflow:auto;flex:1;min-height:120px;position:relative}.pad{padding:12px}
.foot{padding:6px 12px;border-top:1px solid var(--line);color:var(--mut);font-size:11px;display:flex;gap:8px;justify-content:space-between;background:var(--soft2)}
h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
.card{border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px;background:var(--bg)}.card.soft{background:var(--soft2)}
.row{display:flex;gap:8px;align-items:center}.row.wrap{flex-wrap:wrap}.col{display:flex;flex-direction:column;gap:6px}.grow{flex:1;min-width:0}
.mut{color:var(--mut)}.small{font-size:11px}.b{font-weight:600}.center{text-align:center}.mt{margin-top:8px}.mb{margin-bottom:8px}
button.btn{border:1px solid var(--line);background:var(--bg);border-radius:9px;padding:6px 10px;cursor:pointer;font-weight:600;display:inline-flex;gap:6px;align-items:center;justify-content:center;white-space:nowrap}
button.btn:hover{background:var(--soft)}button.btn:disabled{opacity:.45;cursor:not-allowed}
button.btn.pri{background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;border-color:transparent}button.btn.pri:hover{filter:brightness(1.08)}
button.btn.big{padding:10px 12px;font-size:14px;width:100%;border-radius:11px}button.btn.sm{padding:3px 8px;font-size:12px;border-radius:7px}
button.btn.ghost{border-color:transparent;background:none;color:var(--acc)}button.btn.danger{color:var(--bad)}
button.btn.ok{background:var(--okbg);color:var(--ok);border-color:transparent}
input[type=text],input[type=search],input[type=number],select,textarea{width:100%;border:1px solid var(--line);background:var(--bg);border-radius:8px;padding:6px 8px;outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 22%,transparent)}
textarea{resize:vertical;min-height:70px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px}
select{padding:5px 6px}
.drop{border:2px dashed var(--line);border-radius:14px;padding:18px 12px;text-align:center;background:var(--soft2);transition:.15s}.drop.over{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--bg))}
.drop .big{font-size:30px;line-height:1}.drop .t{font-weight:700;margin:4px 0 2px}
.chip{display:inline-block;border-radius:99px;background:var(--soft);padding:1px 8px;font-size:11px;color:var(--mut);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}
.chip.ok{background:var(--okbg);color:var(--ok)}.chip.warn{background:var(--warnbg);color:var(--warn)}.chip.bad{background:var(--badbg);color:var(--bad)}.chip.acc{background:color-mix(in srgb,var(--acc) 15%,var(--bg));color:var(--acc)}
table.t{border-collapse:collapse;width:100%;font-size:11.5px}table.t th,table.t td{border-bottom:1px solid var(--line);padding:3px 6px;text-align:left;white-space:nowrap;max-width:130px;overflow:hidden;text-overflow:ellipsis}table.t th{background:var(--soft);position:sticky;top:0}
.scroll{overflow:auto;max-height:170px;border:1px solid var(--line);border-radius:9px}
.frow{border:1px solid var(--line);border-radius:11px;padding:8px;margin-bottom:7px;background:var(--bg)}.frow.mapped{border-left:3px solid var(--ok)}.frow.miss{border-left:3px solid var(--bad);background:var(--badbg)}.frow.flash{animation:fl 1.2s}
@keyframes fl{0%{box-shadow:0 0 0 3px var(--acc)}100%{box-shadow:0 0 0 0 transparent}}
.fl{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px}.fl .nm{font-weight:700}
.rec{display:flex;gap:8px;align-items:center;padding:6px 8px;border-bottom:1px solid var(--line);cursor:pointer}.rec:hover{background:var(--soft)}.rec.cur{background:color-mix(in srgb,var(--acc) 12%,var(--bg))}.rec .ix{color:var(--mut);width:28px;text-align:right;font-variant-numeric:tabular-nums}
.dot{width:9px;height:9px;border-radius:50%;background:var(--line);flex:none}.dot.done{background:var(--ok)}.dot.skip{background:#94a3b8}.dot.flag{background:var(--warn)}
.bar{height:7px;border-radius:9px;background:var(--soft);overflow:hidden}.bar>i{display:block;height:100%;background:linear-gradient(90deg,var(--ok),#22c55e)}
.kv{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:12px}.kv span:nth-child(odd){color:var(--mut)}.kv span:nth-child(even){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill{position:fixed;top:16px;right:16px;border:0;border-radius:99px;padding:8px 14px 8px 10px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;cursor:pointer;font-weight:700;box-shadow:var(--shadow);display:flex;gap:8px;align-items:center;z-index:2}
.toasts{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:5;pointer-events:none}
.toast{pointer-events:auto;background:#0f172a;color:#f8fafc;padding:9px 14px;border-radius:11px;box-shadow:var(--shadow);display:flex;gap:12px;align-items:center;max-width:min(520px,92vw);animation:up .2s}.toast.bad{background:#7f1d1d}.toast.ok{background:#14532d}
.toast button{background:none;border:0;color:#a5b4fc;font-weight:700;cursor:pointer}@keyframes up{from{opacity:0;transform:translateY(8px)}}
.sheet{position:absolute;inset:0;background:var(--bg);display:flex;flex-direction:column;z-index:3;animation:up .15s}.sheet .sh{padding:10px 12px;border-bottom:1px solid var(--line);display:flex;gap:8px;align-items:center;font-weight:700}.sheet .sb{flex:1;overflow:auto;padding:12px}.sheet .sf{padding:10px 12px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end;background:var(--soft2)}
.hl{position:fixed;border:2px solid var(--acc);background:color-mix(in srgb,var(--acc) 14%,transparent);border-radius:4px;pointer-events:none;z-index:1;display:none;transition:all .05s}
.banner{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;padding:9px 14px;border-radius:12px;box-shadow:var(--shadow);display:none;gap:12px;align-items:center;z-index:4;font-weight:600}.banner button{background:rgba(255,255,255,.22);border:0;color:#fff;border-radius:8px;padding:4px 10px;cursor:pointer;font-weight:700}
.opt{display:flex;gap:8px;align-items:center;padding:5px 2px}.opt input{width:auto}.opt label{flex:1;cursor:pointer}
details>summary{cursor:pointer;font-weight:600;padding:4px 0;color:var(--acc)}details[open]>summary{margin-bottom:6px}
.list a{color:var(--acc)}code,.mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;background:var(--soft);padding:1px 5px;border-radius:5px}
.steps{display:grid;gap:8px}.step{display:flex;gap:10px;align-items:flex-start}.step .no{width:22px;height:22px;border-radius:50%;background:var(--acc);color:var(--accfg);display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;font-size:12px}
.sugg{border:0;background:color-mix(in srgb,var(--acc) 12%,var(--bg));color:var(--acc);border-radius:8px;padding:3px 8px;font-weight:600;cursor:pointer;font-size:12px}.sugg:hover{background:color-mix(in srgb,var(--acc) 22%,var(--bg))}
`;
const LOGO = '<svg class="logo" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="9" fill="rgba(255,255,255,.2)"/><path d="M6 15.5 25.5 6.5 19 26l-4.2-7.3L6 15.5Z" fill="#fff"/><path d="m14.8 18.7 5.3-6.4" stroke="#6366f1" stroke-width="1.6" stroke-linecap="round"/></svg>';

const UI = { tab: 'data', fields: null, scannedAt: 0, sugg: new Map(), filter: 'all', ftext: '', search: '', imp: null, pick: false, result: null, flashId: null, sheet: null };
let HOST, ROOT, APP, PANEL, PILL, TOASTS, HL, BANNER, BODY_EL;

function mountUI() {
  HOST = h('div', { id: HOST_ID }); HOST.style.cssText = 'all:initial';
  ROOT = HOST.attachShadow({ mode: 'open' });
  APP = h('div', { class: 'fp auto' });
  PANEL = h('div', { class: 'panel', role: 'dialog', 'aria-label': 'FormPilot' });
  PILL = h('button', { class: 'pill hide', title: 'Open FormPilot', onclick: () => setMin(false) });
  TOASTS = h('div', { class: 'toasts' }); HL = h('div', { class: 'hl' }); BANNER = h('div', { class: 'banner' });
  APP.append(PANEL, PILL, TOASTS, HL, BANNER);
  ROOT.append(h("style", {}, PANEL_CSS), APP);
  document.documentElement.appendChild(HOST);
  ['keydown', 'keyup', 'keypress'].forEach(t => APP.addEventListener(t, e => e.stopPropagation()));
  applyTheme(); placePanel(); setMin(FP.ui.min, true);
  window.addEventListener('resize', debounce(placePanel, 100));
}
function applyTheme() { APP.className = 'fp ' + (settings().theme || 'auto'); }
function placePanel() {
  const w = FP.ui.w || 410; PANEL.style.width = w + 'px';
  if (FP.ui.x == null) { PANEL.style.left = ''; PANEL.style.top = '16px'; PANEL.style.right = '16px'; PILL.style.left = ''; PILL.style.right = '16px'; PILL.style.top = '16px'; return; }
  const x = clamp(FP.ui.x, 0, innerWidth - 120), y = clamp(FP.ui.y, 0, innerHeight - 60);
  PANEL.style.left = x + 'px'; PANEL.style.top = y + 'px'; PANEL.style.right = 'auto'; PILL.style.left = x + 'px'; PILL.style.top = y + 'px'; PILL.style.right = 'auto';
}
function setMin(m, quiet) { FP.ui.min = m; PANEL.classList.toggle('hide', m); PILL.classList.toggle('hide', !m); if (!quiet) saveUi(); if (!m) renderAll(); else renderPill(); }
function showPanel(v) { HOST.style.display = v ? '' : 'none'; if (v && !FP.ui.min) renderAll(); }
function renderPill() { const s = stats(); PILL.innerHTML = LOGO.replace('class="logo"', 'width="22" height="22"'); PILL.append(h('span', {}, FP.table ? s.done + '/' + s.total : 'FormPilot')); }

function toast(msg, o) {
  o = o || {}; const t = h('div', { class: 'toast ' + (o.kind || '') }, h('span', {}, msg), o.action && h('button', { onclick: () => { o.action.fn(); t.remove(); } }, o.action.label));
  while (TOASTS.children.length >= 2) TOASTS.firstChild.remove();
  TOASTS.append(t); setTimeout(() => t.remove(), o.ms || (o.action ? 7000 : 3800));
}

/* ---- sheets: full-panel overlays for choosers / previews ---- */
function openSheet(title, bodyNode, actions) {
  closeSheet();
  const sh = h('div', { class: 'sheet' }, h('div', { class: 'sh' }, h('span', { class: 'grow' }, title), h('button', { class: 'btn sm ghost', onclick: closeSheet }, '✕')),
    h('div', { class: 'sb' }, bodyNode), actions && actions.length ? h('div', { class: 'sf' }, actions) : null);
  PANEL.append(sh); UI.sheet = sh; return sh;
}
function closeSheet() { if (UI.sheet) { UI.sheet.remove(); UI.sheet = null; } }

const btn = (label, fn, cls, title) => h('button', { class: 'btn ' + (cls || ''), onclick: fn, title }, label);
function toggle(label, key, hint, onchange) {
  const id = uid('t'); const s = settings();
  return h('div', { class: 'opt' }, h('input', { type: 'checkbox', id, checked: !!s[key], onchange: e => { s[key] = e.target.checked; saveProfile(); if (onchange) onchange(e.target.checked); } }), h('label', { for: id }, label, hint ? h('div', { class: 'mut small' }, hint) : null));
}
function selectEl(opts, value, fn, cls) {
  const s = h('select', { class: cls || '', onchange: e => fn(e.target.value) });
  opts.forEach(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; const op = h('option', { value: v }, t); if (String(v) === String(value)) op.selected = true; s.append(op); });
  return s;
}

/* ---- header / tabs / render ---- */
function renderAll() {
  if (!PANEL || FP.ui.min) return;
  const keepSheet = UI.sheet; if (keepSheet) keepSheet.remove();
  const prevScroll = BODY_EL ? BODY_EL.scrollTop : 0, prevTab = BODY_EL && BODY_EL.dataset.tab;
  PANEL.textContent = '';
  const st = stats(), page = currentPage();
  const head = h('div', { class: 'head', onmousedown: startDrag }, h('span', { html: LOGO }), h('div', {}, h('div', { class: 'ttl' }, 'FormPilot'), h('div', { class: 'sub' }, FP.profile.name + (FP.table ? ' · ' + st.total + ' records' : ''))), h('span', { class: 'sp' }),
    h('button', { class: 'ib', title: 'Minimise', onclick: () => setMin(true) }, '–'), h('button', { class: 'ib', title: 'Close (click the bookmark again to reopen)', onclick: () => showPanel(false) }, '✕'));
  const tab = (id, n, label, done, badge) => h('button', { class: 'tab' + (UI.tab === id ? ' on' : '') + (done ? ' done' : ''), onclick: () => { UI.tab = id; closeSheet(); renderAll(); } }, h('span', { class: 'n' }, done ? '✓' : n), label, badge ? h('span', { class: 'chip' }, badge) : null);
  const tabs = h('div', { class: 'tabs' }, tab('data', '1', 'Data', !!FP.table), tab('map', '2', 'Map', !!(page && page.mappings.length), page && page.mappings.length ? String(page.mappings.length) : ''), tab('fill', '3', 'Fill', false, FP.table ? st.done + '/' + st.total : ''), tab('more', '⋯', 'More'));
  BODY_EL = h('div', { class: 'body', 'data-tab': UI.tab });
  const view = { data: viewData, map: viewMap, fill: viewFill, more: viewMore }[UI.tab]();
  BODY_EL.append(view);
  const foot = h('div', { class: 'foot' }, h('span', {}, page ? '● page mapped · ' + page.mappings.length + ' fields' : '○ this page has no mapping yet'), h('span', {}, 'v' + FP_VERSION));
  PANEL.append(head, tabs, BODY_EL, foot);
  if (UI.sheet) PANEL.append(keepSheet);
  if (prevTab === UI.tab) BODY_EL.scrollTop = prevScroll;
  renderPill();
}
let _drag = null;
function startDrag(e) {
  if (e.target.closest('button')) return; const r = PANEL.getBoundingClientRect(); _drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  const mv = ev => { FP.ui.x = ev.clientX - _drag.dx; FP.ui.y = ev.clientY - _drag.dy; placePanel(); };
  const up = () => { removeEventListener('mousemove', mv, true); removeEventListener('mouseup', up, true); saveUi(); };
  addEventListener('mousemove', mv, true); addEventListener('mouseup', up, true); e.preventDefault();
}

/* ───────── FormPilot · 71 Data tab ───────── */
const DEMO_CSV = `First Name,Last Name,Email,Phone,Date of Birth,Gender,Country,Department,Experience,Newsletter,Skills,Notes
Asha,Rao,asha.rao@example.com,98765 43210,14/03/1995,Female,India,Engineering,5,Yes,JavaScript; Python,Prefers morning calls
Brian,O'Neil,brian.oneil@example.com,+1 415 555 0134,02/11/1988,Male,United States,Sales,9,No,Negotiation,
Chitra,Banerjee,chitra.b@example.com,98300 11122,21/07/1992,Female,India,Design,3,Yes,Figma; Illustration,Remote only
Dmitri,Ivanov,dmitri.i@example.com,+7 495 123 45 67,30/01/1990,Male,Russia,Engineering,12,Yes,Python; DevOps,
Elena,García,elena.garcia@example.com,+34 612 345 678,09/09/1997,Female,Spain,Support,2,No,Spanish; English,Bilingual`;

function useTable(t, source) {
  FP.table = { columns: t.columns, rows: t.rows, source: source || '' };
  FP.status = {}; FP.cursor = 0; UI.sugg = new Map(); UI.imp = null; UI.search = ''; UI.result = null; UI.fields = null;
  const ok = saveData(); emit('data');
  if (!ok) toast('Data is too large to keep in the browser storage; it will be lost on reload. Use "Personalised bookmark" in More.', { kind: 'bad', ms: 7000 });
  UI.tab = currentPage() && currentPage().mappings.length ? 'fill' : 'map'; renderAll();
  toast('Loaded ' + t.rows.length + ' records, ' + t.columns.length + ' columns', { kind: 'ok' });
}
async function importInput(input, name) {
  try {
    const res = await parseAny(input, name);
    UI.imp = { res, name: name || 'pasted data', sheet: 0, header: true, raw: typeof input === 'string' ? input : null, delim: 'auto' };
    const s = res.sheets.find(x => x.rows.length > 1); if (s) UI.imp.sheet = res.sheets.indexOf(s);
    renderAll();
  } catch (e) { toast(e.message || String(e), { kind: 'bad', ms: 6000 }); }
}
function impTable() {
  const I = UI.imp; let rows = I.res.sheets[I.sheet].rows;
  if (I.raw !== null && I.res.kind === 'text' && I.delim !== 'auto') rows = parseDelimited(I.raw, I.delim === 'tab' ? '\t' : I.delim);
  return buildTable(rows, I.header);
}
function miniTable(t, maxRows, maxCols) {
  maxRows = maxRows || 5; maxCols = maxCols || 8;
  return h('div', { class: 'scroll' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, t.columns.slice(0, maxCols).map(c => h('th', { title: c }, c)), t.columns.length > maxCols ? h('th', {}, '… +' + (t.columns.length - maxCols)) : null)),
    h('tbody', {}, t.rows.slice(0, maxRows).map(r => h('tr', {}, r.slice(0, maxCols).map(c => h('td', { title: c }, c)), t.columns.length > maxCols ? h('td', {}, '…') : null)))));
}

function viewData() {
  const w = h('div', { class: 'pad' });
  if (UI.imp) {
    const I = UI.imp, t = impTable(), ok = t.rows.length > 0;
    w.append(h('h4', {}, 'Check how your data was read'), h('div', { class: 'card' },
      h('div', { class: 'row wrap mb' }, h('span', { class: 'chip acc' }, I.name), h('span', { class: 'mut small' }, t.rows.length + ' rows · ' + t.columns.length + ' columns')),
      I.res.sheets.length > 1 ? h('div', { class: 'row mb' }, h('span', { class: 'small mut' }, 'Sheet'), selectEl(I.res.sheets.map((s, i) => [i, s.name + ' (' + s.rows.length + ')']), I.sheet, v => { I.sheet = +v; renderAll(); })) : null,
      I.res.kind === 'text' ? h('div', { class: 'row mb' }, h('span', { class: 'small mut' }, 'Separator'), selectEl([['auto', 'Auto (' + (I.res.delimiter === '\t' ? 'tab' : I.res.delimiter) + ')'], [',', 'Comma ,'], [';', 'Semicolon ;'], ['tab', 'Tab'], ['|', 'Pipe |']], I.delim, v => { I.delim = v; renderAll(); })) : null,
      h('div', { class: 'opt' }, h('input', { type: 'checkbox', id: 'hdr', checked: I.header, onchange: e => { I.header = e.target.checked; renderAll(); } }), h('label', { for: 'hdr' }, 'First row contains column names')),
      miniTable(t)),
      h('div', { class: 'row' }, btn('Cancel', () => { UI.imp = null; renderAll(); }), h('span', { class: 'grow' }), btn('Use ' + t.rows.length + ' records →', () => useTable(t, I.name), 'pri')));
    if (!ok) w.append(h('p', { class: 'mut small' }, 'No data rows found. Is the first row the only row?'));
    return w;
  }
  if (FP.table) {
    const t = FP.table;
    w.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'b' }, t.rows.length + ' records · ' + t.columns.length + ' columns'), h('div', { class: 'mut small' }, t.source ? 'from ' + t.source : '')), h('span', { class: 'chip ok' }, '✓ loaded')), h('div', { class: 'mt' }, miniTable(t, 6, 8))),
      h('div', { class: 'row wrap' }, btn('Replace data…', () => { FP.table = null; renderAll(); }), btn('Clear', () => { if (confirm('Remove the loaded data and progress from this browser?')) { FP.table = null; FP.status = {}; saveData(); renderAll(); } }, 'danger'), h('span', { class: 'grow' }), btn('Next: map fields →', () => { UI.tab = 'map'; renderAll(); }, 'pri')));
    return w;
  }
  // empty state
  const file = h('input', { type: 'file', accept: '.csv,.tsv,.txt,.json,.xlsx', style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; if (f) f.arrayBuffer().then(b => importInput(b, f.name)); } });
  const drop = h('div', { class: 'drop' }, h('div', { class: 'big' }, '📥'), h('div', { class: 't' }, 'Drop your data file here'), h('div', { class: 'mut small' }, 'Excel (.xlsx), CSV, TSV or JSON'),
    h('div', { class: 'row mt', style: { justifyContent: 'center' } }, btn('Choose file…', () => file.click(), 'pri'), btn('Try demo data', () => importInput(DEMO_CSV, 'demo.csv'))), file);
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) f.arrayBuffer().then(b => importInput(b, f.name)); else { const t = e.dataTransfer.getData('text'); if (t) importInput(t); } });
  const ta = h('textarea', { placeholder: 'Or paste cells copied from Excel / Google Sheets here…', rows: 3 });
  ta.addEventListener('paste', () => setTimeout(() => { if (ta.value.trim()) importInput(ta.value, 'pasted cells'); }, 30));
  w.append(h('div', { class: 'steps mb' },
    h('div', { class: 'step' }, h('span', { class: 'no' }, '1'), h('div', {}, h('div', { class: 'b' }, 'Load your records'), h('div', { class: 'mut small' }, 'One row per record, first row = column names. Everything stays in your browser.'))),
    h('div', { class: 'step' }, h('span', { class: 'no' }, '2'), h('div', {}, h('div', { class: 'b' }, 'Match columns to the form'), h('div', { class: 'mut small' }, 'Automatic, or just click the fields.'))),
    h('div', { class: 'step' }, h('span', { class: 'no' }, '3'), h('div', {}, h('div', { class: 'b' }, 'Fill, check, save'), h('div', { class: 'mut small' }, 'You stay in control — nothing is submitted for you.')))),
    drop, h('div', { class: 'mt' }, ta, h('div', { class: 'row mt' }, btn('Paste from clipboard', async () => { try { importInput(await navigator.clipboard.readText(), 'clipboard'); } catch (e) { toast('Browser blocked clipboard access — paste into the box instead (Ctrl+V).'); ta.focus(); } }), h('span', { class: 'grow' }), btn('Load', () => ta.value.trim() && importInput(ta.value, 'pasted cells')))));
  if (currentPage() && currentPage().mappings.length) w.append(h('div', { class: 'card soft mt small' }, '✓ This page already has ' + currentPage().mappings.length + ' saved field mappings from your profile. Load the data and press Fill.'));
  return w;
}

/* ───────── FormPilot · 72 Map tab ───────── */
const recLabel = i => {
  if (!FP.table) return ''; const r = FP.table.rows[i]; if (!r) return '';
  const kc = (settings().keyCols || []).map(c => colLookup(FP.table.columns, c)).filter(x => x >= 0);
  const idx = kc.length ? kc : FP.table.columns.map((_, k) => k).filter(k => clean(r[k])).slice(0, 2);
  return idx.map(k => r[k]).filter(Boolean).join(' · ') || '(empty row)';
};
function rescan() { UI.fields = scanPage({ includeHidden: settings().includeHidden }); UI.scannedAt = Date.now(); UI.sugg = suggestMapping(UI.fields, FP.table); return UI.fields; }
function mapIndex(page, fields) {
  const byField = new Map(), missing = [];
  page.mappings.forEach(mp => { const r = resolveField(mp.to, fields); if (r) byField.set(r.field, mp); else missing.push(mp); });
  return { byField, missing };
}
function previewOf(mp) {
  if (!FP.table || !FP.table.rows.length) return ''; const row = FP.table.rows[FP.cursor] || FP.table.rows[0];
  const r = render(mp.from, row, FP.table.columns, { dateOrder: settings().dateOrder, index: FP.cursor });
  return r.missing.length ? '⚠ unknown column: ' + r.missing.join(', ') : applyFormat(r.text, mp.fmt, { dateOrder: settings().dateOrder, dateOut: settings().dateOut });
}
function locateField(f) { try { f.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } flash(f.els[0] || f.el, '#4f46e5'); }
function setFieldSource(f, value) {
  const page = ensurePage(), existing = mapIndex(page, UI.fields).byField.get(f);
  if (!value) { if (existing) removeMapping(page, existing.id); }
  else if (value === '__tpl') { upsertMapping(page, existing ? existing.to : describe(f), existing && !plainColumn(existing.from) ? existing.from : ''); UI.flashId = f.key + f.nth; }
  else upsertMapping(page, existing ? existing.to : describe(f), '{' + value.slice(2) + '}');
  renderAll();
}

function fieldRow(f, page, mp) {
  const multiCtx = new Set(UI.fields.map(x => x.ctx)).size > 1;
  const cols = FP.table ? FP.table.columns : [];
  const plain = mp && plainColumn(mp.from), isTpl = mp && !(plain && colLookup(cols, plain) >= 0);
  const val = !mp ? '' : isTpl ? '__tpl' : 'c:' + cols[colLookup(cols, plain)];
  const sel = selectEl([['', "— don't fill —"]].concat(cols.map(c => ['c:' + c, c])).concat([['__tpl', '✎ Custom text / template…']]), val, v => setFieldSource(f, v));
  const sug = !mp && UI.sugg.get(UI.fields.indexOf(f));
  const row = h('div', { class: 'frow' + (mp ? ' mapped' : '') + (UI.flashId === f.key + f.nth ? ' flash' : ''), 'data-k': f.key + f.nth },
    h('div', { class: 'fl' }, h('span', { class: 'nm' }, f.label || '(no label)'), f.sub ? h('span', { class: 'chip' }, f.sub) : null, f.nthTotal > 1 && !f.sub ? h('span', { class: 'chip' }, '#' + (f.nth + 1)) : null, f.ctx && multiCtx ? h('span', { class: 'chip acc', title: 'Section' }, f.ctx) : null, h('span', { class: 'chip' }, f.kind), h('span', { class: 'grow' }),
      h('button', { class: 'btn sm ghost', title: 'Show this field on the page', onclick: () => locateField(f) }, '◎')),
    h('div', { class: 'row' }, h('div', { class: 'grow' }, sel)));
  if (sug && sug.score >= .5) row.append(h('div', { class: 'mt' }, h('button', { class: 'sugg', onclick: () => setFieldSource(f, 'c:' + sug.col) }, '✨ ' + sug.col + ' · ' + Math.round(sug.score * 100) + '% — use')));
  if (mp) {
    if (isTpl) {
      const inp = h('input', { type: 'text', value: mp.from, placeholder: 'e.g. {First Name} {Last Name}  or  fixed text', oninput: debounce(e => { mp.from = e.target.value; saveProfile(); pv.textContent = '→ ' + previewOf(mp); }, 150) });
      const ins = selectEl([['', '+ column']].concat(cols.map(c => ['{' + c + '}', c])), '', v => { if (!v) return; inp.value += v; mp.from = inp.value; saveProfile(); pv.textContent = '→ ' + previewOf(mp); renderAll(); });
      row.append(h('div', { class: 'row mt' }, inp, ins));
    }
    const pv = h('div', { class: 'mut small', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '→ ' + previewOf(mp));
    const fmt = selectEl(Object.entries(FORMATS), mp.fmt || '', v => { mp.fmt = v; saveProfile(); pv.textContent = '→ ' + previewOf(mp); }, 'fmt');
    row.append(h('div', { class: 'row mt' }, h('div', { class: 'grow' }, pv), h('div', { style: { width: '138px' } }, fmt),
      f.kind === 'combo' ? h('label', { class: 'small', title: 'Press Enter after typing (for autocomplete boxes)' }, h('input', { type: 'checkbox', checked: !!mp.commit, onchange: e => { mp.commit = e.target.checked; saveProfile(); } }), ' ⏎') : null));
  }
  return row;
}

function viewMap() {
  const w = h('div', { class: 'pad' }), page = currentPage();
  if (!UI.fields) rescan();
  const fields = UI.fields, { byField, missing } = page ? mapIndex(page, fields) : { byField: new Map(), missing: [] };
  w.append(h('div', { class: 'row wrap mb' },
    btn('✨ Auto-map', autoMap, 'pri', 'Match columns to fields by name and data type'), btn(UI.pick ? '⏹ Stop' : '🎯 Click fields', () => UI.pick ? stopPick() : startPickMap(), '', 'Click any field on the page, then choose its column'),
    btn('🎓 Learn', openLearn, '', 'Fill the form by hand once, then let FormPilot work out the mapping'), btn('↻', () => { UI.fields = null; renderAll(); }, '', 'Scan the page again')));
  if (!FP.table) w.append(h('div', { class: 'card soft small' }, 'No data loaded yet — you can still map fields, or ', h('a', { href: '#', onclick: e => { e.preventDefault(); UI.tab = 'data'; renderAll(); } }, 'load data first'), '.'));
  w.append(h('div', { class: 'row mb' }, h('span', { class: 'small mut grow' }, fields.length + ' fields on this page · ' + byField.size + ' mapped'),
    h('div', { style: { width: '112px' } }, selectEl([['all', 'All fields'], ['mapped', 'Mapped'], ['unmapped', 'Unmapped']], UI.filter, v => { UI.filter = v; renderAll(); }, 'f'))));
  const ft = h('input', { type: 'search', placeholder: 'Filter fields…', value: UI.ftext, oninput: e => { UI.ftext = e.target.value; clearTimeout(ft._t); ft._t = setTimeout(() => { list.replaceWith(list = buildList()); }, 120); } });
  w.append(h('div', { class: 'mb' }, ft));
  const buildList = () => {
    const box = h('div', {}); const q = norm(UI.ftext); let shown = 0;
    fields.forEach(f => {
      const mp = byField.get(f);
      if (UI.filter === 'mapped' && !mp) return; if (UI.filter === 'unmapped' && mp) return;
      if (q && !norm(f.label + ' ' + f.ctx + ' ' + f.sub + ' ' + f.name).includes(q)) return;
      box.append(fieldRow(f, page, mp)); shown++;
    });
    if (!shown) box.append(h('div', { class: 'center mut', style: { padding: '24px 8px' } }, fields.length ? 'No fields match this filter.' : 'No fillable fields found here. Open the form section, then press ↻. (Fields inside cross-site frames cannot be reached.)'));
    return box;
  };
  let list = buildList(); w.append(list);
  if (missing.length) w.append(h('div', { class: 'card soft mt' }, h('div', { class: 'b mb' }, '⚠ ' + missing.length + ' saved mapping' + (missing.length > 1 ? 's' : '') + ' not found on this page'),
    missing.map(m => h('div', { class: 'row small', style: { padding: '2px 0' } }, h('span', { class: 'grow' }, (m.to.ctx ? m.to.ctx + ' › ' : '') + m.to.label + (m.to.sub ? ' · ' + m.to.sub : '') + ' ← ' + m.from), h('button', { class: 'btn sm danger ghost', onclick: () => { removeMapping(page, m.id); renderAll(); } }, '✕'))),
    h('div', { class: 'mut small mt' }, 'They belong to a section or tab that is not visible right now, or the page changed.')));
  UI.flashId = null; return w;
}

/* ---- auto map ---- */
function autoMap() {
  if (!FP.table) { toast('Load your data first (tab 1).'); UI.tab = 'data'; renderAll(); return; }
  rescan(); const page = ensurePage(), { byField } = mapIndex(page, UI.fields), before = JSON.stringify(page.mappings);
  let n = 0; UI.sugg.forEach((s, fi) => { const f = UI.fields[fi]; if (byField.has(f) || s.score < .62) return; upsertMapping(page, describe(f), '{' + s.col + '}'); n++; });
  renderAll();
  if (n) toast('Mapped ' + n + ' fields — please review them', { kind: 'ok', action: { label: 'Undo', fn: () => { page.mappings = JSON.parse(before); saveProfile(); renderAll(); } } });
  else toast('Nothing confident enough to map automatically. Try 🎯 Click fields or 🎓 Learn.');
}

/* ---- click-to-map ---- */
function fieldForElement(el) {
  const find = () => UI.fields && UI.fields.find(f => f.els.includes(el) || f.el === el || f.el.contains(el));
  let f = find(); if (!f) { rescan(); f = find(); } return f;
}
function startPickMap() {
  if (!UI.fields) rescan();
  startPick({ text: 'Click a form field to map it', cb: el => { const f = fieldForElement(el); if (!f) { toast('Could not read that field. Try clicking directly in the box.'); return; } UI.tab = 'map'; openChooser(f); } });
  renderAll();
}
function openChooser(f) {
  const page = ensurePage(), existing = mapIndex(page, UI.fields).byField.get(f); const cols = FP.table ? FP.table.columns : [];
  const types = FP.table ? cols.map((_, i) => inferColumnType(FP.table.rows.map(r => r[i]))) : [];
  const scored = cols.map((c, i) => ({ c, s: matchScore(c, types[i], f) })).sort((a, b) => b.s - a.s);
  const q = h('input', { type: 'search', placeholder: 'Search columns…' });
  const list = h('div', {});
  const pick = v => { setFieldSource(f, v); closeSheet(); toast('✓ ' + (f.label || 'Field') + ' ← ' + (v === '__tpl' ? 'custom text' : v.slice(2)), { kind: 'ok' }); };
  const draw = () => {
    list.textContent = ''; const t = norm(q.value);
    list.append(h('div', { class: 'rec', onclick: () => pick('__tpl') }, h('span', { class: 'grow' }, '✎ Fixed text / template…')));
    scored.filter(x => !t || norm(x.c).includes(t)).forEach((x, i) => list.append(h('div', { class: 'rec' + (existing && plainColumn(existing.from) === x.c ? ' cur' : ''), onclick: () => pick('c:' + x.c) }, h('span', { class: 'grow' }, x.c, FP.table && FP.table.rows[FP.cursor] ? h('span', { class: 'mut small' }, '  ' + String(FP.table.rows[FP.cursor][cols.indexOf(x.c)] || '').slice(0, 28)) : null), x.s >= .5 && !t ? h('span', { class: 'chip ok' }, Math.round(x.s * 100) + '%') : null)));
    if (existing) list.append(h('div', { class: 'rec', onclick: () => pick('') }, h('span', { class: 'grow danger' }, "✕ Don't fill this field")));
  };
  q.oninput = draw; draw();
  openSheet((f.ctx ? f.ctx + ' › ' : '') + (f.label || 'Field'), h('div', {}, h('div', { class: 'mut small mb' }, 'Choose the column that goes into this field:'), q, h('div', { class: 'mt scroll', style: { maxHeight: '330px' } }, list)));
  setTimeout(() => q.focus(), 30);
}

/* ---- learn by example ---- */
function openLearn() {
  if (!FP.table) { toast('Load your data first (tab 1).'); UI.tab = 'data'; renderAll(); return; }
  rescan(); const box = h('div', {}), found = { list: [] };
  const sel = selectEl(FP.table.rows.slice(0, 500).map((_, i) => [i, '#' + (i + 1) + '  ' + recLabel(i)]), FP.cursor, () => analyse());
  const out = h('div', { class: 'mt' });
  const analyse = () => {
    rescan(); const ri = +sel.value; const res = learnFromPage(FP.table, ri, UI.fields); found.list = res.map(r => Object.assign(r, { use: !r.ambiguous || r.score > .5 })); out.textContent = '';
    if (!res.length) { out.append(h('div', { class: 'mut' }, 'No filled fields matched this record. Fill in the form for the record above (by hand or paste), then press Re-check.')); return; }
    res.forEach(r => { const f = UI.fields[r.fi]; out.append(h('div', { class: 'opt' }, h('input', { type: 'checkbox', checked: r.use, onchange: e => r.use = e.target.checked }), h('label', {}, h('b', {}, f.label || '(no label)'), f.ctx ? h('span', { class: 'chip acc' }, f.ctx) : null, ' ← ', h('b', {}, r.col), r.ambiguous ? h('span', { class: 'chip warn' }, 'several columns match') : null))); });
  };
  box.append(h('div', { class: 'mut small mb' }, 'Fill the form by hand (or let it be pre-filled) for one record, then choose that record. FormPilot compares what is on the page with that record and works out which column belongs where.'), sel, h('div', { class: 'row mt' }, btn('Re-check', analyse)), out);
  const apply = btn('Apply selected', () => { const page = ensurePage(); let n = 0; found.list.forEach(r => { if (r.use) { upsertMapping(page, describe(UI.fields[r.fi]), '{' + r.col + '}'); n++; } }); closeSheet(); renderAll(); toast('Learned ' + n + ' mappings', { kind: 'ok' }); }, 'pri');
  openSheet('🎓 Learn from a filled form', box, [btn('Cancel', closeSheet), apply]); analyse();
}

/* ───────── FormPilot · 73 Fill tab, preview, grid fill, auto-run queue ───────── */
const ICON = { ok: '✓', skip: '↷', empty: '·', missing: '✕', 'missing-col': '✕', failed: '✕' };

async function doFill(o) {
  o = o || {}; const page = currentPage();
  if (!FP.table) { toast('Load your data first.'); UI.tab = 'data'; renderAll(); return null; }
  if (!page || !page.mappings.length) { toast('This page has no field mapping yet.'); UI.tab = 'map'; renderAll(); return null; }
  const s = settings(), fields = scanPage({ includeHidden: s.includeHidden });
  const plan = planRecord(page, FP.table, FP.cursor, fields, s, { grid: o.grid });
  if (o.dry) { openPreview(plan); return plan; }
  const row = FP.cursor, res = await executePlan(plan, s);
  UI.result = { row, filled: res.filled, plan, problems: res.problems };
  if (o.quiet) return res;
  FP.undo = { undo: res.undo, row, prevState: stateOf(row), prevCursor: FP.cursor };
  let msg = 'Filled ' + res.filled + ' field' + (res.filled === 1 ? '' : 's') + (res.problems.length ? ' · ' + res.problems.length + ' problem' + (res.problems.length > 1 ? 's' : '') : '');
  if (s.autoAdvance && !res.problems.length && res.filled) {
    setState(row, 'done'); const nx = nextPending(row); if (nx >= 0 && nx !== row) { FP.cursor = nx; saveProgress(); msg += ' · next: ' + recLabel(nx); } else msg += ' · that was the last one 🎉';
  }
  renderAll(); toast(msg, { kind: res.problems.length ? 'bad' : 'ok', action: { label: 'Undo', fn: undoFill }, ms: 6000 });
  return res;
}
function undoFill() {
  const u = FP.undo; if (!u) { toast('Nothing to undo.'); return; }
  undoAll(u.undo); FP.cursor = u.prevCursor; if (u.prevState) FP.status[u.row] = u.prevState; else delete FP.status[u.row]; FP.undo = null; saveProgress(); UI.result = null; renderAll(); toast('Undone — the form is back as it was.');
}
function goto(i) { if (!FP.table) return; FP.cursor = clamp(i, 0, FP.table.rows.length - 1); UI.result = null; saveProgress(); renderAll(); }
function markAndNext(state) { setState(FP.cursor, state); const nx = nextPending(FP.cursor); if (nx >= 0) goto(nx); else { renderAll(); toast('No more pending records 🎉', { kind: 'ok' }); } }

function openPreview(plan) {
  const rows = plan.filter(e => e.status !== 'empty');
  const tbl = h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Field'), h('th', {}, 'Now'), h('th', {}, 'Will enter'))),
    h('tbody', {}, rows.map(e => h('tr', { title: e.note }, h('td', { style: { color: e.status === 'ok' ? 'var(--ok)' : e.status === 'skip' ? 'var(--mut)' : 'var(--bad)' } }, ICON[e.status] || '?'),
      h('td', {}, e.field ? fieldTitle(e.field) : (e.mapping.to.ctx ? e.mapping.to.ctx + ' › ' : '') + e.mapping.to.label), h('td', {}, e.current ? e.current.slice(0, 30) : ''), h('td', {}, e.status === 'ok' ? e.value : e.note)))));
  const nOk = rows.filter(e => e.status === 'ok').length;
  openSheet('Preview · ' + recLabel(FP.cursor), h('div', {}, h('div', { class: 'mut small mb' }, nOk + ' field' + (nOk === 1 ? '' : 's') + ' will be filled. Nothing has been changed yet.'), h('div', { class: 'scroll', style: { maxHeight: '380px' } }, tbl)),
    [btn('Close', closeSheet), btn('Fill now', () => { closeSheet(); doFill(); }, 'pri')]);
}

/* ---- Detect which record the page currently shows ---- */
function detectFromPage() {
  const page = currentPage(); if (!FP.table || !page) { toast('Needs data and a mapping first.'); return; }
  const r = detectRecord(FP.table, page.mappings, scanPage({ includeHidden: settings().includeHidden }));
  if (!r) { toast('Could not tell which record this is. (Works when the page already shows an ID or name that is mapped.)'); return; }
  goto(r.row); toast('Detected: ' + recLabel(r.row), { kind: 'ok' });
}

/* ---- grid fill: put the next N records into the N repeated rows of this page ---- */
async function gridFill(n) {
  const page = currentPage(); if (!FP.table || !page) return; const s = settings(), start = FP.cursor, fields = scanPage({ includeHidden: s.includeHidden });
  let ok = 0, probs = 0;
  for (let k = 0; k < n && start + k < FP.table.rows.length; k++) {
    const plan = planRecord(page, FP.table, start + k, fields, s, { grid: k }), res = await executePlan(plan, s);
    ok += res.filled; probs += res.problems.length; if (!res.problems.length) setState(start + k, 'done'); else setState(start + k, 'flag');
  }
  FP.cursor = clamp(start + n, 0, FP.table.rows.length - 1); saveProgress(); renderAll(); toast('Grid fill: ' + ok + ' fields in ' + n + ' rows' + (probs ? ' · ' + probs + ' problems' : ''), { kind: probs ? 'bad' : 'ok' });
}

/* ---- Auto-run (opt-in): fill → click Save → next record ---- */
const QK = 'fp1:queue';
function findButton(d) {
  const cands = allElements(document).filter(e => /^(BUTTON|A)$/.test(e.tagName) || /^(submit|button)$/i.test(e.type || '') || e.getAttribute('role') === 'button');
  let best = null, bs = 0;
  cands.forEach(e => { let s = 0; const txt = clean(e.value || e.textContent || e.getAttribute('aria-label')); if (d.id && e.id === d.id) s += 50; if (norm(txt) === norm(d.label)) s += 30; else s += 10 * sim(txt, d.label); try { if (d.css && cssPath(e) === d.css) s += 20; } catch (x) { } if (s > bs) { bs = s; best = e; } });
  return bs >= 25 ? best : null;
}
function describeButton(el) { const d = { label: clean(el.value || el.textContent || el.getAttribute('aria-label')).slice(0, 60), id: stableId(el.id) }; try { d.css = cssPath(el); } catch (e) { } return d; }
async function runQueue(resume) {
  const page = currentPage(), s = settings();
  if (!page || !page.after) { toast('Pick the Save button first: More → Automation.'); return; }
  let q = store.get('local', QK);
  if (!resume) { const n = parseInt(prompt('How many records should FormPilot process automatically? (It stops on any problem.)', '5'), 10); if (!(n > 0)) return; q = { profile: FP.profile.name, left: n, tries: 0, last: -1 }; }
  else { if (!q || q.profile !== FP.profile.name || !q.left) return; if (q.last === FP.cursor) q.tries++; else q.tries = 0; if (q.tries > 2) { store.del('local', QK); toast('Auto-run stopped: the same record kept coming back (the Save may have failed).', { kind: 'bad', ms: 9000 }); return; } }
  FP.queue = { stop: false }; q.last = FP.cursor; store.set('local', QK, q);
  BANNER.textContent = ''; BANNER.append(h('span', {}, '▶ Auto-run: ' + q.left + ' left'), h('button', { onclick: () => { FP.queue.stop = true; store.del('local', QK); BANNER.style.display = 'none'; toast('Auto-run stopped.'); } }, 'Stop')); BANNER.style.display = 'flex';
  while (!FP.queue.stop && q.left > 0 && stateOf(FP.cursor) !== 'done') {
    const res = await doFill({ quiet: true }); if (!res) break;
    if (res.problems.length || !res.filled) { setState(FP.cursor, 'flag'); toast('Auto-run stopped: problems on ' + recLabel(FP.cursor), { kind: 'bad', ms: 9000 }); store.del('local', QK); break; }
    const row = FP.cursor; setState(row, 'done'); const nx = nextPending(row); q.left--; q.last = nx; if (nx >= 0 && nx !== row) FP.cursor = nx; saveProgress();
    if (q.left <= 0 || nx < 0) store.del('local', QK); else store.set('local', QK, q);
    const b = findButton(page.after); if (!b) { toast('Could not find the Save button on the page — stopped.', { kind: 'bad' }); store.del('local', QK); break; }
    await sleep(300); b.click(); await sleep(s.queueDelay || 1800);
    if (nx < 0) { toast('All records processed 🎉', { kind: 'ok' }); break; }
  }
  BANNER.style.display = 'none'; renderAll();
}
function resumeQueueIfAny() { const q = store.get('local', QK); if (q && q.profile === FP.profile.name && q.left > 0 && currentPage() && currentPage().after) setTimeout(() => runQueue(true), 900); }

/* ---- the tab ---- */
function viewFill() {
  const w = h('div', { class: 'pad' }), page = currentPage();
  if (!FP.table) { w.append(h('div', { class: 'card center' }, h('div', { class: 'b mb' }, 'No data loaded'), btn('Load data →', () => { UI.tab = 'data'; renderAll(); }, 'pri'))); return w; }
  if (!page || !page.mappings.length) w.append(h('div', { class: 'card soft row' }, h('span', { class: 'grow small' }, 'This page has no field mapping yet.'), btn('Map fields →', () => { UI.tab = 'map'; renderAll(); }, 'pri sm')));
  const st = stats(), t = FP.table, cur = t.rows[FP.cursor];
  w.append(h('div', { class: 'card' }, h('div', { class: 'row mb' }, h('span', { class: 'b grow' }, st.done + ' of ' + st.total + ' done'), st.flag ? h('span', { class: 'chip warn' }, '⚑ ' + st.flag) : null, st.skip ? h('span', { class: 'chip' }, '↷ ' + st.skip) : null, h('span', { class: 'chip' }, st.pending + ' pending')), h('div', { class: 'bar' }, h('i', { style: { width: (st.total ? 100 * st.done / st.total : 0) + '%' } }))));
  const q = h('input', { type: 'search', placeholder: 'Search any column… (name, ID, anything)', value: UI.search, oninput: e => { UI.search = e.target.value; drawList(); } });
  const fsel = selectEl([['all', 'All'], ['pending', 'Pending'], ['done', 'Done'], ['flag', 'Flagged'], ['skip', 'Skipped']], UI.rfilter || 'all', v => { UI.rfilter = v; drawList(); }, 'f');
  const list = h('div', { class: 'scroll', style: { maxHeight: '152px' } });
  function drawList() {
    list.textContent = ''; let idx = searchRows(t, UI.search) || t.rows.map((_, i) => i);
    const f = UI.rfilter || 'all'; if (f !== 'all') idx = idx.filter(i => f === 'pending' ? !stateOf(i) : stateOf(i) === f);
    idx.slice(0, 250).forEach(i => list.append(h('div', { class: 'rec' + (i === FP.cursor ? ' cur' : ''), 'data-i': i, onclick: () => goto(i) }, h('span', { class: 'ix' }, i + 1), h('span', { class: 'grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, recLabel(i)), h('span', { class: 'dot ' + stateOf(i) }))));
    if (!idx.length) list.append(h('div', { class: 'center mut', style: { padding: '14px' } }, 'No records match'));
    const c = list.querySelector('.cur'); if (c) setTimeout(() => c.scrollIntoView({ block: 'nearest' }), 0);
  }
  w.append(h('div', { class: 'row mb' }, h('div', { class: 'grow' }, q), h('div', { style: { width: '88px' } }, fsel)), list); drawList();
  const kv = h('div', { class: 'kv' }); t.columns.forEach((c, i) => { if (clean(cur[i]) && kv.children.length < 16) kv.append(h('span', {}, c), h('span', { title: cur[i] }, cur[i])); });
  w.append(h('div', { class: 'card mt' }, h('div', { class: 'row mb' }, h('span', { class: 'chip acc' }, '#' + (FP.cursor + 1) + ' of ' + t.rows.length), h('b', { class: 'grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, recLabel(FP.cursor)), stateOf(FP.cursor) ? h('span', { class: 'chip ' + (stateOf(FP.cursor) === 'done' ? 'ok' : 'warn') }, stateOf(FP.cursor)) : null), kv));
  w.append(h('div', { class: 'row mb' }, btn('◀', () => goto(FP.cursor - 1), '', 'Previous record'), btn('▶', () => goto(FP.cursor + 1), '', 'Next record'), btn('🔎 Detect', detectFromPage, '', 'Work out which record the page currently shows'), h('span', { class: 'grow' }), btn('✓ Done', () => markAndNext('done'), 'ok', 'Mark done and go to next pending'), btn('↷', () => markAndNext('skip'), '', 'Skip'), btn('⚑', () => markAndNext('flag'), '', 'Flag for review')));
  w.append(btn('▶ Fill this record', () => doFill(), 'pri big'), h('div', { class: 'row mt mb' }, btn('👁 Preview', () => doFill({ dry: true })), btn('↩ Undo', undoFill, '', 'Restore the form to how it was before the last fill'), h('span', { class: 'grow' }), h('span', { class: 'mut small' }, 'Alt+Shift+Enter')));
  w.append(toggle('Mark done & jump to next after filling', 'autoAdvance', 'So the next record is ready after the page reloads'), toggle('Only fill empty fields', 'onlyEmpty'));
  if (UI.result && UI.result.row !== undefined) {
    const r = UI.result; w.append(h('div', { class: 'card mt ' + (r.problems.length ? '' : 'soft') }, h('div', { class: 'b mb' }, (r.problems.length ? '⚠ ' : '✓ ') + 'Last fill: ' + r.filled + ' field' + (r.filled === 1 ? '' : 's') + ' · ' + recLabel(r.row)),
      r.problems.map(e => h('div', { class: 'small', style: { color: 'var(--bad)' } }, '✕ ' + (e.mapping.to.ctx ? e.mapping.to.ctx + ' › ' : '') + e.mapping.to.label + ': ' + e.note)),
      r.problems.length ? h('div', { class: 'mut small mt' }, 'Open the section that is not visible, or fix the mapping in tab 2.') : null));
  }
  const n = h('input', { type: 'number', value: 5, min: 1, style: { width: '60px' } });
  w.append(h('details', { class: 'mt' }, h('summary', {}, 'Advanced'), h('div', { class: 'card soft' }, h('div', { class: 'b' }, 'Grid fill'), h('div', { class: 'mut small mb' }, 'For pages with a table of repeated rows (one record per row): fill the next N records into rows 1…N.'), h('div', { class: 'row' }, n, h('span', { class: 'small' }, 'rows'), btn('Grid fill', () => gridFill(+n.value || 1)))),
    h('div', { class: 'card soft' }, h('div', { class: 'b' }, 'Auto-run (experimental)'), h('div', { class: 'mut small mb' }, 'Fills a record, clicks your Save button, then continues with the next one — stopping on any problem. Needs a Save button chosen in More → Automation. Keeps going after page reloads only with the userscript version.'), btn('Start auto-run…', () => runQueue(false)))));
  return w;
}

/* ───────── FormPilot · 74 More tab: profiles, settings, backup, bookmark, automation, help ───────── */
function section(title, open, ...kids) { return h('details', { class: 'card', open: open ? '' : null }, h('summary', {}, title), ...kids); }
function fileButton(label, accept, onfile) {
  const inp = h('input', { type: 'file', accept, style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; if (f) f.text().then(onfile); } });
  return h('span', {}, btn(label, () => inp.click()), inp);
}
function viewMore() {
  const w = h('div', { class: 'pad' }), s = settings(), P = FP.profile, names = listProfiles();
  /* profile */
  w.append(section('Profile', true,
    h('div', { class: 'mut small mb' }, 'A profile = your field mappings + settings for one kind of job. Keep one per website / form.'),
    h('div', { class: 'row mb' }, h('div', { class: 'grow' }, selectEl(names, P.name, v => { switchProfile(v); renderAll(); })), btn('New', () => { const n = prompt('Name for the new profile:', 'New profile'); if (n) { newProfile(n); renderAll(); } }), btn('Rename', () => { const n = prompt('Rename profile to:', P.name); if (n && !renameProfile(n)) toast('That name is not available.'); else renderAll(); })),
    h('div', { class: 'row' }, btn('Delete this profile', () => { if (confirm('Delete profile "' + P.name + '" and its stored data?')) { deleteProfile(P.name); renderAll(); } }, 'danger sm')),
    h('h4', { class: 'mt' }, 'Pages in this profile'),
    P.pages.length ? P.pages.map(pg => h('div', { class: 'row mb' }, h('div', { class: 'grow' }, h('input', { type: 'text', value: pg.match, title: 'URL pattern (host/path, * = anything)', onchange: e => { pg.match = clean(e.target.value) || pg.match; saveProfile(); renderAll(); } }), h('div', { class: 'mut small' }, pg.name + ' · ' + pg.mappings.length + ' fields' + (pg === currentPage() ? ' · this page' : ''))), btn('✕', () => { if (confirm('Delete the mappings of this page?')) { P.pages = P.pages.filter(x => x !== pg); saveProfile(); renderAll(); } }, 'danger sm'))) : h('div', { class: 'mut small' }, 'No pages yet. Map fields on a page and it appears here.'),
    P.pages.length && !currentPage() ? h('div', { class: 'row mt' }, selectEl([['', 'Copy mappings from…']].concat(P.pages.map((pg, i) => [i, pg.name])), '', v => { if (v !== '') { createPage(P.pages[+v]); renderAll(); toast('Copied. Adjust anything that differs.', { kind: 'ok' }); } })) : null));
  /* fill settings */
  const keyAdd = FP.table ? selectEl([['', '+ column…']].concat(FP.table.columns.map(c => [c, c])), '', v => { if (v && !s.keyCols.includes(v)) { s.keyCols = s.keyCols.concat(v); saveProfile(); renderAll(); } }) : null;
  w.append(section('Fill settings', false,
    toggle('Only fill empty fields', 'onlyEmpty'), toggle('Highlight filled fields', 'highlight'), toggle('Type like a human', 'typing', 'Key-by-key typing for pages that ignore pasted values'),
    toggle('Include hidden fields in scans', 'includeHidden', 'Rarely needed', () => { UI.fields = null; }), toggle('Keyboard shortcuts', 'hotkeys', 'Alt+Shift+Enter fill · Alt+Shift+←/→ previous/next'),
    h('div', { class: 'row mb mt' }, h('span', { class: 'grow' }, 'Dates in my data are'), selectEl([['DMY', 'DD/MM/YYYY'], ['MDY', 'MM/DD/YYYY'], ['YMD', 'YYYY-MM-DD']], s.dateOrder, v => { s.dateOrder = v; saveProfile(); })),
    h('div', { class: 'row mb' }, h('span', { class: 'grow' }, 'Write dates (Date format) as'), selectEl(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MM-YYYY', 'DD MMM YYYY', 'D MMMM YYYY'], s.dateOut, v => { s.dateOut = v; saveProfile(); })),
    h('div', { class: 'row mb' }, h('span', { class: 'grow' }, 'Wait after dropdown changes'), h('div', { style: { width: '90px' } }, selectEl([[0, 'none'], [150, '0.15 s'], [400, '0.4 s'], [1000, '1 s']], s.selectDelay, v => { s.selectDelay = +v; saveProfile(); }))),
    h('div', { class: 'row mb' }, h('span', { class: 'grow' }, 'Theme'), h('div', { style: { width: '90px' } }, selectEl([['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], s.theme, v => { s.theme = v; saveProfile(); applyTheme(); }))),
    h('div', { class: 'row mb' }, h('span', { class: 'grow' }, 'Keep data'), h('div', { style: { width: '150px' } }, selectEl([['session', 'Until I close the tab'], ['local', 'In this browser']], s.persistData, v => { s.persistData = v; saveProfile(); saveData(); toast(v === 'local' ? 'Data is now kept in this browser (not in private windows after closing).' : 'Data will be forgotten when this tab closes.'); }))),
    h('div', { class: 'b small' }, 'Columns shown in record lists'), h('div', { class: 'row wrap mt' }, (s.keyCols || []).map(c => h('span', { class: 'chip acc' }, c, ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); s.keyCols = s.keyCols.filter(x => x !== c); saveProfile(); renderAll(); } }, '✕'))), keyAdd ? h('div', { style: { width: '130px' } }, keyAdd) : null)));
  /* backup / share */
  w.append(section('Backup & share', false,
    h('div', { class: 'mut small mb' }, 'Profiles live in this browser only. Export them to reuse on another computer or share with a colleague.'),
    h('div', { class: 'row wrap mb' }, btn('⬇ Profile (no data)', () => download('formpilot-' + P.name.replace(/\W+/g, '_') + '.json', JSON.stringify(exportProfileObject(false), null, 1), 'application/json'), '', 'Mappings and settings only — safe to share'), btn('⬇ With data', () => download('formpilot-' + P.name.replace(/\W+/g, '_') + '-with-data.json', JSON.stringify(exportProfileObject(true)), 'application/json'), '', 'Includes your records — keep private'), fileButton('⬆ Import profile', '.json', t => { try { const n = importProfileObject(JSON.parse(t)); renderAll(); toast('Imported "' + n + '"', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'bad' }); } })),
    FP.table ? btn('⬇ Progress as CSV (data + status)', () => download('formpilot-progress.csv', csvOf(FP.table, [{ name: 'FormPilot status', val: i => stateOf(i) }]), 'text/csv')) : null));
  /* personalised bookmark */
  let bm = ''; const sizeNote = h('div', { class: 'mut small mt' }, 'Preparing…');
  w.append(section('Personalised bookmark', false,
    h('div', { class: 'mut small mb' }, 'Make a bookmark that already contains your profile (and optionally your data). Handy for private windows or other computers: one click and everything is there.'),
    h('div', { class: 'row wrap mb' }, h('a', { class: 'btn pri', id: 'fp-pbm', href: '#', title: 'Drag me to the bookmarks bar', onclick: e => { e.preventDefault(); toast('Drag this button to your bookmarks bar.'); }, style: { padding: '6px 12px', borderRadius: '9px', textDecoration: 'none', color: '#fff', background: 'linear-gradient(135deg,var(--acc),var(--acc2))', fontWeight: 600, cursor: 'grab' } }, '🧭 ' + P.name), h('span', { class: 'mut small' }, '← drag to bookmarks bar')),
    h('div', { class: 'row wrap' }, btn('Copy code (profile only)', async () => toast(await copyText(bm || await personalBookmarklet(false)) ? 'Copied. Paste it as the URL of a new bookmark.' : 'Could not copy.')), FP.table ? btn('Copy code with data', async () => { const c = await personalBookmarklet(true); toast(await copyText(c) ? 'Copied (' + Math.round(c.length / 1024) + ' KB). Contains your records — keep it private.' : 'Could not copy.'); }) : null),
    sizeNote));
  personalBookmarklet(false).then(u => { bm = u; const a = w.querySelector('#fp-pbm'); if (a) a.href = u; sizeNote.textContent = 'Size without data: ' + Math.round(u.length / 1024) + ' KB (browsers accept up to 64 KB; with a lot of data use Export profile instead).'; }).catch(() => { sizeNote.textContent = 'Could not prepare the bookmark in this browser — use Export profile instead.'; });
  /* automation */
  const pg = currentPage();
  w.append(section('Automation (optional)', false,
    h('div', { class: 'mut small mb' }, 'Choose the button that saves a record on this page. It is only clicked when you use Auto-run, never otherwise.'),
    pg ? h('div', { class: 'row mb' }, h('div', { class: 'grow' }, pg.after ? h('span', { class: 'chip ok' }, '✓ ' + (pg.after.label || 'button')) : h('span', { class: 'mut' }, 'No Save button chosen')), btn(pg.after ? 'Change' : '🎯 Pick button', () => { startPick({ text: 'Click the Save / Submit button', any: true, cb: el => { const b = el.closest('button,a,input,[role=button]') || el; pg.after = describeButton(b); saveProfile(); stopPick(); renderAll(); toast('Save button: ' + (pg.after.label || '(unnamed)'), { kind: 'ok' }); } }); }), pg.after ? btn('✕', () => { pg.after = null; saveProfile(); renderAll(); }, 'danger sm') : null) : h('div', { class: 'mut small' }, 'Map this page first.'),
    h('div', { class: 'row mb' }, h('span', { class: 'grow' }, 'Wait after clicking Save'), h('div', { style: { width: '90px' } }, selectEl([[800, '0.8 s'], [1800, '1.8 s'], [3000, '3 s'], [6000, '6 s']], s.queueDelay, v => { s.queueDelay = +v; saveProfile(); })))));
  /* help */
  w.append(section('Help & shortcuts', false,
    h('div', { class: 'small' }, h('p', {}, h('b', {}, 'Template syntax'), ' — in a custom source: ', h('span', { class: 'mono' }, '{First Name} {Last Name|upper}')), h('p', {}, 'Filters: ' + Object.keys(FILTER_HELP).map(k => k).join(', ') + '. Example: ', h('span', { class: 'mono' }, '{Phone|digits|slice:-10}'), ' · ', h('span', { class: 'mono' }, '{Fee|when:Paid}')),
      h('p', {}, h('b', {}, 'Shortcuts'), ': Alt+Shift+Enter fill · Alt+Shift+←/→ previous/next · Alt+Shift+F show/hide panel.'),
      h('p', {}, 'Nothing leaves your computer. FormPilot never presses Save/Submit unless you set up Auto-run.'),
      h('p', { class: 'mut' }, 'FormPilot v' + FP_VERSION + ' · MIT licence'))));
  return w;
}

/* ───────── FormPilot · 80 pick mode: click things on the page ───────── */
const PICK = { on: false, cb: null, any: false, last: null };
const inHost = e => { const p = e.composedPath ? e.composedPath() : []; return p.includes(HOST); };
function pickTarget(e) {
  let n = (e.composedPath ? e.composedPath()[0] : e.target); if (!n || n.nodeType !== 1) return null;
  if (PICK.any) return n.closest('button,a,input,[role=button]') || n;
  const f = n.closest(FIELD_SEL); if (f && isFieldEl(f)) return f;
  const lab = n.closest('label'); if (lab) { const c = lab.control || lab.querySelector(FIELD_SEL); if (c) return c; }
  for (let a = n, i = 0; a && i < 4; a = a.parentElement, i++) { const inside = a.querySelectorAll(FIELD_SEL); if (inside.length === 1 && isFieldEl(inside[0])) return inside[0]; if (inside.length > 1) { const names = new Set([...inside].map(x => x.name || x.id)); if (names.size === 1 && inside[0].type === 'radio') return inside[0]; break; } }
  return null;
}
function pickMove(e) {
  if (inHost(e)) { HL.style.display = 'none'; return; }
  const t = pickTarget(e); if (!t) { HL.style.display = 'none'; return; }
  const r = (t.type === 'radio' || t.type === 'checkbox') && t.parentElement ? t.parentElement.getBoundingClientRect() : t.getBoundingClientRect();
  Object.assign(HL.style, { display: 'block', left: r.left - 2 + 'px', top: r.top - 2 + 'px', width: r.width + 4 + 'px', height: r.height + 4 + 'px' });
}
function pickBlock(e) { if (inHost(e)) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); }
function pickClick(e) {
  if (inHost(e)) return; pickBlock(e); const t = pickTarget(e);
  if (!t) { toast('That is not a form field — click inside a box, dropdown or checkbox.'); return; }
  flash(t, '#4f46e5'); PICK.cb(t);
}
function pickKey(e) { if (e.key === 'Escape') { e.preventDefault(); stopPick(); } }
function startPick(o) {
  stopPick(true); PICK.on = true; PICK.cb = o.cb; PICK.any = !!o.any; UI.pick = true;
  addEventListener('mousemove', pickMove, true); addEventListener('click', pickClick, true);
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'dblclick'].forEach(t => addEventListener(t, pickBlock, true));
  addEventListener('keydown', pickKey, true);
  BANNER.textContent = ''; BANNER.append(h('span', {}, '🎯 ' + o.text), h('button', { onclick: () => stopPick() }, 'Done (Esc)')); BANNER.style.display = 'flex';
}
function stopPick(quiet) {
  if (!PICK.on) { UI.pick = false; return; } PICK.on = false; UI.pick = false;
  removeEventListener('mousemove', pickMove, true); removeEventListener('click', pickClick, true);
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'dblclick'].forEach(t => removeEventListener(t, pickBlock, true));
  removeEventListener('keydown', pickKey, true); BANNER.style.display = 'none'; HL.style.display = 'none';
  if (!quiet) renderAll();
}

/* ───────── FormPilot · 90 boot ───────── */
function onHotkey(e) {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'F' || e.key === 'f') { e.preventDefault(); if (!_mounted || HOST.style.display === 'none') open(); else showPanel(false); return; }
  if (!settings().hotkeys || !FP.table) return;
  if (e.key === 'Enter') { e.preventDefault(); doFill(); } else if (e.key === 'ArrowRight') { e.preventDefault(); goto(FP.cursor + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goto(FP.cursor - 1); }
}
let _mounted = false;
function ensureMounted() { if (_mounted) return; _mounted = true; mountUI(); on(what => { if (what === 'data' || what === 'profile' || what === 'page') { UI.fields = null; renderAll(); } }); }
function open() { ensureMounted(); showPanel(true); if (FP.ui.min) setMin(false); else renderAll(); }

const quiet = !!window.__FP_QUIET;
initState(window.__FP_BOOT); delete window.__FP_BOOT;
addEventListener('keydown', onHotkey, true);
const API = { version: FP_VERSION, open, close: () => HOST && showPanel(false), FP, scanPage, describe, resolveField, planRecord, executePlan, doFill, goto, render, parseAny, buildTable, suggestMapping, matchScore, parseDate, formatDate, useTable, startPickMap, setMin, stats, importProfileObject, exportProfileObject, personalBookmarklet, detectRecord, learnFromPage, searchRows, inferColumnType, matchOption, UI, upsertMapping, ensurePage, currentPage, rescan, gridFill, autoMap, undoFill, labelScore, jsUrl, runQueue, describeButton, findButton };
window.__FORMPILOT__ = API;
if (!quiet) open();
else if (currentPage() || store.get('local', QK)) { ensureMounted(); setMin(true, true); renderPill(); resumeQueueIfAny(); }

})();
