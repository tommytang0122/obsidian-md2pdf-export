#!/usr/bin/env python3
# Add a PDF outline (bookmarks) to 資料治理.pdf.
# Each note's start page is located by the invisible @@NM{i}@@ marker emitted by build.js.
import json, re, sys, os
from pypdf import PdfReader, PdfWriter

HERE = os.path.dirname(os.path.abspath(__file__))
PDF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out.pdf")
ORDER = json.load(open(os.path.join(HERE, "order.json"), encoding="utf-8"))

reader = PdfReader(PDF)
# despaced text per page (Chrome can scatter whitespace between glyphs)
pages_text = []
for pg in reader.pages:
    try:
        t = pg.extract_text() or ""
    except Exception:
        t = ""
    pages_text.append(re.sub(r"\s+", "", t))

# locate each note's first page via its marker
note_page = {}
for entry in ORDER:
    tok = f"@@NM{entry['i']}@@"
    for pno, txt in enumerate(pages_text):
        if tok in txt:
            note_page[entry["i"]] = pno
            break

writer = PdfWriter()
writer.append(reader)

writer.add_outline_item("目錄", 0)
missing = []
for entry in ORDER:
    pno = note_page.get(entry["i"])
    if pno is None:
        missing.append(entry["name"]); continue
    writer.add_outline_item(entry["name"], pno)

with open(PDF, "wb") as f:
    writer.write(f)

print(f"bookmarks added: {len(note_page)}/{len(ORDER)} notes, pages={len(reader.pages)}")
if missing:
    print("WARN unmatched:", " | ".join(missing), file=sys.stderr)
