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
