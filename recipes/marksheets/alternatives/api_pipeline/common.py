"""Shared helpers: read the Google Form responses sheet, Drive-link parsing, subject lists."""
import re
from pathlib import Path

import openpyxl

# Subjects exactly as they appear on the data-entry website
SUBJECTS_10 = ["Bengali", "English", "Hindi", "Mathematics", "Physical Science",
               "Life Science", "History", "Geography", "IT / AI / Computer"]
SUBJECTS_12 = ["Bengali", "English", "Hindi", "Urdu", "Punjabi", "Physics", "Chemistry",
               "Mathematics", "Biological Science", "Statistics", "Computer Science",
               "Business Studies", "Accountancy", "Financial Management",
               "Artificial Intelligence", "Entrepreneurship", "Economics", "Commerce",
               "Education", "Political Science", "Philosophy", "History", "Geography",
               "Environmental Science/Studies", "Sanskrit", "Psychology"]
N_OTHER = 3  # "Other 1..3" rows on the website
KINDS = ["10th", "12th", "Diploma"]


def file_id(url):
    """Extract the Drive file id from open?id=..., /file/d/<id>/..., or uc?id=... links."""
    if not url:
        return None
    m = re.search(r"[?&]id=([\w-]+)", str(url)) or re.search(r"/d/([\w-]+)", str(url))
    return m.group(1) if m else None


def load_students(xlsx):
    ws = openpyxl.load_workbook(xlsx, data_only=True).active
    header = [str(c.value or "").strip() for c in ws[1]]

    def col(prefix):
        for i, h in enumerate(header):
            if h.lower().startswith(prefix.lower()):
                return i
        raise KeyError(f"Column starting with '{prefix}' not found in {header}")

    i_id, i_name, i_roll, i_year = col("Student ID"), col("Name"), col("University Roll"), col("Year")
    i_kind = {"10th": col("Upload 10th"), "12th": col("Upload 12th"), "Diploma": col("Upload Diploma")}
    students = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[i_id]:
            continue
        roll = row[i_roll]
        if isinstance(roll, float):
            roll = int(roll)
        s = {"student_id": str(row[i_id]).strip(),
             "name": str(row[i_name] or "").strip(),
             "roll": str(roll or ""),
             "year": str(row[i_year] or "")}
        for k, i in i_kind.items():
            s[k] = row[i]
        students.append(s)
    return students


def safe_id(student_id):
    return re.sub(r"[^\w-]", "_", student_id)  # DEMO/2026/0001 -> DEMO_2026_0001


def pdf_path(pdf_dir, student_id, kind):
    return Path(pdf_dir) / f"{safe_id(student_id)}_{kind}.pdf"
