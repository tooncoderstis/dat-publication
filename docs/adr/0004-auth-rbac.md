# ADR 0004 — Autentikasi Email/Password + RBAC

- **Status**: accepted
- **Tanggal**: 2026-12-10
- **Konteks**: publik hanya-baca, studio internal untuk tim kecil. Tidak ada kebutuhan SSO organisasi pada fase ini.
- **Keputusan**: login email/password dengan hash bcrypt dan session cookie HttpOnly bertanda tangan (JWT). Role: `admin`, `editor`, `viewer`. Route mutasi memeriksa role di server. User awal dibuat lewat seed/env.
- **Alternatif**:
  - GitHub OAuth: praktis untuk tim developer, tetapi tidak semua editor punya akun GitHub.
  - Auth.js penuh: fleksibel, menambah konfigurasi; dapat dimigrasikan nanti.
- **Konsekuensi**:
  - Perlu pengelolaan user dan reset password manual pada fase awal.
  - Session harus dirotasi saat role berubah.
  - Tidak ada MFA pada fase ini; dicatat sebagai backlog keamanan.
