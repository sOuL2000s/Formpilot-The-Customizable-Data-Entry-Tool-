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
