> **Status: alternative, written but never run against real data.** The main workflow of this repo
> (see top-level README) was done by reading the marksheet images with an AI assistant and checking
> every row, then using `marksheet_toolkit`. This folder is the fully scripted route: Drive API download ->
> Claude API extraction -> Playwright autofill. Treat it as a starting point and test on 3-4 students first.
> The browser autofill in `../../autofill` replaced `3_autofill.py` because it needs no setup in the
> browser the teacher is already logged in to.

# Marksheet data-entry automation

Pipeline: **Drive links -> PDFs -> extracted marks -> one clean Excel -> (optional) auto-fill the website**

## One-time setup (on your own computer)
```
pip install -r requirements.txt
playwright install chromium          # only needed for step 3
```
Put the responses file next to the scripts, e.g. `responses.xlsx`.

## Step 1 - download PDFs
**Option A (Drive API, fully automatic, ~10 min setup once)**
1. console.cloud.google.com -> new project -> APIs & Services -> enable **Google Drive API**
2. OAuth consent screen (External, add yourself as test user) -> Credentials -> Create **OAuth client ID -> Desktop app** -> download JSON, save as `credentials.json` here
3. `python 1_download.py --xlsx responses.xlsx --out pdfs`   (a browser opens once to log in; use the Google account that owns the form)

**Option B (no setup)**: in Drive open the form's "(File responses)" folder -> download as ZIP -> unzip, then
`python 1_download.py --xlsx responses.xlsx --out pdfs --from-folder <unzipped folder>`

Result: `pdfs/DEMO_2026_0001_10th.pdf`, `..._12th.pdf`, `..._Diploma.pdf`, plus `download_log.csv` listing failures.

## Step 2 - extract marks
```
export ANTHROPIC_API_KEY=sk-ant-...      (Windows: set ANTHROPIC_API_KEY=...)
python 2_extract.py --xlsx responses.xlsx --pdfs pdfs --out entry_sheet.xlsx
```
`entry_sheet.xlsx` has one row per student with columns in the same order as the website (each subject FM/OM, Other 1-3, Total, %).
**Yellow rows = needs a human look** (name mismatch, % doesn't match total, unreadable marks...). Fix cells directly in the sheet.
Start with `--xlsx` on a 3-4 student test file first to check accuracy on your boards' formats.

## Step 3 - fill the website (optional)
`python 3_autofill.py --sheet entry_sheet.xlsx --url https://<site>` -> fills fields, you verify and press Submit.
Written from field labels only; test on one student and tweak the SELECTORS block at the top if some fields are missed.

## Notes
- Marksheets contain students' personal data and are sent to the Anthropic API for reading; make sure that is allowed by your department.
- Never skip verification: always spot-check ~10% of rows and **all** yellow rows against the PDF.
