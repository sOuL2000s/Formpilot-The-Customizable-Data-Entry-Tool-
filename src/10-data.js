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
