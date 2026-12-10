# STATUS — Dat Publication

> **Sumber kebenaran status & progres.** Baca file ini dulu sebelum melanjutkan pekerjaan.
> Riwayat rilis: [`CHANGELOG.md`](CHANGELOG.md) · Keputusan: [`docs/adr/`](docs/adr/) · Kebutuhan: [`PRD.md`](PRD.md).
> **Jangan simpan kredensial di file ini.**

- **Terakhir diperbarui**: 2026-12-10
- **Versi produksi aktif**: belum dirilis
- **Platform**: Next.js 15 + PostgreSQL + S3/MinIO + worker Slidev; deploy EasyPanel (pull image GHCR)

## TL;DR (konteks 30 detik)

Studio publikasi statistik kecamatan sudah berdiri: halaman publik, login studio, database publikasi/halaman/tabel, validasi 47 tabel, editor kanvas dasar, presigned upload S3, dan worker ekspor Slidev. Baseline 144 halaman sudah diimpor ke DB lokal. Berikutnya: uji ekspor end-to-end dengan S3, lalu build image lokal dan deploy EasyPanel.

## Checklist Tahap

| Tahap | Judul | Status |
|---|---|---|
| 0 | Setup & Fondasi (dokumen, repo, CI, hub) | ✅ |
| 1 | Skema database, auth/RBAC, storage S3 | ✅ |
| 2 | Impor data, halaman publik, validasi | ✅ |
| 3 | Studio: halaman, template, kanvas, aset | 🔄 |
| 4 | Worker ekspor Slidev | 🔄 |
| 5 | Deploy EasyPanel & domain | ⬜ |

> Fase dikerjakan: tandai 🔄 saat mulai dan ✅ saat selesai, lalu jalankan `npm run hub:report` di tiap perubahan — hub portofolio mengirim notifikasi (inbox + Web Push).

## Kondisi saat ini

- `npm run typecheck`, `npm run lint`, `npm test` (10 test), dan `npm run build` lulus.
- DB lokal (Docker Postgres) sudah dimigrasi, seed admin, dan impor 144 halaman + 47 snapshot tabel.
- Studio menampilkan 47 tabel lengkap dan status siap ekspor.
- Editor kanvas dasar (warna/gambar background, blok teks) berjalan; belum ada pewarisan template penuh/Konva transform.
- Worker ekspor dan presigned S3 sudah dikodekan; belum diuji end-to-end karena bucket S3 belum diisi.

## Yang belum selesai / menunggu

| Item | Catatan |
|---|---|
| Rotasi password DB lama | Wajib sebelum repo publik dipush |
| Konfigurasi bucket S3/MinIO | `S3_*` di `.env` masih kosong |
| Uji worker ekspor E2E | Perlu bucket + job nyata |
| Template inheritance & Konva | Fase 3 lanjutan |
| Image GHCR pertama | `scripts/build-push.ps1` (lokal) |
| Provisioning EasyPanel | Menunggu image dan env produksi |

## Cara menjalankan & menguji

```sh
npm install
cp .env.example .env
npm run db:push
npm run db:seed
npm run db:import      # baseline 144 halaman + 47 tabel
npm run dev            # Next.js
npm run dev:slides     # Slidev baseline
npm test
npm run lint
npm run typecheck
npm run build
npm run export         # PDF baseline (lokal)
npm run verify
npm run hub:report
```

## Rilis

`scripts/build-push.ps1` (lokal) → push GHCR → EasyPanel pull image → healthcheck `/api/health`. Detail: [`docs/runbooks/deploy-easypanel.md`](docs/runbooks/deploy-easypanel.md).

## Referensi cepat

- PRD: `PRD.md` · Changelog: `CHANGELOG.md` · ADR: `docs/adr/README.md` · Runbook: `docs/runbooks/`
