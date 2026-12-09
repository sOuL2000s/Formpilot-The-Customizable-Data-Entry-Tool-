import json
from pathlib import Path

import openpyxl

from marksheet_toolkit.export_formpilot import export_formpilot
from marksheet_toolkit.build_sheet import build_workbook
from marksheet_toolkit.common import load_students
from marksheet_toolkit.config import load_config
from marksheet_toolkit.records import classify, lint, load_records, load_swaps, parse_subjects, totals

EX = Path(__file__).parents[1] / "examples"
S10, S12 = load_config()


def recs():
    return load_records(EX / "demo_records.txt", load_swaps(EX / "demo_swaps.json"))


def test_students_load():
    st = load_students(EX / "demo_responses.xlsx")
    assert [s["student_id"] for s in st][0] == "DEMO/2025/0004"
    assert len(st) == 5


def test_lint_clean():
    assert lint(EX / "demo_records.txt", S10, S12) == []


def test_swap_applied():
    r = recs()
    # the file uploaded under 0004 actually belongs to 0005 and vice versa
    assert totals(r[("DEMO/2025/0005", "10th")]) == (502.0, 700.0)
    assert totals(r[("DEMO/2025/0004", "10th")]) == (630.0, 700.0)
    assert "OTHER STUDENT" in r[("DEMO/2025/0004", "10th")]["note"]


def test_other_subject_goes_to_other():
    om, others, _ = parse_subjects(recs()[("DEMO/2026/0002", "10th")], S10)
    assert "Science" not in om and ("Science", 84.0) in others


def test_classify():
    r = recs()
    assert classify(r[("DEMO/2026/0003", "12th")], "12th")[0] == "High"
    assert classify(r[("DEMO/2026/0003", "10th")], "10th")[0] == "High"      # grades only, no total
    assert classify(r[("DEMO/2025/0004", "10th")], "10th")[0] == "Medium"     # swapped
    assert classify(r[("DEMO/2026/0001", "10th")], "10th") is None
    assert classify(r[("DEMO/2026/0002", "Diploma")], "Diploma")[0] == "Info"


def test_sheet_builds(tmp_path):
    st = load_students(EX / "demo_responses.xlsx")
    out = tmp_path / "x.xlsx"
    n = build_workbook(st, recs(), S10, S12, out)
    wb = openpyxl.load_workbook(out)
    assert wb.sheetnames == ["Read Me", "Quick View", "Needs Attention", "10th Marks", "12th Marks"]
    assert n >= 4
    # percentage is a live formula, not a pasted number
    assert any(str(c.value).startswith("=IF(AND(ISNUMBER") for row in wb["10th Marks"].iter_rows() for c in row)


def test_export_formpilot(tmp_path):
    import csv
    st = load_students(EX / "demo_responses.xlsx")
    info = export_formpilot(st, EX / "demo_records.txt", EX / "demo_swaps.json", S10, S12, tmp_path)
    rows = list(csv.DictReader(open(tmp_path / "marks_wide.csv", encoding="utf-8-sig")))
    a = next(r for r in rows if r["Student ID"] == "DEMO/2026/0001")
    assert a["10th Total"] == "580" and float(a["10th %"]) == round(580 / 700 * 100, 2) and a["12th Full"] == "500"
    c = next(r for r in rows if r["Student ID"] == "DEMO/2026/0003")
    assert c["10th Total"] == "" and c["12th Total"] == ""               # unusable files stay empty
    assert next(r for r in rows if r["Student ID"] == "DEMO/2026/0002")["Diploma %"] == "74.9"
    prof = json.loads((tmp_path / "marksheets.fpprofile.json").read_text())
    assert prof["formpilot"] == 1 and info["students"] == 5 and len(prof["pages"][0]["mappings"]) == info["mappings"]
    assert all(m["from"] for m in prof["pages"][0]["mappings"])
