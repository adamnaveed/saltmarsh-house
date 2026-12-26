'use strict';
const crypto = require('node:crypto');

const SESSION_DAYS = 30;
const COOKIE = 'sid';

// ---- Passwords: scrypt with a per-user random salt ----
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${key.toString('base64')}`;
}

function verifyPassword(password, stored) {
  const [alg, n, saltB64, keyB64] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(n), r: 8, p: 1,
  });
  return crypto.timingSafeEqual(key, expected);
}

// ---- Cookies ----
function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setSessionCookie(res, id) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append('Set-Cookie',
    `${COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`);
}

// ---- Sessions stored in SQLite (every visitor gets one, for CSRF + flash) ----
function createSession(db, userId) {
  const s = {
    id: crypto.randomBytes(32).toString('base64url'),
    user_id: userId ?? null,
    csrf: crypto.randomBytes(24).toString('base64url'),
    flash: null,
    expires_at: Date.now() + SESSION_DAYS * 86400000,
  };
  db.prepare('INSERT INTO sessions (id, user_id, csrf, flash, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(s.id, s.user_id, s.csrf, s.flash, s.expires_at);
  return s;
}

function sessionMiddleware(db) {
  const getSession = db.prepare('SELECT * FROM sessions WHERE id = ? AND expires_at > ?');
  const getUser = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
  const clearFlash = db.prepare('UPDATE sessions SET flash = NULL WHERE id = ?');
  const setFlash = db.prepare('UPDATE sessions SET flash = ? WHERE id = ?');
  const del = db.prepare('DELETE FROM sessions WHERE id = ?');
  let lastSweep = 0;

  return (req, res, next) => {
    if (Date.now() - lastSweep > 3600000) {
      db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
      lastSweep = Date.now();
    }
    const id = parseCookies(req.headers.cookie)[COOKIE];
    let s = id ? getSession.get(id, Date.now()) : null;
    if (!s) {
      s = createSession(db, null);
      setSessionCookie(res, s.id);
    }
    req.session = s;
    req.user = s.user_id ? getUser.get(s.user_id) || null : null;
    req.flash = s.flash ? JSON.parse(s.flash) : null;
    if (s.flash) clearFlash.run(s.id);

    res.flash = (type, msg) => setFlash.run(JSON.stringify({ type, msg }), req.session.id);

    // Rotate the session id on login/logout to prevent session fixation.
    req.login = (userId) => {
      del.run(req.session.id);
      req.session = createSession(db, userId);
      req.user = getUser.get(userId);
      setSessionCookie(res, req.session.id);
    };
    req.logout = () => {
      del.run(req.session.id);
      req.session = createSession(db, null);
      req.user = null;
      setSessionCookie(res, req.session.id);
    };
    next();
  };
}

function csrfProtect(req, res, next) {
  if (req.method === 'POST') {
    const token = req.body && req.body._csrf;
    const a = Buffer.from(String(token || ''));
    const b = Buffer.from(req.session.csrf);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).send('Your form expired. Please go back, refresh the page and try again.');
    }
  }
  next();
}

function requireUser(req, res, next) {
  if (req.user) return next();
  res.flash('info', 'Please sign in to continue.');
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

// Simple in-memory throttle: 8 failed logins per email+IP per 15 minutes.
const attempts = new Map();
function tooManyAttempts(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60000);
  attempts.set(key, list);
  return list.length >= 8;
}
function recordFailure(key) {
  const list = attempts.get(key) || [];
  list.push(Date.now());
  attempts.set(key, list);
}

module.exports = {
  hashPassword, verifyPassword, sessionMiddleware, csrfProtect, requireUser,
  tooManyAttempts, recordFailure,
};
