# Runbook — Ekspor PDF

## Baseline statis

```sh
npm run export
npm run verify
```

`npm run export` memakai Slidev per-slide agar gambar termuat. Hasil di `dist/`.

## Ekspor dari studio

1. Login sebagai editor/admin.
2. Pilih publikasi (kecamatan + tahun).
3. Buka **Validasi**; pastikan tidak ada tabel `kosong`/`kurang`.
4. Klik **Ekspor PDF**.
5. Worker mengambil job `pg-boss`, membangun deck (baseline atau DB sesuai `DECK_SOURCE`), menjalankan Slidev, lalu menyimpan PDF ke S3 atau folder lokal.
6. Unduh dari halaman publikasi atau tautan hasil.

CLI untuk memicu job tanpa UI:

```sh
npm run export:publication            # region 1709030 / 2025 / 2026
npm run export:publication -- 1709030 2025 2026
```

## Mode lokal tanpa S3

Set di `.env` (atau environment worker):

```sh
EXPORT_OUTPUT_DIR=dist/exports
```

PDF disimpan di `dist/exports/<publicationId>/<timestamp>.pdf` dan `artifact_key` menjadi
`local:...`. Rute `/[kecamatan]/[tahun]/pdf` menyajikan file ini hanya bila
`EXPORT_OUTPUT_DIR` aktif dan path tetap di dalam folder tersebut.

## Renderer database

```sh
npm run db:import:baseline   # 144 halaman + 52 aset ke pages.config
DECK_SOURCE=db npm run worker
```

`DECK_SOURCE` default `db` (jalur database) sejak gate paritas lulus; set `baseline` sebagai rollback.

## Gate paritas

```sh
npm run export:baseline                                  # dist/parity/baseline.pdf
# render kandidat DB, lalu salin/tulis ke dist/parity/candidate.pdf
npm run parity
```

Gate memeriksa jumlah halaman, halaman yang mendadak kosong, selisih piksel per halaman
(ambang 3,0; rata-rata 1,0), dan kualitas terhadap PDF target. Laporan:
`dist/parity/report.json`. Jika gagal, jalur produksi tetap baseline.

Jika ekspor penuh gagal acak dengan `failed to fetch dynamically imported module` atau
`locator('[data-slidev-no=...]')` timeout, pakai skrip render bertahap (otomatis retry):

```powershell
powershell -File scripts/render-deck.ps1 -Entry slides.md -Output dist/parity/baseline.pdf
powershell -File scripts/render-deck.ps1 -Entry .deck-slides-cli.md -Output dist/parity/candidate.pdf
```

Skrip merender 4 rentang (1-40, 41-80, 81-119, 120-144), mengulang rentang yang gagal,
lalu menggabungkan dengan `scripts/merge-pdf.py`.

## Verifikasi

- Bandingkan jumlah halaman dengan target (144) di `npm run verify`.
- Cek ukuran halaman 419,64 × 595,32 pt.
- Periksa tabel yang statusnya berubah setelah impor data.

## Kegagalan

- Job gagal → lihat `export_jobs.error` dan log worker.
- Timeout → naikkan `EXPORT_TIMEOUT_MS`, pastikan Chromium terpasang di image.
- `networkidle` timeout saat Slidev export → worker memakai `--wait-until load --timeout <EXPORT_TIMEOUT_MS>`.
- Halaman raster besar kosong/putih → naikkan `--wait` (worker memakai 1000 ms); raster beberapa MB butuh waktu decode sebelum PDF diambil.
- Deck DB kosong → pastikan `npm run db:import:baseline` sudah dijalankan dan `pages.config.baseline` terisi.
