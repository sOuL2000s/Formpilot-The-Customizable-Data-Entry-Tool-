"""Step 2 - read every PDF with Claude (handles scans + different boards) and build entry_sheet.xlsx

    export ANTHROPIC_API_KEY=sk-ant-...
    python 2_extract.py --xlsx responses.xlsx --pdfs pdfs --out entry_sheet.xlsx

Results are cached in extracted/*.json, so re-running only processes new/failed PDFs.
Rows with problems are highlighted yellow and explained in the 'Flags' column - CHECK THOSE.
"""
import argparse
import base64
import difflib
import json
from pathlib import Path

import openpyxl
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

from common import KINDS, N_OTHER, SUBJECTS_10, SUBJECTS_12, load_students, pdf_path, safe_id

MODEL = "claude-sonnet-5-5"

PROMPT = """This is a student's {kind} marksheet / certificate. Read it carefully and record ONLY what is printed.
Rules:
- Never guess or calculate a number that is not printed. Use null if unreadable or absent.
- For each subject give full_marks and obtained_marks as the subject TOTAL (theory + practical combined) if a combined figure is printed; if only parts are printed, add them and mention it in notes.
- Map each subject to the closest 'form_subject' from the allowed list; use "Other" if none fits and put the printed name in name_on_marksheet.
- Include additional/optional subjects too (say so in notes).
- total_full_marks / total_obtained_marks / percentage are the OVERALL figures printed on the document (percentage null if not printed).
- If this is not a marksheet at all (blank, wrong document, unreadable) set is_marksheet=false and explain in notes."""


def tool_for(kind):
    num = {"type": ["number", "null"]}
    props = {
        "is_marksheet": {"type": "boolean"},
        "student_name_on_document": {"type": ["string", "null"]},
        "board_or_university": {"type": ["string", "null"]},
        "total_full_marks": num,
        "total_obtained_marks": num,
        "percentage": num,
        "notes": {"type": "string"},
    }
    if kind != "Diploma":
        subs = SUBJECTS_10 if kind == "10th" else SUBJECTS_12
        props["subjects"] = {"type": "array", "items": {"type": "object", "properties": {
            "form_subject": {"type": "string", "enum": subs + ["Other"]},
            "name_on_marksheet": {"type": "string"},
            "full_marks": num, "obtained_marks": num},
            "required": ["form_subject", "name_on_marksheet", "full_marks", "obtained_marks"]}}
    return {"name": "record_marksheet", "description": "Record the extracted marksheet data",
            "input_schema": {"type": "object", "properties": props,
                             "required": ["is_marksheet", "notes"]}}


def extract_one(client, pdf, kind):
    data = base64.standard_b64encode(Path(pdf).read_bytes()).decode()
    r = client.messages.create(
        model=MODEL, max_tokens=3000, tools=[tool_for(kind)],
        tool_choice={"type": "tool", "name": "record_marksheet"},
        messages=[{"role": "user", "content": [
            {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": data}},
            {"type": "text", "text": PROMPT.format(kind=kind)}]}])
    return next(b.input for b in r.content if b.type == "tool_use")


def validate(rec, kind, form_name):
    flags = []
    if not rec.get("is_marksheet", True):
        return ["NOT A MARKSHEET: " + rec.get("notes", "")]
    nm = rec.get("student_name_on_document")
    if nm and difflib.SequenceMatcher(None, nm.lower().strip(), form_name.lower().strip()).ratio() < 0.6:
        flags.append(f"name differs: '{nm}'")
    to, tf, pct = rec.get("total_obtained_marks"), rec.get("total_full_marks"), rec.get("percentage")
    if to is None:
        flags.append("total missing")
    if to is not None and tf and pct is not None and abs(to / tf * 100 - pct) > 0.6:
        flags.append(f"printed % ({pct}) != total/full ({to / tf * 100:.2f})")
    subs = rec.get("subjects") or []
    if kind != "Diploma":
        if not subs:
            flags.append("no subjects read")
        if any(s["obtained_marks"] is None or s["full_marks"] is None for s in subs):
            flags.append("some subject marks unreadable")
        sm = sum(s["obtained_marks"] or 0 for s in subs)
        if to is not None and abs(sm - to) > 0.5:
            flags.append(f"subject sum {sm:g} != total {to:g} (ok if best-of-N / additional subject)")
        if sum(1 for s in subs if s["form_subject"] == "Other") > N_OTHER:
            flags.append(f"more than {N_OTHER} 'Other' subjects")
    if rec.get("notes"):
        flags.append("note: " + rec["notes"])
    return flags


def place_subjects(rec, kind):
    """-> ({form_subject: (full, obt)}, [(name, full, obt) x others])"""
    fixed, others = {}, []
    for s in rec.get("subjects") or []:
        fs = s["form_subject"]
        if fs == "Other" or fs in fixed:  # duplicate subject name -> push to Other
            others.append((s["name_on_marksheet"], s["full_marks"], s["obtained_marks"]))
        else:
            fixed[fs] = (s["full_marks"], s["obtained_marks"])
    return fixed, others[:N_OTHER]


def build_workbook(students, results, out):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Entry sheet"
    head = ["Student Code", "Student Name", "Univ Roll", "Year", "Flags"]
    for kind, subs in (("10th", SUBJECTS_10), ("12th", SUBJECTS_12)):
        for s in subs:
            head += [f"{kind} {s} FM", f"{kind} {s} OM"]
        for i in range(1, N_OTHER + 1):
            head += [f"{kind} Other {i} name", f"{kind} Other {i} FM", f"{kind} Other {i} OM"]
        head += [f"{kind} Total", f"{kind} Overall %"]
    head += ["Diploma Total Obtained", "Diploma Overall %"]
    ws.append(head)
    yellow = PatternFill("solid", start_color="FFF2CC")
    for c in ws[1]:
        c.font = Font(bold=True)

    for s in students:
        row, allflags = [s["student_id"], s["name"], s["roll"], s["year"], ""], []
        for kind, subs in (("10th", SUBJECTS_10), ("12th", SUBJECTS_12)):
            rec = results.get((s["student_id"], kind))
            if rec is None:
                row += [None] * (2 * len(subs) + 3 * N_OTHER + 2)
                if s[kind]:
                    allflags.append(f"{kind}: not extracted")
                continue
            fixed, others = place_subjects(rec, kind)
            for sub in subs:
                row += list(fixed.get(sub, (None, None)))
            for i in range(N_OTHER):
                row += list(others[i]) if i < len(others) else [None, None, None]
            row += [rec.get("total_obtained_marks"), rec.get("percentage")]
            allflags += [f"{kind}: {f}" for f in rec.get("_flags", [])]
        rec = results.get((s["student_id"], "Diploma"))
        if rec:
            row += [rec.get("total_obtained_marks"), rec.get("percentage")]
            allflags += [f"Diploma: {f}" for f in rec.get("_flags", [])]
        else:
            row += [None, None]
        row[4] = " | ".join(allflags)
        ws.append(row)
        if allflags:
            for c in ws[ws.max_row]:
                c.fill = yellow
    ws.freeze_panes = "C2"
    for i in range(1, len(head) + 1):
        ws.column_dimensions[get_column_letter(i)].width = 14
    ws.column_dimensions["E"].width = 60
    wb.save(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--xlsx", required=True)
    ap.add_argument("--pdfs", default="pdfs")
    ap.add_argument("--out", default="entry_sheet.xlsx")
    ap.add_argument("--cache", default="extracted")
    a = ap.parse_args()
    Path(a.cache).mkdir(exist_ok=True)

    import anthropic
    client = anthropic.Anthropic()
    students = load_students(a.xlsx)
    results = {}
    for s in students:
        for kind in KINDS:
            pdf = pdf_path(a.pdfs, s["student_id"], kind)
            if not pdf.exists():
                continue
            cache = Path(a.cache) / f"{safe_id(s['student_id'])}_{kind}.json"
            try:
                if cache.exists():
                    rec = json.loads(cache.read_text())
                else:
                    rec = extract_one(client, pdf, kind)
                    cache.write_text(json.dumps(rec, indent=1))
                    print(f"extracted {pdf.name}")
                rec["_flags"] = validate(rec, kind, s["name"])
                results[(s["student_id"], kind)] = rec
            except Exception as e:
                print(f"FAIL {pdf.name}: {e}")
    build_workbook(students, results, a.out)
    n = sum(1 for r in results.values() if r["_flags"])
    print(f"\nWrote {a.out}: {len(results)} documents, {n} need review (yellow rows).")
