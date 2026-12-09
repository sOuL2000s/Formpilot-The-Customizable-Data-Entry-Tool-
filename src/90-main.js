/* ───────── FormPilot · 90 boot ───────── */
function onHotkey(e) {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'F' || e.key === 'f') { e.preventDefault(); if (!_mounted || HOST.style.display === 'none') open(); else showPanel(false); return; }
  if (!settings().hotkeys || !FP.table) return;
  if (e.key === 'Enter') { e.preventDefault(); doFill(); } else if (e.key === 'ArrowRight') { e.preventDefault(); goto(FP.cursor + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goto(FP.cursor - 1); }
}
let _mounted = false;
function ensureMounted() { if (_mounted) return; _mounted = true; mountUI(); on(what => { if (what === 'data' || what === 'profile' || what === 'page') { UI.fields = null; renderAll(); } }); }
function open() { ensureMounted(); showPanel(true); if (FP.ui.min) setMin(false); else renderAll(); }

const quiet = !!window.__FP_QUIET;
initState(window.__FP_BOOT); delete window.__FP_BOOT;
addEventListener('keydown', onHotkey, true);
const API = { version: FP_VERSION, open, close: () => HOST && showPanel(false), FP, scanPage, describe, resolveField, planRecord, executePlan, doFill, goto, render, parseAny, buildTable, suggestMapping, matchScore, parseDate, formatDate, useTable, startPickMap, setMin, stats, importProfileObject, exportProfileObject, personalBookmarklet, detectRecord, learnFromPage, searchRows, inferColumnType, matchOption, UI, upsertMapping, ensurePage, currentPage, rescan, gridFill, autoMap, undoFill, labelScore, jsUrl, runQueue, describeButton, findButton };
window.__FORMPILOT__ = API;
if (!quiet) open();
else if (currentPage() || store.get('local', QK)) { ensureMounted(); setMin(true, true); renderPill(); resumeQueueIfAny(); }
