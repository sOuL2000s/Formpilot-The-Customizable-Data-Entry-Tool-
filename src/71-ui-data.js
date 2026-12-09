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
