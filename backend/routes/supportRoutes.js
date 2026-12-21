import { randomUUID } from 'node:crypto';
import { readDb, updateDb } from '../utils/db.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';

const requestsByAddress = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const REQUEST_LIMIT = 5;

function checkRequestLimit(address) {
  const now = Date.now();
  const recent = (requestsByAddress.get(address) || []).filter(timestamp => timestamp > now - WINDOW_MS);
  if (recent.length >= REQUEST_LIMIT) throw new HttpError(429, 'SUPPORT_RATE_LIMITED', 'Bạn đã gửi nhiều yêu cầu. Vui lòng thử lại sau.');
  recent.push(now);
  requestsByAddress.set(address, recent);
  if (requestsByAddress.size > 5000) {
    for (const [key, timestamps] of requestsByAddress) {
      if (!timestamps.some(timestamp => timestamp > now - WINDOW_MS)) requestsByAddress.delete(key);
    }
  }
}

export async function handleSupport(req, res, path) {
  if (path !== '/api/support' || req.method !== 'POST') return false;
  const input = await readJson(req);
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin yêu cầu hỗ trợ không hợp lệ.');
  }
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const contact = typeof input.contact === 'string' ? input.contact.trim() : '';
  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (name.length < 2 || name.length > 100 || contact.length < 5 || contact.length > 254
    || topic.length < 2 || topic.length > 100 || message.length < 10 || message.length > 2000) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng nhập tên, cách liên hệ và nội dung hợp lệ (10–2000 ký tự).');
  }
  const address = req.socket?.remoteAddress || 'unknown';
  checkRequestLimit(address);
  const request = await updateDb(db => {
    db.supportRequests ||= [];
    const created = {
      id: randomUUID(),
      name,
      contact,
      topic,
      message,
      status: 'new',
      createdAt: new Date().toISOString()
    };
    db.supportRequests.unshift(created);
    db.supportRequests = db.supportRequests.slice(0, 500);
    return { id: created.id, status: created.status, createdAt: created.createdAt };
  });
  return sendSuccess(res, 201, request);
}
