# Security Policy

## Melaporkan kerentanan

Jangan buka issue publik untuk kerentanan. Hubungi pemelihara secara privat dan sertakan:

- langkah reproduksi,
- dampak,
- versi/commit,
- saran mitigasi bila ada.

## Praktik proyek

- Secret hanya di environment variable; `.env` di-ignore.
- Kredensial database lama yang pernah tertulis di `kcda.php` harus dirotasi.
- Bucket S3 privat; upload memakai presigned URL berumur pendek.
- Route studio memerlukan session dan role yang sesuai.
- Jalankan `npm audit` dan secret scan sebelum rilis.

## Dukungan versi

Hanya versi terbaru di `main` yang menerima perbaikan keamanan sampai ada kebijakan rilis formal.
