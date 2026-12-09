// Unit tests for the pure logic. Run: npm test
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const code = readFileSync(new URL('../dist/formpilot.js', import.meta.url), 'utf8');
function boot(html = '<!doctype html><body></body>') {
  const dom = new JSDOM(html, { url: 'https://example.test/form', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window; w.HTMLElement.prototype.getClientRects = function () { return [{ width: 10, height: 10 }]; };
  w.__FP_QUIET = true; w.eval(code); return { w, A: w.__FORMPILOT__ };
}
const { w, A } = boot();

test('CSV: quotes, delimiter sniffing, header dedupe', async () => {
  const r = await A.parseAny('a;b;b\n"x;1";2;3\n', 'x.csv');
  assert.equal(r.delimiter, ';');
  const t = A.buildTable(r.sheets[0].rows, true);
  assert.deepEqual(t.columns, ['a', 'b', 'b (2)']); assert.deepEqual(t.rows[0], ['x;1', '2', '3']);
});
test('pasted Excel cells (TSV)', async () => {
  const r = await A.parseAny('Name\tAge\nAsha\t30\nBrian\t41', 'pasted'); const t = A.buildTable(r.sheets[0].rows);
  assert.equal(t.rows.length, 2); assert.equal(t.columns[1], 'Age');
});
test('JSON: array of objects and object-of-arrays', async () => {
  let t = A.buildTable((await A.parseAny('[{"a":1,"b":"x"},{"a":2,"c":true}]', 'd.json')).sheets[0].rows);
  assert.deepEqual(t.columns, ['a', 'b', 'c']); assert.equal(t.rows[1][2], 'true');
  t = A.buildTable((await A.parseAny('{"rows":[[1,2],[3,4]]}', 'd.json')).sheets[0].rows, false); assert.equal(t.rows.length, 2);
});
test('dates: many notations', () => {
  const f = (s, o) => { const p = A.parseDate(s, o); return p && A.formatDate(p, 'YYYY-MM-DD'); };
  assert.equal(f('14/03/1995'), '1995-03-14'); assert.equal(f('03/14/1995', 'MDY'), '1995-03-14'); assert.equal(f('02/11/1988'), '1988-11-02'); assert.equal(f('02/11/1988', 'MDY'), '1988-02-11');
  assert.equal(f('12 Jan 2005'), '2005-01-12'); assert.equal(f('January 5, 2001'), '2001-01-05'); assert.equal(f('2020-02-30'), null); assert.equal(f('45000'), '2023-03-15'); assert.equal(f('hello'), null);
});
test('template engine: filters, case-insensitive columns, constants', () => {
  const cols = ['First Name', 'Last Name', 'Phone', 'Fee', 'DOB'], row = ['asha', 'rao', '+91 98765 43210', '', '14/03/1995'];
  const R = (t) => A.render(t, row, cols, { dateOrder: 'DMY', index: 6 }).text;
  assert.equal(R('{first name|title} {Last Name|upper}'), 'Asha RAO'); assert.equal(R('{Phone|phone10}'), '9876543210'); assert.equal(R('{Fee|default:0}'), '0'); assert.equal(R('{Fee|when:Paid}'), '');
  assert.equal(R('REF-{#|pad:4}'), 'REF-0007'); assert.equal(R('{DOB|date:YYYY-MM-DD}'), '1995-03-14'); assert.equal(R('fixed text'), 'fixed text'); assert.equal(R('{Last Name|initials}'), 'R');
  assert.deepEqual(A.render('{Nope}', row, cols, {}).missing, ['Nope']);
});
test('search: all words must match, best first', () => {
  const t = A.buildTable([['Name', 'City'], ['Asha Rao', 'Pune'], ['Rao Mehta', 'Delhi'], ['Brian', 'Rao Town']]);
  assert.equal(A.searchRows(t, 'rao').length, 3); assert.equal(A.searchRows(t, 'rao')[0], 1);   // exact-prefix match first
  assert.equal(A.searchRows(t, 'rao pune').length, 1); assert.equal(A.searchRows(t, 'zzz').length, 0);
});
test('column type inference', () => {
  assert.equal(A.inferColumnType(['a@b.co', 'c@d.org']), 'email'); assert.equal(A.inferColumnType(['98765 43210', '+91 9000000000']), 'phone');
  assert.equal(A.inferColumnType(['14/03/1995', '02/11/1988']), 'date'); assert.equal(A.inferColumnType(['12', '2', '35']), 'number');
  assert.equal(A.inferColumnType(['Yes', 'No']), 'yesno');
});
test('option matching: synonyms, prefix, fuzzy', () => {
  const o = t => t.map(x => ({ text: x, value: x }));
  assert.equal(A.matchOption('Y', o(['No', 'Yes'])).text, 'Yes'); assert.equal(A.matchOption('Male', o(['Select', 'Male', 'Female'])).text, 'Male');
  assert.equal(A.matchOption('united st', o(['India', 'United States'])).text, 'United States'); assert.equal(A.matchOption('Engeneering', o(['Engineering', 'Sales'])).text, 'Engineering');
  assert.equal(A.matchOption('Mars', o(['India', 'Spain'])), null);
});

const FORM = `<body><h3>Contact</h3><label for=a>Full name *</label><input id=a name=x><label>E-mail <input type=email name=e></label>
<h3>Marks 10th</h3><table><thead><tr><th>Subject</th><th>Full</th><th>Obtained</th></tr></thead><tbody><tr><td>Maths</td><td><input></td><td><input></td></tr></tbody></table>
<h3>Marks 12th</h3><table><thead><tr><th>Subject</th><th>Full</th><th>Obtained</th></tr></thead><tbody><tr><td>Maths</td><td><input></td><td><input></td></tr></tbody></table></body>`;
test('scan: labels, sections, column headers, nth', () => {
  const { A: B } = boot(FORM); const f = B.scanPage();
  assert.equal(f[0].label, 'Full name'); assert.equal(f[0].ctx, 'Contact'); assert.equal(f[1].label, 'E-mail'); assert.equal(f[1].type, 'email');
  const m10 = f.filter(x => x.label === 'Maths' && /10th/.test(x.ctx)); assert.equal(m10.length, 2); assert.equal(m10[0].sub, 'Full'); assert.equal(m10[1].sub, 'Obtained');
});
test('resolve: rule descriptors pick the right section and column', () => {
  const { A: B } = boot(FORM); const f = B.scanPage();
  const r = B.resolveField({ label: 'maths|mathematics', ctx: '12th|!10th', nth: -1, kind: 'text' }, f);
  assert.ok(r && r.field.ctx === 'Marks 12th' && r.field.sub === 'Obtained');
  const r2 = B.resolveField({ label: 'Maths', ctx: 'Marks 10th', sub: 'Full', kind: 'text', nth: 0 }, f); assert.equal(r2.field.sub, 'Full'); assert.equal(r2.field.ctx, 'Marks 10th');
  assert.equal(B.resolveField({ label: 'Does not exist', kind: 'text', nth: 0 }, f), null);
});
test('auto-map suggests by name, synonyms and data type', () => {
  const { A: B } = boot('<body><label>Mobile no <input name=m></label><label>Surname <input></label><label>Date of birth <input type=date></label></body>');
  const f = B.scanPage(), t = B.buildTable([['Last name', 'Contact', 'DOB'], ['Rao', '98765 43210', '14/03/1995']]);
  const s = B.suggestMapping(f, t); assert.equal(s.get(0).col, 'Contact'); assert.equal(s.get(1).col, 'Last name'); assert.equal(s.get(2).col, 'DOB');
});
test('fill plan + execute on a plain form, with undo', async () => {
  const { w: W, A: B } = boot('<body><label>Name <input id=n></label><label>Country <select id=c><option value="">-</option><option value="IN">India</option></select></label><label><input type=checkbox id=k> Agree</label><input type=radio name=g value=m id=gm><label for=gm>Male</label></body>');
  const t = B.buildTable([['Name', 'Country', 'Agree', 'Sex'], ['Asha', 'india', 'yes', 'M']]); 
  B.FP.table = { columns: t.columns, rows: t.rows }; const page = B.ensurePage();
  const f = B.scanPage(); for (const x of f) { const col = { text: 'Name', select: 'Country', checkbox: 'Agree', radio: 'Sex' }[x.kind]; if (col) B.upsertMapping(page, B.describe(x), '{' + col + '}'); }
  const plan = B.planRecord(page, B.FP.table, 0, B.scanPage(), B.FP.profile.settings); const res = await B.executePlan(plan, B.FP.profile.settings);
  const d = W.document; assert.equal(d.getElementById('n').value, 'Asha'); assert.equal(d.getElementById('c').value, 'IN'); assert.equal(d.getElementById('k').checked, true); assert.equal(d.getElementById('gm').checked, true); assert.equal(res.problems.length, 0);
  assert.ok(res.undo.length >= 3);
});
test('profile export/import round-trip', () => {
  const { A: B } = boot('<body><input name=q></body>'); const page = B.ensurePage(); B.upsertMapping(page, { label: 'Q', kind: 'text', nth: 0 }, '{Q}');
  const o = B.exportProfileObject(false); assert.equal(o.pages[0].mappings.length, 1); const n = B.importProfileObject(o, 'copy'); assert.equal(n, 'copy'); assert.equal(B.FP.profile.pages[0].mappings[0].from, '{Q}');
  assert.throws(() => B.importProfileObject({ nope: 1 }));
});

test('installer page: generated HTML is well-formed and carries the bookmarklet once', () => {
  // The bookmarklet code contains "$&", "$'" and "$`", which String.replace would treat as patterns. Regression test.
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const tpl = readFileSync(new URL('../web/install.template.html', import.meta.url), 'utf8');
  const bm = readFileSync(new URL('../dist/bookmarklet.txt', import.meta.url), 'utf8');
  const count = (re) => (html.match(re) || []).length;
  assert.equal(count(/<textarea\b/g), count(/<\/textarea>/g), 'balanced textareas');
  assert.equal(count(/<script\b/g), count(/<\/script>/g), 'balanced scripts');
  assert.ok(!/\{\{\w+\}\}/.test(html), 'no unfilled placeholders');
  assert.ok(html.length < tpl.length + 2 * bm.length, 'page size is sane (' + html.length + ' bytes)');
  const m = html.match(/id="bm" href="([^"]*)"/); assert.ok(m, 'bookmark link present');
  const href = m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  assert.equal(href, bm, 'link equals dist/bookmarklet.txt exactly');
  // visible text must not contain code
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<a class="bm"[^>]*>/g, '<a>').replace(/<[^>]+>/g, ' ');
  assert.ok(!/function\s*\(|=>|use strict/.test(text), 'no code in the visible text');
});
