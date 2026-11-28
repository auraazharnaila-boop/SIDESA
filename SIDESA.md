# SIDESA — Sistem Informasi Pelayanan Administrasi Desa

## 1. Gambaran Umum

SIDESA adalah rancangan portal pelayanan administrasi desa berbasis web. Sistem ini ditujukan untuk membantu warga mengajukan surat secara mandiri, memantau status permohonan, dan memverifikasi dokumen digital. Di sisi internal, sistem menyediakan alur kerja bagi operator desa, pengelola arsip, dan Kepala Desa.

Antarmuka pada rancangan menggunakan bahasa Indonesia, font **Plus Jakarta Sans**, ikon **Material Symbols**, serta pendekatan visual modern dengan warna utama hijau/teal, latar terang, kartu informasi, sudut membulat, dan tata letak responsif.

## 2. Tujuan Sistem

- Mempermudah warga mengakses layanan administrasi desa secara daring.
- Menyediakan katalog jenis surat beserta persyaratan dan estimasi proses.
- Memungkinkan warga mengajukan permohonan dan mengunggah dokumen persyaratan.
- Menyediakan pelacakan status dan riwayat permohonan.
- Membantu petugas memeriksa kelengkapan berkas, memberi catatan, dan memproses permohonan.
- Mendukung pembuatan draft, penomoran, persetujuan, pengarsipan, serta verifikasi dokumen menggunakan QR Code.
- Menyediakan pengelolaan data penduduk dan penautan akun warga dengan data NIK.

## 3. Pengguna dan Hak Akses

### 3.1 Warga
Warga dapat:
- Melihat katalog layanan dan persyaratan surat.
- Mengajukan surat melalui formulir daring.
- Mengunggah dokumen pendukung.
- Melihat status dan riwayat permohonan.
- Mengirim pesan atau meminta bantuan petugas.
- Mengunduh dokumen yang telah diterbitkan.
- Memeriksa keaslian dokumen melalui QR Code atau kode verifikasi yang tersedia.

### 3.2 Operator Desa
Operator dapat:
- Melihat antrean permohonan masuk.
- Memeriksa identitas dan berkas persyaratan.
- Menyetujui kelengkapan atau meminta perbaikan dokumen.
- Menambahkan catatan verifikasi.
- Memproses antrean permohonan dan menyiapkan draft surat.
- Mengelola data penduduk dan penautan akun warga.

### 3.3 Kepala Desa
Kepala Desa memiliki tahapan persetujuan akhir dan penandatanganan surat sebelum dokumen diterbitkan.

### 3.4 Pengelola Arsip
Pengelola arsip dapat menelusuri daftar surat resmi dan riwayat dokumen yang telah diterbitkan. Detail pembagian hak akses akhir perlu ditetapkan pada implementasi backend.

## 4. Modul dan Halaman

### 4.1 Portal Publik dan Katalog Layanan

Halaman utama menampilkan:
- Navigasi Beranda & Katalog Surat, Ajukan Surat Baru, Status Permohonan, dan Verifikasi Dokumen QR.
- Hero section dengan ajakan mengajukan surat.
- Tombol menuju formulir pengajuan dan panduan persyaratan.
- Kolom pelacakan cepat menggunakan nomor registrasi.
- Ringkasan statistik layanan.
- Katalog surat dengan filter kategori.
- Panduan alur pengajuan empat langkah.
- Informasi kantor, jam operasional, helpdesk WhatsApp, dan FAQ.

Kategori katalog yang terlihat pada rancangan:
- Kependudukan.
- Usaha & Ekonomi.
- Bantuan Sosial.
- Keterangan Umum.

Jenis surat yang dicontohkan:
- Surat Keterangan Usaha (SKU).
- Surat Keterangan Tidak Mampu (SKTM).
- Surat Pengantar SKCK.
- Surat Keterangan Domisili.
- Surat Kelahiran/Kematian.
- Surat Keterangan Belum Menikah.

Catatan: bagian katalog menampilkan beberapa contoh kartu, sementara teks antarmuka menyebut layanan surat yang lebih lengkap. Daftar final jenis surat dan persyaratan perlu dikonfirmasi dengan pemerintah desa.

### 4.2 Formulir Pengajuan Surat Online

Formulir menggunakan pola wizard/stepper dan memuat:
- Data identitas pemohon, termasuk NIK, nama, tempat/tanggal lahir, WhatsApp, dan alamat.
- Informasi detail sesuai jenis surat yang dipilih.
- Unggah dokumen persyaratan.
- Persetujuan kebenaran data.
- Ringkasan durasi, alur pelayanan, ketentuan, bantuan operator, dan informasi keamanan data.

Contoh formulir SKU pada rancangan memuat nama usaha/toko, bidang usaha, alamat usaha, lama usaha berdiri, dan keperluan pembuatan surat. Berkas contoh meliputi KTP, Kartu Keluarga, surat pengantar RT/RW, dan foto tempat usaha.

### 4.3 Pelacakan Status dan Riwayat Permohonan

Halaman warga menampilkan:
- Ringkasan akun dan permohonan.
- Pencarian serta filter permohonan.
- Kartu permohonan aktif dengan tahapan proses.
- Riwayat permohonan sebelumnya.
- Informasi status, catatan perbaikan, dan tindakan lanjutan.
- Akses bantuan dan validasi dokumen.

Status proses yang perlu didukung sekurang-kurangnya mencakup permohonan diterima, pemeriksaan/verifikasi, perlu perbaikan, menunggu persetujuan/penandatanganan, selesai/terbit, dan ditolak. Nama status final harus diseragamkan pada seluruh halaman.

### 4.4 Verifikasi Dokumen

Halaman verifikasi menyediakan pemeriksaan keaslian dokumen menggunakan QR Code dan/atau kode verifikasi manual. Hasil verifikasi pada rancangan memiliki tampilan status dokumen valid/resmi.

Pada implementasi nyata, pemeriksaan harus terhubung ke data surat yang diterbitkan. Jangan menyatakan dokumen valid hanya berdasarkan tampilan QR atau data contoh di sisi browser.

### 4.5 Meja Verifikasi Operator

Modul operator mencakup:
- Daftar permohonan masuk.
- Pemilihan permohonan untuk diperiksa.
- Checklist kelengkapan berkas.
- Pratinjau dokumen.
- Catatan verifikasi.
- Permintaan revisi atau penolakan.
- Pemrosesan antrean berikutnya.

### 4.6 Editor Draft Surat dan Penomoran

Modul ini mendukung:
- Pembuatan dan penyuntingan draft surat.
- Pengisian variabel surat dari data pemohon.
- Penomoran surat.
- Sinkronisasi data pemohon.
- Pratinjau dokumen sebelum diteruskan untuk persetujuan.

Format nomor surat dan template tiap jenis surat perlu ditentukan berdasarkan ketentuan administrasi desa.

### 4.7 Arsip Digital

Modul arsip menampilkan daftar surat resmi dan mendukung penelusuran serta pembukaan detail arsip. Implementasi perlu menyimpan dokumen final, metadata surat, waktu penerbitan, nomor surat, dan riwayat perubahan secara konsisten.

### 4.8 Persetujuan Kepala Desa

Modul persetujuan menampilkan surat yang menunggu keputusan Kepala Desa. Alur yang dirancang mencakup pemeriksaan draft, persetujuan/penolakan, dan penandatanganan sebelum surat diterbitkan.

### 4.9 Manajemen Data Kependudukan

Modul administrasi penduduk mencakup:
- Daftar data penduduk.
- Pencarian dan filter data.
- Tambah atau edit data penduduk.
- Detail data penduduk.
- Sinkronisasi data SIAK (sesuai integrasi yang tersedia).
- Validasi penautan akun warga dengan NIK.
- Tindakan terhadap akun yang telah tertaut.

Integrasi SIAK/Kemendagri memerlukan akses resmi dan spesifikasi teknis dari penyedia layanan. Jangan membuat klaim integrasi aktif sebelum koneksi resmi tersedia.

## 5. Alur Utama Pelayanan

1. Warga memilih jenis surat pada katalog.
2. Warga mengisi data dan mengunggah dokumen persyaratan.
3. Sistem mencatat permohonan dan memberikan nomor registrasi.
4. Operator memeriksa data serta kelengkapan berkas.
5. Jika berkas belum sesuai, permohonan dikembalikan untuk diperbaiki disertai catatan.
6. Jika lengkap, operator menyiapkan draft dan nomor surat.
7. Draft diteruskan kepada Kepala Desa untuk persetujuan dan penandatanganan.
8. Surat yang disetujui diterbitkan dan disimpan di arsip digital.
9. Warga menerima pemberitahuan, kemudian dapat mengunduh dan memverifikasi dokumen.

## 6. Persyaratan dan Informasi Layanan pada Rancangan

Contoh informasi yang tertulis pada antarmuka:
- SKU: KTP pemilik, Kartu Keluarga, dan foto usaha.
- SKTM: KTP/KK, pengantar RT/RW, dan foto rumah.
- Pengantar SKCK: KTP, Kartu Keluarga, dan Akta Kelahiran.
- Domisili: KTP asal, surat pengantar RT, dan bukti tempat tinggal/sewa.
- Kelahiran/Kematian: KTP pelapor dan saksi, KK, serta keterangan bidan/rumah sakit.
- Belum Menikah: KTP, Kartu Keluarga, dan surat pernyataan.

Rancangan juga menampilkan informasi layanan gratis, estimasi penyelesaian, jam operasional, dan layanan web 24 jam. Seluruh informasi operasional, biaya, dasar hukum, persyaratan, dan estimasi harus diverifikasi serta disahkan oleh pemerintah desa sebelum digunakan secara resmi.

## 7. Kebutuhan Fungsional

| ID | Kebutuhan |
|---|---|
| FR-001 | Sistem menampilkan portal publik dan katalog layanan surat. |
| FR-002 | Sistem menyediakan filter kategori surat. |
| FR-003 | Warga dapat membuka formulir berdasarkan jenis surat. |
| FR-004 | Sistem menerima data identitas dan detail permohonan. |
| FR-005 | Sistem menerima unggahan dokumen persyaratan. |
| FR-006 | Sistem mencatat permohonan dan nomor registrasi. |
| FR-007 | Operator dapat mendaftarkan data penduduk baru. |
| FR-008 | Warga dapat melacak status permohonan. |
| FR-009 | Warga dapat melihat riwayat permohonan. |
| FR-010 | Operator dapat memeriksa dan memberi catatan pada berkas. |
| FR-011 | Operator dapat memvalidasi penautan akun warga dengan NIK. |
| FR-012 | Operator dapat meminta perbaikan atau menolak permohonan. |
| FR-013 | Operator dapat membuat dan mengubah draft surat. |
| FR-014 | Sistem mendukung penomoran surat. |
| FR-015 | Kepala Desa dapat menyetujui atau menolak draft surat. |
| FR-016 | Sistem menyimpan surat yang telah diterbitkan dalam arsip digital. |
| FR-017 | Warga dapat mengunduh surat yang telah diterbitkan. |
| FR-018 | Sistem menyediakan verifikasi dokumen melalui QR/kode verifikasi. |
| FR-019 | Sistem menyediakan FAQ dan kanal bantuan warga. |
| FR-020 | Sistem menyediakan pencarian, filter, dan sinkronisasi data penduduk sesuai integrasi resmi. |

ID kebutuhan di atas disusun sebagai rangkuman fitur yang terlihat pada rancangan, bukan daftar spesifikasi final yang telah diuji atau disetujui pemilik proses.

## 8. Kebutuhan Nonfungsional

- **Responsif:** halaman dapat digunakan melalui desktop dan perangkat seluler.
- **Kemudahan penggunaan:** bahasa antarmuka jelas dan alur pengajuan mudah diikuti.
- **Keamanan:** data identitas, NIK, nomor WhatsApp, dan dokumen warga harus dilindungi.
- **Otorisasi:** akses warga, operator, pengelola arsip, dan Kepala Desa harus dibatasi sesuai peran.
- **Validasi:** data formulir dan tipe/ukuran file harus diperiksa di sisi server.
- **Audit trail:** perubahan status, catatan petugas, persetujuan, dan penerbitan surat perlu tercatat.
- **Keandalan:** proses penyimpanan dan penerbitan tidak boleh bergantung hanya pada simulasi browser.
- **Aksesibilitas:** kontras, label input, navigasi keyboard, dan pesan kesalahan perlu diperhatikan.

## 9. Data Utama yang Dibutuhkan

Entitas data yang secara logis diperlukan oleh fitur rancangan:
- **Penduduk:** NIK, nama, tempat/tanggal lahir, alamat, dan data identitas relevan.
- **Akun:** identitas login, peran, status akun, dan relasi ke data penduduk.
- **Jenis Surat:** nama, kategori, deskripsi, persyaratan, dan template.
- **Permohonan:** nomor registrasi, pemohon, jenis surat, tanggal pengajuan, status, dan riwayat.
- **Berkas Persyaratan:** permohonan, jenis berkas, lokasi penyimpanan aman, dan status pemeriksaan.
- **Catatan Verifikasi:** petugas, waktu, hasil pemeriksaan, dan catatan.
- **Draft/Surat:** nomor surat, isi, versi, status persetujuan, dan dokumen final.
- **Persetujuan:** pejabat yang menyetujui, keputusan, waktu, dan bukti tanda tangan elektronik.
- **Arsip:** metadata dokumen terbit dan informasi verifikasi.
- **Notifikasi:** penerima, isi, kanal, waktu, dan status pengiriman.

Struktur tabel, tipe data, relasi, dan kebijakan retensi perlu dirancang lebih lanjut sebelum pembangunan backend.

## 10. Integrasi Eksternal

Integrasi yang disebut atau ditampilkan dalam rancangan:
- WhatsApp untuk kanal bantuan/pemberitahuan.
- SIAK/Kemendagri untuk data kependudukan, jika akses resmi tersedia.
- Tanda Tangan Elektronik tersertifikasi untuk pengesahan dokumen.
- QR Code untuk membuka layanan verifikasi dokumen.

Semua integrasi membutuhkan kredensial, persetujuan, API/dokumentasi resmi, dan pengujian. Tautan, nomor kontak, nama instansi, serta klaim sertifikasi yang masih berupa contoh harus diganti dengan data resmi.

## 11. Catatan Implementasi dari Prototype

File sumber yang diberikan berupa satu dokumen HTML besar yang berisi markup, Tailwind CSS melalui CDN, JavaScript interaksi, dan beberapa tampilan/modul SIDESA. Beberapa interaksi pada kode merupakan simulasi front-end, antara lain:
- Pelacakan dengan data contoh.
- Notifikasi toast.
- Perubahan status contoh.
- Simulasi unggah berkas.
- Simulasi sinkronisasi data.
- Simulasi persetujuan/penolakan.
- Aksi unduh atau pratinjau yang belum tentu terhubung ke penyimpanan backend.

Karena itu, prototype tidak boleh dianggap sebagai sistem produksi yang sudah memiliki autentikasi, database, integrasi SIAK, tanda tangan elektronik, pengiriman notifikasi, atau validasi dokumen sungguhan.

## 12. Arahan Pengembangan

1. Pertahankan identitas visual dan alur utama yang sudah ditampilkan pada prototype.
2. Pisahkan halaman dan komponen berdasarkan modul agar kode mudah dipelihara.
3. Tentukan stack frontend, backend, database, dan penyimpanan file sebelum implementasi.
4. Bangun autentikasi serta otorisasi berbasis peran.
5. Implementasikan alur permohonan dengan status yang konsisten.
6. Buat validasi server untuk input dan dokumen unggahan.
7. Implementasikan audit trail untuk tindakan administratif.
8. Hubungkan notifikasi, tanda tangan elektronik, QR, dan layanan kependudukan hanya setelah akses resminya tersedia.
9. Ganti seluruh data demo, nomor telepon, alamat, statistik, identitas warga, dan contoh nomor registrasi dengan data uji yang aman atau data resmi yang telah diizinkan.
10. Uji alur dari pengajuan warga sampai surat diterbitkan dan diverifikasi.

## 13. Kriteria Penerimaan Awal

- Warga dapat menemukan jenis surat dan melihat persyaratannya.
- Warga dapat mengisi formulir dan mengirim berkas yang valid.
- Sistem menghasilkan nomor registrasi unik.
- Warga dapat melihat status permohonannya.
- Operator dapat memeriksa berkas dan mengirim catatan perbaikan.
- Permohonan yang lengkap dapat diteruskan ke tahap draft dan persetujuan.
- Surat yang disetujui tersimpan sebagai dokumen final di arsip.
- Warga dapat mengunduh dokumen final.
- QR/kode verifikasi mengarah pada data surat yang benar dan menampilkan hasil pemeriksaan dari server.
- Setiap tindakan penting tercatat dan hanya dapat dilakukan oleh peran yang berwenang.

---

**Catatan:** Dokumen ini dirangkum dari prototype HTML SIDESA yang diberikan. Bagian yang belum dijelaskan secara eksplisit pada prototype ditandai sebagai hal yang perlu ditetapkan saat analisis dan implementasi, bukan dianggap sebagai fitur yang sudah tersedia.
