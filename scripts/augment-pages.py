"""Tambahkan info pill footer, latar penuh, dan header/footer chrome."""
from __future__ import annotations

import json
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / "reference" / "pages.json"
PDF = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"

doc = pymupdf.open(PDF)
pages = json.loads(PAGES.read_text(encoding="utf8"))

for item in pages:
    page = doc[item["page"] - 1]
    pill = None
    for it in page.get_drawings():
        r = it["rect"]
        if it.get("fill") and r.y0 > 545 and r.y1 - r.y0 > 12 and r.x1 - r.x0 > 30:
            pill = [round(r.x0, 1), round(r.y0, 1), round(r.x1, 1), round(r.y1, 1)]
            break
    item["pill"] = pill
    item["fullPageImage"] = any(
        (img["bbox"][2] - img["bbox"][0]) > item["width"] * 0.9
        and (img["bbox"][3] - img["bbox"][1]) > item["height"] * 0.9
        for img in item["images"]
    )

PAGES.write_text(json.dumps(pages, ensure_ascii=False), encoding="utf8")
print("pages:", len(pages), "pill:", sum(1 for p in pages if p["pill"]), "fullPage:", sum(1 for p in pages if p["fullPageImage"]))
