import { readJson, HttpError } from '../utils/http.js';
import { requireAuth } from '../utils/auth.js';
import { readDb, writeDb } from '../utils/db.js';
import { register, login } from '../controllers/authController.js';

export async function handleAuth(req, res, path) {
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
    const { sendSuccess } = await import('../utils/http.js');
    return sendSuccess(res, 200, publicUser);
  }
  return false;
}
