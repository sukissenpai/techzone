import { createServer } from 'node:http';
import { sendError, sendSuccess, HttpError } from './utils/http.js';
import { handleProducts } from './routes/productRoutes.js';
import { handleAuth } from './routes/authRoutes.js';
import { handleOrders } from './routes/orderRoutes.js';
import { handleAdmin } from './routes/adminRoutes.js';
import { handlePayments, expirePendingPayments } from './controllers/paymentController.js';
import { loadEnv } from './utils/env.js';

const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;

await loadEnv();
const port = Number(process.env.PORT || 3000);
const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && (localOrigin.test(origin) || allowedOrigins.has(origin))) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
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
      sendSuccess(res, 200, { ok: true, service: 'TechZone API' });
      return;
    }
    if (await handlePayments(req, res, path) !== false) return;
    if (await handleAuth(req, res, path) !== false) return;
    if (await handleProducts(req, res, path) !== false) return;
    if (await handleOrders(req, res, path) !== false) return;
    if (await handleAdmin(req, res, path) !== false) return;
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
