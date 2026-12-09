/* ───────── FormPilot · 70 UI shell (Shadow DOM panel, styles, toasts, sheets) ───────── */
const PANEL_CSS = `
:host{all:initial}*{box-sizing:border-box}
.fp{--bg:#fff;--fg:#0f172a;--mut:#64748b;--line:#e2e8f0;--soft:#f1f5f9;--soft2:#f8fafc;--acc:#4f46e5;--acc2:#7c3aed;--accfg:#fff;--ok:#16a34a;--okbg:#dcfce7;--warn:#b45309;--warnbg:#fef3c7;--bad:#dc2626;--badbg:#fee2e2;--shadow:0 18px 50px rgba(2,6,23,.30);
font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color:var(--fg)}
.fp.dark{--bg:#0b1220;--fg:#e5e7eb;--mut:#94a3b8;--line:#1f2a44;--soft:#162036;--soft2:#101a2e;--acc:#818cf8;--acc2:#a78bfa;--accfg:#0b1220;--okbg:#0f3d24;--warn:#fbbf24;--warnbg:#3b2f0b;--badbg:#4a1620;--shadow:0 18px 50px rgba(0,0,0,.6)}
@media(prefers-color-scheme:dark){.fp.auto{--bg:#0b1220;--fg:#e5e7eb;--mut:#94a3b8;--line:#1f2a44;--soft:#162036;--soft2:#101a2e;--acc:#818cf8;--acc2:#a78bfa;--accfg:#0b1220;--okbg:#0f3d24;--warn:#fbbf24;--warnbg:#3b2f0b;--badbg:#4a1620;--shadow:0 18px 50px rgba(0,0,0,.6)}}
button,input,select,textarea{font:inherit;color:inherit}
.panel{position:fixed;top:16px;right:16px;width:410px;max-width:calc(100vw - 20px);max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden;z-index:2}
.panel.hide,.pill.hide{display:none}
.head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;cursor:grab;user-select:none}
.head:active{cursor:grabbing}.logo{width:26px;height:26px;flex:none}
.ttl{font-weight:700;font-size:14px;line-height:1.1}.sub{font-size:11px;opacity:.85;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp{flex:1}.ib{border:0;background:rgba(255,255,255,.16);color:#fff;width:26px;height:26px;border-radius:8px;cursor:pointer;font-size:14px;line-height:1}.ib:hover{background:rgba(255,255,255,.3)}
.tabs{display:flex;border-bottom:1px solid var(--line);background:var(--soft2)}
.tab{flex:1;border:0;background:none;padding:9px 4px 8px;cursor:pointer;color:var(--mut);font-weight:600;border-bottom:2px solid transparent;display:flex;gap:5px;align-items:center;justify-content:center;white-space:nowrap}
.tab:hover{color:var(--fg)}.tab.on{color:var(--acc);border-bottom-color:var(--acc);background:var(--bg)}
.tab .n{width:17px;height:17px;border-radius:50%;background:var(--soft);display:inline-flex;align-items:center;justify-content:center;font-size:10px}.tab.on .n{background:var(--acc);color:var(--accfg)}.tab.done .n{background:var(--ok);color:#fff}
.body{overflow:auto;flex:1;min-height:120px;position:relative}.pad{padding:12px}
.foot{padding:6px 12px;border-top:1px solid var(--line);color:var(--mut);font-size:11px;display:flex;gap:8px;justify-content:space-between;background:var(--soft2)}
h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
.card{border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px;background:var(--bg)}.card.soft{background:var(--soft2)}
.row{display:flex;gap:8px;align-items:center}.row.wrap{flex-wrap:wrap}.col{display:flex;flex-direction:column;gap:6px}.grow{flex:1;min-width:0}
.mut{color:var(--mut)}.small{font-size:11px}.b{font-weight:600}.center{text-align:center}.mt{margin-top:8px}.mb{margin-bottom:8px}
button.btn{border:1px solid var(--line);background:var(--bg);border-radius:9px;padding:6px 10px;cursor:pointer;font-weight:600;display:inline-flex;gap:6px;align-items:center;justify-content:center;white-space:nowrap}
button.btn:hover{background:var(--soft)}button.btn:disabled{opacity:.45;cursor:not-allowed}
button.btn.pri{background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;border-color:transparent}button.btn.pri:hover{filter:brightness(1.08)}
button.btn.big{padding:10px 12px;font-size:14px;width:100%;border-radius:11px}button.btn.sm{padding:3px 8px;font-size:12px;border-radius:7px}
button.btn.ghost{border-color:transparent;background:none;color:var(--acc)}button.btn.danger{color:var(--bad)}
button.btn.ok{background:var(--okbg);color:var(--ok);border-color:transparent}
input[type=text],input[type=search],input[type=number],select,textarea{width:100%;border:1px solid var(--line);background:var(--bg);border-radius:8px;padding:6px 8px;outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 22%,transparent)}
textarea{resize:vertical;min-height:70px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px}
select{padding:5px 6px}
.drop{border:2px dashed var(--line);border-radius:14px;padding:18px 12px;text-align:center;background:var(--soft2);transition:.15s}.drop.over{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--bg))}
.drop .big{font-size:30px;line-height:1}.drop .t{font-weight:700;margin:4px 0 2px}
.chip{display:inline-block;border-radius:99px;background:var(--soft);padding:1px 8px;font-size:11px;color:var(--mut);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}
.chip.ok{background:var(--okbg);color:var(--ok)}.chip.warn{background:var(--warnbg);color:var(--warn)}.chip.bad{background:var(--badbg);color:var(--bad)}.chip.acc{background:color-mix(in srgb,var(--acc) 15%,var(--bg));color:var(--acc)}
table.t{border-collapse:collapse;width:100%;font-size:11.5px}table.t th,table.t td{border-bottom:1px solid var(--line);padding:3px 6px;text-align:left;white-space:nowrap;max-width:130px;overflow:hidden;text-overflow:ellipsis}table.t th{background:var(--soft);position:sticky;top:0}
.scroll{overflow:auto;max-height:170px;border:1px solid var(--line);border-radius:9px}
.frow{border:1px solid var(--line);border-radius:11px;padding:8px;margin-bottom:7px;background:var(--bg)}.frow.mapped{border-left:3px solid var(--ok)}.frow.miss{border-left:3px solid var(--bad);background:var(--badbg)}.frow.flash{animation:fl 1.2s}
@keyframes fl{0%{box-shadow:0 0 0 3px var(--acc)}100%{box-shadow:0 0 0 0 transparent}}
.fl{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px}.fl .nm{font-weight:700}
.rec{display:flex;gap:8px;align-items:center;padding:6px 8px;border-bottom:1px solid var(--line);cursor:pointer}.rec:hover{background:var(--soft)}.rec.cur{background:color-mix(in srgb,var(--acc) 12%,var(--bg))}.rec .ix{color:var(--mut);width:28px;text-align:right;font-variant-numeric:tabular-nums}
.dot{width:9px;height:9px;border-radius:50%;background:var(--line);flex:none}.dot.done{background:var(--ok)}.dot.skip{background:#94a3b8}.dot.flag{background:var(--warn)}
.bar{height:7px;border-radius:9px;background:var(--soft);overflow:hidden}.bar>i{display:block;height:100%;background:linear-gradient(90deg,var(--ok),#22c55e)}
.kv{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:12px}.kv span:nth-child(odd){color:var(--mut)}.kv span:nth-child(even){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill{position:fixed;top:16px;right:16px;border:0;border-radius:99px;padding:8px 14px 8px 10px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;cursor:pointer;font-weight:700;box-shadow:var(--shadow);display:flex;gap:8px;align-items:center;z-index:2}
.toasts{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:5;pointer-events:none}
.toast{pointer-events:auto;background:#0f172a;color:#f8fafc;padding:9px 14px;border-radius:11px;box-shadow:var(--shadow);display:flex;gap:12px;align-items:center;max-width:min(520px,92vw);animation:up .2s}.toast.bad{background:#7f1d1d}.toast.ok{background:#14532d}
.toast button{background:none;border:0;color:#a5b4fc;font-weight:700;cursor:pointer}@keyframes up{from{opacity:0;transform:translateY(8px)}}
.sheet{position:absolute;inset:0;background:var(--bg);display:flex;flex-direction:column;z-index:3;animation:up .15s}.sheet .sh{padding:10px 12px;border-bottom:1px solid var(--line);display:flex;gap:8px;align-items:center;font-weight:700}.sheet .sb{flex:1;overflow:auto;padding:12px}.sheet .sf{padding:10px 12px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end;background:var(--soft2)}
.hl{position:fixed;border:2px solid var(--acc);background:color-mix(in srgb,var(--acc) 14%,transparent);border-radius:4px;pointer-events:none;z-index:1;display:none;transition:all .05s}
.banner{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;padding:9px 14px;border-radius:12px;box-shadow:var(--shadow);display:none;gap:12px;align-items:center;z-index:4;font-weight:600}.banner button{background:rgba(255,255,255,.22);border:0;color:#fff;border-radius:8px;padding:4px 10px;cursor:pointer;font-weight:700}
.opt{display:flex;gap:8px;align-items:center;padding:5px 2px}.opt input{width:auto}.opt label{flex:1;cursor:pointer}
details>summary{cursor:pointer;font-weight:600;padding:4px 0;color:var(--acc)}details[open]>summary{margin-bottom:6px}
.list a{color:var(--acc)}code,.mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;background:var(--soft);padding:1px 5px;border-radius:5px}
.steps{display:grid;gap:8px}.step{display:flex;gap:10px;align-items:flex-start}.step .no{width:22px;height:22px;border-radius:50%;background:var(--acc);color:var(--accfg);display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;font-size:12px}
.sugg{border:0;background:color-mix(in srgb,var(--acc) 12%,var(--bg));color:var(--acc);border-radius:8px;padding:3px 8px;font-weight:600;cursor:pointer;font-size:12px}.sugg:hover{background:color-mix(in srgb,var(--acc) 22%,var(--bg))}
`;
const LOGO = '<svg class="logo" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="9" fill="rgba(255,255,255,.2)"/><path d="M6 15.5 25.5 6.5 19 26l-4.2-7.3L6 15.5Z" fill="#fff"/><path d="m14.8 18.7 5.3-6.4" stroke="#6366f1" stroke-width="1.6" stroke-linecap="round"/></svg>';

const UI = { tab: 'data', fields: null, scannedAt: 0, sugg: new Map(), filter: 'all', ftext: '', search: '', imp: null, pick: false, result: null, flashId: null, sheet: null };
let HOST, ROOT, APP, PANEL, PILL, TOASTS, HL, BANNER, BODY_EL;

function mountUI() {
  HOST = h('div', { id: HOST_ID }); HOST.style.cssText = 'all:initial';
  ROOT = HOST.attachShadow({ mode: 'open' });
  APP = h('div', { class: 'fp auto' });
  PANEL = h('div', { class: 'panel', role: 'dialog', 'aria-label': 'FormPilot' });
  PILL = h('button', { class: 'pill hide', title: 'Open FormPilot', onclick: () => setMin(false) });
  TOASTS = h('div', { class: 'toasts' }); HL = h('div', { class: 'hl' }); BANNER = h('div', { class: 'banner' });
  APP.append(PANEL, PILL, TOASTS, HL, BANNER);
  ROOT.append(h("style", {}, PANEL_CSS), APP);
  document.documentElement.appendChild(HOST);
  ['keydown', 'keyup', 'keypress'].forEach(t => APP.addEventListener(t, e => e.stopPropagation()));
  applyTheme(); placePanel(); setMin(FP.ui.min, true);
  window.addEventListener('resize', debounce(placePanel, 100));
}
function applyTheme() { APP.className = 'fp ' + (settings().theme || 'auto'); }
function placePanel() {
  const w = FP.ui.w || 410; PANEL.style.width = w + 'px';
  if (FP.ui.x == null) { PANEL.style.left = ''; PANEL.style.top = '16px'; PANEL.style.right = '16px'; PILL.style.left = ''; PILL.style.right = '16px'; PILL.style.top = '16px'; return; }
  const x = clamp(FP.ui.x, 0, innerWidth - 120), y = clamp(FP.ui.y, 0, innerHeight - 60);
  PANEL.style.left = x + 'px'; PANEL.style.top = y + 'px'; PANEL.style.right = 'auto'; PILL.style.left = x + 'px'; PILL.style.top = y + 'px'; PILL.style.right = 'auto';
}
function setMin(m, quiet) { FP.ui.min = m; PANEL.classList.toggle('hide', m); PILL.classList.toggle('hide', !m); if (!quiet) saveUi(); if (!m) renderAll(); else renderPill(); }
function showPanel(v) { HOST.style.display = v ? '' : 'none'; if (v && !FP.ui.min) renderAll(); }
function renderPill() { const s = stats(); PILL.innerHTML = LOGO.replace('class="logo"', 'width="22" height="22"'); PILL.append(h('span', {}, FP.table ? s.done + '/' + s.total : 'FormPilot')); }

function toast(msg, o) {
  o = o || {}; const t = h('div', { class: 'toast ' + (o.kind || '') }, h('span', {}, msg), o.action && h('button', { onclick: () => { o.action.fn(); t.remove(); } }, o.action.label));
  while (TOASTS.children.length >= 2) TOASTS.firstChild.remove();
  TOASTS.append(t); setTimeout(() => t.remove(), o.ms || (o.action ? 7000 : 3800));
}

/* ---- sheets: full-panel overlays for choosers / previews ---- */
function openSheet(title, bodyNode, actions) {
  closeSheet();
  const sh = h('div', { class: 'sheet' }, h('div', { class: 'sh' }, h('span', { class: 'grow' }, title), h('button', { class: 'btn sm ghost', onclick: closeSheet }, '✕')),
    h('div', { class: 'sb' }, bodyNode), actions && actions.length ? h('div', { class: 'sf' }, actions) : null);
  PANEL.append(sh); UI.sheet = sh; return sh;
}
function closeSheet() { if (UI.sheet) { UI.sheet.remove(); UI.sheet = null; } }

const btn = (label, fn, cls, title) => h('button', { class: 'btn ' + (cls || ''), onclick: fn, title }, label);
function toggle(label, key, hint, onchange) {
  const id = uid('t'); const s = settings();
  return h('div', { class: 'opt' }, h('input', { type: 'checkbox', id, checked: !!s[key], onchange: e => { s[key] = e.target.checked; saveProfile(); if (onchange) onchange(e.target.checked); } }), h('label', { for: id }, label, hint ? h('div', { class: 'mut small' }, hint) : null));
}
function selectEl(opts, value, fn, cls) {
  const s = h('select', { class: cls || '', onchange: e => fn(e.target.value) });
  opts.forEach(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; const op = h('option', { value: v }, t); if (String(v) === String(value)) op.selected = true; s.append(op); });
  return s;
}

/* ---- header / tabs / render ---- */
function renderAll() {
  if (!PANEL || FP.ui.min) return;
  const keepSheet = UI.sheet; if (keepSheet) keepSheet.remove();
  const prevScroll = BODY_EL ? BODY_EL.scrollTop : 0, prevTab = BODY_EL && BODY_EL.dataset.tab;
  PANEL.textContent = '';
  const st = stats(), page = currentPage();
  const head = h('div', { class: 'head', onmousedown: startDrag }, h('span', { html: LOGO }), h('div', {}, h('div', { class: 'ttl' }, 'FormPilot'), h('div', { class: 'sub' }, FP.profile.name + (FP.table ? ' · ' + st.total + ' records' : ''))), h('span', { class: 'sp' }),
    h('button', { class: 'ib', title: 'Minimise', onclick: () => setMin(true) }, '–'), h('button', { class: 'ib', title: 'Close (click the bookmark again to reopen)', onclick: () => showPanel(false) }, '✕'));
  const tab = (id, n, label, done, badge) => h('button', { class: 'tab' + (UI.tab === id ? ' on' : '') + (done ? ' done' : ''), onclick: () => { UI.tab = id; closeSheet(); renderAll(); } }, h('span', { class: 'n' }, done ? '✓' : n), label, badge ? h('span', { class: 'chip' }, badge) : null);
  const tabs = h('div', { class: 'tabs' }, tab('data', '1', 'Data', !!FP.table), tab('map', '2', 'Map', !!(page && page.mappings.length), page && page.mappings.length ? String(page.mappings.length) : ''), tab('fill', '3', 'Fill', false, FP.table ? st.done + '/' + st.total : ''), tab('more', '⋯', 'More'));
  BODY_EL = h('div', { class: 'body', 'data-tab': UI.tab });
  const view = { data: viewData, map: viewMap, fill: viewFill, more: viewMore }[UI.tab]();
  BODY_EL.append(view);
  const foot = h('div', { class: 'foot' }, h('span', {}, page ? '● page mapped · ' + page.mappings.length + ' fields' : '○ this page has no mapping yet'), h('span', {}, 'v' + FP_VERSION));
  PANEL.append(head, tabs, BODY_EL, foot);
  if (UI.sheet) PANEL.append(keepSheet);
  if (prevTab === UI.tab) BODY_EL.scrollTop = prevScroll;
  renderPill();
}
let _drag = null;
function startDrag(e) {
  if (e.target.closest('button')) return; const r = PANEL.getBoundingClientRect(); _drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  const mv = ev => { FP.ui.x = ev.clientX - _drag.dx; FP.ui.y = ev.clientY - _drag.dy; placePanel(); };
  const up = () => { removeEventListener('mousemove', mv, true); removeEventListener('mouseup', up, true); saveUi(); };
  addEventListener('mousemove', mv, true); addEventListener('mouseup', up, true); e.preventDefault();
}
