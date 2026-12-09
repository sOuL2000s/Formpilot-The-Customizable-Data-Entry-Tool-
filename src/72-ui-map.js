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
