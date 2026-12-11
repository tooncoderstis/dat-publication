# Runbook — Deploy EasyPanel

Target: project EasyPanel `m` dengan service `dat-publication` (web), `dat-publication-worker`
(ekspor Slidev), dan `dat-publication-db` (PostgreSQL 17).
Image dari Docker Hub `aasatech/dat-publication`. **Tanpa build di server.**

## Prasyarat

- Image sudah dipush dari PC (`scripts/build-push.ps1`).
- `EASYPANEL_API_KEY` tersedia.
- Bucket MinIO `dat-publication` ada (worker membuatnya otomatis bila belum ada).
- MCP EasyPanel aktif (`https://<panel>/api/mcp`), atau CLI `easypanel` sebagai fallback.

## Alur MCP (utama)

1. `search_procedures` untuk nama prosedur terbaru (jangan menebak).
2. `listProjectsAndServices` → gunakan project `m`.
3. Buat `dat-publication-db` via `createPostgresService` (image `postgres:17`, db+user `dat_publication`).
4. Buka port DB sementara (`exposePostgresService`, mis. `55434`) → jalankan
   `npm run db:migrate`, `npm run db:seed`, `npm run db:import`, `npm run db:import:baseline`
   dengan `DATABASE_URL` produksi → tutup lagi (`exposedPort: 0`).
5. `createAppService` untuk `dat-publication`:
   - source `{ type: "image", image: "aasatech/dat-publication:<tag>" }`
   - **tanpa** port publik (domain langsung ke port 3000 internal; port 3000 host dipakai panel)
   - env: `DATABASE_URL`, `AUTH_SECRET`, `S3_*`, `CHROMIUM_PATH=/usr/bin/chromium`,
     `DECK_SOURCE=db`, `EXPORT_TIMEOUT_MS=2700000`. Jangan set `EXPORT_OUTPUT_DIR`
     di produksi (PDF harus ke S3).
6. `createAppService` untuk `dat-publication-worker` dari image yang sama,
   `deploy.command: npm run worker`, `zeroDowntime: false`.
7. `createDomain` untuk web: `m-dat-publication.hgteop.easypanel.host`, port 3000, HTTPS.
   Wajib menyertakan `id: ""` (validasi schema MCP).
8. `deployAppService` untuk web dan worker (prosedur ini butuh `execute_destructive`).
9. Verifikasi `GET https://<domain>/api/health` = 200 dan login studio.

## Catatan operasional

- Ekspor 144 halaman di 1 vCPU butuh ±30 menit; `EXPORT_TIMEOUT_MS` diset 45 menit dan
  worker mencoba ulang hingga 3 kali.
- `dat-publication-db` hanya boleh punya `exposedPort` selama migrasi; segera tutup.
- Container dapat diinspeksi via `getDockerContainers` dengan nama `m_<service>`
  (mis. `m_dat-publication-worker`).

## CLI fallback

Lihat `deploy/easypanel` pada skill `aasaprojectkit` atau gunakan `scripts/deploy-easypanel.mjs` (JSON-RPC MCP).

## Setelah deploy

- Catat tag image di `STATUS.md`.
- Jalankan `npm run hub:report` bila status fase berubah.
- Backup Postgres dan bucket S3 terjadwal.
