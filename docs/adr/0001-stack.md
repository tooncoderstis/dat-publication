# ADR 0001 — Stack Aplikasi Studio Publikasi

- **Status**: accepted
- **Tanggal**: 2026-12-10
- **Konteks**: publikasi statis 144 halaman perlu menjadi web dinamis dengan kanvas, template halaman, upload gambar, filter kecamatan/tahun, validasi tabel, dan ekspor PDF. Tim kecil, repo publik, deploy EasyPanel.
- **Keputusan**: Next.js 15 (App Router, TypeScript), React 19, PostgreSQL + Drizzle ORM, `pg-boss`, Konva untuk kanvas, S3/MinIO untuk aset, Slidev di worker untuk PDF.
- **Alternatif**:
  - Laravel + Filament: admin cepat, tetapi memisahkan renderer Node/Slidev dan menambah dua bahasa.
  - Astro + Directus: situs publik cepat, tetapi model kanvas/template tidak natural.
  - SvelteKit: ringan, ekosistem admin/kanvas lebih kecil.
- **Konsekuensi**:
  - Satu bahasa untuk aplikasi utama dan worker; komponen tabel/statis dapat dipakai ulang.
  - Image Docker memuat Chromium karena worker Slidev.
  - Editor kanvas dan model halaman harus dibangun sendiri; tidak memakai CMS siap pakai.
