"""Gabungkan beberapa PDF hasil ekspor per rentang menjadi satu PDF."""
from __future__ import annotations

import sys
from pathlib import Path

import pymupdf


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: merge-pdf.py <output.pdf> <input1.pdf> [input2.pdf ...]")
        return 2
    output = Path(sys.argv[1])
    inputs = [Path(arg) for arg in sys.argv[2:]]
    for path in inputs:
        if not path.exists():
            print(f"File tidak ditemukan: {path}")
            return 1

    merged = pymupdf.open()
    for path in inputs:
        with pymupdf.open(path) as document:
            merged.insert_pdf(document)
    output.parent.mkdir(parents=True, exist_ok=True)
    merged.save(output)
    print(f"digabung {len(inputs)} file -> {output} ({merged.page_count} halaman)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
