# ADR 0007 — Discovery Produk, Registry, dan Target Deploy

- **Status**: accepted
- **Tanggal**: 2026-12-11
- **Konteks**:
  - Proyek sudah berjalan (fase 0–4) tetapi keputusan produk dan target deploy belum dicatat eksplisit dalam satu ADR: domain, pengguna, regulasi, registry image, project EasyPanel, domain publik, dan object storage produksi.
  - Ada beberapa project EasyPanel (`m`, `simdasi`, `pss`) dan dua registry yang dipakai organisasi (GHCR `tooncoderstis`, Docker Hub `aasatech`).
  - Skill `aasaprojectkit` mewajibkan build image hanya di PC lokal, deploy programatik via MCP/CLI, dan pencatatan keputusan sebagai ADR.

- **Discovery**:
  - **Tujuan/domain**: studio publikasi statistik kecamatan (Publikasi "Kecamatan … Dalam Angka"), menggantikan pipeline PHP statis + Slidev manual dengan aplikasi web berbasis data.
  - **Pengguna**:
    - Publik — hanya-baca halaman publikasi dan unduhan PDF.
    - Editor — menyunting halaman, template, blok, dan mengimpor data.
    - Admin — mengelola publikasi, aset, RBAC, dan ekspor.
  - **Target deploy**: EasyPanel, image dari registry, tanpa build di server.
  - **Tim**: kecil (1 pengembang + agen), sehingga dipilih stack tunggal (Next.js) alih-alih pemisahan backend/frontend.
  - **Regulasi**: data statistik publik (bukan data pribadi), tetap mengikuti UU PDP No. 27/2022 untuk akun studio (email, password hash), audit trail ekspor, dan residensi data di server sendiri.

- **Keputusan**:
  1. **Registry**: Docker Hub `aasatech/dat-publication` (konsisten dengan mayoritas service di project `m`). Image dibangun dan dipush dari PC lokal dengan `--platform linux/amd64`.
  2. **Project EasyPanel**: `m`, dengan service `dat-publication` (web, port 3000), `dat-publication-worker` (command `npm run worker`), dan `dat-publication-db` (PostgreSQL).
  3. **Domain publik**: `m-dat-publication.hgteop.easypanel.host`, HTTPS, mengikuti pola domain service lain di project `m`.
  4. **Object storage produksi**: service MinIO yang sudah ada di project `m` (endpoint internal `m_minio:9000`), bucket baru `dat-publication`.
  5. **Rahasia**: nilai `AUTH_SECRET` dan kredensial S3 diisi ke env service lewat MCP `updateAppEnv`, tidak pernah ditulis ke repo atau dokumen.

- **Alternatif**:
  - GHCR `ghcr.io/tooncoderstis/dat-publication`: konsisten dengan repo publik portofolio, tetapi mayoritas service `m` memakai Docker Hub → dua registry menambah beban operasional.
  - Project `pss`/`simdasi`: menambah isolasi, tetapi memecah pemantauan dan pemakaian MinIO yang sudah ada.
  - S3 eksternal: lebih tahan lama, tetapi menambah biaya dan kredensial baru tanpa kebutuhan saat ini.

- **Konsekuensi**:
  - Push image membutuhkan login Docker Hub di PC lokal; CI tetap hanya lint/typecheck/test (tanpa build).
  - Deploy selalu dua langkah: build+push lokal, lalu `deployAppService` via MCP.
  - Bucket `dat-publication` harus dibuat di MinIO dan kebijakan akses publik untuk aset `ref/*` dipertahankan agar halaman publik tetap menampilkan gambar.
  - Rotasi `AUTH_SECRET`/kredensial MinIO dilakukan di panel; tidak ada salinan di repo.
