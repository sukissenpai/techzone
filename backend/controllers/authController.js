import { createHash, randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '../utils/auth.js';
import { HttpError, sendSuccess } from '../utils/http.js';
import { updateDb } from '../utils/db.js';

const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;
const LOGIN_FAILURE_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DAYS = 30;

function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
}

function getLoginAttemptKeys(identity, user) {
  const identities = [identity.toLowerCase()];
  if (user) {
    if (user.email) identities.push(String(user.email).trim().toLowerCase());
    if (user.phone) identities.push(normalizePhone(String(user.phone)));
  }
  return [...new Set(identities)].map(value =>
    createHash('sha256').update(value).digest('hex')
  );
}

function isLoginLocked(db, keys, now = Date.now()) {
  const attempts = db.authLoginAttempts || {};
  return keys.some(key => Number(attempts[key]?.lockedUntil) > now);
}

function loginRateLimitError() {
  return new HttpError(429, 'LOGIN_RATE_LIMITED', 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.');
}

function pruneLoginAttempts(attempts, now) {
  const cutoff = now - LOGIN_WINDOW_MS;
  for (const [key, record] of Object.entries(attempts)) {
    if (!Array.isArray(record.failedAt)) {
      delete attempts[key];
      continue;
    }
    record.failedAt = record.failedAt.filter(timestamp => timestamp > cutoff);
    if (!record.failedAt.length && Number(record.lockedUntil) <= now) delete attempts[key];
  }
}

function recordFailedLogin(db, keys, now) {
  db.authLoginAttempts ||= {};
  const attempts = db.authLoginAttempts;
  pruneLoginAttempts(attempts, now);
  if (isLoginLocked(db, keys, now)) return false;

  for (const key of keys) {
    const record = attempts[key] ||= { failedAt: [] };
    record.failedAt.push(now);
    if (record.failedAt.length >= LOGIN_FAILURE_LIMIT) {
      record.lockedUntil = now + LOGIN_LOCKOUT_MS;
    }
  }
  return true;
}

export function createSession(db, user, remember = false) {
  const token = randomBytes(32).toString('hex');
  const createdAt = Date.now();
  db.sessions ||= [];
  db.sessions = db.sessions.filter(item => item.expiresAt > createdAt);
  db.sessions.push({
    token,
    userId: user.id,
    createdAt,
    remember,
    expiresAt: createdAt + (remember ? REMEMBERED_SESSION_DAYS * DAY_MS : DAY_MS)
  });
  return token;
}

export async function register(req, res) {
  const input = req.body;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin đăng ký không hợp lệ.');
  }
  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim();
  const password = String(input.password || '');
  if (name.length < 2) throw new HttpError(400, 'VALIDATION_ERROR', 'Họ và tên phải có ít nhất 2 ký tự.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'VALIDATION_ERROR', 'Email không hợp lệ.');
  if (!/^[0-9+ ()-]{9,16}$/.test(phone) || normalizePhone(phone).length < 9) throw new HttpError(400, 'VALIDATION_ERROR', 'Số điện thoại không hợp lệ.');
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Mật khẩu phải có từ 12 đến 128 ký tự.');
  }
  const credentials = await hashPassword(password);
  const user = {
    id: `user-${Date.now()}-${randomBytes(4).toString('hex')}`,
    name, email, phone, role: 'customer',
    passwordHash: credentials.hash,
    passwordSalt: credentials.salt,
    createdAt: new Date().toISOString()
  };
  let token;
  await updateDb(db => {
    db.users ||= [];
    if (db.users.some(existing =>
      String(existing.email || '').toLowerCase() === email ||
      (existing.phone && normalizePhone(existing.phone) === normalizePhone(phone))
    )) {
      throw new HttpError(409, 'ACCOUNT_EXISTS', 'Email hoặc số điện thoại đã được sử dụng.');
    }
    db.users.push(user);
    token = createSession(db, user);
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  sendSuccess(res, 201, { token, user: publicUser });
}

export async function login(req, res, db) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin đăng nhập không hợp lệ.');
  }
  const identity = String(req.body.email || req.body.identity || '').trim();
  if (!identity || identity.length > 254) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin đăng nhập không hợp lệ.');
  }
  const email = identity.toLowerCase();
  const phone = normalizePhone(identity);
  const password = String(req.body.password || '');
  const user = (db.users || []).find(item => String(item.email || '').toLowerCase() === email || (phone && normalizePhone(item.phone || '') === phone));
  const attemptKeys = getLoginAttemptKeys(identity, user);
  if (isLoginLocked(db, attemptKeys)) throw loginRateLimitError();
  const passwordMatches = Boolean(user?.passwordHash && user?.passwordSalt)
    && await verifyPassword(password, user.passwordHash, user.passwordSalt);
  if (!passwordMatches) {
    if (user) {
      let attemptRecorded;
      await updateDb(current => {
        attemptRecorded = recordFailedLogin(current, attemptKeys, Date.now());
      });
      if (!attemptRecorded) throw loginRateLimitError();
    }
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
  }
  let token;
  await updateDb(current => {
    if (isLoginLocked(current, attemptKeys)) throw loginRateLimitError();
    current.authLoginAttempts ||= {};
    for (const key of attemptKeys) delete current.authLoginAttempts[key];
    const currentUser = (current.users || []).find(item => item.id === user.id);
    if (!currentUser) throw new HttpError(401, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
    token = createSession(current, currentUser, req.body.remember === true);
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  sendSuccess(res, 200, { token, user: publicUser });
}
