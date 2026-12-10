"""Rasterisasi halaman figure (grafik vektor) agar identik dengan PDF target."""
from __future__ import annotations

import json
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"
PAGES = ROOT / "reference" / "pages.json"
TYPES = ROOT / "reference" / "page-types.json"
IMG = ROOT / "public" / "ref"

doc = pymupdf.open(PDF)
pages = json.loads(PAGES.read_text(encoding="utf8"))
types = {t["page"]: t for t in json.loads(TYPES.read_text(encoding="utf8"))}

for item in pages:
    item["raster"] = None
    if types[item["page"]]["type"] == "table":
        continue
    page = doc[item["page"] - 1]
    area = 0.0
    for it in page.get_drawings():
        fill = it.get("fill")
        if not fill or fill == (1, 1, 1) or fill == (0, 0, 0):
            continue
        r = it["rect"]
        area += r.width * r.height
    if area <= 3000 and not item.get("fullPageImage"):
        continue
    out = IMG / f"page-{item['page']}.png"
    if not out.exists():
        page.get_pixmap(dpi=200).save(out)
    item["raster"] = f"/ref/page-{item['page']}.png"

PAGES.write_text(json.dumps(pages, ensure_ascii=False), encoding="utf8")
print("raster:", [p["page"] for p in pages if p["raster"]])
