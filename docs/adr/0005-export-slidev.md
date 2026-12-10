# ADR 0005 — Ekspor PDF Lewat Worker Slidev

- **Status**: accepted
- **Tanggal**: 2026-12-10
- **Konteks**: pipeline statis yang ada sudah menghasilkan PDF 144 halaman mendekati target. Menulis renderer baru berisiko kehilangan parity.
- **Keputusan**: worker memanggil Slidev CLI untuk merender publikasi. Job disimpan di `pg-boss`; hasil PDF diunggah ke S3. Web hanya menampilkan progres dan tautan unduhan. Baseline 144 halaman dipakai sebagai acuan verifikasi.
- **Alternatif**:
  - Renderer React/Playwright baru: kontrol lebih besar, tetapi pekerjaan besar dan risiko parity.
  - Ekspor manual dari PC: tidak cocok untuk studio web.
- **Konsekuensi**:
  - Worker membutuhkan Node, Chromium, dan aset Slidev.
  - Perubahan skema halaman dinamis harus dipetakan ke data Slidev.
  - Job harus idempoten dan memiliki timeout/retry.
