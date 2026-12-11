# ADR 0006 — Renderer DB Murni dan Gate Paritas

- **Status**: accepted
- **Tanggal**: 2026-12-11
- **Konteks**:
  - Deck baseline (`slides.md`) membangun konten dari berkas generated (`reference/pages.json`, `data/pdf-tables.json`, `data/table-layout.json`), bukan dari database. Studio menyunting `pages.config`, `blocks`, dan `page_templates`, tetapi hasil ekspor tidak membacanya.
  - PRD menetapkan data sebagai sumber kebenaran, template inheritance, dan validasi sebelum ekspor.
  - Mengganti renderer sekaligus berisiko menurunkan parity 144 halaman yang sudah mendekati PDF target.
- **Keputusan**:
  1. Konten baseline (spans, gambar, raster, geometri tabel, layout) diimpor ke `pages.config` melalui `scripts/import-baseline.mjs` sebagai bundel JSONB per halaman.
  2. Renderer memakai satu jalur: `lib/render.ts` meresolusi warisan (halaman → induk → template), `lib/deck.ts` membangun bundel dan markdown Slidev, `components/DbPage.vue` merender dari bundel. Worker hanya membaca database.
  3. Blok template disimpan di `page_templates.config.blocks` agar tidak memerlukan tabel baru; blok halaman tetap di tabel `blocks`.
  4. Ekspor produksi memakai jalur DB (`DECK_SOURCE=db`) setelah gate paritas lulus; `baseline` disimpan sebagai rollback.
  5. Gate dijalankan oleh `scripts/parity-gate.py` sebelum default diubah: jumlah halaman, halaman kosong, selisih per halaman, rata-rata, dan perbandingan kualitas terhadap PDF target.
- **Alternatif**:
  - Menyimpan setiap span sebagai baris `blocks`: paling granular, tetapi menghasilkan puluhan ribu baris dan migrasi berat.
  - Renderer baru tanpa gate: lebih cepat, tetapi regresi visual tidak terdeteksi.
- **Konsekuensi**:
  - `pages.config` menyimpan bundel baseline yang cukup besar; diperbarui hanya lewat skrip impor.
  - Editor kanvas masih DOM/CSS; `DbPage.vue` adalah jalur render ekspor, bukan kanvas.
  - Gate memerlukan Chromium + render 144 halaman, sehingga hanya dijalankan lokal (sesuai ADR 0002) dan hasilnya dicatat di CHANGELOG.
  - Gate 2026-12-11 lulus: 144/144 halaman, rata-rata selisih 0,004, maksimum 0,005 vs deck baseline; `DECK_SOURCE=db` menjadi default dan `baseline` tersisa sebagai rollback.
  - Slidev butuh `--wait` 1000 ms agar raster besar terender; ekspor 144 halaman juga dirender per rentang dengan retry (`scripts/render-deck.ps1`).
