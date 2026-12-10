"""Ekstrak halaman, teks, dan gambar dari PDF target.

Output:
  reference/pages.json       -> blok teks + gambar per halaman (koordinat titik PDF)
  reference/page-types.json  -> klasifikasi halaman
  public/ref/*               -> gambar asli (cover, pembatas bab, peta, grafik, logo)
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"
REF = ROOT / "reference"
IMG = ROOT / "public" / "ref"
REF.mkdir(exist_ok=True)
IMG.mkdir(parents=True, exist_ok=True)


def rgb(color: int) -> str:
    return "#%06X" % (color & 0xFFFFFF)


def extract_blocks(page):
    data = page.get_text("dict")
    blocks = []
    for block in data.get("blocks", []):
        if block.get("type") != 0:
            continue
        lines = []
        for line in block.get("lines", []):
            spans = []
            for span in line.get("spans", []):
                if not span.get("text"):
                    continue
                spans.append(
                    {
                        "text": span["text"],
                        "font": span["font"],
                        "size": round(span["size"], 2),
                        "color": rgb(span["color"]),
                        "flags": span["flags"],
                        "bbox": [round(v, 2) for v in span["bbox"]],
                    }
                )
            if spans:
                lines.append(
                    {
                        "bbox": [round(v, 2) for v in line["bbox"]],
                        "spans": spans,
                    }
                )
        if lines:
            blocks.append({"bbox": [round(v, 2) for v in block["bbox"]], "lines": lines})
    return blocks


def extract_images(doc, page):
    out = []
    seen = set()
    for info in page.get_image_info(xrefs=True):
        xref = info.get("xref", 0)
        if not xref:
            continue
        bbox = [round(v, 2) for v in info["bbox"]]
        if bbox[2] - bbox[0] < 2 or bbox[3] - bbox[1] < 2:
            continue
        if xref not in seen:
            seen.add(xref)
            try:
                pix = doc.extract_image(xref)
                ext = pix.get("ext", "png")
                name = f"img-{xref}.{ext}"
                path = IMG / name
                if not path.exists():
                    path.write_bytes(pix["image"])
            except Exception:
                continue
        out.append({"xref": xref, "bbox": bbox, "src": f"/ref/img-{xref}." + _ext(doc, xref)})
    return out


def _ext(doc, xref):
    try:
        return doc.extract_image(xref).get("ext", "png")
    except Exception:
        return "png"


def classify(page_no: int, text: str, images: list) -> dict:
    compact = re.sub(r"\s+", " ", text).strip()
    low = compact.lower()

    if page_no == 1:
        return {"type": "static", "kind": "cover"}

    table_match = re.search(r"(?:Lanjutan Tabel|Continued Table|Tabel|Table)\s*([1-7](?:\.[0-9]+){0,2})", compact)
    if table_match and ("tabel" in low or "table" in low):
        # Halaman tabel selalu memuat judul "Tabel" atau "Lanjutan Tabel".
        id_ = table_match.group(1)
        continuation = "lanjutan tabel" in low or "continued table" in low
        if re.match(r"^[1-7](\.[0-9]+){0,2}$", id_):
            return {"type": "table", "table": id_, "continuation": continuation}

    if "gambar" in low and ("figure" in low or re.search(r"\bgambar\s+\d+", low)):
        return {"type": "figure"}
    if "ulasan" in low and "description" in low:
        return {"type": "static", "kind": "ulasan"}
    if "penjelasan teknis" in low and "technical notes" in low:
        return {"type": "static", "kind": "technical-notes"}
    if "daftar isi" in low and "contents" in low:
        return {"type": "static", "kind": "toc"}
    if "daftar tabel" in low and "list of tables" in low:
        return {"type": "static", "kind": "list-of-tables"}
    if "daftar gambar" in low and "list of figures" in low:
        return {"type": "static", "kind": "list-of-figures"}
    if "kata pengantar" in low and ("preface" in low or "kata pengantar" in low):
        return {"type": "static", "kind": "preface"}
    if "daftar pustaka" in low and "bibliography" in low:
        return {"type": "static", "kind": "bibliography"}
    if re.search(r"\bbab\b", low) and "chapter" in low:
        return {"type": "static", "kind": "chapter-divider"}
    if "tim penyusun" in low and "compilers" in low:
        return {"type": "static", "kind": "compilers"}
    if "kontributor data" in low and "data contributors" in low:
        return {"type": "static", "kind": "contributors"}
    if "daftar singkatan" in low and "abbreviation" in low:
        return {"type": "static", "kind": "abbreviations"}
    if "penjelasan umum" in low and "explanatory notes" in low:
        return {"type": "static", "kind": "explanatory-notes"}
    if "katalog/catalogue" in low and "issn" in low and page_no <= 4:
        return {"type": "static", "kind": "title-page"}

    if len(compact) < 120:
        return {"type": "static", "kind": "blank"}
    return {"type": "static", "kind": "text"}


def main():
    doc = pymupdf.open(PDF)
    pages = []
    types = []
    for i, page in enumerate(doc):
        text = page.get_text()
        blocks = extract_blocks(page)
        images = extract_images(doc, page)
        meta = classify(i + 1, text, images)
        pages.append(
            {
                "page": i + 1,
                "width": round(page.rect.width, 2),
                "height": round(page.rect.height, 2),
                "text": text,
                "blocks": blocks,
                "images": images,
            }
        )
        types.append({"page": i + 1, "text": re.sub(r"\s+", " ", text).strip()[:220], **meta})

    (REF / "pages.json").write_text(json.dumps(pages, ensure_ascii=False), encoding="utf8")
    (REF / "page-types.json").write_text(json.dumps(types, ensure_ascii=False, indent=2), encoding="utf8")

    from collections import Counter

    print("pages:", len(pages), Counter(t["type"] for t in types))
    for t in types:
        if t["type"] == "table":
            print(f'{t["page"]:3} table {t["table"]:5} cont={t["continuation"]}')
        elif t.get("kind") in {
            "cover", "title-page", "chapter-divider", "toc", "list-of-tables",
            "list-of-figures", "technical-notes", "ulasan", "preface", "bibliography",
            "compilers", "contributors", "abbreviations", "explanatory-notes", "blank",
        }:
            print(f'{t["page"]:3} {t["kind"]}')


if __name__ == "__main__":
    main()
