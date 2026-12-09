# Contributing

1. `npm install`, edit files in `src/`, `npm run build`, `npm test`, `npm run test:e2e`.
2. **Commit `dist/` and `site/`** (CI checks `dist/` is current) — users load them straight from the repo / GitHub Pages.
3. Add a test with every fix. Practice-form cases go in `web/playground.html`.
4. Keep it dependency-free and single-file; no network calls; no student/customer data in the repo.

Ideas welcome: more synonyms (`src/40-match.js`), more filters (`src/20-format.js`), more recipes (`docs/RECIPES.md`), translations of the UI strings.
