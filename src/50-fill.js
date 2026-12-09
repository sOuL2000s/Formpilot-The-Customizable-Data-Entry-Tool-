/* ───────── FormPilot · 50 fill engine ───────── */
const nativeSet = (el, v) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const w = el.ownerDocument.defaultView, P = w ? (el.tagName === 'SELECT' ? w.HTMLSelectElement : el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : w.HTMLInputElement).prototype : proto;
  const d = Object.getOwnPropertyDescriptor(P, 'value'); if (d && d.set) d.set.call(el, v); else el.value = v;
};
function fire(el, type, init) {
  const w = el.ownerDocument.defaultView || window;
  let ev; try { ev = type === 'input' ? new w.InputEvent('input', Object.assign({ bubbles: true, composed: true }, init)) : /^key/.test(type) ? new w.KeyboardEvent(type, Object.assign({ bubbles: true }, init)) : new w.Event(type, { bubbles: true }); } catch (e) { ev = new w.Event(type, { bubbles: true }); }
  el.dispatchEvent(ev);
}
function flash(el, color) {
  if (!el || !el.style) return;
  const t = el.type === 'radio' || el.type === 'checkbox' ? (el.parentElement || el) : el;
  const prev = t.style.getPropertyValue('outline'), prevP = t.style.getPropertyPriority('outline'), prevO = t.style.getPropertyValue('outline-offset');
  t.style.setProperty('outline', '2px solid ' + color, 'important'); t.style.setProperty('outline-offset', '1px', 'important');
  setTimeout(() => { prev ? t.style.setProperty('outline', prev, prevP) : t.style.removeProperty('outline'); prevO ? t.style.setProperty('outline-offset', prevO) : t.style.removeProperty('outline-offset'); }, 1600);
}

const TRUE_RX = /^(y|yes|true|1|x|✓|✔|checked|on|t)$/i, FALSE_RX = /^(n|no|false|0|off|f|unchecked|-)$/i;
const OPT_SYN = { y: 'yes', t: 'yes', true: 'yes', 1: 'yes', n: 'no', f: 'no', false: 'no', 0: 'no', m: 'male', f_: 'female' };
/** choose the best option for a value: exact → word → prefix → contains → fuzzy */
function matchOption(value, options) {
  const v = norm(value); if (!v) return null;
  const syn = x => { const n = norm(x); return OPT_SYN[n] || n; };
  const sv = syn(value);
  const tests = [
    o => norm(o.text) === v || norm(o.value) === v, o => syn(o.text) === sv || syn(o.value) === sv,
    o => /^-?\d+(\.\d+)?$/.test(v) && (parseFloat(o.text) === parseFloat(v) || parseFloat(o.value) === parseFloat(v)),
    o => norm(o.text).startsWith(v) && norm(o.text) !== '', o => v.length > 2 && norm(o.text).includes(v), o => norm(o.text).length > 2 && v.includes(norm(o.text)),
  ];
  for (const t of tests) { const hit = options.filter(t); if (hit.length === 1 || (hit.length > 1 && t === tests[0])) return hit[0]; if (hit.length > 1) return hit[0]; }
  let best = null, bs = 0; options.forEach(o => { const s = sim(o.text, value); if (s > bs) { bs = s; best = o; } });
  return bs >= .72 ? best : null;
}

/** read the current value so it can be restored by Undo */
function snapshot(f) {
  switch (f.kind) {
    case 'select': return { v: f.el.value };
    case 'multiselect': return { v: [...f.el.options].map(o => o.selected) };
    case 'radio': case 'checkgroup': return { v: f.els.map(e => e.checked) };
    case 'checkbox': return { v: f.el.checked };
    case 'rich': return { v: f.el.textContent };
    default: return { v: f.el.value };
  }
}
function restore(f, s) {
  const el = f.el;
  switch (f.kind) {
    case 'select': nativeSet(el, s.v); fire(el, 'input'); fire(el, 'change'); break;
    case 'multiselect': [...el.options].forEach((o, i) => o.selected = s.v[i]); fire(el, 'change'); break;
    case 'radio': case 'checkgroup': f.els.forEach((e, i) => { if (e.checked !== s.v[i]) { e.checked = s.v[i]; fire(e, 'input'); fire(e, 'change'); } }); break;
    case 'checkbox': if (el.checked !== s.v) el.click(); break;
    case 'rich': el.textContent = s.v; fire(el, 'input'); break;
    default: nativeSet(el, s.v); fire(el, 'input'); fire(el, 'change');
  }
}
function setBool(el, want) { if (el.checked !== want) el.click(); if (el.checked !== want) { el.checked = want; fire(el, 'input'); fire(el, 'change'); } }

/** normalise a value for the target control type */
function coerceFor(f, value, cx) {
  const t = f.type;
  if (f.kind === 'date' || t === 'date' || t === 'datetime-local' || t === 'month' || t === 'week') {
    const p = parseDate(value, cx.dateOrder);
    if (p) { if (t === 'datetime-local') return formatDate(p, 'YYYY-MM-DD') + 'T' + formatDate(p, 'HH:mm'); if (t === 'month') return formatDate(p, 'YYYY-MM'); return formatDate(p, 'YYYY-MM-DD'); }
  }
  if (f.kind === 'time') { const m = value.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i); if (m) { let H = +m[1]; if (m[3]) { if (/pm/i.test(m[3]) && H < 12) H += 12; if (/am/i.test(m[3]) && H === 12) H = 0; } return String(H).padStart(2, '0') + ':' + m[2]; } }
  if (f.kind === 'number' && value !== '') { const n = value.replace(/[,\s]/g, ''); if (/^-?\d*\.?\d+$/.test(n)) return n; }
  return value;
}

/** put a value into one field. returns {ok, note} */
async function putValue(f, value, cx) {
  const el = f.el; value = coerceFor(f, String(value), cx);
  try {
    switch (f.kind) {
      case 'select': {
        const o = matchOption(value, f.options.filter(x => x.value !== '' || norm(x.text) !== ''));
        if (!o) return { ok: false, note: 'no option matches "' + value + '" (options: ' + f.options.slice(0, 6).map(x => x.text).join(', ') + (f.options.length > 6 ? '…' : '') + ')' };
        el.focus && el.focus(); nativeSet(el, o.value); if (el.value !== o.value) el.selectedIndex = [...el.options].indexOf(o.el);
        fire(el, 'input'); fire(el, 'change'); el.blur && el.blur(); return { ok: true, note: o.text !== value ? '→ ' + o.text : '' };
      }
      case 'multiselect': {
        const want = value.split(/[;|]|,(?!\d)/).map(clean).filter(Boolean); let miss = [];
        [...el.options].forEach(o => o.selected = false);
        want.forEach(w => { const o = matchOption(w, f.options); if (o) o.el.selected = true; else miss.push(w); });
        fire(el, 'input'); fire(el, 'change'); return miss.length ? { ok: false, note: 'no option for: ' + miss.join(', ') } : { ok: true };
      }
      case 'radio': {
        const o = matchOption(value, f.options); if (!o) return { ok: false, note: 'no choice matches "' + value + '" (' + f.options.map(x => x.text).join(' / ') + ')' };
        if (!o.el.checked) o.el.click(); if (!o.el.checked) { o.el.checked = true; fire(o.el, 'input'); fire(o.el, 'change'); }
        return { ok: true, note: o.text !== value ? '→ ' + o.text : '' };
      }
      case 'checkbox': {
        if (TRUE_RX.test(value.trim())) setBool(el, true); else if (FALSE_RX.test(value.trim()) || value === '') setBool(el, false);
        else setBool(el, true); return { ok: true };
      }
      case 'checkgroup': {
        const want = value.split(/[;|\/]|,(?!\d)/).map(clean).filter(Boolean); const miss = [];
        f.options.forEach(o => { if (o.el.checked) setBool(o.el, false); });
        want.forEach(w => { const o = matchOption(w, f.options); if (o) setBool(o.el, true); else miss.push(w); });
        return miss.length ? { ok: false, note: 'no checkbox for: ' + miss.join(', ') } : { ok: true };
      }
      case 'rich': {
        el.focus && el.focus();
        const sel = el.ownerDocument.getSelection(); if (sel) { sel.selectAllChildren(el); }
        let done = false; try { done = el.ownerDocument.execCommand('insertText', false, value); } catch (e) { }
        if (!done || clean(el.textContent) !== clean(value)) { el.textContent = value; fire(el, 'input', { inputType: 'insertText', data: value }); }
        el.blur && el.blur(); return { ok: true };
      }
      default: {
        if (f.readOnly) return { ok: false, note: 'field is read-only' };
        const max = parseInt(el.getAttribute('maxlength'), 10); let note = '';
        if (max > 0 && value.length > max) { value = value.slice(0, max); note = 'cut to ' + max + ' characters'; }
        el.focus && el.focus();
        if (cx.typing && !/^(date|time|datetime-local|month|week|color|range)$/.test(f.type)) {
          nativeSet(el, ''); fire(el, 'input');
          let cur = '';
          for (const ch of value) { fire(el, 'keydown', { key: ch }); fire(el, 'keypress', { key: ch }); cur += ch; nativeSet(el, cur); fire(el, 'input', { inputType: 'insertText', data: ch }); fire(el, 'keyup', { key: ch }); await sleep(cx.typingDelay || 12); }
        } else { nativeSet(el, value); fire(el, 'input', { inputType: 'insertText', data: value }); }
        fire(el, 'change');
        if (f.kind === 'combo' && cx.commit) { await sleep(250); fire(el, 'keydown', { key: 'Enter', code: 'Enter', keyCode: 13 }); fire(el, 'keyup', { key: 'Enter', code: 'Enter', keyCode: 13 }); }
        el.blur && el.blur();
        return { ok: true, note };
      }
    }
  } catch (e) { return { ok: false, note: 'error: ' + e.message }; }
}

/**
 * Build the plan for one record: for every enabled mapping -> {mapping, field, value, current, status}
 * status: ok | empty (nothing to enter) | missing (field not on page) | skip (only-empty) | nolabel
 */
function planRecord(page, table, rowIndex, fields, settings, opts) {
  opts = opts || {}; const row = table.rows[rowIndex], plan = [];
  const cxBase = { dateOrder: settings.dateOrder, dateOut: settings.dateOut, index: rowIndex };
  for (const m of page.mappings) {
    if (m.enabled === false) continue;
    const e = { mapping: m, field: null, value: '', current: '', status: 'ok', note: '' };
    const r = render(m.from, row, table.columns, cxBase);
    if (r.missing.length) { e.status = 'missing-col'; e.note = 'column not found: ' + r.missing.join(', '); plan.push(e); continue; }
    const res = resolveField(m.to, fields, { ignoreId: !!opts.grid });
    let f = res && res.field;
    if (res && opts.grid && res.group.length > 1) { const i = (m.to.nth < 0 ? res.group.length + m.to.nth : (m.to.nth || 0)) + opts.grid; f = res.group[i]; if (!f) { e.status = 'missing'; e.note = 'not enough rows on the page'; plan.push(e); continue; } }
    if (!f) { e.status = 'missing'; e.note = 'field not found on this page'; plan.push(e); continue; }
    e.field = f; e.current = getFieldValue(f);
    e.value = applyFormat(r.text, m.fmt, Object.assign({ targetType: f.type }, cxBase));
    if (e.value === '') { e.status = 'empty'; plan.push(e); continue; }
    if (settings.onlyEmpty && clean(e.current) !== '') { e.status = 'skip'; e.note = 'already has a value'; }
    plan.push(e);
  }
  plan.sort((a, b) => (a.field ? a.field.pos : 1e9) - (b.field ? b.field.pos : 1e9));
  return plan;
}

/** run a plan. Returns {filled, problems:[...], undo:[...]} */
async function executePlan(plan, settings, onProgress) {
  const undo = [], problems = []; let filled = 0;
  const cx = { dateOrder: settings.dateOrder, typing: settings.typing, typingDelay: settings.typingDelay };
  let rescanned = null;
  for (const e of plan) {
    if (e.status === 'missing' || e.status === 'missing-col') { problems.push(e); continue; }
    if (e.status !== 'ok') continue;
    let f = e.field;
    if (!f.el.isConnected) { rescanned = rescanned || scanPage({ includeHidden: settings.includeHidden }); const r = resolveField(e.mapping.to, rescanned); if (!r) { e.status = 'missing'; e.note = 'field disappeared (page changed while filling)'; problems.push(e); continue; } f = e.field = r.field; }
    undo.push({ f, snap: snapshot(f) });
    const r = await putValue(f, e.value, Object.assign({ commit: e.mapping.commit }, cx));
    e.result = r; if (r.ok) { filled++; if (settings.highlight !== false) flash(f.els[0] || f.el, '#16a34a'); if (r.note) e.note = r.note; }
    else { e.status = 'failed'; e.note = r.note; problems.push(e); if (settings.highlight !== false) flash(f.els[0] || f.el, '#dc2626'); }
    if (f.kind === 'select' && settings.selectDelay) await sleep(settings.selectDelay);
    onProgress && onProgress(e);
  }
  return { filled, problems, undo };
}
function undoAll(undo) { undo.slice().reverse().forEach(u => { try { restore(u.f, u.snap); } catch (e) { } }); }
