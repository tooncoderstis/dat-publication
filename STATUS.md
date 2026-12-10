# STATUS — Dat Publication

> **Sumber kebenaran status & progres.** Baca file ini dulu sebelum melanjutkan pekerjaan.
> Riwayat rilis: [`CHANGELOG.md`](CHANGELOG.md) · Keputusan: [`docs/adr/`](docs/adr/) · Kebutuhan: [`PRD.md`](PRD.md) · **Handoff: [`HANDOFF.md`](HANDOFF.md)**.
> **Jangan simpan kredensial di file ini.**

- **Terakhir diperbarui**: 2026-12-10
- **Versi produksi aktif**: belum dirilis (belum ada image GHCR)
- **Platform**: Next.js 15 + PostgreSQL + S3/MinIO + worker Slidev; deploy EasyPanel project `m` (pull image GHCR)

## TL;DR (konteks 30 detik)

Aplikasi studio publikasi sudah berjalan lokal: publik hanya-baca, login studio, DB publikasi/halaman/tabel, validasi 47 tabel, editor kanvas dasar, presigned S3, dan worker ekspor Slidev. Baseline 144 halaman sudah diimpor. Pekerjaan berhenti sebelum build image/deploy: build lokal dihentikan, EasyPanel `createProject` ditolak karena limit dan disepakati memakai project `m`. Lanjutkan dari [`HANDOFF.md`](HANDOFF.md).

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

- `npm run typecheck`, `npm run lint`, `npm test` (10 test), `npm run build`, dan CI GitHub lulus.
- Repo publik: https://github.com/tooncoderstis/dat-publication (`main`, commit `6c5beea`).
- DB lokal (Docker `dat-publication-db`, port 55432) sudah dimigrasi, seed admin, dan impor 144 halaman + 47 snapshot tabel.
- Studio menampilkan 47 tabel lengkap dan `canExport=true`.
- Editor kanvas dasar (warna/gambar background, blok teks) berjalan; template inheritance dan transform Konva belum.
- Worker ekspor dan presigned S3 sudah dikodekan; belum diuji end-to-end.
- Semua proses lokal (Next dev, build image, container DB) sudah **dihentikan**.

## Yang belum selesai / menunggu

| Item | Catatan |
|---|---|
| Image GHCR | Build lokal terakhir dihentikan; Dockerfile sudah memakai Chromium sistem |
| Deploy EasyPanel | Project `dat-publication` tidak bisa dibuat (limit); gunakan project `m` |
| Env S3 | Bucket/access key dikatakan siap, nilai belum diisi |
| Uji worker ekspor E2E | Butuh S3 + job nyata |
| Template inheritance & Konva | Fase 3 lanjutan |
| Rotasi password DB lama | Password lama masih di `kcda.php` lokal (ignored) |
| Test route mutasi | Baru test schema/validation/JWT |

## Cara menjalankan & menguji

```sh
docker start dat-publication-db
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

`scripts/build-push.ps1` (lokal) → push GHCR → EasyPanel project `m` pull image → healthcheck `/api/health`.
Detail: [`docs/runbooks/deploy-easypanel.md`](docs/runbooks/deploy-easypanel.md) dan [`HANDOFF.md`](HANDOFF.md).

## Referensi cepat

- PRD: `PRD.md` · Changelog: `CHANGELOG.md` · ADR: `docs/adr/README.md` · Runbook: `docs/runbooks/` · Handoff: `HANDOFF.md`
