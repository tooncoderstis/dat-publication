"""Gate paritas renderer DB terhadap deck baseline dan PDF target.

Keluar dengan kode 1 bila ada halaman yang melewati ambang selisih atau
struktur halaman tidak cocok.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DPI = 100


def render(path: Path):
    document = pymupdf.open(path)
    pages = []
    for page in document:
        pixmap = page.get_pixmap(dpi=DPI)
        image = Image.frombytes("RGB", [pixmap.width, pixmap.height], pixmap.samples)
        pages.append(np.asarray(image))
    return pages


def diff_score(a: np.ndarray, b: np.ndarray) -> float:
    if a.shape != b.shape:
        b = np.asarray(Image.fromarray(b).resize((a.shape[1], a.shape[0])))
    return float(np.abs(a.astype(np.int16) - b.astype(np.int16)).mean())


def ink_ratio(array: np.ndarray) -> float:
    return float((array.min(axis=2) < 245).mean())


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", default=str(ROOT / "dist/parity/baseline.pdf"))
    parser.add_argument("--candidate", default=str(ROOT / "dist/parity/candidate.pdf"))
    parser.add_argument("--target", default=str(ROOT / "kecamatan-taba-penanjung-dalam-angka-2026.pdf"))
    parser.add_argument("--report", default=str(ROOT / "dist/parity/report.json"))
    parser.add_argument("--max-page", type=float, default=3.0)
    parser.add_argument("--max-mean", type=float, default=1.0)
    parser.add_argument("--target-tolerance", type=float, default=0.5)
    args = parser.parse_args()

    baseline_path = Path(args.baseline)
    candidate_path = Path(args.candidate)
    for path in (baseline_path, candidate_path):
        if not path.exists():
            print(f"File tidak ditemukan: {path}")
            return 1

    baseline_pages = render(baseline_path)
    candidate_pages = render(candidate_path)
    failures: list[str] = []

    if len(baseline_pages) != len(candidate_pages):
        failures.append(
            f"jumlah halaman berbeda: baseline {len(baseline_pages)}, kandidat {len(candidate_pages)}"
        )

    rows = []
    for index in range(min(len(baseline_pages), len(candidate_pages))):
        score = diff_score(baseline_pages[index], candidate_pages[index])
        base_ink = ink_ratio(baseline_pages[index])
        cand_ink = ink_ratio(candidate_pages[index])
        blank_regression = base_ink > 0.01 and cand_ink < base_ink * 0.2
        rows.append(
            {
                "page": index + 1,
                "diff": round(score, 3),
                "baseline_ink": round(base_ink, 4),
                "candidate_ink": round(cand_ink, 4),
                "blank_regression": bool(blank_regression),
            }
        )
        if score > args.max_page:
            failures.append(f"halaman {index + 1}: selisih {score:.2f} > {args.max_page}")
        if blank_regression:
            failures.append(
                f"halaman {index + 1}: kandidat nyaris kosong padahal baseline berisi (ink {cand_ink:.3f} vs {base_ink:.3f})"
            )

    mean_diff = round(float(np.mean([row["diff"] for row in rows])) if rows else 0.0, 3)
    if mean_diff > args.max_mean:
        failures.append(f"rata-rata selisih {mean_diff} > {args.max_mean}")

    target_checks = []
    target_path = Path(args.target)
    if target_path.exists() and len(baseline_pages) == len(candidate_pages):
        target_pages = render(target_path)
        if len(target_pages) == len(candidate_pages):
            for index in range(len(candidate_pages)):
                base_target = diff_score(target_pages[index], baseline_pages[index])
                cand_target = diff_score(target_pages[index], candidate_pages[index])
                target_checks.append(
                    {
                        "page": index + 1,
                        "baseline_vs_target": round(base_target, 3),
                        "candidate_vs_target": round(cand_target, 3),
                    }
                )
                if cand_target > base_target + args.target_tolerance:
                    failures.append(
                        f"halaman {index + 1}: kualitas target memburuk ({cand_target:.2f} vs baseline {base_target:.2f})"
                    )

    rows.sort(key=lambda row: -row["diff"])
    report = {
        "baseline": str(baseline_path),
        "candidate": str(candidate_path),
        "page_count": len(candidate_pages),
        "mean_diff": mean_diff,
        "max_diff": rows[0]["diff"] if rows else 0.0,
        "thresholds": {
            "max_page": args.max_page,
            "max_mean": args.max_mean,
            "target_tolerance": args.target_tolerance,
        },
        "failures": failures,
        "worst_pages": rows[:15],
        "target_checks": target_checks,
        "passed": not failures,
    }

    report_path = Path(args.report)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"halaman: {len(candidate_pages)} | rata-rata selisih: {mean_diff} | maksimum: {report['max_diff']}")
    print("halaman selisih terbesar:", [(row["page"], row["diff"]) for row in rows[:10]])
    if failures:
        print("GAGAL:")
        for failure in failures[:20]:
            print(" -", failure)
        return 1
    print(f"LULUS. Laporan: {report_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
