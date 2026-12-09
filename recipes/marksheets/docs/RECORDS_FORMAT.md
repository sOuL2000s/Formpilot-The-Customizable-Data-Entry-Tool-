# `records.txt` format

One line per student document, fields separated by `|`. Blank lines and lines starting with `#` are ignored.

```
KEY|kind|BOARD|Subject:FM:OM,Subject:FM:OM,...|T=obtained/full|P=percentage|note=free text
```

| Field | Meaning |
|---|---|
| `KEY` | Student ID as in the responses sheet (case-insensitive; a trailing `.0` from Excel is removed) |
| `kind` | `10th`, `12th` or `Diploma` |
| `BOARD` | `WBBSE WBCHSE CBSE CISCE BSEB JAC NIOS` for school boards; `DIPL` diploma; `DEGREE` a university degree sheet (not a diploma); `NONE` no usable document; `WRONG` the file is a different document |
| subjects | `Name:FullMarks:Obtained`, comma separated. Names must match the form's subjects (`config.py` / `form_config.json`). Anything else, or `Other:<printed name>:FM:OM`, goes to the form's *Other 1-3* rows |
| `T=` | `obtained/full` for the overall total, e.g. `T=591/700`. Empty if not available |
| `P=` | printed overall percentage. Used for Diploma, where only a percentage is printed |
| `note=` | free text shown in the Excel Notes column and in Needs Attention |

## Examples
```
ID1|10th|WBBSE|Bengali:100:85,English:100:70,Mathematics:100:90,...|T=580/700|P=|note=
ID1|12th|WBCHSE|Bengali:100:80,...,Computer Science:100:90|T=387/500|P=|note=Printed grand total = best 5 (Mathematics excluded)
ID2|10th|CBSE|English:100:80,...,Other:Science:100:84|T=420/500|P=|note=No total printed; computed from 5 main subjects
ID2|Diploma|DIPL|T=|P=74.9|note=Total obtained NOT printed. Overall % printed: 74.9
ID3|12th|WRONG|FILE|T=|P=|note=Uploaded file is the Class X marksheet again
ID3|10th|CISCE|English:100:,History:100:|T=|P=|note=GRADES ONLY - certificate has no marks
```

## Special cases
- **Blank obtained mark** (`English:100:`) = subject present but no number (e.g. grades only).
- **Unusable documents** (`NONE`, `WRONG`, `DEGREE`, `GRADES ONLY`, or no `T=` for 10th/12th) become red rows and
  are *not* auto-filled.
- **Notes drive flags.** A note matching `check name`, `- check`, `BLURRY`, `RT (`, `different` or `Name on sheet`
  makes the row yellow (Medium). `FILE BELONGS TO <id> (swap)` is removed and replaced by a standard swap note.
- **Percentages** for 10th/12th are *never typed*: they are `obtained/full*100` (formula in Excel, computed in the
  the export). Only Diploma uses a printed `P=`.
- The parser finds `T=` and `P=` by prefix, so lines without a subject list (`NONE`, `WRONG`, `DIPL`) are fine.
