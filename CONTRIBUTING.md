# Contributing

Terima kasih sudah berkontribusi.

## Alur

1. Buat branch dari `main` (`feat/...`, `fix/...`, `docs/...`).
2. Ikuti DoD: kode + test + formatter + CHANGELOG + STATUS (+ ADR bila keputusan).
3. Jalankan `npm run lint && npm test && npm run build`.
4. Buat PR dengan deskripsi perubahan dan cara uji.
5. Commit memakai Conventional Commits.

## Aturan

- Jangan commit secret, `.env`, `kcda.php`, atau PDF target.
- Setiap route/endpoint yang mengubah data wajib punya test.
- Perubahan UI harus menyertakan screenshot.
- Jangan mengubah baseline 144 halaman tanpa menjalankan `npm run verify`.
