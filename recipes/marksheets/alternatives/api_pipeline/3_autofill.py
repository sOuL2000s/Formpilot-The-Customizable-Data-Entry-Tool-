"""Step 3 (optional) - semi-automatic form filler using Playwright.

It fills the fields; YOU look at the screen, compare with the marksheet, and click Submit.
It was written from the form's labels only, so expect to adjust the SELECTORS section after
trying it on one student (see README).

    python 3_autofill.py --sheet entry_sheet.xlsx --url https://<your-site> --pdfs pdfs

Flow per student: you open that student's "Update Academic Data" page (or the script does if
OPEN_URL_TEMPLATE is set), press Enter in the terminal, it fills everything, you review + submit.
"""
import argparse
import re

import openpyxl
from playwright.sync_api import sync_playwright

from common import N_OTHER, SUBJECTS_10, SUBJECTS_12, pdf_path, safe_id

# ----------------------------- ADJUST THESE -----------------------------
OPEN_URL_TEMPLATE = None            # e.g. "https://site/academic/update?code={student_id}"
SECTION_10 = "Secondary (10th)"     # text of the section heading
SECTION_12 = "Higher Secondary (12th)"
SECTION_DIP = "Diploma"
# ------------------------------------------------------------------------


def fill_subject_row(page, section_text, subject, fm, om):
    """Find the table row / div containing the subject label inside the section and fill 2 inputs."""
    sec = page.locator(f"xpath=//*[normalize-space(text())='{section_text}']/following::*[1]")
    row = page.locator(f"xpath=(//*[normalize-space(text())='{section_text}']/following::tr"
                       f"[.//*[normalize-space(text())='{subject}']])[1]")
    inputs = row.locator("input[type=text], input[type=number], input:not([type])")
    if inputs.count() < 2:
        print(f"   ! could not find inputs for {subject}")
        return
    if fm is not None:
        inputs.nth(0).fill(f"{fm:g}")
    if om is not None:
        inputs.nth(1).fill(f"{om:g}")


def fill_labelled(page, label, value):
    if value is None:
        return
    page.get_by_label(re.compile(rf"^\s*{re.escape(label)}", re.I)).first.fill(
        f"{value:g}" if isinstance(value, (int, float)) else str(value))


def fill_student(page, h, row, pdfs):
    g = lambda col: row[h[col]] if col in h else None
    fill_labelled(page, "Student Code", g("Student Code"))
    for kind, section, subs in (("10th", SECTION_10, SUBJECTS_10), ("12th", SECTION_12, SUBJECTS_12)):
        if g(f"{kind} Total") is None:
            continue
        for sub in subs:
            fm, om = g(f"{kind} {sub} FM"), g(f"{kind} {sub} OM")
            if fm is not None or om is not None:
                fill_subject_row(page, section, sub, fm, om)
        for i in range(1, N_OTHER + 1):
            nm = g(f"{kind} Other {i} name")
            if nm:
                fill_subject_row(page, section, f"Other {i}", g(f"{kind} Other {i} FM"), g(f"{kind} Other {i} OM"))
        fill_labelled(page, "Total", g(f"{kind} Total"))
        fill_labelled(page, "Overall Percentage", g(f"{kind} Overall %"))
        up = pdf_path(pdfs, g("Student Code"), kind)
        label = f"Upload Class {kind[:2]} Marksheet"
        if up.exists():
            try:
                page.get_by_text(label).locator("xpath=following::input[@type='file'][1]").set_input_files(str(up))
            except Exception as e:
                print(f"   ! upload failed ({label}): {e}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", default="entry_sheet.xlsx")
    ap.add_argument("--url", required=True)
    ap.add_argument("--pdfs", default="pdfs")
    ap.add_argument("--start", type=int, default=0, help="skip first N students")
    a = ap.parse_args()

    ws = openpyxl.load_workbook(a.sheet, data_only=True).active
    header = [c.value for c in ws[1]]
    h = {name: i for i, name in enumerate(header)}
    rows = list(ws.iter_rows(min_row=2, values_only=True))[a.start:]

    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context("browser_profile", headless=False)  # keeps your login
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.goto(a.url)
        input("Log in to the site in the opened browser, then press Enter here... ")
        for row in rows:
            sid = row[h["Student Code"]]
            print(f"\n=== {sid}  {row[h['Student Name']]}  flags: {row[h['Flags']] or '-'}")
            if OPEN_URL_TEMPLATE:
                page.goto(OPEN_URL_TEMPLATE.format(student_id=sid))
            else:
                input("Open this student's form, then press Enter to auto-fill... ")
            fill_student(page, h, row, a.pdfs)
            input("Verify against the marksheet, SUBMIT in the browser, then press Enter for next (Ctrl+C to stop)... ")
        ctx.close()
