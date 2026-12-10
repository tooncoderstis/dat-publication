# PRD: Dat Publication — Studio Publikasi Statistik

**Status**: dikembangkan
**Versi dokumen**: 0.1
**Terkait**: `STATUS.md`, `CHANGELOG.md`, `docs/adr/`

> Dokumen ini menjawab **apa & kenapa**. Progres ada di `STATUS.md`, riwayat rilis di `CHANGELOG.md`, keputusan teknis di `docs/adr/`.

## 1. Ringkasan Produk

Dat Publication adalah aplikasi web untuk menyusun, memvalidasi, dan mengekspor publikasi statistik kecamatan (contoh: *Kecamatan Taba Penanjung Dalam Angka 2026*) yang saat ini masih dikerjakan lewat pipeline statis 144 halaman. Pipeline lama sudah menghasilkan PDF yang mendekati target, tetapi setiap perubahan halaman, background, gambar, atau data masih harus lewat file dan skrip.

Produk ini mengubah alur tersebut menjadi studio dinamis: pengguna memilih kecamatan dan tahun, memeriksa kelengkapan data per tabel, mengatur background dan gambar, memakai *parent page* sebagai template halaman, lalu mengekspor PDF final. Publik dapat membaca pratinjau publikasi yang sudah diterbitkan tanpa login.

Sasaran utama adalah tim kecil BPS/Aasa yang perlu memperbarui publikasi tahunan dengan cepat, konsisten, dan dapat diaudit.

## 2. Prinsip Desain Utama

- **Data adalah sumber kebenaran**: tabel dan angka berasal dari database, bukan diketik ulang di kanvas.
- **Template, bukan duplikasi**: satu *parent page* mengatur tata letak; halaman anak hanya mengisi konten.
- **Validasi sebelum ekspor**: PDF tidak boleh diekspor jika tabel wajib belum lengkap.
- **Publik hanya-baca**: studio dan mutasi data selalu memerlukan login.
- **Build lokal**: image Docker dibangun dan di-push dari PC pengembang; server hanya menarik image.
- **Dapat dipulihkan**: aset di S3/MinIO, data di PostgreSQL, hasil ekspor tersimpan dan berversi.

## 3. Peran Pengguna (Roles)

| Role | Deskripsi | Akses |
|---|---|---|
| Viewer | Masyarakat umum | Melihat publikasi terbit dan mengunduh PDF |
| Editor | Staf penyusun publikasi | Studio, edit halaman, upload aset, menjalankan validasi/ekspor |
| Admin | Penanggung jawab | Semua akses editor + kelola pengguna, kecamatan, tahun, publikasi |

## 4. Fase / Modul Pengembangan

```
FASE 0 → Tata kelola, dokumentasi, repo, CI, hub
FASE 1 → Skema database, autentikasi, RBAC, storage S3
FASE 2 → Impor data publikasi + halaman publik + validasi
FASE 3 → Studio: pohon halaman, parent template, kanvas background, upload gambar
FASE 4 → Worker ekspor Slidev, progres job, unduhan PDF
FASE 5 → Deploy EasyPanel (pull image), domain, healthcheck
BACKLOG → Kolaborasi realtime, komentar, riwayat versi halaman
```

### 4.1 Halaman Publik

- Rute `/[kecamatan]/[tahun]` menampilkan daftar halaman publikasi yang sudah terbit.
- Rute `/[kecamatan]/[tahun]/pdf` mengunduh hasil ekspor terakhir.
- **Acceptance criteria**: publikasi berstatus `published` dapat diakses tanpa login; publikasi `draft` mengembalikan 404.

### 4.2 Studio Halaman

- Pohon halaman per publikasi dengan urutan dan parent.
- *Parent page* menyimpan template: ukuran kanvas, background, blok placeholder.
- Halaman anak mewarisi template dan dapat menimpa background/gambar.
- **Acceptance criteria**: perubahan template terlihat pada halaman anak; urutan halaman dapat diubah.

### 4.3 Kanvas & Aset

- Kanvas berukuran 419,64 × 595,32 pt (A5).
- Background dapat berupa warna, gambar dari S3, atau kombinasi.
- Upload gambar memakai presigned URL ke S3/MinIO.
- **Acceptance criteria**: gambar terunggah, tampil di kanvas, dan tersimpan sebagai aset publikasi.

### 4.4 Validasi Data

- Filter kecamatan + tahun memuat snapshot data tabel.
- Setiap tabel wajib memiliki status: `lengkap`, `kurang`, `berlebih`, atau `kosong`.
- Validasi membandingkan jumlah baris/kolom dan field wajib terhadap skema tabel.
- **Acceptance criteria**: tombol ekspor nonaktif selama ada tabel wajib berstatus `kosong`/`kurang`.

### 4.5 Ekspor PDF

- Worker memanggil pipeline Slidev untuk merender publikasi.
- Job berjalan di background (`pg-boss`), progres disimpan di database.
- Hasil PDF diunggah ke S3 dan metadata disimpan.
- **Acceptance criteria**: job selesai < 10 menit untuk 144 halaman; PDF dapat diunduh; kegagalan tercatat dengan pesan.

## 5. Model Data (ERD)

```mermaid
erDiagram
  users ||--o{ publications : creates
  regions ||--o{ publications : has
  publications ||--o{ pages : contains
  page_templates ||--o{ pages : templates
  pages ||--o{ blocks : contains
  assets ||--o{ blocks : used_by
  publications ||--o{ data_snapshots : has
  publications ||--o{ export_jobs : produces
```

Tabel utama: `users`, `regions`, `publications`, `page_templates`, `pages`, `blocks`, `assets`, `data_snapshots`, `export_jobs`, `sessions`.

Constraint penting:
- `publications` unik pada (`region_id`, `year`, `edition`).
- `pages` unik pada (`publication_id`, `position`).
- `blocks` menyimpan `type`, `position`, `props` (JSONB).
- `export_jobs` menyimpan `status`, `progress`, `error`, `artifact_key`.

## 6. Non-Functional Requirements

- **Keamanan**: password bcrypt, session HttpOnly/SameSite, RBAC di route mutasi, validasi input Zod, presigned URL berumur pendek.
- **Reliabilitas**: job ekspor idempoten, retry maksimal 2 kali, healthcheck `/api/health`.
- **Performa**: halaman publik < 2 detik; studio < 3 detik untuk 200 halaman.
- **Aksesibilitas**: navigasi keyboard, kontras teks, label form.
- **Observability**: log job ekspor, status di studio, error tersimpan di database.

## 7. KPI & Metrik Keberhasilan

| Area | Metrik | Target |
|---|---|---|
| Validasi | Publikasi tanpa tabel kosong saat ekspor | 100% |
| Ekspor | Waktu render 144 halaman | < 10 menit |
| Operasional | Build image dari PC | < 15 menit |
| Keandalan | Job ekspor sukses | > 95% |

## 8. Kepatuhan & Keamanan

- Data yang dipublikasikan adalah data statistik publik; tidak ada data pribadi.
- Atribusi sumber BPS/instansi wajib dipertahankan pada halaman tabel.
- Kredensial database, S3, dan hub tidak boleh masuk repo publik.
- Sebelum repo dipublikasikan: rotasi password database yang sebelumnya tertulis di `kcda.php`, dan bersihkan contoh env.
- S3 bucket privat; akses publik hanya lewat aplikasi.

## 9. Risiko & Mitigasi

| # | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| 1 | Kredensial lama masuk git history | Kebocoran akses | Rotasi password + secret scan sebelum push pertama |
| 2 | Worker Chromium berat | Image besar, deploy lambat | Build lokal, layer caching, batasi resource worker |
| 3 | Data antar kecamatan tidak lengkap | Ekspor gagal | Validasi wajib + status per tabel |
| 4 | Perbedaan rendering PDF | Publikasi tidak konsisten | Baseline 144 halaman + verifikasi parity |
| 5 | Kehilangan aset | Halaman rusak | Bucket S3 + backup terjadwal |

## 10. Out of Scope

- Kolaborasi realtime multi-kursor.
- Aplikasi mobile native.
- Pengelolaan data mentah BPS di luar tabel publikasi.
- Pembayaran atau langganan.

## 11. Ringkasan Keputusan

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Stack | Next.js 15 + React + Konva + PostgreSQL + Drizzle |
| 2 | Render PDF | Worker memanggil Slidev CLI |
| 3 | Aset | S3/MinIO yang sudah tersedia |
| 4 | Auth | Email/password + RBAC |
| 5 | Build | Hanya di PC lokal, CI tes saja |
| 6 | Deploy | EasyPanel pull image GHCR |
| 7 | Hub | Proyek `dat-publication` |

## 12. Status Implementasi

Legenda: ✅ selesai · 🔄 sebagian · ⬜ belum.

| Modul | Status | Keterangan |
|---|---|---|
| Tata kelola, dokumen, ADR, repo, CI, hub | ✅ | Repo publik, CI lulus, hub terhubung |
| Skema database + migrasi | ✅ | 9 tabel, migrasi Drizzle |
| Auth email/password + RBAC | ✅ | Session JWT, middleware studio/API |
| Halaman publik + unduh PDF | ✅ | `/[region]/[year]`, hanya status published |
| Impor baseline 144 halaman + 47 tabel | ✅ | DB lokal terisi dan tervalidasi |
| Validasi tabel sebelum ekspor | ✅ | 47 lengkap, ekspor diblokir bila kosong/kurang |
| Studio daftar/detail publikasi | ✅ | Termasuk aksi ekspor/terbitkan |
| Editor kanvas + upload S3 | 🔄 | Editor DOM/CSS, presigned upload; Konva transform belum |
| Template halaman (parent/child) | 🔄 | Tabel `page_templates` ada; inheritance belum diterapkan |
| Worker ekspor Slidev | 🔄 | Kode selesai, E2E belum diuji |
| Build image GHCR | ⬜ | Build lokal terakhir dihentikan; Dockerfile siap |
| Deploy EasyPanel + domain | ⬜ | Project `dat-publication` kena limit; disepakati project `m` |
| Env S3 produksi | ⬜ | Bucket siap, nilai env belum diisi |
| Test route mutasi dengan DB | ⬜ | Test schema/validation/JWT sudah ada |
| Rotasi kredensial DB lama | ⬜ | Wajib sebelum repo dipakai lebih luas |

Rincian langkah lanjutan ada di [`HANDOFF.md`](HANDOFF.md).
