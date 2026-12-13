# HANDOFF — Dat Publication

Dokumen ini adalah titik masuk untuk sesi berikutnya. Baca ini dulu, lalu `STATUS.md`.
Semua proses lokal sudah dihentikan agar PC aman dimatikan.

- **Terakhir diperbarui**: 2026-12-13 (sesi ditutup; dev dijeda)
- **Status**: ⏸️ dijeda — tidak ada pekerjaan setengah jalan, semua gate hijau
- **Repo**: https://github.com/tooncoderstis/dat-publication (publik)
- **Branch**: `main`
- **Commit terakhir**: `26ea9a1` (feat(auth): form pendaftaran mandiri akun staf)
- **Lokal**: `E:\agenthandled\aasa\dat-publication`
- **Produksi**: https://m-dat-publication.hgteop.easypanel.host
- **Image aktif**: `aasatech/dat-publication:v3` (Docker Hub, dibangun di PC lokal; digest `sha256:a3082b66…`)
- **Status rilis**: sudah live; publikasi konten masih `draft`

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
- Pendaftaran mandiri staf (`/register` → `POST /api/auth/register`): akun baru selalu `viewer` aktif + auto-login; email unik 409; password 8–72; bisa ditutup dengan `ALLOW_REGISTRATION=false` (ADR 0008).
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
- Retry render maksimal 3× dan `ensureBucket()` dipanggil saat worker start.
- Diuji E2E lokal (`DECK_SOURCE=db` + `EXPORT_OUTPUT_DIR`) **dan produksi** (PDF 144 halaman → bucket MinIO).

### Renderer database

- `scripts/import-baseline.mjs` → `npm run db:import:baseline`: menyalin spans/gambar/raster/geometri tabel dari `reference/pages.json`, `data/pdf-tables.json`, `data/table-layout.json` ke `pages.config`; seed 52 aset `ref/*` sebagai baris `assets`.
- `lib/render.ts`: resolusi warisan halaman → induk → template, guard siklus, filler `placeholder` dari blok anak.
- `lib/deck.ts`: bundel JSON per-job + markdown Slidev (satu slide `DbPage` per halaman).
- `components/DbPage.vue`: renderer statis + tabel dari snapshot DB (port perilaku `StaticPage`/`TablePage`).
- Template studio: `/studio/[id]/pages` (pohon, drag urutan, induk, template) dan `/studio/[id]/templates/[templateId]` (background + blok/slot). Blok template disimpan di `page_templates.config.blocks`.
- Gate paritas: `scripts/parity-gate.py`, `npm run parity`. Lulus 2026-12-11 (144/144, rata-rata 0,004). `DECK_SOURCE=db` default; rollback `baseline`.
- Render bertahap: `scripts/render-deck.ps1` + `scripts/merge-pdf.py` (retry per rentang, menggabungkan PDF).

### Produksi (EasyPanel project `m`)

- Web `dat-publication`, worker `dat-publication-worker`, DB `dat-publication-db` (Postgres 17).
- Domain `https://m-dat-publication.hgteop.easypanel.host`, health 200, login admin OK.
- Image `aasatech/dat-publication:v2` (Docker Hub), dibangun & dipush dari PC lokal.
- DB produksi: migrasi + seed + 144 halaman + 47 snapshot + 52 aset.
- Bucket MinIO `dat-publication`, PDF hasil ekspor diakses via presigned URL.
- Ekspor E2E produksi: job `6127c7e1` → 144 halaman, 39,7 MB.

### Verifikasi yang sudah lulus

```text
npm run typecheck  ✅
npm run lint       ✅ (No ESLint warnings or errors)
npm test           ✅ 29 test / 8 file
npm run build      ✅
npm run hub:report ✅ (6 fase, 2 selesai)
CI GitHub          ✅
Ekspor E2E prod    ✅ 144 halaman → MinIO
Health produksi    ✅ /api/health 200
```

---

## 2. Yang sudah selesai vs belum (status per 2026-12-13)

### Sudah selesai

| # | Item | Catatan |
|---|---|---|
| 1 | Gate paritas renderer DB | Lulus: 144/144 halaman, rata-rata selisih 0,004, maksimum 0,005. `DECK_SOURCE=db` default; `baseline` rollback. |
| 2 | Build image lokal | `aasatech/dat-publication:v3` + `latest`, `linux/amd64`, dibangun & dipush dari PC (bukan server). Digest `sha256:a3082b66…`. |
| 3 | Deploy EasyPanel | Project `m`: `dat-publication` (web), `dat-publication-worker`, `dat-publication-db` (Postgres 17) — web & worker di image `v3`. |
| 4 | Domain + HTTPS | https://m-dat-publication.hgteop.easypanel.host — `/api/health` 200. |
| 5 | DB produksi | Migrasi + seed admin + impor 144 halaman, 47 snapshot tabel, 52 aset. |
| 6 | S3/MinIO produksi | Bucket `dat-publication` dibuat (juga otomatis via `ensureBucket()`). |
| 7 | Ekspor E2E produksi | Job `6127c7e1` → PDF **144 halaman** (39,7 MB) di `exports/0679b2b4-…/1796981154746.pdf`; halaman raster identik baseline. |
| 8 | Login produksi | Admin login OK, `/api/studio/*` menolak tanpa sesi (401). |
| 9 | Pendaftaran mandiri staf | `/register` + `POST /api/auth/register` (ADR 0008). Teruji produksi: 201 + cookie sesi, duplikat 409, input invalid 400 dengan pesan per field. Akun uji sudah dihapus. |
| 10 | Gate kualitas | 44 test lulus, typecheck/lint/build hijau (lokal maupun di dalam image). |

### Belum selesai

| # | Item | Status | Catatan |
|---|---|---|---|
| 1 | Publikasi konten | ⬜ | Publikasi produksi masih `draft`; `/kecamatan-taba-penanjung/2025/pdf` masih 404 sampai di-`publish`. |
| 2 | Backup terjadwal | ⬜ | Postgres + bucket MinIO belum dijadwalkan. |
| 3 | Konva transform | ⚠️ | Dependency terpasang; kanvas editor masih DOM/CSS (belum drag/rotate/resize). |
| 4 | Test route mutasi | ⚠️ | Test schema/render/deck/JWT/register ada; handler API lain dengan DB nyata belum. |
| 5 | Rate limit / MFA | ⬜ | Login belum punya keduanya; `/register` juga belum punya verifikasi email/captcha. |
| 6 | Manajemen user di Studio | ⬜ | Belum ada UI admin untuk menaikkan `viewer` → `editor`/`admin` atau menonaktifkan akun. |
| 7 | Rotasi kredensial DB lama | ⬜ | Password lama masih di `kcda.php` lokal (ignored). |
| 8 | Rollback plan teruji | ⚠️ | `DECK_SOURCE=baseline` tersedia tetapi belum diuji di produksi. |

---

## 3. Kondisi proses & mesin saat handoff

Semua proses lokal dihentikan agar PC aman dimatikan:

- Container lokal `dat-publication-db` — **stopped** (data tetap tersimpan di volume).
- Tidak ada `next dev`, worker lokal, atau proses build/push yang berjalan.
- Docker Desktop boleh dimatikan.
- Proses produksi tetap berjalan di server EasyPanel (bukan di PC ini): web, worker, dan DB produksi.
- Akses DB produksi (port sementara `exposePostgresService`) sudah **ditutup** (`exposedPort: 0`).
- Tag `/api/health` produksi terakhir: 200.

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

### 4.3 Build & push image (lokal, Wajib di PC)

```powershell
# pastikan Docker Desktop aktif dan sudah login Docker Hub (akun aasatech)
docker login
powershell -ExecutionPolicy Bypass -File scripts/build-push.ps1
# default image: aasatech/dat-publication, tag = git SHA + latest
```

Dockerfile: `npm ci --include=dev` + `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`,
install `chromium` via apt, `ENV CHROMIUM_PATH=/usr/bin/chromium`, `npm run build`, `CMD ["npm","start"]`.

Catatan: push ke Docker Hub sering terputus di layer besar (`broken pipe`/timeout) —
ulangi `docker push` beberapa kali; Docker melanjutkan layer yang sudah terkirim.

### 4.4 Deploy / update EasyPanel (project `m`)

Service yang sudah ada (jangan buat ulang):

| Service | Isi |
|---|---|
| `dat-publication` | web, image `aasatech/dat-publication:<tag>`, **tanpa port publik** |
| `dat-publication-worker` | image sama, `deploy.command: npm run worker`, `zeroDowntime: false` |
| `dat-publication-db` | PostgreSQL 17, db/user `dat_publication` |
| domain | `m-dat-publication.hgteop.easypanel.host` → port 3000 HTTPS |

Alur update rilis:

1. Build + push lokal (4.3), catat tag.
2. `updateAppSourceImage` (butuh `execute_destructive`) untuk web dan worker.
3. `deployAppService` untuk web dan worker.
4. Cek `GET /api/health` = 200.

Jebakan yang sudah ditemui:

- Port publik 3000 **bentrok** dengan panel EasyPanel → jangan tambahkan port publik.
- `createDomain` lewat MCP **wajib** menyertakan `id: ""`, jika tidak → HTTP 400.
- Migrasi DB produksi: `exposePostgresService` (mis. 55434) → jalankan migrasi/seed/impor →
  **tutup lagi** dengan `exposedPort: 0`.
- Ekspor 144 halaman di 1 vCPU ±12 menit; `EXPORT_TIMEOUT_MS=2700000` dan worker retry 3×.
- Bucket MinIO `dat-publication` privat; PDF diakses lewat presigned URL (bukan URL publik langsung).

---

## 5. File penting

| File | Fungsi |
|---|---|
| `AGENTS.md` | Aturan kerja agen |
| `STATUS.md` | Status fase & kondisi terkini |
| `PRD.md` | Kebutuhan & keputusan produk |
| `docs/adr/` | 7 keputusan teknis (0001–0007) |
| `docs/runbooks/deploy-easypanel.md` | Runbook deploy aktual (Docker Hub, project `m`) |
| `db/schema.ts` | Skema database |
| `db/seed.ts` | Admin + publikasi awal |
| `lib/render.ts` | Resolusi warisan halaman → induk → template |
| `lib/deck.ts` | Bundel deck + markdown Slidev |
| `lib/s3.ts` | Klien S3 + `ensureBucket()` + presigned URL |
| `components/DbPage.vue` | Renderer Slidev dari DB |
| `scripts/import-baseline.mjs` | Impor spans/gambar/tabel ke `pages.config` |
| `scripts/render-deck.ps1` | Render bertahap + retry (lokal) |
| `scripts/parity-gate.py` | Gate paritas renderer DB |
| `worker/index.ts` | Worker ekspor Slidev (retry, S3/local) |
| `scripts/build-push.ps1` | Build/push image lokal (Docker Hub) |
| `scripts/hub-report.mjs` | Lapor status ke hub |
| `.env` | Rahasia lokal (ignored) |
| `.env.example` | Template env tanpa secret |

---

## 6. Keamanan yang harus dijaga

- `.env`, `kcda.php`, `kcda_db.php`, dan PDF target **tidak boleh di-commit**.
- Repo publik sudah bersih dari secret di commit saat ini, tetapi password DB lama masih perlu **dirotasi**.
- `AUTH_SECRET` dan `S3_*` produksi hanya ada di env service EasyPanel — jangan tulis di dokumen/chat.
- Bucket MinIO `dat-publication` bersifat privat; gunakan presigned URL.
- Port DB produksi hanya dibuka sementara untuk migrasi, lalu ditutup.
- Jangan pernah build image di server EasyPanel.

---

## 7. Urutan pekerjaan yang disarankan untuk sesi berikutnya

1. **Publikasikan konten**: validasi tabel di studio lalu `publish` publikasi produksi;
   cek `/[region]/[year]` dan `/[region]/[year]/pdf` mengembalikan PDF.
2. **Backup**: jadwalkan backup Postgres + bucket MinIO di EasyPanel.
3. **Uji UI studio** di produksi: pohon halaman, reorder, induk, template, editor template.
4. **Konva transform** pada editor kanvas (drag/resize/rotate).
5. **Test route mutasi** dengan DB nyata (paling rawan bug form↔route).
6. **Rate limit/MFA** pada login.
7. **Rotasi** kredensial DB lama (`kcda.php`).
8. Setiap perubahan: `typecheck → lint → test → CHANGELOG → STATUS → npm run hub:report`, lalu commit & push.
9. Bila `lib/render.ts`/`DbPage.vue` berubah, ulangi `npm run export:baseline && npm run render:deck && npm run parity`.
10. Rilis berikutnya: build lokal → push Docker Hub → `updateAppSourceImage` → `deployAppService` → cek health.
