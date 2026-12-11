# Dokumentasi

Index dokumen proyek. Mulai dari `STATUS.md` untuk kondisi terkini.

| Dokumen | Isi |
|---|---|
| [`../PRD.md`](../PRD.md) | Kebutuhan produk, peran, fase, model data |
| [`../STATUS.md`](../STATUS.md) | Status & progres terkini (sumber kebenaran) |
| [`../CHANGELOG.md`](../CHANGELOG.md) | Riwayat perubahan |
| [`../HANDOFF.md`](../HANDOFF.md) | Handoff lengkap antar sesi |
| [`adr/`](adr/) | Keputusan arsitektur |
| [`runbooks/`](runbooks/) | Prosedur operasional |

## Runbook

- [`runbooks/local-build.md`](runbooks/local-build.md) — build & push image dari PC.
- [`runbooks/deploy-easypanel.md`](runbooks/deploy-easypanel.md) — provisioning/deploy via MCP/CLI.
- [`runbooks/export-pdf.md`](runbooks/export-pdf.md) — ekspor dan verifikasi PDF.

## Aturan dokumentasi

- Jangan simpan kredensial di dokumen mana pun.
- Setiap keputusan teknis baru → ADR.
- Setiap rilis → entri CHANGELOG + update STATUS.
