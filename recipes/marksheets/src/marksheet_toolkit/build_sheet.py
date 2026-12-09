"""Build the data-entry workbook (Read Me, Quick View, Needs Attention, 10th Marks, 12th Marks)."""
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L

from .config import BOARD_LABELS, N_OTHER
from .records import classify, parse_subjects, totals

FILL_H = PatternFill("solid", start_color="F8CBAD")
FILL_M = PatternFill("solid", start_color="FFF2CC")
FILL_HDR = PatternFill("solid", start_color="1F3864")
_thin = Side(style="thin", color="BFBFBF")
BORDER = Border(left=_thin, right=_thin, top=_thin, bottom=_thin)


def F(size=10, **k):
    return Font(name="Arial", size=size, **k)


BLUE, BLK = F(color="0000FF"), F()

README_LINES = [
    ("Marksheet data - ready to type into the data-entry form", True),
    ("", False),
    ("Sheets", True),
    ("Quick View - one row per student: Total Obtained and Overall % for 10th / 12th / Diploma (the summary fields of the form).", False),
    ("10th Marks / 12th Marks - subject-wise Marks Obtained in the same order as the website form, then Other 1-3.", False),
    ("Needs Attention - files that are wrong, missing, grades-only, swapped or need a name check. Sort these out first.", False),
    ("", False),
    ("Conventions used (please read)", True),
    ("- Full Marks is 100 for every subject listed. Total Full Marks: 700 (WBBSE, 7 subjects), 500 (WBCHSE best-5 / CBSE 5 subjects), 600 (ICSE, 6 groups).", False),
    ("- WBCHSE: Total = printed Grand Total, which counts the BEST 5 subjects only. All subjects are listed; the excluded one is named in Notes.", False),
    ("- CBSE / CISCE / BSEB: no total is printed, so Total Obtained is the sum of the main subjects (CBSE 12th = English + best 4 others). Notes explain each case.", False),
    ("- Overall % = Total Obtained / Total Full Marks x 100 (a live formula). A 'Provisional Percentile' is NOT a percentage and is never used.", False),
    ("- Additional / optional subjects not counted in the printed total are shown in the IT / AI / Computer or Other column and called out in Notes.", False),
    ("- Diploma sheets often print only the overall %, not a total obtained: the % is given, total obtained is blank.", False),
    ("- Colours: red row = cannot be entered / wrong file; yellow row = check before entering. Blue numbers were read from the marksheets; black cells are formulas.", False),
]


def _hdr(ws, row, vals):
    for i, v in enumerate(vals, 1):
        c = ws.cell(row, i, v)
        c.font = F(bold=True, color="FFFFFF")
        c.fill = FILL_HDR
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = BORDER


def _marks_sheet(wb, name, kind, subjects, students, recs):
    ws = wb.create_sheet(name)
    other_cols = []
    for j in range(1, N_OTHER + 1):
        other_cols += [f"Other {j} (name)", f"Other {j}"]
    cols = ["Student ID", "Name", "Roll No.", "Year", "Board"] + subjects + other_cols + \
           ["Total Full Marks", "Total Obtained", "Overall %", "Notes"]
    ws.cell(1, 1, f"{name}: Marks Obtained per subject (Full Marks = 100 each). Blank = subject not taken.").font = F(bold=True, size=11)
    _hdr(ws, 2, cols)
    ws.row_dimensions[2].height = 48
    n = len(cols)
    iFM, iT, iP = n - 3, n - 2, n - 1
    r = 3
    for s in students:
        sid = s["student_id"].upper()
        d = recs.get((sid, kind))
        row = [s["student_id"], s["name"], s["roll"], s["year"]]
        om, oth, board = {}, [], "-"
        if d:
            board = BOARD_LABELS.get(d["board"], d["board"])
            om, oth, _ = parse_subjects(d, subjects)
        row.append(board)
        row += [om.get(sub) for sub in subjects]
        for j in range(N_OTHER):
            row += [oth[j][0], oth[j][1]] if j < len(oth) else [None, None]
        if len(oth) > N_OTHER:
            print(f"WARNING: {sid} {kind} has {len(oth)} extra subjects, form only has {N_OTHER} 'Other' rows")
        t, fm = totals(d) if d else (None, None)
        row += [fm, t, None, d["note"] if d else "No file"]
        for ci, v in enumerate(row, 1):
            c = ws.cell(r, ci, v)
            c.border = BORDER
            c.font = BLUE if isinstance(v, (int, float)) else BLK
            c.alignment = Alignment(vertical="top", wrap_text=(ci == n or ci == 2))
            if 5 < ci <= n - 1 and not isinstance(v, str):
                c.alignment = Alignment(horizontal="center", vertical="top")
        pc = ws.cell(r, iP, f'=IF(AND(ISNUMBER({L(iT)}{r}),ISNUMBER({L(iFM)}{r})),ROUND({L(iT)}{r}/{L(iFM)}{r}*100,2),"")')
        pc.number_format = "0.00"; pc.font = F(bold=True); pc.border = BORDER
        pc.alignment = Alignment(horizontal="center", vertical="top")
        cl = classify(d, kind)
        if cl and cl[0] in ("High", "Medium"):
            fill = FILL_H if cl[0] == "High" else FILL_M
            for ci in range(1, n + 1):
                ws.cell(r, ci).fill = fill
        r += 1
    ws.freeze_panes = "C3"
    widths = {1: 15, 2: 24, 3: 15, 4: 6, 5: 17}
    for i in range(1, n + 1):
        ws.column_dimensions[L(i)].width = widths.get(i, 11)
    for j in range(N_OTHER):
        ws.column_dimensions[L(5 + len(subjects) + 1 + 2 * j)].width = 22
    ws.column_dimensions[L(n)].width = 70
    ws.auto_filter.ref = f"A2:{L(n)}{r - 1}"
    return 5 + len(subjects) + 2 * N_OTHER + 1      # column index of 'Total Full Marks'


def build_workbook(students, recs, subjects10, subjects12, out_path):
    wb = Workbook()
    ws = wb.active
    ws.title = "Read Me"
    for i, (t, b) in enumerate(README_LINES, 1):
        c = ws.cell(i, 1, t)
        c.font = F(bold=b, size=13 if i == 1 else 10)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.column_dimensions["A"].width = 130

    c10 = _marks_sheet(wb, "10th Marks", "10th", subjects10, students, recs)
    c12 = _marks_sheet(wb, "12th Marks", "12th", subjects12, students, recs)

    # Quick View
    qv = wb.create_sheet("Quick View", 1)
    qv.cell(1, 1, "Quick View: summary fields per student (formulas link to the 10th / 12th sheets)").font = F(bold=True, size=11)
    _hdr(qv, 2, ["Student ID", "Name", "Roll No.", "Year", "10th Board", "10th Total Obtained", "10th Total Full",
                 "10th Overall %", "12th Board", "12th Total Obtained", "12th Total Full", "12th Overall %",
                 "Diploma Overall %", "Diploma Total Obtained", "Check?"])
    qv.row_dimensions[2].height = 40

    def link(sheet, col, r):
        return f"=IF('{sheet}'!{col}{r}=\"\",\"\",'{sheet}'!{col}{r})"

    r = 3
    for i, s in enumerate(students):
        sid = s["student_id"].upper()
        sr = 3 + i
        d10, d12, dd = recs.get((sid, "10th")), recs.get((sid, "12th")), recs.get((sid, "Diploma"))
        dip_pct = float(dd["P"]) if dd and dd["P"] and dd["board"] == "DIPL" else None
        vals = [s["student_id"], s["name"], s["roll"], s["year"],
                link("10th Marks", "E", sr), link("10th Marks", L(c10 + 1), sr), link("10th Marks", L(c10), sr), link("10th Marks", L(c10 + 2), sr),
                link("12th Marks", "E", sr), link("12th Marks", L(c12 + 1), sr), link("12th Marks", L(c12), sr), link("12th Marks", L(c12 + 2), sr),
                dip_pct, None, ""]
        flags, worst = [], None
        for k, d in (("10th", d10), ("12th", d12), ("Diploma", dd)):
            cl = classify(d, k)
            if cl and cl[0] != "Info":
                flags.append(k)
                worst = "High" if (cl[0] == "High" or worst == "High") else "Medium"
        vals[14] = ("Check " + "/".join(flags) + " - see Needs Attention") if flags else ""
        for ci, v in enumerate(vals, 1):
            c = qv.cell(r, ci, v)
            c.border = BORDER
            c.font = BLUE if isinstance(v, float) else BLK
            if ci in (8, 12):
                c.number_format = "0.00"; c.font = F(bold=True)
            if ci == 13:
                c.number_format = "0.0"
            if 5 <= ci <= 14:
                c.alignment = Alignment(horizontal="center")
        if worst:
            for ci in range(1, 16):
                qv.cell(r, ci).fill = FILL_H if worst == "High" else FILL_M
        r += 1
    qv.freeze_panes = "C3"
    for i, w in enumerate([15, 24, 15, 6, 17, 11, 10, 11, 17, 11, 10, 11, 11, 11, 38], 1):
        qv.column_dimensions[L(i)].width = w
    qv.auto_filter.ref = f"A2:O{r - 1}"

    # Needs Attention
    na = wb.create_sheet("Needs Attention", 2)
    na.cell(1, 1, "Files that need follow-up (High = cannot be entered as uploaded; Medium = check; Info = form limitation)").font = F(bold=True, size=11)
    _hdr(na, 2, ["Priority", "Student ID", "Name", "Document", "Issue / what to do"])
    rows = []
    for s in students:
        sid = s["student_id"].upper()
        for k in ("10th", "12th", "Diploma"):
            cl = classify(recs.get((sid, k)), k)
            if cl:
                rows.append(({"High": 0, "Medium": 1, "Info": 2}[cl[0]], cl[0], s["student_id"], s["name"], k, cl[1]))
    rows.sort(key=lambda x: (x[0], x[2]))
    for i, (_, pr, sid, nm, k, note) in enumerate(rows, 3):
        for ci, v in enumerate([pr, sid, nm, k, note], 1):
            c = na.cell(i, ci, v)
            c.font = F(bold=(ci == 1)); c.border = BORDER
            c.alignment = Alignment(wrap_text=True, vertical="top")
            c.fill = FILL_H if pr == "High" else (FILL_M if pr == "Medium" else PatternFill())
    for i, w in enumerate([10, 15, 26, 11, 120], 1):
        na.column_dimensions[L(i)].width = w
    na.freeze_panes = "A3"

    wb.save(out_path)
    return len(rows)
