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
