# STATUS — Dat Publication

> **Sumber kebenaran status & progres.** Baca file ini dulu sebelum melanjutkan pekerjaan.
> Riwayat rilis: [`CHANGELOG.md`](CHANGELOG.md) · Keputusan: [`docs/adr/`](docs/adr/) · Kebutuhan: [`PRD.md`](PRD.md) · **Handoff: [`HANDOFF.md`](HANDOFF.md)**.
> **Jangan simpan kredensial di file ini.**

- **Terakhir diperbarui**: 2026-12-13
- **Status pengembangan**: ⏸️ **dijeda** (development cukup untuk saat ini). Semua gate hijau, rilis `v3` live di produksi, tidak ada proses lokal yang berjalan.
- **Versi produksi aktif**: `aasatech/dat-publication:v3` (Docker Hub, dibangun di PC lokal; digest `sha256:a3082b66…`)
- **Platform**: Next.js 15 + PostgreSQL + S3/MinIO + worker Slidev; deploy EasyPanel project `m`

## TL;DR (konteks 30 detik)

Aplikasi **sudah ter-deploy di produksi**: https://m-dat-publication.hgteop.easypanel.host (health 200, login admin, 144 halaman + 47 snapshot tabel terimpor). Renderer ekspor berbasis database (`DECK_SOURCE=db`) dan gate paritas **LULUS** (144/144 halaman, rata-rata selisih 0,004). Render 144 halaman di produksi terbukti berhasil (±30 menit di 1 vCPU); unggah S3 kini aman karena bucket dibuat otomatis.

## Checklist Tahap

| Tahap | Judul | Status |
|---|---|---|
| 0 | Setup & Fondasi (dokumen, repo, CI, hub) | ✅ |
| 1 | Skema database, auth/RBAC, storage S3 | ✅ |
| 2 | Impor data, halaman publik, validasi | ✅ |
| 3 | Studio: halaman, template, kanvas, aset | 🔄 (sisa: Konva transform) |
| 4 | Worker ekspor Slidev | ✅ |
| 5 | Deploy EasyPanel & domain | ✅ |

### Pekerjaan sesi 2026-12-13 — selesai

| Item | Status |
|---|---|
| Form pendaftaran mandiri staf (`/register`, API, ADR 0008) | ✅ |
| Test registrasi (44 test lulus) + typecheck/lint/build | ✅ |
| Build image `v3` di PC lokal (linux/amd64) | ✅ |
| Push Docker Hub `v3` + `latest` (digest `sha256:a3082b66…`) | ✅ |
| Deploy web + worker EasyPanel ke `v3`, health 200 | ✅ |
| Verifikasi registrasi di produksi (201/409/400) + bersihkan akun uji | ✅ |
| Dokumentasi (STATUS, CHANGELOG, HANDOFF, ADR, PRD) + `hub:report` | ✅ |
| Commit & push `main` (`26ea9a1`, `4a4556c`) | ✅ |

> Fase dikerjakan: tandai 🔄 saat mulai dan ✅ saat selesai, lalu jalankan `npm run hub:report` di tiap perubahan — hub portofolio mengirim notifikasi (inbox + Web Push).

## Kondisi saat ini

- `npm run typecheck`, `npm run lint`, `npm test` (44 test), `npm run build` lulus.
- **Pendaftaran mandiri staf**: `/register` + `POST /api/auth/register` (`lib/users.ts`). Akun baru selalu `viewer` aktif dan langsung masuk studio; email unik → 409; password 8–72 karakter. Bisa ditutup dengan `ALLOW_REGISTRATION=false`. ADR 0008. **Teruji di produksi v3**: `GET /register` 200, daftar 201 + cookie sesi, email duplikat 409, input tidak valid 400 dengan pesan per field. Akun uji dibersihkan (DB produksi kembali 1 user: admin).
- Repo publik: https://github.com/tooncoderstis/dat-publication (`main`).
- **Produksi**: https://m-dat-publication.hgteop.easypanel.host — image `aasatech/dat-publication:v3` (web + worker, digest `sha256:a3082b66…`), project EasyPanel `m`, DB `dat-publication-db` (PostgreSQL 17), bucket MinIO `dat-publication`, worker `dat-publication-worker`. Health `200`, login admin OK, 144 halaman + 47 snapshot tabel terimpor.
- **Ekspor E2E produksi berhasil**: job `6127c7e1` → `exports/0679b2b4-…/1796981154746.pdf` (39,7 MB, **144 halaman**, A5 420×595,9 pt) di MinIO; halaman ber-teks-kosong sama persis dengan baseline paritas (halaman raster).
- DB lokal (Docker `dat-publication-db`, port 55432) sudah dimigrasi, seed admin, impor 144 halaman + 47 snapshot tabel + bundel baseline (`config.baseline`, 52 aset).
- Renderer DB: `lib/render.ts` (warisan halaman→induk→template, guard siklus), `lib/deck.ts` (bundel + markdown), `components/DbPage.vue` (statis + tabel dari snapshot).
- Studio: pohon halaman `/studio/[id]/pages` (drag urutan, induk, template), editor template dengan blok/slot, editor halaman lama tetap berjalan.
- Worker: `DECK_SOURCE=baseline|db`, progres 10/40/60/80/100, mode lokal `EXPORT_OUTPUT_DIR`, retry pg-boss, retry render 3×, `ensureBucket()` saat start.
- Gate paritas **LULUS** (`npm run parity`): 144/144 halaman, rata-rata selisih 0,004, maksimum 0,005 vs `dist/parity/baseline.pdf`; laporan `dist/parity/report.json`. `DECK_SOURCE=db` default.
- Render bertahap `scripts/render-deck.ps1` (retry per rentang) dipakai di lokal; di produksi worker memakai satu kali render + retry (butuh ±12 menit untuk 144 halaman).
- Editor kanvas masih DOM/CSS; transform Konva belum.

## Yang belum selesai / menunggu

| Item | Catatan |
|---|---|
| Konva transform | Editor kanvas masih DOM/CSS (sisa Tahap 3) |
| Rotasi password DB lokal lama | Password lama masih di `kcda.php` lokal (ignored) |
| Test route mutasi dengan DB | Sudah ada test schema/render/deck; route handler dengan DB nyata belum |
| Backup terjadwal | Postgres + bucket MinIO belum dijadwalkan |
| Status publikasi | Publikasi produksi masih `draft`; publikasikan setelah validasi konten |
| Manajemen user di Studio | Belum ada UI admin untuk menaikkan `viewer` → `editor`/`admin` atau menonaktifkan akun; sementara via SQL/seed |
| Verifikasi email & rate limit pendaftaran | `/register` terbuka tanpa captcha/verifikasi; mitigasi sementara `ALLOW_REGISTRATION=false` |

> **Dijeda 2026-12-13.** Pekerjaan terakhir (pendaftaran mandiri staf + rilis v3) sudah selesai dan terverifikasi. Item di atas adalah backlog untuk sesi berikutnya, bukan pekerjaan setengah jalan. Tahap 3 tetap 🔄 hanya karena Konva transform belum dikerjakan.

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
