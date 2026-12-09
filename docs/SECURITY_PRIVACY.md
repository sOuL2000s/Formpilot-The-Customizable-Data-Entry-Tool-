# Security & privacy

- **No network.** FormPilot makes no requests. Your data is read in the page and typed into fields; nothing is uploaded anywhere. (The optional *loader* bookmark downloads the script itself from where you host it — never your data.)
- **Storage.** See [PROFILES](PROFILES.md#storage). Data is in `sessionStorage` unless you opt in to keep it. Anyone with access to your browser profile can read `localStorage`.
- **Personalised bookmark with data** embeds the data in the bookmark. Treat it like the spreadsheet itself, do not sync it to shared accounts.
- **Scope.** Runs only on pages where you click it. It does not run in the background (the userscript variant runs on the sites you list and stays hidden until you press the hotkey).
- **It never submits on its own** — Auto-run is opt-in and only clicks the button you picked, and stops on any problem.
- **Sensitive data.** Student, patient, customer data is covered by law in many places. Use FormPilot only where you are authorised, and keep exports (`.fpprofile.json` with data, personalised bookmarks) off public repos. The repo's `.gitignore` blocks common data files.
- **Supply chain.** The bundle is a single readable file (`dist/formpilot.js`); the minified one is built from the same source by CI.

Found a security problem? Open a private security advisory on the GitHub repo.
