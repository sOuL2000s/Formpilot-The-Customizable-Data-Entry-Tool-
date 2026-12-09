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
