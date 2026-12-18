import { readDb, writeDb } from '../utils/db.js';
import { requireAdmin } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';
import {
  createVnpayUrl,
  createBankQrUrl,
  isBankTransferConfigured,
  isVnpayConfigured,
  verifyVnpaySignature
} from '../utils/payments.js';

const HOLD_DURATION_MS = 15 * 60 * 1000;
let paymentQueue = Promise.resolve();

function serializePaymentMutation(task) {
  const result = paymentQueue.then(task, task);
  paymentQueue = result.then(() => undefined, () => undefined);
  return result;
}

export function paymentConfig(req, res) {
  return sendSuccess(res, 200, {
    bankTransferEnabled: isBankTransferConfigured(),
    vnpayEnabled: isVnpayConfigured()
  });
}

export function getPaymentDetails(order, ipAddress) {
  if (order.paymentMethod === 'vnpay') {
    return { paymentUrl: createVnpayUrl(order, ipAddress) };
  }
  if (order.paymentMethod === 'bank') {
    return {
      paymentUrl: createBankQrUrl(order),
      bankBin: process.env.BANK_BIN,
      bankAccount: process.env.BANK_ACCOUNT,
      bankAccountName: process.env.BANK_ACCOUNT_NAME
    };
  }
  return {};
}

function getVnpayParams(searchParams) {
  const params = {};
  for (const [key, value] of searchParams) {
    if (key.startsWith('vnp_')) params[key] = value;
  }
  const receivedHash = params.vnp_SecureHash;
  delete params.vnp_SecureHash;
  delete params.vnp_SecureHashType;
  return { params, receivedHash };
}

function releaseOrderStock(db, order) {
  if (order.stockReleased) return;
  for (const item of order.orderItems || []) {
    const product = (db.products || []).find(candidate => candidate.id === item.productId);
    if (product) product.stock = Number(product.stock || 0) + Number(item.quantity || 0);
  }
  order.stockReleased = true;
}

function expireOrder(db, order, expiredAt = new Date().toISOString()) {
  order.paymentStatus = 'expired';
  order.status = 'Đã hủy';
  order.paymentExpiredAt = expiredAt;
  releaseOrderStock(db, order);
  db.payments ||= [];
  db.payments.push({
    orderId: order.id,
    provider: order.paymentMethod,
    amount: order.total,
    status: 'expired',
    transactionId: '',
    createdAt: expiredAt,
    rawResponse: {}
  });
}

function markPaymentPaid(db, order, details) {
  if (order.paymentStatus === 'paid') return false;
  order.paymentStatus = 'paid';
  order.paidAt = new Date().toISOString();
  order.paymentTransactionId = details.transactionId || '';
  db.payments ||= [];
  db.payments.push({
    orderId: order.id,
    provider: details.provider,
    amount: order.total,
    status: 'paid',
    transactionId: details.transactionId || '',
    createdAt: order.paidAt,
    rawResponse: details.rawResponse || {}
  });
  return true;
}

export function expirePendingPayments() {
  return serializePaymentMutation(async () => {
    const db = await readDb();
    const now = Date.now();
    let changed = false;
    for (const order of db.orders || []) {
      if (order.paymentStatus !== 'pending' || !order.paymentExpiresAt || Date.parse(order.paymentExpiresAt) > now) continue;
      expireOrder(db, order, new Date(now).toISOString());
      changed = true;
    }
    if (changed) await writeDb(db);
  });
}

async function handleVnpayIpn(req, res) {
  const { params, receivedHash } = getVnpayParams(req.urlObject.searchParams);
  if (!verifyVnpaySignature(params, receivedHash)) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ RspCode: '97', Message: 'Invalid signature' }));
  }

  const updatePayment = async () => {
    const db = await readDb();
    const order = (db.orders || []).find(item => item.id === params.vnp_TxnRef);
    let response;
    if (!order) response = { RspCode: '01', Message: 'Order not found' };
    else if (Number(params.vnp_Amount) !== order.total * 100) response = { RspCode: '04', Message: 'Invalid amount' };
    else if (params.vnp_TmnCode !== process.env.VNPAY_TMN_CODE || params.vnp_CurrCode !== 'VND') response = { RspCode: '04', Message: 'Invalid payment details' };
    else if (order.paymentMethod !== 'vnpay') response = { RspCode: '04', Message: 'Invalid payment method' };
    else if (['paid', 'refunded'].includes(order.paymentStatus)) response = { RspCode: '02', Message: 'Order already confirmed' };
    else {
      if (order.paymentStatus !== 'pending') {
        response = { RspCode: '02', Message: 'Order is already closed' };
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(response));
        return;
      }
      if (Date.parse(order.paymentExpiresAt) <= Date.now()) {
        expireOrder(db, order);
        await writeDb(db);
        response = { RspCode: '02', Message: 'Payment window expired' };
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(response));
        return;
      }
      const succeeded = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
      order.paymentUpdatedAt = new Date().toISOString();
      if (succeeded) {
        markPaymentPaid(db, order, {
          provider: 'vnpay',
          transactionId: params.vnp_TransactionNo || '',
          rawResponse: {
            responseCode: params.vnp_ResponseCode,
            transactionStatus: params.vnp_TransactionStatus
          }
        });
      } else {
        order.paymentStatus = 'failed';
        order.status = 'Đã hủy';
        releaseOrderStock(db, order);
        db.payments ||= [];
        db.payments.push({
          orderId: order.id,
          provider: 'vnpay',
          amount: order.total,
          status: 'failed',
          transactionId: params.vnp_TransactionNo || '',
          createdAt: order.paymentUpdatedAt,
          rawResponse: { responseCode: params.vnp_ResponseCode, transactionStatus: params.vnp_TransactionStatus }
        });
      }
      await writeDb(db);
      response = { RspCode: '00', Message: 'Confirm Success' };
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(response));
  };
  return serializePaymentMutation(updatePayment);
}

function handleVnpayReturn(req, res) {
  const params = req.urlObject.searchParams;
  const orderId = params.get('vnp_TxnRef') || '';
  const frontendBase = process.env.FRONTEND_URL || 'http://127.0.0.1:5500/frontend/';
  const frontendUrl = new URL('payment-result.html', frontendBase.endsWith('/') ? frontendBase : `${frontendBase}/`);
  frontendUrl.searchParams.set('orderId', orderId);
  frontendUrl.searchParams.set('provider', 'vnpay');
  res.writeHead(302, { Location: frontendUrl.toString(), 'Cache-Control': 'no-store' });
  res.end();
}

async function getOrderPaymentStatus(req, res, orderId) {
  const db = await readDb();
  const order = (db.orders || []).find(item => item.id === orderId);
  if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
  return sendSuccess(res, 200, {
    orderId: order.id,
    paymentStatus: order.paymentStatus,
    paymentExpiresAt: order.paymentExpiresAt || null
  });
}

async function confirmBankTransfer(req, res, orderId) {
  const { user } = await requireAdmin(req, readDb);
  const input = await readJson(req);
  const transactionId = String(input.transactionId || '').trim();
  if (transactionId.length > 100) throw new HttpError(400, 'VALIDATION_ERROR', 'Mã giao dịch không hợp lệ.');
  return serializePaymentMutation(async () => {
    const db = await readDb();
    const order = (db.orders || []).find(item => item.id === orderId);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
    if (order.paymentMethod !== 'bank') throw new HttpError(409, 'INVALID_PAYMENT_METHOD', 'Đơn hàng này không thanh toán bằng chuyển khoản.');
    if (order.paymentStatus === 'paid') return sendSuccess(res, 200, order);
    if (order.paymentStatus !== 'pending') throw new HttpError(409, 'PAYMENT_NOT_PENDING', 'Đơn hàng không còn ở trạng thái chờ thanh toán.');
    if (Date.parse(order.paymentExpiresAt) <= Date.now()) {
      expireOrder(db, order);
      await writeDb(db);
      throw new HttpError(409, 'PAYMENT_EXPIRED', 'Thời hạn thanh toán đã hết.');
    }

    markPaymentPaid(db, order, {
      provider: 'bank',
      transactionId,
      rawResponse: { confirmedBy: user.id, note: String(input.note || '').trim().slice(0, 500) }
    });
    order.paymentConfirmedBy = user.id;
    await writeDb(db);
    return sendSuccess(res, 200, order);
  });
}

async function recordRefund(req, res, orderId) {
  const { user } = await requireAdmin(req, readDb);

  const input = await readJson(req);
  const transactionId = String(input.transactionId || '').trim();
  const note = String(input.note || '').trim();
  if (!transactionId || transactionId.length > 100 || !note || note.length > 500) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Cần nhập mã giao dịch hoàn tiền và ghi chú.');
  }
  return serializePaymentMutation(async () => {
    const db = await readDb();
    const order = (db.orders || []).find(item => item.id === orderId);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
    if (order.paymentStatus === 'refunded') return sendSuccess(res, 200, order);
    if (order.paymentStatus !== 'paid') throw new HttpError(409, 'PAYMENT_NOT_PAID', 'Chỉ có thể ghi nhận hoàn tiền cho đơn đã thanh toán.');
    order.paymentStatus = 'refunded';
    order.refundedAt = new Date().toISOString();
    order.refundTransactionId = transactionId;
    db.payments ||= [];
    db.payments.push({
      orderId: order.id,
      provider: order.paymentMethod,
      amount: order.total,
      status: 'refunded',
      transactionId,
      createdAt: order.refundedAt,
      rawResponse: { confirmedBy: user.id, note }
    });
    await writeDb(db);
    return sendSuccess(res, 200, order);
  });
}

export async function handlePayments(req, res, path) {
  if (path === '/api/payments/config' && req.method === 'GET') return paymentConfig(req, res);
  if (path === '/api/payments/vnpay/ipn' && req.method === 'GET') return handleVnpayIpn(req, res);
  if (path === '/api/payments/vnpay/return' && req.method === 'GET') return handleVnpayReturn(req, res);
  const statusMatch = path.match(/^\/api\/payments\/orders\/([^/]+)$/);
  if (statusMatch && req.method === 'GET') return getOrderPaymentStatus(req, res, decodeURIComponent(statusMatch[1]));
  const confirmMatch = path.match(/^\/api\/payments\/([^/]+)\/confirm$/);
  if (confirmMatch && req.method === 'POST') return confirmBankTransfer(req, res, decodeURIComponent(confirmMatch[1]));
  const refundMatch = path.match(/^\/api\/payments\/([^/]+)\/refund$/);
  if (refundMatch && req.method === 'POST') return recordRefund(req, res, decodeURIComponent(refundMatch[1]));
  return false;
}

export const paymentHoldDuration = HOLD_DURATION_MS;
