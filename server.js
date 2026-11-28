const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rawPort = Number(process.env.PORT);
const PORT = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 8080;
const HOST = process.env.HOST || '0.0.0.0';

const ROOT_DIR = __dirname;
const BUNDLED_DB_PATH = path.join(ROOT_DIR, 'data', 'sidesa-db.json');

const CUSTOM_DATA_DIR = (process.env.SIDESA_DATA_DIR || '').trim();
const RENDER_DISK_PATH = (process.env.RENDER_DISK_PATH || '').trim();
const CUSTOM_UPLOAD_DIR = (process.env.SIDESA_UPLOAD_DIR || '').trim();
const CUSTOM_DB_PATH = (process.env.SIDESA_DB_PATH || '').trim();

const DATA_DIR = CUSTOM_DATA_DIR
  ? path.resolve(CUSTOM_DATA_DIR)
  : (RENDER_DISK_PATH ? path.resolve(RENDER_DISK_PATH, 'data') : path.join(ROOT_DIR, 'data'));

const STORAGE_DIR = CUSTOM_UPLOAD_DIR
  ? path.resolve(CUSTOM_UPLOAD_DIR)
  : (CUSTOM_DATA_DIR
    ? path.join(DATA_DIR, 'uploads')
    : (RENDER_DISK_PATH ? path.resolve(RENDER_DISK_PATH, 'uploads') : path.join(ROOT_DIR, 'storage', 'uploads')));

const DB_PATH = CUSTOM_DB_PATH
  ? path.resolve(CUSTOM_DB_PATH)
  : path.join(DATA_DIR, 'sidesa-db.json');

const RESOLVED_STORAGE_DIR = path.resolve(STORAGE_DIR);
const MAX_JSON_BODY_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_ATTACHMENT_BYTES = 2621440; // 2.5 MB
const ALLOWED_ROLES = new Set(['warga', 'operator', 'kepala_desa', 'admin']);
const ALLOWED_USER_STATUS = new Set(['active', 'inactive']);
const ALLOWED_VERIFY_DECISIONS = new Set(['Dalam Verifikasi', 'Terverifikasi', 'Perlu Perbaikan', 'Ditolak']);

const ALLOWED_STATIC_FILES = new Set([
  'index.html',
  'petugas.html',
  'app.js',
  'petugas.js',
  'qr.js',
  'style.css',
  'sw.js',
  'manifest.json'
]);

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

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.isOperational = true;
  }
}

function hashPassword(password, salt = '') {
  if (!salt) salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('hex');
  return `pbkdf2$${salt}$${hashHex}`;
}

function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const expected = hashPassword(password, parts[1]);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(stored, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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

function escapeXml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createInitialDb() {
  const defaultPass = hashPassword('sidesa123');
  const now = new Date().toISOString();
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
      { id: 'usr-warga-1', name: 'Budi Santoso', email: 'budi@warga.id', phone: '081234567890', role: 'warga', status: 'active', residentId: 'res-1', nikVerified: true, passwordHash: defaultPass, createdAt: '2026-10-01T08:00:00Z' },
      { id: 'usr-warga-2', name: 'Siti Aminah', email: 'siti@warga.id', phone: '081298765432', role: 'warga', status: 'active', residentId: 'res-2', nikVerified: true, passwordHash: defaultPass, createdAt: '2026-10-05T09:15:00Z' },
      { id: 'usr-op-1', name: 'Rina Kartika', email: 'operator@desa.id', phone: '081311112222', role: 'operator', status: 'active', residentId: null, nikVerified: true, passwordHash: defaultPass, createdAt: '2026-09-01T08:00:00Z' },
      { id: 'usr-kades-1', name: 'H. Ahmad Fauzi, S.Sos.', email: 'kades@desa.id', phone: '081322223333', role: 'kepala_desa', status: 'active', residentId: null, nikVerified: true, passwordHash: defaultPass, createdAt: '2026-09-01T08:00:00Z' },
      { id: 'usr-admin-1', name: 'Super Admin SIDESA', email: 'admin@desa.id', phone: '081333334444', role: 'admin', status: 'active', residentId: null, nikVerified: true, passwordHash: defaultPass, createdAt: '2026-09-01T08:00:00Z' }
    ],
    residents: [],
    letterTypes: [],
    requests: [],
    letters: [],
    notifications: [],
    activityLogs: [],
    sessions: [],
    lastUpdated: now
  };
}

function ensureStorageInitialized() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(RESOLVED_STORAGE_DIR, { recursive: true });

  let needsInit = !fs.existsSync(DB_PATH);
  if (!needsInit) {
    try {
      const content = fs.readFileSync(DB_PATH, 'utf8');
      if (!content || !content.trim()) needsInit = true;
    } catch {
      needsInit = true;
    }
  }

  if (needsInit) {
    if (path.resolve(DB_PATH) !== path.resolve(BUNDLED_DB_PATH) && fs.existsSync(BUNDLED_DB_PATH)) {
      const seedRaw = fs.readFileSync(BUNDLED_DB_PATH, 'utf8');
      if (seedRaw && seedRaw.trim()) {
        fs.writeFileSync(DB_PATH, seedRaw, 'utf8');
        return;
      }
    }
    saveDb(createInitialDb());
  }
}

function loadDb() {
  ensureStorageInitialized();
  const raw = fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, '');
  const db = JSON.parse(raw);
  db.users = Array.isArray(db.users) ? db.users : [];
  db.residents = Array.isArray(db.residents) ? db.residents : [];
  db.letterTypes = Array.isArray(db.letterTypes) ? db.letterTypes : [];
  db.requests = Array.isArray(db.requests) ? db.requests : [];
  db.letters = Array.isArray(db.letters) ? db.letters : [];
  db.notifications = Array.isArray(db.notifications) ? db.notifications : [];
  db.activityLogs = Array.isArray(db.activityLogs) ? db.activityLogs : [];
  db.sessions = Array.isArray(db.sessions) ? db.sessions : [];
  db.villageConfig = db.villageConfig || {};
  return db;
}

function saveDb(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db.lastUpdated = new Date().toISOString();
  const payload = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, payload, 'utf8');
  try {
    fs.renameSync(tmpPath, DB_PATH);
  } catch {
    fs.writeFileSync(DB_PATH, payload, 'utf8');
    try { fs.unlinkSync(tmpPath); } catch { }
  }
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
  (db.users || [])
    .filter(u => u.role === role && u.status === 'active')
    .forEach(u => addNotification(db, u.id, message));
}

function extractToken(req, query) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return (query.get('token') || '').trim();
}

function getAuthUser(db, req, query) {
  const token = extractToken(req, query);
  if (!token) return null;
  const session = (db.sessions || []).find(s => s.token === token);
  if (!session) return null;
  return (db.users || []).find(u => u.id === session.userId && u.status === 'active') || null;
}

function setSecurityHeaders(extra = {}) {
  return Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  }, extra);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let totalBytes = 0;
    const chunks = [];

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('error', () => fail(new AppError(400, 'Gagal membaca payload permintaan.')));

    req.on('data', chunk => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        fail(new AppError(413, 'Ukuran payload melebihi batas maksimal 10 MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch {
        reject(new AppError(400, 'Format JSON pada body permintaan tidak valid.'));
      }
    });
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, setSecurityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }));
  res.end(body);
}

function sendErr(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

function saveAttachments(rawAtts = []) {
  if (!Array.isArray(rawAtts)) throw new AppError(400, 'Daftar lampiran tidak valid.');
  const allowed = new Set(['.jpg', '.jpeg', '.png', '.pdf', '.webp', '.svg']);
  fs.mkdirSync(RESOLVED_STORAGE_DIR, { recursive: true });

  return rawAtts.filter(a => a && a.fileName).map(a => {
    const cleanFileName = path.basename(String(a.fileName)).trim();
    const ext = path.extname(cleanFileName).toLowerCase();
    if (!cleanFileName || !allowed.has(ext)) {
      throw new AppError(400, `Format file '${cleanFileName || 'kosong'}' tidak diizinkan. Gunakan JPG, PNG, WEBP, atau PDF.`);
    }

    let storedName = '';
    let size = Number(a.size || 0);
    if (typeof a.dataUrl === 'string' && a.dataUrl.includes(',')) {
      const b64 = a.dataUrl.split(',', 2)[1];
      const buf = Buffer.from(b64, 'base64');
      if (!buf.length) {
        throw new AppError(400, `Berkas '${cleanFileName}' kosong atau tidak valid.`);
      }
      if (buf.length > MAX_ATTACHMENT_BYTES) {
        throw new AppError(400, `Ukuran file '${cleanFileName}' melebihi batas maksimal 2,5 MB.`);
      }
      size = buf.length;
      storedName = crypto.randomBytes(6).toString('hex') + ext;
      const destPath = path.resolve(RESOLVED_STORAGE_DIR, storedName);
      if (!destPath.startsWith(RESOLVED_STORAGE_DIR + path.sep)) {
        throw new AppError(400, 'Lokasi penyimpanan berkas tidak valid.');
      }
      fs.writeFileSync(destPath, buf);
    }

    return {
      id: 'att-' + crypto.randomBytes(4).toString('hex'),
      label: String(a.label || 'Dokumen Pendukung').trim(),
      fileName: cleanFileName,
      mimeType: String(a.mimeType || 'application/octet-stream').trim(),
      size,
      storedName,
      checked: false
    };
  });
}

function nextRegistrationNumber(db) {
  const year = new Date().getFullYear();
  const prefix = `REG-${year}-`;
  let maxSeq = (db.requests || []).length;
  for (const r of (db.requests || [])) {
    const reg = String(r.registrationNumber || '');
    if (reg.startsWith(prefix)) {
      const num = Number(reg.slice(prefix.length));
      if (Number.isInteger(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function nextLetterNumber(db, code) {
  db.villageConfig = db.villageConfig || {};
  const seqNum = Number(db.villageConfig.nextSequence || 1);
  db.villageConfig.nextSequence = seqNum + 1;
  const seq = String(seqNum).padStart(3, '0');
  const d = new Date();
  const fmt = String(db.villageConfig.letterNumberFormat || '{KODE}/{URUT}/DS-SKM/{BULAN_ROMAWI}/{TAHUN}');
  return fmt
    .replace('{KODE}', code || '470')
    .replace('{URUT}', seq)
    .replace('{BULAN_ROMAWI}', romanMonth(d.getMonth() + 1))
    .replace('{TAHUN}', String(d.getFullYear()));
}

function handleStaticRequest(pathname, res) {
  let decodedPath = pathname;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('Bad Request');
  }

  const normalized = decodedPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const targetName = normalized === '' ? 'index.html' : normalized;
  const lower = targetName.toLowerCase();

  if (
    lower.includes('..') ||
    lower.startsWith('data/') ||
    lower === 'data' ||
    lower.startsWith('storage/') ||
    lower === 'storage' ||
    lower.startsWith('.')
  ) {
    res.writeHead(403, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('Forbidden');
  }

  if (!ALLOWED_STATIC_FILES.has(targetName)) {
    res.writeHead(404, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('Not Found');
  }

  const filePath = path.resolve(ROOT_DIR, targetName);
  if (!filePath.startsWith(path.resolve(ROOT_DIR) + path.sep)) {
    res.writeHead(403, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('Forbidden');
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('Not Found');
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = setSecurityHeaders({
    'Content-Type': MIME[ext] || 'application/octet-stream'
  });
  if (targetName === 'sw.js') {
    headers['Cache-Control'] = 'no-cache';
  }

  const stream = fs.createReadStream(filePath);
  stream.on('open', () => {
    res.writeHead(200, headers);
    stream.pipe(res);
  });
  stream.on('error', (err) => {
    console.error('Static read error:', err.message);
    if (!res.headersSent) {
      res.writeHead(500, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
      res.end('Internal Server Error');
    } else if (!res.writableEnded) {
      res.end();
    }
  });
}

const server = http.createServer(async (req, res) => {
  try {
    let urlObj;
    try {
      urlObj = new URL(req.url || '/', 'http://localhost');
    } catch {
      return sendErr(res, 400, 'URL permintaan tidak valid.');
    }

    const pathname = urlObj.pathname;
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      res.writeHead(204, setSecurityHeaders());
      return res.end();
    }

    if ((pathname === '/health' || pathname === '/api/health') && method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        status: 'healthy',
        engine: 'node',
        version: '1.0.0',
        uptimeSeconds: Math.floor(process.uptime())
      });
    }

    if (pathname.startsWith('/api/')) {
      const db = loadDb();
      const user = getAuthUser(db, req, urlObj.searchParams);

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
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const found = (db.users || []).find(u => String(u.email || '').toLowerCase() === email);
        if (!found || !verifyPassword(password, found.passwordHash)) {
          return sendErr(res, 401, 'Email atau kata sandi salah.');
        }
        if (found.status !== 'active') {
          return sendErr(res, 403, 'Akun Anda sedang dinonaktifkan. Hubungi Super Admin desa.');
        }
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
        if (!name || !email || password.length < 6) {
          return sendErr(res, 400, 'Nama, email, dan kata sandi (minimal 6 karakter) wajib diisi.');
        }
        if ((db.users || []).some(u => String(u.email || '').toLowerCase() === email)) {
          return sendErr(res, 409, 'Email sudah terdaftar.');
        }
        const nik = String(body.nik || '').trim();
        const matchedRes = nik ? (db.residents || []).find(r => r.nik === nik) : null;
        const uid = 'usr-' + crypto.randomBytes(4).toString('hex');
        const newUser = {
          id: uid,
          name,
          email,
          phone: String(body.phone || '').trim(),
          role: 'warga',
          status: 'active',
          residentId: matchedRes ? matchedRes.id : null,
          nikVerified: Boolean(matchedRes),
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString()
        };
        if (matchedRes) {
          matchedRes.userId = uid;
          matchedRes.linkStatus = 'Terverifikasi';
        }
        db.users.push(newUser);
        const token = newToken();
        db.sessions = (db.sessions || []).slice(-99);
        db.sessions.push({ token, userId: uid, createdAt: new Date().toISOString() });
        addAudit(db, newUser, 'REGISTER', 'users', uid, 'Registrasi akun masyarakat baru');
        saveDb(db);
        return sendJson(res, 201, { ok: true, token, user: sanitizeUser(newUser) });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        if (user) {
          const tok = extractToken(req, urlObj.searchParams);
          db.sessions = (db.sessions || []).filter(s => s.token !== tok);
          addAudit(db, user, 'LOGOUT', 'users', user.id, 'Keluar dari sistem');
          saveDb(db);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/auth/change-password' && method === 'POST') {
        if (!user) return sendErr(res, 401, 'Silakan login terlebih dahulu.');
        const body = await readJson(req);
        if (!verifyPassword(String(body.oldPassword || ''), user.passwordHash)) {
          return sendErr(res, 400, 'Kata sandi lama tidak sesuai.');
        }
        const newPw = String(body.newPassword || '');
        if (newPw.length < 6) {
          return sendErr(res, 400, 'Kata sandi baru minimal 6 karakter.');
        }
        user.passwordHash = hashPassword(newPw);
        addAudit(db, user, 'CHANGE_PASSWORD', 'users', user.id, 'Mengubah kata sandi akun');
        saveDb(db);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/track' && method === 'GET') {
        const reg = String(urlObj.searchParams.get('reg') || '').trim().toUpperCase();
        if (!reg) return sendErr(res, 400, 'Nomor registrasi wajib diisi.');
        const found = (db.requests || []).find(r => String(r.registrationNumber || '').toUpperCase() === reg);
        if (!found) return sendErr(res, 404, `Permohonan dengan nomor '${reg}' tidak ditemukan.`);
        const ltr = (db.letters || []).find(l => l.requestId === found.id && l.status === 'Selesai');
        return sendJson(res, 200, {
          ok: true,
          result: {
            registrationNumber: found.registrationNumber,
            letterTypeName: found.letterTypeName,
            applicantName: found.applicant && found.applicant.name,
            applicantNikMasked: maskNik(found.applicant && found.applicant.nik),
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
        if (!code) return sendErr(res, 400, 'Kode verifikasi atau nomor surat wajib diisi.');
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

      if (!user) return sendErr(res, 401, 'Autentikasi diperlukan untuk mengakses fitur ini.');

      if (pathname === '/api/uploads' && method === 'GET') {
        const attId = String(urlObj.searchParams.get('id') || '').trim();
        if (!attId) return sendErr(res, 400, 'ID lampiran wajib diisi.');
        let reqMatch = null;
        let attMatch = null;
        for (const r of (db.requests || [])) {
          const found = (r.attachments || []).find(a => a.id === attId);
          if (found) {
            reqMatch = r;
            attMatch = found;
            break;
          }
        }
        if (!attMatch) return sendErr(res, 404, 'Lampiran tidak ditemukan.');
        if (user.role === 'warga' && reqMatch.userId !== user.id) {
          return sendErr(res, 403, 'Anda tidak berhak mengakses berkas milik pengguna lain.');
        }

        if (!attMatch.storedName) {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380"><rect width="100%" height="100%" fill="#f1f5f9"/><rect x="24" y="24" width="592" height="332" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><text x="48" y="80" font-family="sans-serif" font-size="22" font-weight="bold" fill="#0f766e">Pratinjau Berkas Persyaratan (Contoh)</text><text x="48" y="130" font-family="sans-serif" font-size="16" fill="#334155">Label: ${escapeXml(attMatch.label)}</text><text x="48" y="165" font-family="sans-serif" font-size="16" fill="#334155">Nama File: ${escapeXml(attMatch.fileName)}</text><text x="48" y="205" font-family="sans-serif" font-size="14" fill="#64748b">Nomor Registrasi: ${escapeXml(reqMatch.registrationNumber)}</text><text x="48" y="280" font-family="sans-serif" font-size="13" fill="#0f766e">SIDESA - Sistem Informasi Pelayanan Administrasi Desa</text></svg>`;
          res.writeHead(200, setSecurityHeaders({
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'no-store',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'"
          }));
          return res.end(svg);
        }

        const safeStoredName = path.basename(String(attMatch.storedName));
        const filePath = path.resolve(RESOLVED_STORAGE_DIR, safeStoredName);
        if (!filePath.startsWith(RESOLVED_STORAGE_DIR + path.sep) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          return sendErr(res, 404, 'File fisik tidak ditemukan.');
        }

        const ext = path.extname(filePath).toLowerCase();
        const headers = setSecurityHeaders({
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store',
          'Content-Disposition': `inline; filename="${path.basename(String(attMatch.fileName || safeStoredName)).replace(/["\r\n]/g, '')}"`
        });
        if (ext === '.svg') {
          headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
        }

        const stream = fs.createReadStream(filePath);
        stream.on('open', () => {
          res.writeHead(200, headers);
          stream.pipe(res);
        });
        stream.on('error', (err) => {
          console.error('Attachment read error:', err.message);
          if (!res.headersSent) return sendErr(res, 500, 'Gagal membaca berkas lampiran.');
          if (!res.writableEnded) res.end();
        });
        return;
      }

      if (pathname === '/api/requests' && method === 'POST') {
        if (user.role !== 'warga') {
          return sendErr(res, 403, 'Hanya akun masyarakat/warga yang dapat mengajukan permohonan surat.');
        }
        const body = await readJson(req);
        const lt = (db.letterTypes || []).find(t => t.id === body.letterTypeId && t.isActive);
        if (!lt) return sendErr(res, 400, 'Jenis surat tidak ditemukan atau tidak aktif.');

        const appData = body.applicant || {};
        const nik = String(appData.nik || '').trim();
        const applicantName = String(appData.name || '').trim();
        if (!/^\d{16}$/.test(nik) || !applicantName) {
          return sendErr(res, 400, 'NIK (16 digit) dan Nama Lengkap pemohon wajib diisi.');
        }

        const savedAtts = saveAttachments(body.attachments || []);
        if (!savedAtts.length) return sendErr(res, 400, 'Minimal 1 dokumen persyaratan wajib diunggah.');

        const regNum = nextRegistrationNumber(db);
        const now = new Date().toISOString();
        const newReq = {
          id: 'req-' + crypto.randomBytes(4).toString('hex'),
          registrationNumber: regNum,
          userId: user.id,
          residentId: user.residentId || null,
          letterTypeId: lt.id,
          letterTypeName: lt.name,
          status: 'Diajukan',
          applicant: {
            nik,
            name: applicantName,
            birthPlace: String(appData.birthPlace || '').trim(),
            birthDate: String(appData.birthDate || '').trim(),
            phone: String(appData.phone || '').trim(),
            address: String(appData.address || '').trim()
          },
          formData: body.formData && typeof body.formData === 'object' ? body.formData : {},
          attachments: savedAtts,
          verificationNotes: '',
          messages: [],
          histories: [{ oldStatus: 'Draft', newStatus: 'Diajukan', changedBy: user.name, role: user.role, notes: 'Permohonan baru diajukan melalui portal warga.', createdAt: now }],
          createdAt: now,
          updatedAt: now
        };
        db.requests.unshift(newReq);
        notifyRole(db, 'operator', `Permohonan baru ${regNum} (${lt.name}) dari ${user.name} masuk antrean.`);
        addAudit(db, user, 'SUBMIT_REQUEST', 'letter_requests', regNum, `Mengajukan ${lt.name}`);
        saveDb(db);
        return sendJson(res, 201, { ok: true, request: newReq });
      }

      if (pathname === '/api/requests/revise' && method === 'PUT') {
        if (user.role !== 'warga') return sendErr(res, 403, 'Akses ditolak.');
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId && r.userId === user.id);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');
        if (target.status !== 'Perlu Perbaikan') {
          return sendErr(res, 400, "Hanya permohonan berstatus 'Perlu Perbaikan' yang dapat direvisi.");
        }
        if (body.formData && typeof body.formData === 'object') {
          target.formData = body.formData;
        }
        if (Array.isArray(body.attachments) && body.attachments.length > 0) {
          const extraAtts = saveAttachments(body.attachments);
          target.attachments = target.attachments || [];
          target.attachments.push(...extraAtts);
        }
        const oldStatus = target.status;
        target.status = 'Diajukan';
        target.updatedAt = new Date().toISOString();
        target.histories = target.histories || [];
        target.histories.push({
          oldStatus,
          newStatus: 'Diajukan',
          changedBy: user.name,
          role: user.role,
          notes: String(body.note || '').trim() || 'Perbaikan berkas dikirim ulang oleh pemohon.',
          createdAt: target.updatedAt
        });
        notifyRole(db, 'operator', `Pemohon mengirim ulang perbaikan untuk ${target.registrationNumber}.`);
        addAudit(db, user, 'REVISE_REQUEST', 'letter_requests', target.registrationNumber, 'Mengirim ulang perbaikan permohonan');
        saveDb(db);
        return sendJson(res, 200, { ok: true, request: target });
      }

      if (pathname === '/api/requests/message' && method === 'POST') {
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');
        if (user.role === 'warga' && target.userId !== user.id) return sendErr(res, 403, 'Akses ditolak.');
        const txt = String(body.text || '').trim();
        if (!txt) return sendErr(res, 400, 'Pesan tidak boleh kosong.');
        target.messages = target.messages || [];
        target.messages.push({
          id: 'msg-' + crypto.randomBytes(4).toString('hex'),
          senderName: user.name,
          senderRole: user.role,
          text: txt,
          createdAt: new Date().toISOString()
        });
        if (user.role === 'warga') {
          notifyRole(db, 'operator', `Pesan baru dari warga pada ${target.registrationNumber}.`);
        } else {
          addNotification(db, target.userId, `Pesan petugas pada ${target.registrationNumber}: ${txt}`);
        }
        saveDb(db);
        return sendJson(res, 200, { ok: true, request: target });
      }

      if (pathname === '/api/requests/verify' && method === 'POST') {
        if (user.role !== 'operator') {
          return sendErr(res, 403, 'Hanya Operator Desa yang berwenang melakukan verifikasi permohonan.');
        }
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');

        const decision = String(body.decision || '').trim();
        const notes = String(body.notes || '').trim();
        if (!ALLOWED_VERIFY_DECISIONS.has(decision)) {
          return sendErr(res, 400, 'Keputusan verifikasi tidak valid.');
        }
        if ((decision === 'Perlu Perbaikan' || decision === 'Ditolak') && !notes) {
          return sendErr(res, 400, 'Catatan/alasan wajib diisi untuk permintaan perbaikan atau penolakan.');
        }
        if (Array.isArray(body.checkedIds)) {
          const checkedSet = new Set(body.checkedIds);
          (target.attachments || []).forEach(a => {
            a.checked = checkedSet.has(a.id);
          });
        }

        const oldStatus = target.status;
        target.status = decision;
        if (notes) target.verificationNotes = notes;
        target.updatedAt = new Date().toISOString();
        target.histories = target.histories || [];
        target.histories.push({
          oldStatus,
          newStatus: decision,
          changedBy: user.name,
          role: user.role,
          notes: notes || `Status diperbarui menjadi ${decision}.`,
          createdAt: target.updatedAt
        });
        addNotification(db, target.userId, `Status permohonan ${target.registrationNumber} berubah menjadi ${decision}.`);
        addAudit(db, user, 'VERIFY_REQUEST', 'letter_requests', target.registrationNumber, `Verifikasi -> ${decision}`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, request: target });
      }

      if (pathname === '/api/letters/draft' && method === 'POST') {
        if (user.role !== 'operator') {
          return sendErr(res, 403, 'Hanya Operator Desa yang berwenang membuat draft surat.');
        }
        const body = await readJson(req);
        const target = (db.requests || []).find(r => r.id === body.requestId);
        if (!target) return sendErr(res, 404, 'Permohonan tidak ditemukan.');
        if (!['Terverifikasi', 'Draft Surat'].includes(target.status)) {
          return sendErr(res, 400, 'Draft surat hanya dapat dibuat untuk permohonan yang sudah Terverifikasi.');
        }
        const contentBody = String(body.contentBody || '').trim();
        if (!contentBody) return sendErr(res, 400, 'Isi surat tidak boleh kosong.');

        const lt = (db.letterTypes || []).find(t => t.id === target.letterTypeId);
        const now = new Date().toISOString();
        const submitForApproval = Boolean(body.submitForApproval);
        const newStatus = submitForApproval ? 'Menunggu Persetujuan' : 'Draft Surat';
        const customNumber = String(body.letterNumber || '').trim();
        let ltr = (db.letters || []).find(l => l.requestId === target.id);

        if (!ltr) {
          const lNum = customNumber || nextLetterNumber(db, lt ? lt.code : '470');
          ltr = {
            id: 'ltr-' + crypto.randomBytes(4).toString('hex'),
            requestId: target.id,
            registrationNumber: target.registrationNumber,
            letterNumber: lNum,
            verificationCode: '',
            letterTypeName: target.letterTypeName,
            applicantName: target.applicant.name,
            applicantNikMasked: maskNik(target.applicant.nik),
            contentBody,
            version: 1,
            status: newStatus,
            createdBy: user.name,
            approverId: null,
            approverName: null,
            approvalNotes: '',
            approvedAt: null,
            issuedAt: null
          };
          db.letters.unshift(ltr);
        } else {
          if (customNumber) ltr.letterNumber = customNumber;
          ltr.contentBody = contentBody;
          ltr.version = Number(ltr.version || 1) + 1;
          ltr.status = newStatus;
        }

        const oldStatus = target.status;
        target.status = newStatus;
        target.updatedAt = now;
        target.histories = target.histories || [];
        target.histories.push({
          oldStatus,
          newStatus,
          changedBy: user.name,
          role: user.role,
          notes: `Draft surat ${ltr.letterNumber} (${newStatus}).`,
          createdAt: now
        });

        if (submitForApproval) {
          notifyRole(db, 'kepala_desa', `Draft surat ${ltr.letterNumber} (${target.registrationNumber}) menunggu persetujuan Anda.`);
          addNotification(db, target.userId, `Draft surat untuk ${target.registrationNumber} telah diteruskan ke Kepala Desa.`);
        }
        addAudit(db, user, 'SAVE_DRAFT', 'letters', ltr.letterNumber, `Simpan draft (${newStatus})`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, letter: ltr, request: target });
      }

      if (pathname === '/api/letters/approve' && method === 'POST') {
        if (user.role !== 'kepala_desa') {
          return sendErr(res, 403, 'Hanya Kepala Desa yang berwenang menyetujui atau menolak draft surat resmi.');
        }
        const body = await readJson(req);
        const ltr = (db.letters || []).find(l => l.id === body.letterId);
        if (!ltr) return sendErr(res, 404, 'Draft surat tidak ditemukan.');
        if (ltr.status !== 'Menunggu Persetujuan') {
          return sendErr(res, 400, 'Surat ini tidak dalam status Menunggu Persetujuan.');
        }

        const target = (db.requests || []).find(r => r.id === ltr.requestId);
        const decision = String(body.decision || '').trim();
        const notes = String(body.notes || '').trim();
        const now = new Date().toISOString();

        if (decision === 'approve') {
          ltr.status = 'Selesai';
          ltr.approverId = user.id;
          ltr.approverName = user.name;
          ltr.approvalNotes = notes || 'Disetujui dan ditandatangani secara digital.';
          ltr.approvedAt = now;
          ltr.issuedAt = now;
          ltr.verificationCode = `VER-SIDESA-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          if (target) {
            target.status = 'Selesai';
            target.updatedAt = now;
            target.histories = target.histories || [];
            target.histories.push({
              oldStatus: 'Menunggu Persetujuan',
              newStatus: 'Selesai',
              changedBy: user.name,
              role: user.role,
              notes: `Disetujui Kepala Desa. Surat nomor ${ltr.letterNumber} diterbitkan dan diarsipkan.`,
              createdAt: now
            });
            addNotification(db, target.userId, `Surat Anda (${ltr.letterNumber}) telah disetujui dan dapat diunduh.`);
          }
          addAudit(db, user, 'APPROVE_LETTER', 'letters', ltr.letterNumber, 'Menyetujui dan menerbitkan surat resmi');
        } else if (decision === 'reject') {
          if (!notes) return sendErr(res, 400, 'Alasan penolakan wajib diisi.');
          ltr.status = 'Ditolak';
          ltr.approverId = user.id;
          ltr.approverName = user.name;
          ltr.approvalNotes = notes;
          ltr.approvedAt = now;
          if (target) {
            target.status = 'Ditolak';
            target.verificationNotes = notes;
            target.updatedAt = now;
            target.histories = target.histories || [];
            target.histories.push({
              oldStatus: 'Menunggu Persetujuan',
              newStatus: 'Ditolak',
              changedBy: user.name,
              role: user.role,
              notes: `Ditolak Kepala Desa: ${notes}`,
              createdAt: now
            });
            addNotification(db, target.userId, `Permohonan ${target.registrationNumber} ditolak Kepala Desa: ${notes}`);
          }
          addAudit(db, user, 'REJECT_LETTER', 'letters', ltr.letterNumber, `Menolak draft surat: ${notes}`);
        } else {
          return sendErr(res, 400, 'Keputusan tidak dikenal.');
        }

        saveDb(db);
        return sendJson(res, 200, { ok: true, letter: ltr });
      }

      if (pathname === '/api/residents' && (method === 'POST' || method === 'PUT')) {
        if (!['operator', 'admin'].includes(user.role)) {
          return sendErr(res, 403, 'Hanya Operator atau Super Admin yang dapat mengelola data penduduk.');
        }
        const body = await readJson(req);
        const nik = String(body.nik || '').trim();
        if (!/^\d{16}$/.test(nik)) return sendErr(res, 400, 'NIK harus tepat 16 digit.');

        if (method === 'POST') {
          if ((db.residents || []).some(r => r.nik === nik)) {
            return sendErr(res, 409, `NIK ${nik} sudah terdaftar.`);
          }
          const newRes = {
            id: 'res-' + crypto.randomBytes(4).toString('hex'),
            userId: null,
            nik,
            kk: String(body.kk || '').trim(),
            name: String(body.name || '').trim(),
            birthPlace: String(body.birthPlace || '').trim(),
            birthDate: String(body.birthDate || '').trim(),
            gender: String(body.gender || '').trim(),
            religion: String(body.religion || '').trim(),
            maritalStatus: String(body.maritalStatus || '').trim(),
            occupation: String(body.occupation || '').trim(),
            address: String(body.address || '').trim(),
            dusun: String(body.dusun || '').trim(),
            phone: String(body.phone || '').trim(),
            linkStatus: 'Belum Tertaut',
            siakSyncedAt: null
          };
          db.residents.unshift(newRes);
          addAudit(db, user, 'CREATE_RESIDENT', 'residents', newRes.id, `Menambahkan data penduduk ${newRes.name}`);
          saveDb(db);
          return sendJson(res, 201, { ok: true, resident: newRes });
        }

        const resObj = (db.residents || []).find(r => r.id === body.id);
        if (!resObj) return sendErr(res, 404, 'Data penduduk tidak ditemukan.');
        if ((db.residents || []).some(r => r.nik === nik && r.id !== resObj.id)) {
          return sendErr(res, 409, `NIK ${nik} sudah digunakan oleh data penduduk lain.`);
        }
        for (const prop of ['nik', 'kk', 'name', 'birthPlace', 'birthDate', 'gender', 'religion', 'maritalStatus', 'occupation', 'address', 'dusun', 'phone']) {
          if (body[prop] !== undefined && body[prop] !== null) {
            resObj[prop] = String(body[prop]).trim();
          }
        }
        if (body.linkUserEmail) {
          const linkEmail = String(body.linkUserEmail).trim().toLowerCase();
          const uMatch = (db.users || []).find(u => String(u.email || '').toLowerCase() === linkEmail && u.role === 'warga');
          if (!uMatch) return sendErr(res, 404, 'Akun warga dengan email tersebut tidak ditemukan.');
          resObj.userId = uMatch.id;
          resObj.linkStatus = 'Terverifikasi';
          uMatch.residentId = resObj.id;
          uMatch.nikVerified = true;
        } else if (body.unlinkAccount === true) {
          if (resObj.userId) {
            const uPrev = (db.users || []).find(u => u.id === resObj.userId);
            if (uPrev) {
              uPrev.residentId = null;
              uPrev.nikVerified = false;
            }
          }
          resObj.userId = null;
          resObj.linkStatus = 'Belum Tertaut';
        }
        addAudit(db, user, 'UPDATE_RESIDENT', 'residents', resObj.id, `Memperbarui data penduduk ${resObj.name}`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, resident: resObj });
      }

      if (pathname === '/api/residents/sync-siak' && method === 'POST') {
        if (!['operator', 'admin'].includes(user.role)) return sendErr(res, 403, 'Akses ditolak.');
        const now = new Date().toISOString();
        (db.residents || []).forEach(r => { r.siakSyncedAt = now; });
        addAudit(db, user, 'SYNC_SIAK_SIM', 'residents', 'ALL', 'Simulasi sinkronisasi lokal SIAK (menunggu integrasi resmi)');
        saveDb(db);
        return sendJson(res, 200, {
          ok: true,
          syncedAt: now,
          note: 'Simulasi sinkronisasi lokal selesai. Integrasi SIAK Kemendagri nyata memerlukan kredensial API resmi.'
        });
      }

      if (pathname === '/api/letter-types' && (method === 'POST' || method === 'PUT')) {
        if (!['admin', 'operator'].includes(user.role)) return sendErr(res, 403, 'Akses ditolak.');
        const body = await readJson(req);
        if (method === 'POST') {
          const newLt = {
            id: 'lt-' + crypto.randomBytes(3).toString('hex'),
            code: String(body.code || '').trim(),
            name: String(body.name || '').trim(),
            category: String(body.category || '').trim(),
            description: String(body.description || '').trim(),
            estimate: String(body.estimate || '1 Hari Kerja').trim(),
            fee: 'Gratis',
            isActive: body.isActive !== false,
            requirements: Array.isArray(body.requirements) ? body.requirements.map(s => String(s).trim()).filter(Boolean) : [],
            fields: [{ key: 'purpose', label: 'Keperluan Pengajuan', placeholder: 'Tuliskan keperluan surat', required: true }],
            templateBody: String(body.templateBody || '').trim()
          };
          if (!newLt.code || !newLt.name || !newLt.templateBody) {
            return sendErr(res, 400, 'Kode, nama jenis surat, dan template redaksi wajib diisi.');
          }
          db.letterTypes.push(newLt);
          addAudit(db, user, 'CREATE_LETTER_TYPE', 'letter_types', newLt.id, `Menambah jenis surat ${newLt.name}`);
          saveDb(db);
          return sendJson(res, 201, { ok: true, letterType: newLt });
        }

        const lt = (db.letterTypes || []).find(t => t.id === body.id);
        if (!lt) return sendErr(res, 404, 'Jenis surat tidak ditemukan.');
        for (const p of ['code', 'name', 'category', 'description', 'estimate', 'templateBody']) {
          if (body[p] !== undefined && body[p] !== null) lt[p] = String(body[p]).trim();
        }
        if (body.isActive !== undefined) lt.isActive = Boolean(body.isActive);
        if (Array.isArray(body.requirements)) {
          lt.requirements = body.requirements.map(s => String(s).trim()).filter(Boolean);
        }
        addAudit(db, user, 'UPDATE_LETTER_TYPE', 'letter_types', lt.id, `Memperbarui template/jenis surat ${lt.name}`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, letterType: lt });
      }

      if (pathname === '/api/users' && (method === 'POST' || method === 'PUT')) {
        if (user.role !== 'admin') {
          return sendErr(res, 403, 'Hanya Super Admin yang berwenang mengelola akun pengguna.');
        }
        const body = await readJson(req);
        if (method === 'POST') {
          const email = String(body.email || '').trim().toLowerCase();
          const name = String(body.name || '').trim();
          const role = String(body.role || '').trim();
          const pw = String(body.password || 'sidesa123');
          if (!name || !email || !ALLOWED_ROLES.has(role) || pw.length < 6) {
            return sendErr(res, 400, 'Nama, email, role valid, dan kata sandi (min 6 karakter) wajib diisi.');
          }
          if ((db.users || []).some(u => String(u.email || '').toLowerCase() === email)) {
            return sendErr(res, 409, 'Email sudah digunakan.');
          }
          const nu = {
            id: 'usr-' + crypto.randomBytes(4).toString('hex'),
            name,
            email,
            phone: String(body.phone || '').trim(),
            role,
            status: 'active',
            residentId: null,
            nikVerified: true,
            passwordHash: hashPassword(pw),
            createdAt: new Date().toISOString()
          };
          db.users.push(nu);
          addAudit(db, user, 'CREATE_USER', 'users', nu.id, `Membuat akun ${nu.email} (${nu.role})`);
          saveDb(db);
          return sendJson(res, 201, { ok: true, user: sanitizeUser(nu) });
        }

        const tu = (db.users || []).find(u => u.id === body.id);
        if (!tu) return sendErr(res, 404, 'Akun tidak ditemukan.');
        if (body.role !== undefined) {
          const r = String(body.role).trim();
          if (!ALLOWED_ROLES.has(r)) return sendErr(res, 400, 'Role pengguna tidak valid.');
          tu.role = r;
        }
        if (body.status !== undefined) {
          const st = String(body.status).trim();
          if (!ALLOWED_USER_STATUS.has(st)) return sendErr(res, 400, 'Status pengguna tidak valid.');
          tu.status = st;
        }
        if (body.name) tu.name = String(body.name).trim();
        addAudit(db, user, 'UPDATE_USER', 'users', tu.id, `Mengubah role/status akun ${tu.email} -> ${tu.role} (${tu.status})`);
        saveDb(db);
        return sendJson(res, 200, { ok: true, user: sanitizeUser(tu) });
      }

      if (pathname === '/api/config' && method === 'PUT') {
        if (user.role !== 'admin') {
          return sendErr(res, 403, 'Hanya Super Admin yang berwenang mengubah konfigurasi desa.');
        }
        const body = await readJson(req);
        for (const p of ['villageName', 'districtName', 'regencyName', 'officeAddress', 'phone', 'email', 'operationalHours', 'headOfVillageName', 'headOfVillageNip', 'letterNumberFormat']) {
          if (body[p] !== undefined && body[p] !== null) {
            db.villageConfig[p] = String(body[p]).trim();
          }
        }
        addAudit(db, user, 'UPDATE_CONFIG', 'village_config', 'global', 'Memperbarui konfigurasi desa & format penomoran surat');
        saveDb(db);
        return sendJson(res, 200, { ok: true, villageConfig: db.villageConfig });
      }

      if (pathname === '/api/notifications/read' && method === 'POST') {
        (db.notifications || []).forEach(n => {
          if (n.userId === user.id) n.isRead = true;
        });
        saveDb(db);
        return sendJson(res, 200, { ok: true });
      }

      return sendErr(res, 404, 'Endpoint API tidak ditemukan.');
    }

    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, setSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
      return res.end('Method Not Allowed');
    }

    return handleStaticRequest(pathname, res);
  } catch (err) {
    if (err && err.isOperational) {
      if (!res.headersSent) return sendErr(res, err.status || 400, err.message);
      return;
    }
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      return sendErr(res, 500, 'Terjadi kesalahan internal pada server.');
    }
    if (!res.writableEnded) res.end();
  }
});

server.on('error', (err) => {
  console.error('HTTP server error:', err);
  process.exit(1);
});

function shutdown(signal) {
  console.log(`Menerima sinyal ${signal}, menutup server SIDESA...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

ensureStorageInitialized();

server.listen(PORT, HOST, () => {
  const storageMode = (CUSTOM_DATA_DIR || RENDER_DISK_PATH || CUSTOM_DB_PATH || CUSTOM_UPLOAD_DIR)
    ? 'custom/persistent env path'
    : 'default workspace path';
  console.log(`SIDESA Node server listening on http://${HOST}:${PORT}/ (${storageMode})`);
});
