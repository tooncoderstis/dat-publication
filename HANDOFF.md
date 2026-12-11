# HANDOFF — Dat Publication

Dokumen ini adalah titik masuk untuk sesi berikutnya. Baca ini dulu, lalu `STATUS.md`.
Semua proses lokal sudah dihentikan agar PC aman dimatikan.

- **Terakhir diperbarui**: 2026-12-11
- **Repo**: https://github.com/tooncoderstis/dat-publication (publik)
- **Branch**: `main`
- **Commit terakhir**: `6c5beea` (fix: use system chromium for worker image)
- **Lokal**: `E:\agenthandled\aasa\dat-publication`
- **Status rilis**: belum ada image GHCR, belum deploy EasyPanel

---

## 1. Ringkasan yang sudah selesai

### Tata kelola & repo

- `PRD.md`, `STATUS.md`, `CHANGELOG.md`, `docs/adr/` (0001–0005), `docs/README.md`, `docs/runbooks/`.
- `AGENTS.md` (Project Bootstrap) + `opencode.json` (`instructions`, `skills.paths`).
- Git repo, `.gitignore`, `.gitattributes`, health files, CODEOWNERS, dependabot, PR/issue template.
- CI GitHub Actions: `typecheck → lint → test` (tanpa build image, sesuai aturan build lokal).
- Hub portofolio: `scripts/hub-report.mjs`, `npm run hub:report`; laporan pertama sudah sukses (`6 fase terbaca`).

### Aplikasi Next.js

- Next.js 15 App Router, React 19, TypeScript, CSS global.
- Halaman publik `/` dan `/[region]/[year]` (hanya publikasi `published`), unduh PDF `/[region]/[year]/pdf`.
- Login email/password (`/login`), session JWT HttpOnly, middleware proteksi `/studio` dan `/api/studio`.
- RBAC: `admin`, `editor`, `viewer`.
- Studio:
  - daftar publikasi + buat publikasi,
  - detail publikasi: 144 halaman, status validasi 47 tabel, aksi ekspor/terbitkan,
  - editor halaman: judul, warna background, upload gambar via presigned S3, blok teks,
  - API: publications, validate, export, publish, pages PATCH, blocks POST, assets presign.
- Healthcheck: `GET /api/health`.

### Database & data

- Skema Drizzle: `users`, `regions`, `publications`, `assets`, `page_templates`, `pages`, `blocks`, `data_snapshots`, `export_jobs`.
- Migrasi SQL: `db/migrations/0000_worthless_the_renegades.sql`.
- Seed admin + region Taba Penanjung + publikasi 2025/2026.
- Impor baseline: 144 halaman + 47 snapshot tabel dari `data/php-extract.json` dan `data/manifest.json`.
- Validasi: 47 tabel berstatus `lengkap`, `canExport=true`.

### Worker ekspor

- `worker/index.ts`: `pg-boss`, update status job, menjalankan Slidev CLI, unggah PDF ke S3 atau simpan lokal (`EXPORT_OUTPUT_DIR`).
- Mendukung `CHROMIUM_PATH` untuk Chromium sistem (Docker).
- `DECK_SOURCE=baseline|db`: `db` membangun deck dari database (halaman, blok, template, snapshot, aset) dan menjadi **default** sejak gate paritas lulus; `baseline` tersisa sebagai rollback.
- Diuji end-to-end lokal dengan `DECK_SOURCE=db` + `EXPORT_OUTPUT_DIR` (tanpa S3).
- Belum diuji dengan bucket S3 nyata.

### Renderer database (baru)

- `scripts/import-baseline.mjs` → `npm run db:import:baseline`: menyalin spans/gambar/raster/geometri tabel dari `reference/pages.json`, `data/pdf-tables.json`, `data/table-layout.json` ke `pages.config`; seed 52 aset `ref/*` sebagai baris `assets`.
- `lib/render.ts`: resolusi warisan halaman → induk → template, guard siklus, filler `placeholder` dari blok anak.
- `lib/deck.ts`: bundel JSON per-job + markdown Slidev (satu slide `DbPage` per halaman).
- `components/DbPage.vue`: renderer statis + tabel dari snapshot DB (port perilaku `StaticPage`/`TablePage`).
- Template studio: `/studio/[id]/pages` (pohon, drag urutan, induk, template) dan `/studio/[id]/templates/[templateId]` (background + blok/slot). Blok template disimpan di `page_templates.config.blocks`.
- Gate paritas: `scripts/parity-gate.py`, `npm run parity`. Lulus 2026-12-11 (144/144, rata-rata 0,004). `DECK_SOURCE=db` default; rollback `baseline`.
- Render bertahap: `scripts/render-deck.ps1` + `scripts/merge-pdf.py` (retry per rentang, menggabungkan PDF).

### Verifikasi yang sudah lulus

```text
npm run typecheck  ✅
npm run lint       ✅ (next lint)
npm test           ✅ 10 test / 3 file
npm run build      ✅
npm run hub:report ✅
CI GitHub          ✅ untuk commit 6c1386d
```

---

## 2. Yang belum selesai / blocker

| # | Item | Status | Catatan |
|---|---|---|---|
| 1 | Gate paritas | ✅ | Lulus 2026-12-11: 144/144 halaman, rata-rata selisih 0,004, maksimum 0,005 vs baseline. `DECK_SOURCE=db` jadi default; `baseline` rollback. |
| 2 | Image GHCR | ❌ | Build lokal sempat gagal karena Playwright download; sudah diganti Chromium sistem. Build terakhir dihentikan atas permintaan pengguna. Belum ada image dipush. |
| 2 | Deploy EasyPanel | ❌ | `createProject dat-publication` ditolak: batas project tercapai. Pengguna memilih memakai project `m`; service belum dibuat. |
| 3 | S3 bucket/env | ⚠️ | Pengguna menyatakan bucket + access key siap. Nilai `S3_*` belum diisi ke `.env`/EasyPanel. |
| 4 | Worker E2E | ❌ | Butuh bucket S3 dan job nyata; belum ada PDF hasil worker. |
| 5 | Template inheritance | ❌ | `page_templates` sudah ada di DB, tetapi studio belum menerapkan pewarisan template penuh. |
| 6 | Konva | ⚠️ | Dependency `konva`/`react-konva` terpasang, tetapi kanvas editor masih DOM/CSS; belum transform/drag/rotate. |
| 7 | Rotasi password DB lama | ❌ | Password lama masih ada di `kcda.php` lokal (di-gitignore). Wajib rotasi sebelum repo digunakan lebih luas. |
| 8 | Rate limit/MFA | ❌ | Login belum punya rate limit/MFA. |
| 9 | Ekspor per-publikasi | ⚠️ | Worker masih mengekspor `slides.md` baseline; belum generate deck dari halaman/DB per publikasi. |
| 10 | Test route mutasi | ⚠️ | Baru test schema/validation/JWT; test handler API dengan DB belum ada. |

---

## 3. Kondisi proses & mesin saat handoff

Semua dihentikan:

- `next dev` (PID 19376) — stopped.
- build/push PowerShell (PID 22804) — stopped.
- Docker container `dat-publication-db` — **stopped** (masih ada, data tersimpan).
- Tidak ada proses build image yang berjalan.

Docker Desktop boleh dimatikan.

---

## 4. Cara melanjutkan (langsung copy-paste)

### 4.1 Nyalakan DB lokal

```powershell
docker start dat-publication-db
```

DB lokal: `postgres://postgres:postgres@127.0.0.1:55432/dat_publication`
(nilai ada di `.env`, jangan commit).

### 4.2 Jalankan aplikasi

```powershell
cd E:\agenthandled\aasa\dat-publication
npm run dev
```

- Publik: http://localhost:3000
- Studio: http://localhost:3000/studio
- Admin: `admin@dat-publication.local`
- Password admin lokal ada di `.env` (`ADMIN_PASSWORD`), nilainya sengaja tidak ditulis di handoff.

Jika DB kosong ulang:

```powershell
npm run db:push
npm run db:seed
npm run db:import
```

### 4.3 Lanjut build image (lokal)

```powershell
# pastikan Docker Desktop aktif dan sudah login GHCR
gh auth token | docker login ghcr.io -u tooncoderstis --password-stdin
powershell -ExecutionPolicy Bypass -File scripts/build-push.ps1
```

Dockerfile sekarang:
- `npm ci --include=dev` dengan `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`
- install `chromium` via apt
- `ENV CHROMIUM_PATH=/usr/bin/chromium`
- `npm run build`
- `npm start`

Jika build masih gagal, cek layer `apt-get install chromium` dan `npm run build`.

### 4.4 Deploy EasyPanel (project `m`)

Project `dat-publication` tidak bisa dibuat (limit). Gunakan project `m`:

- service web: `dat-publication-web`
- service worker: `dat-publication-worker`
- service db: `dat-publication-db`
- domain: `dat-publication.hgteop.easypanel.host` → web port 3000
- worker command: `npm run worker`
- web command: `npm start`

Langkah MCP:

1. `inspectPostgresService` setelah membuat DB untuk mengambil kredensial; host internal `m_dat-publication-db`.
2. `createAppService` image `ghcr.io/tooncoderstis/dat-publication:<tag>`, env:
   - `DATABASE_URL=postgresql://<user>:<pass>@m_dat-publication-db:5432/dat_publication`
   - `AUTH_SECRET=<random 32+>`
   - `NODE_ENV=production`
   - `S3_ENDPOINT=https://m-minio.hgteop.easypanel.host`
   - `S3_REGION=us-east-1`
   - `S3_BUCKET=dat-publication`
   - `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_FORCE_PATH_STYLE=true`
   - `CHROMIUM_PATH=/usr/bin/chromium`
3. Worker service dari image yang sama, command `npm run worker`, env sama.
4. `createDomain` web port 3000, HTTPS.
5. Deploy, cek `GET /api/health`.
6. Jalankan migrasi/seed/import ke DB produksi (bisa lewat expose port sementara atau one-off job).
7. Catat tag image di `STATUS.md`.

Skrip bantu: `node scripts/deploy-easypanel.mjs` (butuh `EASYPANEL_BASE_URL`, `EASYPANEL_API_KEY`).

---

## 5. File penting

| File | Fungsi |
|---|---|
| `AGENTS.md` | Aturan kerja agen |
| `STATUS.md` | Status fase & kondisi terkini |
| `PRD.md` | Kebutuhan & keputusan produk |
| `docs/adr/` | 5 keputusan teknis |
| `db/schema.ts` | Skema database |
| `db/seed.ts` | Admin + publikasi awal |
| `scripts/import-publication.mjs` | Impor 144 halaman + 47 tabel |
| `app/studio/[id]/page.tsx` | Dashboard publikasi & validasi |
| `app/studio/[id]/pages/[pageId]/page.tsx` | Editor kanvas |
| `worker/index.ts` | Worker ekspor Slidev |
| `lib/validation.ts` | Aturan status tabel |
| `scripts/build-push.ps1` | Build/push image lokal |
| `scripts/hub-report.mjs` | Lapor status ke hub |
| `.env` | Rahasia lokal (ignored) |
| `.env.example` | Template env tanpa secret |

---

## 6. Keamanan yang harus dijaga

- `.env`, `kcda.php`, `kcda_db.php`, dan PDF target **tidak boleh di-commit**.
- Repo publik sudah bersih dari secret di commit saat ini, tetapi password DB lama masih perlu **dirotasi**.
- `S3_*` disimpan hanya di `.env`/EasyPanel.
- Jika membuat bucket/access key baru, jangan tulis di handoff atau dokumen.

---

## 7. Urutan pekerjaan yang disarankan untuk sesi berikutnya

1. Verifikasi ulang gate setelah perubahan renderer: `npm run export:baseline`, `npm run render:deck`, lalu `npm run parity` (sudah lulus 2026-12-11; ulangi bila `lib/render.ts`/`DbPage.vue` berubah).
2. Uji UI studio: pohon halaman (`/studio/[id]/pages`), reorder, induk, template, editor template.
3. Isi `S3_*` di `.env`, uji presigned upload gambar dan ekspor via S3.
4. Selesaikan build image lokal sampai sukses dan push GHCR (catat tag/digest).
5. Buat service `dat-publication-web`, `dat-publication-worker`, `dat-publication-db` di project `m`.
6. Migrasi/seed/import DB produksi, deploy, cek `/api/health`.
7. Lanjutkan Konva transform pada editor kanvas.
8. Update STATUS/CHANGELOG, `npm run hub:report`, commit & push.
