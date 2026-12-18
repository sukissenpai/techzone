import { readDb } from '../utils/db.js';
import { HttpError, sendSuccess } from '../utils/http.js';

function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
}

export async function lookupOrder(req, res) {
  const db = await readDb();
  const url = req.urlObject;
  const code = (url.searchParams.get('code') || url.searchParams.get('id') || '').trim();
  const phone = (url.searchParams.get('phone') || '').trim();
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!code || (!phone && !email)) throw new HttpError(400, 'VALIDATION_ERROR', 'Cần nhập mã đơn và số điện thoại hoặc email.');
  const order = (db.orders || []).find(item =>
    (item.id === code || item.code === code) &&
    ((phone && normalizePhone(item.recipient?.phone || '') === normalizePhone(phone)) || (email && item.recipient?.email?.toLowerCase() === email))
  );
  if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng phù hợp.');
  sendSuccess(res, 200, order);
}
