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
