# Runbook — Build & Push Image dari PC Lokal

> **Jangan build di server EasyPanel.** Semua image dibangun di PC dengan Docker aktif.

## Prasyarat

- Docker Desktop aktif (Linux containers, `linux/amd64`).
- Login GHCR: `docker login ghcr.io` dengan token `write:packages`.
- Repo sudah memiliki commit (untuk tag SHA).

## Langkah

```powershell
# di root repo
powershell -ExecutionPolicy Bypass -File scripts/build-push.ps1
```

Skrip akan:
1. memeriksa Docker;
2. build image `ghcr.io/tooncoderstis/dat-publication:<sha>` dan `:latest`;
3. push kedua tag;
4. mencetak digest image.

## Verifikasi

```sh
docker image inspect ghcr.io/tooncoderstis/dat-publication:latest --format '{{.Id}}'
```

Catat tag/digest di `STATUS.md` sebagai versi produksi aktif.

## Troubleshooting

- `docker: command not found` → nyalakan Docker Desktop.
- `denied` saat push → login ulang GHCR dan pastikan token punya `write:packages`.
- Build lambat → layer dependency di-cache; jangan hapus cache tanpa alasan.
