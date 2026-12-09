# Privacy

Marksheets, marks, names, roll numbers and student ids are personal data.

- This repository must contain **no** student data. `.gitignore` excludes `work/`, `out/`, `data/`, `*.pdf`,
  `*.zip`, `responses*.xlsx`, `records.txt`, `swaps.json`, `map.json` and `students.json`.
- Only synthetic names (`DEMO/...`) appear in `examples/`.
- Before every push run `git status` and `git diff --cached --stat`; the file list should only be code and docs.
- The generated `marks_wide.csv` (and any FormPilot personalised bookmark or profile exported *with data*) **contain the students' marks**. Keep them on your own machine and
  delete them when the entry job is done.
- If you send marksheets to an AI service or any online OCR, make sure your institution allows it.
- If data is ever committed by mistake, deleting the file is not enough: rewrite history (`git filter-repo`) and
  force-push, or delete and recreate the repository.
