param(
    [int]$Port = 8080
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $RootDir "data"
$StorageDir = Join-Path $RootDir "storage\uploads"
$DbPath = Join-Path $DataDir "sidesa-db.json"

if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir -Force | Out-Null }
if (-not (Test-Path $StorageDir)) { New-Item -ItemType Directory -Path $StorageDir -Force | Out-Null }

function Get-PasswordHash {
    param([string]$Password, [string]$Salt = "")
    if ([string]::IsNullOrEmpty($Salt)) {
        $bytes = New-Object byte[] 16
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $Salt = [System.BitConverter]::ToString($bytes).Replace("-", "").ToLower()
    }
    $saltBytes = [System.Text.Encoding]::UTF8.GetBytes($Salt)
    $pbkdf2 = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Password, $saltBytes, 10000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    $hashBytes = $pbkdf2.GetBytes(32)
    $hashHex = [System.BitConverter]::ToString($hashBytes).Replace("-", "").ToLower()
    return "pbkdf2`$$Salt`$$hashHex"
}

function Test-PasswordHash {
    param([string]$Password, [string]$Stored)
    if ([string]::IsNullOrEmpty($Stored)) { return $false }
    $parts = $Stored.Split('$')
    if ($parts.Length -ne 3 -or $parts[0] -ne "pbkdf2") { return $false }
    $computed = Get-PasswordHash -Password $Password -Salt $parts[1]
    return ($computed -eq $Stored)
}

function New-Token {
    $bytes = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    return [System.BitConverter]::ToString($bytes).Replace("-", "").ToLower()
}

function Get-UtcNowIso {
    return (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
}

function Get-InitialDatabase {
    $defaultPass = Get-PasswordHash -Password "sidesa123"
    $now = Get-UtcNowIso

    return [ordered]@{
        villageConfig = [ordered]@{
            villageName = "Desa Sukamaju (Percontohan)"
            districtName = "Kecamatan Harapan Jaya"
            regencyName = "Kabupaten Nusantara"
            officeAddress = "Jl. Balai Desa No. 01, Sukamaju 40123"
            phone = "0812-0000-0101 (Contoh)"
            email = "pelayanan@desa-sukamaju.example.id"
            operationalHours = "Senin - Jumat, 08.00 - 15.30 WIB"
            headOfVillageName = "H. Ahmad Fauzi, S.Sos."
            headOfVillageNip = "19780412 200501 1 008"
            letterNumberFormat = "{KODE}/{URUT}/DS-SKM/{BULAN_ROMAWI}/{TAHUN}"
            nextSequence = 14
        }
        users = @(
            [ordered]@{ id = "usr-warga-1"; name = "Budi Santoso"; email = "budi@warga.id"; phone = "081234567890"; role = "warga"; status = "active"; residentId = "res-1"; nikVerified = $true; passwordHash = $defaultPass; createdAt = "2026-10-01T08:00:00Z" },
            [ordered]@{ id = "usr-warga-2"; name = "Siti Aminah"; email = "siti@warga.id"; phone = "081298765432"; role = "warga"; status = "active"; residentId = "res-2"; nikVerified = $true; passwordHash = $defaultPass; createdAt = "2026-10-05T09:15:00Z" },
            [ordered]@{ id = "usr-op-1"; name = "Rina Kartika"; email = "operator@desa.id"; phone = "081311112222"; role = "operator"; status = "active"; residentId = $null; nikVerified = $true; passwordHash = $defaultPass; createdAt = "2026-09-01T08:00:00Z" },
            [ordered]@{ id = "usr-kades-1"; name = "H. Ahmad Fauzi, S.Sos."; email = "kades@desa.id"; phone = "081322223333"; role = "kepala_desa"; status = "active"; residentId = $null; nikVerified = $true; passwordHash = $defaultPass; createdAt = "2026-09-01T08:00:00Z" },
            [ordered]@{ id = "usr-admin-1"; name = "Super Admin SIDESA"; email = "admin@desa.id"; phone = "081333334444"; role = "admin"; status = "active"; residentId = $null; nikVerified = $true; passwordHash = $defaultPass; createdAt = "2026-09-01T08:00:00Z" }
        )
        residents = @(
            [ordered]@{ id = "res-1"; userId = "usr-warga-1"; nik = "3201011505920001"; kk = "3201011001150001"; name = "Budi Santoso"; birthPlace = "Bandung"; birthDate = "1992-05-15"; gender = "Laki-laki"; religion = "Islam"; maritalStatus = "Kawin"; occupation = "Wiraswasta"; address = "Dusun Krajan RT 02/RW 01"; dusun = "Dusun Krajan"; phone = "081234567890"; linkStatus = "Terverifikasi"; siakSyncedAt = "2026-11-01T10:00:00Z" },
            [ordered]@{ id = "res-2"; userId = "usr-warga-2"; nik = "3201015208960002"; kk = "3201011001160004"; name = "Siti Aminah"; birthPlace = "Garut"; birthDate = "1996-08-12"; gender = "Perempuan"; religion = "Islam"; maritalStatus = "Belum Kawin"; occupation = "Karyawan Swasta"; address = "Dusun Melati RT 04/RW 02"; dusun = "Dusun Melati"; phone = "081298765432"; linkStatus = "Terverifikasi"; siakSyncedAt = "2026-11-01T10:00:00Z" },
            [ordered]@{ id = "res-3"; userId = $null; nik = "3201012003850003"; kk = "3201011001120009"; name = "Dedi Kusuma"; birthPlace = "Sumedang"; birthDate = "1985-03-20"; gender = "Laki-laki"; religion = "Islam"; maritalStatus = "Kawin"; occupation = "Petani"; address = "Dusun Kenanga RT 01/RW 03"; dusun = "Dusun Kenanga"; phone = "081355556666"; linkStatus = "Belum Tertaut"; siakSyncedAt = "2026-10-15T09:00:00Z" }
        )
        letterTypes = @(
            [ordered]@{
                id = "lt-sku"; code = "503"; name = "Surat Keterangan Usaha (SKU)"; category = "Usaha & Ekonomi";
                description = "Surat resmi keterangan kepemilikan usaha mikro/kecil warga untuk pengajuan KUR, perizinan, atau kemitraan.";
                estimate = "1 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("Foto/Scan KTP Pemilik", "Foto/Scan Kartu Keluarga", "Surat Pengantar RT/RW", "Foto Tempat Usaha");
                fields = @(
                    [ordered]@{ key = "businessName"; label = "Nama Usaha / Toko"; placeholder = "Contoh: Warung Sembako Barokah"; required = $true },
                    [ordered]@{ key = "businessSector"; label = "Bidang Usaha"; placeholder = "Contoh: Perdagangan Eceran / Kuliner"; required = $true },
                    [ordered]@{ key = "businessAddress"; label = "Alamat Tempat Usaha"; placeholder = "Dusun, RT/RW, Desa"; required = $true },
                    [ordered]@{ key = "businessSince"; label = "Lama Usaha Berdiri"; placeholder = "Contoh: Sejak 2021 (5 tahun)"; required = $true },
                    [ordered]@{ key = "purpose"; label = "Keperluan Pembuatan Surat"; placeholder = "Contoh: Persyaratan pengajuan KUR BRI"; required = $true }
                );
                templateBody = "Yang bertanda tangan di bawah ini Kepala Desa Sukamaju menerangkan bahwa penduduk dengan identitas di atas benar memiliki dan menjalankan usaha {{businessName}} di bidang {{businessSector}} yang beralamat di {{businessAddress}} ({{businessSince}}). Surat keterangan ini diberikan untuk keperluan {{purpose}}."
            },
            [ordered]@{
                id = "lt-sktm"; code = "401"; name = "Surat Keterangan Tidak Mampu (SKTM)"; category = "Bantuan Sosial";
                description = "Dokumen keterangan kondisi ekonomi keluarga untuk pengajuan beasiswa, KIP, BPJS PBI, atau bantuan sosial.";
                estimate = "1 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("Foto/Scan KTP & KK", "Surat Pengantar RT/RW", "Foto Kondisi Rumah Tampak Depan");
                fields = @(
                    [ordered]@{ key = "dependents"; label = "Jumlah Tanggungan Keluarga"; placeholder = "Contoh: 3 Orang"; required = $true },
                    [ordered]@{ key = "incomeEstimate"; label = "Perkiraan Penghasilan / Bulan"; placeholder = "Contoh: Rp 1.200.000"; required = $true },
                    [ordered]@{ key = "purpose"; label = "Keperluan Pengajuan"; placeholder = "Contoh: Pengajuan Beasiswa Pendidikan / KIP Kuliah"; required = $true }
                );
                templateBody = "Yang bertanda tangan di bawah ini Kepala Desa Sukamaju menerangkan dengan sebenarnya bahwa warga tersebut di atas tergolong keluarga kurang mampu dengan penghasilan rata-rata {{incomeEstimate}} per bulan dan {{dependents}} tanggungan. Surat keterangan ini dipergunakan untuk {{purpose}}."
            },
            [ordered]@{
                id = "lt-skck"; code = "300"; name = "Surat Pengantar SKCK"; category = "Keterangan Umum";
                description = "Surat pengantar resmi dari desa menuju Polsek/Polres untuk penerbitan Surat Keterangan Catatan Kepolisian.";
                estimate = "1 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("Foto/Scan KTP", "Foto/Scan Kartu Keluarga", "Foto/Scan Akta Kelahiran");
                fields = @(
                    [ordered]@{ key = "purpose"; label = "Keperluan SKCK"; placeholder = "Contoh: Melamar Pekerjaan / CPNS"; required = $true },
                    [ordered]@{ key = "policeDestination"; label = "Instansi Kepolisian Tujuan"; placeholder = "Contoh: Polsek Harapan Jaya / Polres Nusantara"; required = $true }
                );
                templateBody = "Berdasarkan catatan administrasi kependudukan dan pengamatan lingkungan desa, warga yang bersangkutan berkelakuan baik, tidak pernah tersangkut perkara pidana, dan diberikan pengantar ke {{policeDestination}} untuk keperluan {{purpose}}."
            },
            [ordered]@{
                id = "lt-domisili"; code = "470"; name = "Surat Keterangan Domisili"; category = "Kependudukan";
                description = "Keterangan resmi tempat tinggal penduduk saat ini untuk keperluan pekerjaan, sekolah, atau administrasi perbankan.";
                estimate = "1 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("Foto/Scan KTP", "Surat Pengantar RT/RW", "Bukti Tempat Tinggal / Surat Sewa");
                fields = @(
                    [ordered]@{ key = "originAddress"; label = "Alamat Asal (Sesuai KTP)"; placeholder = "Alamat asal lengkap"; required = $true },
                    [ordered]@{ key = "currentAddress"; label = "Alamat Domisili Saat Ini"; placeholder = "Alamat tinggal sekarang di desa"; required = $true },
                    [ordered]@{ key = "stayDuration"; label = "Lama Tinggal"; placeholder = "Contoh: 2 Tahun"; required = $true },
                    [ordered]@{ key = "purpose"; label = "Keperluan"; placeholder = "Contoh: Pembukaan rekening / Administrasi kerja"; required = $true }
                );
                templateBody = "Menerangkan bahwa warga dengan data identitas di atas saat ini benar berdomisili dan bertempat tinggal di {{currentAddress}} selama {{stayDuration}} (alamat asal {{originAddress}}). Surat keterangan domisili ini diterbitkan untuk keperluan {{purpose}}."
            },
            [ordered]@{
                id = "lt-lhr"; code = "474"; name = "Surat Keterangan Kelahiran / Kematian"; category = "Kependudukan";
                description = "Pengantar pencatatan peristiwa penting kelahiran atau kematian menuju Dinas Kependudukan dan Pencatatan Sipil.";
                estimate = "1-2 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("KTP Pelapor & Saksi", "Kartu Keluarga", "Surat Keterangan Bidan / Rumah Sakit");
                fields = @(
                    [ordered]@{ key = "eventType"; label = "Jenis Peristiwa"; placeholder = "Kelahiran atau Kematian"; required = $true },
                    [ordered]@{ key = "subjectName"; label = "Nama Subjek (Bayi / Almarhum)"; placeholder = "Nama lengkap"; required = $true },
                    [ordered]@{ key = "eventDate"; label = "Tanggal & Lokasi Peristiwa"; placeholder = "Contoh: 12 November 2026 di RSUD"; required = $true },
                    [ordered]@{ key = "purpose"; label = "Keperluan"; placeholder = "Contoh: Pengurusan Akta di Disdukcapil"; required = $true }
                );
                templateBody = "Menerangkan bahwa telah terjadi peristiwa {{eventType}} atas nama {{subjectName}} pada {{eventDate}} berdasarkan laporan resmi dan keterangan saksi/fasilitas kesehatan. Surat ini dibuat untuk {{purpose}}."
            },
            [ordered]@{
                id = "lt-bm"; code = "474.2"; name = "Surat Keterangan Belum Menikah"; category = "Kependudukan";
                description = "Surat pernyataan status perkawinan belum menikah untuk persyaratan pernikahan (N1-N4) atau pendaftaran instansi.";
                estimate = "1 Hari Kerja"; fee = "Gratis"; isActive = $true;
                requirements = @("Foto/Scan KTP", "Foto/Scan Kartu Keluarga", "Surat Pernyataan Bermaterai");
                fields = @(
                    [ordered]@{ key = "purpose"; label = "Keperluan Surat"; placeholder = "Contoh: Persyaratan pendaftaran kerja / Pernikahan"; required = $true }
                );
                templateBody = "Yang bertanda tangan di bawah ini Kepala Desa Sukamaju menerangkan berdasarkan data kependudukan dan pengantar RT/RW bahwa yang bersangkutan berstatus Belum Kawin / Belum Pernah Menikah. Surat keterangan ini diberikan untuk keperluan {{purpose}}."
            }
        )
        requests = @(
            [ordered]@{
                id = "req-1"; registrationNumber = "REG-2026-0001"; userId = "usr-warga-1"; residentId = "res-1";
                letterTypeId = "lt-sku"; letterTypeName = "Surat Keterangan Usaha (SKU)"; status = "Selesai";
                applicant = [ordered]@{ nik = "3201011505920001"; name = "Budi Santoso"; birthPlace = "Bandung"; birthDate = "1992-05-15"; phone = "081234567890"; address = "Dusun Krajan RT 02/RW 01" };
                formData = [ordered]@{ businessName = "Warung Sembako Barokah"; businessSector = "Perdagangan Eceran"; businessAddress = "Dusun Krajan RT 02/RW 01"; businessSince = "Sejak 2021"; purpose = "Persyaratan pengajuan KUR Mikro" };
                attachments = @(
                    [ordered]@{ id = "att-1"; label = "KTP Pemilik"; fileName = "ktp-budi-contoh.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $true },
                    [ordered]@{ id = "att-2"; label = "Kartu Keluarga"; fileName = "kk-budi-contoh.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $true }
                );
                verificationNotes = "Seluruh dokumen lengkap dan sesuai data kependudukan.";
                messages = @(
                    [ordered]@{ id = "msg-1"; senderName = "Budi Santoso"; senderRole = "warga"; text = "Mohon dibantu proses untuk keperluan KUR minggu ini."; createdAt = "2026-11-20T09:10:00Z" },
                    [ordered]@{ id = "msg-2"; senderName = "Rina Kartika"; senderRole = "operator"; text = "Berkas sudah diverifikasi dan diteruskan ke Kepala Desa."; createdAt = "2026-11-20T11:30:00Z" }
                );
                histories = @(
                    [ordered]@{ oldStatus = "Draft"; newStatus = "Diajukan"; changedBy = "Budi Santoso"; role = "warga"; notes = "Permohonan dikirim melalui portal warga."; createdAt = "2026-11-20T09:05:00Z" },
                    [ordered]@{ oldStatus = "Diajukan"; newStatus = "Dalam Verifikasi"; changedBy = "Rina Kartika"; role = "operator"; notes = "Operator mulai memeriksa kelengkapan berkas."; createdAt = "2026-11-20T10:15:00Z" },
                    [ordered]@{ oldStatus = "Dalam Verifikasi"; newStatus = "Terverifikasi"; changedBy = "Rina Kartika"; role = "operator"; notes = "Data dan berkas persyaratan dinyatakan lengkap."; createdAt = "2026-11-20T11:20:00Z" },
                    [ordered]@{ oldStatus = "Terverifikasi"; newStatus = "Menunggu Persetujuan"; changedBy = "Rina Kartika"; role = "operator"; notes = "Draft surat nomor 503/011/DS-SKM/XI/2026 dikirim ke Kepala Desa."; createdAt = "2026-11-20T11:35:00Z" },
                    [ordered]@{ oldStatus = "Menunggu Persetujuan"; newStatus = "Selesai"; changedBy = "H. Ahmad Fauzi, S.Sos."; role = "kepala_desa"; notes = "Disetujui dan diterbitkan ke Arsip Digital."; createdAt = "2026-11-20T14:00:00Z" }
                );
                createdAt = "2026-11-20T09:05:00Z"; updatedAt = "2026-11-20T14:00:00Z"
            },
            [ordered]@{
                id = "req-2"; registrationNumber = "REG-2026-0002"; userId = "usr-warga-1"; residentId = "res-1";
                letterTypeId = "lt-domisili"; letterTypeName = "Surat Keterangan Domisili"; status = "Menunggu Persetujuan";
                applicant = [ordered]@{ nik = "3201011505920001"; name = "Budi Santoso"; birthPlace = "Bandung"; birthDate = "1992-05-15"; phone = "081234567890"; address = "Dusun Krajan RT 02/RW 01" };
                formData = [ordered]@{ originAddress = "Jl. Cihampelas No. 45, Bandung"; currentAddress = "Dusun Krajan RT 02/RW 01, Desa Sukamaju"; stayDuration = "4 Tahun"; purpose = "Administrasi pembaruan data rekening bank" };
                attachments = @(
                    [ordered]@{ id = "att-3"; label = "KTP Pemohon"; fileName = "ktp-budi-domisili.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $true },
                    [ordered]@{ id = "att-4"; label = "Pengantar RT/RW"; fileName = "pengantar-rt-02.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $true }
                );
                verificationNotes = "Identitas sesuai NIK dan pengantar RT/RW valid.";
                messages = @();
                histories = @(
                    [ordered]@{ oldStatus = "Draft"; newStatus = "Diajukan"; changedBy = "Budi Santoso"; role = "warga"; notes = "Permohonan diajukan."; createdAt = "2026-11-26T08:30:00Z" },
                    [ordered]@{ oldStatus = "Diajukan"; newStatus = "Terverifikasi"; changedBy = "Rina Kartika"; role = "operator"; notes = "Berkas diverifikasi lengkap."; createdAt = "2026-11-26T10:00:00Z" },
                    [ordered]@{ oldStatus = "Terverifikasi"; newStatus = "Menunggu Persetujuan"; changedBy = "Rina Kartika"; role = "operator"; notes = "Draft nomor 470/012/DS-SKM/XI/2026 menunggu persetujuan Kepala Desa."; createdAt = "2026-11-26T10:30:00Z" }
                );
                createdAt = "2026-11-26T08:30:00Z"; updatedAt = "2026-11-26T10:30:00Z"
            },
            [ordered]@{
                id = "req-3"; registrationNumber = "REG-2026-0003"; userId = "usr-warga-2"; residentId = "res-2";
                letterTypeId = "lt-skck"; letterTypeName = "Surat Pengantar SKCK"; status = "Diajukan";
                applicant = [ordered]@{ nik = "3201015208960002"; name = "Siti Aminah"; birthPlace = "Garut"; birthDate = "1996-08-12"; phone = "081298765432"; address = "Dusun Melati RT 04/RW 02" };
                formData = [ordered]@{ purpose = "Melamar pekerjaan di perusahaan swasta"; policeDestination = "Polsek Harapan Jaya" };
                attachments = @(
                    [ordered]@{ id = "att-5"; label = "KTP Pemohon"; fileName = "ktp-siti.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $false },
                    [ordered]@{ id = "att-6"; label = "Kartu Keluarga"; fileName = "kk-siti.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $false }
                );
                verificationNotes = "";
                messages = @();
                histories = @(
                    [ordered]@{ oldStatus = "Draft"; newStatus = "Diajukan"; changedBy = "Siti Aminah"; role = "warga"; notes = "Permohonan baru masuk antrean operator."; createdAt = "2026-11-28T07:15:00Z" }
                );
                createdAt = "2026-11-28T07:15:00Z"; updatedAt = "2026-11-28T07:15:00Z"
            },
            [ordered]@{
                id = "req-4"; registrationNumber = "REG-2026-0004"; userId = "usr-warga-2"; residentId = "res-2";
                letterTypeId = "lt-sktm"; letterTypeName = "Surat Keterangan Tidak Mampu (SKTM)"; status = "Perlu Perbaikan";
                applicant = [ordered]@{ nik = "3201015208960002"; name = "Siti Aminah"; birthPlace = "Garut"; birthDate = "1996-08-12"; phone = "081298765432"; address = "Dusun Melati RT 04/RW 02" };
                formData = [ordered]@{ dependents = "2 Orang"; incomeEstimate = "Rp 1.400.000"; purpose = "Pengajuan keringanan biaya pendidikan" };
                attachments = @(
                    [ordered]@{ id = "att-7"; label = "KTP & KK"; fileName = "ktp-kk-siti.svg"; mimeType = "image/svg+xml"; size = 1024; storedName = ""; checked = $true }
                );
                verificationNotes = "Mohon unggah foto kondisi rumah tampak depan serta surat pengantar RT 04/RW 02 yang jelas.";
                messages = @(
                    [ordered]@{ id = "msg-3"; senderName = "Rina Kartika"; senderRole = "operator"; text = "Lampiran foto rumah belum terunggah. Silakan lengkapi melalui tombol Perbaiki & Kirim Ulang."; createdAt = "2026-11-27T13:00:00Z" }
                );
                histories = @(
                    [ordered]@{ oldStatus = "Draft"; newStatus = "Diajukan"; changedBy = "Siti Aminah"; role = "warga"; notes = "Permohonan dikirim."; createdAt = "2026-11-27T10:00:00Z" },
                    [ordered]@{ oldStatus = "Diajukan"; newStatus = "Dalam Verifikasi"; changedBy = "Rina Kartika"; role = "operator"; notes = "Pemeriksaan kelengkapan dokumen."; createdAt = "2026-11-27T12:30:00Z" },
                    [ordered]@{ oldStatus = "Dalam Verifikasi"; newStatus = "Perlu Perbaikan"; changedBy = "Rina Kartika"; role = "operator"; notes = "Mohon unggah foto kondisi rumah tampak depan serta surat pengantar RT 04/RW 02 yang jelas."; createdAt = "2026-11-27T13:00:00Z" }
                );
                createdAt = "2026-11-27T10:00:00Z"; updatedAt = "2026-11-27T13:00:00Z"
            }
        )
        letters = @(
            [ordered]@{
                id = "ltr-1"; requestId = "req-1"; registrationNumber = "REG-2026-0001"; letterNumber = "503/011/DS-SKM/XI/2026";
                verificationCode = "VER-SIDESA-2026-0011"; letterTypeName = "Surat Keterangan Usaha (SKU)";
                applicantName = "Budi Santoso"; applicantNikMasked = "3201" + ([string]::new([char]0x2022, 8)) + "0001";
                contentBody = "Yang bertanda tangan di bawah ini Kepala Desa Sukamaju menerangkan bahwa penduduk atas nama Budi Santoso benar memiliki dan menjalankan usaha Warung Sembako Barokah di bidang Perdagangan Eceran yang beralamat di Dusun Krajan RT 02/RW 01 (Sejak 2021). Surat keterangan ini diberikan untuk keperluan Persyaratan pengajuan KUR Mikro.";
                version = 1; status = "Selesai"; createdBy = "Rina Kartika"; approverId = "usr-kades-1"; approverName = "H. Ahmad Fauzi, S.Sos.";
                approvalNotes = "Disetujui sesuai hasil verifikasi."; approvedAt = "2026-11-20T14:00:00Z"; issuedAt = "2026-11-20T14:00:00Z"
            },
            [ordered]@{
                id = "ltr-2"; requestId = "req-2"; registrationNumber = "REG-2026-0002"; letterNumber = "470/012/DS-SKM/XI/2026";
                verificationCode = ""; letterTypeName = "Surat Keterangan Domisili";
                applicantName = "Budi Santoso"; applicantNikMasked = "3201" + ([string]::new([char]0x2022, 8)) + "0001";
                contentBody = "Menerangkan bahwa warga atas nama Budi Santoso saat ini benar berdomisili dan bertempat tinggal di Dusun Krajan RT 02/RW 01, Desa Sukamaju selama 4 Tahun (alamat asal Jl. Cihampelas No. 45, Bandung). Surat keterangan domisili ini diterbitkan untuk keperluan Administrasi pembaruan data rekening bank.";
                version = 1; status = "Menunggu Persetujuan"; createdBy = "Rina Kartika"; approverId = $null; approverName = $null;
                approvalNotes = ""; approvedAt = $null; issuedAt = $null
            }
        )
        notifications = @(
            [ordered]@{ id = "ntf-1"; userId = "usr-warga-1"; message = "Surat Keterangan Usaha (503/011/DS-SKM/XI/2026) telah disetujui dan siap diunduh."; isRead = $false; createdAt = "2026-11-20T14:00:00Z" },
            [ordered]@{ id = "ntf-2"; userId = "usr-warga-2"; message = "Permohonan REG-2026-0004 membutuhkan perbaikan berkas oleh pemohon."; isRead = $false; createdAt = "2026-11-27T13:00:00Z" },
            [ordered]@{ id = "ntf-3"; userId = "usr-kades-1"; message = "1 draft surat (REG-2026-0002) menunggu persetujuan Kepala Desa."; isRead = $false; createdAt = "2026-11-26T10:30:00Z" },
            [ordered]@{ id = "ntf-4"; userId = "usr-op-1"; message = "Permohonan baru REG-2026-0003 masuk ke meja verifikasi."; isRead = $false; createdAt = "2026-11-28T07:15:00Z" }
        )
        activityLogs = @(
            [ordered]@{ id = "log-1"; userId = "usr-warga-1"; userName = "Budi Santoso"; role = "warga"; action = "SUBMIT_REQUEST"; entityType = "letter_requests"; entityId = "REG-2026-0001"; detail = "Mengajukan Surat Keterangan Usaha (SKU)"; createdAt = "2026-11-20T09:05:00Z" },
            [ordered]@{ id = "log-2"; userId = "usr-op-1"; userName = "Rina Kartika"; role = "operator"; action = "VERIFY_PASS"; entityType = "letter_requests"; entityId = "REG-2026-0001"; detail = "Meloloskan verifikasi berkas REG-2026-0001"; createdAt = "2026-11-20T11:20:00Z" },
            [ordered]@{ id = "log-3"; userId = "usr-kades-1"; userName = "H. Ahmad Fauzi, S.Sos."; role = "kepala_desa"; action = "APPROVE_LETTER"; entityType = "letters"; entityId = "503/011/DS-SKM/XI/2026"; detail = "Menyetujui dan menerbitkan surat SKU ke Arsip Digital"; createdAt = "2026-11-20T14:00:00Z" },
            [ordered]@{ id = "log-4"; userId = "usr-op-1"; userName = "Rina Kartika"; role = "operator"; action = "REQUEST_REVISION"; entityType = "letter_requests"; entityId = "REG-2026-0004"; detail = "Meminta perbaikan berkas SKTM (foto rumah belum diunggah)"; createdAt = "2026-11-27T13:00:00Z" }
        )
        sessions = @()
        lastUpdated = $now
    }
}

function Load-Db {
    if (-not (Test-Path $DbPath)) {
        $init = Get-InitialDatabase
        Save-Db $init
        return $init
    }
    $raw = Get-Content -Path $DbPath -Raw -Encoding UTF8
    if ([string]::IsNullOrWhiteSpace($raw)) {
        $init = Get-InitialDatabase
        Save-Db $init
        return $init
    }
    return ($raw | ConvertFrom-Json)
}

function Save-Db($db) {
    $db.lastUpdated = Get-UtcNowIso
    $json = $db | ConvertTo-Json -Depth 15
    [System.IO.File]::WriteAllText($DbPath, $json, [System.Text.Encoding]::UTF8)
}

function To-Array($val) {
    if ($null -eq $val) { return @() }
    if ($val -is [System.Array]) { return $val }
    return @($val)
}

function Mask-Nik([string]$nik) {
    $dots = [string]::new([char]0x2022, 8)
    if ([string]::IsNullOrEmpty($nik) -or $nik.Length -lt 8) { return $dots }
    return $nik.Substring(0, 4) + $dots + $nik.Substring($nik.Length - 4)
}

function Get-RomanMonth([int]$m) {
    $romans = @("", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII")
    if ($m -ge 1 -and $m -le 12) { return $romans[$m] }
    return "XI"
}

function New-LetterNumber($db, [string]$code) {
    $seq = [int]$db.villageConfig.nextSequence
    $db.villageConfig.nextSequence = $seq + 1
    $padded = $seq.ToString("000")
    $now = Get-Date
    $fmt = [string]$db.villageConfig.letterNumberFormat
    if ([string]::IsNullOrWhiteSpace($fmt)) { $fmt = "{KODE}/{URUT}/DS-SKM/{BULAN_ROMAWI}/{TAHUN}" }
    $num = $fmt.Replace("{KODE}", $code).Replace("{URUT}", $padded).Replace("{BULAN_ROMAWI}", (Get-RomanMonth $now.Month)).Replace("{TAHUN}", $now.Year.ToString())
    return $num
}

function Add-AuditLog($db, $user, [string]$action, [string]$entityType, [string]$entityId, [string]$detail) {
    $logs = [System.Collections.ArrayList]@(To-Array $db.activityLogs)
    $entry = [ordered]@{
        id = "log-" + [guid]::NewGuid().ToString().Substring(0, 8)
        userId = $user.id
        userName = $user.name
        role = $user.role
        action = $action
        entityType = $entityType
        entityId = $entityId
        detail = $detail
        createdAt = Get-UtcNowIso
    }
    $logs.Insert(0, $entry)
    if ($logs.Count -gt 200) { $logs = [System.Collections.ArrayList]$logs.GetRange(0, 200) }
    $db.activityLogs = @($logs)
}

function Add-Notification($db, [string]$userId, [string]$message) {
    if ([string]::IsNullOrWhiteSpace($userId)) { return }
    $notifs = [System.Collections.ArrayList]@(To-Array $db.notifications)
    $entry = [ordered]@{
        id = "ntf-" + [guid]::NewGuid().ToString().Substring(0, 8)
        userId = $userId
        message = $message
        isRead = $false
        createdAt = Get-UtcNowIso
    }
    $notifs.Insert(0, $entry)
    if ($notifs.Count -gt 150) { $notifs = [System.Collections.ArrayList]$notifs.GetRange(0, 150) }
    $db.notifications = @($notifs)
}

function Notify-Role($db, [string]$role, [string]$message) {
    foreach ($u in (To-Array $db.users)) {
        if ($u.role -eq $role -and $u.status -eq "active") {
            Add-Notification $db $u.id $message
        }
    }
}

function Sanitize-User($u) {
    if ($null -eq $u) { return $null }
    return [ordered]@{
        id = $u.id
        name = $u.name
        email = $u.email
        phone = $u.phone
        role = $u.role
        status = $u.status
        residentId = $u.residentId
        nikVerified = [bool]$u.nikVerified
        createdAt = $u.createdAt
    }
}

function Get-AuthUser($db, $request) {
    $auth = $request.Headers["Authorization"]
    $token = ""
    if (-not [string]::IsNullOrWhiteSpace($auth) -and $auth.StartsWith("Bearer ")) {
        $token = $auth.Substring(7).Trim()
    } elseif (-not [string]::IsNullOrWhiteSpace($request.QueryString["token"])) {
        $token = $request.QueryString["token"].Trim()
    }
    if ([string]::IsNullOrWhiteSpace($token)) { return $null }
    $session = (To-Array $db.sessions) | Where-Object { $_.token -eq $token } | Select-Object -First 1
    if ($null -eq $session) { return $null }
    $user = (To-Array $db.users) | Where-Object { $_.id -eq $session.userId -and $_.status -eq "active" } | Select-Object -First 1
    return $user
}

function Read-JsonBody($request) {
    $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
    $raw = $reader.ReadToEnd()
    $reader.Close()
    if ([string]::IsNullOrWhiteSpace($raw)) { return @{} }
    return ($raw | ConvertFrom-Json)
}

function Send-Json($response, [int]$statusCode, $payload) {
    $response.StatusCode = $statusCode
    $response.ContentType = "application/json; charset=utf-8"
    $response.Headers["Cache-Control"] = "no-store"
    $json = $payload | ConvertTo-Json -Depth 15
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $response.ContentLength64 = $bytes.Length
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.OutputStream.Close()
}

function Send-Error($response, [int]$statusCode, [string]$message) {
    Send-Json $response $statusCode ([ordered]@{ ok = $false; error = $message })
}

function Save-UploadedAttachments($rawAttachments) {
    $saved = @()
    $allowedExt = @(".jpg", ".jpeg", ".png", ".pdf", ".webp", ".svg")
    foreach ($att in (To-Array $rawAttachments)) {
        $fname = [string]$att.fileName
        if ([string]::IsNullOrWhiteSpace($fname)) { continue }
        $ext = [System.IO.Path]::GetExtension($fname).ToLower()
        if ($allowedExt -notcontains $ext) {
            throw "Format file '$fname' tidak diizinkan. Gunakan JPG, PNG, WEBP, atau PDF."
        }
        $storedName = ""
        $size = [int]$att.size
        $dataUrl = [string]$att.dataUrl
        if (-not [string]::IsNullOrWhiteSpace($dataUrl) -and $dataUrl.Contains(",")) {
            $b64 = $dataUrl.Split(",", 2)[1]
            $fileBytes = [System.Convert]::FromBase64String($b64)
            if ($fileBytes.Length -gt 2621440) {
                throw "Ukuran file '$fname' melebihi batas maksimal 2,5 MB."
            }
            $size = $fileBytes.Length
            $storedName = ([guid]::NewGuid().ToString().Substring(0, 12)) + $ext
            $dest = Join-Path $StorageDir $storedName
            [System.IO.File]::WriteAllBytes($dest, $fileBytes)
        }
        $saved += [ordered]@{
            id = "att-" + [guid]::NewGuid().ToString().Substring(0, 8)
            label = if ($att.label) { [string]$att.label } else { "Dokumen Pendukung" }
            fileName = $fname
            mimeType = if ($att.mimeType) { [string]$att.mimeType } else { "application/octet-stream" }
            size = $size
            storedName = $storedName
            checked = $false
        }
    }
    return $saved
}

function Get-MimeType([string]$path) {
    switch ([System.IO.Path]::GetExtension($path).ToLower()) {
        ".html" { return "text/html; charset=utf-8" }
        ".css"  { return "text/css; charset=utf-8" }
        ".js"   { return "application/javascript; charset=utf-8" }
        ".json" { return "application/json; charset=utf-8" }
        ".svg"  { return "image/svg+xml" }
        ".png"  { return "image/png" }
        ".jpg"  { return "image/jpeg" }
        ".jpeg" { return "image/jpeg" }
        ".webp" { return "image/webp" }
        ".pdf"  { return "application/pdf" }
        ".md"   { return "text/markdown; charset=utf-8" }
        default { return "application/octet-stream" }
    }
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  SIDESA Web Server berjalan di $prefix" -ForegroundColor Green
Write-Host "  Portal Publik & Warga : $($prefix)index.html" -ForegroundColor White
Write-Host "  Portal Petugas & Kades: $($prefix)petugas.html" -ForegroundColor White
Write-Host "  Tekan Ctrl+C untuk menghentikan server." -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# Ensure DB exists at startup
$null = Load-Db

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response
        $path = $req.Url.AbsolutePath
        $method = $req.HttpMethod.ToUpper()

        try {
            if ($method -eq "OPTIONS") {
                $res.StatusCode = 204
                $res.OutputStream.Close()
                continue
            }

            # API Routing
            if ($path.StartsWith("/api/")) {
                $db = Load-Db
                $user = Get-AuthUser $db $req

                if ($path -eq "/api/health" -and $method -eq "GET") {
                    Send-Json $res 200 ([ordered]@{ ok = $true; engine = "powershell"; version = "1.0.0" })
                    continue
                }

                if ($path -eq "/api/bootstrap" -and $method -eq "GET") {
                    $allReqs = @(To-Array $db.requests)
                    $allLetters = @(To-Array $db.letters)
                    $stats = [ordered]@{
                        totalRequests = $allReqs.Count
                        completedLetters = @($allLetters | Where-Object { $_.status -eq "Selesai" }).Count
                        inProgress = @($allReqs | Where-Object { @("Diajukan","Dalam Verifikasi","Perlu Perbaikan","Terverifikasi","Draft Surat","Menunggu Persetujuan") -contains $_.status }).Count
                        rejected = @($allReqs | Where-Object { $_.status -eq "Ditolak" }).Count
                        activeLetterTypes = @(To-Array $db.letterTypes | Where-Object { $_.isActive }).Count
                    }

                    $payload = [ordered]@{
                        ok = $true
                        villageConfig = $db.villageConfig
                        letterTypes = @(To-Array $db.letterTypes)
                        stats = $stats
                        currentUser = if ($user) { Sanitize-User $user } else { $null }
                        requests = @()
                        letters = @()
                        residents = @()
                        users = @()
                        notifications = @()
                        activityLogs = @()
                    }

                    if ($null -ne $user) {
                        $payload.notifications = @(To-Array $db.notifications | Where-Object { $_.userId -eq $user.id })
                        if ($user.role -eq "warga") {
                            $payload.requests = @($allReqs | Where-Object { $_.userId -eq $user.id })
                            $ownReqIds = @($payload.requests | ForEach-Object { $_.id })
                            $payload.letters = @($allLetters | Where-Object { ($ownReqIds -contains $_.requestId) -and $_.status -eq "Selesai" })
                            if ($user.residentId) {
                                $payload.residents = @(To-Array $db.residents | Where-Object { $_.id -eq $user.residentId })
                            }
                        } elseif ($user.role -eq "operator") {
                            $payload.requests = $allReqs
                            $payload.letters = $allLetters
                            $payload.residents = @(To-Array $db.residents)
                            $payload.users = @(To-Array $db.users | Where-Object { $_.role -eq "warga" } | ForEach-Object { Sanitize-User $_ })
                            $payload.activityLogs = @(To-Array $db.activityLogs | Select-Object -First 40)
                        } elseif ($user.role -eq "kepala_desa") {
                            $payload.requests = $allReqs
                            $payload.letters = $allLetters
                            $payload.activityLogs = @(To-Array $db.activityLogs | Select-Object -First 40)
                        } elseif ($user.role -eq "admin") {
                            $payload.requests = $allReqs
                            $payload.letters = $allLetters
                            $payload.residents = @(To-Array $db.residents)
                            $payload.users = @(To-Array $db.users | ForEach-Object { Sanitize-User $_ })
                            $payload.activityLogs = @(To-Array $db.activityLogs)
                        }
                    }

                    Send-Json $res 200 $payload
                    continue
                }

                if ($path -eq "/api/auth/login" -and $method -eq "POST") {
                    $body = Read-JsonBody $req
                    $email = ([string]$body.email).Trim().ToLower()
                    $pw = [string]$body.password
                    $found = (To-Array $db.users) | Where-Object { $_.email.ToLower() -eq $email } | Select-Object -First 1
                    if ($null -eq $found -or -not (Test-PasswordHash $pw $found.passwordHash)) {
                        Send-Error $res 401 "Email atau kata sandi salah."
                        continue
                    }
                    if ($found.status -ne "active") {
                        Send-Error $res 403 "Akun Anda sedang dinonaktifkan. Hubungi Super Admin desa."
                        continue
                    }
                    $token = New-Token
                    $sessions = [System.Collections.ArrayList]@(To-Array $db.sessions)
                    $sessions.Add([ordered]@{ token = $token; userId = $found.id; createdAt = Get-UtcNowIso }) | Out-Null
                    if ($sessions.Count -gt 100) { $sessions.RemoveAt(0) }
                    $db.sessions = @($sessions)
                    Add-AuditLog $db $found "LOGIN" "users" $found.id "Masuk ke sistem SIDESA"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; token = $token; user = (Sanitize-User $found) })
                    continue
                }

                if ($path -eq "/api/auth/register" -and $method -eq "POST") {
                    $body = Read-JsonBody $req
                    $name = ([string]$body.name).Trim()
                    $email = ([string]$body.email).Trim().ToLower()
                    $phone = ([string]$body.phone).Trim()
                    $nik = ([string]$body.nik).Trim()
                    $pw = [string]$body.password
                    if ([string]::IsNullOrWhiteSpace($name) -or [string]::IsNullOrWhiteSpace($email) -or $pw.Length -lt 6) {
                        Send-Error $res 400 "Nama, email, dan kata sandi (minimal 6 karakter) wajib diisi."
                        continue
                    }
                    $exists = (To-Array $db.users) | Where-Object { $_.email.ToLower() -eq $email } | Select-Object -First 1
                    if ($null -ne $exists) {
                        Send-Error $res 409 "Email sudah terdaftar."
                        continue
                    }
                    $matchedRes = $null
                    if (-not [string]::IsNullOrWhiteSpace($nik)) {
                        $matchedRes = (To-Array $db.residents) | Where-Object { $_.nik -eq $nik } | Select-Object -First 1
                    }
                    $uid = "usr-" + [guid]::NewGuid().ToString().Substring(0, 8)
                    $newUser = [ordered]@{
                        id = $uid
                        name = $name
                        email = $email
                        phone = $phone
                        role = "warga"
                        status = "active"
                        residentId = if ($matchedRes) { $matchedRes.id } else { $null }
                        nikVerified = if ($matchedRes) { $true } else { $false }
                        passwordHash = (Get-PasswordHash -Password $pw)
                        createdAt = Get-UtcNowIso
                    }
                    if ($matchedRes) {
                        $matchedRes.userId = $uid
                        $matchedRes.linkStatus = "Terverifikasi"
                    }
                    $users = [System.Collections.ArrayList]@(To-Array $db.users)
                    $users.Add($newUser) | Out-Null
                    $db.users = @($users)

                    $token = New-Token
                    $sessions = [System.Collections.ArrayList]@(To-Array $db.sessions)
                    $sessions.Add([ordered]@{ token = $token; userId = $uid; createdAt = Get-UtcNowIso }) | Out-Null
                    $db.sessions = @($sessions)

                    Add-AuditLog $db $newUser "REGISTER" "users" $uid "Registrasi akun masyarakat baru"
                    Save-Db $db
                    Send-Json $res 201 ([ordered]@{ ok = $true; token = $token; user = (Sanitize-User $newUser) })
                    continue
                }

                if ($path -eq "/api/auth/logout" -and $method -eq "POST") {
                    if ($null -ne $user) {
                        $auth = $req.Headers["Authorization"]
                        $tok = if ($auth -and $auth.StartsWith("Bearer ")) { $auth.Substring(7).Trim() } else { "" }
                        $db.sessions = @(To-Array $db.sessions | Where-Object { $_.token -ne $tok })
                        Add-AuditLog $db $user "LOGOUT" "users" $user.id "Keluar dari sistem"
                        Save-Db $db
                    }
                    Send-Json $res 200 ([ordered]@{ ok = $true })
                    continue
                }

                if ($path -eq "/api/auth/change-password" -and $method -eq "POST") {
                    if ($null -eq $user) { Send-Error $res 401 "Silakan login terlebih dahulu."; continue }
                    $body = Read-JsonBody $req
                    if (-not (Test-PasswordHash ([string]$body.oldPassword) $user.passwordHash)) {
                        Send-Error $res 400 "Kata sandi lama tidak sesuai."
                        continue
                    }
                    $newPw = [string]$body.newPassword
                    if ($newPw.Length -lt 6) {
                        Send-Error $res 400 "Kata sandi baru minimal 6 karakter."
                        continue
                    }
                    $user.passwordHash = Get-PasswordHash -Password $newPw
                    Add-AuditLog $db $user "CHANGE_PASSWORD" "users" $user.id "Mengubah kata sandi akun"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true })
                    continue
                }

                if ($path -eq "/api/track" -and $method -eq "GET") {
                    $reg = ([string]$req.QueryString["reg"]).Trim().ToUpper()
                    if ([string]::IsNullOrWhiteSpace($reg)) { Send-Error $res 400 "Nomor registrasi wajib diisi."; continue }
                    $foundReq = (To-Array $db.requests) | Where-Object { $_.registrationNumber.ToUpper() -eq $reg } | Select-Object -First 1
                    if ($null -eq $foundReq) { Send-Error $res 404 "Permohonan dengan nomor '$reg' tidak ditemukan."; continue }
                    $ltr = (To-Array $db.letters) | Where-Object { $_.requestId -eq $foundReq.id -and $_.status -eq "Selesai" } | Select-Object -First 1
                    $safe = [ordered]@{
                        registrationNumber = $foundReq.registrationNumber
                        letterTypeName = $foundReq.letterTypeName
                        applicantName = $foundReq.applicant.name
                        applicantNikMasked = Mask-Nik $foundReq.applicant.nik
                        status = $foundReq.status
                        verificationNotes = if ($foundReq.status -eq "Perlu Perbaikan" -or $foundReq.status -eq "Ditolak") { $foundReq.verificationNotes } else { "" }
                        histories = @(To-Array $foundReq.histories)
                        createdAt = $foundReq.createdAt
                        updatedAt = $foundReq.updatedAt
                        letterNumber = if ($ltr) { $ltr.letterNumber } else { $null }
                        verificationCode = if ($ltr) { $ltr.verificationCode } else { $null }
                    }
                    Send-Json $res 200 ([ordered]@{ ok = $true; result = $safe })
                    continue
                }

                if ($path -eq "/api/verify" -and $method -eq "GET") {
                    $code = ([string]$req.QueryString["code"]).Trim().ToUpper()
                    if ([string]::IsNullOrWhiteSpace($code)) { Send-Error $res 400 "Kode verifikasi atau nomor surat wajib diisi."; continue }
                    $ltr = (To-Array $db.letters) | Where-Object {
                        ($_.verificationCode -and $_.verificationCode.ToUpper() -eq $code) -or
                        ($_.letterNumber -and $_.letterNumber.ToUpper() -eq $code)
                    } | Select-Object -First 1
                    if ($null -eq $ltr -or $ltr.status -ne "Selesai") {
                        Send-Json $res 200 ([ordered]@{ ok = $true; valid = $false; message = "Dokumen tidak ditemukan atau belum resmi diterbitkan." })
                        continue
                    }
                    Send-Json $res 200 ([ordered]@{
                        ok = $true
                        valid = $true
                        document = [ordered]@{
                            letterNumber = $ltr.letterNumber
                            verificationCode = $ltr.verificationCode
                            letterTypeName = $ltr.letterTypeName
                            applicantName = $ltr.applicantName
                            applicantNikMasked = $ltr.applicantNikMasked
                            approverName = $ltr.approverName
                            issuedAt = $ltr.issuedAt
                            villageName = $db.villageConfig.villageName
                            status = $ltr.status
                        }
                    })
                    continue
                }

                # Authenticated endpoints below
                if ($null -eq $user) {
                    Send-Error $res 401 "Autentikasi diperlukan untuk mengakses fitur ini."
                    continue
                }

                if ($path -eq "/api/uploads" -and $method -eq "GET") {
                    $attId = ([string]$req.QueryString["id"]).Trim()
                    $reqMatch = $null
                    $attMatch = $null
                    foreach ($r in (To-Array $db.requests)) {
                        foreach ($a in (To-Array $r.attachments)) {
                            if ($a.id -eq $attId) { $reqMatch = $r; $attMatch = $a; break }
                        }
                        if ($attMatch) { break }
                    }
                    if ($null -eq $attMatch) { Send-Error $res 404 "Lampiran tidak ditemukan."; continue }
                    if ($user.role -eq "warga" -and $reqMatch.userId -ne $user.id) {
                        Send-Error $res 403 "Anda tidak berhak mengakses berkas milik pengguna lain."
                        continue
                    }
                    if ([string]::IsNullOrWhiteSpace($attMatch.storedName)) {
                        $svg = "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='380'><rect width='100%' height='100%' fill='#f1f5f9'/><rect x='24' y='24' width='592' height='332' rx='16' fill='#ffffff' stroke='#cbd5e1' stroke-width='2'/><text x='48' y='80' font-family='sans-serif' font-size='22' font-weight='bold' fill='#0f766e'>Pratinjau Berkas Persyaratan (Contoh)</text><text x='48' y='130' font-family='sans-serif' font-size='16' fill='#334155'>Label: $($attMatch.label)</text><text x='48' y='165' font-family='sans-serif' font-size='16' fill='#334155'>Nama File: $($attMatch.fileName)</text><text x='48' y='205' font-family='sans-serif' font-size='14' fill='#64748b'>Nomor Registrasi: $($reqMatch.registrationNumber)</text><text x='48' y='280' font-family='sans-serif' font-size='13' fill='#0f766e'>SIDESA - Sistem Informasi Pelayanan Administrasi Desa</text></svg>"
                        $bytes = [System.Text.Encoding]::UTF8.GetBytes($svg)
                        $res.StatusCode = 200
                        $res.ContentType = "image/svg+xml"
                        $res.ContentLength64 = $bytes.Length
                        $res.OutputStream.Write($bytes, 0, $bytes.Length)
                        $res.OutputStream.Close()
                        continue
                    }
                    $filePath = Join-Path $StorageDir $attMatch.storedName
                    if (-not (Test-Path $filePath)) { Send-Error $res 404 "File fisik tidak ditemukan."; continue }
                    $bytes = [System.IO.File]::ReadAllBytes($filePath)
                    $res.StatusCode = 200
                    $res.ContentType = Get-MimeType $filePath
                    $res.ContentLength64 = $bytes.Length
                    $res.OutputStream.Write($bytes, 0, $bytes.Length)
                    $res.OutputStream.Close()
                    continue
                }

                if ($path -eq "/api/requests" -and $method -eq "POST") {
                    if ($user.role -ne "warga") {
                        Send-Error $res 403 "Hanya akun masyarakat/warga yang dapat mengajukan permohonan surat."
                        continue
                    }
                    $body = Read-JsonBody $req
                    $lt = (To-Array $db.letterTypes) | Where-Object { $_.id -eq $body.letterTypeId -and $_.isActive } | Select-Object -First 1
                    if ($null -eq $lt) { Send-Error $res 400 "Jenis surat tidak ditemukan atau tidak aktif."; continue }
                    $appData = $body.applicant
                    if ([string]::IsNullOrWhiteSpace($appData.nik) -or ([string]$appData.nik).Trim().Length -ne 16 -or [string]::IsNullOrWhiteSpace($appData.name)) {
                        Send-Error $res 400 "NIK (16 digit) dan Nama Lengkap pemohon wajib diisi."
                        continue
                    }
                    $savedAtts = Save-UploadedAttachments $body.attachments
                    if ($savedAtts.Count -eq 0) {
                        Send-Error $res 400 "Minimal satu dokumen persyaratan wajib diunggah."
                        continue
                    }
                    $nextNum = ((To-Array $db.requests).Count + 1).ToString("0000")
                    $regNum = "REG-" + (Get-Date).Year + "-" + $nextNum
                    $now = Get-UtcNowIso
                    $newReq = [ordered]@{
                        id = "req-" + [guid]::NewGuid().ToString().Substring(0, 8)
                        registrationNumber = $regNum
                        userId = $user.id
                        residentId = $user.residentId
                        letterTypeId = $lt.id
                        letterTypeName = $lt.name
                        status = "Diajukan"
                        applicant = [ordered]@{
                            nik = ([string]$appData.nik).Trim()
                            name = ([string]$appData.name).Trim()
                            birthPlace = ([string]$appData.birthPlace).Trim()
                            birthDate = ([string]$appData.birthDate).Trim()
                            phone = ([string]$appData.phone).Trim()
                            address = ([string]$appData.address).Trim()
                        }
                        formData = $body.formData
                        attachments = @($savedAtts)
                        verificationNotes = ""
                        messages = @()
                        histories = @(
                            [ordered]@{ oldStatus = "Draft"; newStatus = "Diajukan"; changedBy = $user.name; role = $user.role; notes = "Permohonan baru diajukan melalui portal warga."; createdAt = $now }
                        )
                        createdAt = $now
                        updatedAt = $now
                    }
                    $reqs = [System.Collections.ArrayList]@(To-Array $db.requests)
                    $reqs.Insert(0, $newReq)
                    $db.requests = @($reqs)
                    Notify-Role $db "operator" "Permohonan baru $regNum ($($lt.name)) dari $($user.name) masuk antrean."
                    Add-AuditLog $db $user "SUBMIT_REQUEST" "letter_requests" $regNum "Mengajukan $($lt.name)"
                    Save-Db $db
                    Send-Json $res 201 ([ordered]@{ ok = $true; request = $newReq })
                    continue
                }

                if ($path -eq "/api/requests/revise" -and $method -eq "PUT") {
                    if ($user.role -ne "warga") { Send-Error $res 403 "Akses ditolak."; continue }
                    $body = Read-JsonBody $req
                    $target = (To-Array $db.requests) | Where-Object { $_.id -eq $body.requestId -and $_.userId -eq $user.id } | Select-Object -First 1
                    if ($null -eq $target) { Send-Error $res 404 "Permohonan tidak ditemukan."; continue }
                    if ($target.status -ne "Perlu Perbaikan") { Send-Error $res 400 "Hanya permohonan berstatus 'Perlu Perbaikan' yang dapat direvisi."; continue }
                    if ($body.formData) { $target.formData = $body.formData }
                    if ($body.attachments -and (To-Array $body.attachments).Count -gt 0) {
                        $extraAtts = Save-UploadedAttachments $body.attachments
                        $atts = [System.Collections.ArrayList]@(To-Array $target.attachments)
                        foreach ($ea in $extraAtts) { $atts.Add($ea) | Out-Null }
                        $target.attachments = @($atts)
                    }
                    $oldStatus = $target.status
                    $target.status = "Diajukan"
                    $target.updatedAt = Get-UtcNowIso
                    $hist = [System.Collections.ArrayList]@(To-Array $target.histories)
                    $hist.Add([ordered]@{ oldStatus = $oldStatus; newStatus = "Diajukan"; changedBy = $user.name; role = $user.role; notes = if ($body.note) { [string]$body.note } else { "Perbaikan berkas dikirim ulang oleh pemohon." }; createdAt = $target.updatedAt }) | Out-Null
                    $target.histories = @($hist)
                    Notify-Role $db "operator" "Pemohon mengirim ulang perbaikan untuk $($target.registrationNumber)."
                    Add-AuditLog $db $user "REVISE_REQUEST" "letter_requests" $target.registrationNumber "Mengirim ulang perbaikan permohonan"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; request = $target })
                    continue
                }

                if ($path -eq "/api/requests/message" -and $method -eq "POST") {
                    $body = Read-JsonBody $req
                    $target = (To-Array $db.requests) | Where-Object { $_.id -eq $body.requestId } | Select-Object -First 1
                    if ($null -eq $target) { Send-Error $res 404 "Permohonan tidak ditemukan."; continue }
                    if ($user.role -eq "warga" -and $target.userId -ne $user.id) { Send-Error $res 403 "Akses ditolak."; continue }
                    $txt = ([string]$body.text).Trim()
                    if ([string]::IsNullOrWhiteSpace($txt)) { Send-Error $res 400 "Pesan tidak boleh kosong."; continue }
                    $msgs = [System.Collections.ArrayList]@(To-Array $target.messages)
                    $msgs.Add([ordered]@{ id = "msg-" + [guid]::NewGuid().ToString().Substring(0, 8); senderName = $user.name; senderRole = $user.role; text = $txt; createdAt = Get-UtcNowIso }) | Out-Null
                    $target.messages = @($msgs)
                    if ($user.role -eq "warga") {
                        Notify-Role $db "operator" "Pesan baru dari warga pada $($target.registrationNumber)."
                    } else {
                        Add-Notification $db $target.userId "Pesan petugas pada $($target.registrationNumber): $txt"
                    }
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; request = $target })
                    continue
                }

                if ($path -eq "/api/requests/verify" -and $method -eq "POST") {
                    if ($user.role -ne "operator") {
                        Send-Error $res 403 "Hanya Operator Desa yang berwenang melakukan verifikasi permohonan."
                        continue
                    }
                    $body = Read-JsonBody $req
                    $target = (To-Array $db.requests) | Where-Object { $_.id -eq $body.requestId } | Select-Object -First 1
                    if ($null -eq $target) { Send-Error $res 404 "Permohonan tidak ditemukan."; continue }
                    $decision = [string]$body.decision
                    $notes = ([string]$body.notes).Trim()
                    if (@("Dalam Verifikasi", "Terverifikasi", "Perlu Perbaikan", "Ditolak") -notcontains $decision) {
                        Send-Error $res 400 "Keputusan verifikasi tidak valid."
                        continue
                    }
                    if (($decision -eq "Perlu Perbaikan" -or $decision -eq "Ditolak") -and [string]::IsNullOrWhiteSpace($notes)) {
                        Send-Error $res 400 "Catatan/alasan wajib diisi untuk permintaan perbaikan atau penolakan."
                        continue
                    }
                    if ($body.checkedIds) {
                        $checkedSet = @(To-Array $body.checkedIds)
                        foreach ($a in (To-Array $target.attachments)) {
                            $a.checked = ($checkedSet -contains $a.id)
                        }
                    }
                    $oldStatus = $target.status
                    $target.status = $decision
                    if (-not [string]::IsNullOrWhiteSpace($notes)) { $target.verificationNotes = $notes }
                    $target.updatedAt = Get-UtcNowIso
                    $hist = [System.Collections.ArrayList]@(To-Array $target.histories)
                    $hist.Add([ordered]@{ oldStatus = $oldStatus; newStatus = $decision; changedBy = $user.name; role = $user.role; notes = if ($notes) { $notes } else { "Status diperbarui menjadi $decision." }; createdAt = $target.updatedAt }) | Out-Null
                    $target.histories = @($hist)

                    Add-Notification $db $target.userId "Status permohonan $($target.registrationNumber) berubah menjadi $decision."
                    Add-AuditLog $db $user "VERIFY_REQUEST" "letter_requests" $target.registrationNumber "Verifikasi -> $decision"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; request = $target })
                    continue
                }

                if ($path -eq "/api/letters/draft" -and $method -eq "POST") {
                    if ($user.role -ne "operator") {
                        Send-Error $res 403 "Hanya Operator Desa yang berwenang membuat draft surat."
                        continue
                    }
                    $body = Read-JsonBody $req
                    $target = (To-Array $db.requests) | Where-Object { $_.id -eq $body.requestId } | Select-Object -First 1
                    if ($null -eq $target) { Send-Error $res 404 "Permohonan tidak ditemukan."; continue }
                    if (@("Terverifikasi", "Draft Surat") -notcontains $target.status) {
                        Send-Error $res 400 "Draft surat hanya dapat dibuat untuk permohonan yang sudah Terverifikasi."
                        continue
                    }
                    $lt = (To-Array $db.letterTypes) | Where-Object { $_.id -eq $target.letterTypeId } | Select-Object -First 1
                    $code = if ($lt) { $lt.code } else { "470" }
                    $existingLetter = (To-Array $db.letters) | Where-Object { $_.requestId -eq $target.id } | Select-Object -First 1
                    $submitForApproval = [bool]$body.submitForApproval
                    $newStatus = if ($submitForApproval) { "Menunggu Persetujuan" } else { "Draft Surat" }
                    $now = Get-UtcNowIso

                    if ($null -eq $existingLetter) {
                        $lNum = if (-not [string]::IsNullOrWhiteSpace($body.letterNumber)) { ([string]$body.letterNumber).Trim() } else { New-LetterNumber $db $code }
                        $existingLetter = [ordered]@{
                            id = "ltr-" + [guid]::NewGuid().ToString().Substring(0, 8)
                            requestId = $target.id
                            registrationNumber = $target.registrationNumber
                            letterNumber = $lNum
                            verificationCode = ""
                            letterTypeName = $target.letterTypeName
                            applicantName = $target.applicant.name
                            applicantNikMasked = Mask-Nik $target.applicant.nik
                            contentBody = ([string]$body.contentBody).Trim()
                            version = 1
                            status = $newStatus
                            createdBy = $user.name
                            approverId = $null
                            approverName = $null
                            approvalNotes = ""
                            approvedAt = $null
                            issuedAt = $null
                        }
                        $ltrs = [System.Collections.ArrayList]@(To-Array $db.letters)
                        $ltrs.Insert(0, $existingLetter)
                        $db.letters = @($ltrs)
                    } else {
                        if (-not [string]::IsNullOrWhiteSpace($body.letterNumber)) { $existingLetter.letterNumber = ([string]$body.letterNumber).Trim() }
                        $existingLetter.contentBody = ([string]$body.contentBody).Trim()
                        $existingLetter.version = [int]$existingLetter.version + 1
                        $existingLetter.status = $newStatus
                    }

                    $oldStatus = $target.status
                    $target.status = $newStatus
                    $target.updatedAt = $now
                    $hist = [System.Collections.ArrayList]@(To-Array $target.histories)
                    $hist.Add([ordered]@{ oldStatus = $oldStatus; newStatus = $newStatus; changedBy = $user.name; role = $user.role; notes = "Draft surat $($existingLetter.letterNumber) ($newStatus)."; createdAt = $now }) | Out-Null
                    $target.histories = @($hist)

                    if ($submitForApproval) {
                        Notify-Role $db "kepala_desa" "Draft surat $($existingLetter.letterNumber) ($($target.registrationNumber)) menunggu persetujuan Anda."
                        Add-Notification $db $target.userId "Draft surat untuk $($target.registrationNumber) telah diteruskan ke Kepala Desa."
                    }
                    Add-AuditLog $db $user "SAVE_DRAFT" "letters" $existingLetter.letterNumber "Simpan draft ($newStatus)"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; letter = $existingLetter; request = $target })
                    continue
                }

                if ($path -eq "/api/letters/approve" -and $method -eq "POST") {
                    if ($user.role -ne "kepala_desa") {
                        Send-Error $res 403 "Hanya Kepala Desa yang berwenang menyetujui atau menolak draft surat resmi."
                        continue
                    }
                    $body = Read-JsonBody $req
                    $ltr = (To-Array $db.letters) | Where-Object { $_.id -eq $body.letterId } | Select-Object -First 1
                    if ($null -eq $ltr) { Send-Error $res 404 "Draft surat tidak ditemukan."; continue }
                    if ($ltr.status -ne "Menunggu Persetujuan") { Send-Error $res 400 "Surat ini tidak dalam status Menunggu Persetujuan."; continue }
                    $target = (To-Array $db.requests) | Where-Object { $_.id -eq $ltr.requestId } | Select-Object -First 1
                    $decision = [string]$body.decision
                    $notes = ([string]$body.notes).Trim()
                    $now = Get-UtcNowIso

                    if ($decision -eq "approve") {
                        $ltr.status = "Selesai"
                        $ltr.approverId = $user.id
                        $ltr.approverName = $user.name
                        $ltr.approvalNotes = if ($notes) { $notes } else { "Disetujui dan ditandatangani secara digital." }
                        $ltr.approvedAt = $now
                        $ltr.issuedAt = $now
                        $ltr.verificationCode = "VER-SIDESA-" + (Get-Date).Year + "-" + ([guid]::NewGuid().ToString().Substring(0, 6).ToUpper())
                        if ($target) {
                            $target.status = "Selesai"
                            $target.updatedAt = $now
                            $hist = [System.Collections.ArrayList]@(To-Array $target.histories)
                            $hist.Add([ordered]@{ oldStatus = "Menunggu Persetujuan"; newStatus = "Selesai"; changedBy = $user.name; role = $user.role; notes = "Disetujui Kepala Desa. Surat nomor $($ltr.letterNumber) diterbitkan dan diarsipkan."; createdAt = $now }) | Out-Null
                            $target.histories = @($hist)
                            Add-Notification $db $target.userId "Surat Anda ($($ltr.letterNumber)) telah disetujui dan dapat diunduh."
                        }
                        Add-AuditLog $db $user "APPROVE_LETTER" "letters" $ltr.letterNumber "Menyetujui dan menerbitkan surat resmi"
                    } elseif ($decision -eq "reject") {
                        if ([string]::IsNullOrWhiteSpace($notes)) {
                            Send-Error $res 400 "Alasan penolakan wajib diisi."
                            continue
                        }
                        $ltr.status = "Ditolak"
                        $ltr.approverId = $user.id
                        $ltr.approverName = $user.name
                        $ltr.approvalNotes = $notes
                        $ltr.approvedAt = $now
                        if ($target) {
                            $target.status = "Ditolak"
                            $target.verificationNotes = $notes
                            $target.updatedAt = $now
                            $hist = [System.Collections.ArrayList]@(To-Array $target.histories)
                            $hist.Add([ordered]@{ oldStatus = "Menunggu Persetujuan"; newStatus = "Ditolak"; changedBy = $user.name; role = $user.role; notes = "Ditolak Kepala Desa: $notes"; createdAt = $now }) | Out-Null
                            $target.histories = @($hist)
                            Add-Notification $db $target.userId "Permohonan $($target.registrationNumber) ditolak Kepala Desa: $notes"
                        }
                        Add-AuditLog $db $user "REJECT_LETTER" "letters" $ltr.letterNumber "Menolak draft surat: $notes"
                    } else {
                        Send-Error $res 400 "Keputusan tidak dikenal."
                        continue
                    }
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; letter = $ltr })
                    continue
                }

                if ($path -eq "/api/residents" -and ($method -eq "POST" -or $method -eq "PUT")) {
                    if (@("operator", "admin") -notcontains $user.role) {
                        Send-Error $res 403 "Hanya Operator atau Super Admin yang dapat mengelola data penduduk."
                        continue
                    }
                    $body = Read-JsonBody $req
                    $nik = ([string]$body.nik).Trim()
                    if ($nik.Length -ne 16) { Send-Error $res 400 "NIK harus tepat 16 digit."; continue }
                    if ($method -eq "POST") {
                        $dup = (To-Array $db.residents) | Where-Object { $_.nik -eq $nik } | Select-Object -First 1
                        if ($null -ne $dup) { Send-Error $res 409 "NIK $nik sudah terdaftar."; continue }
                        $newRes = [ordered]@{
                            id = "res-" + [guid]::NewGuid().ToString().Substring(0, 8)
                            userId = $null
                            nik = $nik
                            kk = ([string]$body.kk).Trim()
                            name = ([string]$body.name).Trim()
                            birthPlace = ([string]$body.birthPlace).Trim()
                            birthDate = ([string]$body.birthDate).Trim()
                            gender = ([string]$body.gender).Trim()
                            religion = ([string]$body.religion).Trim()
                            maritalStatus = ([string]$body.maritalStatus).Trim()
                            occupation = ([string]$body.occupation).Trim()
                            address = ([string]$body.address).Trim()
                            dusun = ([string]$body.dusun).Trim()
                            phone = ([string]$body.phone).Trim()
                            linkStatus = "Belum Tertaut"
                            siakSyncedAt = $null
                        }
                        $resList = [System.Collections.ArrayList]@(To-Array $db.residents)
                        $resList.Insert(0, $newRes)
                        $db.residents = @($resList)
                        Add-AuditLog $db $user "CREATE_RESIDENT" "residents" $newRes.id "Menambahkan data penduduk $($newRes.name)"
                        Save-Db $db
                        Send-Json $res 201 ([ordered]@{ ok = $true; resident = $newRes })
                        continue
                    } else {
                        $resObj = (To-Array $db.residents) | Where-Object { $_.id -eq $body.id } | Select-Object -First 1
                        if ($null -eq $resObj) { Send-Error $res 404 "Data penduduk tidak ditemukan."; continue }
                        foreach ($prop in @("nik","kk","name","birthPlace","birthDate","gender","religion","maritalStatus","occupation","address","dusun","phone")) {
                            if ($null -ne $body.$prop) { $resObj.$prop = ([string]$body.$prop).Trim() }
                        }
                        if ($body.linkUserEmail) {
                            $uMatch = (To-Array $db.users) | Where-Object { $_.email.ToLower() -eq ([string]$body.linkUserEmail).Trim().ToLower() -and $_.role -eq "warga" } | Select-Object -First 1
                            if ($null -eq $uMatch) { Send-Error $res 404 "Akun warga dengan email tersebut tidak ditemukan."; continue }
                            $resObj.userId = $uMatch.id
                            $resObj.linkStatus = "Terverifikasi"
                            $uMatch.residentId = $resObj.id
                            $uMatch.nikVerified = $true
                        } elseif ($body.unlinkAccount -eq $true) {
                            if ($resObj.userId) {
                                $uPrev = (To-Array $db.users) | Where-Object { $_.id -eq $resObj.userId } | Select-Object -First 1
                                if ($uPrev) { $uPrev.residentId = $null; $uPrev.nikVerified = $false }
                            }
                            $resObj.userId = $null
                            $resObj.linkStatus = "Belum Tertaut"
                        }
                        Add-AuditLog $db $user "UPDATE_RESIDENT" "residents" $resObj.id "Memperbarui data penduduk $($resObj.name)"
                        Save-Db $db
                        Send-Json $res 200 ([ordered]@{ ok = $true; resident = $resObj })
                        continue
                    }
                }

                if ($path -eq "/api/residents/sync-siak" -and $method -eq "POST") {
                    if (@("operator", "admin") -notcontains $user.role) { Send-Error $res 403 "Akses ditolak."; continue }
                    $now = Get-UtcNowIso
                    foreach ($r in (To-Array $db.residents)) {
                        $r.siakSyncedAt = $now
                    }
                    Add-AuditLog $db $user "SYNC_SIAK_SIM" "residents" "ALL" "Simulasi sinkronisasi lokal SIAK (menunggu integrasi resmi)"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; syncedAt = $now; note = "Simulasi sinkronisasi lokal selesai. Integrasi SIAK Kemendagri nyata memerlukan kredensial API resmi." })
                    continue
                }

                if ($path -eq "/api/letter-types" -and ($method -eq "POST" -or $method -eq "PUT")) {
                    if (@("admin", "operator") -notcontains $user.role) { Send-Error $res 403 "Akses ditolak."; continue }
                    $body = Read-JsonBody $req
                    if ($method -eq "POST") {
                        $newLt = [ordered]@{
                            id = "lt-" + [guid]::NewGuid().ToString().Substring(0, 6)
                            code = ([string]$body.code).Trim()
                            name = ([string]$body.name).Trim()
                            category = ([string]$body.category).Trim()
                            description = ([string]$body.description).Trim()
                            estimate = if ($body.estimate) { [string]$body.estimate } else { "1 Hari Kerja" }
                            fee = "Gratis"
                            isActive = $true
                            requirements = @(To-Array $body.requirements)
                            fields = @(
                                [ordered]@{ key = "purpose"; label = "Keperluan Pengajuan"; placeholder = "Tuliskan keperluan surat"; required = $true }
                            )
                            templateBody = ([string]$body.templateBody).Trim()
                        }
                        $lts = [System.Collections.ArrayList]@(To-Array $db.letterTypes)
                        $lts.Add($newLt) | Out-Null
                        $db.letterTypes = @($lts)
                        Add-AuditLog $db $user "CREATE_LETTER_TYPE" "letter_types" $newLt.id "Menambah jenis surat $($newLt.name)"
                        Save-Db $db
                        Send-Json $res 201 ([ordered]@{ ok = $true; letterType = $newLt })
                        continue
                    } else {
                        $lt = (To-Array $db.letterTypes) | Where-Object { $_.id -eq $body.id } | Select-Object -First 1
                        if ($null -eq $lt) { Send-Error $res 404 "Jenis surat tidak ditemukan."; continue }
                        foreach ($p in @("code","name","category","description","estimate","templateBody")) {
                            if ($null -ne $body.$p) { $lt.$p = ([string]$body.$p).Trim() }
                        }
                        if ($null -ne $body.isActive) { $lt.isActive = [bool]$body.isActive }
                        if ($null -ne $body.requirements) { $lt.requirements = @(To-Array $body.requirements) }
                        Add-AuditLog $db $user "UPDATE_LETTER_TYPE" "letter_types" $lt.id "Memperbarui template/jenis surat $($lt.name)"
                        Save-Db $db
                        Send-Json $res 200 ([ordered]@{ ok = $true; letterType = $lt })
                        continue
                    }
                }

                if ($path -eq "/api/users" -and ($method -eq "POST" -or $method -eq "PUT")) {
                    if ($user.role -ne "admin") { Send-Error $res 403 "Hanya Super Admin yang berwenang mengelola akun pengguna."; continue }
                    $body = Read-JsonBody $req
                    if ($method -eq "POST") {
                        $email = ([string]$body.email).Trim().ToLower()
                        $dup = (To-Array $db.users) | Where-Object { $_.email.ToLower() -eq $email } | Select-Object -First 1
                        if ($null -ne $dup) { Send-Error $res 409 "Email sudah digunakan."; continue }
                        $pw = if ($body.password) { [string]$body.password } else { "sidesa123" }
                        $nu = [ordered]@{
                            id = "usr-" + [guid]::NewGuid().ToString().Substring(0, 8)
                            name = ([string]$body.name).Trim()
                            email = $email
                            phone = ([string]$body.phone).Trim()
                            role = [string]$body.role
                            status = "active"
                            residentId = $null
                            nikVerified = $true
                            passwordHash = (Get-PasswordHash -Password $pw)
                            createdAt = Get-UtcNowIso
                        }
                        $ul = [System.Collections.ArrayList]@(To-Array $db.users)
                        $ul.Add($nu) | Out-Null
                        $db.users = @($ul)
                        Add-AuditLog $db $user "CREATE_USER" "users" $nu.id "Membuat akun $($nu.email) ($($nu.role))"
                        Save-Db $db
                        Send-Json $res 201 ([ordered]@{ ok = $true; user = (Sanitize-User $nu) })
                        continue
                    } else {
                        $tu = (To-Array $db.users) | Where-Object { $_.id -eq $body.id } | Select-Object -First 1
                        if ($null -eq $tu) { Send-Error $res 404 "Akun tidak ditemukan."; continue }
                        if ($body.role) { $tu.role = [string]$body.role }
                        if ($body.status) { $tu.status = [string]$body.status }
                        if ($body.name) { $tu.name = ([string]$body.name).Trim() }
                        Add-AuditLog $db $user "UPDATE_USER" "users" $tu.id "Mengubah role/status akun $($tu.email) -> $($tu.role) ($($tu.status))"
                        Save-Db $db
                        Send-Json $res 200 ([ordered]@{ ok = $true; user = (Sanitize-User $tu) })
                        continue
                    }
                }

                if ($path -eq "/api/config" -and $method -eq "PUT") {
                    if ($user.role -ne "admin") { Send-Error $res 403 "Hanya Super Admin yang berwenang mengubah konfigurasi desa."; continue }
                    $body = Read-JsonBody $req
                    foreach ($p in @("villageName","districtName","regencyName","officeAddress","phone","email","operationalHours","headOfVillageName","headOfVillageNip","letterNumberFormat")) {
                        if ($null -ne $body.$p) { $db.villageConfig.$p = ([string]$body.$p).Trim() }
                    }
                    Add-AuditLog $db $user "UPDATE_CONFIG" "village_config" "global" "Memperbarui konfigurasi desa & format penomoran surat"
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true; villageConfig = $db.villageConfig })
                    continue
                }

                if ($path -eq "/api/notifications/read" -and $method -eq "POST") {
                    foreach ($n in (To-Array $db.notifications)) {
                        if ($n.userId -eq $user.id) { $n.isRead = $true }
                    }
                    Save-Db $db
                    Send-Json $res 200 ([ordered]@{ ok = $true })
                    continue
                }

                Send-Error $res 404 "Endpoint API tidak ditemukan."
                continue
            }

            # Static File Serving (deny private data/ and storage/)
            $rel = $path.TrimStart("/")
            if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "index.html" }
            if ($rel.StartsWith("data") -or $rel.StartsWith("storage") -or $rel.Contains("..")) {
                $res.StatusCode = 403
                $res.OutputStream.Close()
                continue
            }
            $filePath = Join-Path $RootDir ($rel.Replace("/", "\"))
            if (-not (Test-Path $filePath -PathType Leaf)) {
                $res.StatusCode = 404
                $bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
                $res.OutputStream.Write($bytes, 0, $bytes.Length)
                $res.OutputStream.Close()
                continue
            }
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $res.StatusCode = 200
            $res.ContentType = Get-MimeType $filePath
            $res.ContentLength64 = $bytes.Length
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
            $res.OutputStream.Close()
        } catch {
            try {
                Send-Error $res 500 $_.Exception.Message
            } catch {}
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
