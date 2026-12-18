import { readJson, HttpError, sendSuccess } from '../utils/http.js';
import { getBearerToken, requireAuth } from '../utils/auth.js';
import { readDb, writeDb } from '../utils/db.js';
import { register, login } from '../controllers/authController.js';
import { googleLogin } from '../controllers/googleAuthController.js';

export async function handleAuth(req, res, path) {
  if (path === '/api/auth/google/config' && req.method === 'GET') {
    return sendSuccess(res, 200, { clientId: process.env.GOOGLE_CLIENT_ID || '' });
  }
  if (path === '/api/auth/google' && req.method === 'POST') {
    req.body = await readJson(req);
    return googleLogin(req, res, await readDb());
  }
  if (path === '/api/auth/register' && req.method === 'POST') {
    req.body = await readJson(req);
    return register(req, res, await readDb());
  }
  if (path === '/api/auth/login' && req.method === 'POST') {
    req.body = await readJson(req);
    return login(req, res, await readDb());
  }
  if (path === '/api/auth/me' && req.method === 'GET') {
    const { user } = await requireAuth(req, readDb);
    const { passwordHash, passwordSalt, ...publicUser } = user;
    return sendSuccess(res, 200, publicUser);
  }
  if (path === '/api/auth/logout' && req.method === 'POST') {
    const { db } = await requireAuth(req, readDb);
    const token = getBearerToken(req);
    db.sessions = (db.sessions || []).filter(session => session.token !== token);
    await writeDb(db);
    return sendSuccess(res, 200, { loggedOut: true });
  }
  return false;
}
