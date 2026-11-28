/**
 * SIDESA Internal Workspace Controller
 * Supports Operator Desa, Kepala Desa, and Super Admin with role-enforced UI & backend RBAC.
 */
(function (global) {
  const {
    state, api, bootstrap, getLocalDb, saveLocalDb,
    escapeHtml, formatDate, maskNik, statusBadge, ROLE_LABELS,
    showToast, openModal, closeModal, openLetterModal, printLetter, buildOfficialLetterHtml
  } = global.SIDESA_APP;

  const staffState = {
    tab: 'dashboard',
    selectedVerifyReqId: null,
    selectedDraftReqId: null,
    selectedApproveLetterId: null,
    archiveQuery: '',
    residentQuery: '',
    residentDusun: 'Semua',
    reportFrom: '',
    reportTo: ''
  };

  const MENU_ITEMS = [
    { id: 'dashboard', label: 'Dashboard & Laporan', icon: 'dashboard', roles: ['operator', 'kepala_desa', 'admin'] },
    { id: 'verify', label: 'Meja Verifikasi', icon: 'fact_check', roles: ['operator'] },
    { id: 'draft', label: 'Draft & Penomoran', icon: 'edit_note', roles: ['operator'] },
    { id: 'approval', label: 'Persetujuan Kades', icon: 'approval', roles: ['kepala_desa'] },
    { id: 'archive', label: 'Arsip Digital', icon: 'inventory_2', roles: ['operator', 'kepala_desa', 'admin'] },
    { id: 'residents', label: 'Data Kependudukan', icon: 'groups', roles: ['operator', 'admin'] },
    { id: 'templates', label: 'Jenis & Template Surat', icon: 'description', roles: ['operator', 'admin'] },
    { id: 'admin', label: 'Akun & Konfigurasi', icon: 'manage_accounts', roles: ['admin'] },
    { id: 'audit', label: 'Audit Log Aktivitas', icon: 'history', roles: ['operator', 'kepala_desa', 'admin'] }
  ];

  function getBadgeCount(id) {
    if (id === 'verify') {
      return state.requests.filter(r => ['Diajukan', 'Dalam Verifikasi', 'Perlu Perbaikan'].includes(r.status)).length;
    }
    if (id === 'draft') {
      return state.requests.filter(r => ['Terverifikasi', 'Draft Surat'].includes(r.status)).length;
    }
    if (id === 'approval') {
      return state.letters.filter(l => l.status === 'Menunggu Persetujuan').length;
    }
    if (id === 'archive') {
      return state.letters.filter(l => l.status === 'Selesai').length;
    }
    return null;
  }

  function interpolateTemplate(template, req) {
    let text = String(template || '');
    const data = req.formData || {};
    Object.keys(data).forEach(k => {
      text = text.split(`{{${k}}}`).join(data[k] || '');
    });
    return text.replace(/\{\{[^}]+\}\}/g, '-');
  }

  function renderWorkspaceShell() {
    const loginScreen = document.getElementById('staff-login-screen');
    const workspace = document.getElementById('staff-workspace');
    const u = state.currentUser;

    if (!u || u.role === 'warga') {
      loginScreen.classList.remove('hidden');
      workspace.classList.add('hidden');
      if (u && u.role === 'warga') {
        showToast('Akun warga diarahkan ke Portal Warga. Silakan login dengan akun petugas.', 'info');
      }
      return;
    }

    loginScreen.classList.add('hidden');
    workspace.classList.remove('hidden');

    document.getElementById('staff-user-name').textContent = u.name;
    document.getElementById('staff-user-role').textContent = ROLE_LABELS[u.role] || u.role;
    document.getElementById('staff-conn-badge').textContent = state.serverOnline ? 'Server Lokal Aktif' : 'Mode Simulasi Browser';

    const unread = (state.notifications || []).filter(n => !n.isRead).length;
    const nBadge = document.getElementById('staff-notif-count');
    nBadge.textContent = String(unread);
    nBadge.classList.toggle('hidden', unread === 0);

    const allowed = MENU_ITEMS.filter(m => m.roles.includes(u.role));
    if (!allowed.some(m => m.id === staffState.tab)) {
      staffState.tab = allowed[0].id;
    }

    const nav = document.getElementById('staff-nav');
    nav.innerHTML = allowed.map(m => {
      const cnt = getBadgeCount(m.id);
      return `
        <button class="side-btn ${staffState.tab === m.id ? 'active' : ''}" onclick="SIDESA_STAFF.switchTab('${m.id}')">
          <span class="side-btn-left">
            <span class="material-symbols-outlined">${m.icon}</span>
            <span>${escapeHtml(m.label)}</span>
          </span>
          ${cnt !== null ? `<span class="side-count">${cnt}</span>` : ''}
        </button>
      `;
    }).join('');

    renderCurrentTab();
  }

  function switchTab(tab) {
    staffState.tab = tab;
    renderWorkspaceShell();
  }

  function setPageHeader(title, sub) {
    document.getElementById('staff-page-title').textContent = title;
    document.getElementById('staff-page-sub').textContent = sub;
  }

  function renderCurrentTab() {
    const out = document.getElementById('staff-content');
    const t = staffState.tab;
    if (t === 'dashboard') return renderDashboard(out);
    if (t === 'verify') return renderVerificationDesk(out);
    if (t === 'draft') return renderDraftEditor(out);
    if (t === 'approval') return renderApprovalQueue(out);
    if (t === 'archive') return renderArchive(out);
    if (t === 'residents') return renderResidents(out);
    if (t === 'templates') return renderTemplates(out);
    if (t === 'admin') return renderAdminConfig(out);
    if (t === 'audit') return renderAuditLogs(out);
  }

  // 1. DASHBOARD & REPORTING
  function renderDashboard(out) {
    setPageHeader('Dashboard & Laporan Pelayanan', 'Statistik permohonan surat, progres persetujuan, dan ekspor laporan.');
    const reqs = state.requests.filter(r => {
      const d = (r.createdAt || '').slice(0, 10);
      if (staffState.reportFrom && d < staffState.reportFrom) return false;
      if (staffState.reportTo && d > staffState.reportTo) return false;
      return true;
    });

    const completed = reqs.filter(r => r.status === 'Selesai').length;
    const pending = reqs.filter(r => !['Selesai', 'Ditolak'].includes(r.status)).length;
    const rejected = reqs.filter(r => r.status === 'Ditolak').length;

    const byType = {};
    reqs.forEach(r => { byType[r.letterTypeName] = (byType[r.letterTypeName] || 0) + 1; });
    const maxCount = Math.max(1, ...Object.values(byType));

    out.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:20px;">
        <div class="stat-card">
          <div class="stat-icon"><span class="material-symbols-outlined">inbox</span></div>
          <div class="stat-value">${reqs.length}</div>
          <div class="stat-label">Total Permohonan</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:var(--success-soft);color:var(--success);"><span class="material-symbols-outlined">check_circle</span></div>
          <div class="stat-value">${completed}</div>
          <div class="stat-label">Surat Selesai &amp; Terbit</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:var(--warning-soft);color:var(--warning);"><span class="material-symbols-outlined">hourglass_top</span></div>
          <div class="stat-value">${pending}</div>
          <div class="stat-label">Tertunda / Dalam Proses</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:var(--danger-soft);color:var(--danger);"><span class="material-symbols-outlined">cancel</span></div>
          <div class="stat-value">${rejected}</div>
          <div class="stat-label">Ditolak</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;">
            <div>
              <label class="form-label">Dari Tanggal</label>
              <input type="date" id="rep-from" class="input" value="${escapeHtml(staffState.reportFrom)}" />
            </div>
            <div>
              <label class="form-label">Sampai Tanggal</label>
              <input type="date" id="rep-to" class="input" value="${escapeHtml(staffState.reportTo)}" />
            </div>
            <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.applyReportFilter()">Terapkan Periode</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-soft btn-sm" onclick="SIDESA_STAFF.exportCsv()">
              <span class="material-symbols-outlined">table_view</span> Ekspor Excel (CSV)
            </button>
            <button class="btn btn-primary btn-sm" onclick="window.print()">
              <span class="material-symbols-outlined">print</span> Cetak Laporan
            </button>
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">
        <div class="card">
          <h3 style="margin-top:0;">Distribusi per Jenis Surat</h3>
          ${Object.keys(byType).length ? Object.entries(byType).map(([name, cnt]) => `
            <div style="margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;font-size:0.86rem;font-weight:600;margin-bottom:4px;">
                <span>${escapeHtml(name)}</span>
                <span>${cnt}</span>
              </div>
              <div style="height:10px;border-radius:999px;background:var(--surface-alt);overflow:hidden;">
                <div style="height:100%;width:${Math.round((cnt / maxCount) * 100)}%;background:var(--primary);border-radius:999px;"></div>
              </div>
            </div>
          `).join('') : '<p style="color:var(--text-muted);">Belum ada data pada periode ini.</p>'}
        </div>

        <div class="card">
          <h3 style="margin-top:0;">Permohonan Terbaru</h3>
          <div style="display:grid;gap:10px;">
            ${reqs.slice(0, 5).map(r => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                <div>
                  <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(r.registrationNumber)} &bull; ${escapeHtml(r.applicant.name)}</div>
                  <div style="font-size:0.8rem;color:var(--text-subtle);">${escapeHtml(r.letterTypeName)}</div>
                </div>
                ${statusBadge(r.status)}
              </div>
            `).join('') || '<p style="color:var(--text-muted);">Kosong.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  function applyReportFilter() {
    staffState.reportFrom = document.getElementById('rep-from').value;
    staffState.reportTo = document.getElementById('rep-to').value;
    renderCurrentTab();
  }

  function exportCsv() {
    const rows = [['No Registrasi', 'Jenis Surat', 'Pemohon', 'NIK (Masked)', 'Status', 'Tanggal Pengajuan']];
    state.requests.forEach(r => {
      rows.push([r.registrationNumber, r.letterTypeName, r.applicant.name, maskNik(r.applicant.nik), r.status, r.createdAt]);
    });
    const csv = '\uFEFF' + rows.map(row => row.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `laporan-sidesa-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    showToast('Laporan CSV berhasil diunduh.', 'success');
  }

  // 2. OPERATOR VERIFICATION DESK
  function renderVerificationDesk(out) {
    setPageHeader('Meja Verifikasi Operator', 'Periksa identitas pemohon, checklist berkas persyaratan, dan berikan catatan verifikasi.');
    const queue = state.requests.filter(r => ['Diajukan', 'Dalam Verifikasi', 'Perlu Perbaikan'].includes(r.status));
    if (!queue.length) {
      out.innerHTML = `<div class="card" style="text-align:center;padding:36px;color:var(--text-muted);">Tidak ada antrean permohonan yang menunggu verifikasi.</div>`;
      return;
    }
    if (!queue.some(q => q.id === staffState.selectedVerifyReqId)) {
      staffState.selectedVerifyReqId = queue[0].id;
    }
    const sel = queue.find(q => q.id === staffState.selectedVerifyReqId);

    out.innerHTML = `
      <div class="split-pane">
        <div>
          <h4 style="margin:0 0 10px;">Antrean Masuk (${queue.length})</h4>
          ${queue.map(r => `
            <div class="queue-item ${r.id === sel.id ? 'active' : ''}" onclick="SIDESA_STAFF.selectVerifyReq('${r.id}')">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:0.88rem;color:var(--primary);">${escapeHtml(r.registrationNumber)}</strong>
                ${statusBadge(r.status)}
              </div>
              <div style="font-weight:700;margin-top:4px;">${escapeHtml(r.applicant.name)}</div>
              <div style="font-size:0.8rem;color:var(--text-subtle);">${escapeHtml(r.letterTypeName)}</div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
            <div>
              <div style="font-size:0.82rem;font-weight:700;color:var(--primary);">${escapeHtml(sel.registrationNumber)}</div>
              <h3 style="margin:2px 0;">${escapeHtml(sel.letterTypeName)}</h3>
              <div style="font-size:0.82rem;color:var(--text-subtle);">Diajukan ${formatDate(sel.createdAt)}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              ${statusBadge(sel.status)}
              ${sel.status === 'Diajukan' ? `<button class="btn btn-soft btn-sm" onclick="SIDESA_STAFF.submitVerifyDecision('${sel.id}','Dalam Verifikasi')">Mulai Periksa</button>` : ''}
            </div>
          </div>

          <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:16px;font-size:0.88rem;">
            <div style="font-weight:700;margin-bottom:6px;">Data Pemohon &amp; Isian Formulir</div>
            <div class="form-grid-2">
              <div><strong>Nama:</strong> ${escapeHtml(sel.applicant.name)}</div>
              <div><strong>NIK:</strong> ${escapeHtml(sel.applicant.nik)}</div>
              <div><strong>TTL:</strong> ${escapeHtml(sel.applicant.birthPlace)}, ${escapeHtml(sel.applicant.birthDate)}</div>
              <div><strong>WhatsApp:</strong> ${escapeHtml(sel.applicant.phone)}</div>
            </div>
            <div style="margin-top:6px;"><strong>Alamat:</strong> ${escapeHtml(sel.applicant.address)}</div>
            <hr style="border:none;border-top:1px solid var(--border);margin:10px 0;" />
            ${Object.entries(sel.formData || {}).map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`).join('')}
          </div>

          <h4 style="margin:0 0 8px;">Checklist &amp; Pratinjau Berkas Persyaratan</h4>
          <div style="display:grid;gap:8px;margin-bottom:16px;">
            ${(sel.attachments || []).map(a => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:0.88rem;font-weight:600;">
                  <input type="checkbox" class="verify-chk" value="${a.id}" ${a.checked ? 'checked' : ''} />
                  <span>${escapeHtml(a.label || 'Berkas')} &mdash; <span style="font-weight:400;color:var(--text-subtle);">${escapeHtml(a.fileName)}</span></span>
                </label>
                <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.previewAttachment('${a.id}','${escapeHtml(a.fileName)}')">
                  <span class="material-symbols-outlined">visibility</span> Pratinjau
                </button>
              </div>
            `).join('')}
          </div>

          <div class="form-group">
            <label class="form-label" for="verify-notes">Catatan Verifikasi (Wajib diisi jika Minta Perbaikan / Tolak)</label>
            <textarea id="verify-notes" class="textarea" placeholder="Tuliskan catatan kelengkapan berkas atau instruksi perbaikan untuk pemohon...">${escapeHtml(sel.verificationNotes || '')}</textarea>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn btn-danger btn-sm" onclick="SIDESA_STAFF.submitVerifyDecision('${sel.id}','Ditolak')">
              <span class="material-symbols-outlined">cancel</span> Tolak Permohonan
            </button>
            <button class="btn btn-warning btn-sm" onclick="SIDESA_STAFF.submitVerifyDecision('${sel.id}','Perlu Perbaikan')">
              <span class="material-symbols-outlined">edit_note</span> Minta Perbaikan
            </button>
            <button class="btn btn-primary" onclick="SIDESA_STAFF.submitVerifyDecision('${sel.id}','Terverifikasi')">
              <span class="material-symbols-outlined">check_circle</span> Lolos Verifikasi
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function selectVerifyReq(id) {
    staffState.selectedVerifyReqId = id;
    renderCurrentTab();
  }

  function previewAttachment(attId, fileName) {
    if (state.serverOnline) {
      const url = `/api/uploads?id=${encodeURIComponent(attId)}&token=${encodeURIComponent(state.token)}`;
      const isPdf = fileName.toLowerCase().endsWith('.pdf');
      openModal(`
        <h3 style="margin-top:0;">Pratinjau Dokumen: ${escapeHtml(fileName)}</h3>
        ${isPdf
          ? `<iframe src="${url}" style="width:100%;height:460px;border:1px solid var(--border);border-radius:8px;"></iframe>`
          : `<img src="${url}" alt="${escapeHtml(fileName)}" style="max-width:100%;max-height:460px;display:block;margin:0 auto;border-radius:8px;border:1px solid var(--border);" />`
        }
        <div style="display:flex;justify-content:flex-end;margin-top:14px;">
          <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Tutup</button>
        </div>
      `, true);
    } else {
      openModal(`
        <h3 style="margin-top:0;">Pratinjau Dokumen (Mode Simulasi)</h3>
        <p>File: <strong>${escapeHtml(fileName)}</strong>. Jalankan <code>server.ps1</code> atau <code>server.js</code> untuk penyimpanan dan pratinjau file dari folder privat <code>storage/uploads/</code>.</p>
        <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Tutup</button>
      `);
    }
  }

  async function submitVerifyDecision(reqId, decision) {
    const notesEl = document.getElementById('verify-notes');
    const notes = notesEl ? notesEl.value.trim() : '';
    const checkedIds = Array.from(document.querySelectorAll('.verify-chk:checked')).map(c => c.value);
    if ((decision === 'Perlu Perbaikan' || decision === 'Ditolak') && !notes) {
      return showToast('Harap isi catatan alasan terlebih dahulu.', 'error');
    }
    try {
      if (state.serverOnline) {
        await api('/api/requests/verify', {
          method: 'POST',
          body: JSON.stringify({ requestId: reqId, decision, notes, checkedIds })
        });
      } else {
        const db = getLocalDb();
        const t = db.requests.find(r => r.id === reqId);
        if (t) {
          const old = t.status;
          t.status = decision;
          t.verificationNotes = notes;
          t.updatedAt = new Date().toISOString();
          t.histories.push({ oldStatus: old, newStatus: decision, changedBy: state.currentUser.name, role: 'operator', notes: notes || decision, createdAt: t.updatedAt });
          saveLocalDb(db);
        }
      }
      await bootstrap();
      renderWorkspaceShell();
      showToast(`Status permohonan diperbarui menjadi ${decision}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // 3. DRAFT LETTER EDITOR & NUMBERING
  function renderDraftEditor(out) {
    setPageHeader('Editor Draft Surat & Penomoran', 'Susun draft dari template desa, sesuaikan nomor surat, pratinjau, dan teruskan ke Kepala Desa.');
    const queue = state.requests.filter(r => ['Terverifikasi', 'Draft Surat'].includes(r.status));
    if (!queue.length) {
      out.innerHTML = `<div class="card" style="text-align:center;padding:36px;color:var(--text-muted);">Belum ada permohonan berstatus <strong>Terverifikasi</strong> yang menunggu pembuatan draft surat.</div>`;
      return;
    }
    if (!queue.some(q => q.id === staffState.selectedDraftReqId)) {
      staffState.selectedDraftReqId = queue[0].id;
    }
    const sel = queue.find(q => q.id === staffState.selectedDraftReqId);
    const lt = state.letterTypes.find(t => t.id === sel.letterTypeId);
    const existingLtr = state.letters.find(l => l.requestId === sel.id);
    const bodyText = existingLtr ? existingLtr.contentBody : interpolateTemplate(lt ? lt.templateBody : '', sel);
    const suggestedNumber = existingLtr ? existingLtr.letterNumber : '';

    out.innerHTML = `
      <div class="split-pane">
        <div>
          <h4 style="margin:0 0 10px;">Siap Dibuatkan Draft (${queue.length})</h4>
          ${queue.map(r => `
            <div class="queue-item ${r.id === sel.id ? 'active' : ''}" onclick="SIDESA_STAFF.selectDraftReq('${r.id}')">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:var(--primary);font-size:0.88rem;">${escapeHtml(r.registrationNumber)}</strong>
                ${statusBadge(r.status)}
              </div>
              <div style="font-weight:700;margin-top:4px;">${escapeHtml(r.applicant.name)}</div>
              <div style="font-size:0.8rem;color:var(--text-subtle);">${escapeHtml(r.letterTypeName)}</div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3 style="margin-top:0;">Editor Draft &mdash; ${escapeHtml(sel.letterTypeName)}</h3>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Nomor Surat Resmi (Kosongkan untuk Penomoran Otomatis)</label>
              <input type="text" id="draft-number" class="input" value="${escapeHtml(suggestedNumber)}" placeholder="Otomatis: ${escapeHtml(state.villageConfig.letterNumberFormat || '{KODE}/{URUT}/DS-SKM/XI/2026')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Pemohon Terverifikasi</label>
              <input type="text" class="input" value="${escapeHtml(sel.applicant.name)} (${maskNik(sel.applicant.nik)})" readonly />
            </div>
          </div>

          <div class="form-group">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label class="form-label" style="margin:0;">Isi Paragraf Surat</label>
              <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.resyncDraftTemplate('${sel.id}')">
                <span class="material-symbols-outlined">sync</span> Sinkronisasi Data Pemohon
              </button>
            </div>
            <textarea id="draft-body" class="textarea" style="min-height:140px;">${escapeHtml(bodyText)}</textarea>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
            <button class="btn btn-soft" onclick="SIDESA_STAFF.previewDraft('${sel.id}')">
              <span class="material-symbols-outlined">preview</span> Pratinjau Format Surat
            </button>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-secondary" onclick="SIDESA_STAFF.saveDraft('${sel.id}', false)">Simpan Draft</button>
              <button class="btn btn-primary" onclick="SIDESA_STAFF.saveDraft('${sel.id}', true)">
                <span class="material-symbols-outlined">send</span> Teruskan ke Kepala Desa
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function selectDraftReq(id) {
    staffState.selectedDraftReqId = id;
    renderCurrentTab();
  }

  function resyncDraftTemplate(reqId) {
    const r = state.requests.find(x => x.id === reqId);
    const lt = r ? state.letterTypes.find(t => t.id === r.letterTypeId) : null;
    if (r && lt) {
      document.getElementById('draft-body').value = interpolateTemplate(lt.templateBody, r);
      showToast('Isi draft disinkronkan ulang dari data permohonan.', 'info');
    }
  }

  function previewDraft(reqId) {
    const r = state.requests.find(x => x.id === reqId);
    if (!r) return;
    const mockLetter = {
      letterNumber: document.getElementById('draft-number').value.trim() || 'DRAFT/AUTO-NOMOR/2026',
      letterTypeName: r.letterTypeName,
      applicantName: r.applicant.name,
      applicantNikMasked: maskNik(r.applicant.nik),
      contentBody: document.getElementById('draft-body').value.trim(),
      status: 'Draft Surat'
    };
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;">Pratinjau Draft Surat</h3>
        <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Tutup</button>
      </div>
      ${buildOfficialLetterHtml(mockLetter, r, state.villageConfig)}
    `, true);
  }

  async function saveDraft(reqId, submitForApproval) {
    const letterNumber = document.getElementById('draft-number').value.trim();
    const contentBody = document.getElementById('draft-body').value.trim();
    if (!contentBody) return showToast('Isi surat tidak boleh kosong.', 'error');
    try {
      if (state.serverOnline) {
        await api('/api/letters/draft', {
          method: 'POST',
          body: JSON.stringify({ requestId: reqId, letterNumber, contentBody, submitForApproval })
        });
      } else {
        const db = getLocalDb();
        const reqObj = db.requests.find(r => r.id === reqId);
        const now = new Date().toISOString();
        const newStatus = submitForApproval ? 'Menunggu Persetujuan' : 'Draft Surat';
        const lNum = letterNumber || `470/${String(db.villageConfig.nextSequence++).padStart(3, '0')}/DS-SKM/XI/2026`;
        let ltr = db.letters.find(l => l.requestId === reqId);
        if (!ltr) {
          ltr = {
            id: 'ltr-' + Date.now(), requestId: reqId, registrationNumber: reqObj.registrationNumber,
            letterNumber: lNum, verificationCode: '', letterTypeName: reqObj.letterTypeName,
            applicantName: reqObj.applicant.name, applicantNikMasked: maskNik(reqObj.applicant.nik),
            contentBody, version: 1, status: newStatus, createdBy: state.currentUser.name
          };
          db.letters.unshift(ltr);
        } else {
          ltr.contentBody = contentBody;
          ltr.status = newStatus;
          ltr.version += 1;
        }
        reqObj.status = newStatus;
        reqObj.updatedAt = now;
        reqObj.histories.push({ oldStatus: 'Terverifikasi', newStatus, changedBy: state.currentUser.name, role: 'operator', notes: `Draft ${lNum}`, createdAt: now });
        saveLocalDb(db);
      }
      await bootstrap();
      renderWorkspaceShell();
      showToast(submitForApproval ? 'Draft diteruskan ke Kepala Desa untuk persetujuan.' : 'Draft surat disimpan.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // 4. KEPALA DESA APPROVAL QUEUE
  function renderApprovalQueue(out) {
    setPageHeader('Persetujuan Surat Kepala Desa', 'Periksa draft surat bernomor resmi, lalu setujui untuk penerbitan atau tolak dengan alasan.');
    const queue = state.letters.filter(l => l.status === 'Menunggu Persetujuan');
    if (!queue.length) {
      out.innerHTML = `<div class="card" style="text-align:center;padding:36px;color:var(--text-muted);">Seluruh draft surat telah diproses. Tidak ada yang menunggu persetujuan Kepala Desa.</div>`;
      return;
    }
    if (!queue.some(l => l.id === staffState.selectedApproveLetterId)) {
      staffState.selectedApproveLetterId = queue[0].id;
    }
    const selLtr = queue.find(l => l.id === staffState.selectedApproveLetterId);
    const reqObj = state.requests.find(r => r.id === selLtr.requestId);

    out.innerHTML = `
      <div class="split-pane">
        <div>
          <h4 style="margin:0 0 10px;">Menunggu Persetujuan (${queue.length})</h4>
          ${queue.map(l => `
            <div class="queue-item ${l.id === selLtr.id ? 'active' : ''}" onclick="SIDESA_STAFF.selectApproveLetter('${l.id}')">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:var(--primary);font-size:0.86rem;">${escapeHtml(l.letterNumber)}</strong>
                ${statusBadge(l.status)}
              </div>
              <div style="font-weight:700;margin-top:4px;">${escapeHtml(l.applicantName)}</div>
              <div style="font-size:0.8rem;color:var(--text-subtle);">${escapeHtml(l.letterTypeName)}</div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div style="margin-bottom:18px;">
            ${buildOfficialLetterHtml(selLtr, reqObj, state.villageConfig)}
          </div>
          <div class="form-group">
            <label class="form-label" for="approve-notes">Catatan Keputusan / Alasan Penolakan</label>
            <textarea id="approve-notes" class="textarea" placeholder="Opsional untuk persetujuan; wajib diisi jika menolak draft surat."></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-danger" onclick="SIDESA_STAFF.submitApproval('${selLtr.id}','reject')">
              <span class="material-symbols-outlined">close</span> Tolak Draft
            </button>
            <button class="btn btn-primary" onclick="SIDESA_STAFF.submitApproval('${selLtr.id}','approve')">
              <span class="material-symbols-outlined">verified</span> Setujui &amp; Terbitkan Surat
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function selectApproveLetter(id) {
    staffState.selectedApproveLetterId = id;
    renderCurrentTab();
  }

  async function submitApproval(letterId, decision) {
    const notes = document.getElementById('approve-notes').value.trim();
    if (decision === 'reject' && !notes) {
      return showToast('Alasan penolakan wajib diisi.', 'error');
    }
    try {
      if (state.serverOnline) {
        await api('/api/letters/approve', { method: 'POST', body: JSON.stringify({ letterId, decision, notes }) });
      } else {
        const db = getLocalDb();
        const ltr = db.letters.find(l => l.id === letterId);
        const reqObj = db.requests.find(r => r.id === ltr.requestId);
        const now = new Date().toISOString();
        if (decision === 'approve') {
          ltr.status = 'Selesai';
          ltr.approverName = state.currentUser.name;
          ltr.issuedAt = now;
          ltr.verificationCode = `VER-SIDESA-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
          if (reqObj) reqObj.status = 'Selesai';
        } else {
          ltr.status = 'Ditolak';
          if (reqObj) { reqObj.status = 'Ditolak'; reqObj.verificationNotes = notes; }
        }
        saveLocalDb(db);
      }
      await bootstrap();
      renderWorkspaceShell();
      showToast(decision === 'approve' ? 'Surat disetujui, diterbitkan, dan disimpan ke Arsip Digital.' : 'Draft surat ditolak.', decision === 'approve' ? 'success' : 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // 5. DIGITAL ARCHIVE
  function renderArchive(out) {
    setPageHeader('Arsip Digital Surat Resmi', 'Penelusuran dokumen resmi yang telah diterbitkan dan disahkan Kepala Desa.');
    const q = staffState.archiveQuery.trim().toLowerCase();
    const list = state.letters.filter(l => {
      if (l.status !== 'Selesai') return false;
      return !q ||
        (l.letterNumber || '').toLowerCase().includes(q) ||
        (l.applicantName || '').toLowerCase().includes(q) ||
        (l.letterTypeName || '').toLowerCase().includes(q) ||
        (l.verificationCode || '').toLowerCase().includes(q);
    });

    out.innerHTML = `
      <div class="card" style="margin-bottom:18px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <input type="search" id="arch-search" class="input" style="max-width:380px;" placeholder="Cari nomor surat, nama pemohon, jenis surat, atau kode QR..." value="${escapeHtml(staffState.archiveQuery)}" />
        <span class="badge badge-teal">Total Arsip Terbit: ${list.length} Dokumen</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nomor Surat</th>
              <th>Jenis Surat</th>
              <th>Pemohon</th>
              <th>Disetujui Oleh</th>
              <th>Tanggal Terbit</th>
              <th>Kode Verifikasi</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map(l => `
              <tr>
                <td><strong>${escapeHtml(l.letterNumber)}</strong></td>
                <td>${escapeHtml(l.letterTypeName)}</td>
                <td>${escapeHtml(l.applicantName)}<br/><span style="font-size:0.78rem;color:var(--text-subtle);">${escapeHtml(l.applicantNikMasked)}</span></td>
                <td>${escapeHtml(l.approverName || '-')}</td>
                <td>${formatDate(l.issuedAt)}</td>
                <td><code>${escapeHtml(l.verificationCode)}</code></td>
                <td>
                  <button class="btn btn-primary btn-sm" onclick="SIDESA_STAFF.openArchiveLetter('${l.id}')">Lihat / PDF</button>
                </td>
              </tr>
            `).join('') : `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">Belum ada arsip yang cocok.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('arch-search').addEventListener('input', (e) => {
      staffState.archiveQuery = e.target.value;
      renderArchive(out);
    });
  }

  function openArchiveLetter(letterId) {
    const ltr = state.letters.find(l => l.id === letterId);
    const reqObj = ltr ? state.requests.find(r => r.id === ltr.requestId) : null;
    if (ltr) openLetterModal(ltr, reqObj);
  }

  // 6. RESIDENT MANAGEMENT
  function renderResidents(out) {
    setPageHeader('Manajemen Data Kependudukan', 'Kelola data penduduk, validasi penautan akun warga dengan NIK, serta simulasi sinkronisasi SIAK.');
    const q = staffState.residentQuery.trim().toLowerCase();
    const dusuns = ['Semua', ...new Set(state.residents.map(r => r.dusun).filter(Boolean))];
    const filtered = state.residents.filter(r => {
      const mQ = !q || r.nik.includes(q) || r.name.toLowerCase().includes(q) || (r.address || '').toLowerCase().includes(q);
      const mD = staffState.residentDusun === 'Semua' || r.dusun === staffState.residentDusun;
      return mQ && mD;
    });

    out.innerHTML = `
      <div class="card" style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;flex:1;">
          <input type="search" id="res-search" class="input" style="max-width:280px;" placeholder="Cari NIK atau nama penduduk..." value="${escapeHtml(staffState.residentQuery)}" />
          <select id="res-dusun" class="select" style="max-width:190px;">
            ${dusuns.map(d => `<option value="${escapeHtml(d)}" ${d === staffState.residentDusun ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-soft btn-sm" onclick="SIDESA_STAFF.syncSiakSim()">
            <span class="material-symbols-outlined">sync</span> Sinkronisasi SIAK (Simulasi)
          </button>
          <button class="btn btn-primary btn-sm" onclick="SIDESA_STAFF.openResidentModal()">
            <span class="material-symbols-outlined">person_add</span> Tambah Penduduk
          </button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>NIK</th>
              <th>Nama Lengkap</th>
              <th>Alamat / Dusun</th>
              <th>Status Tautan Akun</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(r => `
              <tr>
                <td><code>${escapeHtml(r.nik)}</code></td>
                <td><strong>${escapeHtml(r.name)}</strong><br/><span style="font-size:0.78rem;color:var(--text-subtle);">${escapeHtml(r.birthPlace)}, ${escapeHtml(r.birthDate)}</span></td>
                <td>${escapeHtml(r.address)}<br/><span style="font-size:0.78rem;color:var(--text-subtle);">${escapeHtml(r.dusun || '')}</span></td>
                <td>${r.linkStatus === 'Terverifikasi' ? `<span class="badge badge-success">Terverifikasi</span>` : `<span class="badge badge-neutral">Belum Tertaut</span>`}</td>
                <td>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.openResidentModal('${r.id}')">Edit</button>
                    <button class="btn btn-soft btn-sm" onclick="SIDESA_STAFF.openLinkNikModal('${r.id}')">Tautkan Akun</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('res-search').addEventListener('input', (e) => { staffState.residentQuery = e.target.value; renderResidents(out); });
    document.getElementById('res-dusun').addEventListener('change', (e) => { staffState.residentDusun = e.target.value; renderResidents(out); });
  }

  function openResidentModal(resId = null) {
    const r = resId ? state.residents.find(x => x.id === resId) : {};
    openModal(`
      <h3 style="margin-top:0;">${resId ? 'Edit Data Penduduk' : 'Tambah Data Penduduk Baru'}</h3>
      <form id="res-form">
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">NIK (16 Digit) *</label><input id="rf-nik" class="input" maxlength="16" value="${escapeHtml(r.nik || '')}" required /></div>
          <div class="form-group"><label class="form-label">Nomor KK</label><input id="rf-kk" class="input" maxlength="16" value="${escapeHtml(r.kk || '')}" /></div>
          <div class="form-group"><label class="form-label">Nama Lengkap *</label><input id="rf-name" class="input" value="${escapeHtml(r.name || '')}" required /></div>
          <div class="form-group"><label class="form-label">No. Telepon</label><input id="rf-phone" class="input" value="${escapeHtml(r.phone || '')}" /></div>
          <div class="form-group"><label class="form-label">Tempat Lahir</label><input id="rf-bp" class="input" value="${escapeHtml(r.birthPlace || '')}" /></div>
          <div class="form-group"><label class="form-label">Tanggal Lahir</label><input type="date" id="rf-bd" class="input" value="${escapeHtml(r.birthDate || '')}" /></div>
          <div class="form-group"><label class="form-label">Dusun</label><input id="rf-dusun" class="input" value="${escapeHtml(r.dusun || '')}" /></div>
          <div class="form-group"><label class="form-label">Pekerjaan</label><input id="rf-occ" class="input" value="${escapeHtml(r.occupation || '')}" /></div>
        </div>
        <div class="form-group"><label class="form-label">Alamat Lengkap</label><textarea id="rf-addr" class="textarea">${escapeHtml(r.address || '')}</textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="SIDESA_APP.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Data</button>
        </div>
      </form>
    `);
    document.getElementById('res-form').onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        id: resId,
        nik: document.getElementById('rf-nik').value.trim(),
        kk: document.getElementById('rf-kk').value.trim(),
        name: document.getElementById('rf-name').value.trim(),
        phone: document.getElementById('rf-phone').value.trim(),
        birthPlace: document.getElementById('rf-bp').value.trim(),
        birthDate: document.getElementById('rf-bd').value.trim(),
        dusun: document.getElementById('rf-dusun').value.trim(),
        occupation: document.getElementById('rf-occ').value.trim(),
        address: document.getElementById('rf-addr').value.trim()
      };
      try {
        if (state.serverOnline) {
          await api('/api/residents', { method: resId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
        } else {
          const db = getLocalDb();
          if (resId) Object.assign(db.residents.find(x => x.id === resId), payload);
          else db.residents.unshift({ ...payload, id: 'res-' + Date.now(), linkStatus: 'Belum Tertaut' });
          saveLocalDb(db);
        }
        closeModal();
        await bootstrap();
        renderWorkspaceShell();
        showToast('Data penduduk berhasil disimpan.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  function openLinkNikModal(resId) {
    const r = state.residents.find(x => x.id === resId);
    if (!r) return;
    openModal(`
      <h3 style="margin-top:0;">Penautan Akun Warga &mdash; ${escapeHtml(r.name)}</h3>
      <p style="font-size:0.88rem;color:var(--text-muted);">NIK: <code>${escapeHtml(r.nik)}</code> &bull; Status: <strong>${escapeHtml(r.linkStatus)}</strong></p>
      <div class="form-group">
        <label class="form-label">Email Akun Warga yang Akan Ditautkan</label>
        <input type="email" id="link-user-email" class="input" placeholder="contoh: budi@warga.id" />
      </div>
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        ${r.userId ? `<button class="btn btn-danger btn-sm" onclick="SIDESA_STAFF.submitLinkNik('${r.id}', true)">Putus Tautan</button>` : '<span></span>'}
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" onclick="SIDESA_APP.closeModal()">Batal</button>
          <button class="btn btn-primary btn-sm" onclick="SIDESA_STAFF.submitLinkNik('${r.id}', false)">Verifikasi &amp; Tautkan</button>
        </div>
      </div>
    `);
  }

  async function submitLinkNik(resId, unlink) {
    const r = state.residents.find(x => x.id === resId);
    const email = document.getElementById('link-user-email').value.trim();
    if (!unlink && !email) return showToast('Masukkan email akun warga.', 'error');
    try {
      if (state.serverOnline) {
        await api('/api/residents', {
          method: 'PUT',
          body: JSON.stringify({ id: resId, nik: r.nik, unlinkAccount: unlink, linkUserEmail: unlink ? '' : email })
        });
      }
      closeModal();
      await bootstrap();
      renderWorkspaceShell();
      showToast(unlink ? 'Tautan akun diputus.' : 'Akun warga berhasil ditautkan dengan NIK.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function syncSiakSim() {
    try {
      if (state.serverOnline) {
        const res = await api('/api/residents/sync-siak', { method: 'POST' });
        showToast(res.note, 'info');
      } else {
        showToast('Simulasi sinkronisasi SIAK lokal selesai (membutuhkan API SIAK Kemendagri resmi untuk produksi).', 'info');
      }
      await bootstrap();
      renderWorkspaceShell();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // 7. LETTER TYPES & TEMPLATES
  function renderTemplates(out) {
    setPageHeader('Kelola Jenis & Template Surat', 'Atur kategori, kode klasifikasi penomoran, persyaratan, dan redaksi template surat desa.');
    out.innerHTML = `
      <div style="margin-bottom:16px;display:flex;justify-content:flex-end;">
        <button class="btn btn-primary btn-sm" onclick="SIDESA_STAFF.openTemplateModal()">
          <span class="material-symbols-outlined">add</span> Tambah Jenis Surat
        </button>
      </div>
      <div style="display:grid;gap:14px;">
        ${state.letterTypes.map(lt => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <span class="badge badge-teal">Kode ${escapeHtml(lt.code)}</span>
                  <span class="badge badge-neutral">${escapeHtml(lt.category)}</span>
                  ${lt.isActive ? `<span class="badge badge-success">Aktif</span>` : `<span class="badge badge-danger">Nonaktif</span>`}
                </div>
                <h3 style="margin:6px 0 4px;">${escapeHtml(lt.name)}</h3>
                <p style="margin:0;color:var(--text-muted);font-size:0.86rem;">${escapeHtml(lt.templateBody)}</p>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.openTemplateModal('${lt.id}')">Edit Template</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function openTemplateModal(ltId = null) {
    const lt = ltId ? state.letterTypes.find(x => x.id === ltId) : { isActive: true, requirements: ['Foto/Scan KTP', 'Foto/Scan KK'] };
    openModal(`
      <h3 style="margin-top:0;">${ltId ? 'Edit Jenis & Template Surat' : 'Tambah Jenis Surat Baru'}</h3>
      <form id="lt-form">
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Kode Klasifikasi *</label><input id="lt-code" class="input" value="${escapeHtml(lt.code || '470')}" required /></div>
          <div class="form-group"><label class="form-label">Kategori *</label><input id="lt-cat" class="input" value="${escapeHtml(lt.category || 'Kependudukan')}" required /></div>
        </div>
        <div class="form-group"><label class="form-label">Nama Jenis Surat *</label><input id="lt-name" class="input" value="${escapeHtml(lt.name || '')}" required /></div>
        <div class="form-group"><label class="form-label">Deskripsi Singkat</label><input id="lt-desc" class="input" value="${escapeHtml(lt.description || '')}" /></div>
        <div class="form-group"><label class="form-label">Persyaratan (pisahkan dengan koma)</label><input id="lt-reqs" class="input" value="${escapeHtml((lt.requirements || []).join(', '))}" /></div>
        <div class="form-group"><label class="form-label">Template Redaksi Surat</label><textarea id="lt-body" class="textarea" required>${escapeHtml(lt.templateBody || '')}</textarea></div>
        <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;"><input type="checkbox" id="lt-active" ${lt.isActive !== false ? 'checked' : ''} /> Aktifkan di Katalog Warga</label>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="SIDESA_APP.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    `);
    document.getElementById('lt-form').onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        id: ltId,
        code: document.getElementById('lt-code').value.trim(),
        category: document.getElementById('lt-cat').value.trim(),
        name: document.getElementById('lt-name').value.trim(),
        description: document.getElementById('lt-desc').value.trim(),
        requirements: document.getElementById('lt-reqs').value.split(',').map(s => s.trim()).filter(Boolean),
        templateBody: document.getElementById('lt-body').value.trim(),
        isActive: document.getElementById('lt-active').checked
      };
      try {
        if (state.serverOnline) {
          await api('/api/letter-types', { method: ltId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
        }
        closeModal();
        await bootstrap();
        renderWorkspaceShell();
        showToast('Jenis surat disimpan.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // 8. SUPER ADMIN: USERS & VILLAGE CONFIG
  function renderAdminConfig(out) {
    setPageHeader('Manajemen Akun, Role & Konfigurasi Desa', 'Kelola hak akses pengguna (RBAC), status akun, dan format penomoran surat desa.');
    const cfg = state.villageConfig || {};
    out.innerHTML = `
      <div class="card" style="margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;">Daftar Pengguna Sistem</h3>
          <button class="btn btn-primary btn-sm" onclick="SIDESA_STAFF.openNewUserModal()">
            <span class="material-symbols-outlined">person_add</span> Tambah Akun Petugas/Warga
          </button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.map(u => `
                <tr>
                  <td><strong>${escapeHtml(u.name)}</strong></td>
                  <td>${escapeHtml(u.email)}</td>
                  <td>
                    <select class="select" style="padding:5px 8px;width:auto;" onchange="SIDESA_STAFF.updateUser('${u.id}', { role: this.value })">
                      <option value="warga" ${u.role === 'warga' ? 'selected' : ''}>Masyarakat</option>
                      <option value="operator" ${u.role === 'operator' ? 'selected' : ''}>Operator Desa</option>
                      <option value="kepala_desa" ${u.role === 'kepala_desa' ? 'selected' : ''}>Kepala Desa</option>
                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Super Admin</option>
                    </select>
                  </td>
                  <td>${u.status === 'active' ? `<span class="badge badge-success">Aktif</span>` : `<span class="badge badge-danger">Nonaktif</span>`}</td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="SIDESA_STAFF.updateUser('${u.id}', { status: '${u.status === 'active' ? 'inactive' : 'active'}' })">
                      ${u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0;">Konfigurasi Identitas Desa &amp; Penomoran Surat</h3>
        <form id="cfg-form">
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Nama Desa</label><input id="cfg-vname" class="input" value="${escapeHtml(cfg.villageName || '')}" /></div>
            <div class="form-group"><label class="form-label">Kecamatan</label><input id="cfg-dist" class="input" value="${escapeHtml(cfg.districtName || '')}" /></div>
            <div class="form-group"><label class="form-label">Kabupaten / Kota</label><input id="cfg-reg" class="input" value="${escapeHtml(cfg.regencyName || '')}" /></div>
            <div class="form-group"><label class="form-label">Nama Kepala Desa</label><input id="cfg-head" class="input" value="${escapeHtml(cfg.headOfVillageName || '')}" /></div>
            <div class="form-group"><label class="form-label">NIP Kepala Desa</label><input id="cfg-nip" class="input" value="${escapeHtml(cfg.headOfVillageNip || '')}" /></div>
            <div class="form-group"><label class="form-label">Format Nomor Surat</label><input id="cfg-fmt" class="input" value="${escapeHtml(cfg.letterNumberFormat || '')}" /></div>
          </div>
          <div class="form-group"><label class="form-label">Alamat Kantor Desa</label><input id="cfg-addr" class="input" value="${escapeHtml(cfg.officeAddress || '')}" /></div>
          <button type="submit" class="btn btn-primary">Simpan Konfigurasi</button>
        </form>
      </div>
    `;

    document.getElementById('cfg-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        if (state.serverOnline) {
          await api('/api/config', {
            method: 'PUT',
            body: JSON.stringify({
              villageName: document.getElementById('cfg-vname').value,
              districtName: document.getElementById('cfg-dist').value,
              regencyName: document.getElementById('cfg-reg').value,
              headOfVillageName: document.getElementById('cfg-head').value,
              headOfVillageNip: document.getElementById('cfg-nip').value,
              letterNumberFormat: document.getElementById('cfg-fmt').value,
              officeAddress: document.getElementById('cfg-addr').value
            })
          });
        }
        await bootstrap();
        renderWorkspaceShell();
        showToast('Konfigurasi desa diperbarui.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  async function updateUser(id, patch) {
    try {
      if (state.serverOnline) {
        await api('/api/users', { method: 'PUT', body: JSON.stringify({ id, ...patch }) });
      }
      await bootstrap();
      renderWorkspaceShell();
      showToast('Data pengguna diperbarui.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function openNewUserModal() {
    openModal(`
      <h3 style="margin-top:0;">Tambah Akun Pengguna</h3>
      <form id="nu-form">
        <div class="form-group"><label class="form-label">Nama Lengkap</label><input id="nu-name" class="input" required /></div>
        <div class="form-group"><label class="form-label">Email</label><input type="email" id="nu-email" class="input" required /></div>
        <div class="form-group"><label class="form-label">No. Telepon</label><input id="nu-phone" class="input" /></div>
        <div class="form-group"><label class="form-label">Role</label>
          <select id="nu-role" class="select">
            <option value="operator">Operator Desa</option>
            <option value="kepala_desa">Kepala Desa</option>
            <option value="warga">Masyarakat</option>
            <option value="admin">Super Admin</option>
          </select>
        </div>
        <div class="form-group"><label class="form-label">Password Awal</label><input type="password" id="nu-pw" class="input" value="sidesa123" required /></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="SIDESA_APP.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Buat Akun</button>
        </div>
      </form>
    `);
    document.getElementById('nu-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        if (state.serverOnline) {
          await api('/api/users', {
            method: 'POST',
            body: JSON.stringify({
              name: document.getElementById('nu-name').value,
              email: document.getElementById('nu-email').value,
              phone: document.getElementById('nu-phone').value,
              role: document.getElementById('nu-role').value,
              password: document.getElementById('nu-pw').value
            })
          });
        }
        closeModal();
        await bootstrap();
        renderWorkspaceShell();
        showToast('Akun baru berhasil dibuat.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // 9. AUDIT LOGS
  function renderAuditLogs(out) {
    setPageHeader('Audit Log Aktivitas Pengguna', 'Rekam jejak autentikasi, verifikasi, pembuatan draft, persetujuan, dan perubahan sistem.');
    out.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Pengguna</th>
              <th>Role</th>
              <th>Aksi</th>
              <th>Entitas</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${state.activityLogs.length ? state.activityLogs.map(l => `
              <tr>
                <td style="white-space:nowrap;">${formatDate(l.createdAt)}</td>
                <td><strong>${escapeHtml(l.userName)}</strong></td>
                <td><span class="badge badge-neutral">${escapeHtml(ROLE_LABELS[l.role] || l.role)}</span></td>
                <td><code>${escapeHtml(l.action)}</code></td>
                <td>${escapeHtml(l.entityId)}</td>
                <td>${escapeHtml(l.detail)}</td>
              </tr>
            `).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">Belum ada catatan audit log.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  async function demoLogin(email) {
    await global.SIDESA_APP.performLogin(email, 'sidesa123', false);
    renderWorkspaceShell();
  }

  async function logout() {
    await global.SIDESA_APP.logout();
    renderWorkspaceShell();
  }

  async function openNotifications() {
    const items = state.notifications || [];
    openModal(`
      <h3 style="margin-top:0;">Notifikasi Petugas</h3>
      <div style="display:grid;gap:8px;max-height:320px;overflow-y:auto;">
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
      renderWorkspaceShell();
    }
  }

  async function initStaffPortal() {
    if (!document.getElementById('staff-workspace')) return;
    await bootstrap();
    renderWorkspaceShell();

    const form = document.getElementById('staff-login-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        await global.SIDESA_APP.performLogin(
          document.getElementById('staff-email').value,
          document.getElementById('staff-pass').value,
          false
        );
        renderWorkspaceShell();
      };
    }
  }

  global.SIDESA_STAFF = {
    switchTab,
    applyReportFilter,
    exportCsv,
    selectVerifyReq,
    previewAttachment,
    submitVerifyDecision,
    selectDraftReq,
    resyncDraftTemplate,
    previewDraft,
    saveDraft,
    selectApproveLetter,
    submitApproval,
    openArchiveLetter,
    openResidentModal,
    openLinkNikModal,
    submitLinkNik,
    syncSiakSim,
    openTemplateModal,
    updateUser,
    openNewUserModal,
    demoLogin,
    logout,
    openNotifications
  };

  document.addEventListener('DOMContentLoaded', initStaffPortal);
})(window);
