# PRODUCT REQUIREMENT DOCUMENT (PRD)
# SIDESA — Sistem Informasi Pelayanan Administrasi Surat Desa

| Informasi | Keterangan |
|---|---|
| Nama produk | SIDESA |
| Kepanjangan | Sistem Informasi Pelayanan Administrasi Surat Desa |
| Kategori | Smart Village / Digital Government |
| Platform | Web Application |
| Frontend | React / JavaScript |
| Backend | Rust dengan Axum |
| Database | PostgreSQL |
| Akses database | SQLx |
| Versi dokumen | 1.0 |
| Status | Draft tervalidasi secara analisis |

> **Catatan status:** PRD ini merupakan baseline kebutuhan berdasarkan brainstorming. Validasi analisis dalam dokumen ini bukan bukti bahwa aplikasi telah dibangun atau diuji. Alur operasional, format surat, kewenangan, dan persyaratan harus dikonfirmasi dengan pemerintah desa sasaran sebelum implementasi.

---

## 1. Pendahuluan

### 1.1 Latar Belakang

Pelayanan administrasi surat merupakan salah satu bentuk pelayanan publik yang diselenggarakan oleh pemerintah desa. Proses pelayanan yang masih dilakukan secara manual dapat menimbulkan kendala, seperti lamanya proses pengajuan, kesulitan pencarian arsip, kesalahan penginputan data, serta keterbatasan informasi mengenai status permohonan masyarakat.

SIDESA dikembangkan sebagai aplikasi berbasis web untuk mendigitalisasi proses pelayanan administrasi surat secara terintegrasi. Masyarakat dapat mengajukan surat secara online, mengunggah dokumen persyaratan, memantau status permohonan, dan mengunduh surat yang telah diterbitkan. Perangkat desa dapat mengelola data penduduk, memverifikasi permohonan, membuat draft surat, memproses persetujuan, serta menyimpan arsip administrasi secara digital.

### 1.2 Tujuan Produk

1. Meningkatkan efisiensi pelayanan administrasi surat desa.
2. Mempermudah masyarakat mengajukan permohonan surat secara online.
3. Mengurangi pencatatan dan pembuatan surat secara manual.
4. Memperjelas proses verifikasi dan persetujuan surat.
5. Menyediakan pelacakan status permohonan.
6. Meningkatkan keteraturan dan keamanan arsip surat.
7. Menyediakan laporan pelayanan administrasi secara terstruktur.

### 1.3 Visi Produk

Menjadi sistem pelayanan administrasi desa berbasis digital yang mudah digunakan, transparan, aman, dan mendukung peningkatan kualitas pelayanan publik menuju Smart Village.

## 2. Identifikasi Permasalahan

| No. | Permasalahan | Dampak |
|---|---|---|
| 1 | Pengajuan surat masih dilakukan secara manual | Masyarakat harus datang ke kantor desa |
| 2 | Pemeriksaan dokumen dilakukan secara manual | Proses pelayanan dapat memerlukan waktu lebih lama |
| 3 | Tidak tersedia pelacakan permohonan | Masyarakat kesulitan mengetahui status |
| 4 | Pengetikan surat dilakukan berulang | Risiko kesalahan data meningkat |
| 5 | Arsip disimpan secara manual atau tidak terpusat | Dokumen sulit ditemukan |
| 6 | Rekapitulasi laporan dilakukan manual | Evaluasi pelayanan kurang efisien |
| 7 | Riwayat aktivitas tidak terdokumentasi dengan baik | Perubahan data sulit ditelusuri |

### 2.1 Solusi yang Ditawarkan

SIDESA menyediakan satu platform terintegrasi untuk mengelola tahapan pelayanan administrasi surat, mulai dari pengajuan masyarakat, pemeriksaan persyaratan, verifikasi operator, pembuatan draft, persetujuan pejabat berwenang, penerbitan, hingga pengarsipan dokumen.

## 3. Target Pengguna dan Stakeholder

SIDESA memiliki empat kelompok pengguna utama.

| Role | Deskripsi | Tanggung jawab |
|---|---|---|
| Masyarakat | Penduduk yang menggunakan layanan | Mengajukan dan memantau permohonan surat |
| Operator Desa | Petugas administrasi | Memverifikasi data, membuat draft, dan mengelola arsip |
| Kepala Desa | Pejabat yang berwenang | Memeriksa dan menyetujui atau menolak surat |
| Super Admin | Pengelola aplikasi | Mengelola akun, role, konfigurasi, dan audit log |

### 3.1 Hak Akses Pengguna

| Fitur | Masyarakat | Operator | Kepala Desa | Super Admin |
|---|:---:|:---:|:---:|:---:|
| Login dan logout | ✓ | ✓ | ✓ | ✓ |
| Mengelola profil sendiri | ✓ | ✓ | ✓ | ✓ |
| Mengelola data penduduk | – | ✓ | – | ✓ |
| Mengajukan surat | ✓ | – | – | – |
| Verifikasi permohonan | – | ✓ | – | – |
| Membuat draft surat | – | ✓ | – | – |
| Approval surat | – | – | ✓ | – |
| Melihat status permohonan | ✓ | ✓ | ✓ | ✓ |
| Mengunduh surat final | ✓* | ✓ | ✓ | ✓ |
| Mengelola arsip | – | ✓ | Lihat | ✓ |
| Melihat laporan pelayanan | Riwayat sendiri | ✓ | ✓ | ✓ |
| Mengelola pengguna | – | – | – | ✓ |
| Mengelola jenis dan template surat | – | ✓** | – | ✓ |
| Melihat audit log | – | Terbatas | Terbatas | ✓ |

Keterangan:
- `*` Masyarakat hanya dapat mengunduh surat final miliknya sendiri.
- `**` Pengelolaan template oleh operator hanya jika diberikan kewenangan oleh Super Admin.
- Hak akses wajib diterapkan di backend, bukan hanya dengan menyembunyikan menu pada frontend.
- Super Admin tidak otomatis memiliki kewenangan mengesahkan surat.

## 4. Ruang Lingkup Produk

### 4.1 In Scope

Fitur yang termasuk dalam pengembangan versi pertama:

1. Registrasi dan login pengguna.
2. Manajemen data penduduk.
3. Pengajuan administrasi surat secara online.
4. Pengelolaan jenis surat dan persyaratan.
5. Unggah dokumen pendukung.
6. Verifikasi permohonan oleh operator.
7. Pembuatan draft surat berdasarkan template.
8. Persetujuan kepala desa atau pejabat yang berwenang.
9. Pelacakan status permohonan.
10. Unduh surat final dalam format PDF.
11. Pengarsipan dokumen digital.
12. Notifikasi perubahan status di dalam aplikasi.
13. Dashboard statistik pelayanan.
14. Laporan administrasi.
15. Audit log aktivitas pengguna.
16. QR Code untuk membuka halaman verifikasi surat.

### 4.2 Out of Scope

Fitur berikut tidak termasuk implementasi utama versi pertama:

- Integrasi otomatis dengan database Dukcapil.
- Integrasi langsung dengan sistem pemerintahan pusat.
- Aplikasi Android dan iOS native.
- Pembayaran online.
- Verifikasi identitas menggunakan kecerdasan buatan.
- Tanda tangan elektronik tersertifikasi, kecuali ditambahkan sebagai integrasi terpisah.
- Pengiriman WhatsApp otomatis, kecuali diputuskan sebagai kebutuhan tambahan.

## 5. Kebutuhan Fungsional (Functional Requirements)

Prioritas:
- **Must Have:** wajib tersedia untuk rilis awal.
- **Should Have:** penting, tetapi dapat dijadwalkan setelah fungsi inti.
- **Could Have:** tambahan jika waktu dan sumber daya memungkinkan.

### 5.1 Modul Authentication dan Authorization

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-001 | Sistem menyediakan registrasi akun masyarakat | Must Have |
| FR-002 | Sistem menyediakan login dan logout | Must Have |
| FR-003 | Sistem melakukan autentikasi menggunakan JWT | Must Have |
| FR-004 | Sistem membatasi akses berdasarkan role pengguna (RBAC) | Must Have |
| FR-005 | Sistem menyediakan perubahan password | Must Have |
| FR-006 | Admin dapat mengaktifkan atau menonaktifkan akun | Should Have |

### 5.2 Modul Manajemen Data Penduduk

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-007 | Operator dapat menambahkan data penduduk | Must Have |
| FR-008 | Operator dapat memperbarui data penduduk sesuai kewenangan | Must Have |
| FR-009 | Operator dapat melihat detail data penduduk | Must Have |
| FR-010 | Operator dapat mencari penduduk berdasarkan NIK atau nama | Must Have |
| FR-011 | Sistem dapat menghubungkan akun masyarakat dengan data penduduk yang telah diverifikasi | Must Have |

### 5.3 Modul Pengajuan Surat

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-012 | Masyarakat dapat melihat jenis surat yang tersedia | Must Have |
| FR-013 | Masyarakat dapat melihat persyaratan setiap jenis surat | Must Have |
| FR-014 | Masyarakat dapat mengisi formulir permohonan | Must Have |
| FR-015 | Masyarakat dapat mengunggah dokumen persyaratan | Must Have |
| FR-016 | Sistem menghasilkan nomor registrasi permohonan yang unik | Must Have |
| FR-017 | Masyarakat dapat melihat riwayat pengajuan miliknya | Must Have |
| FR-018 | Sistem memvalidasi kelengkapan formulir dan file | Must Have |

### 5.4 Modul Verifikasi Permohonan

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-019 | Operator dapat melihat daftar permohonan masuk | Must Have |
| FR-020 | Operator dapat memeriksa data pengajuan | Must Have |
| FR-021 | Operator dapat memeriksa dokumen persyaratan | Must Have |
| FR-022 | Operator dapat meloloskan verifikasi atau mengembalikan permohonan untuk diperbaiki | Must Have |
| FR-023 | Operator dapat memberikan catatan kekurangan dokumen | Must Have |
| FR-024 | Sistem menyimpan riwayat verifikasi | Must Have |

### 5.5 Modul Pembuatan Surat

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-025 | Operator dapat membuat draft surat berdasarkan template | Must Have |
| FR-026 | Sistem mengisi data draft secara otomatis berdasarkan data permohonan | Must Have |
| FR-027 | Sistem menghasilkan nomor surat berdasarkan aturan penomoran desa yang dikonfigurasi | Must Have |
| FR-028 | Sistem menghasilkan dokumen draft dan final dalam format PDF | Must Have |
| FR-029 | Sistem menyimpan versi draft dan final surat | Should Have |

### 5.6 Modul Approval

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-030 | Kepala desa atau pejabat berwenang dapat melihat daftar draft yang menunggu persetujuan | Must Have |
| FR-031 | Pejabat berwenang dapat memeriksa draft surat | Must Have |
| FR-032 | Pejabat berwenang dapat menyetujui surat | Must Have |
| FR-033 | Pejabat berwenang dapat menolak surat dengan alasan | Must Have |
| FR-034 | Sistem mencatat waktu dan identitas pemberi persetujuan | Must Have |
| FR-035 | Sistem mencegah penerbitan surat final sebelum persetujuan yang diwajibkan | Must Have |

### 5.7 Modul Tracking dan Notification

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-036 | Masyarakat dapat melihat status permohonan miliknya | Must Have |
| FR-037 | Sistem menyediakan timeline proses permohonan | Must Have |
| FR-038 | Sistem memberikan notifikasi dalam aplikasi ketika status berubah | Should Have |
| FR-039 | Masyarakat dapat melihat catatan perbaikan permohonan | Must Have |

### 5.8 Modul Digital Archive

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-040 | Sistem menyimpan surat yang telah diterbitkan | Must Have |
| FR-041 | Operator dapat mencari arsip berdasarkan nomor surat | Must Have |
| FR-042 | Operator dapat mencari arsip berdasarkan nama dan tanggal | Must Have |
| FR-043 | Sistem menyediakan akses unduh dokumen sesuai hak akses | Must Have |
| FR-044 | Sistem menyimpan riwayat perubahan dokumen | Should Have |

### 5.9 Modul Reporting dan Audit Log

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-045 | Sistem menampilkan statistik permohonan surat | Must Have |
| FR-046 | Sistem menampilkan jumlah surat selesai, tertunda, dan ditolak | Must Have |
| FR-047 | Sistem menyediakan laporan berdasarkan periode | Should Have |
| FR-048 | Sistem dapat mengekspor laporan ke PDF atau Excel | Should Have |
| FR-049 | Sistem mencatat aktivitas penting pengguna | Must Have |
| FR-050 | Super Admin dapat melihat audit log | Must Have |

### 5.10 Modul QR Code Verification

| ID | Kebutuhan fungsional | Prioritas |
|---|---|---|
| FR-051 | Sistem menghasilkan QR Code untuk surat final | Should Have |
| FR-052 | Sistem menyediakan halaman verifikasi surat melalui QR Code | Should Have |
| FR-053 | Sistem menampilkan status validitas dokumen tanpa membuka data pribadi yang tidak diperlukan | Should Have |

## 6. Kebutuhan Non-Fungsional (Non-Functional Requirements)

| ID | Kategori | Kebutuhan |
|---|---|---|
| NFR-001 | Security | Password disimpan menggunakan algoritma hashing password yang kuat, seperti Argon2id |
| NFR-002 | Security | Autentikasi dan otorisasi diterapkan dan diperiksa di backend |
| NFR-003 | Security | Sistem menggunakan HTTPS pada lingkungan produksi |
| NFR-004 | Security | Dokumen pribadi hanya dapat diakses pihak yang berwenang |
| NFR-005 | Performance | Target 95% permintaan API standar selesai maksimal 2 detik pada kondisi pengujian yang disepakati |
| NFR-006 | Performance | Target awal mendukung 100 pengguna aktif bersamaan pada pengujian beban |
| NFR-007 | Usability | Antarmuka mudah dipahami oleh masyarakat dengan tingkat literasi digital beragam |
| NFR-008 | Responsive | Sistem dapat digunakan melalui desktop, tablet, dan smartphone |
| NFR-009 | Reliability | Transaksi permohonan dan persetujuan harus konsisten |
| NFR-010 | Backup | Database memiliki mekanisme pencadangan berkala dan prosedur pemulihan |
| NFR-011 | Maintainability | Kode backend disusun secara modular dan terdokumentasi |
| NFR-012 | Compatibility | Sistem dapat digunakan pada browser modern |
| NFR-013 | Auditability | Aktivitas penting dapat ditelusuri melalui audit log |

> Target performa dan kapasitas di atas adalah target awal desain, bukan hasil pengukuran sistem yang telah berjalan. Target perlu dikonfirmasi melalui pengujian beban.

## 7. Business Rules (Aturan Bisnis)

| ID | Aturan bisnis |
|---|---|
| BR-001 | Setiap pengguna masyarakat harus memiliki akun terdaftar |
| BR-002 | Pengajuan surat hanya dapat dilakukan oleh pengguna yang identitas penduduknya telah diverifikasi |
| BR-003 | Setiap jenis surat memiliki persyaratan yang dapat berbeda |
| BR-004 | Permohonan harus memiliki dokumen persyaratan yang diwajibkan |
| BR-005 | Permohonan yang belum lengkap dikembalikan kepada masyarakat untuk diperbaiki |
| BR-006 | Setiap permohonan memiliki nomor registrasi unik |
| BR-007 | Setiap surat yang diterbitkan memiliki nomor surat sesuai ketentuan desa |
| BR-008 | Surat harus melalui verifikasi sebelum diteruskan ke tahap persetujuan |
| BR-009 | Surat final hanya dapat diterbitkan setelah persetujuan pejabat yang berwenang |
| BR-010 | Setiap perubahan status dicatat dalam riwayat permohonan |
| BR-011 | Dokumen final tidak boleh diubah tanpa prosedur revisi yang tercatat |
| BR-012 | Pengguna hanya dapat mengakses data sesuai kewenangannya |
| BR-013 | Penolakan permohonan atau draft harus disertai alasan |
| BR-014 | QR Code hanya menjadi sarana pemeriksaan status/informasi dokumen dan tidak dengan sendirinya menggantikan tanda tangan elektronik yang sah |

## 8. Status dan Workflow Permohonan

### 8.1 Definisi Status

| Status | Keterangan |
|---|---|
| Draft | Permohonan belum dikirim |
| Diajukan | Permohonan telah dikirim |
| Dalam Verifikasi | Sedang diperiksa operator |
| Perlu Perbaikan | Data atau dokumen perlu diperbaiki |
| Terverifikasi | Permohonan lolos pemeriksaan operator |
| Draft Surat | Draft surat telah dibuat untuk diperiksa |
| Menunggu Persetujuan | Draft menunggu keputusan pejabat berwenang |
| Ditolak | Permohonan atau draft ditolak dengan alasan |
| Disetujui | Draft surat telah disetujui |
| Selesai | Surat final telah diterbitkan dan diarsipkan |

### 8.2 Alur Utama

1. Masyarakat membuat atau membuka akun.
2. Identitas penduduk diverifikasi sesuai prosedur desa.
3. Masyarakat memilih jenis surat dan membaca persyaratan.
4. Masyarakat mengisi formulir dan mengunggah dokumen.
5. Sistem memvalidasi format dan kelengkapan awal.
6. Masyarakat mengirim permohonan.
7. Operator memeriksa data dan dokumen.
8. Jika perlu perbaikan, permohonan dikembalikan dengan catatan.
9. Jika lolos verifikasi, operator membuat draft surat.
10. Kepala desa atau pejabat yang berwenang memeriksa dan menyetujui atau menolak draft.
11. Setelah persetujuan, sistem menerbitkan dokumen final sesuai prosedur.
12. Dokumen final diarsipkan dan masyarakat diberi notifikasi.
13. Masyarakat mengunduh surat final miliknya.

### 8.3 Aturan Transisi Status

- `Draft` → `Diajukan`: dilakukan masyarakat.
- `Diajukan` → `Dalam Verifikasi`: dilakukan sistem atau antrean kerja operator.
- `Dalam Verifikasi` → `Perlu Perbaikan`: dilakukan operator.
- `Perlu Perbaikan` → `Diajukan`: dilakukan masyarakat setelah revisi.
- `Dalam Verifikasi` → `Terverifikasi`: dilakukan operator.
- `Terverifikasi` → `Draft Surat`: dilakukan operator setelah membuat draft.
- `Draft Surat` → `Menunggu Persetujuan`: dilakukan operator setelah draft siap diperiksa.
- `Menunggu Persetujuan` → `Disetujui` atau `Ditolak`: dilakukan pejabat berwenang.
- `Disetujui` → `Selesai`: dilakukan setelah dokumen final diterbitkan dan diarsipkan.

Penolakan pada tahap verifikasi dapat dicatat sebagai keputusan penolakan dengan alasan. Status terminal tidak boleh diubah sembarangan; pengajuan ulang atau pembukaan kembali harus mengikuti prosedur yang ditentukan desa.

## 9. User Stories dan Acceptance Criteria

| ID | User Story | Acceptance Criteria |
|---|---|---|
| US-001 | Sebagai masyarakat, saya ingin mengajukan surat online | Pengajuan tersimpan dan memperoleh nomor registrasi |
| US-002 | Sebagai masyarakat, saya ingin mengunggah persyaratan | File yang valid tersimpan dan dapat diperiksa operator |
| US-003 | Sebagai masyarakat, saya ingin melacak permohonan | Sistem menampilkan status dan timeline permohonan milik pengguna |
| US-004 | Sebagai operator, saya ingin memverifikasi surat | Operator dapat meloloskan verifikasi atau meminta perbaikan disertai catatan |
| US-005 | Sebagai operator, saya ingin membuat draft surat | Draft terbentuk menggunakan template dan data permohonan |
| US-006 | Sebagai kepala desa, saya ingin menyetujui surat | Keputusan, identitas pemberi keputusan, dan waktu tersimpan |
| US-007 | Sebagai Super Admin, saya ingin mengelola akun | Data akun dan role dapat dikelola sesuai kewenangan |
| US-008 | Sebagai operator, saya ingin mencari arsip | Arsip dapat ditemukan menggunakan kata kunci dan filter yang tersedia |

## 10. Rancangan Database Awal

Database menggunakan PostgreSQL dengan rancangan tabel konseptual berikut.

| Tabel | Atribut utama |
|---|---|
| roles | id, role_name |
| users | id, role_id, name, email, password_hash, status |
| residents | id, user_id, nik, name, address, birth_date |
| letter_types | id, name, description, is_active |
| letter_requirements | id, letter_type_id, requirement_name, is_required |
| letter_requests | id, resident_id, letter_type_id, registration_number, status |
| uploaded_documents | id, request_id, file_name, file_path, mime_type |
| letter_templates | id, letter_type_id, template_name, template_content |
| letters | id, request_id, letter_number, document_path, version, status |
| approvals | id, letter_id, approver_id, decision, notes, approved_at |
| notifications | id, user_id, message, is_read, created_at |
| activity_logs | id, user_id, action, entity_type, entity_id, created_at |
| request_histories | id, request_id, old_status, new_status, changed_by, notes, created_at |

### 10.1 Relasi Utama

- Satu role dapat dimiliki banyak pengguna.
- Satu penduduk dapat dihubungkan dengan satu akun masyarakat, sesuai kebijakan identitas akun.
- Satu penduduk dapat mengajukan banyak permohonan.
- Satu jenis surat dapat memiliki banyak persyaratan.
- Satu permohonan dapat memiliki banyak dokumen.
- Satu permohonan dapat menghasilkan satu atau lebih versi dokumen surat.
- Satu surat dapat memiliki riwayat persetujuan.
- Satu permohonan memiliki banyak catatan perubahan status.

Rancangan ini masih konseptual. Desain teknis perlu menetapkan primary key, foreign key, unique constraint, indeks, aturan penghapusan, relasi versi dokumen, serta strategi penyimpanan file. NIK harus diperlakukan sebagai data pribadi dan tidak ditampilkan atau dicatat secara berlebihan.

## 11. Rancangan Arsitektur Sistem

### 11.1 Lapisan Sistem

1. **Presentation Layer:** React/JavaScript untuk portal masyarakat dan dashboard petugas.
2. **Application Layer:** Rust dengan Axum untuk REST API, autentikasi, otorisasi, validasi, workflow, dan pembuatan dokumen.
3. **Data Layer:** PostgreSQL untuk menyimpan data pengguna, penduduk, permohonan, persetujuan, dan metadata arsip.
4. **File Storage:** Penyimpanan privat untuk dokumen persyaratan dan PDF surat.

### 11.2 Teknologi

| Komponen | Teknologi |
|---|---|
| Frontend | React, HTML, CSS, JavaScript |
| Backend | Rust |
| Framework backend | Axum |
| Database | PostgreSQL |
| Database access | SQLx |
| Authentication | JWT |
| Password hashing | Argon2id |
| Authorization | RBAC |
| Dokumen | PDF Generator |
| QR Code | QR Code Library |
| Pengujian | Rust unit test dan API integration test |
| Deployment | Docker |

## 12. Validasi Hasil PRD Berdasarkan Brainstorming

Validasi ini memeriksa apakah ide dan kebutuhan dari brainstorming telah diterjemahkan ke dalam PRD secara konsisten. Validasi dokumen tidak sama dengan pengujian aplikasi yang telah berjalan.

### 12.1 Kesesuaian Brainstorming dengan PRD

| No. | Hasil brainstorming | Implementasi dalam PRD | Hasil analisis |
|---|---|---|---|
| 1 | Login dan registrasi | FR-001 sampai FR-006 | Sesuai |
| 2 | Manajemen penduduk | FR-007 sampai FR-011 | Sesuai |
| 3 | Pengajuan surat online | FR-012 sampai FR-018 | Sesuai |
| 4 | Verifikasi permohonan | FR-019 sampai FR-024 | Sesuai |
| 5 | Generate surat otomatis | FR-025 sampai FR-029 | Sesuai |
| 6 | Approval kepala desa | FR-030 sampai FR-035 | Sesuai |
| 7 | Tracking permohonan | FR-036 sampai FR-039 | Sesuai |
| 8 | Arsip digital | FR-040 sampai FR-044 | Sesuai |
| 9 | Laporan dan audit log | FR-045 sampai FR-050 | Sesuai |
| 10 | QR Code Verification | FR-051 sampai FR-053 | Sesuai |

Hasil analisis: seluruh 10 kelompok fitur utama brainstorming telah dicakup dalam PRD.

### 12.2 Kesesuaian Kebutuhan Pengguna

| Pengguna | Kebutuhan utama | Fitur pendukung | Hasil analisis |
|---|---|---|---|
| Masyarakat | Pengajuan dan pelacakan surat | Form pengajuan, unggah dokumen, tracking, unduh | Sesuai |
| Operator | Pengelolaan administrasi | Verifikasi, pembuatan draft, arsip | Sesuai |
| Kepala Desa | Persetujuan surat | Pemeriksaan, approval, laporan | Sesuai |
| Super Admin | Pengelolaan sistem | Manajemen akun, konfigurasi, audit log | Sesuai |

Ketentuan tambahan:
- Operator tidak boleh menyetujui surat atas nama kepala desa.
- Kepala desa hanya memproses draft yang telah lolos verifikasi.
- Masyarakat hanya dapat melihat permohonan dan dokumen miliknya sendiri.
- Super Admin tidak otomatis memiliki kewenangan mengesahkan surat.
- Perubahan hak akses dan aktivitas penting harus dicatat.

### 12.3 Validasi Workflow

| Tahapan | Pemeriksaan | Hasil analisis |
|---|---|---|
| Pengajuan | Formulir dan dokumen dapat dikirim | Sesuai |
| Verifikasi | Operator memeriksa data dan dokumen | Sesuai |
| Perbaikan | Masyarakat dapat memperbaiki dokumen | Sesuai |
| Pembuatan draft | Sistem membuat draft surat | Sesuai |
| Approval | Pejabat berwenang memeriksa draft | Sesuai |
| Penerbitan | Surat final dibuat setelah persetujuan | Sesuai |
| Pengarsipan | Dokumen final disimpan secara digital | Sesuai |

Pembuatan draft harus dibedakan dari penerbitan surat final. Draft yang belum disetujui tidak boleh disajikan sebagai surat resmi.

### 12.4 Validasi Kebutuhan Non-Fungsional

| Kategori | Kebutuhan | Penilaian dokumen |
|---|---|---|
| Security | JWT, RBAC, password hashing | Sesuai sebagai rancangan |
| Performance | Target respons API | Perlu pengujian |
| Usability | Antarmuka mudah digunakan | Perlu evaluasi pengguna |
| Reliability | Konsistensi transaksi | Perlu pengujian |
| Backup | Pencadangan database | Perlu implementasi dan uji pemulihan |
| Responsive | Desktop dan smartphone | Perlu pengujian antarmuka |
| Maintainability | Backend modular | Sesuai sebagai rancangan |
| Auditability | Pencatatan aktivitas | Perlu implementasi dan pengujian |

### 12.5 Validasi Teknologi

| Teknologi | Kebutuhan sistem | Hasil analisis |
|---|---|---|
| React | Antarmuka pengguna | Sesuai |
| Rust | Backend dan pemrosesan bisnis | Sesuai |
| Axum | REST API | Sesuai |
| PostgreSQL | Penyimpanan data | Sesuai |
| SQLx | Akses database | Sesuai |
| JWT | Autentikasi | Sesuai |
| RBAC | Pembatasan akses | Sesuai |
| PDF Generator | Pembuatan surat | Sesuai |
| QR Code | Verifikasi surat | Sesuai |
| Docker | Deployment | Sesuai |

Teknologi yang dipilih dapat mendukung kebutuhan utama SIDESA. Kesesuaian akhir tetap bergantung pada desain teknis, implementasi, dan pengujian.

## 13. Temuan Validasi dan Rekomendasi Perbaikan

| No. | Temuan | Rekomendasi | Prioritas |
|---|---|---|---|
| 1 | Proses verifikasi identitas belum dirinci | Tetapkan prosedur pencocokan akun dengan data penduduk | Tinggi |
| 2 | Draft dan surat final perlu dibedakan | Terapkan status dan dokumen terpisah | Tinggi |
| 3 | Format nomor surat belum ditentukan | Konfigurasikan format berdasarkan kebijakan desa | Tinggi |
| 4 | Perlindungan dokumen pribadi perlu dirinci | Terapkan penyimpanan privat, enkripsi, validasi file, dan pembatasan akses | Tinggi |
| 5 | Revisi surat setelah persetujuan belum dirinci | Terapkan versioning dan persetujuan ulang jika diperlukan | Tinggi |
| 6 | Ketidakhadiran kepala desa belum diatur | Tetapkan pejabat pengganti sesuai kewenangan dan aturan | Menengah |
| 7 | Retensi arsip belum ditentukan | Tetapkan masa simpan sesuai kebijakan kearsipan | Menengah |
| 8 | Kanal notifikasi eksternal belum ditentukan | Evaluasi kebutuhan email atau WhatsApp pada tahap berikutnya | Rendah |

### 13.1 Rekomendasi Keamanan

1. Simpan password menggunakan Argon2id atau algoritma hashing password aman sejenis.
2. Atur masa berlaku JWT dan mekanisme pencabutan sesi/token.
3. Validasi file berdasarkan ukuran, tipe konten, dan ekstensi; jangan hanya mengandalkan nama file.
4. Simpan dokumen penduduk di lokasi privat, bukan direktori publik.
5. Periksa otorisasi backend setiap kali dokumen diakses atau diunduh.
6. Batasi akses dan paparan data sensitif seperti NIK.
7. Catat aktivitas approval, penolakan, dan perubahan dokumen dalam audit log.
8. Lakukan backup terjadwal dan uji pemulihan secara berkala.
9. Gunakan HTTPS pada lingkungan produksi.
10. Hindari menampilkan data pribadi pada halaman verifikasi QR Code.

## 14. Validasi Acceptance Criteria dan Rencana Pengujian

Skenario berikut merupakan rencana pengujian penerimaan yang akan dilakukan setelah aplikasi tersedia.

| ID | Skenario pengujian | Hasil yang diharapkan |
|---|---|---|
| TC-001 | Masyarakat login dengan akun benar | Berhasil masuk ke dashboard |
| TC-002 | Masyarakat login dengan password salah | Sistem menolak login |
| TC-003 | Masyarakat mengajukan surat lengkap | Permohonan tersimpan dan mendapat nomor registrasi |
| TC-004 | Masyarakat mengunggah file tidak sesuai | Sistem menolak file |
| TC-005 | Operator memverifikasi permohonan | Status berubah sesuai keputusan |
| TC-006 | Operator membuat draft surat | Draft PDF berhasil dibuat |
| TC-007 | Kepala desa menyetujui draft | Status menjadi disetujui |
| TC-008 | Masyarakat mencoba mengunduh surat sebelum approval | Sistem menolak akses |
| TC-009 | Surat final diterbitkan | Dokumen tersimpan dalam arsip |
| TC-010 | Pengguna mencoba mengakses data pengguna lain | Sistem menolak akses |
| TC-011 | Pengguna memindai QR Code surat | Halaman verifikasi menampilkan status dokumen |
| TC-012 | Admin melihat laporan pelayanan | Statistik sesuai dengan data yang tersimpan |

### 14.1 Kriteria Penerimaan Produk

SIDESA dapat dinyatakan memenuhi kebutuhan awal apabila:

- Seluruh fitur prioritas Must Have berfungsi sesuai spesifikasi.
- Setiap role memiliki hak akses yang benar.
- Surat tidak dapat diterbitkan tanpa persetujuan yang diwajibkan.
- Data permohonan dan dokumen dapat disimpan serta ditemukan kembali.
- Status permohonan dapat dilacak oleh pemiliknya.
- Dokumen final dapat diunduh oleh pengguna yang berhak.
- Pengujian fungsional dan keamanan kritis dinyatakan lulus.
- Backup dan pemulihan data telah diuji.

## 15. Hal yang Harus Dikonfirmasi dengan Pemerintah Desa

Beberapa keputusan operasional belum dapat dipastikan hanya dari brainstorming dan harus dikonfirmasi sebelum implementasi.

| Aspek | Keputusan yang perlu dikonfirmasi |
|---|---|
| Cakupan | Apakah sistem digunakan satu desa atau beberapa desa? |
| Data penduduk | Apakah data dimasukkan manual atau diimpor dari data yang telah tersedia dan sah digunakan? |
| Persetujuan | Apakah semua jenis surat memerlukan persetujuan kepala desa? |
| Penandatanganan | Apakah menggunakan tanda tangan basah pada hasil cetak atau tanda tangan elektronik tersertifikasi? |
| Penomoran | Bagaimana format nomor surat yang berlaku di desa? |
| Notifikasi | Apakah notifikasi dashboard cukup atau perlu email/WhatsApp? |
| Arsip | Berapa lama dokumen disimpan dan siapa yang berwenang mengaksesnya? |
| Pejabat pengganti | Siapa yang dapat memberikan persetujuan ketika pejabat utama tidak tersedia? |

Keputusan tersebut memengaruhi desain database, workflow, keamanan, dan implementasi backend.

## 16. Kesimpulan dan Status PRD

SIDESA merupakan sistem informasi pelayanan administrasi surat desa berbasis web yang dirancang untuk mendigitalisasi proses administrasi secara terintegrasi, mulai dari pengajuan masyarakat, verifikasi operator, persetujuan pejabat berwenang, penerbitan dokumen, hingga pengarsipan digital.

PRD ini mencakup:
1. Latar belakang dan identifikasi permasalahan.
2. Tujuan serta ruang lingkup produk.
3. Stakeholder dan hak akses.
4. 53 kebutuhan fungsional.
5. 13 kebutuhan nonfungsional.
6. Business rules dan workflow.
7. User stories dan acceptance criteria.
8. Rancangan database dan arsitektur teknologi.
9. Validasi kesesuaian kebutuhan.
10. Temuan dan rekomendasi perbaikan.
11. Rencana pengujian penerimaan.
12. Hal-hal yang perlu dikonfirmasi dengan pemerintah desa.

**Status akhir:** PRD SIDESA versi 1.0 layak digunakan sebagai baseline pengembangan berdasarkan hasil brainstorming dan validasi analisis. Dokumen ini belum merupakan bukti validasi langsung oleh stakeholder desa atau bukti bahwa aplikasi telah dibangun dan diuji. Sebelum implementasi, kebutuhan operasional, format dokumen, kewenangan persetujuan, dan kebijakan pengelolaan data harus dikonfirmasi dengan pemerintah desa sasaran.

## 17. Tahapan Pengembangan Selanjutnya

1. **Brainstorming:** identifikasi masalah, ide solusi, pengguna, dan fitur.
2. **PRD:** penyusunan dan validasi kebutuhan produk.
3. **System Design & UI/UX:** desain ERD, database, user flow, sitemap, dan antarmuka untuk empat role.
4. **Vibe Coding:** implementasi frontend React dan backend Rust dengan Axum.
5. **Testing & Debugging:** pengujian fungsional, integrasi, performa, dan keamanan.
6. **Improvement:** perbaikan berdasarkan hasil pengujian.
7. **Security Audit:** evaluasi keamanan dan penyusunan laporan audit.
