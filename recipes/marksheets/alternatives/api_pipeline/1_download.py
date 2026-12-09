"""Step 1 - get every marksheet PDF into  pdfs/<StudentID>_<10th|12th|Diploma>.pdf

MODE A (recommended): Drive API. Uses YOUR Google login, so private form uploads work.
    python 1_download.py --xlsx responses.xlsx --out pdfs

MODE B (no API setup): you manually download the form's upload folder from Drive as a ZIP,
unzip it, then let the script rename/match files to students by the name in the filename.
    python 1_download.py --xlsx responses.xlsx --out pdfs --from-folder unzipped_folder
"""
import argparse
import csv
import io
import re
import shutil
from pathlib import Path

from common import KINDS, file_id, load_students, pdf_path

SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]


def drive_service():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build

    creds = None
    if Path("token.json").exists():
        creds = Credentials.from_authorized_user_file("token.json", SCOPES)
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            creds = InstalledAppFlow.from_client_secrets_file("credentials.json", SCOPES).run_local_server(port=0)
        Path("token.json").write_text(creds.to_json())
    return build("drive", "v3", credentials=creds)


def download_api(students, out):
    from googleapiclient.http import MediaIoBaseDownload

    svc = drive_service()
    log = []
    for s in students:
        for kind in KINDS:
            fid = file_id(s[kind])
            if not fid:
                continue
            dest = pdf_path(out, s["student_id"], kind)
            if dest.exists() and dest.stat().st_size > 0:
                continue
            try:
                req = svc.files().get_media(fileId=fid)
                buf = io.BytesIO()
                dl = MediaIoBaseDownload(buf, req)
                done = False
                while not done:
                    _, done = dl.next_chunk()
                dest.write_bytes(buf.getvalue())
                print(f"OK   {dest.name}")
                log.append((s["student_id"], kind, "ok", ""))
            except Exception as e:  # permission denied, deleted file, etc.
                print(f"FAIL {s['student_id']} {kind}: {e}")
                log.append((s["student_id"], kind, "FAILED", str(e)[:200]))
    return log


def norm(t):
    return re.sub(r"[^a-z0-9]", "", t.lower())


def match_folder(students, out, folder):
    """Forms name uploads like 'Upload 10th marksheet (PDF...) - Student Name.pdf'."""
    files = [p for p in Path(folder).rglob("*.pdf")]
    log = []
    for s in students:
        n = norm(s["name"])
        for kind in KINDS:
            if not s[kind]:
                continue
            hits = [p for p in files
                    if kind.lower() in p.name.lower() and n and n in norm(p.stem)]
            if len(hits) == 1:
                shutil.copy(hits[0], pdf_path(out, s["student_id"], kind))
                log.append((s["student_id"], kind, "ok", hits[0].name))
            else:
                msg = "no match" if not hits else f"{len(hits)} ambiguous matches"
                print(f"CHECK {s['student_id']} {s['name']} {kind}: {msg}")
                log.append((s["student_id"], kind, "FAILED", msg))
    return log


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--xlsx", required=True)
    ap.add_argument("--out", default="pdfs")
    ap.add_argument("--from-folder")
    a = ap.parse_args()
    Path(a.out).mkdir(exist_ok=True)
    students = load_students(a.xlsx)
    log = match_folder(students, a.out, a.from_folder) if a.from_folder else download_api(students, a.out)
    with open("download_log.csv", "w", newline="") as f:
        csv.writer(f).writerows([("student_id", "kind", "status", "detail")] + log)
    bad = sum(1 for r in log if r[2] != "ok")
    print(f"\nDone. {len(log) - bad} ok, {bad} failed (see download_log.csv)")
