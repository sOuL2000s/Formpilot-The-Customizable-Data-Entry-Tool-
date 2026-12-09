# Lessons learned

## Bugs found and fixed while building this
| Problem | Cause | Fix (where) |
|---|---|---|
| Student had no records | Excel stored the id as `1234567.0` | `common.norm_id` strips `.0` on both sides |
| Parser crash on Diploma lines | assumed a fixed number of `|` fields | locate `T=` / `P=` by prefix (`records.parse_line`) |
| Crash on "GRADES ONLY" | subject string had no `:` | `parse_subjects` returns empty for such strings |
| Zero shown for blank cells in Quick View | direct cell links | wrap links: `IF(cell="","",cell)` |
| Far too many "Medium" flags | regex matched the word "check" anywhere | explicit patterns: `check name`, `- check`, `BLURRY`, … |
| A B.Sc percentage appeared as Diploma % | board not restricted | Diploma % only when board is `DIPL` |
| Renamed files started `..._0_UNKNOWN_` | id normalisation missing in rename | same `norm_id` fix |
| Autofill test found no sections in jsdom | jsdom has no layout, every input counts as hidden | stub `getClientRects` in the test |

## Pitfalls to avoid next time
- **Never trust a percentile or a computed percentage printed on a sheet** for the form's Overall %; compute it.
- **Best-5 boards (WBCHSE)**: the printed total excludes the weakest subject; summing all subjects gives a wrong total.
- **Same file uploaded twice** (e.g. 10th sheet in the 12th slot) is common — compare names/classes on every sheet.
- **Two students swapping uploads** happens; match the name printed on the marksheet, not the uploader.
- **Grades-only sheets** (ICSE/CBSE certificates) cannot be entered; ask the student for the marksheet.
- **Diploma sheets** often have only Semester-6 marks and an overall %; do not invent a total.
- **OCR digits are unreliable**: 3/8, 1/7, 0/6 confusions on photographed sheets. Always cross-check with printed totals.
- The CBSE 10th *Science* mark does not split into Physical/Life Science; decide the convention with the department
  before entry.
- Bookmarklets are single-use per page load; after a form post-back, click again.
- Verify the first student by hand against the sheet before batch entry, and keep spot-checking.

## Ideas for later
- Auto-detect the current student from the page (read the ID field) so no typing is needed.
- A Tampermonkey/Greasemonkey userscript variant that re-injects the panel after every reload.
- Support for uploading the renamed PDF via Playwright (browser JS cannot set file inputs).
