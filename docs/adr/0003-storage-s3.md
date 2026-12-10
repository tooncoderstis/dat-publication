# ADR 0003 — Penyimpanan Aset di S3/MinIO

- **Status**: accepted
- **Tanggal**: 2026-12-10
- **Konteks**: background halaman, gambar, dan PDF hasil ekspor harus persisten dan dapat diakses web/worker. EasyPanel sudah menyediakan S3/MinIO.
- **Keputusan**: gunakan S3-compatible storage. Bucket privat; aplikasi mengakses lewat AWS SDK. Upload dari browser memakai presigned PUT berumur pendek. URL baca memakai presigned GET atau URL publik terkontrol.
- **Alternatif**:
  - Volume persisten: sederhana, tetapi tidak cocok untuk banyak worker dan sulit dipindah.
  - Menyimpan gambar di database: tidak efisien untuk file biner.
- **Konsekuensi**:
  - Perlu env `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_FORCE_PATH_STYLE`.
  - Worker dan web harus memakai konfigurasi yang sama.
  - Backup bucket menjadi bagian operasional.
