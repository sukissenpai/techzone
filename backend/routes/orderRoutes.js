import { readDb } from '../utils/db.js';
import { requireAuth } from '../utils/auth.js';
import { readJson, sendSuccess } from '../utils/http.js';
import { createOrder, quoteOrder } from '../controllers/orderController.js';
import { lookupOrder } from '../controllers/orderLookupController.js';

export async function handleOrders(req, res, path) {
  if (path === '/api/orders/quote' && req.method === 'POST') {
    req.body = await readJson(req);
    return quoteOrder(req, res);
  }
  if (path === '/api/orders/mine' && req.method === 'GET') {
    const { db, user } = await requireAuth(req, readDb);
    const orders = (db.orders || [])
      .filter(order => order.customerUserId === user.id)
      .sort((left, right) => new Date(right.date) - new Date(left.date));
    return sendSuccess(res, 200, orders);
  }
  if (path === '/api/orders' && req.method === 'POST') {
    req.body = await readJson(req);
    return createOrder(req, res);
  }
  if (path === '/api/orders/lookup' && req.method === 'GET') return lookupOrder(req, res);
  return false;
}
