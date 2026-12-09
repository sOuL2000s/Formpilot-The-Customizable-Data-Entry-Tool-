# Architecture

FormPilot is plain JavaScript with no runtime dependencies, concatenated from `src/*.js` (sorted by name) into one IIFE:

```
src/00-util     helpers: DOM builder, safe storage, fuzzy match
src/10-data     CSV/TSV/JSON parsing, a small XLSX reader (zip + inflate via DecompressionStream)
src/20-format   date parsing/formatting, template engine, filters
src/30-scan     find fields (shadow roots, iframes), infer labels/sections, score & resolve descriptors
src/40-match    synonyms, column-type inference, auto-mapping, detect record, learn from page
src/50-fill     native value setters + events, option matching, plan → execute → undo
src/60-store    settings, profiles, pages, progress, export/import, personalised bookmark
src/7x-ui-*     Shadow-DOM panel: shell, data, map, fill, more
src/80-pick     click-to-map pick mode
src/90-main     hotkeys, mount, window.__FORMPILOT__ (test API)
```

## Flow
`scanPage()` → fields `{label, sub, ctx, kind, el…}` → `resolveField(descriptor)` → `planRecord(page, table, row)` produces a **plan** (field, value, status/note per mapping) → preview or `executePlan()` which also records an undo snapshot.

## Why these choices
- **One file, Shadow DOM UI** — can be a bookmarklet; page CSS cannot break the panel.
- **Fuzzy descriptors, not selectors** — ids and CSS paths break on ASP.NET/React pages; labels and sections survive.
- **Native setters + input/change/blur** — frameworks that track values internally see the change.
- **Personalised bookmarks** — `FPMAIN.toString()` rebuilds the bundle with `window.__FP_BOOT` (profile/data) prepended.

## Outputs
`npm run build` → `dist/formpilot.js`, `dist/formpilot.min.js` (terser), `dist/bookmarklet.txt`, `dist/formpilot.user.js`, and `site/` (installer + playground, deployed by GitHub Pages).

## Tests
`tests/unit.test.mjs` (jsdom: parsing, templates, scan, resolve, fill, undo, profile round-trip) · `tests/e2e/run.py` (real Chrome via Playwright against `web/playground.html`: pick mode, shadow DOM, iframe, strict inputs, grid fill, XLSX, reload persistence, personalised bookmark, auto-run, hotkeys).
