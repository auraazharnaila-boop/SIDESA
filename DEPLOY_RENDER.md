# Panduan Deployment SIDESA ke Render

Dokumen ini menjelaskan cara men-deploy aplikasi **SIDESA (Sistem Informasi Pelayanan Administrasi Surat Desa)** dari repository GitHub ke **Render** sebagai **Node.js Web Service**.

---

## 1. Ringkasan Konfigurasi Service

- **Runtime / Environment**: `Node` (Node.js 18+)
- **Build Command**: `npm install`
- **Start Command**: `npm start` (menjalankan `node server.js`)
- **Health Check Path**: `/health` (tersedia juga `/api/health`)
- **Port**: Menggunakan `process.env.PORT` secara otomatis (default lokal `8080`), bind ke `0.0.0.0`.

> Aplikasi ini tidak memerlukan dependency eksternal (`node_modules` kosong) dan menggunakan modul bawaan Node.js (`http`, `fs`, `path`, `crypto`). Pastikan juga tidak ada file konfigurasi Vercel di repository.

---

## 2. Cara Deploy ke Render

### Opsi A: Deploy Manual melalui Render Dashboard (Web Service)

1. Push repository SIDESA ke GitHub Anda.
2. Login ke [Render Dashboard](https://dashboard.render.com/).
3. Klik **New +** &rarr; **Web Service**.
4. Hubungkan repository GitHub SIDESA Anda.
5. Isi pengaturan berikut:
   - **Name**: `sidesa-web` (atau nama lain sesuai keinginan)
   - **Region**: Pilih yang terdekat (misalnya `Singapore`)
   - **Branch**: `main`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
6. Klik **Create Web Service** dan tunggu proses build & deploy selesai.

### Opsi B: Deploy via Blueprint (`render.yaml`)

Repository ini sudah menyertakan file [`render.yaml`](./render.yaml):

1. Di Render Dashboard, pilih **New +** &rarr; **Blueprint**.
2. Pilih repository GitHub SIDESA.
3. Render akan membaca `render.yaml` secara otomatis (`buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /health`).
4. Klik **Apply** untuk membuat Web Service.

---

## 3. Environment Variable

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `PORT` | Otomatis di Render | `8080` | Port HTTP yang ditetapkan Render secara otomatis. Jangan hardcode port di luar `process.env.PORT`. |
| `NODE_ENV` | Opsional | - | Disarankan `production` di Render. |
| `SIDESA_DATA_DIR` | Opsional | `<project>/data` | Folder penyimpanan `sidesa-db.json` (dan default folder `uploads/` di dalamnya jika `SIDESA_UPLOAD_DIR` tidak diisi). Set ke `/var/data` jika memakai Persistent Disk Render. |
| `SIDESA_UPLOAD_DIR` | Opsional | `<project>/storage/uploads` atau `<SIDESA_DATA_DIR>/uploads` | Folder khusus untuk menyimpan file lampiran unggahan warga. |
| `SIDESA_DB_PATH` | Opsional | `<SIDESA_DATA_DIR>/sidesa-db.json` | Path lengkap file JSON database jika ingin ditentukan secara eksplisit. |
| `RENDER_DISK_PATH` | Opsional | - | Alternatif jika ingin menunjuk root Persistent Disk (mis. `/var/data`); database akan disimpan di `<RENDER_DISK_PATH>/data/sidesa-db.json` dan unggahan di `<RENDER_DISK_PATH>/uploads`. |

---

## 4. Penyimpanan Data & Persistent Disk (Penting!)

Aplikasi SIDESA menyimpan:
1. Database JSON pada `sidesa-db.json`.
2. Berkas unggahan pemohon pada folder `uploads`.

### Kondisi pada Render Free Plan (Disk Sementara / Ephemeral)

- Pada **Render Free Plan**, filesystem container bersifat **sementara (ephemeral)**.
- Artinya: perubahan data baru (permohonan baru, akun baru, persetujuan surat) dan file yang diunggah **akan hilang dan kembali ke kondisi awal repository** setiap kali service restart, spin-down karena idle, atau redeploy.
- Free Plan cocok untuk **demo, evaluasi UI/alur kerja, dan pengujian awal**, bukan untuk penyimpanan data operasional permanen.

### Solusi Agar Data Tidak Hilang: Render Persistent Disk (Paid Plan)

Untuk menjaga agar `sidesa-db.json` dan file unggahan tetap tersimpan saat restart/redeploy tanpa mengubah database menjadi database lain:

1. Gunakan instance plan berbayar Render yang mendukung **Persistent Disk** (minimal **Starter**).
2. Pada menu **Disks** di service Render Anda, tambahkan Persistent Disk:
   - **Name**: `sidesa-data`
   - **Mount Path**: `/var/data`
   - **Size**: `1 GB` (atau sesuai kebutuhan)
   > **Catatan Penting:** Jangan me-mount disk langsung ke `/opt/render/project/src/data` karena akan menimpa folder `data/` bawaan repository saat startup. Gunakan `/var/data`.
3. Pada menu **Environment**, tambahkan Environment Variable:
   - `SIDESA_DATA_DIR` = `/var/data`
   *(Opsional)* `SIDESA_UPLOAD_DIR` = `/var/data/uploads`
4. Saat pertama kali server dijalankan dengan `SIDESA_DATA_DIR=/var/data`, `server.js` akan otomatis menyalin seed awal `data/sidesa-db.json` dari repository ke `/var/data/sidesa-db.json` dan membuat folder `/var/data/uploads`.
5. Pada restart atau redeploy berikutnya, `server.js` akan langsung membaca dan menulis ke `/var/data/sidesa-db.json` serta `/var/data/uploads` sehingga data tetap persisten.

---

## 5. Keamanan yang Diterapkan

- `data/sidesa-db.json` dan `storage/uploads/` **tidak dapat diakses langsung** melalui URL publik (server mengembalikan `403 Forbidden` / `404 Not Found`).
- File sensitif repository (`server.js`, `server.ps1`, `package.json`, `.git`, `.env`, `render.yaml`) juga diblokir dari akses statis publik melalui allowlist file frontend.
- Pratinjau lampiran hanya dilayani melalui endpoint terautentikasi `GET /api/uploads?id=...` dengan pemeriksaan hak akses (warga hanya dapat melihat lampirannya sendiri).
- Pesan error internal server (`500`) tidak menampilkan stack trace atau path sistem file ke pengguna.

---

## 6. Langkah Testing Setelah Deployment

Gunakan **hanya data percontohan/dummy** untuk pengujian deployment (jangan gunakan NIK atau dokumen penduduk asli untuk testing).

Misalkan URL Render Anda adalah `https://sidesa-web.onrender.com`:

1. **Cek Health Check**:
   - Buka `https://sidesa-web.onrender.com/health` (dan `/api/health`).
   - Pastikan merespons HTTP `200` dengan JSON `{"ok":true,"status":"healthy","engine":"node",...}`.
2. **Cek Halaman Utama (Portal Warga)**:
   - Buka `https://sidesa-web.onrender.com/`.
   - Pastikan banner status menunjukkan terhubung ke server (bukan mode simulasi browser).
   - Uji fitur **Pelacakan Cepat** dengan nomor contoh `REG-2026-0001`.
   - Uji tab **Verifikasi Dokumen QR** dengan kode `VER-SIDESA-2026-0011`.
3. **Cek Halaman Petugas**:
   - Buka `https://sidesa-web.onrender.com/petugas.html`.
   - Login menggunakan akun demo (`operator@desa.id`, `kades@desa.id`, atau `admin@desa.id`, password: `sidesa123`).
   - Pastikan Meja Verifikasi, Draft & Penomoran, Arsip Digital, Data Kependudukan, Template, Akun & Konfigurasi, dan Audit Log berjalan tanpa error `404`/`500`.
4. **Cek Pengajuan & Upload Berkas (Data Dummy)**:
   - Login sebagai warga demo (`budi@warga.id` / `sidesa123`).
   - Ajukan surat baru menggunakan tombol **Isi Berkas Uji Cepat** (atau file contoh non-sensitif).
   - Login sebagai Operator untuk memverifikasi dan meninjau pratinjau lampiran (`GET /api/uploads`), membuat draft, lalu login sebagai Kepala Desa untuk menyetujui surat dan menguji QR Code verifikasi.
5. **Cek Keamanan Akses Langsung**:
   - Akses `https://sidesa-web.onrender.com/data/sidesa-db.json` &rarr; harus ditolak (`403`).
   - Akses `https://sidesa-web.onrender.com/Data/sidesa-db.json` &rarr; harus ditolak (`403`).
   - Akses `https://sidesa-web.onrender.com/storage/uploads/` &rarr; harus ditolak (`403`).
   - Akses `https://sidesa-web.onrender.com/server.js` &rarr; harus ditolak (`404`).
6. **Cek Persistensi (Jika Menggunakan Persistent Disk)**:
   - Buat satu permohonan dummy atau ubah konfigurasi uji, lakukan **Manual Deploy** / **Restart** di Render, lalu pastikan data uji tetap ada setelah service kembali online.
