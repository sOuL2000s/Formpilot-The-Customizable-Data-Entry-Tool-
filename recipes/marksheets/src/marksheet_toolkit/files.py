"""Match downloaded Google-Forms upload files to students, and rename them to <ID>_<Name>_<kind>.pdf.

Google Forms names every uploaded file "<original name> - <Respondent name>.<ext>" and puts each
upload question in its own folder, e.g. "Upload 10th marksheet (PDF, size _1MB) (File responses)/".
"""
import json
import re
import shutil
import zipfile
from pathlib import Path

from .common import safe_id, safe_name
from .records import classify, load_records, load_swaps

_alnum = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())


def _kind_of_folder(name):
    n = name.lower()
    for k in ("10th", "12th", "diploma"):
        if k in n:
            return {"10th": "10th", "12th": "12th", "diploma": "Diploma"}[k]
    return None


def match_files(students, root):
    """-> (mapping {'ID|kind': path}, unmatched_students, unmatched_files)."""
    root = Path(root)
    files = {"10th": [], "12th": [], "Diploma": []}
    for p in root.rglob("*"):
        if p.is_file():
            k = _kind_of_folder(p.parent.name)
            if k:
                files[k].append(p)
    mapping, unmatched_students, used = {}, [], set()
    for k, flist in files.items():
        for s in students:
            if not s[k]:
                continue
            n = _alnum(s["name"])
            hits = [p for p in flist if _alnum(p.stem.split(" - ")[-1]) == n]
            if len(hits) != 1:
                hits = [p for p in flist if n and _alnum(p.stem).endswith(n)]
            if len(hits) == 1:
                mapping[f"{s['student_id']}|{k}"] = str(hits[0]); used.add(hits[0])
            else:
                unmatched_students.append((s["student_id"], s["name"], k, len(hits)))
    unmatched_files = [str(p) for fl in files.values() for p in fl if p not in used]
    return mapping, unmatched_students, unmatched_files


def rename_files(mapping, students, records_path, swaps_path, out_dir, make_zip=True):
    """Copy every file to out_dir as <ID>_<Name>_<kind>.pdf (CHECK_ prefix when the file has a High problem).
    Applies swaps so each file ends up under its real owner."""
    swaps = load_swaps(swaps_path)
    recs = load_records(records_path, swaps) if records_path and Path(records_path).exists() else {}
    names = {s["student_id"].upper(): s["name"] for s in students}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    written = []
    for key, src in sorted(mapping.items()):
        sid, kind = key.split("|")
        owner = swaps.get(sid.upper(), sid.upper()) if kind in ("10th", "12th") else sid.upper()
        cl = classify(recs.get((owner, kind)), kind)
        prefix = "CHECK_" if cl and cl[0] == "High" else ""
        name = f"{prefix}{safe_id(owner)}_{safe_name(names.get(owner, 'UNKNOWN'))}_{kind}{Path(src).suffix.lower() or '.pdf'}"
        shutil.copy2(src, out / name)
        written.append(name)
    if make_zip:
        with zipfile.ZipFile(str(out) + ".zip", "w", zipfile.ZIP_DEFLATED) as z:
            for n in written:
                z.write(out / n, n)
    return written
