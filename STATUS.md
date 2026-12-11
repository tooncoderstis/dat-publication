# STATUS — Dat Publication

> **Sumber kebenaran status & progres.** Baca file ini dulu sebelum melanjutkan pekerjaan.
> Riwayat rilis: [`CHANGELOG.md`](CHANGELOG.md) · Keputusan: [`docs/adr/`](docs/adr/) · Kebutuhan: [`PRD.md`](PRD.md) · **Handoff: [`HANDOFF.md`](HANDOFF.md)**.
> **Jangan simpan kredensial di file ini.**

- **Terakhir diperbarui**: 2026-12-11
- **Versi produksi aktif**: belum dirilis (belum ada image GHCR)
- **Platform**: Next.js 15 + PostgreSQL + S3/MinIO + worker Slidev; deploy EasyPanel project `m` (pull image GHCR)

## TL;DR (konteks 30 detik)

Renderer ekspor kini **berbasis database dan menjadi default** (`DECK_SOURCE=db`): konten baseline diimpor ke `pages.config`, template/induk diwarisi, worker merender dari DB. Gate paritas **LULUS** (144/144 halaman, rata-rata selisih 0,004, maksimum 0,005 vs deck baseline). Studio punya pohon halaman (drag urutan, induk, template) dan editor template. Deploy EasyPanel tetap menunggu image GHCR + kredensial S3.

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

- `npm run typecheck`, `npm run lint`, `npm test` (29 test), `npm run build` lulus.
- Repo publik: https://github.com/tooncoderstis/dat-publication (`main`).
- DB lokal (Docker `dat-publication-db`, port 55432) sudah dimigrasi, seed admin, impor 144 halaman + 47 snapshot tabel + bundel baseline (`config.baseline`, 52 aset).
- Renderer DB: `lib/render.ts` (warisan halaman→induk→template, guard siklus), `lib/deck.ts` (bundel + markdown), `components/DbPage.vue` (statis + tabel dari snapshot).
- Studio: pohon halaman `/studio/[id]/pages` (drag urutan, induk, template), editor template dengan blok/slot, editor halaman lama tetap berjalan.
- Worker: `DECK_SOURCE=baseline|db`, progres 10/40/60/80/100, mode lokal `EXPORT_OUTPUT_DIR`, retry pg-boss.
- Ekspor E2E jalur DB via worker (mode lokal) **berhasil**: 144 halaman PDF di `dist/exports/<publicationId>/`; 3 halaman kosong (2, 6, 8) sesuai PDF target.
- Gate paritas **LULUS** (`npm run parity`): 144/144 halaman, rata-rata selisih 0,004, maksimum 0,005 vs `dist/parity/baseline.pdf`; laporan `dist/parity/report.json`. `DECK_SOURCE=db` kini default.
- Render bertahap `scripts/render-deck.ps1` (retry per rentang) dipakai karena ekspor 144 halaman sering gagal acak di Vite.
- Editor kanvas masih DOM/CSS; transform Konva belum.
- Semua proses lokal (Next dev, worker, container DB) dihentikan setelah verifikasi.

## Yang belum selesai / menunggu

| Item | Catatan |
|---|---|
| Image GHCR | Build lokal terakhir dihentikan; Dockerfile sudah memakai Chromium sistem |
| Deploy EasyPanel | Project `dat-publication` tidak bisa dibuat (limit); gunakan project `m` |
| Env S3 | Bucket/access key dikatakan siap, nilai belum diisi |
| Uji worker ekspor E2E via S3 | Mode lokal sudah ada; unggah S3 belum diuji |
| Konva transform | Editor kanvas masih DOM/CSS |
| Rotasi password DB lama | Password lama masih di `kcda.php` lokal (ignored) |
| Test route mutasi dengan DB | Sudah ada test schema/render/deck; route handler dengan DB nyata belum |

## Cara menjalankan & menguji

```sh
docker start dat-publication-db
npm run dev            # Next.js
npm run dev:slides     # Slidev baseline
npm test
npm run lint
npm run typecheck
npm run build
npm run db:import:baseline   # konten baseline -> pages.config
npm run export         # PDF baseline (lokal)
npm run export:baseline
npm run export:publication
npm run parity         # gate paritas renderer DB
npm run verify
npm run hub:report
```

## Rilis

`scripts/build-push.ps1` (lokal) → push GHCR → EasyPanel project `m` pull image → healthcheck `/api/health`.
Detail: [`docs/runbooks/deploy-easypanel.md`](docs/runbooks/deploy-easypanel.md) dan [`HANDOFF.md`](HANDOFF.md).

## Referensi cepat

- PRD: `PRD.md` · Changelog: `CHANGELOG.md` · ADR: `docs/adr/README.md` · Runbook: `docs/runbooks/` · Handoff: `HANDOFF.md`
