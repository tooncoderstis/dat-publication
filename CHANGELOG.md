# Changelog

Semua perubahan penting pada proyek ini didokumentasikan di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/)
dan [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Added

- Rilis produksi `aasatech/dat-publication:v3` (digest `sha256:a3082b66…`): image dibangun **di PC lokal** (`scripts/build-push.ps1`, linux/amd64) lalu web + worker project `m` dipindahkan ke tag tersebut. Health `200`, pendaftaran teruji di produksi (201/409/400), akun uji dibersihkan.
- Pendaftaran mandiri akun staf: halaman `/register`, `components/RegisterForm.tsx`, dan `POST /api/auth/register` (`lib/users.ts`). Akun baru selalu `viewer` aktif, langsung membuat sesi (auto-login), email unik → 409, password min 8 / maks 72 (batas bcrypt). Dapat ditutup lewat `ALLOW_REGISTRATION=false`. Tautan "Daftar" ditambahkan di halaman masuk dan header situs. ADR 0008.
- Deploy produksi EasyPanel (project `m`): service `dat-publication` (web), `dat-publication-worker` (ekspor), dan `dat-publication-db` (PostgreSQL 17), domain `https://m-dat-publication.hgteop.easypanel.host`. Image `aasatech/dat-publication`, dibangun & dipush dari PC lokal.
- `ensureBucket()` di `lib/s3.ts`: bucket MinIO dibuat otomatis saat unggah/presign pertama (worker juga memeriksanya ketika start), sehingga ekspor pertama tidak gagal `NoSuchBucket`.
- Retry ekspor di worker (maks. 3 percobaan) selaras dengan `scripts/render-deck.ps1`.
- ADR 0007 — discovery produk, registry Docker Hub, project `m`, domain, dan MinIO.
- Runbook deploy diperbarui dengan hasil aktual (port host 3000 dipakai panel, `createDomain` butuh `id`, `exposePostgresService` untuk migrasi sementara).
- Renderer ekspor berbasis database: `lib/render.ts` (warisan halaman/induk/template), `lib/deck.ts` (bundel JSON + markdown Slidev), dan `components/DbPage.vue` (halaman statis dan tabel dari snapshot DB).
- Skrip impor baseline ke `pages.config`: `npm run db:import:baseline` (144 halaman, 52 aset).
- Template studio: API `/api/studio/templates`, editor template dengan blok dan slot, serta pemilihan template per halaman.
- Pohon halaman `/studio/[id]/pages` dengan drag-and-drop urutan, pengaturan induk, dan template.
- API reorder halaman transaksional, API blok `PATCH/DELETE`, dan validasi siklus induk.
- Mode ekspor lokal `EXPORT_OUTPUT_DIR` (tanpa S3) dan penyajian PDF lokal yang aman dari path traversal.
- `DECK_SOURCE=baseline|db` untuk memisahkan jalur produksi dan jalur renderer baru selama gate paritas.
- CLI `npm run export:publication` untuk memasukkan job ekspor berdasarkan kecamatan/tahun/edisi.
- `scripts/parity-gate.py` + `npm run parity`: gate jumlah halaman, halaman kosong, selisih per halaman, dan kualitas terhadap PDF target.
- `scripts/render-deck.ps1` + `npm run render:deck`: render bertahap per rentang dengan retry (Slidev sering gagal acak pada deck 144 halaman) lalu menggabungkan hasilnya via `scripts/merge-pdf.py`.
- ADR 0006 dan test baru untuk render, deck, schema, serta resolver artefak.

### Changed

- Worker ekspor kini membangun deck dari database (halaman, blok, template, snapshot, aset); `DECK_SOURCE=db` menjadi default sejak gate paritas lulus (rata-rata selisih 0,004 vs baseline, 144/144 halaman), `baseline` disimpan sebagai rollback.
- `--wait` Slidev dinaikkan 200 → 1000 ms: raster besar (halaman 27/37/53/65/91/117/131/144) sebelumnya terender kosong.
- Payload snapshot tabel menyimpan `title_html` dan `subtitle_html` agar judul tabel dirender identik.
- `spawn` Slidev di Windows memakai shell agar tidak gagal `EINVAL`.

### Added (fondasi 0.1.0)

- Scaffold tata kelola proyek: PRD, STATUS, CHANGELOG, ADR, docs index, runbook.
- Bootstrap agen `AGENTS.md` dan `opencode.json`.
- Health files repo publik, CI lint/typecheck/test, dependabot, CODEOWNERS.
- Skrip pelaporan hub portofolio `npm run hub:report`.
- Skema awal aplikasi Next.js: publikasi, halaman, blok, aset, snapshot data, job ekspor.
- Autentikasi email/password + RBAC untuk studio.
- Klien S3/MinIO dan presigned upload.
- Halaman publik per kecamatan/tahun dan status validasi tabel.
- Worker ekspor Slidev berbasis `pg-boss`.
- Dockerfile, skrip build/push lokal, dan panduan deploy EasyPanel.
- `HANDOFF.md` berisi status lengkap, blocker, dan langkah lanjutan.
- Migrasi Drizzle awal dan skrip impor baseline.

### Changed

- `README.md` diarahkan ke alur studio dinamis dan tata kelola proyek.
- `kcda.php` tidak lagi menyimpan kredensial di repo (lihat catatan keamanan).

### Security

- Kredensial database dipindahkan ke environment variable.
- `.env` di-ignore; contoh env tidak memuat secret asli.

## [0.0.0] - 2026-12-10

### Added

- Baseline pipeline publikasi statis 144 halaman (Slidev + data `aasadb`).
