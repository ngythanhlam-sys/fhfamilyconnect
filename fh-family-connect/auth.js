/**
 * Authentication: scrypt password hashing + server-side session tokens.
 * Passwords are never stored in plaintext and sessions live in the database,
 * so a restart does not invalidate a logged-in user and nothing is trusted
 * from the client beyond an opaque random token.
 */

import crypto from 'node:crypto';

const SESSION_HOURS = 12;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function createSession(db, userId) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
  db.run('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', token, userId, expires);
  db.run("UPDATE users SET last_login_at = datetime('now') WHERE id = ?", userId);
  return token;
}

export function destroySession(db, token) {
  if (!token) return;
  db.run('DELETE FROM sessions WHERE token = ?', token);
}

export function userForToken(db, token) {
  if (!token) return null;
  const row = db.get(
    `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token = ?`,
    token
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    destroySession(db, token);
    return null;
  }
  // An erased account keeps its row for clinical continuity but must not be
  // able to sign in or hold a live session.
  if (row.deleted_at) {
    destroySession(db, token);
    return null;
  }
  delete row.password_hash;
  return row;
}

export function audit(db, userId, action, entity, entityId, detail) {
  db.run(
    'INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)',
    userId ?? null,
    action,
    entity ?? null,
    entityId ?? null,
    detail ?? null
  );
}
