# Dat Publication

Studio publikasi statistik kecamatan: susun halaman, validasi data per kecamatan/tahun, atur kanvas dan template, lalu ekspor PDF final. Baseline publikasi **Kecamatan Taba Penanjung Dalam Angka 2026** (144 halaman) tetap dipertahankan sebagai acuan parity.

> Status & progres: [`STATUS.md`](STATUS.md) · Kebutuhan: [`PRD.md`](PRD.md) · Keputusan: [`docs/adr/`](docs/adr/) · Runbook: [`docs/runbooks/`](docs/runbooks/)

## Fitur utama

- **Publik hanya-baca** `/[kecamatan]/[tahun]` dengan unduhan PDF.
- **Studio** (login email/password): pohon halaman, *parent page* template, kanvas A5, upload background/gambar ke S3/MinIO.
- **Validasi tabel** sebelum ekspor: lengkap / kurang / berlebih / kosong.
- **Worker ekspor** memanggil Slidev CLI, progres via `pg-boss`, hasil di S3.
- **Build lokal**: image Docker dibangun & dipush dari PC; server hanya pull.

## Prasyarat

- Node.js 22+
- PostgreSQL (produksi: service EasyPanel)
- Bucket S3/MinIO
- PHP CLI + Python (hanya untuk pipeline data baseline)
- Docker Desktop (hanya untuk build image lokal)

## Mulai

```sh
npm install
cp .env.example .env       # isi DATABASE_URL, AUTH_SECRET, S3_*, HUB_*
npm run db:push            # buat skema
npm run db:seed            # admin awal dari ADMIN_EMAIL/ADMIN_PASSWORD
npm run dev                # Next.js
```

Studio: `http://localhost:3000/studio` · Publik: `http://localhost:3000/taba-penanjung/2025`

## Perintah

```sh
npm run dev           # Next.js (publik + studio)
npm run dev:slides    # Slidev baseline 144 halaman
npm run lint
npm test
npm run build
npm run export        # PDF baseline (lokal)
npm run export:baseline   # PDF baseline untuk gate paritas (dist/parity/baseline.pdf)
npm run export:publication  # masukkan job ekspor publikasi ke antrean worker
npm run parity        # gate paritas renderer DB vs baseline
npm run verify        # parity terhadap PDF target
npm run hub:report    # lapor status fase ke hub portofolio
```

### Renderer database & gate paritas

```sh
npm run db:import:baseline   # impor konten baseline ke pages.config (144 halaman)
DECK_SOURCE=db npm run worker # worker merender dari DB
npm run export:baseline      # deck baseline pembanding
npm run parity               # lulus = kandidat dalam ambang
```

`DECK_SOURCE` default `db` sejak gate paritas lulus. Lihat
[`docs/adr/0006-renderer-db-parity.md`](docs/adr/0006-renderer-db-parity.md).
Untuk ekspor tanpa S3, set `EXPORT_OUTPUT_DIR=dist/exports` di `.env`.

### Pipeline data baseline

Pipeline ini membutuhkan `kcda.php` dan PDF target yang **tidak disimpan di repo publik**
(keduanya masuk `.gitignore`). Salin keduanya ke root proyek secara lokal.

```sh
npm run data:php      # tabel dari aasadb -> data/php-extract.json
npm run data:ref      # ekstraksi referensi PDF -> reference/, public/ref/
npm run pages         # susun slides.md
npm run publication   # data + pages + export
```

Data baseline yang sudah diekstrak (`data/php-extract.json`, `data/manifest.json`) tetap
dipakai untuk impor studio tanpa perlu akses database sumber.

## Struktur

| Path | Isi |
|---|---|
| `app/` | Next.js App Router: publik, studio, API |
| `db/` | Skema Drizzle, seed, migrasi |
| `lib/` | Auth, S3, validasi, antrean |
| `worker/` | Worker ekspor Slidev |
| `components/` | Komponen UI + tabel/statis |
| `scripts/` | Pipeline data, build/push, hub |
| `data/`, `reference/`, `public/ref/` | Artefak pipeline (sebagian generated) |

## Deploy

1. Build & push dari PC: `powershell -File scripts/build-push.ps1`.
2. EasyPanel project `dat-publication` menarik image GHCR.
3. Healthcheck: `/api/health`.

Detail: [`docs/runbooks/deploy-easypanel.md`](docs/runbooks/deploy-easypanel.md).

## Keamanan

- Jangan commit `.env`, `kcda.php`, atau PDF target.
- Repo publik: kredensial database lama **wajib dirotasi** sebelum push pertama.
- Lihat [`SECURITY.md`](SECURITY.md).
