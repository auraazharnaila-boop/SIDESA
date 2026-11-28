# Design System & Arsitektur UI — SIDESA

## 1. Identitas Visual
- **Tipografi:** `Plus Jakarta Sans` (UI utama) & `Times New Roman / Georgia` (lembar surat dinas A4 saat pratinjau & cetak PDF).
- **Ikonografi:** `Material Symbols Outlined`.
- **Palet Warna:**
  - Primary Teal: `#0f766e` (`--primary`)
  - Primary Soft: `#f0fdfa` (`--primary-soft`)
  - Emerald Accent: `#059669`
  - Background Light: `#f8fafc`
  - Surface Card: `#ffffff` dengan border `#e2e8f0` dan sudut membulat `14px–18px`.

## 2. Struktur Portal & Role
1. **Portal Publik & Warga (`index.html`):**
   - Beranda & Katalog Layanan (filter kategori + pencarian)
   - Pelacakan Cepat Nomor Registrasi (`REG-YYYY-XXXX`)
   - Wizard Pengajuan Surat 4 Langkah (Jenis Surat, Identitas, Detail Dinamis & Upload Berkas, Konfirmasi)
   - Dashboard Status & Riwayat Permohonan (Timeline, Revisi `Perlu Perbaikan`, Pesan Operator, Unduh/Cetak PDF)
   - Verifikasi Dokumen QR Code (`#verify?code=...`)
2. **Portal Internal Perangkat Desa (`petugas.html`):**
   - **Operator Desa:** Meja Verifikasi (checklist & pratinjau berkas), Editor Draft Surat & Penomoran Otomatis, Data Kependudukan & Penautan NIK, Arsip Digital.
   - **Kepala Desa:** Antrean Persetujuan Draft Surat (setujui & terbitkan atau tolak dengan alasan), Dashboard Laporan, Arsip Digital.
   - **Super Admin:** Manajemen Akun & Role (RBAC), Konfigurasi Desa & Format Penomoran Surat, Jenis & Template Surat, Audit Log Aktivitas lengkap.

## 3. Prinsip Keamanan Desain
- NIK disamarkan (`3201••••••••0001`) pada halaman pelacakan publik dan halaman verifikasi QR.
- Berkas persyaratan disimpan di direktori privat `storage/uploads/` dan hanya dilayani melalui endpoint terotorisasi `/api/uploads`.
- Surat yang belum disetujui Kepala Desa diberi label **PRATINJAU DRAFT** dan tidak memiliki kode verifikasi QR resmi.
