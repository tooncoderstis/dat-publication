"""Susun manifest 144 halaman: halaman tabel vs halaman statis."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
types = json.loads((ROOT / "reference/page-types.json").read_text(encoding="utf8"))
layout = json.loads((ROOT / "data/table-layout.json").read_text(encoding="utf8"))
php = json.loads((ROOT / "data/php-extract.json").read_text(encoding="utf8"))

CHAPTERS = [
    (27, 36, "GEOGRAFI", "GEOGRAPHY"),
    (37, 52, "PEMERINTAHAN", "GOVERNMENT"),
    (53, 64, "PENDUDUK", "POPULATION"),
    (65, 90, "SOSIAL DAN KESEJAHTERAAN RAKYAT", "SOCIAL AND WELFARE"),
    (91, 116, "PERTANIAN", "AGRICULTURE"),
    (117, 130, "PARIWISATA, TRANSPORTASI, DAN KOMUNIKASI", "TOURISM, TRANSPORTATION, AND COMMUNICATION"),
    (131, 140, "PERBANKAN, KOPERASI, DAN PERDAGANGAN", "BANKING, COOPERATIVE, AND TRADE"),
    (141, 144, "DAFTAR PUSTAKA", "BIBLIOGRAPHY"),
]

SECTIONS = {
    44: "2.1  WILAYAH ADMINISTRATIF/ADMINISTRATIVE AREA",
    49: "2.2  SUMBER DAYA MANUSIA/HUMAN RESOURCES",
    71: "4.1  PENDIDIKAN/EDUCATION",
    79: "4.2  KESEHATAN/HEALTH",
    84: "4.3  PERUMAHAN DAN LINGKUNGAN/HOUSING AND ENVIRONMENT",
    88: "4.4  SOSIAL LAINNYA/RELIGION AND OTHER SOCIAL AFFAIRS",
    125: "6.1  PARIWISATA/TOURISM",
    126: "6.2  TRANSPORTASI/TRANSPORTATION",
    127: "6.3  KOMUNIKASI/COMMUNICATION",
}


def chapter_for(page):
    for start, end, id_, en in CHAPTERS:
        if start <= page <= end:
            return id_, en
    return None, None


pages = []
part_counter = {}
for item in types:
    page = item["page"]
    if item["type"] != "table":
        pages.append({"pdf": page, "type": "static"})
        continue

    tid = item["table"]
    if tid not in php["tables"]:
        raise SystemExit(f"Tabel {tid} di halaman {page} tidak ada di data PHP")
    part = part_counter.get(tid, 0)
    part_counter[tid] = part + 1
    spec = layout.get(tid, {"parts": [{"rows": [0, php["tables"][tid]["row_count"]]}]})
    if part >= len(spec["parts"]):
        raise SystemExit(f"Tabel {tid} halaman {page}: part {part} melebihi layout")
    chapter_id, chapter_en = chapter_for(page)
    printed = page - 26
    pages.append(
        {
            "pdf": page,
            "type": "table",
            "table": tid,
            "part": part,
            "printed": printed,
            "chapter": chapter_id,
            "chapter_en": chapter_en,
            "section": SECTIONS.get(page),
            "section_heading": SECTIONS.get(page),
            "parity": "odd" if printed % 2 else "even",
            "continuation": part > 0,
        }
    )

manifest = {
    "kecamatan": "Taba Penanjung",
    "id_kecamatan": "1709030",
    "tahun": 2025,
    "edisi": 2026,
    "pages": pages,
}
(ROOT / "data/manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf8")

# validasi jumlah part
for tid, spec in layout.items():
    n = part_counter.get(tid, 0)
    if n != len(spec["parts"]):
        print(f"WARNING {tid}: halaman tabel {n}, part layout {len(spec['parts'])}")

print(f"manifest: {len(pages)} halaman, {sum(1 for p in pages if p['type']=='table')} tabel, {sum(1 for p in pages if p['type']=='static')} statis")
print("tabel:", ", ".join(f"{k}={v}" for k, v in part_counter.items()))
