"""Ekstrak geometri tabel per halaman dari PDF target.

Output data/pdf-tables.json:
  {
    "33": {
      "bbox": [x0,y0,x1,y1],
      "cols": [x0,...,xn],
      "rows": [y0,y1,y2,y3,...],   # header top, header bottom, nomor bottom, body rows...
      "title": {"label_x":67.5,"label_top":56.7,"num_x":104.4,"title_x":132.8,"title_top":56.7},
      "section": {"x":42.6,"y":56.6,"text":"2.1 ..."} | null,
      "continued": {"x":42.6,"y":58.0,"text":"Lanjutan Tabel..."} | null
    }
  }
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"
TYPES = ROOT / "reference" / "page-types.json"
PAGES = ROOT / "reference" / "pages.json"
OUT = ROOT / "data" / "pdf-tables.json"


def cluster(values, tol=1.2):
    vals = sorted(values)
    out = []
    for v in vals:
        if not out or v - out[-1] > tol:
            out.append(v)
        else:
            out[-1] = (out[-1] + v) / 2
    return [round(v, 1) for v in out]


def union_width(rects):
    spans = sorted((r.x0, r.x1) for r in rects)
    total = 0.0
    cur0 = cur1 = None
    for a, b in spans:
        if cur0 is None:
            cur0, cur1 = a, b
        elif a <= cur1 + 0.5:
            cur1 = max(cur1, b)
        else:
            total += cur1 - cur0
            cur0, cur1 = a, b
    if cur0 is not None:
        total += cur1 - cur0
    return total


def table_geometry(page):
    rects = []
    for it in page.get_drawings():
        r = it["rect"]
        if not it.get("fill"):
            continue
        if r.y1 < 60 or r.y0 > 545:
            continue
        if r.y1 - r.y0 < 3 or r.x1 - r.x0 < 3:
            continue
        rects.append(r)
    if not rects:
        return None

    x0 = min(r.x0 for r in rects)
    x1 = max(r.x1 for r in rects)
    y0 = min(r.y0 for r in rects)
    y1 = max(r.y1 for r in rects)
    width = x1 - x0
    if width < 100 or y1 - y0 < 40:
        return None

    # kelompokkan per y0 (toleransi 0.4pt)
    groups = []
    for r in sorted(rects, key=lambda r: (r.y0, r.x0)):
        if groups and abs(r.y0 - groups[-1]["y"]) <= 0.45:
            groups[-1]["rects"].append(r)
        else:
            groups.append({"y": r.y0, "rects": [r]})

    bands = []
    for g in groups:
        cover = union_width(g["rects"])
        if cover >= width - 1.6:
            top = min(r.y0 for r in g["rects"])
            bottom = max(r.y1 for r in g["rects"])
            bands.append((top, bottom))

    # gabungkan band yang tumpang tindih
    bands.sort()
    merged = []
    for top, bottom in bands:
        if merged and top < merged[-1][1] - 0.2:
            merged[-1] = (merged[-1][0], max(merged[-1][1], bottom))
        else:
            merged.append((top, bottom))

    if len(merged) < 3:
        return None

    # bbox tabel hanya dari band (hindari kotak catatan/sumber di bawah tabel)
    band_rects = [r for g in groups for r in g["rects"] if any(abs(g["y"] - top) <= 0.6 for top, _ in merged)]
    x0 = min(r.x0 for r in band_rects)
    x1 = max(r.x1 for r in band_rects)
    y0 = merged[0][0]
    y1 = merged[-1][1]
    width = x1 - x0

    # kolom dari semua band (baris body tidak punya colspan)
    xs = []
    for top, bottom in merged:
        for g in groups:
            if abs(g["y"] - top) <= 0.6:
                for r in g["rects"]:
                    if abs(r.y0 - top) <= 0.6 and r.x1 - r.x0 > 2:
                        xs.extend([r.x0, r.x1])
    cols = cluster(xs)
    # buang batas yang terlalu dekat tepi
    if len(cols) < 3:
        return None

    rows = []
    for top, bottom in merged:
        if rows and abs(top - rows[-1]) < 0.6:
            rows[-1] = bottom
        else:
            rows.append(top)
            rows.append(bottom)
    # rows: [top0,bottom0,top1,bottom1,...] -> [top0,bottom0,bottom1,...]
    row_bounds = [merged[0][0]]
    for top, bottom in merged:
        row_bounds.append(bottom)

    text = page.get_text("dict")
    spans = []
    for block in text.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                t = span["text"].strip()
                if t:
                    spans.append({"text": t, "bbox": span["bbox"], "font": span["font"], "size": span["size"]})

    title = None
    label = next((s for s in spans if s["text"] in {"Tabel", "Table"} and s["bbox"][1] < 130), None)
    if label:
        lx, ly = label["bbox"][0], label["bbox"][1]
        words = [
            w
            for w in page.get_text("words")
            if abs(w[1] - ly) < 9 and w[0] > label["bbox"][2] - 1
        ]
        words.sort(key=lambda w: w[0])
        num = words[0] if words and re.fullmatch(r"[1-7](\.\d+)+", words[0][4]) else None
        after = [w for w in words if not num or w[0] > num[2] - 0.5]
        first = after[0] if after else None
        num_x = round(num[0], 1) if num else round(lx + 35, 1)
        title_x = round(first[0], 1) if first else round(num_x + 28, 1)
        title = {
            "label_x": round(lx, 1),
            "label_top": round(ly, 1),
            "num_x": num_x,
            "title_x": title_x,
            "title_top": round(ly, 1),
            "label_size": round(label["size"], 2),
        }

    section = next(
        (
            s
            for s in spans
            if re.match(r"^\d\.\d(\s|$)", s["text"])
            and "Bold" in s["font"]
            and 45 < s["bbox"][1] < 80
            and s["bbox"][0] < 120
        ),
        None,
    )
    continued = next((s for s in spans if "Lanjutan Tabel" in s["text"] or "Continued Table" in s["text"]), None)
    source = next(
        (
            s
            for s in spans
            if ("Sumber" in s["text"] or "Source" in s["text"])
            and s["bbox"][1] > y1 - 2
            and s["bbox"][1] < 545
        ),
        None,
    )

    def mode_size(pred):
        from collections import Counter

        vals = [
            round(s["size"], 2)
            for s in spans
            if 5.5 < s["size"] < 10
            and s["bbox"][0] >= x0 - 2
            and s["bbox"][2] <= x1 + 3
            and pred(s)
        ]
        return Counter(vals).most_common(1)[0][0] if vals else 8.04

    body_from = row_bounds[2] if len(row_bounds) > 2 else y0
    font_size = mode_size(lambda s: s["bbox"][1] >= body_from - 2)
    header_font = mode_size(lambda s: s["bbox"][1] < body_from)

    return {
        "bbox": [round(v, 1) for v in (x0, y0, x1, y1)],
        "cols": cols,
        "rows": [round(v, 1) for v in row_bounds],
        "title": title,
        "section": {"x": round(section["bbox"][0], 1), "y": round(section["bbox"][1], 1), "text": section["text"]}
        if section
        else None,
        "continued": {
            "x": round(continued["bbox"][0], 1),
            "y": round(continued["bbox"][1], 1),
            "text": continued["text"],
        }
        if continued
        else None,
        "source": {
            "x": round(source["bbox"][0], 1),
            "y": round(source["bbox"][1], 1),
        }
        if source
        else None,
        "font_size": font_size,
        "header_font": header_font,
    }


def main():
    doc = pymupdf.open(PDF)
    types = json.loads(TYPES.read_text(encoding="utf8"))
    out = {}
    for item in types:
        if item["type"] != "table":
            continue
        page_no = item["page"]
        geom = table_geometry(doc[page_no - 1])
        if geom is None:
            print(f"WARNING halaman {page_no} tabel {item.get('table')} tidak terdeteksi")
            continue
        out[str(page_no)] = geom
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf8")
    print(f"{len(out)} halaman tabel -> {OUT}")
    for p in ("33", "50", "102"):
        if p in out:
            g = out[p]
            print(p, "bbox", g["bbox"], "cols", g["cols"], "rows", g["rows"][:6], "title", g["title"])


if __name__ == "__main__":
    main()
