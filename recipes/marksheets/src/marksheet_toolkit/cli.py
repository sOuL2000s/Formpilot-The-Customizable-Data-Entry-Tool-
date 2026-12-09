"""Command line:  python -m marksheet_toolkit <command> ...   (or `marksheet-toolkit` after pip install -e .)"""
import argparse
import json
import sys
from pathlib import Path

from .export_formpilot import export_formpilot
from .build_sheet import build_workbook
from .common import load_students
from .config import load_config
from .files import match_files, rename_files
from .records import lint, load_records, load_swaps


def main(argv=None):
    ap = argparse.ArgumentParser(prog="marksheet-toolkit", description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p, records=False, swaps=False):
        p.add_argument("--xlsx", required=True, help="Google Forms responses workbook")
        p.add_argument("--config", help="form_config.json overriding the subject lists")
        if records:
            p.add_argument("--records", required=True, help="records.txt (see docs/RECORDS_FORMAT.md)")
        if swaps:
            p.add_argument("--swaps", help="swaps.json for mixed-up uploads (optional)")

    p = sub.add_parser("match", help="match downloaded upload files to students -> map.json")
    common(p); p.add_argument("--files", required=True, help="folder with the unzipped Google Forms uploads")
    p.add_argument("--out", default="work/map.json")

    p = sub.add_parser("ocr", help="OCR/render every matched PDF (needs poppler + tesseract)")
    p.add_argument("--map", required=True); p.add_argument("--out", default="work/ocr")
    p.add_argument("--previews", action="store_true", help="also write small JPEG previews")

    p = sub.add_parser("todo", help="list matched files that still have no record")
    p.add_argument("--map", required=True); p.add_argument("--records", required=True)

    p = sub.add_parser("lint", help="check records.txt for format problems")
    p.add_argument("--records", required=True); p.add_argument("--config")

    p = sub.add_parser("sheet", help="build the data-entry Excel workbook")
    common(p, True, True); p.add_argument("--out", default="out/Marksheet_Data_Entry_Sheet.xlsx")

    p = sub.add_parser("rename", help="copy files to <ID>_<Name>_<kind>.pdf and zip them")
    common(p, True, True); p.add_argument("--map", required=True); p.add_argument("--out", default="out/Marksheets_Renamed")

    p = sub.add_parser("export-formpilot", help="write a wide CSV + a FormPilot profile for the data-entry website")
    common(p, True, True); p.add_argument("--out", default="out/formpilot")

    a = ap.parse_args(argv)
    if a.cmd == "ocr":
        from .ocr import previews, run_all
        mapping = json.loads(Path(a.map).read_text())
        print("OCR'd", run_all(mapping, a.out), "new file(s)")
        if a.previews:
            print("previews:", previews(a.out))
        return 0
    if a.cmd == "todo":
        mapping = json.loads(Path(a.map).read_text())
        done = set(load_records(a.records))
        todo = [k for k in sorted(mapping) if (k.split("|")[0].upper(), k.split("|")[1]) not in done]
        print(len(todo), "without a record")
        for k in todo:
            print(" ", k)
        return 0
    s10, s12 = load_config(getattr(a, "config", None))
    if a.cmd == "lint":
        problems = lint(a.records, s10, s12)
        print("\n".join(problems) or "records OK")
        return 1 if problems else 0
    students = load_students(a.xlsx)
    if a.cmd == "match":
        mapping, miss_s, miss_f = match_files(students, a.files)
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_text(json.dumps(mapping, indent=1))
        print(f"matched {len(mapping)}; unmatched students: {miss_s}; unmatched files: {miss_f}")
    elif a.cmd == "sheet":
        recs = load_records(a.records, load_swaps(a.swaps))
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        n = build_workbook(students, recs, s10, s12, a.out)
        print(f"wrote {a.out} ({n} rows on Needs Attention). Open it once in Excel/LibreOffice so formulas calculate.")
    elif a.cmd == "rename":
        mapping = json.loads(Path(a.map).read_text())
        w = rename_files(mapping, students, a.records, a.swaps, a.out)
        print(f"wrote {len(w)} files to {a.out} and {a.out}.zip")
    elif a.cmd == "export-formpilot":
        print(export_formpilot(students, a.records, a.swaps, s10, s12, a.out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
