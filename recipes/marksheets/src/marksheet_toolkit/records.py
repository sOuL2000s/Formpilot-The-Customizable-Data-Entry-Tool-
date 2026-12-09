"""The records file: one line per (student, document) with the marks read from a marksheet.

    KEY|kind|BOARD|Subject:FM:OM,Subject:FM:OM,...|T=obtained/full|P=percentage|note=free text

See docs/RECORDS_FORMAT.md. Lines for unusable files have no subject list (BOARD = NONE / WRONG).
"""
import json
import re
from pathlib import Path

from .common import norm_id

UNUSABLE_BOARDS = ("NONE", "WRONG")


def load_swaps(path):
    """{'IDA': 'IDB', 'IDB': 'IDA'}: two students whose uploads were mixed up."""
    if not path or not Path(path).exists():
        return {}
    return {norm_id(k).upper(): norm_id(v).upper() for k, v in json.loads(Path(path).read_text()).items()}


def parse_line(line):
    p = line.rstrip("\n").split("|")
    ti = next(i for i, x in enumerate(p) if x.startswith("T="))      # T= and P= locate the tail
    return {
        "sid": norm_id(p[0]).upper(), "kind": p[1], "board": p[2],
        "subj": "|".join(p[3:ti]).strip(),
        "T": p[ti][2:], "P": p[ti + 1][2:] if ti + 1 < len(p) else "",
        "note": "|".join(p[ti + 2:])[5:] if ti + 2 < len(p) else "",
    }


def load_records(path, swaps=None):
    """Return {(STUDENT_ID_UPPER, kind): record}. If two students uploaded each other's files,
    `swaps` moves the records to the right owner and says so in the note."""
    swaps = swaps or {}
    recs = {}
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        d = parse_line(line)
        key_sid, kind = d["sid"], d["kind"]
        if key_sid in swaps and kind in ("10th", "12th"):
            d["note"] = re.sub(r"FILE BELONGS TO [^.]*?\(swap\)\.?\s*", "", d["note"]).strip()
            d["note"] = "FILE WAS UPLOADED UNDER THE OTHER STUDENT'S ID (swapped back here). " + d["note"]
            d["swapped"] = True
            key_sid = swaps[key_sid]
        recs[(key_sid, kind)] = d
    return recs


def parse_subjects(rec, subjects):
    """-> (marks_obtained {form_subject: value}, others [(name, value)], extras [names not on the form])."""
    om, others, extra = {}, [], []
    s = rec["subj"]
    if not s or s in ("FILE", "GRADES ONLY") or ":" not in s:
        return om, others, extra
    for tok in s.split(","):
        parts = tok.split(":")
        if parts[0] == "Other":
            others.append((parts[1], float(parts[-1]) if parts[-1] else None))
            continue
        name = parts[0].replace(" (First Language)", "")
        val = float(parts[-1]) if parts[-1] != "" else None
        if name in subjects:
            om[name] = val
        else:
            others.append((name, val))
            extra.append(name)
    return om, others, extra


def totals(rec):
    """'401/500' -> (401.0, 500.0); anything else -> (None, None)."""
    t = rec["T"]
    if "/" in t:
        a, b = t.split("/")
        return float(a), float(b)
    return None, None


def classify(rec, kind):
    """-> None (fine) or (priority, message).  High = cannot be entered as uploaded,
    Medium = check against the original, Info = limitation of the form/document."""
    if rec is None:
        return None
    n, b = rec["note"], rec["board"]
    if b in UNUSABLE_BOARDS:
        return ("High", n)
    if kind != "Diploma" and not rec["T"]:
        return ("High", n)
    if b == "DEGREE":
        return ("High", n)
    if kind == "Diploma" and not rec["T"]:
        return ("Info", n)
    if rec.get("swapped"):
        return ("Medium", n)
    if re.search(r"check name|- check|BLURRY|blurry|RT \(|different|Name on sheet", n):
        return ("Medium", n)
    return None


def is_unusable(rec, kind):
    """True when nothing should be auto-filled for this document."""
    if rec is None or rec["board"] in UNUSABLE_BOARDS or rec["board"] == "DEGREE":
        return True
    if rec["subj"] == "GRADES ONLY":
        return True
    return kind != "Diploma" and not totals(rec)[0]


def lint(path, subjects10, subjects12):
    """Cheap format check for a records file. Returns a list of problem strings."""
    problems = []
    for n, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        try:
            d = parse_line(line)
        except StopIteration:
            problems.append(f"line {n}: no 'T=' field"); continue
        if d["kind"] not in ("10th", "12th", "Diploma"):
            problems.append(f"line {n}: kind '{d['kind']}' is not 10th/12th/Diploma")
        if d["kind"] in ("10th", "12th") and d["board"] not in UNUSABLE_BOARDS and ":" in d["subj"]:
            allowed = subjects10 if d["kind"] == "10th" else subjects12
            for tok in d["subj"].split(","):
                parts = tok.split(":")
                if len(parts) < 3:
                    problems.append(f"line {n}: bad subject token '{tok}'")
                elif parts[0] != "Other" and parts[0].replace(" (First Language)", "") not in allowed:
                    problems.append(f"line {n}: '{parts[0]}' is not a form subject, will be moved to Other")
        t = d["T"]
        if t and not re.fullmatch(r"\d+(\.\d+)?/\d+(\.\d+)?", t):
            problems.append(f"line {n}: T= should look like 401/500, got '{t}'")
    return problems
