# AGENTS — Dat Publication

## Project Bootstrap (WAJIB DIBACA DULU)

> Hemat token & jaga konteks antar sesi. Urutan baca:
> 1. `STATUS.md` — kondisi & pekerjaan terkini (satu-satunya sumber kebenaran progres).
> 2. `PRD.md` — **jangan baca penuh**; hanya buka section yang relevan.
> 3. `docs/adr/` — 1–2 ADR terkait perubahan.
> 4. Ekor `CHANGELOG.md` bila perlu konteks rilis.

Aturan kerja:
- Ikuti DoD: `kode → test → formatter → entri CHANGELOG → update STATUS → ADR bila keputusan → npm run hub:report`.
- **Mulai fase**: ubah baris fase di `STATUS.md` menjadi 🔄 lalu `npm run hub:report`. **Fase selesai**: ubah menjadi ✅ lalu jalankan lagi.
- Conventional Commits; jangan commit rahasia (`.env` di-ignore).
- Setiap route/endpoint ber-mutasi harus punya test.
- **Build image hanya di PC lokal** (`scripts/build-push.ps1`). Jangan build di server EasyPanel. CI hanya lint/typecheck/test.
- Deploy EasyPanel dilakukan programatik (MCP/CLI), bukan klik UI.
- Jangan mengubah `kcda.php` tanpa alasan kuat; jangan pernah menambahkan kredensial ke file yang di-commit.

## Peta proyek

- `app/` — Next.js App Router (publik, studio, API).
- `db/` — skema Drizzle, migrasi, seed.
- `lib/` — auth, S3, validasi, job.
- `worker/` — proses ekspor Slidev.
- `components/` — komponen UI dan halaman (termasuk baseline tabel).
- `scripts/` — pipeline data, build/push, hub.
- `data/`, `reference/`, `public/ref/` — artefak pipeline (sebagian generated).

## Perintah penting

```sh
npm run dev          # Next.js
npm run dev:slides   # Slidev baseline
npm test
npm run lint
npm run build
npm run export
npm run verify
npm run hub:report
```
