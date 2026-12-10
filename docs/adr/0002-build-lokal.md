# ADR 0002 — Build Image Hanya di PC Lokal

- **Status**: accepted
- **Tanggal**: 2026-12-10
- **Konteks**: server EasyPanel tidak boleh dipakai untuk build. Build harus dapat direproduksi dan image harus siap pull.
- **Keputusan**: image `linux/amd64` dibangun dan dipush dari PC pengembang lewat `scripts/build-push.ps1` ke GHCR. GitHub Actions hanya menjalankan lint, typecheck, dan test; tidak membangun image. EasyPanel hanya menarik image.
- **Alternatif**:
  - GitHub Actions build image: lebih otomatis, tetapi melanggar batasan build lokal.
  - Build di server EasyPanel: ditolak karena membebani server dan tidak reproducible.
- **Konsekuensi**:
  - Rilis bergantung pada PC dengan Docker aktif.
  - Perlu tag image yang jelas (`latest` + commit SHA) dan verifikasi digest.
  - CI tetap menjaga kualitas kode tanpa memerlukan registry.
