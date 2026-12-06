#!/usr/bin/env python3
"""
Obtiko - make_covers.py
يولّد صور أغلفة (JPG صغيرة) لكل كتب المكتبة + ملف library-covers.js.

الاستعمال (من داخل مجلد مستودع obtiko-files الذي فيه ملفات PDF):

    pip install pymupdf
    python make_covers.py --books "C:/path/to/Obtiko/library-books.js"

النتيجة:
    ./covers/*.jpg          <- ارفعها إلى مستودع obtiko-files (commit + push)
    ./library-covers.js     <- انسخه إلى مستودع الموقع Obtiko بجانب library.js

خيارات:
    --pdfs  مجلد ملفات PDF (الافتراضي: المجلد الحالي)
    --out   مجلد الصور (الافتراضي: covers)
    --width عرض الغلاف بالبكسل (الافتراضي 360)
    --force إعادة توليد الصور الموجودة
"""
import argparse
import json
import re
import sys
from pathlib import Path

try:
    import fitz  # PyMuPDF
except ImportError:
    sys.exit("ثبّت المكتبة أولًا:  pip install pymupdf")


def parse_books(js_text):
    m = re.search(r'FILES_BASE\s*=\s*"([^"]+)"', js_text)
    if not m:
        sys.exit("لم أجد FILES_BASE داخل library-books.js")
    base = m.group(1)
    books = []
    for blk in re.finditer(r'\{[^{}]*?pdf:\s*FILES_BASE\s*\+\s*"([^"]+)"[^{}]*?\}', js_text, re.S):
        text = blk.group(0)
        cp = re.search(r'coverPage:\s*(\d+)', text)
        has_img = re.search(r'^\s*coverImage:', text, re.M) is not None
        books.append({
            "pdf": blk.group(1),
            "page": int(cp.group(1)) if cp else 1,
            "has_image": has_img,
        })
    return base, books


def slug(name):
    stem = Path(name).stem
    s = re.sub(r"[^A-Za-z0-9]+", "-", stem).strip("-").lower()
    return s or "cover"


def render(pdf_path, page_no, width, dest):
    doc = fitz.open(pdf_path)
    try:
        page = doc[min(max(page_no, 1), len(doc)) - 1]
        zoom = width / page.rect.width
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
        try:
            data = pix.tobytes("jpeg", jpg_quality=72)
        except TypeError:
            data = pix.tobytes("jpeg")
        dest.write_bytes(data)
    finally:
        doc.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--books", required=True, help="مسار library-books.js")
    ap.add_argument("--pdfs", default=".")
    ap.add_argument("--out", default="covers")
    ap.add_argument("--width", type=int, default=360)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    base, books = parse_books(Path(args.books).read_text(encoding="utf-8"))
    pdf_dir, out_dir = Path(args.pdfs), Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    mapping, used = {}, set()
    for b in books:
        if b["has_image"]:
            print(f"- تخطي (له coverImage يدوي): {b['pdf']}")
            continue
        src = pdf_dir / b["pdf"]
        if not src.exists():
            print(f"! الملف غير موجود: {src}")
            continue
        name = slug(b["pdf"])
        while name in used:
            name += "-2"
        used.add(name)
        dest = out_dir / f"{name}.jpg"
        if args.force or not dest.exists():
            try:
                render(src, b["page"], args.width, dest)
                print(f"+ {b['pdf']}  ->  {dest}  ({dest.stat().st_size // 1024}KB)")
            except Exception as e:
                print(f"! فشل {b['pdf']}: {e}")
                continue
        else:
            print(f"= موجود: {dest}")
        mapping[b["pdf"]] = f"{base}{out_dir.name}/{dest.name}"

    js = ("/* Obtiko - library-covers.js (مُولَّد تلقائيًا بواسطة make_covers.py) */\n"
          "var LIBRARY_COVERS = " + json.dumps(mapping, ensure_ascii=False, indent=2) + ";\n")
    Path("library-covers.js").write_text(js, encoding="utf-8")
    print(f"\nتم. {len(mapping)} غلاف. انسخ library-covers.js إلى مستودع الموقع، "
          f"وارفع مجلد {out_dir}/ إلى obtiko-files.")


if __name__ == "__main__":
    main()
