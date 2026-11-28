const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8080);
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORAGE_DIR = path.join(ROOT_DIR, 'storage', 'uploads');
const DB_PATH = path.join(DATA_DIR, 'sidesa-db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(STORAGE_DIR, { recursive: true });

function hashPassword(password, salt = '') {
  if (!salt) salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('hex');
  return `pbkdf2$${salt}$${hashHex}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  return hashPassword(password, parts[1]) === stored;
}

function newToken() {
  return crypto.randomBytes(24).toString('hex');
}

function maskNik(nik) {
  if (!nik || nik.length < 8) return '••••••••';
  return nik.slice(0, 4) + '••••••••' + nik.slice(-4);
}

function romanMonth(m) {
  return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][m] || 'XI';
}

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error('Database belum tersedia. Jalankan server.ps1 atau buat data/sidesa-db.json terlebih dahulu.');
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function saveDb(db) {
  db.lastUpdated = new Date().toISOString();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}

function addAudit(db, user, action, entityType, entityId, detail) {
  db.activityLogs = db.activityLogs || [];
  db.activityLogs.unshift({
    id: 'log-' + crypto.randomBytes(4).toString('hex'),
    userId: user.id,
    userName: user.name,
    role: user.role,
    action,
    entityType,
    entityId,
    detail,
    createdAt: new Date().toISOString()
  });
  db.activityLogs = db.activityLogs.slice(0, 200);
}

function addNotification(db, userId, message) {
  if (!userId) return;
  db.notifications = db.notifications || [];
  db.notifications.unshift({
    id: 'ntf-' + crypto.randomBytes(4).toString('hex'),
    userId,
    message,
    isRead: false,
    createdAt: new Date().toISOString()
  });
  db.notifications = db.notifications.slice(0, 150);
}

function notifyRole(db, role, message) {
  (db.users || []).filter(u => u.role === role && u.status === 'active').forEach(u => addNotification(db, u.id, message));
}

function getAuthUser(db, req, query) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : (query.get('token') || '').trim();
  if (!token) return null;
  const session = (db.sessions || []).find(s => s.token === token);
  if (!session) return null;
  return (db.users || []).find(u => u.id === session.userId && u.status === 'active') || null;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error('Payload terlalu besar'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendErr(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

function saveAttachments(rawAtts = []) {
  const allowed = ['.jpg', '.jpeg', '.png', '.pdf', '.webp', '.svg'];
  return rawAtts.filter(a => a && a.fileName).map(a => {
    const ext = path.extname(a.fileName).toLowerCase();
    if (!allowed.includes(ext)) throw new Error(`Format file '${a.fileName}' tidak diizinkan.`);
    let storedName = '';
    let size = Number(a.size || 0);
    if (a.dataUrl && a.dataUrl.includes(',')) {
      const buf = Buffer.from(a.dataUrl.split(',')[1], 'base64');
      if (buf.length > 2621440) throw new Error(`Ukuran file '${a.fileName}' melebihi 2,5 MB.`);
      size = buf.length;
      storedName = crypto.randomBytes(6).toString('hex') + ext;
      fs.writeFileSync(path.join(STORAGE_DIR, storedName), buf);
    }
    return {
      id: 'att-' + crypto.randomBytes(4).toString('hex'),
      label: a.label || 'Dokumen Pendukung',
      fileName: a.fileName,
      mimeType: a.mimeType || 'application/octet-stream',
      size,
      storedName,
      checked: false
    };
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
};

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = urlObj.pathname;
    const method = req.method.toUpperCase();

    if (pathname.startsWith('/api/')) {
      const db = loadDb();
      const user = getAuthUser(db, req, urlObj.searchParams);

      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { ok: true, engine: 'node', version: '1.0.0' });
      }

      if (pathname === '/api/bootstrap' && method === 'GET') {
        const allReqs = db.requests || [];
        const allLetters = db.letters || [];
        const stats = {
          totalRequests: allReqs.length,
          completedLetters: allLetters.filter(l => l.status === 'Selesai').length,
          inProgress: allReqs.filter(r => ['Diajukan', 'Dalam Verifikasi', 'Perlu Perbaikan', 'Terverifikasi', 'Draft Surat', 'Menunggu Persetujuan'].includes(r.status)).length,
          rejected: allReqs.filter(r => r.status === 'Ditolak').length,
          activeLetterTypes: (db.letterTypes || []).filter(t => t.isActive).length
        };
        const payload = {
          ok: true,
          villageConfig: db.villageConfig,
          letterTypes: db.letterTypes || [],
          stats,
          currentUser: sanitizeUser(user),
          requests: [],
          letters: [],
          residents: [],
          users: [],
          notifications: [],
          activityLogs: []
        };
        if (user) {
          payload.notifications = (db.notifications || []).filter(n => n.userId === user.id);
          if (user.role === 'warga') {
            payload.requests = allReqs.filter(r => r.userId === user.id);
            const ids = new Set(payload.requests.map(r => r.id));
            payload.letters = allLetters.filter(l => ids.has(l.requestId) && l.status === 'Selesai');
            payload.residents = user.residentId ? (db.residents || []).filter(r => r.id === user.residentId) : [];
          } else if (user.role === 'operator') {
            payload.requests = allReqs;
            payload.letters = allLetters;
            payload.residents = db.residents || [];
            payload.users = (db.users || []).filter(u => u.role === 'warga').map(sanitizeUser);
            payload.activityLogs = (db.activityLogs || []).slice(0, 40);
          } else if (user.role === 'kepala_desa') {
            payload.requests = allReqs;
            payload.letters = allLetters;
            payload.activityLogs = (db.activityLogs || []).slice(0, 40);
          } else if (user.role === 'admin') {
            payload.requests = allReqs;
            payload.letters = allLetters;
            payload.residents = db.residents || [];
            payload.users = (db.users || []).map(sanitizeUser);
            payload.activityLogs = db.activityLogs || [];
          }
        }
        return sendJson(res, 200, payload);
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJson(req);
        const found = (db.users || []).find(u => u.email.toLowerCase() === String(body.email || '').trim().toLowerCase());
        if (!found || !verifyPassword(String(body.password || ''), found.passwordHash)) {
          return sendErr(res, 401, 'Email atau kata sandi salah.');
        }
        if (found.status !== 'active') return sendErr(res, 403, 'Akun dinonaktifkan.');
        const token = newToken();
        db.sessions = (db.sessions || []).slice(-99);
        db.sessions.push({ token, userId: found.id, createdAt: new Date().toISOString() });
        addAudit(db, found, 'LOGIN', 'users', found.id, 'Masuk ke sistem SIDESA');
        saveDb(db);
        return sendJson(res, 200, { ok: true, token, user: sanitizeUser(found) });
      }

      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readJson(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        if (!name || !email || password.length < 6) return sendErr(res, 400, 'Nama, email, dan kata sandi (min 6 karakter) wajib diisi.');
        if ((db.users || []).some(u => u.email.toLowerCase() === email)) return sendErr(res, 409, 'Email sudah terdaftar.');
        const nik = String(body.nik || '').trim();
        const matchedRes = nik ? (db.residents || []).find(r => r.nik === nik) : null;
        const uid = 'usr-' + crypto.randomBytes(4).toString('hex');
        const newUser = {
          id: uid, name, email, phone: String(body.phone || '').trim(), role: 'warga', status: 'active',
          residentId: matchedRes ? matchedRes.id : null, nikVerified: Boolean(matchedRes),
          passwordHash: hashPassword(password), createdAt: new Date().toISOString()
        };
        if (matchedRes) { matchedRes.userId = uid; matchedRes.linkStatus = 'Terverifikasi'; }
        db.users.push(newUser);
        const token = newToken();
        db.sessions.push({ token, userId: uid, createdAt: new Date().toISOString() });
        addAudit(db, newUser, 'REGISTER', 'users', uid, 'Registrasi akun masyarakat baru');
        saveDb(db);
        return sendJson(res, 201, { ok: true, token, user: sanitizeUser(newUser) });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        if (user) {
          const auth = req.headers.authorization || '';
          const tok = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
          db.sessions = (db.sessions || []).filter(s => s.token !== tok);
          addAudit(db, user, 'LOGOUT', 'users', user.id, 'Keluar dari sistem');
          saveDb(db);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/track' && method === 'GET') {
        const reg = String(urlObj.searchParams.get('reg') || '').trim().toUpperCase();
        const found = (db.requests || []).find(r => r.registrationNumber.toUpperCase() === reg);
        if (!found) return sendErr(res, 404, `Permohonan '${reg}' tidak ditemukan.`);
        const ltr = (db.letters || []).find(l => l.requestId === found.id && l.status === 'Selesai');
        return sendJson(res, 200, {
          ok: true,
          result: {
            registrationNumber: found.registrationNumber,
            letterTypeName: found.letterTypeName,
            applicantName: found.applicant.name,
            applicantNikMasked: maskNik(found.applicant.nik),
            status: found.status,
            verificationNotes: ['Perlu Perbaikan', 'Ditolak'].includes(found.status) ? found.verificationNotes : '',
            histories: found.histories || [],
            createdAt: found.createdAt,
            updatedAt: found.updatedAt,
            letterNumber: ltr ? ltr.letterNumber : null,
            verificationCode: ltr ? ltr.verificationCode : null
          }
        });
      }

      if (pathname === '/api/verify' && method === 'GET') {
        const code = String(urlObj.searchParams.get('code') || '').trim().toUpperCase();
        const ltr = (db.letters || []).find(l =>
          (l.verificationCode && l.verificationCode.toUpperCase() === code) ||
          (l.letterNumber && l.letterNumber.toUpperCase() === code)
        );
        if (!ltr || ltr.status !== 'Selesai') {
          return sendJson(res, 200, { ok: true, valid: false, message: 'Dokumen tidak ditemukan atau belum resmi diterbitkan.' });
        }
        return sendJson(res, 200, {
          ok: true,
          valid: true,
          document: {
            letterNumber: ltr.letterNumber,
            verificationCode: ltr.verificationCode,
            letterTypeName: ltr.letterTypeName,
            applicantName: ltr.applicantName,
            applicantNikMasked: ltr.applicantNikMasked,
            approverName: ltr.approverName,
            issuedAt: ltr.issuedAt,
            villageName: db.villageConfig.villageName,
            status: ltr.status
          }
        });
      }

      if (!user) return sendErr(res, 401, 'Autentikasi diperlukan.');

      if (pathname === '/api/requests' && method === 'POST') {
        if (user.role !== 'warga') return sendErr(res, 403, 'Hanya warga yang dapat mengajukan permohonan.');
        const body = await readJson(req);
        const lt = (db.letterTypes || []).find(t => t.id === body.letterTypeId && t.isActive);
        if (!lt) return sendErr(res, 400, 'Jenis surat tidak valid.');
        const savedAtts = saveAttachments(body.attachments || []);
        if (!savedAtts.length) return sendErr(res, 400, 'Minimal 1 dokumen persyaratan wajib diunggah.');
        const nextNum = String((db.requests || []).length + 1).padStart(4, '0');
        const regNum = `REG-${new Date().getFullYear()}-${nextNum}`;
        const now = new Date().toISOString();
        const newReq = {
          id: 'req-' + crypto.randomBytes(4).toString('hex'),
          registrationNumber: regNum,
          userId: user.id,
          residentId: user.residentId || null,
          letterTypeId: lt.id,
          letterTypeName: lt.name,
          status: 'Diajukan',
          applicant: body.applicant,
          formData: body.formData || {},
          attachments: savedAtts,
          verificationNotes: '',
          messages: [],
          histories: [{ oldStatus: 'Draft', newStatus: 'Diajukan', changedBy: user.name, role: user.role, notes: 'Permohonan diajukan.', createdAt: now }],
          createdAt: now,
          updatedAt: now
        };
        db.requests.unshift(newReq);
        notifyRole(db, 'operator', `Permohonan baru ${regNum} (${lt.name}) masuk antrean.`);
        addAudit(db, user, 'SUBMIT_REQUEST', 'letter_requests', regNum, `Mengajukan ${lt.name}`);
        saveDb(db);
        return sendJson(res, 201, { ok: true, request: newReq });
      }

      if (pathname === '/api/requests/verify' && method === 'POST') {
        if (user.role !== 'operator') return sendErr(res, 403, 'Hanya Operator Desa.');
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');
        const oldStatus = target.status;
        target.status = body.decision;
        if (body.notes) target.verificationNotes = body.notes;
        target.updatedAt = new Date().toISOString();
        target.histories.push({ oldStatus, newStatus: body.decision, changedBy: user.name, role: user.role, notes: body.notes || body.decision, createdAt: target.updatedAt });
        addNotification(db, target.userId, `Status ${target.registrationNumber} menjadi ${body.decision}.`);
        addAudit(db, user, 'VERIFY_REQUEST', 'letter_requests', target.registrationNumber, `Verifikasi -> ${body.decision}`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, request: target });
      }

      if (pathname === '/api/letters/draft' && method === 'POST') {
        if (user.role !== 'operator') return sendErr(res, 403, 'Hanya Operator Desa.');
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');
        const lt = (db.letterTypes || []).find(t => t.id === target.letterTypeId);
        const now = new Date().toISOString();
        const newStatus = body.submitForApproval ? 'Menunggu Persetujuan' : 'Draft Surat';
        let ltr = (db.letters || []).find(l => l.requestId === target.id);
        if (!ltr) {
          const seq = String(db.villageConfig.nextSequence++).padStart(3, '0');
          const d = new Date();
          const lNum = (body.letterNumber || db.villageConfig.letterNumberFormat)
            .replace('{KODE}', lt ? lt.code : '470')
            .replace('{URUT}', seq)
            .replace('{BULAN_ROMAWI}', romanMonth(d.getMonth() + 1))
            .replace('{TAHUN}', String(d.getFullYear()));
          ltr = {
            id: 'ltr-' + crypto.randomBytes(4).toString('hex'),
            requestId: target.id, registrationNumber: target.registrationNumber,
            letterNumber: lNum, verificationCode: '', letterTypeName: target.letterTypeName,
            applicantName: target.applicant.name, applicantNikMasked: maskNik(target.applicant.nik),
            contentBody: body.contentBody, version: 1, status: newStatus, createdBy: user.name,
            approverId: null, approverName: null, approvalNotes: '', approvedAt: null, issuedAt: null
          };
          db.letters.unshift(ltr);
        } else {
          ltr.contentBody = body.contentBody;
          ltr.version += 1;
          ltr.status = newStatus;
        }
        target.status = newStatus;
        target.updatedAt = now;
        target.histories.push({ oldStatus: 'Terverifikasi', newStatus, changedBy: user.name, role: user.role, notes: `Draft ${ltr.letterNumber}`, createdAt: now });
        if (body.submitForApproval) notifyRole(db, 'kepala_desa', `Draft ${ltr.letterNumber} menunggu persetujuan.`);
        addAudit(db, user, 'SAVE_DRAFT', 'letters', ltr.letterNumber, newStatus);
        saveDb(db);
        return sendJson(res, 200, { ok: true, letter: ltr, request: target });
      }

      if (pathname === '/api/letters/approve' && method === 'POST') {
        if (user.role !== 'kepala_desa') return sendErr(res, 403, 'Hanya Kepala Desa yang berwenang.');
        const body = await readJson(req);
        const ltr = (db.letters || []).find(l => l.id === body.letterId);
        if (!ltr) return sendErr(res, 404, 'Draft tidak ditemukan.');
        const target = (db.requests || []).find(r => r.id === ltr.requestId);
        const now = new Date().toISOString();
        if (body.decision === 'approve') {
          ltr.status = 'Selesai';
          ltr.approverId = user.id;
          ltr.approverName = user.name;
          ltr.approvalNotes = body.notes || 'Disetujui.';
          ltr.approvedAt = now;
          ltr.issuedAt = now;
          ltr.verificationCode = `VER-SIDESA-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          if (target) {
            target.status = 'Selesai';
            target.updatedAt = now;
            target.histories.push({ oldStatus: 'Menunggu Persetujuan', newStatus: 'Selesai', changedBy: user.name, role: user.role, notes: `Surat ${ltr.letterNumber} diterbitkan.`, createdAt: now });
            addNotification(db, target.userId, `Surat ${ltr.letterNumber} selesai dan siap diunduh.`);
          }
          addAudit(db, user, 'APPROVE_LETTER', 'letters', ltr.letterNumber, 'Disetujui Kepala Desa');
        } else {
          ltr.status = 'Ditolak';
          ltr.approverId = user.id;
          ltr.approverName = user.name;
          ltr.approvalNotes = body.notes || 'Ditolak.';
          ltr.approvedAt = now;
          if (target) {
            target.status = 'Ditolak';
            target.verificationNotes = ltr.approvalNotes;
            target.updatedAt = now;
            target.histories.push({ oldStatus: 'Menunggu Persetujuan', newStatus: 'Ditolak', changedBy: user.name, role: user.role, notes: ltr.approvalNotes, createdAt: now });
          }
          addAudit(db, user, 'REJECT_LETTER', 'letters', ltr.letterNumber, ltr.approvalNotes);
        }
        saveDb(db);
        return sendJson(res, 200, { ok: true, letter: ltr });
      }

      return sendErr(res, 404, 'Endpoint tidak ditemukan pada server.js.');
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (rel.startsWith('data') || rel.startsWith('storage') || rel.includes('..')) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    const filePath = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendErr(res, 500, err.message);
  }
});

server.listen(PORT, () => {
  console.log(`SIDESA Node server running at http://localhost:${PORT}/`);
});
