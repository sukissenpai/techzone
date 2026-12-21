import { randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { readDb, updateDb } from '../utils/db.js';
import { requireAuth } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';

const otpLifetime = 10 * 60 * 1000;
const otpCooldown = 60 * 1000;
const attemptsLimit = 5;

function mailer() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) throw new HttpError(503, 'EMAIL_OTP_NOT_CONFIGURED', 'Gmail SMTP chưa được cấu hình. Hãy thêm SMTP_USER và Gmail App Password vào biến môi trường backend.');
  return nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port: Number(process.env.SMTP_PORT || 465), secure: Number(process.env.SMTP_PORT || 465) === 465, auth: { user, pass } });
}

export async function sendProfileEmailOtp(req, res) {
  const { user } = await requireAuth(req, readDb);
  const input = await readJson(req);
  const email = String(input.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Email mới không hợp lệ.');
  if (email === String(user.email || '').toLowerCase()) throw new HttpError(400, 'EMAIL_UNCHANGED', 'Email mới trùng email hiện tại.');
  const now = Date.now();
  const state = await readDb();
  const previous = state.profileEmailOtps?.[user.id];
  if (previous && now - previous.sentAt < otpCooldown) throw new HttpError(429, 'OTP_COOLDOWN', 'Vui lòng đợi một phút trước khi gửi mã mới.');
  if ((state.users || []).some(item => item.id !== user.id && String(item.email || '').toLowerCase() === email)) throw new HttpError(409, 'EMAIL_IN_USE', 'Email này đã được tài khoản khác sử dụng.');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await mailer().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: email, subject: 'Mã xác nhận thay đổi email TechZone', text: `Mã xác nhận email TechZone của bạn là ${code}. Mã hết hạn sau 10 phút. Nếu bạn không yêu cầu thay đổi, hãy bỏ qua email này.` });
  await updateDb(db => { db.profileEmailOtps ||= {}; db.profileEmailOtps[user.id] = { email, code, sentAt: now, expiresAt: now + otpLifetime, attempts: 0 }; });
  return sendSuccess(res, 200, { sent: true, expiresIn: otpLifetime / 1000 });
}

export async function updateProfile(req, res) {
  const { user } = await requireAuth(req, readDb);
  const input = await readJson(req);
  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'INVALID_NAME', 'Họ tên cần từ 2 đến 100 ký tự.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Email không hợp lệ.');
  if (phone && (!/^[0-9+ ()-]{9,16}$/.test(phone) || phone.replace(/\D/g, '').length < 9)) throw new HttpError(400, 'INVALID_PHONE', 'Số điện thoại không hợp lệ.');
  if (email !== String(user.email || '').toLowerCase()) {
    const otp = (await readDb()).profileEmailOtps?.[user.id];
    const code = String(input.emailOtp || '');
    if (!otp || otp.email !== email || otp.expiresAt <= Date.now() || otp.attempts >= attemptsLimit) throw new HttpError(400, 'EMAIL_OTP_REQUIRED', 'Hãy gửi mã xác nhận email mới trước khi lưu.');
    if (!/^\d{6}$/.test(code) || !timingSafeEqual(Buffer.from(code), Buffer.from(otp.code))) {
      await updateDb(db => { const entry = db.profileEmailOtps?.[user.id]; if (entry) entry.attempts += 1; });
      throw new HttpError(400, 'EMAIL_OTP_INVALID', 'Mã OTP không đúng hoặc đã hết hạn.');
    }
  }
  if (phone !== String(user.phone || '')) throw new HttpError(503, 'PHONE_OTP_NOT_CONFIGURED', 'Chưa tích hợp nhà cung cấp SMS nên chưa thể đổi số điện thoại.');
  const publicUser = await updateDb(db => {
    db.users ||= [];
    if (db.users.some(item => item.id !== user.id && String(item.email || '').toLowerCase() === email)) throw new HttpError(409, 'EMAIL_IN_USE', 'Email này đã được tài khoản khác sử dụng.');
    const current = db.users.find(item => item.id === user.id);
    if (!current) throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
    current.name = name;
    current.email = email;
    current.phone = phone;
    if (email !== String(user.email || '').toLowerCase()) { current.emailVerified = true; delete db.profileEmailOtps?.[user.id]; }
    const { passwordHash, passwordSalt, ...safe } = current;
    return safe;
  });
  return sendSuccess(res, 200, publicUser);
}
