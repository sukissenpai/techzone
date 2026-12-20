import { randomUUID } from 'node:crypto';
import { requireAdmin, requireAuth } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';
import { readDb, updateDb } from '../utils/db.js';

const reviewAttempts = new Map();
const REVIEW_WINDOW_MS = 10 * 60 * 1000;
const REVIEW_LIMIT = 5;

function checkReviewRateLimit(key) {
  const now = Date.now();
  const recent = (reviewAttempts.get(key) || []).filter(timestamp => timestamp > now - REVIEW_WINDOW_MS);
  if (recent.length >= REVIEW_LIMIT) throw new HttpError(429, 'REVIEW_RATE_LIMITED', 'Bạn đã gửi quá nhiều đánh giá. Vui lòng thử lại sau.');
  recent.push(now);
  reviewAttempts.set(key, recent);
  if (reviewAttempts.size > 5000) {
    for (const [userId, timestamps] of reviewAttempts) {
      if (!timestamps.some(timestamp => timestamp > now - REVIEW_WINDOW_MS)) reviewAttempts.delete(userId);
    }
  }
}

function isVerifiedPurchase(db, userId, productId) {
  return (db.orders || []).some(order =>
    order.customerUserId === userId
    && order.status === 'Đã hoàn tất'
    && (order.orderItems || []).some(item => item.productId === productId)
  );
}

function reviewPayload(review) {
  return {
    id: review.id,
    authorName: review.authorName,
    rating: review.rating,
    title: review.title,
    content: review.content,
    verified: review.verified,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt
  };
}

function getPublicReviews(db, productId, page) {
  const all = (db.productReviews || [])
    .filter(review => review.productId === productId && review.status === 'visible')
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalRating = 0;
  for (const review of all) {
    counts[review.rating] += 1;
    totalRating += review.rating;
  }
  const pageSize = 10;
  return {
    averageRating: all.length ? Math.round((totalRating / all.length) * 10) / 10 : 0,
    total: all.length,
    counts,
    items: all.slice((page - 1) * pageSize, page * pageSize).map(reviewPayload),
    pagination: { page, pageSize, totalPages: Math.ceil(all.length / pageSize) }
  };
}

function parseReviewInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Nội dung đánh giá không hợp lệ.');
  }
  const rating = input.rating;
  const title = input.title === undefined ? '' : typeof input.title === 'string' ? input.title.trim() : null;
  const content = typeof input.content === 'string' ? input.content.trim() : '';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'INVALID_RATING', 'Số sao phải là số nguyên từ 1 đến 5.');
  }
  if (title === null || title.length > 120) throw new HttpError(400, 'INVALID_TITLE', 'Tiêu đề không được vượt quá 120 ký tự.');
  if (content.length < 10 || content.length > 1000) {
    throw new HttpError(400, 'INVALID_CONTENT', 'Nội dung đánh giá cần từ 10 đến 1000 ký tự.');
  }
  return { rating, title, content };
}

export async function handleProductReviews(req, res, path) {
  const match = path.match(/^\/api\/products\/([^/]+)\/reviews(?:\/mine)?$/);
  if (!match) return false;
  const productId = decodeURIComponent(match[1]);
  const mine = path.endsWith('/mine');

  if (mine && req.method === 'GET') {
    const { user } = await requireAuth(req, readDb);
    const db = await readDb();
    const review = (db.productReviews || []).find(item => item.productId === productId && item.userId === user.id);
    return sendSuccess(res, 200, review ? reviewPayload(review) : null);
  }
  if (mine && !['PUT', 'DELETE'].includes(req.method)) return false;
  if (!mine && req.method === 'GET') {
    const db = await readDb();
    if (!db.products.some(product => product.id === productId && product.status !== 'inactive')) {
      throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
    }
    const rawPage = Number(req.urlObject.searchParams.get('page') || 1);
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    return sendSuccess(res, 200, getPublicReviews(db, productId, page));
  }

  if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return false;
  const { user } = await requireAuth(req, readDb);
  if (req.method === 'DELETE' && mine) {
    await updateDb(db => {
      db.productReviews ||= [];
      db.productReviews = db.productReviews.filter(review =>
        !(review.productId === productId && review.userId === user.id)
      );
    });
    const db = await readDb();
    return sendSuccess(res, 200, getPublicReviews(db, productId, 1));
  }
  if (req.method === 'DELETE') return false;

  const fields = parseReviewInput(await readJson(req));
  checkReviewRateLimit(user.id);
  const result = await updateDb(db => {
    if (!db.products.some(product => product.id === productId && product.status !== 'inactive')) {
      throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
    }
    db.productReviews ||= [];
    const existing = db.productReviews.find(review => review.productId === productId && review.userId === user.id);
    if (req.method === 'POST' && existing) {
      throw new HttpError(409, 'REVIEW_EXISTS', 'Bạn đã đánh giá sản phẩm này. Hãy sửa đánh giá hiện có.');
    }
    if (req.method === 'PUT' && (!mine || !existing)) {
      throw new HttpError(404, 'REVIEW_NOT_FOUND', 'Không tìm thấy đánh giá của bạn.');
    }

    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, fields, {
        verified: isVerifiedPurchase(db, user.id, productId),
        updatedAt: now
      });
      return reviewPayload(existing);
    }
    const review = {
      id: randomUUID(),
      productId,
      userId: user.id,
      authorName: String(user.name || 'Khách hàng').slice(0, 100),
      ...fields,
      verified: isVerifiedPurchase(db, user.id, productId),
      status: 'visible',
      createdAt: now,
      updatedAt: now
    };
    db.productReviews.unshift(review);
    return reviewPayload(review);
  });
  const db = await readDb();
  return sendSuccess(res, req.method === 'POST' ? 201 : 200, {
    review: result,
    summary: getPublicReviews(db, productId, 1)
  });
}

export async function moderateProductReview(req, res, reviewId) {
  await requireAdmin(req, readDb);
  const input = await readJson(req);
  if (!input || !['visible', 'hidden'].includes(input.status)) {
    throw new HttpError(400, 'INVALID_REVIEW_STATUS', 'Trạng thái đánh giá không hợp lệ.');
  }
  const review = await updateDb(db => {
    const item = (db.productReviews || []).find(candidate => candidate.id === reviewId);
    if (!item) throw new HttpError(404, 'REVIEW_NOT_FOUND', 'Không tìm thấy đánh giá.');
    item.status = input.status;
    item.updatedAt = new Date().toISOString();
    return { ...reviewPayload(item), status: item.status };
  });
  return sendSuccess(res, 200, review);
}
