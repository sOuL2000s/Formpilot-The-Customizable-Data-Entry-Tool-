# Architecture

## Data flow
```
responses.xlsx ──load_students──► students[]            records.txt + swaps.json ──load_records──► recs{(ID,kind)}
uploads/ ──match_files──► map.json                                                   │
        └──ocr──► text + images ──(human/AI reads)──► records.txt                    ├─► build_workbook ─► .xlsx
                                                                                     ├─► rename_files   ─► zip
                                                                                     └─► export_formpilot ─► marks_wide.csv + profile
```
`records.txt` is the single source of truth. Everything else is regenerated from it, so a correction is
"edit one line, re-run three commands".

## Modules (`src/marksheet_toolkit/`)
| Module | Responsibility |
|---|---|
| `config.py` | Subject lists mirroring the website form, board labels, number of *Other* rows. Overridable with `--config` |
| `common.py` | Read the Forms workbook by header *prefix*; normalise ids (`.0` suffix); safe file names |
| `records.py` | Parse/validate `records.txt`; apply swaps; `parse_subjects`, `totals`, `classify` (High/Medium/Info), `is_unusable`, `lint` |
| `build_sheet.py` | openpyxl workbook: Read Me, Quick View, Needs Attention, 10th/12th marks. % cells are formulas |
| `files.py` | `match_files` (Forms file naming) and `rename_files` (swap-aware, `CHECK_` prefix) |
| `ocr.py` | pdftotext / pdftoppm / tesseract with OSD auto-rotation; JPEG previews |
| `validators.py` | `wbbse_check`: subject totals must add up to the printed grand total |
| `export_formpilot.py` | records → wide CSV + FormPilot profile with rule mappings (section + column position) |
| `cli.py` | argparse front-end (`marksheet-toolkit <command>`) |

## Browser side
The browser part is the general-purpose [FormPilot](../../../docs/ARCHITECTURE.md) bookmarklet in the repo root. Marks tables repeat the same subject in every section, so the generated profile uses rule mappings (`ctx` = section words, `nth` 0 = Full marks, -1 = Obtained) — see [MAPPING](../../../docs/MAPPING.md).

## Design decisions
- **No student data in the code**: data is injected at build time into generated, git-ignored files.
- **Priority classification** (High/Medium/Info) is produced once in `records.classify` and reused by the
  workbook, the rename step and the FormPilot export, so they never disagree about which files are unusable.
- **Formulas for percentages**, so a corrected total updates the percentage and nothing is double-typed.

## Extending
- New board: add rules to `docs/BOARD_CONVENTIONS.md`, add its code to `config.BOARD_LABELS`.
- Different form: edit `form_config.json` (subject names) and, if the page words its sections differently, `SECTION_10`/`SECTION_12` in `export_formpilot.py`.
- Different output: everything downstream of `load_records` is a pure function of `recs`.
