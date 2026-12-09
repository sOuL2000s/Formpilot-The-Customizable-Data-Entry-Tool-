"""Subject lists and form layout. These mirror the *data-entry website's* form, not the boards.

Override them without touching code:  --config my_form.json   (see examples/form_config.json)
"""
import json
from pathlib import Path

SUBJECTS_10 = ["Bengali", "English", "Hindi", "Mathematics", "Physical Science",
               "Life Science", "History", "Geography", "IT / AI / Computer"]
SUBJECTS_12 = ["Bengali", "English", "Hindi", "Urdu", "Punjabi", "Physics", "Chemistry",
               "Mathematics", "Biological Science", "Statistics", "Computer Science",
               "Business Studies", "Accountancy", "Financial Management",
               "Artificial Intelligence", "Entrepreneurship", "Economics", "Commerce",
               "Education", "Political Science", "Philosophy", "History", "Geography",
               "Environmental Science/Studies", "Sanskrit", "Psychology"]
N_OTHER = 3          # "Other 1..3" rows on the form
KINDS = ["10th", "12th", "Diploma"]

BOARD_LABELS = {
    "WBBSE": "WBBSE", "WBCHSE": "WBCHSE", "CBSE": "CBSE", "CISCE": "CISCE (ICSE/ISC)",
    "BSEB": "Bihar Board (BSEB)", "JAC": "Jharkhand (JAC)", "NIOS": "NIOS",
    "DIPL": "WBSCTVESD Diploma", "DEGREE": "University B.Sc (NOT diploma)",
    "NONE": "-", "WRONG": "-",
}


def load_config(path=None):
    """Return (subjects_10, subjects_12). With no path, the defaults above."""
    if not path:
        return list(SUBJECTS_10), list(SUBJECTS_12)
    cfg = json.loads(Path(path).read_text(encoding="utf-8"))
    return cfg.get("subjects_10", SUBJECTS_10), cfg.get("subjects_12", SUBJECTS_12)
