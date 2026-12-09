# Changelog

## 1.0.2
- **Fixed:** Firefox silently refused to save the FormPilot bookmark (it rejects URLs over 65,536 characters; ours was ~92,000). The bookmark now carries the code gzip-compressed (~43 KB) and unpacks itself on click. The build fails if it ever exceeds 60,000 characters. The *Personalised bookmark* is compressed the same way. The uncompressed version is kept in `dist/bookmarklet-plain.txt`.

## 1.0.1
- **Fixed:** the installer page (`site/index.html`) could show raw script code. The build inserted the bookmark code with `String.replace`, which treats `$&`, `$'` and `` $` `` specially. It now uses function replacers, and the build fails if the generated page is malformed.
- Installer page rewritten as a step-by-step guide with screenshots (install → first fill → real work → customizing → FAQ).
- New docs: Getting started (plain language) and Customizing cookbook.
- The build now refuses to ship an unminified bookmark unless `--allow-unminified` is given.
- Pages workflow enables Pages itself when permitted.
- Tests: unit test for the generated installer page; browser tests for the installer page and the drag-to-bookmark code.

## 1.0.0
- Rewritten as **FormPilot**, a general-purpose bookmarklet (the earlier marksheet-specific tool lives on as [`recipes/marksheets`](recipes/marksheets)).
- Data: CSV/TSV/JSON/XLSX/paste, search, header picker.
- Mapping: auto-map, click-to-map, learn-from-page, rule descriptors, templates with 30+ filters.
- Fill engine: React-safe events, option synonyms, rich text, Shadow DOM, iframes, human typing, preview, undo.
- Flow: auto-advance, hotkeys, detect record, grid fill, auto-run queue.
- Profiles: export/import, personalised bookmark, userscript build, installer site.
