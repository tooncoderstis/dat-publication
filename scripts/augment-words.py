"""Tambahkan posisi kata (bukan baris) agar spasi justify identik dengan PDF."""
from __future__ import annotations

import json
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"
PAGES = ROOT / "reference" / "pages.json"

doc = pymupdf.open(PDF)
pages = json.loads(PAGES.read_text(encoding="utf8"))


def overlap(a, b):
    x0 = max(a[0], b[0])
    y0 = max(a[1], b[1])
    x1 = min(a[2], b[2])
    y1 = min(a[3], b[3])
    return max(0.0, x1 - x0) * max(0.0, y1 - y0)


for item in pages:
    if item.get("raster"):
        item["words"] = []
        continue
    spans = [
        s
        for b in item["blocks"]
        for l in b["lines"]
        for s in l["spans"]
        if s["text"].strip()
    ]
    words = []
    for w in doc[item["page"] - 1].get_text("words"):
        x0, y0, x1, y1, text = w[0], w[1], w[2], w[3], w[4]
        text = text.strip()
        if not text or "[Type here]" in text:
            continue
        center = ((x0 + x1) / 2, (y0 + y1) / 2)
        best = None
        best_area = 0.0
        for s in spans:
            bx = s["bbox"]
            if bx[0] - 1 <= center[0] <= bx[2] + 1 and bx[1] - 1 <= center[1] <= bx[3] + 1:
                area = overlap([x0, y0, x1, y1], bx)
                if area > best_area:
                    best_area = area
                    best = s
        src = best or {"font": "Calibri", "size": 9, "color": "#000000"}
        words.append(
            {
                "text": text,
                "bbox": [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)],
                "font": src["font"],
                "size": round(src["size"], 2),
                "color": src["color"],
            }
        )
    item["words"] = words

PAGES.write_text(json.dumps(pages, ensure_ascii=False), encoding="utf8")
print("words total:", sum(len(p["words"]) for p in pages))
