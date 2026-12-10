"""Bandingkan PDF hasil ekspor dengan PDF target halaman per halaman."""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"
EXPORT = ROOT / "dist" / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"


def main() -> int:
    if not EXPORT.exists():
        print(f"Belum ada {EXPORT}. Jalankan `npm run export` dulu.")
        return 1
    src = pymupdf.open(TARGET)
    out = pymupdf.open(EXPORT)
    print(f"halaman target {src.page_count}, hasil {out.page_count}")
    if src.page_count != out.page_count:
        print("JUMLAH HALAMAN TIDAK SAMA")
        return 1
    rows = []
    for i in range(src.page_count):
        pa = src[i].get_pixmap(dpi=100)
        pb = out[i].get_pixmap(dpi=100)
        a = np.asarray(Image.frombytes("RGB", [pa.width, pa.height], pa.samples))
        b = np.asarray(Image.frombytes("RGB", [pb.width, pb.height], pb.samples))
        if a.shape != b.shape:
            b = np.asarray(Image.fromarray(b).resize((a.shape[1], a.shape[0])))
        diff = float(np.abs(a.astype(np.int16) - b.astype(np.int16)).mean())
        rows.append((i + 1, round(diff, 2)))
    rows.sort(key=lambda r: -r[1])
    print("halaman dengan selisih terbesar:", rows[:15])
    print("rata-rata selisih:", round(sum(r[1] for r in rows) / len(rows), 2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
