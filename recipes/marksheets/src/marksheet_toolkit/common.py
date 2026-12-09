"""Shared helpers: read the responses sheet, normalise student ids."""
import re

import openpyxl


def norm_id(value):
    """'1234567.0' -> '1234567' (Excel stores numeric ids as floats)."""
    s = str(value).strip()
    return s[:-2] if s.endswith(".0") else s


def safe_id(student_id):
    """DEMO/2026/0001 -> DEMO_2026_0001 (safe in file names)."""
    return re.sub(r"[^\w-]", "_", student_id)


def safe_name(name):
    return re.sub(r"_+", "_", re.sub(r"[^\w]+", "_", name.strip())).strip("_") or "UNKNOWN"


def load_students(xlsx):
    """Read the Google-Forms responses workbook. Columns are matched by *prefix*:
    'Student ID', 'Name', 'University Roll', 'Year', 'Upload 10th', 'Upload 12th', 'Upload Diploma'.
    Returns a list of dicts sorted by student id."""
    ws = openpyxl.load_workbook(xlsx, data_only=True).active
    header = [str(c.value or "").strip() for c in ws[1]]

    def col(prefix):
        for i, h in enumerate(header):
            if h.lower().startswith(prefix.lower()):
                return i
        raise KeyError(f"Column starting with '{prefix}' not found. Header was: {header}")

    i_id, i_name, i_roll, i_year = col("Student ID"), col("Name"), col("University Roll"), col("Year")
    i_kind = {"10th": col("Upload 10th"), "12th": col("Upload 12th"), "Diploma": col("Upload Diploma")}
    students = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[i_id]:
            continue
        roll = row[i_roll]
        if isinstance(roll, float):
            roll = int(roll)
        s = {"student_id": norm_id(row[i_id]), "name": str(row[i_name] or "").strip(),
             "roll": str(roll or ""), "year": str(row[i_year] or "")}
        for k, i in i_kind.items():
            s[k] = row[i]
        students.append(s)
    students.sort(key=lambda s: s["student_id"].upper())
    return students
