"""Regenerate the synthetic demo dataset in this folder (no real student data).  python examples/make_demo_data.py"""
import json
from pathlib import Path

import openpyxl

HERE = Path(__file__).parent
rows = [
    ("DEMO/2026/0001", "Asha Demo", 111001, "1st", "u1", "u2", None),
    ("DEMO/2026/0002", "Biren Sample", 111002, "1st", "u3", "u4", "u5"),
    ("DEMO/2026/0003", "Chitra Example", 111003, "1st", "u6", "u7", None),
    ("DEMO/2025/0004", "Dev Mixup", 111004, "2nd", "u8", "u9", None),
    ("DEMO/2025/0005", "Esha Mixup", 111005, "2nd", "u10", "u11", None),
]
wb = openpyxl.Workbook(); ws = wb.active
ws.append(["Timestamp", "Student ID", "Name", "University Roll No.", "Year of Study",
           "Upload 10th marksheet", "Upload 12th marksheet", "Upload Diploma marksheet"])
for r in rows:
    ws.append(["2026-01-01", *r])
wb.save(HERE / "demo_responses.xlsx")

records = """# KEY|kind|BOARD|Subject:FM:OM,...|T=obtained/full|P=percentage|note=free text
DEMO/2026/0001|10th|WBBSE|Bengali:100:85,English:100:70,Mathematics:100:90,Physical Science:100:80,Life Science:100:75,History:100:88,Geography:100:92|T=580/700|P=|note=
DEMO/2026/0001|12th|WBCHSE|Bengali:100:80,English:100:75,Physics:100:70,Chemistry:100:72,Mathematics:100:60,Computer Science:100:90|T=387/500|P=|note=Printed grand total = best 5 (Mathematics 60 excluded)
DEMO/2026/0002|10th|CBSE|English:100:80,Bengali:100:78,Mathematics:100:88,Other:Science:100:84,Other:Social Science:100:90|T=420/500|P=|note=CBSE: no total printed; computed from 5 main subjects. Science is a combined mark, entered under Other
DEMO/2026/0002|12th|CBSE|English:100:79,Physics:100:81,Chemistry:100:77,Mathematics:100:90,Computer Science:100:95|T=422/500|P=|note=CBSE 12th: English + best 4
DEMO/2026/0002|Diploma|DIPL|T=|P=74.9|note=Total obtained NOT printed. Overall % printed: 74.9
DEMO/2026/0003|10th|CISCE|English:100:,History:100:,Mathematics:100:|T=|P=|note=GRADES ONLY - certificate shows grades, no marks
DEMO/2026/0003|12th|WRONG|FILE|T=|P=|note=Uploaded file is the Class X marksheet again. Ask student to resubmit
DEMO/2025/0004|10th|WBBSE|Bengali:100:70,English:100:65,Mathematics:100:72,Physical Science:100:68,Life Science:100:71,History:100:80,Geography:100:76|T=502/700|P=|note=FILE BELONGS TO DEMO/2025/0005 (swap).
DEMO/2025/0005|10th|WBBSE|Bengali:100:91,English:100:84,Mathematics:100:95,Physical Science:100:90,Life Science:100:88,History:100:93,Geography:100:89|T=630/700|P=|note=FILE BELONGS TO DEMO/2025/0004 (swap).
"""
(HERE / "demo_records.txt").write_text(records, encoding="utf-8")
(HERE / "demo_swaps.json").write_text(json.dumps({"DEMO/2025/0004": "DEMO/2025/0005", "DEMO/2025/0005": "DEMO/2025/0004"}, indent=1))
(HERE / "form_config.json").write_text(json.dumps({
    "_comment": "Optional. Copy the subject names EXACTLY as the data-entry form shows them.",
    "subjects_10": ["Bengali", "English", "Hindi", "Mathematics", "Physical Science", "Life Science", "History", "Geography", "IT / AI / Computer"],
    "subjects_12": ["Bengali", "English", "Hindi", "Urdu", "Punjabi", "Physics", "Chemistry", "Mathematics", "Biological Science", "Statistics", "Computer Science", "Business Studies", "Accountancy", "Financial Management", "Artificial Intelligence", "Entrepreneurship", "Economics", "Commerce", "Education", "Political Science", "Philosophy", "History", "Geography", "Environmental Science/Studies", "Sanskrit", "Psychology"]}, indent=1))
print("demo data written")
