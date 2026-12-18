import { randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '../utils/auth.js';
import { HttpError, sendSuccess } from '../utils/http.js';
import { updateDb } from '../utils/db.js';

function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
}

export function createSession(db, user) {
  const token = randomBytes(32).toString('hex');
  db.sessions ||= [];
  db.sessions = db.sessions.filter(item => item.expiresAt > Date.now());
  db.sessions.push({ token, userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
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
  if (password.length < 6) throw new HttpError(400, 'VALIDATION_ERROR', 'Mật khẩu phải có ít nhất 6 ký tự.');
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
  const email = identity.toLowerCase();
  const phone = normalizePhone(identity);
  const password = String(req.body.password || '');
  const user = (db.users || []).find(item => String(item.email || '').toLowerCase() === email || (phone && normalizePhone(item.phone || '') === phone));
  if (!user || !(await verifyPassword(password, user.passwordHash, user.passwordSalt))) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
  }
  let token;
  await updateDb(current => {
    const currentUser = (current.users || []).find(item => item.id === user.id);
    if (!currentUser) throw new HttpError(401, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
    token = createSession(current, currentUser);
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  sendSuccess(res, 200, { token, user: publicUser });
}
