# SIDESA — Panduan Menjalankan & Pengujian Website

## 1. Struktur File Proyek
- `index.html` — Portal Publik, Katalog Surat, Wizard Pengajuan, Pelacakan Status, dan Verifikasi QR.
- `petugas.html` — Portal Internal (Operator Desa, Kepala Desa, Super Admin).
- `style.css` — Design system responsif + aturan `@media print` untuk ekspor surat resmi ke PDF.
- `app.js` — Core API client, state management, QR/cetak surat, dan controller Portal Warga.
- `petugas.js` — Controller modul verifikasi, draft, approval, arsip, kependudukan, admin, dan audit log.
- `qr.js` — Generator QR Code SVG standar ISO/IEC 18004 murni JavaScript (tanpa ketergantungan eksternal).
- `server.ps1` — Server HTTP lokal & REST API berbasis Windows PowerShell (tanpa perlu instalasi runtime tambahan).
- `server.js` & `package.json` — Server HTTP & REST API alternatif berbasis Node.js.
- `manifest.json` & `sw.js` — Konfigurasi Progressive Web App (PWA).
- `PRD_SIDESA.md` & `SIDESA.md` — Dokumen spesifikasi produk dan rancangan awal.

## 2. Cara Menjalankan Server Lokal (Windows PowerShell)
Jalankan perintah berikut di folder proyek:
```powershell
powershell -ExecutionPolicy Bypass -File server.ps1
```
Lalu buka di browser:
- Portal Warga: `http://localhost:8080/index.html`
- Portal Petugas & Kepala Desa: `http://localhost:8080/petugas.html`

Atau jika menggunakan Node.js:
```bash
npm start
```

## 3. Akun Demo Pengujian (Password: `sidesa123`)
| Peran | Email | Hak Akses Utama |
|---|---|---|
| Warga | `budi@warga.id` | Ajukan surat, pantau status, unduh PDF resmi |
| Warga | `siti@warga.id` | Pengujian alur perbaikan berkas (`Perlu Perbaikan`) |
| Operator Desa | `operator@desa.id` | Verifikasi berkas, buat draft & nomor surat, data penduduk |
| Kepala Desa | `kades@desa.id` | Persetujuan akhir & penerbitan surat + QR Code |
| Super Admin | `admin@desa.id` | Manajemen akun/role, template surat, konfigurasi & audit log |
