# Creating the GitHub repository

## Web + command line
1. On github.com click **New repository**. Name: `marksheet-data-entry-toolkit`. Choose **Private** (safer) or Public.
   Do **not** tick "Add a README / .gitignore / license" — they already exist here.
2. Unzip the project and, in that folder:
```bash
git init -b main
git add .
git status                      # sanity check: only code/docs/examples, no PDFs or real xlsx
git commit -m "Initial commit: marksheet data-entry toolkit"
git remote add origin https://github.com/<your-username>/marksheet-data-entry-toolkit.git
git push -u origin main
```
(If GitHub asks for a password use a Personal Access Token, or sign in with GitHub CLI: `gh auth login`.)

## With the GitHub CLI (one step)
```bash
git init -b main && git add . && git commit -m "Initial commit"
gh repo create marksheet-data-entry-toolkit --private --source=. --push
```

## After pushing
- The **ci** workflow (`.github/workflows/ci.yml`) runs the Python and JS tests on every push.
- Add topics (e.g. `education`, `data-entry`, `bookmarklet`) and a short description in repository settings.
- Tag the release: `git tag v1.0.0 && git push --tags`.
