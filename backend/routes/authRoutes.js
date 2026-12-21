import { readJson, sendSuccess } from '../utils/http.js';
import { getBearerToken, requireAuth } from '../utils/auth.js';
import { readDb, updateDb } from '../utils/db.js';
import { register, login } from '../controllers/authController.js';
import { googleLogin } from '../controllers/googleAuthController.js';
import { sendProfileEmailOtp, sendProfilePhoneOtp, updateProfile } from '../controllers/profileController.js';
import { requestPasswordReset, resetPassword } from '../controllers/passwordResetController.js';

export async function handleAuth(req, res, path) {
  if (path === '/api/auth/google/config' && req.method === 'GET') {
    return sendSuccess(res, 200, { clientId: process.env.GOOGLE_CLIENT_ID || '' });
  }
  if (path === '/api/auth/google' && req.method === 'POST') {
    req.body = await readJson(req);
    return googleLogin(req, res);
  }
  if (path === '/api/auth/register' && req.method === 'POST') {
    req.body = await readJson(req);
    return register(req, res);
  }
  if (path === '/api/auth/login' && req.method === 'POST') {
    req.body = await readJson(req);
    return login(req, res, await readDb());
  }
  if (path === '/api/auth/password-reset/request' && req.method === 'POST') return requestPasswordReset(req, res);
  if (path === '/api/auth/password-reset' && req.method === 'POST') return resetPassword(req, res);
  if (path === '/api/auth/me' && req.method === 'GET') {
    const { user } = await requireAuth(req, readDb);
    const { passwordHash, passwordSalt, ...publicUser } = user;
    return sendSuccess(res, 200, publicUser);
  }
  if (path === '/api/auth/profile/email-otp' && req.method === 'POST') return sendProfileEmailOtp(req, res);
  if (path === '/api/auth/profile/phone-otp' && req.method === 'POST') return sendProfilePhoneOtp(req, res);
  if (path === '/api/auth/profile' && req.method === 'PATCH') return updateProfile(req, res);
  if (path === '/api/auth/logout' && req.method === 'POST') {
    await requireAuth(req, readDb);
    const token = getBearerToken(req);
    await updateDb(db => {
      db.sessions = (db.sessions || []).filter(session => session.token !== token);
    });
    return sendSuccess(res, 200, { loggedOut: true });
  }
  return false;
}
