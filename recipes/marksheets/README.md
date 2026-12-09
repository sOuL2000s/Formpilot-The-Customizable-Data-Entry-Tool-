# Marksheet Data-Entry Toolkit (a FormPilot recipe)

> Part of [FormPilot](../../README.md). The browser side is now the general-purpose FormPilot bookmarklet; this folder is the Python helper that prepares marksheet data for it.

Turn a folder of scanned student marksheets (10th, 12th, Diploma) into

1. a clean **Excel data-entry sheet** (with a *Needs Attention* tab for wrong / missing / suspicious files),
2. a zip of every PDF **renamed** to `<StudentID>_<Name>_<10th|12th|Diploma>.pdf`, and
3. a **FormPilot input**: a wide CSV with one column per form field plus a ready-made FormPilot profile (rule mappings for the
   Class 10 / Class 12 tables). Load both in FormPilot, type a student ID or name, press Enter, and the form is filled.
   You check it and press Save yourself.

It was built while entering the marks of 92 students from many boards (WBBSE, WBCHSE, CBSE, CISCE, BSEB, JAC,
NIOS, WB Diploma). **This repository contains the tooling only, never student data.**

```
Google Form responses (.xlsx + uploaded PDFs)
        │  match / OCR / read the marksheets  (you, or an AI that can see images)
        ▼
   records.txt  ◄── the one hand-checked source of truth (see docs/RECORDS_FORMAT.md)
        │
        ├──► sheet     → Marksheet_Data_Entry_Sheet.xlsx   (type from this, or…)
        ├──► rename    → Marksheets_Renamed.zip            (files ready to upload)
        └──► export-formpilot → marks_wide.csv + marksheets.fpprofile.json   (…let FormPilot type it for you)
```

## Quick start (try it on the demo data in 1 minute)

```bash
git clone <your-repo-url> && cd marksheet-data-entry-toolkit
python -m venv .venv && source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"

marksheet-toolkit lint     --records examples/demo_records.txt
marksheet-toolkit sheet    --xlsx examples/demo_responses.xlsx --records examples/demo_records.txt \
                           --swaps examples/demo_swaps.json --out out/demo_sheet.xlsx
marksheet-toolkit export-formpilot --xlsx examples/demo_responses.xlsx --records examples/demo_records.txt \
                           --swaps examples/demo_swaps.json --out out/formpilot
```
Then in FormPilot: *Data* → drop `marks_wide.csv`; *More ▸ Backup & share* → import `marksheets.fpprofile.json`; open the marks page and fill. Run the tests with `PYTHONPATH=src pytest`.

## Using it on real data

Full walkthrough: **[docs/WORKFLOW.md](docs/WORKFLOW.md)**. In short:

| Step | Command | Result |
|---|---|---|
| 1. Download the form's upload folders from Drive and unzip them | – | `uploads/` |
| 2. Match files to students | `marksheet-toolkit match --xlsx responses.xlsx --files uploads` | `work/map.json` |
| 3. Make files readable | `marksheet-toolkit ocr --map work/map.json --previews` | text + page images |
| 4. Read the marks into `records.txt` (by eye or with an AI that can see images) and cross-check | `marksheet-toolkit lint --records records.txt` | `records.txt` |
| 5. Build outputs | `sheet`, `rename`, `export-formpilot` | xlsx, zip, csv + profile |

Real data goes in `work/`, `out/`, `records.txt`, `responses.xlsx` — all git-ignored. See
[docs/PRIVACY.md](docs/PRIVACY.md).

## Documentation

| Doc | What it covers |
|---|---|
| [docs/WORKFLOW.md](docs/WORKFLOW.md) | End-to-end procedure, including how to do the marks-reading step reliably |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modules, data flow, design decisions |
| [docs/RECORDS_FORMAT.md](docs/RECORDS_FORMAT.md) | The `records.txt` line format and every special case |
| [docs/BOARD_CONVENTIONS.md](docs/BOARD_CONVENTIONS.md) | How totals/percentages are decided per board (WBBSE, WBCHSE, CBSE, ICSE…) |
| [../../docs/MAPPING.md](../../docs/MAPPING.md) | Tuning the generated profile to a different form (section words, column positions) |
| [docs/LESSONS_LEARNED.md](docs/LESSONS_LEARNED.md) | Bugs hit and fixed, and pitfalls to avoid next time |
| [docs/GITHUB_SETUP.md](docs/GITHUB_SETUP.md) | Creating the GitHub repo and pushing this folder |
| [alternatives/api_pipeline/](alternatives/api_pipeline/) | Untested fully-scripted alternative (Drive API + Claude API + Playwright) |

## Repository layout

```
src/marksheet_toolkit/   Python package + CLI (records, sheet, files, ocr, validators, export_formpilot)
examples/                synthetic demo data + form_config.json (subject lists)
tests/                   pytest suite
docs/                    documentation
alternatives/            older scripted pipeline (reference only)
```

## Requirements

Python 3.9+, `openpyxl`, `Pillow`. For the OCR step also `poppler-utils` (pdftotext, pdftoppm) and `tesseract`.
Optional: Node (for `npx terser` minification of the bookmark and for the JS tests).

## Important cautions

- **FormPilot never submits the form**, and it can type wrong values if a marksheet was misread. Always
  compare the first few students with the sheet and spot-check the rest.
- Marksheets are personal data. Keep them out of git and handle them per your institution's rules.
- Board rules differ and are easy to get wrong (best-5 totals, additional subjects). Read
  [docs/BOARD_CONVENTIONS.md](docs/BOARD_CONVENTIONS.md) before trusting a total.

License: MIT.
