import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendError, sendSuccess, HttpError } from './utils/http.js';
import { handleProducts } from './routes/productRoutes.js';
import { handleAuth } from './routes/authRoutes.js';
import { handleOrders } from './routes/orderRoutes.js';
import { handleAdmin } from './routes/adminRoutes.js';
import { handleReviews } from './routes/reviewRoutes.js';
import { handleUserData } from './routes/userDataRoutes.js';
import { handleProductReviews } from './routes/productReviewRoutes.js';
import { handleChat } from './routes/chatRoutes.js';
import { handleSupport } from './routes/supportRoutes.js';
import { initializeDatabase, usesPostgres } from './utils/db.js';
import { loadEnv } from './utils/env.js';
import { expirePendingPayments, handlePayments } from './controllers/paymentController.js';

const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;
const backendDir = resolve(fileURLToPath(new URL('.', import.meta.url)));
const frontendDir = resolve(backendDir, '..', 'frontend');

await initializeDatabase();

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
};

async function serveFrontend(req, res, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;

  const relativePath = path === '/'
    ? 'index.html'
    : path.startsWith('/frontend/')
      ? path.slice('/frontend/'.length)
      : path.slice(1);

  if (!relativePath) return false;

  let filePath = resolve(frontendDir, relativePath);
  if (filePath !== frontendDir && !filePath.startsWith(frontendDir + sep)) return false;

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) filePath = resolve(filePath, 'index.html');
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

await loadEnv();
const port = Number(process.env.PORT || 3000);
const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && (localOrigin.test(origin) || allowedOrigins.has(origin))) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname.replace(/\/$/, '') || '/';
  req.urlObject = url;

  try {
    if (path === '/api/health' && req.method === 'GET') {
      sendSuccess(res, 200, { ok: true, service: 'TechZone API', storage: usesPostgres() ? 'postgresql' : 'json' });
      return;
    }
    if (await handlePayments(req, res, path) !== false) return;
    if (await handleAuth(req, res, path) !== false) return;
    if (await handleUserData(req, res, path) !== false) return;
    if (await handleProducts(req, res, path) !== false) return;
    if (await handleProductReviews(req, res, path) !== false) return;
    if (await handleChat(req, res, path) !== false) return;
    if (await handleSupport(req, res, path) !== false) return;
    if (await handleOrders(req, res, path) !== false) return;
    if (await handleReviews(req, res, path) !== false) return;
    if (await handleAdmin(req, res, path) !== false) return;
    if (await serveFrontend(req, res, path)) return;
    throw new HttpError(404, 'API_NOT_FOUND', 'Không tìm thấy API.');
  } catch (error) {
    if (error instanceof HttpError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Lỗi máy chủ.');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`TechZone API đang chạy tại http://127.0.0.1:${port}`);
});

const paymentExpiryTimer = setInterval(() => {
  expirePendingPayments().catch(error => console.error('Không thể hết hạn đơn chờ thanh toán:', error));
}, 60_000);
paymentExpiryTimer.unref();
expirePendingPayments().catch(error => console.error('Không thể kiểm tra đơn chờ thanh toán:', error));
