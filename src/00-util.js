/* ───────── FormPilot · 00 util ───────── */
const FP_VERSION = '1.0.0';
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
/** lowercase, accent-free, punctuation-free (Unicode aware, so Bengali/Hindi/etc. labels still work) */
const norm = s => clean(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = (() => { let n = 0; return p => (p || 'id') + (++n).toString(36) + Math.random().toString(36).slice(2, 5); })();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function bigrams(s) { const t = s.replace(/ /g, ''), m = new Map(); for (let i = 0; i < t.length - 1; i++) { const g = t.substr(i, 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
function dice(a, b) {
  const A = bigrams(a), B = bigrams(b); let inter = 0, ta = 0, tb = 0;
  A.forEach(v => ta += v); B.forEach(v => tb += v);
  A.forEach((v, k) => { if (B.has(k)) inter += Math.min(v, B.get(k)); });
  return ta + tb ? 2 * inter / (ta + tb) : 0;
}
/** fuzzy similarity 0..1 between two phrases (token overlap, bigram dice, containment) */
function sim(a, b) {
  const x = norm(a), y = norm(b); if (!x || !y) return 0; if (x === y) return 1;
  const tx = x.split(' '), ty = y.split(' '), sy = new Set(ty);
  const jac = tx.filter(t => sy.has(t)).length / new Set([...tx, ...ty]).size;
  const cont = (x.includes(y) || y.includes(x)) ? Math.min(x.length, y.length) / Math.max(x.length, y.length) : 0;
  return Math.max(dice(x, y), jac, cont * 0.9);
}

/** tiny DOM builder */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'placeholder' || k === 'title' || k === 'type' || k === 'rows') { try { e[k] = v; } catch (_) { e.setAttribute(k, v); } }
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}

/** storage that never throws (private windows, sandboxed iframes, quota) */
const _mem = {};
const store = {
  get(area, key) { try { const v = (area === 'session' ? sessionStorage : localStorage).getItem(key); return v == null ? undefined : JSON.parse(v); } catch (e) { return _mem[area + key]; } },
  set(area, key, val) { try { (area === 'session' ? sessionStorage : localStorage).setItem(key, JSON.stringify(val)); delete _mem[area + key]; return true; } catch (e) { _mem[area + key] = val; return false; } },
  del(area, key) { try { (area === 'session' ? sessionStorage : localStorage).removeItem(key); } catch (e) { } delete _mem[area + key]; },
};
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { } t.remove(); return ok;
  }
}
const cssEsc = s => (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^\w\u00a0-\uffff-]/g, c => '\\' + c);
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
