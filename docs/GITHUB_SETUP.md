# Publishing on GitHub

## As a new repository
```bash
unzip formpilot.zip && cd formpilot
git init -b main && git add . && git commit -m "FormPilot 1.0.0"
# create an EMPTY repo named formpilot on github.com (no README), then:
git remote add origin https://github.com/YOUR-NAME/formpilot.git
git push -u origin main
```
## Replacing your earlier marksheet-toolkit repo
The old tool is included as `recipes/marksheets`. Either push this as a new repo and archive the old one, or copy this folder over the old repo's working tree, commit and push.

## Turn on the installer page
Repository **Settings ▸ Pages ▸ Build and deployment ▸ Source: GitHub Actions** (do this once, *before* the first push — the workflow also tries to enable it, but a 404 "Failed to create deployment" in the `Deploy site` run means Pages is still off: switch it on, then **Actions ▸ Deploy site ▸ Re-run**). The `Deploy site` workflow publishes `site/` at `https://YOUR-NAME.github.io/formpilot/`; that page has the drag-to-bookmark button.

## Before every push
`npm run build && npm test` — and check `git status` for stray spreadsheets/PDFs (`.gitignore` blocks most).
