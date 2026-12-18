import { randomBytes } from 'node:crypto';
import { createSession } from './authController.js';
import { updateDb } from '../utils/db.js';
import { HttpError, sendSuccess } from '../utils/http.js';

export async function verifyGoogleCredential(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new HttpError(503, 'GOOGLE_AUTH_NOT_CONFIGURED', 'Đăng nhập Google chưa được cấu hình.');
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 8192) {
    throw new HttpError(400, 'INVALID_GOOGLE_CREDENTIAL', 'Thông tin đăng nhập Google không hợp lệ.');
  }

  let response;
  try {
    const url = new URL('https://oauth2.googleapis.com/tokeninfo');
    url.searchParams.set('id_token', credential);
    response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new HttpError(502, 'GOOGLE_AUTH_UNAVAILABLE', 'Không thể xác minh với Google. Vui lòng thử lại.');
  }
  if (!response.ok) throw new HttpError(401, 'INVALID_GOOGLE_CREDENTIAL', 'Thông tin đăng nhập Google không hợp lệ.');

  let claims;
  try {
    claims = await response.json();
  } catch {
    throw new HttpError(502, 'GOOGLE_AUTH_INVALID_RESPONSE', 'Google trả về phản hồi xác minh không hợp lệ.');
  }
  const issuerValid = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  const expiryValid = Number.isFinite(Number(claims.exp)) && Number(claims.exp) * 1000 > Date.now();
  if (!issuerValid || claims.aud !== clientId || !expiryValid || !claims.sub || ![true, 'true'].includes(claims.email_verified)) {
    throw new HttpError(401, 'INVALID_GOOGLE_CREDENTIAL', 'Tài khoản Google chưa được xác minh hoặc thông tin token không hợp lệ.');
  }
  const email = String(claims.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(401, 'INVALID_GOOGLE_CREDENTIAL', 'Google không cung cấp email hợp lệ.');
  }
  return {
    googleId: String(claims.sub),
    email,
    name: String(claims.name || email.split('@')[0]).trim(),
    avatar: typeof claims.picture === 'string' ? claims.picture : ''
  };
}

export async function googleLogin(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin đăng nhập không hợp lệ.');
  }
  const identity = await verifyGoogleCredential(req.body.credential);
  const { user, token } = await updateDb(db => {
    db.users ||= [];
    let user = db.users.find(item => item.googleId === identity.googleId);

    if (!user) {
      user = db.users.find(item => String(item.email || '').toLowerCase() === identity.email);
      if (user) {
        user.googleId = identity.googleId;
        user.emailVerified = true;
        user.avatar ||= identity.avatar;
        user.provider ||= 'local';
      } else {
        user = {
          id: `user-${Date.now()}-${randomBytes(4).toString('hex')}`,
          name: identity.name,
          email: identity.email,
          phone: '',
          role: 'customer',
          googleId: identity.googleId,
          avatar: identity.avatar,
          provider: 'google',
          emailVerified: true,
          createdAt: new Date().toISOString()
        };
        db.users.push(user);
      }
    }

    user.emailVerified = true;
    return { user, token: createSession(db, user) };
  });
  const { passwordHash, passwordSalt, ...publicUser } = user;
  return sendSuccess(res, 200, { token, user: publicUser });
}
