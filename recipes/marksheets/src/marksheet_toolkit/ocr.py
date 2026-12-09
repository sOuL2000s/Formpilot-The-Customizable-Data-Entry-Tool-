"""Turn marksheet PDFs into text/images so they can be read (by you or by an AI that can see images).

Needs the command-line tools: pdftotext, pdftoppm (poppler) and tesseract.
  text PDFs   -> pdftotext -layout
  scanned PDFs-> pdftoppm 200 dpi PNG -> tesseract --psm 6 (after auto-rotating with tesseract OSD)
Also writes small JPEG previews (default 1100 px wide) that are cheap to look at.
"""
import re
import subprocess
from pathlib import Path


def _run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def pdf_text(pdf):
    return _run(["pdftotext", "-layout", str(pdf), "-"]).stdout


def render_pages(pdf, out_prefix, dpi=200):
    """Render pages to <out_prefix>-N.png; returns the sorted list of image paths."""
    out_prefix = Path(out_prefix)
    out_prefix.parent.mkdir(parents=True, exist_ok=True)
    _run(["pdftoppm", "-r", str(dpi), "-png", str(pdf), str(out_prefix)])
    return sorted(out_prefix.parent.glob(out_prefix.name + "*.png"))


def _autorotate(img):
    osd = _run(["tesseract", str(img), "-", "--psm", "0"]).stdout
    m = re.search(r"Rotate:\s*(\d+)", osd)
    rot = int(m.group(1)) if m else 0
    if not rot:
        return img
    from PIL import Image
    dst = img.with_name(img.stem + "_rot.png")
    Image.open(img).rotate(-rot, expand=True).save(dst)
    return dst


def ocr_pdf(pdf, key, out_dir, min_text=300, dpi=200):
    """Write <out_dir>/text/<key>.txt and <out_dir>/img/<key>-N.png. Returns the text."""
    out_dir = Path(out_dir)
    (out_dir / "text").mkdir(parents=True, exist_ok=True)
    txt_file = out_dir / "text" / f"{key}.txt"
    imgs = render_pages(pdf, out_dir / "img" / key, dpi)
    embedded = pdf_text(pdf)
    if len(embedded) > min_text:
        text = embedded + "\n[pdftext]\n"
    else:
        text = ""
        for im in imgs:
            text += _run(["tesseract", str(_autorotate(im)), "-", "--psm", "6"]).stdout + "\n-----PAGE-----\n"
    txt_file.write_text(text, encoding="utf-8")
    return text


def previews(out_dir, width=1100, quality=70):
    """Make small JPEGs of every rendered page in <out_dir>/img -> <out_dir>/preview."""
    from PIL import Image
    src, dst = Path(out_dir) / "img", Path(out_dir) / "preview"
    dst.mkdir(parents=True, exist_ok=True)
    n = 0
    for p in sorted(src.glob("*.png")):
        if p.stem.endswith("_rot"):
            continue
        im = Image.open(p).convert("RGB")
        if im.width > width:
            im = im.resize((width, int(im.height * width / im.width)))
        im.save(dst / (p.stem + ".jpg"), quality=quality)
        n += 1
    return n


def run_all(mapping, out_dir, dpi=200):
    """OCR every file in a match_files() mapping. Keys become <ID>_<kind> file stems."""
    done = 0
    for key, path in mapping.items():
        sid, kind = key.split("|")
        stem = re.sub(r"[^\w-]", "_", sid) + "_" + kind
        if (Path(out_dir) / "text" / f"{stem}.txt").exists():
            continue
        ocr_pdf(path, stem, out_dir, dpi=dpi)
        done += 1
    return done
