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
5. Worker mengambil job `pg-boss`, menjalankan Slidev, mengunggah PDF ke S3.
6. Unduh dari halaman publikasi atau tautan hasil.

## Verifikasi

- Bandingkan jumlah halaman dengan target (144) di `npm run verify`.
- Cek ukuran halaman 419,64 × 595,32 pt.
- Periksa tabel yang statusnya berubah setelah impor data.

## Kegagalan

- Job gagal → lihat `export_jobs.error` dan log worker.
- Timeout → naikkan `EXPORT_TIMEOUT_MS`, pastikan Chromium terpasang di image.
- PDF kosong → jalankan `--per-slide --wait 200` pada Slidev.
