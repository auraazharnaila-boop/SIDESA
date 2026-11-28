/**
 * SIDESA Core Engine & Citizen Portal Controller
 * Supports live REST API backend (server.ps1 / server.js) with seamless localStorage fallback.
 */
(function (global) {
  const TOKEN_KEY = 'sidesa_auth_token';
  const LOCAL_DB_KEY = 'sidesa_local_db_v1';

  const STATUS_META = {
    'Draft': { cls: 'badge-neutral', icon: 'draft' },
    'Diajukan': { cls: 'badge-info', icon: 'send' },
    'Dalam Verifikasi': { cls: 'badge-warning', icon: 'manage_search' },
    'Perlu Perbaikan': { cls: 'badge-danger', icon: 'edit_note' },
    'Terverifikasi': { cls: 'badge-teal', icon: 'fact_check' },
    'Draft Surat': { cls: 'badge-info', icon: 'description' },
    'Menunggu Persetujuan': { cls: 'badge-warning', icon: 'approval' },
    'Disetujui': { cls: 'badge-success', icon: 'verified' },
    'Selesai': { cls: 'badge-success', icon: 'check_circle' },
    'Ditolak': { cls: 'badge-danger', icon: 'cancel' }
  };

  const ROLE_LABELS = {
    warga: 'Masyarakat / Warga',
    operator: 'Operator Desa',
    kepala_desa: 'Kepala Desa',
    admin: 'Super Admin'
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return iso; }
  }

  function formatDateOnly(iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch { return iso; }
  }

  function maskNik(nik) {
    if (!nik || nik.length < 8) return '••••••••';
    return nik.slice(0, 4) + '••••••••' + nik.slice(-4);
  }

  function statusBadge(status) {
    const m = STATUS_META[status] || { cls: 'badge-neutral', icon: 'info' };
    return `<span class="badge ${m.cls}"><span class="material-symbols-outlined" style="font-size:14px;">${m.icon}</span>${escapeHtml(status)}</span>`;
  }

  function showToast(message, type = 'info') {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    const icon = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info';
    div.innerHTML = `<span class="material-symbols-outlined" style="font-size:18px;">${icon}</span><div>${escapeHtml(message)}</div>`;
    stack.appendChild(div);
    setTimeout(() => { div.remove(); }, 4200);
  }

  // Fallback seed for pure static/offline browser testing if server.ps1 is not running
  function createFallbackSeed() {
    return {
      villageConfig: {
        villageName: 'Desa Sukamaju (Percontohan)',
        districtName: 'Kecamatan Harapan Jaya',
        regencyName: 'Kabupaten Nusantara',
        officeAddress: 'Jl. Balai Desa No. 01, Sukamaju 40123',
        phone: '0812-0000-0101 (Contoh)',
        email: 'pelayanan@desa-sukamaju.example.id',
        operationalHours: 'Senin - Jumat, 08.00 - 15.30 WIB',
        headOfVillageName: 'H. Ahmad Fauzi, S.Sos.',
        headOfVillageNip: '19780412 200501 1 008',
        letterNumberFormat: '{KODE}/{URUT}/DS-SKM/{BULAN_ROMAWI}/{TAHUN}',
        nextSequence: 14
      },
      users: [
        { id: 'usr-warga-1', name: 'Budi Santoso', email: 'budi@warga.id', phone: '081234567890', role: 'warga', status: 'active', residentId: 'res-1', nikVerified: true },
        { id: 'usr-warga-2', name: 'Siti Aminah', email: 'siti@warga.id', phone: '081298765432', role: 'warga', status: 'active', residentId: 'res-2', nikVerified: true },
        { id: 'usr-op-1', name: 'Rina Kartika', email: 'operator@desa.id', phone: '081311112222', role: 'operator', status: 'active', residentId: null, nikVerified: true },
        { id: 'usr-kades-1', name: 'H. Ahmad Fauzi, S.Sos.', email: 'kades@desa.id', phone: '081322223333', role: 'kepala_desa', status: 'active', residentId: null, nikVerified: true },
        { id: 'usr-admin-1', name: 'Super Admin SIDESA', email: 'admin@desa.id', phone: '081333334444', role: 'admin', status: 'active', residentId: null, nikVerified: true }
      ],
      residents: [
        { id: 'res-1', userId: 'usr-warga-1', nik: '3201011505920001', kk: '3201011001150001', name: 'Budi Santoso', birthPlace: 'Bandung', birthDate: '1992-05-15', gender: 'Laki-laki', religion: 'Islam', maritalStatus: 'Kawin', occupation: 'Wiraswasta', address: 'Dusun Krajan RT 02/RW 01', dusun: 'Dusun Krajan', phone: '081234567890', linkStatus: 'Terverifikasi' },
        { id: 'res-2', userId: 'usr-warga-2', nik: '3201015208960002', kk: '3201011001160004', name: 'Siti Aminah', birthPlace: 'Garut', birthDate: '1996-08-12', gender: 'Perempuan', religion: 'Islam', maritalStatus: 'Belum Kawin', occupation: 'Karyawan Swasta', address: 'Dusun Melati RT 04/RW 02', dusun: 'Dusun Melati', phone: '081298765432', linkStatus: 'Terverifikasi' }
      ],
      letterTypes: [
        {
          id: 'lt-sku', code: '503', name: 'Surat Keterangan Usaha (SKU)', category: 'Usaha & Ekonomi',
          description: 'Surat resmi keterangan kepemilikan usaha mikro/kecil warga untuk pengajuan KUR atau perizinan.',
          estimate: '1 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['Foto/Scan KTP Pemilik', 'Foto/Scan Kartu Keluarga', 'Surat Pengantar RT/RW', 'Foto Tempat Usaha'],
          fields: [
            { key: 'businessName', label: 'Nama Usaha / Toko', placeholder: 'Contoh: Warung Sembako Barokah', required: true },
            { key: 'businessSector', label: 'Bidang Usaha', placeholder: 'Contoh: Perdagangan Eceran', required: true },
            { key: 'businessAddress', label: 'Alamat Tempat Usaha', placeholder: 'Dusun, RT/RW, Desa', required: true },
            { key: 'businessSince', label: 'Lama Usaha Berdiri', placeholder: 'Contoh: Sejak 2021', required: true },
            { key: 'purpose', label: 'Keperluan Pembuatan Surat', placeholder: 'Contoh: Pengajuan KUR BRI', required: true }
          ],
          templateBody: 'Yang bertanda tangan di bawah ini menerangkan bahwa penduduk tersebut benar memiliki usaha {{businessName}} di bidang {{businessSector}} yang beralamat di {{businessAddress}} ({{businessSince}}). Surat ini diberikan untuk keperluan {{purpose}}.'
        },
        {
          id: 'lt-sktm', code: '401', name: 'Surat Keterangan Tidak Mampu (SKTM)', category: 'Bantuan Sosial',
          description: 'Dokumen keterangan kondisi ekonomi keluarga untuk beasiswa, KIP, BPJS PBI, atau bantuan sosial.',
          estimate: '1 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['Foto/Scan KTP & KK', 'Surat Pengantar RT/RW', 'Foto Kondisi Rumah Tampak Depan'],
          fields: [
            { key: 'dependents', label: 'Jumlah Tanggungan Keluarga', placeholder: 'Contoh: 3 Orang', required: true },
            { key: 'incomeEstimate', label: 'Perkiraan Penghasilan / Bulan', placeholder: 'Contoh: Rp 1.200.000', required: true },
            { key: 'purpose', label: 'Keperluan Pengajuan', placeholder: 'Contoh: Beasiswa Pendidikan', required: true }
          ],
          templateBody: 'Menerangkan dengan sebenarnya bahwa warga tersebut tergolong keluarga kurang mampu dengan penghasilan {{incomeEstimate}} dan {{dependents}} tanggungan. Dipergunakan untuk {{purpose}}.'
        },
        {
          id: 'lt-skck', code: '300', name: 'Surat Pengantar SKCK', category: 'Keterangan Umum',
          description: 'Surat pengantar resmi dari desa menuju Polsek/Polres untuk penerbitan SKCK.',
          estimate: '1 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['Foto/Scan KTP', 'Foto/Scan Kartu Keluarga', 'Foto/Scan Akta Kelahiran'],
          fields: [
            { key: 'purpose', label: 'Keperluan SKCK', placeholder: 'Contoh: Melamar Pekerjaan', required: true },
            { key: 'policeDestination', label: 'Instansi Kepolisian Tujuan', placeholder: 'Contoh: Polsek Harapan Jaya', required: true }
          ],
          templateBody: 'Warga yang bersangkutan berkelakuan baik dan diberikan pengantar ke {{policeDestination}} untuk keperluan {{purpose}}.'
        },
        {
          id: 'lt-domisili', code: '470', name: 'Surat Keterangan Domisili', category: 'Kependudukan',
          description: 'Keterangan resmi tempat tinggal penduduk saat ini untuk pekerjaan, sekolah, atau perbankan.',
          estimate: '1 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['Foto/Scan KTP', 'Surat Pengantar RT/RW', 'Bukti Tempat Tinggal / Surat Sewa'],
          fields: [
            { key: 'originAddress', label: 'Alamat Asal', placeholder: 'Alamat asal sesuai KTP', required: true },
            { key: 'currentAddress', label: 'Alamat Domisili Saat Ini', placeholder: 'Alamat tinggal saat ini', required: true },
            { key: 'stayDuration', label: 'Lama Tinggal', placeholder: 'Contoh: 2 Tahun', required: true },
            { key: 'purpose', label: 'Keperluan', placeholder: 'Contoh: Administrasi bank', required: true }
          ],
          templateBody: 'Menerangkan bahwa yang bersangkutan saat ini berdomisili di {{currentAddress}} selama {{stayDuration}} (asal {{originAddress}}) untuk keperluan {{purpose}}.'
        },
        {
          id: 'lt-lhr', code: '474', name: 'Surat Keterangan Kelahiran / Kematian', category: 'Kependudukan',
          description: 'Pengantar pencatatan peristiwa kelahiran atau kematian menuju Disdukcapil.',
          estimate: '1-2 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['KTP Pelapor & Saksi', 'Kartu Keluarga', 'Surat Keterangan Bidan / RS'],
          fields: [
            { key: 'eventType', label: 'Jenis Peristiwa', placeholder: 'Kelahiran / Kematian', required: true },
            { key: 'subjectName', label: 'Nama Subjek', placeholder: 'Nama bayi atau almarhum', required: true },
            { key: 'eventDate', label: 'Tanggal & Lokasi', placeholder: 'Contoh: 12 November 2026', required: true },
            { key: 'purpose', label: 'Keperluan', placeholder: 'Pengurusan Akta Disdukcapil', required: true }
          ],
          templateBody: 'Menerangkan telah terjadi peristiwa {{eventType}} atas nama {{subjectName}} pada {{eventDate}} untuk keperluan {{purpose}}.'
        },
        {
          id: 'lt-bm', code: '474.2', name: 'Surat Keterangan Belum Menikah', category: 'Kependudukan',
          description: 'Surat pernyataan status belum menikah untuk persyaratan pernikahan atau pendaftaran kerja.',
          estimate: '1 Hari Kerja', fee: 'Gratis', isActive: true,
          requirements: ['Foto/Scan KTP', 'Foto/Scan Kartu Keluarga', 'Surat Pernyataan Bermaterai'],
          fields: [{ key: 'purpose', label: 'Keperluan Surat', placeholder: 'Persyaratan kerja / pernikahan', required: true }],
          templateBody: 'Menerangkan bahwa yang bersangkutan berstatus Belum Menikah. Surat ini dibuat untuk {{purpose}}.'
        }
      ],
      requests: [
        {
          id: 'req-1', registrationNumber: 'REG-2026-0001', userId: 'usr-warga-1', residentId: 'res-1',
          letterTypeId: 'lt-sku', letterTypeName: 'Surat Keterangan Usaha (SKU)', status: 'Selesai',
          applicant: { nik: '3201011505920001', name: 'Budi Santoso', birthPlace: 'Bandung', birthDate: '1992-05-15', phone: '081234567890', address: 'Dusun Krajan RT 02/RW 01' },
          formData: { businessName: 'Warung Sembako Barokah', businessSector: 'Perdagangan Eceran', businessAddress: 'Dusun Krajan RT 02/RW 01', businessSince: 'Sejak 2021', purpose: 'Persyaratan pengajuan KUR Mikro' },
          attachments: [{ id: 'att-1', label: 'KTP Pemilik', fileName: 'ktp-budi.svg', checked: true }],
          verificationNotes: 'Berkas lengkap.',
          messages: [],
          histories: [
            { oldStatus: 'Draft', newStatus: 'Diajukan', changedBy: 'Budi Santoso', role: 'warga', notes: 'Permohonan dikirim.', createdAt: '2026-11-20T09:05:00Z' },
            { oldStatus: 'Menunggu Persetujuan', newStatus: 'Selesai', changedBy: 'H. Ahmad Fauzi, S.Sos.', role: 'kepala_desa', notes: 'Disetujui dan diarsipkan.', createdAt: '2026-11-20T14:00:00Z' }
          ],
          createdAt: '2026-11-20T09:05:00Z', updatedAt: '2026-11-20T14:00:00Z'
        },
        {
          id: 'req-4', registrationNumber: 'REG-2026-0004', userId: 'usr-warga-2', residentId: 'res-2',
          letterTypeId: 'lt-sktm', letterTypeName: 'Surat Keterangan Tidak Mampu (SKTM)', status: 'Perlu Perbaikan',
          applicant: { nik: '3201015208960002', name: 'Siti Aminah', birthPlace: 'Garut', birthDate: '1996-08-12', phone: '081298765432', address: 'Dusun Melati RT 04/RW 02' },
          formData: { dependents: '2 Orang', incomeEstimate: 'Rp 1.400.000', purpose: 'Keringanan biaya pendidikan' },
          attachments: [{ id: 'att-7', label: 'KTP & KK', fileName: 'ktp-kk-siti.svg', checked: true }],
          verificationNotes: 'Mohon unggah foto kondisi rumah tampak depan.',
          messages: [],
          histories: [
            { oldStatus: 'Draft', newStatus: 'Diajukan', changedBy: 'Siti Aminah', role: 'warga', notes: 'Permohonan dikirim.', createdAt: '2026-11-27T10:00:00Z' },
            { oldStatus: 'Dalam Verifikasi', newStatus: 'Perlu Perbaikan', changedBy: 'Rina Kartika', role: 'operator', notes: 'Mohon unggah foto kondisi rumah tampak depan.', createdAt: '2026-11-27T13:00:00Z' }
          ],
          createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T13:00:00Z'
        }
      ],
      letters: [
        {
          id: 'ltr-1', requestId: 'req-1', registrationNumber: 'REG-2026-0001', letterNumber: '503/011/DS-SKM/XI/2026',
          verificationCode: 'VER-SIDESA-2026-0011', letterTypeName: 'Surat Keterangan Usaha (SKU)',
          applicantName: 'Budi Santoso', applicantNikMasked: '3201••••••••0001',
          contentBody: 'Yang bertanda tangan di bawah ini Kepala Desa Sukamaju menerangkan bahwa penduduk atas nama Budi Santoso benar memiliki usaha Warung Sembako Barokah di Dusun Krajan RT 02/RW 01 sejak 2021 untuk keperluan pengajuan KUR Mikro.',
          version: 1, status: 'Selesai', createdBy: 'Rina Kartika', approverName: 'H. Ahmad Fauzi, S.Sos.', issuedAt: '2026-11-20T14:00:00Z'
        }
      ],
      notifications: [],
      activityLogs: []
    };
  }

  function getLocalDb() {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) return JSON.parse(raw);
    const seed = createFallbackSeed();
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(seed));
    return seed;
  }

  function saveLocalDb(db) {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  }

  const state = {
    serverOnline: false,
    token: localStorage.getItem(TOKEN_KEY) || '',
    villageConfig: {},
    letterTypes: [],
    stats: {},
    currentUser: null,
    requests: [],
    letters: [],
    residents: [],
    users: [],
    notifications: [],
    activityLogs: [],
    activeTab: 'home',
    catalogCategory: 'Semua',
    catalogSearch: '',
    wizardStep: 1,
    wizardFiles: {}
  };

  async function api(path, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const res = await fetch(path, Object.assign({}, options, { headers }));
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Permintaan gagal (${res.status})`);
    }
    return data;
  }

  async function bootstrap() {
    try {
      const data = await api('/api/bootstrap', { method: 'GET' });
      state.serverOnline = true;
      state.villageConfig = data.villageConfig || {};
      state.letterTypes = data.letterTypes || [];
      state.stats = data.stats || {};
      state.currentUser = data.currentUser || null;
      state.requests = data.requests || [];
      state.letters = data.letters || [];
      state.residents = data.residents || [];
      state.users = data.users || [];
      state.notifications = data.notifications || [];
      state.activityLogs = data.activityLogs || [];
    } catch {
      state.serverOnline = false;
      const db = getLocalDb();
      state.villageConfig = db.villageConfig;
      state.letterTypes = db.letterTypes;
      const uid = localStorage.getItem('sidesa_local_uid');
      state.currentUser = uid ? db.users.find(u => u.id === uid) || null : null;
      state.stats = {
        totalRequests: db.requests.length,
        completedLetters: db.letters.filter(l => l.status === 'Selesai').length,
        inProgress: db.requests.filter(r => !['Selesai', 'Ditolak'].includes(r.status)).length,
        activeLetterTypes: db.letterTypes.filter(t => t.isActive).length
      };
      if (state.currentUser) {
        if (state.currentUser.role === 'warga') {
          state.requests = db.requests.filter(r => r.userId === state.currentUser.id);
          const ids = new Set(state.requests.map(r => r.id));
          state.letters = db.letters.filter(l => ids.has(l.requestId) && l.status === 'Selesai');
          state.residents = db.residents.filter(r => r.id === state.currentUser.residentId);
        } else {
          state.requests = db.requests;
          state.letters = db.letters;
          state.residents = db.residents;
          state.users = db.users;
          state.activityLogs = db.activityLogs;
        }
        state.notifications = (db.notifications || []).filter(n => n.userId === state.currentUser.id);
      }
    }
    updateModeBanner();
  }

  function updateModeBanner() {
    const banner = document.getElementById('mode-banner-text');
    if (!banner) return;
    banner.innerHTML = state.serverOnline
      ? `<span class="material-symbols-outlined" style="font-size:15px;">cloud_done</span> Terhubung ke Server Lokal SIDESA (Persistensi JSON &amp; Penyimpanan Berkas Privat Aktif)`
      : `<span class="material-symbols-outlined" style="font-size:15px;">offline_bolt</span> Mode Simulasi Browser (Jalankan <code>server.ps1</code> atau <code>server.js</code> untuk API &amp; penyimpanan berkas nyata)`;
  }

  function buildOfficialLetterHtml(letter, requestObj, config) {
    const cfg = config || state.villageConfig || {};
    const applicant = (requestObj && requestObj.applicant) || {
      name: letter.applicantName,
      nik: letter.applicantNikMasked,
      birthPlace: '-',
      birthDate: '-',
      address: '-'
    };
    const isFinal = letter.status === 'Selesai';
    const verifyUrl = `${window.location.origin}/index.html#verify?code=${encodeURIComponent(letter.verificationCode || letter.letterNumber)}`;
    const qrSvg = global.SIDESA_QR
      ? global.SIDESA_QR.renderSvg(isFinal ? verifyUrl : `DRAFT:${letter.letterNumber}`, 108)
      : '';

    return `
      <div class="letter-sheet">
        ${!isFinal ? `<div style="text-align:center;padding:6px;margin-bottom:12px;border:1px dashed #d97706;background:#fffbeb;color:#92400e;font-family:sans-serif;font-size:12px;font-weight:700;">PRATINJAU DRAFT — BELUM DISAHKAN KEPALA DESA</div>` : ''}
        <div class="letter-kop">
          <h3 style="font-size:14px;text-transform:uppercase;letter-spacing:0.06em;">Pemerintah ${escapeHtml(cfg.regencyName || 'Kabupaten Nusantara')}</h3>
          <h3 style="font-size:15px;text-transform:uppercase;">${escapeHtml(cfg.districtName || 'Kecamatan Harapan Jaya')}</h3>
          <h2 style="font-size:19px;text-transform:uppercase;">${escapeHtml(cfg.villageName || 'Pemerintah Desa Sukamaju')}</h2>
          <p style="font-size:12px;color:#374151;">${escapeHtml(cfg.officeAddress || '')} &bull; Email: ${escapeHtml(cfg.email || '')}</p>
        </div>

        <div class="letter-title">
          <h4>${escapeHtml(letter.letterTypeName)}</h4>
          <p style="margin:4px 0 0;font-size:13px;">Nomor: <strong>${escapeHtml(letter.letterNumber)}</strong></p>
        </div>

        <p style="margin:12px 0;">Yang bertanda tangan di bawah ini Kepala ${escapeHtml(cfg.villageName || 'Desa')} menerangkan dengan sebenarnya bahwa:</p>

        <table class="letter-meta-table">
          <tr><td style="width:170px;">Nama Lengkap</td><td style="width:16px;">:</td><td><strong>${escapeHtml(applicant.name)}</strong></td></tr>
          <tr><td>NIK</td><td>:</td><td>${escapeHtml(applicant.nik || letter.applicantNikMasked)}</td></tr>
          <tr><td>Tempat / Tanggal Lahir</td><td>:</td><td>${escapeHtml(applicant.birthPlace || '-')}, ${escapeHtml(applicant.birthDate || '-')}</td></tr>
          <tr><td>Alamat</td><td>:</td><td>${escapeHtml(applicant.address || '-')}</td></tr>
        </table>

        <p style="text-align:justify;margin:14px 0;">${escapeHtml(letter.contentBody)}</p>
        <p style="text-align:justify;margin:14px 0;">Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>

        <div class="letter-footer">
          <div style="text-align:center;">
            <div style="border:1px solid #cbd5e1;padding:6px;border-radius:6px;display:inline-block;background:#fff;">${qrSvg}</div>
            <div style="font-family:sans-serif;font-size:10px;color:#475569;margin-top:4px;">
              ${isFinal ? `Kode Verifikasi:<br/><strong>${escapeHtml(letter.verificationCode)}</strong>` : 'QR Aktif Setelah Disetujui'}
            </div>
          </div>
          <div class="letter-sign">
            <p style="margin:0;">Dikeluarkan di Sukamaju,<br/>Pada tanggal ${formatDateOnly(letter.issuedAt || new Date().toISOString())}</p>
            <p style="margin:6px 0 36px;font-weight:bold;">Kepala Desa,</p>
            ${isFinal ? `<div style="font-family:sans-serif;font-size:11px;color:#0f766e;border:1px solid #99f6e4;background:#f0fdfa;padding:4px 8px;border-radius:6px;margin-bottom:8px;">✓ Disetujui Secara Digital<br/>${formatDate(letter.approvedAt || letter.issuedAt)}</div>` : `<div style="height:26px;"></div>`}
            <p style="margin:0;text-decoration:underline;font-weight:bold;">${escapeHtml(letter.approverName || cfg.headOfVillageName || 'Kepala Desa')}</p>
            <p style="margin:2px 0 0;font-size:12px;">NIP. ${escapeHtml(cfg.headOfVillageNip || '-')}</p>
          </div>
        </div>
      </div>
    `;
  }

  function openModal(html, large = false) {
    const root = document.getElementById('modal-root');
    const box = document.getElementById('modal-box');
    if (!root || !box) return;
    box.className = large ? 'modal-card modal-lg' : 'modal-card';
    box.innerHTML = html;
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.classList.add('hidden');
  }

  function printLetter(letter, reqObj) {
    const printArea = document.getElementById('print-area');
    if (!printArea) return;
    printArea.innerHTML = buildOfficialLetterHtml(letter, reqObj, state.villageConfig);
    printArea.classList.remove('hidden');
    setTimeout(() => {
      window.print();
      printArea.classList.add('hidden');
    }, 120);
  }

  function openLetterModal(letter, reqObj) {
    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
        <div>
          <h3 style="margin:0;">Dokumen Surat Resmi</h3>
          <span style="font-size:0.84rem;color:var(--text-muted);">${escapeHtml(letter.letterNumber)}</span>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-primary btn-sm" id="modal-print-btn">
            <span class="material-symbols-outlined">print</span> Cetak / Simpan PDF
          </button>
          <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Tutup</button>
        </div>
      </div>
      ${buildOfficialLetterHtml(letter, reqObj, state.villageConfig)}
    `;
    openModal(html, true);
    document.getElementById('modal-print-btn').onclick = () => printLetter(letter, reqObj);
  }

  // ==================== CITIZEN PORTAL RENDERING ====================
  function renderTopbarAuth() {
    const authArea = document.getElementById('auth-area');
    const notifBtn = document.getElementById('btn-notifications');
    const notifBadge = document.getElementById('notif-badge');
    const villageBrand = document.getElementById('brand-village-name');
    if (villageBrand && state.villageConfig.villageName) {
      villageBrand.textContent = state.villageConfig.villageName;
    }

    if (!authArea) return;
    if (!state.currentUser) {
      if (notifBtn) notifBtn.classList.add('hidden');
      authArea.innerHTML = `
        <button class="btn btn-primary btn-sm" onclick="SIDESA_APP.openLoginModal()">
          <span class="material-symbols-outlined">login</span> Masuk / Daftar
        </button>
      `;
      return;
    }

    const unread = (state.notifications || []).filter(n => !n.isRead).length;
    if (notifBtn) {
      notifBtn.classList.remove('hidden');
      if (notifBadge) {
        notifBadge.textContent = String(unread);
        notifBadge.classList.toggle('hidden', unread === 0);
      }
    }

    authArea.innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.openProfileModal()">
        <span class="material-symbols-outlined">person</span>
        ${escapeHtml(state.currentUser.name.split(' ')[0])}
      </button>
    `;
  }

  function renderHome() {
    document.getElementById('stat-completed').textContent = state.stats.completedLetters ?? 0;
    document.getElementById('stat-progress').textContent = state.stats.inProgress ?? 0;
    document.getElementById('stat-types').textContent = state.stats.activeLetterTypes ?? state.letterTypes.length;

    const cfg = state.villageConfig || {};
    if (document.getElementById('info-village-name')) {
      document.getElementById('info-village-name').textContent = cfg.villageName || 'Pemerintah Desa Sukamaju';
      document.getElementById('info-address').textContent = cfg.officeAddress || '-';
      document.getElementById('info-hours').textContent = cfg.operationalHours || '-';
      document.getElementById('info-email').textContent = cfg.email || '-';
      document.getElementById('info-phone').textContent = cfg.phone || '-';
    }

    const grid = document.getElementById('catalog-grid');
    if (!grid) return;
    const q = state.catalogSearch.trim().toLowerCase();
    const filtered = state.letterTypes.filter(lt => {
      if (!lt.isActive) return false;
      const catMatch = state.catalogCategory === 'Semua' || lt.category === state.catalogCategory;
      const qMatch = !q || lt.name.toLowerCase().includes(q) || lt.description.toLowerCase().includes(q);
      return catMatch && qMatch;
    });

    if (!filtered.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--text-muted);">Tidak ada jenis surat yang cocok dengan filter pencarian.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(lt => `
      <article class="card card-hover catalog-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
            <span class="badge badge-teal">${escapeHtml(lt.category)}</span>
            <span style="font-size:0.78rem;color:var(--text-subtle);font-weight:600;">Est. ${escapeHtml(lt.estimate)} &bull; ${escapeHtml(lt.fee || 'Gratis')}</span>
          </div>
          <h3 style="margin:0 0 8px;font-size:1.08rem;">${escapeHtml(lt.name)}</h3>
          <p style="margin:0 0 12px;color:var(--text-muted);font-size:0.88rem;">${escapeHtml(lt.description)}</p>
          <div style="font-size:0.8rem;font-weight:700;color:var(--text);margin-bottom:6px;">Persyaratan Umum:</div>
          <ul class="req-list">
            ${(lt.requirements || []).map(r => `<li>${escapeHtml(r)}</li>`).join('')}
          </ul>
        </div>
        <button class="btn btn-primary" style="width:100%;" onclick="SIDESA_APP.startApplication('${lt.id}')">
          <span class="material-symbols-outlined">edit_document</span> Ajukan Surat Ini
        </button>
      </article>
    `).join('');
  }

  function renderWizard() {
    const gate = document.getElementById('apply-auth-gate');
    const wrapper = document.getElementById('apply-wizard-wrapper');
    if (!gate || !wrapper) return;

    if (!state.currentUser || state.currentUser.role !== 'warga') {
      gate.classList.remove('hidden');
      wrapper.classList.add('hidden');
      if (state.currentUser && state.currentUser.role !== 'warga') {
        gate.querySelector('h3').textContent = 'Akun Petugas Tidak Dapat Mengajukan Surat Warga';
        gate.querySelector('p').textContent = `Anda login sebagai ${ROLE_LABELS[state.currentUser.role]}. Gunakan akun Masyarakat atau buka Portal Petugas untuk memproses antrean.`;
      }
      return;
    }

    gate.classList.add('hidden');
    wrapper.classList.remove('hidden');

    const sel = document.getElementById('wiz-letter-type');
    const prevVal = sel.value;
    sel.innerHTML = state.letterTypes.filter(t => t.isActive).map(t => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.category)})</option>`).join('');
    if (prevVal && state.letterTypes.some(t => t.id === prevVal)) sel.value = prevVal;

    // Auto-fill resident profile
    const res = state.residents.find(r => r.id === state.currentUser.residentId);
    const linkBadge = document.getElementById('wiz-nik-link-badge');
    if (res) {
      linkBadge.innerHTML = `<div class="alert alert-success"><span class="material-symbols-outlined">verified</span><div>Akun Anda telah tertaut dan terverifikasi dengan data penduduk NIK <strong>${maskNik(res.nik)}</strong>. Data identitas diisi otomatis.</div></div>`;
      if (!document.getElementById('wiz-nik').value) document.getElementById('wiz-nik').value = res.nik;
      if (!document.getElementById('wiz-name').value) document.getElementById('wiz-name').value = res.name;
      if (!document.getElementById('wiz-birthplace').value) document.getElementById('wiz-birthplace').value = res.birthPlace;
      if (!document.getElementById('wiz-birthdate').value) document.getElementById('wiz-birthdate').value = res.birthDate;
      if (!document.getElementById('wiz-phone').value) document.getElementById('wiz-phone').value = res.phone || state.currentUser.phone || '';
      if (!document.getElementById('wiz-address').value) document.getElementById('wiz-address').value = res.address;
    } else {
      linkBadge.innerHTML = `<div class="alert alert-warning"><span class="material-symbols-outlined">info</span><div>Akun Anda belum tertaut dengan database penduduk. Operator akan mencocokkan NIK Anda saat verifikasi berkas.</div></div>`;
      if (!document.getElementById('wiz-name').value) document.getElementById('wiz-name').value = state.currentUser.name;
      if (!document.getElementById('wiz-phone').value) document.getElementById('wiz-phone').value = state.currentUser.phone || '';
    }

    updateWizardTypeContext();
    wizardGo(state.wizardStep);
  }

  function updateWizardTypeContext() {
    const sel = document.getElementById('wiz-letter-type');
    if (!sel) return;
    const lt = state.letterTypes.find(t => t.id === sel.value) || state.letterTypes[0];
    if (!lt) return;

    const prev = document.getElementById('wiz-type-preview');
    prev.innerHTML = `
      <div><strong>${escapeHtml(lt.name)}</strong> &mdash; Estimasi: ${escapeHtml(lt.estimate)} (${escapeHtml(lt.fee || 'Gratis')})</div>
      <div style="margin-top:6px;">${escapeHtml(lt.description)}</div>
      <div style="margin-top:8px;"><strong>Persyaratan yang harus disiapkan:</strong></div>
      <ul class="req-list" style="margin-top:4px;">${(lt.requirements || []).map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
    `;

    const side = document.getElementById('wiz-sidebar-info');
    side.innerHTML = `
      <div><strong>Jenis Surat:</strong><br/>${escapeHtml(lt.name)}</div>
      <div><strong>Kategori:</strong> ${escapeHtml(lt.category)}</div>
      <div><strong>Estimasi Penyelesaian:</strong> ${escapeHtml(lt.estimate)}</div>
      <div><strong>Biaya Pelayanan:</strong> ${escapeHtml(lt.fee || 'Gratis')}</div>
      <div><strong>Alur:</strong> Pengajuan &rarr; Verifikasi Operator &rarr; Draft &amp; Penomoran &rarr; Persetujuan Kepala Desa &rarr; Terbit.</div>
    `;

    // Dynamic fields
    const dyn = document.getElementById('wiz-dynamic-fields');
    dyn.innerHTML = (lt.fields || []).map(f => `
      <div class="form-group">
        <label class="form-label" for="dyn-${f.key}">${escapeHtml(f.label)} ${f.required ? '*' : ''}</label>
        <input type="text" class="input wiz-dyn-input" id="dyn-${f.key}" data-key="${f.key}" data-label="${escapeHtml(f.label)}" placeholder="${escapeHtml(f.placeholder || '')}" />
      </div>
    `).join('');

    // Upload slots
    const slots = document.getElementById('wiz-upload-slots');
    slots.innerHTML = (lt.requirements || []).map((reqName, idx) => {
      const existing = state.wizardFiles[idx];
      return `
        <div class="upload-slot">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:0.88rem;">${escapeHtml(reqName)} *</div>
              <div class="form-hint" id="upload-status-${idx}">${existing ? `✓ Terunggah: ${escapeHtml(existing.fileName)} (${Math.round(existing.size / 1024)} KB)` : 'Belum ada file dipilih'}</div>
            </div>
            <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.svg" onchange="SIDESA_APP.handleWizardFile(${idx}, '${escapeHtml(reqName)}', this)" />
          </div>
        </div>
      `;
    }).join('');
  }

  function handleWizardFile(idx, label, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      showToast('Ukuran file melebihi 2,5 MB.', 'error');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.wizardFiles[idx] = {
        label,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: reader.result
      };
      const st = document.getElementById(`upload-status-${idx}`);
      if (st) st.textContent = `✓ Terunggah: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`;
      showToast(`Berkas "${file.name}" siap dikirim.`, 'success');
    };
    reader.readAsDataURL(file);
  }

  function attachSampleFiles() {
    const lt = state.letterTypes.find(t => t.id === document.getElementById('wiz-letter-type').value);
    if (!lt) return;
    (lt.requirements || []).forEach((reqName, idx) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="300"><rect width="100%" height="100%" fill="#f0fdfa"/><rect x="16" y="16" width="488" height="268" rx="14" fill="#fff" stroke="#0f766e" stroke-width="2"/><text x="36" y="70" font-family="sans-serif" font-size="20" font-weight="bold" fill="#0f766e">Lampiran Uji Cepat SIDESA</text><text x="36" y="115" font-family="sans-serif" font-size="16" fill="#0f172a">Persyaratan: ${reqName}</text><text x="36" y="155" font-family="sans-serif" font-size="14" fill="#475569">Dokumen contoh untuk verifikasi alur pengajuan</text></svg>`;
      const dataUrl = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
      state.wizardFiles[idx] = {
        label: reqName,
        fileName: `contoh-${idx + 1}.svg`,
        mimeType: 'image/svg+xml',
        size: svg.length,
        dataUrl
      };
      const st = document.getElementById(`upload-status-${idx}`);
      if (st) st.textContent = `✓ Terunggah: contoh-${idx + 1}.svg (Berkas Uji)`;
    });
    showToast('Seluruh slot lampiran diisi berkas contoh uji.', 'info');
  }

  function wizardGo(step) {
    state.wizardStep = step;
    [1, 2, 3, 4].forEach(n => {
      const panel = document.getElementById(`wizard-step-${n}`);
      if (panel) panel.classList.toggle('hidden', n !== step);
      const item = document.querySelector(`#wizard-stepper .stepper-item[data-step="${n}"]`);
      if (item) {
        item.classList.toggle('active', n === step);
        item.classList.toggle('done', n < step);
      }
    });
    document.getElementById('wizard-success').classList.add('hidden');
  }

  function wizardNext(targetStep) {
    if (targetStep === 3) {
      const nik = document.getElementById('wiz-nik').value.trim();
      const name = document.getElementById('wiz-name').value.trim();
      const phone = document.getElementById('wiz-phone').value.trim();
      const addr = document.getElementById('wiz-address').value.trim();
      if (!/^\d{16}$/.test(nik)) return showToast('NIK harus terdiri dari tepat 16 digit angka.', 'error');
      if (!name || !phone || !addr) return showToast('Nama, nomor WhatsApp, dan alamat wajib diisi.', 'error');
    }
    if (targetStep === 4) {
      const dynInputs = Array.from(document.querySelectorAll('.wiz-dyn-input'));
      for (const inp of dynInputs) {
        if (!inp.value.trim()) return showToast(`Kolom "${inp.dataset.label}" wajib diisi.`, 'error');
      }
      const files = Object.values(state.wizardFiles);
      if (!files.length) return showToast('Unggah minimal 1 dokumen persyaratan atau klik Isi Berkas Uji Cepat.', 'error');

      const lt = state.letterTypes.find(t => t.id === document.getElementById('wiz-letter-type').value);
      const summary = document.getElementById('wiz-review-summary');
      summary.innerHTML = `
        <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:16px;font-size:0.9rem;display:grid;gap:8px;">
          <div><strong>Jenis Surat:</strong> ${escapeHtml(lt ? lt.name : '-')}</div>
          <div><strong>Pemohon:</strong> ${escapeHtml(document.getElementById('wiz-name').value)} (NIK: ${maskNik(document.getElementById('wiz-nik').value)})</div>
          <div><strong>Alamat:</strong> ${escapeHtml(document.getElementById('wiz-address').value)}</div>
          <hr style="border:none;border-top:1px solid var(--border);margin:4px 0;"/>
          ${dynInputs.map(i => `<div><strong>${escapeHtml(i.dataset.label)}:</strong> ${escapeHtml(i.value)}</div>`).join('')}
          <hr style="border:none;border-top:1px solid var(--border);margin:4px 0;"/>
          <div><strong>Berkas Terlampir (${files.length}):</strong> ${files.map(f => escapeHtml(f.fileName)).join(', ')}</div>
        </div>
      `;
    }
    wizardGo(targetStep);
  }

  async function submitApplication() {
    if (!document.getElementById('wiz-agree').checked) {
      return showToast('Centang pernyataan kebenaran data terlebih dahulu.', 'error');
    }
    const ltId = document.getElementById('wiz-letter-type').value;
    const applicant = {
      nik: document.getElementById('wiz-nik').value.trim(),
      name: document.getElementById('wiz-name').value.trim(),
      birthPlace: document.getElementById('wiz-birthplace').value.trim(),
      birthDate: document.getElementById('wiz-birthdate').value.trim(),
      phone: document.getElementById('wiz-phone').value.trim(),
      address: document.getElementById('wiz-address').value.trim()
    };
    const formData = {};
    document.querySelectorAll('.wiz-dyn-input').forEach(i => { formData[i.dataset.key] = i.value.trim(); });
    const attachments = Object.values(state.wizardFiles);

    try {
      let regNumber = '';
      if (state.serverOnline) {
        const res = await api('/api/requests', {
          method: 'POST',
          body: JSON.stringify({ letterTypeId: ltId, applicant, formData, attachments })
        });
        regNumber = res.request.registrationNumber;
      } else {
        const db = getLocalDb();
        const lt = db.letterTypes.find(t => t.id === ltId);
        regNumber = `REG-${new Date().getFullYear()}-${String(db.requests.length + 1).padStart(4, '0')}`;
        const now = new Date().toISOString();
        db.requests.unshift({
          id: 'req-' + Date.now(), registrationNumber: regNumber, userId: state.currentUser.id,
          residentId: state.currentUser.residentId || null, letterTypeId: ltId, letterTypeName: lt.name,
          status: 'Diajukan', applicant, formData, attachments, verificationNotes: '', messages: [],
          histories: [{ oldStatus: 'Draft', newStatus: 'Diajukan', changedBy: state.currentUser.name, role: 'warga', notes: 'Permohonan diajukan.', createdAt: now }],
          createdAt: now, updatedAt: now
        });
        saveLocalDb(db);
      }
      await bootstrap();
      renderAll();
      [1, 2, 3, 4].forEach(n => document.getElementById(`wizard-step-${n}`).classList.add('hidden'));
      document.getElementById('wiz-success-reg').textContent = regNumber;
      document.getElementById('wizard-success').classList.remove('hidden');
      showToast(`Permohonan ${regNumber} berhasil dikirim.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function resetWizard() {
    state.wizardFiles = {};
    document.getElementById('wiz-agree').checked = false;
    wizardGo(1);
    updateWizardTypeContext();
  }

  function renderStatusDashboard() {
    const gate = document.getElementById('status-auth-gate');
    const dash = document.getElementById('status-dashboard');
    if (!gate || !dash) return;

    if (!state.currentUser) {
      gate.classList.remove('hidden');
      dash.classList.add('hidden');
      return;
    }
    gate.classList.add('hidden');
    dash.classList.remove('hidden');

    const banner = document.getElementById('citizen-account-banner');
    banner.innerHTML = `
      <div>
        <div style="font-weight:800;font-size:1.05rem;">${escapeHtml(state.currentUser.name)}</div>
        <div style="font-size:0.84rem;color:var(--text-muted);">${escapeHtml(state.currentUser.email)} &bull; ${ROLE_LABELS[state.currentUser.role] || state.currentUser.role}</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${state.currentUser.nikVerified
          ? `<span class="badge badge-success"><span class="material-symbols-outlined" style="font-size:14px;">verified</span> NIK Terverifikasi</span>`
          : `<span class="badge badge-warning">Menunggu Penautan NIK</span>`}
        <span class="badge badge-neutral">Total: ${state.requests.length} Permohonan</span>
      </div>
    `;

    const q = (document.getElementById('status-search').value || '').trim().toLowerCase();
    const sf = document.getElementById('status-filter').value;
    const list = document.getElementById('citizen-requests-list');

    const filtered = state.requests.filter(r => {
      const mQ = !q || r.registrationNumber.toLowerCase().includes(q) || r.letterTypeName.toLowerCase().includes(q);
      const mS = sf === 'Semua' || r.status === sf;
      return mQ && mS;
    });

    if (!filtered.length) {
      list.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);padding:32px;">Belum ada permohonan surat yang sesuai filter.</div>`;
      return;
    }

    list.innerHTML = filtered.map(r => {
      const ltr = state.letters.find(l => l.requestId === r.id && l.status === 'Selesai');
      return `
        <article class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <span style="font-weight:800;color:var(--primary);">${escapeHtml(r.registrationNumber)}</span>
                ${statusBadge(r.status)}
              </div>
              <h3 style="margin:0;font-size:1.1rem;">${escapeHtml(r.letterTypeName)}</h3>
              <div style="font-size:0.82rem;color:var(--text-subtle);margin-top:4px;">Diajukan: ${formatDate(r.createdAt)} &bull; Pembaruan terakhir: ${formatDate(r.updatedAt)}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${r.status === 'Perlu Perbaikan' ? `<button class="btn btn-warning btn-sm" onclick="SIDESA_APP.openRevisionModal('${r.id}')"><span class="material-symbols-outlined">edit_note</span> Perbaiki &amp; Kirim Ulang</button>` : ''}
              ${ltr ? `<button class="btn btn-primary btn-sm" onclick="SIDESA_APP.openCitizenLetter('${ltr.id}','${r.id}')"><span class="material-symbols-outlined">download</span> Lihat / Unduh PDF</button>` : ''}
              ${ltr ? `<button class="btn btn-soft btn-sm" onclick="SIDESA_APP.goVerify('${ltr.verificationCode}')"><span class="material-symbols-outlined">qr_code</span> Verifikasi QR</button>` : ''}
              <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.openMessageModal('${r.id}')"><span class="material-symbols-outlined">chat</span> Pesan (${(r.messages || []).length})</button>
            </div>
          </div>

          ${r.verificationNotes && (r.status === 'Perlu Perbaikan' || r.status === 'Ditolak') ? `
            <div class="alert ${r.status === 'Ditolak' ? 'alert-danger' : 'alert-warning'}" style="margin-top:14px;">
              <span class="material-symbols-outlined">feedback</span>
              <div><strong>Catatan Petugas:</strong> ${escapeHtml(r.verificationNotes)}</div>
            </div>
          ` : ''}

          <div class="timeline" style="margin-top:16px;">
            ${(r.histories || []).map(h => `
              <div class="timeline-item">
                <div class="timeline-dot"></div>
                <div style="font-size:0.86rem;">
                  <strong>${escapeHtml(h.newStatus)}</strong>
                  <span style="color:var(--text-subtle);font-size:0.78rem;">&mdash; ${formatDate(h.createdAt)} oleh ${escapeHtml(h.changedBy)}</span>
                  <div style="color:var(--text-muted);font-size:0.82rem;">${escapeHtml(h.notes || '')}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </article>
      `;
    }).join('');
  }

  function openCitizenLetter(letterId, reqId) {
    const ltr = state.letters.find(l => l.id === letterId);
    const reqObj = state.requests.find(r => r.id === reqId);
    if (!ltr) return showToast('Surat final tidak ditemukan.', 'error');
    openLetterModal(ltr, reqObj);
  }

  function openRevisionModal(reqId) {
    const r = state.requests.find(x => x.id === reqId);
    if (!r) return;
    openModal(`
      <h3 style="margin-top:0;">Perbaikan Permohonan ${escapeHtml(r.registrationNumber)}</h3>
      <div class="alert alert-warning" style="margin-bottom:14px;">
        <span class="material-symbols-outlined">info</span>
        <div><strong>Catatan Operator:</strong> ${escapeHtml(r.verificationNotes)}</div>
      </div>
      <div class="form-group">
        <label class="form-label">Unggah Dokumen Tambahan / Pengganti (Opsional)</label>
        <input type="file" id="rev-file" accept=".jpg,.jpeg,.png,.webp,.pdf,.svg" class="input" />
      </div>
      <div class="form-group">
        <label class="form-label">Catatan Perbaikan untuk Operator</label>
        <textarea id="rev-note" class="textarea" placeholder="Contoh: Sudah melampirkan foto rumah tampak depan sesuai catatan."></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button class="btn btn-secondary" onclick="SIDESA_APP.closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="SIDESA_APP.submitRevision('${r.id}')">Kirim Ulang Perbaikan</button>
      </div>
    `);
  }

  async function submitRevision(reqId) {
    const note = document.getElementById('rev-note').value.trim();
    const fileInput = document.getElementById('rev-file');
    let extraAtts = [];
    if (fileInput.files && fileInput.files[0]) {
      const f = fileInput.files[0];
      const dataUrl = await new Promise(resolve => {
        const rd = new FileReader();
        rd.onload = () => resolve(rd.result);
        rd.readAsDataURL(f);
      });
      extraAtts.push({ label: 'Berkas Perbaikan', fileName: f.name, mimeType: f.type, size: f.size, dataUrl });
    }
    try {
      if (state.serverOnline) {
        await api('/api/requests/revise', {
          method: 'PUT',
          body: JSON.stringify({ requestId: reqId, note, attachments: extraAtts })
        });
      } else {
        const db = getLocalDb();
        const t = db.requests.find(x => x.id === reqId);
        if (t) {
          t.status = 'Diajukan';
          t.updatedAt = new Date().toISOString();
          if (extraAtts.length) t.attachments.push(...extraAtts);
          t.histories.push({ oldStatus: 'Perlu Perbaikan', newStatus: 'Diajukan', changedBy: state.currentUser.name, role: 'warga', notes: note || 'Perbaikan dikirim.', createdAt: t.updatedAt });
          saveLocalDb(db);
        }
      }
      closeModal();
      await bootstrap();
      renderAll();
      showToast('Perbaikan permohonan berhasil dikirim ulang.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function openMessageModal(reqId) {
    const r = state.requests.find(x => x.id === reqId);
    if (!r) return;
    const msgsHtml = (r.messages || []).length
      ? r.messages.map(m => `
          <div style="padding:10px 12px;border-radius:10px;background:${m.senderRole === 'warga' ? 'var(--primary-soft)' : 'var(--surface-alt)'};margin-bottom:8px;">
            <div style="font-size:0.78rem;font-weight:700;">${escapeHtml(m.senderName)} (${ROLE_LABELS[m.senderRole] || m.senderRole}) &bull; <span style="font-weight:400;color:var(--text-subtle);">${formatDate(m.createdAt)}</span></div>
            <div style="font-size:0.88rem;margin-top:3px;">${escapeHtml(m.text)}</div>
          </div>
        `).join('')
      : '<p style="color:var(--text-subtle);font-size:0.86rem;">Belum ada percakapan pada permohonan ini.</p>';

    openModal(`
      <h3 style="margin-top:0;">Pesan &amp; Bantuan &mdash; ${escapeHtml(r.registrationNumber)}</h3>
      <div style="max-height:260px;overflow-y:auto;margin-bottom:14px;">${msgsHtml}</div>
      <div class="form-group">
        <textarea id="msg-input" class="textarea" placeholder="Tulis pertanyaan atau pesan untuk operator desa..."></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button class="btn btn-secondary" onclick="SIDESA_APP.closeModal()">Tutup</button>
        <button class="btn btn-primary" onclick="SIDESA_APP.sendRequestMessage('${r.id}')">Kirim Pesan</button>
      </div>
    `);
  }

  async function sendRequestMessage(reqId) {
    const text = document.getElementById('msg-input').value.trim();
    if (!text) return showToast('Tulis isi pesan terlebih dahulu.', 'error');
    try {
      if (state.serverOnline) {
        await api('/api/requests/message', { method: 'POST', body: JSON.stringify({ requestId: reqId, text }) });
      } else {
        const db = getLocalDb();
        const t = db.requests.find(x => x.id === reqId);
        if (t) {
          t.messages.push({ id: 'msg-' + Date.now(), senderName: state.currentUser.name, senderRole: state.currentUser.role, text, createdAt: new Date().toISOString() });
          saveLocalDb(db);
        }
      }
      await bootstrap();
      renderAll();
      openMessageModal(reqId);
      showToast('Pesan terkirim.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function runQuickTrack(reg) {
    const box = document.getElementById('quick-track-result');
    if (!box) return;
    try {
      let result;
      if (state.serverOnline) {
        const data = await api(`/api/track?reg=${encodeURIComponent(reg)}`, { method: 'GET' });
        result = data.result;
      } else {
        const db = getLocalDb();
        const f = db.requests.find(r => r.registrationNumber.toUpperCase() === reg.toUpperCase());
        if (!f) throw new Error(`Permohonan '${reg}' tidak ditemukan.`);
        const ltr = db.letters.find(l => l.requestId === f.id && l.status === 'Selesai');
        result = {
          registrationNumber: f.registrationNumber,
          letterTypeName: f.letterTypeName,
          applicantName: f.applicant.name,
          applicantNikMasked: maskNik(f.applicant.nik),
          status: f.status,
          verificationNotes: f.verificationNotes,
          histories: f.histories,
          letterNumber: ltr ? ltr.letterNumber : null,
          verificationCode: ltr ? ltr.verificationCode : null
        };
      }
      box.classList.remove('hidden');
      box.innerHTML = `
        <div style="border:1px solid var(--primary-border);background:var(--primary-soft);border-radius:10px;padding:12px;font-size:0.86rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>${escapeHtml(result.registrationNumber)} &bull; ${escapeHtml(result.letterTypeName)}</strong>
            ${statusBadge(result.status)}
          </div>
          <div style="margin-top:6px;color:var(--text-muted);">Pemohon: ${escapeHtml(result.applicantName)} (${escapeHtml(result.applicantNikMasked)})</div>
          ${result.letterNumber ? `<div style="margin-top:4px;color:var(--success);font-weight:700;">Nomor Surat Terbit: ${escapeHtml(result.letterNumber)}</div>` : ''}
          ${result.verificationNotes ? `<div style="margin-top:4px;color:#92400e;">Catatan: ${escapeHtml(result.verificationNotes)}</div>` : ''}
        </div>
      `;
    } catch (err) {
      box.classList.remove('hidden');
      box.innerHTML = `<div class="alert alert-danger"><span class="material-symbols-outlined">error</span><div>${escapeHtml(err.message)}</div></div>`;
    }
  }

  async function runVerify(code) {
    const inp = document.getElementById('verify-code-input');
    if (inp) inp.value = code;
    const out = document.getElementById('verify-result');
    if (!out) return;
    try {
      let res;
      if (state.serverOnline) {
        res = await api(`/api/verify?code=${encodeURIComponent(code)}`, { method: 'GET' });
      } else {
        const db = getLocalDb();
        const c = code.trim().toUpperCase();
        const ltr = db.letters.find(l => l.status === 'Selesai' && ((l.verificationCode || '').toUpperCase() === c || (l.letterNumber || '').toUpperCase() === c));
        res = ltr
          ? { valid: true, document: { ...ltr, villageName: db.villageConfig.villageName } }
          : { valid: false, message: 'Dokumen tidak ditemukan atau belum resmi diterbitkan.' };
      }

      if (!res.valid) {
        out.innerHTML = `
          <div class="alert alert-danger">
            <span class="material-symbols-outlined">gpp_bad</span>
            <div><strong>Dokumen Tidak Valid / Tidak Ditemukan</strong><br/>${escapeHtml(res.message)}</div>
          </div>
        `;
        return;
      }

      const d = res.document;
      const qrSvg = global.SIDESA_QR ? global.SIDESA_QR.renderSvg(d.verificationCode || d.letterNumber, 112) : '';
      out.innerHTML = `
        <div style="border:1.5px solid #86efac;background:#f0fdf4;border-radius:16px;padding:20px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:center;">
          <div style="flex:1;min-width:250px;">
            <span class="badge badge-success" style="margin-bottom:10px;"><span class="material-symbols-outlined" style="font-size:15px;">verified</span> DOKUMEN RESMI &amp; VALID</span>
            <h3 style="margin:0 0 8px;">${escapeHtml(d.letterTypeName)}</h3>
            <div style="display:grid;gap:5px;font-size:0.9rem;color:#1e293b;">
              <div><strong>Nomor Surat:</strong> ${escapeHtml(d.letterNumber)}</div>
              <div><strong>Kode Verifikasi:</strong> ${escapeHtml(d.verificationCode)}</div>
              <div><strong>Atas Nama:</strong> ${escapeHtml(d.applicantName)} (${escapeHtml(d.applicantNikMasked)})</div>
              <div><strong>Penerbit:</strong> ${escapeHtml(d.villageName)}</div>
              <div><strong>Disetujui Oleh:</strong> ${escapeHtml(d.approverName || '-')}</div>
              <div><strong>Tanggal Terbit:</strong> ${formatDate(d.issuedAt)}</div>
            </div>
            <div style="font-size:0.76rem;color:#475569;margin-top:10px;">Catatan keamanan: NIK lengkap tidak ditampilkan pada halaman verifikasi publik.</div>
          </div>
          <div style="background:#fff;padding:10px;border-radius:12px;border:1px solid #bbf7d0;text-align:center;">
            ${qrSvg}
            <div style="font-size:0.72rem;font-weight:700;color:#166534;margin-top:4px;">QR Terverifikasi</div>
          </div>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    }
  }

  function openLoginModal() {
    openModal(`
      <h3 style="margin-top:0;">Masuk ke Akun SIDESA</h3>
      <div style="display:flex;gap:8px;margin-bottom:16px;">
        <button class="pill-btn active" id="tab-login-btn" onclick="SIDESA_APP.toggleAuthTab('login')">Masuk</button>
        <button class="pill-btn" id="tab-reg-btn" onclick="SIDESA_APP.toggleAuthTab('register')">Daftar Akun Warga</button>
      </div>

      <form id="login-form">
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" id="login-email" class="input" placeholder="nama@email.id" required />
        </div>
        <div class="form-group">
          <label class="form-label">Kata Sandi</label>
          <input type="password" id="login-pass" class="input" placeholder="••••••••" required />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Masuk</button>
      </form>

      <form id="register-form" class="hidden">
        <div class="form-group">
          <label class="form-label">Nama Lengkap *</label>
          <input type="text" id="reg-name" class="input" required />
        </div>
        <div class="form-group">
          <label class="form-label">NIK (16 Digit, opsional untuk penautan otomatis)</label>
          <input type="text" id="reg-nik" class="input" maxlength="16" placeholder="320101..." />
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">Email *</label>
            <input type="email" id="reg-email" class="input" required />
          </div>
          <div class="form-group">
            <label class="form-label">No. WhatsApp</label>
            <input type="text" id="reg-phone" class="input" placeholder="0812..." />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Kata Sandi (min. 6 karakter) *</label>
          <input type="password" id="reg-pass" class="input" minlength="6" required />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Daftar Akun Warga</button>
      </form>

      <hr style="border:none;border-top:1px solid var(--border);margin:18px 0;" />
      <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);margin-bottom:8px;">Akun Demo Cepat (Password: <code>sidesa123</code>):</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn btn-soft btn-sm" onclick="SIDESA_APP.quickDemoLogin('budi@warga.id')">Warga: Budi Santoso</button>
        <button class="btn btn-soft btn-sm" onclick="SIDESA_APP.quickDemoLogin('siti@warga.id')">Warga: Siti Aminah</button>
        <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.quickDemoLogin('operator@desa.id', true)">Operator Desa</button>
        <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.quickDemoLogin('kades@desa.id', true)">Kepala Desa</button>
        <button class="btn btn-secondary btn-sm" style="grid-column:1/-1;" onclick="SIDESA_APP.quickDemoLogin('admin@desa.id', true)">Super Admin SIDESA</button>
      </div>
    `);

    document.getElementById('login-form').onsubmit = async (e) => {
      e.preventDefault();
      await performLogin(document.getElementById('login-email').value, document.getElementById('login-pass').value);
    };

    document.getElementById('register-form').onsubmit = async (e) => {
      e.preventDefault();
      await performRegister({
        name: document.getElementById('reg-name').value,
        nik: document.getElementById('reg-nik').value,
        email: document.getElementById('reg-email').value,
        phone: document.getElementById('reg-phone').value,
        password: document.getElementById('reg-pass').value
      });
    };
  }

  function toggleAuthTab(mode) {
    document.getElementById('login-form').classList.toggle('hidden', mode !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', mode !== 'register');
    document.getElementById('tab-login-btn').classList.toggle('active', mode === 'login');
    document.getElementById('tab-reg-btn').classList.toggle('active', mode === 'register');
  }

  async function performLogin(email, password, redirectStaff = false) {
    try {
      if (state.serverOnline) {
        const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
        state.token = res.token;
        localStorage.setItem(TOKEN_KEY, res.token);
      } else {
        const db = getLocalDb();
        const u = db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u) throw new Error('Akun tidak ditemukan.');
        localStorage.setItem('sidesa_local_uid', u.id);
      }
      closeModal();
      await bootstrap();
      if (redirectStaff && state.currentUser && state.currentUser.role !== 'warga') {
        window.location.href = 'petugas.html';
        return;
      }
      renderAll();
      showToast(`Selamat datang, ${state.currentUser.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function performRegister(payload) {
    try {
      if (state.serverOnline) {
        const res = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
        state.token = res.token;
        localStorage.setItem(TOKEN_KEY, res.token);
      } else {
        const db = getLocalDb();
        const uid = 'usr-' + Date.now();
        db.users.push({ id: uid, name: payload.name, email: payload.email, phone: payload.phone, role: 'warga', status: 'active', residentId: null, nikVerified: false });
        localStorage.setItem('sidesa_local_uid', uid);
        saveLocalDb(db);
      }
      closeModal();
      await bootstrap();
      renderAll();
      showToast('Registrasi berhasil. Selamat datang di SIDESA!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function quickDemoLogin(email, redirectStaff = false) {
    performLogin(email, 'sidesa123', redirectStaff);
  }

  async function logout() {
    try {
      if (state.serverOnline && state.token) {
        await api('/api/auth/logout', { method: 'POST' });
      }
    } catch {}
    state.token = '';
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('sidesa_local_uid');
    closeModal();
    await bootstrap();
    renderAll();
    showToast('Anda telah keluar dari sistem.', 'info');
  }

  function openProfileModal() {
    const u = state.currentUser;
    if (!u) return;
    openModal(`
      <h3 style="margin-top:0;">Profil &amp; Keamanan Akun</h3>
      <div style="background:var(--bg);padding:14px;border-radius:12px;border:1px solid var(--border);margin-bottom:16px;font-size:0.9rem;">
        <div><strong>Nama:</strong> ${escapeHtml(u.name)}</div>
        <div><strong>Email:</strong> ${escapeHtml(u.email)}</div>
        <div><strong>Peran:</strong> ${ROLE_LABELS[u.role] || u.role}</div>
        <div><strong>Status Tautan NIK:</strong> ${u.nikVerified ? 'Terverifikasi' : 'Belum Tertaut'}</div>
      </div>
      <form id="change-pw-form">
        <h4 style="margin:0 0 10px;">Ubah Kata Sandi</h4>
        <div class="form-group">
          <label class="form-label">Kata Sandi Lama</label>
          <input type="password" id="old-pw" class="input" required />
        </div>
        <div class="form-group">
          <label class="form-label">Kata Sandi Baru (min. 6 karakter)</label>
          <input type="password" id="new-pw" class="input" minlength="6" required />
        </div>
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <button type="button" class="btn btn-danger btn-sm" onclick="SIDESA_APP.logout()">Keluar (Logout)</button>
          <button type="submit" class="btn btn-primary btn-sm">Simpan Kata Sandi</button>
        </div>
      </form>
    `);
    document.getElementById('change-pw-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        if (state.serverOnline) {
          await api('/api/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({
              oldPassword: document.getElementById('old-pw').value,
              newPassword: document.getElementById('new-pw').value
            })
          });
        }
        showToast('Kata sandi berhasil diperbarui.', 'success');
        closeModal();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  async function openNotificationsModal() {
    const items = state.notifications || [];
    openModal(`
      <h3 style="margin-top:0;">Notifikasi Aplikasi</h3>
      <div style="display:grid;gap:8px;max-height:340px;overflow-y:auto;">
        ${items.length ? items.map(n => `
          <div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${n.isRead ? '#fff' : 'var(--primary-soft)'};font-size:0.87rem;">
            <div>${escapeHtml(n.message)}</div>
            <div style="font-size:0.75rem;color:var(--text-subtle);margin-top:4px;">${formatDate(n.createdAt)}</div>
          </div>
        `).join('') : '<p style="color:var(--text-muted);">Belum ada notifikasi.</p>'}
      </div>
      <div style="display:flex;justify-content:flex-end;margin-top:14px;">
        <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Tutup</button>
      </div>
    `);
    if (state.serverOnline && items.some(i => !i.isRead)) {
      await api('/api/notifications/read', { method: 'POST' }).catch(() => {});
      state.notifications.forEach(n => { n.isRead = true; });
      renderTopbarAuth();
    }
  }

  function switchTab(tab) {
    state.activeTab = tab;
    ['home', 'apply', 'status', 'verify'].forEach(t => {
      const el = document.getElementById(`view-${t}`);
      if (el) el.classList.toggle('hidden', t !== tab);
      const btn = document.querySelector(`.nav-btn[data-tab="${t}"]`);
      if (btn) btn.classList.toggle('active', t === tab);
    });
    const nav = document.getElementById('main-nav');
    if (nav) nav.classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab === 'apply') renderWizard();
    if (tab === 'status') renderStatusDashboard();
  }

  function startApplication(letterTypeId) {
    switchTab('apply');
    if (letterTypeId && document.getElementById('wiz-letter-type')) {
      document.getElementById('wiz-letter-type').value = letterTypeId;
      state.wizardFiles = {};
      updateWizardTypeContext();
    }
  }

  function goVerify(code) {
    switchTab('verify');
    if (code) runVerify(code);
  }

  function toggleFaq(btn) {
    const body = btn.nextElementSibling;
    if (body) body.classList.toggle('hidden');
  }

  function openHelpdeskNotice() {
    const phone = (state.villageConfig && state.villageConfig.phone) || '0812-0000-0101';
    showToast(`Helpdesk WhatsApp Desa (Contoh): ${phone}`, 'info');
  }

  function renderAll() {
    renderTopbarAuth();
    renderHome();
    if (state.activeTab === 'apply') renderWizard();
    if (state.activeTab === 'status') renderStatusDashboard();
  }

  async function initCitizenPortal() {
    if (!document.getElementById('view-home')) return;
    await bootstrap();
    renderAll();

    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    const mobileToggle = document.getElementById('mobile-menu-toggle');
    if (mobileToggle) {
      mobileToggle.addEventListener('click', () => {
        document.getElementById('main-nav').classList.toggle('open');
      });
    }

    document.querySelectorAll('#catalog-filters .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#catalog-filters .pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.catalogCategory = btn.dataset.cat;
        renderHome();
      });
    });

    const catSearch = document.getElementById('catalog-search');
    if (catSearch) catSearch.addEventListener('input', (e) => { state.catalogSearch = e.target.value; renderHome(); });

    const quickForm = document.getElementById('quick-track-form');
    if (quickForm) quickForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runQuickTrack(document.getElementById('quick-track-input').value.trim());
    });

    const wizSelect = document.getElementById('wiz-letter-type');
    if (wizSelect) wizSelect.addEventListener('change', () => { state.wizardFiles = {}; updateWizardTypeContext(); });

    const stSearch = document.getElementById('status-search');
    const stFilter = document.getElementById('status-filter');
    if (stSearch) stSearch.addEventListener('input', renderStatusDashboard);
    if (stFilter) stFilter.addEventListener('change', renderStatusDashboard);

    const vForm = document.getElementById('verify-form');
    if (vForm) vForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runVerify(document.getElementById('verify-code-input').value.trim());
    });

    const notifBtn = document.getElementById('btn-notifications');
    if (notifBtn) notifBtn.addEventListener('click', openNotificationsModal);

    // Handle hash deep-link for QR verification (#verify?code=...)
    if (window.location.hash.startsWith('#verify')) {
      const qs = window.location.hash.split('?')[1] || '';
      const params = new URLSearchParams(qs);
      const code = params.get('code');
      goVerify(code || '');
    }

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }

  global.SIDESA_APP = {
    state,
    api,
    bootstrap,
    getLocalDb,
    saveLocalDb,
    escapeHtml,
    formatDate,
    formatDateOnly,
    maskNik,
    statusBadge,
    ROLE_LABELS,
    showToast,
    openModal,
    closeModal,
    openLetterModal,
    printLetter,
    buildOfficialLetterHtml,
    switchTab,
    startApplication,
    wizardGo,
    wizardNext,
    handleWizardFile,
    attachSampleFiles,
    submitApplication,
    resetWizard,
    openRevisionModal,
    submitRevision,
    openMessageModal,
    sendRequestMessage,
    openCitizenLetter,
    runVerify,
    goVerify,
    toggleFaq,
    openHelpdeskNotice,
    openLoginModal,
    toggleAuthTab,
    quickDemoLogin,
    performLogin,
    logout,
    openProfileModal
  };

  document.addEventListener('DOMContentLoaded', initCitizenPortal);
})(window);
