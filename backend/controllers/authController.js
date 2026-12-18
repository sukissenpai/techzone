import { randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '../utils/auth.js';
import { HttpError, sendSuccess } from '../utils/http.js';
import { updateDb } from '../utils/db.js';

export async function register(req, res) {
  const input = req.body;
  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim();
  const password = String(input.password || '');
  if (name.length < 2) throw new HttpError(400, 'VALIDATION_ERROR', 'Họ và tên phải có ít nhất 2 ký tự.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'VALIDATION_ERROR', 'Email không hợp lệ.');
  if (phone.length < 9) throw new HttpError(400, 'VALIDATION_ERROR', 'Số điện thoại không hợp lệ.');
  if (password.length < 6) throw new HttpError(400, 'VALIDATION_ERROR', 'Mật khẩu phải có ít nhất 6 ký tự.');
  const credentials = await hashPassword(password);
  const user = {
    id: `user-${Date.now()}-${randomBytes(4).toString('hex')}`,
    name, email, phone, role: 'customer',
    passwordHash: credentials.hash,
    passwordSalt: credentials.salt,
    createdAt: new Date().toISOString()
  };
  await updateDb(db => {
    db.users ||= [];
    if (db.users.some(existing => existing.email === email)) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'Email đã được sử dụng.');
    }
    db.users.push(user);
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  sendSuccess(res, 201, { user: publicUser });
}

export async function login(req, res, db) {
  const email = String(req.body.email || req.body.identity || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = (db.users || []).find(item => item.email === email);
  if (!user || !(await verifyPassword(password, user.passwordHash, user.passwordSalt))) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
  }
  const token = randomBytes(32).toString('hex');
  await updateDb(current => {
    current.sessions ||= [];
    current.sessions = current.sessions.filter(item => item.expiresAt > Date.now());
    current.sessions.push({ token, userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  sendSuccess(res, 200, { token, user: publicUser });
}
