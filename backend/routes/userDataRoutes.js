import { requireAuth } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';
import { readDb, updateDb } from '../utils/db.js';

const collectionKeys = {
  cart: 'userCarts',
  wishlist: 'userWishlists',
  compare: 'userCompares'
};

function getStoredItems(db, kind, userId) {
  const key = collectionKeys[kind];
  const value = db[key]?.[userId];
  if (kind === 'cart') {
    return (Array.isArray(value) ? value : []).filter(item =>
      db.products.some(product => product.id === item.productId && product.status !== 'inactive')
      && Number.isSafeInteger(item.quantity) && item.quantity > 0
    );
  }
  const ids = (Array.isArray(value) ? value : [])
    .filter(productId => typeof productId === 'string'
      && db.products.some(product => product.id === productId && product.status !== 'inactive'));
  return kind === 'compare' ? ids.slice(0, 4) : ids;
}

function normalizeItems(db, kind, input) {
  if (!Array.isArray(input)) throw new HttpError(400, 'VALIDATION_ERROR', 'Danh sách sản phẩm không hợp lệ.');
  const maximum = kind === 'cart' ? 50 : kind === 'compare' ? 4 : 100;
  if (input.length > maximum) throw new HttpError(400, 'LIMIT_EXCEEDED', 'Danh sách có quá nhiều sản phẩm.');

  if (kind === 'cart') {
    const quantities = new Map();
    for (const item of input) {
      if (!item || typeof item !== 'object' || Array.isArray(item)
        || typeof item.productId !== 'string' || !Number.isSafeInteger(item.quantity)
        || item.quantity < 1 || item.quantity > 99) {
        throw new HttpError(400, 'INVALID_CART', 'Sản phẩm hoặc số lượng trong giỏ không hợp lệ.');
      }
      const product = db.products.find(candidate => candidate.id === item.productId && candidate.status !== 'inactive');
      if (!product) throw new HttpError(400, 'PRODUCT_NOT_AVAILABLE', 'Giỏ hàng chứa sản phẩm không còn kinh doanh.');
      const quantity = (quantities.get(product.id) || 0) + item.quantity;
      if (!Number.isSafeInteger(quantity) || quantity > 99) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng mỗi sản phẩm không được vượt quá 99.');
      }
      quantities.set(product.id, quantity);
    }
    return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
  }

  const ids = [];
  for (const productId of input) {
    if (typeof productId !== 'string') throw new HttpError(400, 'INVALID_PRODUCTS', 'Mã sản phẩm không hợp lệ.');
    if (!db.products.some(product => product.id === productId && product.status !== 'inactive')) {
      throw new HttpError(400, 'PRODUCT_NOT_AVAILABLE', 'Danh sách chứa sản phẩm không còn kinh doanh.');
    }
    if (!ids.includes(productId)) ids.push(productId);
  }
  return ids;
}

export async function handleUserData(req, res, path) {
  const match = path.match(/^\/api\/me\/(cart|wishlist|compare)$/);
  if (!match) return false;
  const kind = match[1];
  const { user } = await requireAuth(req, readDb);

  if (req.method === 'GET') {
    const db = await readDb();
    return sendSuccess(res, 200, getStoredItems(db, kind, user.id));
  }
  if (req.method !== 'PUT') return false;

  const input = await readJson(req);
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu danh sách không hợp lệ.');
  }
  const items = await updateDb(db => {
    const normalized = normalizeItems(db, kind, input.items);
    const key = collectionKeys[kind];
    db[key] ||= {};
    db[key][user.id] = normalized;
    return normalized;
  });
  return sendSuccess(res, 200, items);
}
