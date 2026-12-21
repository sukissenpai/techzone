import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { hashPassword } from '../utils/auth.js';
import { normalizeEmail } from '../utils/contact.js';
import { readDb, updateDb } from '../utils/db.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';

const otpLifetime = 10 * 60 * 1000;
const otpCooldown = 60 * 1000;
const attemptsLimit = 5;
const passwordMinLength = 12;
const passwordMaxLength = 128;

function emailKey(email) {
  return createHash('sha256').update(email).digest('hex');
}

function mailer() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    throw new HttpError(503, 'EMAIL_OTP_NOT_CONFIGURED', 'Gmail SMTP chưa được cấu hình. Hãy thêm SMTP_USER và SMTP_PASS vào backend/.env.');
  }
  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass }
  });
}

export async function requestPasswordReset(req, res) {
  const input = await readJson(req);
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HttpError(400, 'INVALID_EMAIL', 'Hãy nhập địa chỉ email hợp lệ.');
  }

  const db = await readDb();
  const registeredUser = (db.users || []).find(item => normalizeEmail(item.email) === email);
  if (!registeredUser) throw new HttpError(404, 'EMAIL_NOT_REGISTERED', 'Email này chưa được đăng ký tài khoản TechZone.');
  if (!registeredUser.passwordHash || !registeredUser.passwordSalt) {
    throw new HttpError(400, 'PASSWORD_RESET_NOT_AVAILABLE', 'Tài khoản này đăng nhập bằng Google. Hãy tiếp tục với Google để đăng nhập.');
  }
  const user = registeredUser;
  const key = emailKey(email);
  const previous = db.passwordResetOtps?.[key];
  const now = Date.now();
  if (previous && now - previous.sentAt < otpCooldown) {
    return sendSuccess(res, 200, { sent: true, expiresIn: otpLifetime / 1000 });
  }

  // Always return the same success response so this endpoint does not reveal registered emails.
  if (user) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await mailer().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'Mã khôi phục mật khẩu TechZone',
      text: `Mã xác nhận đặt lại mật khẩu TechZone của bạn là ${code}. Mã hết hạn sau 10 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`
    });
    await updateDb(current => {
      current.passwordResetOtps ||= {};
      current.passwordResetOtps[key] = { userId: user.id, code, sentAt: now, expiresAt: now + otpLifetime, attempts: 0 };
    });
  }

  return sendSuccess(res, 200, { sent: true, expiresIn: otpLifetime / 1000 });
}

export async function resetPassword(req, res) {
  const input = await readJson(req);
  const email = normalizeEmail(input.email);
  const code = String(input.otp || '').trim();
  const password = String(input.password || '');
  const passwordConfirm = String(input.passwordConfirm || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HttpError(400, 'INVALID_EMAIL', 'Hãy nhập địa chỉ email hợp lệ.');
  }
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'OTP_INVALID', 'Mã OTP gồm 6 chữ số.');
  if (password.length < passwordMinLength || password.length > passwordMaxLength) {
    throw new HttpError(400, 'INVALID_PASSWORD', 'Mật khẩu mới phải có từ 12 đến 128 ký tự.');
  }
  if (passwordConfirm !== password) {
    throw new HttpError(400, 'PASSWORD_MISMATCH', 'Mật khẩu mới và mật khẩu xác nhận không khớp.');
  }

  const key = emailKey(email);
  const db = await readDb();
  const reset = db.passwordResetOtps?.[key];
  const user = (db.users || []).find(item => item.id === reset?.userId && normalizeEmail(item.email) === email);
  if (!reset || !user || reset.expiresAt <= Date.now() || reset.attempts >= attemptsLimit) {
    throw new HttpError(400, 'OTP_EXPIRED', 'Mã OTP không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi mã mới.');
  }

  const correct = Buffer.from(reset.code);
  const received = Buffer.from(code);
  if (correct.length !== received.length || !timingSafeEqual(correct, received)) {
    await updateDb(current => {
      const entry = current.passwordResetOtps?.[key];
      if (entry) entry.attempts += 1;
    });
    throw new HttpError(400, 'OTP_INVALID', 'Mã OTP không đúng.');
  }

  const credentials = await hashPassword(password);
  await updateDb(current => {
    const entry = current.passwordResetOtps?.[key];
    const currentUser = (current.users || []).find(item => item.id === reset.userId && normalizeEmail(item.email) === email);
    if (!entry || entry.code !== reset.code || entry.expiresAt <= Date.now() || entry.attempts >= attemptsLimit || !currentUser) {
      throw new HttpError(400, 'OTP_EXPIRED', 'Mã OTP không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi mã mới.');
    }
    currentUser.passwordHash = credentials.hash;
    currentUser.passwordSalt = credentials.salt;
    delete current.passwordResetOtps[key];
    current.sessions = (current.sessions || []).filter(session => session.userId !== currentUser.id);
  });

  return sendSuccess(res, 200, { reset: true, message: 'Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.' });
}
