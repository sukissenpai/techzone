import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './http.js';

const scryptAsync = promisify(scrypt);
const DAY_MS = 24 * 60 * 60 * 1000;
const LEGACY_SESSION_TTL_MS = 7 * DAY_MS;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(password, salt, 64);
  return { hash: Buffer.from(hash).toString('hex'), salt };
}

export async function verifyPassword(password, storedHash, salt) {
  const hash = await scryptAsync(password, salt, 64);
  const stored = Buffer.from(storedHash, 'hex');
  return stored.length === hash.length && timingSafeEqual(stored, Buffer.from(hash));
}

export function getBearerToken(req) {
  const value = req.headers.authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7).trim() : '';
}

function isSessionValid(session, now) {
  if (!Number.isFinite(session.expiresAt) || session.expiresAt <= now) return false;
  if (session.remember === true) return true;

  const createdAt = Number.isFinite(session.createdAt)
    ? session.createdAt
    : session.expiresAt - LEGACY_SESSION_TTL_MS;
  return createdAt + DAY_MS > now;
}

export async function requireAuth(req, readDb) {
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, 'AUTH_REQUIRED', 'Bạn cần đăng nhập để thực hiện thao tác này.');
  const db = await readDb();
  const now = Date.now();
  const session = (db.sessions || []).find(item => item.token === token && isSessionValid(item, now));
  if (!session) throw new HttpError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  const user = (db.users || []).find(item => item.id === session.userId);
  if (!user) throw new HttpError(401, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
  return { db, user };
}

export function requireAdmin(req, readDb) {
  return requireAuth(req, readDb).then(({ db, user }) => {
    if (user.role !== 'admin') throw new HttpError(403, 'FORBIDDEN', 'Tài khoản không có quyền quản trị.');
    return { db, user };
  });
}
