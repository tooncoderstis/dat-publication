# Changelog

Semua perubahan penting pada proyek ini didokumentasikan di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/)
dan [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Added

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
