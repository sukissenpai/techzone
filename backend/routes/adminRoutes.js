import { readDb, writeDb } from '../utils/db.js';
import { requireAdmin } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';

export async function handleAdmin(req, res, path) {
  if (!path.startsWith('/api/admin')) return false;
  const { db } = await requireAdmin(req, readDb);

  if (path === '/api/admin/bootstrap' && req.method === 'GET') return sendSuccess(res, 200, db);
  if (path === '/api/admin/summary' && req.method === 'GET') return sendSuccess(res, 200, db.summary);
  if (path === '/api/admin/products' && req.method === 'GET') return sendSuccess(res, 200, db.products);
  if (path === '/api/admin/orders' && req.method === 'GET') return sendSuccess(res, 200, db.orders);
  if (path === '/api/admin/customers' && req.method === 'GET') return sendSuccess(res, 200, db.customers);
  if (path === '/api/admin/categories' && req.method === 'GET') return sendSuccess(res, 200, db.categories);
  if (path === '/api/admin/promotions' && req.method === 'GET') return sendSuccess(res, 200, db.promotions);
  if (path === '/api/admin/settings' && req.method === 'GET') return sendSuccess(res, 200, db.settings);

  if (path === '/api/admin/products' && req.method === 'POST') {
    const input = await readJson(req);
    if (!input.name || !input.category || !Number.isFinite(Number(input.price)) || Number(input.price) <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Tên, danh mục và giá sản phẩm là bắt buộc.');
    }
    const slug = String(input.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (db.products.some(item => item.id === slug)) throw new HttpError(409, 'PRODUCT_EXISTS', 'Sản phẩm đã tồn tại.');
    const product = { id: slug, name: String(input.name).trim(), type: String(input.category), category: String(input.category), categories: [String(input.category)], brand: String(input.brand || 'Khác'), desc: 'Sản phẩm chính hãng · Bảo hành theo nhà sản xuất', price: Number(input.price), old: Number(input.price), off: '', emoji: String(input.emoji || '📦'), color: '#eaf5fb', badge: 'Mới', stock: Math.max(0, Number(input.stock) || 0) };
    db.products.unshift(product);
    await writeDb(db);
    return sendSuccess(res, 201, product);
  }
  const stockMatch = path.match(/^\/api\/admin\/products\/([^/]+)\/stock$/);
  if (stockMatch && req.method === 'PATCH') {
    const product = db.products.find(item => item.id === decodeURIComponent(stockMatch[1]));
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
    const input = await readJson(req);
    if (!Number.isFinite(Number(input.stock)) || Number(input.stock) < 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Tồn kho không hợp lệ.');
    product.stock = Number(input.stock);
    await writeDb(db);
    return sendSuccess(res, 200, product);
  }
  const orderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)$/);
  if (orderMatch && req.method === 'PATCH') {
    const order = db.orders.find(item => item.id === decodeURIComponent(orderMatch[1]));
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
    const input = await readJson(req);
    const statuses = ['Chờ xác nhận', 'Đang xử lý', 'Đang giao', 'Đã hoàn tất', 'Đã hủy'];
    if (!statuses.includes(input.status)) throw new HttpError(400, 'VALIDATION_ERROR', 'Trạng thái đơn hàng không hợp lệ.');
    if (input.status === 'Đã hủy' && order.paymentStatus === 'paid') {
      throw new HttpError(409, 'REFUND_REQUIRED', 'Đơn đã thanh toán cần được hoàn tiền trước khi hủy.');
    }
    if (input.status === 'Đã hủy' && !order.stockReleased) {
      for (const item of order.orderItems || []) {
        const product = db.products.find(candidate => candidate.id === item.productId);
        if (product) product.stock = Number(product.stock || 0) + Number(item.quantity || 0);
      }
      order.stockReleased = true;
      if (order.paymentStatus === 'pending') {
        order.paymentStatus = 'failed';
        db.payments ||= [];
        db.payments.push({
          orderId: order.id,
          provider: order.paymentMethod,
          amount: order.total,
          status: 'failed',
          transactionId: '',
          createdAt: new Date().toISOString(),
          rawResponse: { note: 'Đơn hàng đã bị hủy' }
        });
      }
    }
    order.status = input.status;
    if (input.status === 'Đã hoàn tất' && order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid') {
      order.paymentStatus = 'paid';
      order.paidAt = new Date().toISOString();
      db.payments ||= [];
      db.payments.push({
        orderId: order.id,
        provider: 'cod',
        amount: order.total,
        status: 'paid',
        transactionId: '',
        createdAt: order.paidAt,
        rawResponse: { confirmedBy: 'admin', note: 'Đã hoàn tất đơn COD' }
      });
    }
    await writeDb(db);
    return sendSuccess(res, 200, order);
  }
  if (path === '/api/admin/settings' && req.method === 'PATCH') {
    const input = await readJson(req);
    db.settings = { ...db.settings, ...input };
    await writeDb(db);
    return sendSuccess(res, 200, db.settings);
  }
  return false;
}
