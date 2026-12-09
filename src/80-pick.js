/* ───────── FormPilot · 80 pick mode: click things on the page ───────── */
const PICK = { on: false, cb: null, any: false, last: null };
const inHost = e => { const p = e.composedPath ? e.composedPath() : []; return p.includes(HOST); };
function pickTarget(e) {
  let n = (e.composedPath ? e.composedPath()[0] : e.target); if (!n || n.nodeType !== 1) return null;
  if (PICK.any) return n.closest('button,a,input,[role=button]') || n;
  const f = n.closest(FIELD_SEL); if (f && isFieldEl(f)) return f;
  const lab = n.closest('label'); if (lab) { const c = lab.control || lab.querySelector(FIELD_SEL); if (c) return c; }
  for (let a = n, i = 0; a && i < 4; a = a.parentElement, i++) { const inside = a.querySelectorAll(FIELD_SEL); if (inside.length === 1 && isFieldEl(inside[0])) return inside[0]; if (inside.length > 1) { const names = new Set([...inside].map(x => x.name || x.id)); if (names.size === 1 && inside[0].type === 'radio') return inside[0]; break; } }
  return null;
}
function pickMove(e) {
  if (inHost(e)) { HL.style.display = 'none'; return; }
  const t = pickTarget(e); if (!t) { HL.style.display = 'none'; return; }
  const r = (t.type === 'radio' || t.type === 'checkbox') && t.parentElement ? t.parentElement.getBoundingClientRect() : t.getBoundingClientRect();
  Object.assign(HL.style, { display: 'block', left: r.left - 2 + 'px', top: r.top - 2 + 'px', width: r.width + 4 + 'px', height: r.height + 4 + 'px' });
}
function pickBlock(e) { if (inHost(e)) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); }
function pickClick(e) {
  if (inHost(e)) return; pickBlock(e); const t = pickTarget(e);
  if (!t) { toast('That is not a form field — click inside a box, dropdown or checkbox.'); return; }
  flash(t, '#4f46e5'); PICK.cb(t);
}
function pickKey(e) { if (e.key === 'Escape') { e.preventDefault(); stopPick(); } }
function startPick(o) {
  stopPick(true); PICK.on = true; PICK.cb = o.cb; PICK.any = !!o.any; UI.pick = true;
  addEventListener('mousemove', pickMove, true); addEventListener('click', pickClick, true);
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'dblclick'].forEach(t => addEventListener(t, pickBlock, true));
  addEventListener('keydown', pickKey, true);
  BANNER.textContent = ''; BANNER.append(h('span', {}, '🎯 ' + o.text), h('button', { onclick: () => stopPick() }, 'Done (Esc)')); BANNER.style.display = 'flex';
}
function stopPick(quiet) {
  if (!PICK.on) { UI.pick = false; return; } PICK.on = false; UI.pick = false;
  removeEventListener('mousemove', pickMove, true); removeEventListener('click', pickClick, true);
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'dblclick'].forEach(t => removeEventListener(t, pickBlock, true));
  removeEventListener('keydown', pickKey, true); BANNER.style.display = 'none'; HL.style.display = 'none';
  if (!quiet) renderAll();
}
