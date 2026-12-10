# Runbook — Deploy EasyPanel

Project: `dat-publication` (service web + worker + PostgreSQL). Image dari GHCR. **Tanpa build di server.**

## Prasyarat

- Image sudah dipush dari PC (`scripts/build-push.ps1`).
- `EASYPANEL_API_KEY` tersedia.
- S3/MinIO bucket dan kredensial tersedia.
- MCP EasyPanel aktif (`https://<panel>/api/mcp`), atau CLI `easypanel` sebagai fallback.

## Alur MCP (utama)

1. `search_procedures` untuk nama prosedur terbaru (jangan menebak).
2. `listProjectsAndServices` → cek project `dat-publication`.
3. Bila belum ada:
   - `createProject` dengan nama `dat-publication`.
   - `createPostgresService` (simpan kredensial internal).
4. `createAppService` untuk `web`:
   - source `{ type: "image", image: "ghcr.io/tooncoderstis/dat-publication:<tag>" }`
   - env: `DATABASE_URL`, `AUTH_SECRET`, `S3_*`, `HUB_*`.
5. `createAppService` untuk `worker` dari image yang sama, command worker.
6. `createDomain` untuk web: `dat-publication.<wildcard-domain>`, port 3000, HTTPS.
7. Deploy web + worker.
8. Verifikasi `GET https://<domain>/api/health` = 200 dan login studio.

## CLI fallback

Lihat `deploy/easypanel` pada skill `aasaprojectkit` atau gunakan `scripts/deploy-easypanel.mjs` (JSON-RPC MCP).

## Setelah deploy

- Catat tag image di `STATUS.md`.
- Jalankan `npm run hub:report` bila status fase berubah.
- Backup Postgres dan bucket S3 terjadwal.
