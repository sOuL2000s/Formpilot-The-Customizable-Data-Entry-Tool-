# Workflow: from uploaded marksheets to a filled form

Assumes students submitted a **Google Form** with file-upload questions (10th, 12th, Diploma) and that you
have the responses workbook (`responses.xlsx`). Header names are matched by prefix:
`Student ID`, `Name`, `University Roll`, `Year`, `Upload 10th`, `Upload 12th`, `Upload Diploma`.

## 0. Setup
```bash
pip install -e ".[dev]"
mkdir -p work out          # both git-ignored
```
Use `pip install -e .` (editable) or run with `PYTHONPATH=src`.

## 1. Get the files
In Google Drive open the form's "(File responses)" folder, download it (a zip), and unzip into `uploads/`.
Google Forms creates one folder per upload question and names files `<original name> - <Respondent name>.pdf`.

## 2. Match files to students
```bash
marksheet-toolkit match --xlsx responses.xlsx --files uploads --out work/map.json
```
Matching is by the respondent name at the end of the file name. The command prints unmatched students/files;
fix names in the workbook or rename files and re-run. `map.json` is `{"<StudentID>|<kind>": "<path>"}`.

## 3. Make the marksheets readable
```bash
marksheet-toolkit ocr --map work/map.json --out work/ocr --previews
```
Text PDFs go through `pdftotext`; scans are rendered at 200 dpi, auto-rotated (tesseract OSD) and OCR'd.
`work/ocr/preview/*.jpg` are small page images for looking at a marksheet quickly.

**OCR is only a helper.** It misreads digits, especially on photos, rotated scans and WB sheets with columns.
Never type OCR output into `records.txt` without looking at the image.

## 4. Build `records.txt` (the important step)
One line per (student, document). See [RECORDS_FORMAT.md](RECORDS_FORMAT.md). Read each marksheet (yourself or
with an AI assistant that can look at images) and write the line. Rules that kept errors out:

1. **Record only what is printed.** If a total is not printed, apply the board rule in
   [BOARD_CONVENTIONS.md](BOARD_CONVENTIONS.md) and say so in `note=`.
2. **Cross-check every total**: the subject marks must add up to the printed grand total (for WBBSE use
   `validators.wbbse_check`). A mismatch = a misread digit.
3. **Check the name on the sheet against the student.** Different name -> put "check name" in the note.
4. **Flag, don't fix, bad files**: wrong document, grades-only, blurry, B.Sc sheet uploaded as Diploma, same file
   uploaded twice. Use board `NONE` / `WRONG` / `DEGREE` (see format doc). They become red rows in the sheet and
   stay empty in the CSV.
5. **Mixed-up uploads** (A uploaded B's file and vice versa): keep the records under the uploader's id and list
   the pair in `swaps.json`. The tools move them to the right owner and say so in the notes.
6. Work in batches and run `marksheet-toolkit todo --map work/map.json --records records.txt` to see what is left.
7. `marksheet-toolkit lint --records records.txt` before building.

## 5. Build the outputs
```bash
marksheet-toolkit sheet    --xlsx responses.xlsx --records records.txt --swaps swaps.json --out out/Marksheet_Data_Entry_Sheet.xlsx
marksheet-toolkit rename   --xlsx responses.xlsx --records records.txt --swaps swaps.json --map work/map.json --out out/Marksheets_Renamed
marksheet-toolkit export-formpilot --xlsx responses.xlsx --records records.txt --swaps swaps.json --out out/formpilot
```
- Open the xlsx once in Excel/LibreOffice (the % cells are formulas). Start with the **Needs Attention** tab.
- `Marksheets_Renamed.zip`: files prefixed `CHECK_` have a High-priority problem — do not upload them blindly.
- `out/formpilot/marks_wide.csv` (the data; confidential) and `marksheets.fpprofile.json` (mappings only). In FormPilot: Data → drop the CSV; More ▸ Backup & share → import the profile. The profile's page match is `*`; narrow it to your site in the Map tab. The section words (`SECTION_10`/`SECTION_12` in `export_formpilot.py`) and subject names must match what your page shows — check with Preview first.

## 6. Enter the data
Per student: open their form -> click the **FormPilot** bookmark -> type the ID/name -> Enter -> verify against
the sheet -> upload the renamed PDF -> Save. After a page reload click the bookmark again.

## 7. Afterwards
Delete `work/`, `out/`, `records.txt`, `responses.xlsx` and the zips from shared machines.
