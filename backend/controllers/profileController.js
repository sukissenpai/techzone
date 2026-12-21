import { randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { readDb, updateDb } from '../utils/db.js';
import { requireAuth } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';
import { normalizeEmail, normalizePhone } from '../utils/contact.js';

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
  if (user.googleId || user.provider === 'google') throw new HttpError(403, 'GOOGLE_EMAIL_IMMUTABLE', 'Email của tài khoản đăng nhập bằng Google không thể thay đổi.');
  const input = await readJson(req);
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Email mới không hợp lệ.');
  if (email === normalizeEmail(user.email)) throw new HttpError(400, 'EMAIL_UNCHANGED', 'Email mới trùng email hiện tại.');
  const now = Date.now();
  const state = await readDb();
  const previous = state.profileEmailOtps?.[user.id];
  if (previous && now - previous.sentAt < otpCooldown) throw new HttpError(429, 'OTP_COOLDOWN', 'Vui lòng đợi một phút trước khi gửi mã mới.');
  if ((state.users || []).some(item => item.id !== user.id && normalizeEmail(item.email) === email)) throw new HttpError(409, 'EMAIL_IN_USE', 'Email này đã được tài khoản khác sử dụng.');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await mailer().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: email, subject: 'Mã xác nhận thay đổi email TechZone', text: `Mã xác nhận email TechZone của bạn là ${code}. Mã hết hạn sau 10 phút. Nếu bạn không yêu cầu thay đổi, hãy bỏ qua email này.` });
  await updateDb(db => { db.profileEmailOtps ||= {}; db.profileEmailOtps[user.id] = { email, code, sentAt: now, expiresAt: now + otpLifetime, attempts: 0 }; });
  return sendSuccess(res, 200, { sent: true, expiresIn: otpLifetime / 1000 });
}

export async function sendProfilePhoneOtp(req, res) {
  const { user } = await requireAuth(req, readDb);
  const input = await readJson(req);
  const phone = String(input.phone || '').trim();
  const phoneKey = normalizePhone(phone);
  if (!/^[0-9+ ()-]{9,16}$/.test(phone) || phoneKey.length < 9 || phoneKey.length > 15) throw new HttpError(400, 'INVALID_PHONE', 'Số điện thoại mới không hợp lệ.');
  if (phoneKey === normalizePhone(user.phone)) throw new HttpError(400, 'PHONE_UNCHANGED', 'Số điện thoại mới trùng số hiện tại.');
  const state = await readDb();
  if ((state.users || []).some(item => item.id !== user.id && normalizePhone(item.phone) === phoneKey)) throw new HttpError(409, 'PHONE_IN_USE', 'Số điện thoại này đã được tài khoản khác sử dụng.');
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!sid || !token || !serviceSid) throw new HttpError(503, 'SMS_OTP_NOT_CONFIGURED', 'Twilio Verify chưa được cấu hình. Thêm TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN và TWILIO_VERIFY_SERVICE_SID vào biến môi trường.');
  const now = Date.now();
  const previous = state.profilePhoneOtps?.[user.id];
  if (previous && now - previous.sentAt < otpCooldown) throw new HttpError(429, 'OTP_COOLDOWN', 'Vui lòng đợi một phút trước khi gửi mã mới.');
  const digits = phone.replace(/\D/g, '');
  const e164 = phone.startsWith('+') ? `+${digits}` : digits.startsWith('0') ? `+84${digits.slice(1)}` : `+${digits}`;
  const body = new URLSearchParams({ To: e164, Channel: 'sms' });
  const response = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/Verifications`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(10000) });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    const twilioCode = Number(failure.code) || 0;
    const explanations = {
      20003: 'Twilio từ chối xác thực. Kiểm tra TWILIO_ACCOUNT_SID và TWILIO_AUTH_TOKEN rồi khởi động lại backend.',
      21211: 'Twilio báo số nhận không hợp lệ. Nhập số có mã quốc gia Việt Nam, ví dụ +849xxxxxxxx.',
      21408: 'Twilio đang tắt quyền SMS tới Việt Nam. Bật Vietnam trong Messaging Geographic Permissions của Twilio.',
      21608: 'Tài khoản Twilio trial chỉ gửi được tới số đã xác minh trong Twilio Console. Hãy xác minh số nhận rồi thử lại.',
      21614: 'Twilio không thể gửi SMS tới số nhận này. Kiểm tra số và khả năng nhận SMS.',
      572002: 'Số nhận chưa được thêm làm verified recipient trong Twilio trial.',
      60200: 'Twilio Verify không chấp nhận số điện thoại. Hãy dùng số theo định dạng quốc tế, ví dụ +849xxxxxxxx.',
      60203: 'Twilio Verify đã đạt giới hạn gửi mã. Chờ rồi thử lại.',
      60205: 'Twilio Verify không hỗ trợ gửi SMS tới loại số điện thoại này.',
      60212: 'Không tìm thấy Verify Service. Kiểm tra TWILIO_VERIFY_SERVICE_SID.'
    };
    const explanation = explanations[twilioCode] || `Twilio từ chối gửi SMS${twilioCode ? ` (mã ${twilioCode})` : ''}${failure.message ? `: ${failure.message}` : '.'}`;
    throw new HttpError(502, 'SMS_SEND_FAILED', explanation);
  }
  await updateDb(db => { db.profilePhoneOtps ||= {}; db.profilePhoneOtps[user.id] = { phone: phoneKey, sentAt: now, expiresAt: now + otpLifetime, attempts: 0 }; });
  return sendSuccess(res, 200, { sent: true, expiresIn: otpLifetime / 1000 });
}

export async function updateProfile(req, res) {
  const { user } = await requireAuth(req, readDb);
  const input = await readJson(req);
  const name = String(input.name || '').trim();
  const email = normalizeEmail(input.email);
  const phone = String(input.phone || '').trim();
  const emailChanged = email !== normalizeEmail(user.email);
  const phoneChanged = normalizePhone(phone) !== normalizePhone(user.phone);
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'INVALID_NAME', 'Họ tên cần từ 2 đến 100 ký tự.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Email không hợp lệ.');
  if ((user.googleId || user.provider === 'google') && emailChanged) {
    throw new HttpError(403, 'GOOGLE_EMAIL_IMMUTABLE', 'Email của tài khoản đăng nhập bằng Google không thể thay đổi.');
  }
  if (phone && (!/^[0-9+ ()-]{9,16}$/.test(phone) || phone.replace(/\D/g, '').length < 9)) throw new HttpError(400, 'INVALID_PHONE', 'Số điện thoại không hợp lệ.');
  if (emailChanged) {
    const otp = (await readDb()).profileEmailOtps?.[user.id];
    const code = String(input.emailOtp || '');
    if (!otp || otp.email !== email || otp.expiresAt <= Date.now() || otp.attempts >= attemptsLimit) throw new HttpError(400, 'EMAIL_OTP_REQUIRED', 'Hãy gửi mã xác nhận email mới trước khi lưu.');
    if (!/^\d{6}$/.test(code) || !timingSafeEqual(Buffer.from(code), Buffer.from(otp.code))) {
      await updateDb(db => { const entry = db.profileEmailOtps?.[user.id]; if (entry) entry.attempts += 1; });
      throw new HttpError(400, 'EMAIL_OTP_INVALID', 'Mã OTP không đúng hoặc đã hết hạn.');
    }
  }
  if (phoneChanged) {
    const otp = (await readDb()).profilePhoneOtps?.[user.id];
    const code = String(input.phoneOtp || '');
    if (!otp || otp.phone !== normalizePhone(phone) || otp.expiresAt <= Date.now() || otp.attempts >= attemptsLimit) throw new HttpError(400, 'PHONE_OTP_REQUIRED', 'Hãy gửi mã xác nhận tới số điện thoại mới trước khi lưu.');
    if (!/^\d{4,10}$/.test(code)) {
      await updateDb(db => { const entry = db.profilePhoneOtps?.[user.id]; if (entry) entry.attempts += 1; });
      throw new HttpError(400, 'PHONE_OTP_INVALID', 'Mã OTP điện thoại không đúng hoặc đã hết hạn.');
    }
    const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token || !serviceSid) throw new HttpError(503, 'SMS_OTP_NOT_CONFIGURED', 'Twilio Verify chưa được cấu hình đầy đủ trong backend/.env.');
    const digits = phone.replace(/\D/g, '');
    const e164 = phone.startsWith('+') ? `+${digits}` : digits.startsWith('0') ? `+84${digits.slice(1)}` : `+${digits}`;
    const body = new URLSearchParams({ To: e164, Code: code });
    const response = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/VerificationCheck`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(10000) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.status !== 'approved') {
      await updateDb(db => { const entry = db.profilePhoneOtps?.[user.id]; if (entry) entry.attempts += 1; });
      if (!response.ok && Number(result.code) === 60202) throw new HttpError(400, 'PHONE_OTP_INVALID', 'Mã OTP điện thoại đã vượt quá số lần thử. Hãy gửi mã mới.');
      if (!response.ok && Number(result.code) === 60212) throw new HttpError(503, 'SMS_OTP_NOT_CONFIGURED', 'Không tìm thấy Twilio Verify Service. Kiểm tra TWILIO_VERIFY_SERVICE_SID.');
      if (!response.ok) throw new HttpError(502, 'SMS_VERIFY_FAILED', `Twilio Verify không xác minh được mã${result.code ? ` (mã ${result.code})` : ''}.`);
      throw new HttpError(400, 'PHONE_OTP_INVALID', 'Mã OTP điện thoại không đúng hoặc đã hết hạn.');
    }
  }
  const publicUser = await updateDb(db => {
    db.users ||= [];
    if (db.users.some(item => item.id !== user.id && normalizeEmail(item.email) === email)) throw new HttpError(409, 'EMAIL_IN_USE', 'Email này đã được tài khoản khác sử dụng.');
    if (phone && db.users.some(item => item.id !== user.id && normalizePhone(item.phone) === normalizePhone(phone))) throw new HttpError(409, 'PHONE_IN_USE', 'Số điện thoại này đã được tài khoản khác sử dụng.');
    const current = db.users.find(item => item.id === user.id);
    if (!current) throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
    current.name = name;
    current.email = email;
    current.phone = phone;
    if (emailChanged) { current.emailVerified = true; delete db.profileEmailOtps?.[user.id]; }
    if (phoneChanged) { current.phoneVerified = true; delete db.profilePhoneOtps?.[user.id]; }
    const { passwordHash, passwordSalt, ...safe } = current;
    return safe;
  });
  return sendSuccess(res, 200, publicUser);
}
