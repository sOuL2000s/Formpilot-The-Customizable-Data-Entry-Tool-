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
