"""Optional cross-checks that catch mis-read digits.

wbbse_check(): Madhyamik (WBBSE) sheets print 7 subject totals and a GRAND TOTAL. If the OCR'd subject
totals do not add up to the grand total, a digit was misread and a human should look.
"""
import re

_SUBS = [("FIRST LANGUAGE", "1L"), ("SECOND LANGUAGE", "2L"), ("MATHEMATICS", "Mathematics"),
         ("PHYSICAL SCIENCE", "Physical Science"), ("LIFE SCIENCE", "Life Science"),
         ("HISTORY", "History"), ("GEOGRAPHY", "Geography")]


def _nums(line):
    return [int(x) for x in re.findall(r"(?<![\d.])\d{1,3}(?![\d.])", line)]


def wbbse_check(text):
    """-> None (not a Madhyamik sheet) or (ok: bool, subject_totals: dict, grand_total: int|None)."""
    up = text.upper()
    if "MADHYAMIK" not in up:
        return None
    rows = {}
    for line in text.split("\n"):
        U = line.upper()
        for nm, lab in _SUBS:
            if nm in U.replace("  ", " ") and lab not in rows:
                n = _nums(line[U.find(nm) + len(nm):])
                if len(n) >= 2:
                    rows[lab] = n
    m = re.search(r"GRAND\s*TOTAL\D{0,15}(\d{3})", up)
    gt = int(m.group(1)) if m else None
    tots = {lab: n[5] for lab, n in rows.items() if len(n) >= 6 and n[2] == 100}
    ok = len(tots) == 7 and gt is not None and sum(tots.values()) == gt
    return ok, tots, gt
