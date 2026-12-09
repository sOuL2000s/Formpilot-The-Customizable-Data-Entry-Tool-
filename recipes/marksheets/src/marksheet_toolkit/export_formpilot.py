"""records -> FormPilot input.

Writes (in --out):
  marks_wide.csv       one row per student, one column per field   (CONTAINS STUDENT DATA - do not commit)
  marksheets.fpprofile.json  a FormPilot profile for the 10th / 12th marks tables (no student data)

Load the CSV in FormPilot's Data tab, import the profile in More -> Backup & share, open the marks page and fill.
The profile uses FormPilot's *rule* mappings (section + column position) because marks tables repeat the same
subject names in every section. Adjust the section words (SECTION_10 / SECTION_12) if your page words them differently.
"""
import csv
import json
from pathlib import Path

from .config import N_OTHER
from .records import is_unusable, load_records, load_swaps, parse_subjects, totals

SECTION_10 = "10th|class x|class 10|madhyamik|secondary|!higher|!12"
SECTION_12 = "12th|class xii|class 12|higher secondary|senior secondary|!10"


def _cols(subjects10, subjects12):
    cols = ["Student ID", "Name"]
    for kind, subs in (("10th", subjects10), ("12th", subjects12)):
        cols += [f"{kind} Board", f"{kind} Total", f"{kind} Full", f"{kind} %"] + [f"{kind} {s}" for s in subs]
        for i in range(1, N_OTHER + 1):
            cols += [f"{kind} Other {i} Name", f"{kind} Other {i} Marks"]
    return cols + ["Diploma %"]


def _fmt(v):
    return "" if v is None else (str(int(v)) if float(v).is_integer() else str(v))


def build_rows(students, recs, subjects10, subjects12):
    cols = _cols(subjects10, subjects12)
    rows = []
    for s in students:
        sid = s["student_id"]; r = dict.fromkeys(cols, ""); r["Student ID"] = sid; r["Name"] = s["name"]
        for kind, subs in (("10th", subjects10), ("12th", subjects12)):
            d = recs.get((sid.upper(), kind))
            if is_unusable(d, kind):
                continue
            om, others, _ = parse_subjects(d, subs)
            t, fm = totals(d)
            r[f"{kind} Board"] = d["board"]
            if t is not None:
                r[f"{kind} Total"], r[f"{kind} Full"], r[f"{kind} %"] = _fmt(t), _fmt(fm), round(t / fm * 100, 2)
            for k, v in om.items():
                r[f"{kind} {k}"] = _fmt(v)
            for i, (n, v) in enumerate([o for o in others if o[1] is not None][:N_OTHER], 1):
                r[f"{kind} Other {i} Name"], r[f"{kind} Other {i} Marks"] = n, _fmt(v)
        d = recs.get((sid.upper(), "Diploma"))
        if d and d["board"] == "DIPL" and d["P"]:
            r["Diploma %"] = d["P"]
        rows.append(r)
    return cols, rows


def build_profile(subjects10, subjects12, name="Marksheets"):
    maps = []
    def add(label, ctx, nth, frm, kind="text"):
        maps.append({"id": f"m{len(maps)}", "from": frm, "fmt": "", "enabled": True,
                     "to": {"label": label, "ctx": ctx, "nth": nth, "kind": kind}})
    for kind, ctx, subs in (("10th", SECTION_10, subjects10), ("12th", SECTION_12, subjects12)):
        for s in subs:
            lab = s.split(" / ")[0].lower()
            add(lab, ctx, 0, "{%s %s|when:100}" % (kind, s))
            add(lab, ctx, -1, "{%s %s}" % (kind, s))
        add("total", ctx, -1, "{%s Total}" % kind)
        add("percentage|%", ctx, -1, "{%s %%}" % kind)
    return {"formpilot": 1, "name": name, "settings": {}, "pages": [
        {"id": "pg_marks", "name": "Marks entry (edit the page match)", "match": "*", "mappings": maps, "after": None}]}


def export_formpilot(students, records_path, swaps_path, subjects10, subjects12, out_dir):
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    recs = load_records(records_path, load_swaps(swaps_path))
    cols, rows = build_rows(students, recs, subjects10, subjects12)
    with open(out / "marks_wide.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, cols); w.writeheader(); w.writerows(rows)
    (out / "marksheets.fpprofile.json").write_text(json.dumps(build_profile(subjects10, subjects12), indent=1), encoding="utf-8")
    return {"students": len(rows), "columns": len(cols), "mappings": len(build_profile(subjects10, subjects12)["pages"][0]["mappings"])}
