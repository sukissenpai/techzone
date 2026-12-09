import { readJson } from '../utils/http.js';
import { createOrder } from '../controllers/orderController.js';
import { lookupOrder } from '../controllers/orderLookupController.js';

export async function handleOrders(req, res, path) {
  if (path === '/api/orders' && req.method === 'POST') {
    req.body = await readJson(req);
    return createOrder(req, res);
  }
  if (path === '/api/orders/lookup' && req.method === 'GET') return lookupOrder(req, res);
  return false;
}
