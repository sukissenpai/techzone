import { randomUUID } from 'node:crypto';
import { readDb, updateDb } from '../utils/db.js';
import { requireAdmin } from '../utils/auth.js';
import { HttpError, readJson, sendSuccess } from '../utils/http.js';
import { refreshCustomerPurchaseStats } from '../utils/customerStats.js';
import { moderateProductReview } from './productReviewRoutes.js';

function categoryInput(input, existing) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu danh mục không hợp lệ.');
  }
  const name = input.name === undefined ? existing?.name : typeof input.name === 'string' ? input.name.trim() : '';
  const icon = input.icon === undefined ? existing?.icon || '▣' : typeof input.icon === 'string' ? input.icon.trim() : '';
  if (!name || name.length > 80) throw new HttpError(400, 'VALIDATION_ERROR', 'Tên danh mục là bắt buộc và không quá 80 ký tự.');
  if (icon.length > 8) throw new HttpError(400, 'VALIDATION_ERROR', 'Biểu tượng danh mục không quá 8 ký tự.');
  return { name, icon: icon || '▣' };
}

function promotionInput(input, existing) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu khuyến mãi không hợp lệ.');
  }
  const codeValue = input.code === undefined ? existing?.code : typeof input.code === 'string' ? input.code.trim() : '';
  const code = codeValue.toUpperCase();
  const title = input.title === undefined ? existing?.title : typeof input.title === 'string' ? input.title.trim() : '';
  const description = input.description === undefined ? existing?.description || '' : typeof input.description === 'string' ? input.description.trim() : null;
  const expires = input.expires === undefined ? existing?.expires : input.expires;
  const status = input.status === undefined ? existing?.status || 'active' : input.status;
  const discountType = input.discountType === undefined ? existing?.discountType : input.discountType;
  const discountValue = input.discountValue === undefined ? existing?.discountValue : input.discountValue;
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new HttpError(400, 'VALIDATION_ERROR', 'Mã khuyến mãi gồm 3–30 ký tự chữ, số, gạch ngang hoặc gạch dưới.');
  if (!title || title.length > 120) throw new HttpError(400, 'VALIDATION_ERROR', 'Tên chương trình là bắt buộc và không quá 120 ký tự.');
  if (description === null || description.length > 500) throw new HttpError(400, 'VALIDATION_ERROR', 'Mô tả khuyến mãi không quá 500 ký tự.');
  const expiryTime = typeof expires === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(expires)
    ? Date.parse(`${expires}T00:00:00.000Z`)
    : Number.NaN;
  if (!Number.isFinite(expiryTime) || new Date(expiryTime).toISOString().slice(0, 10) !== expires) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ngày hết hạn không hợp lệ.');
  }
  if (!['active', 'inactive'].includes(status)) throw new HttpError(400, 'VALIDATION_ERROR', 'Trạng thái khuyến mãi không hợp lệ.');
  if (!['percent', 'fixed'].includes(discountType)) throw new HttpError(400, 'VALIDATION_ERROR', 'Loại giảm giá không hợp lệ.');
  if (!Number.isSafeInteger(discountValue) || discountValue <= 0 || (discountType === 'percent' && discountValue > 100)) {
    throw new HttpError(400, 'VALIDATION_ERROR', discountType === 'percent'
      ? 'Mức giảm theo phần trăm phải là số nguyên từ 1 đến 100.'
      : 'Mức giảm cố định phải là số nguyên dương an toàn.');
  }
  return { code, title, description, expires, status, discountType, discountValue };
}

function productInput(input, existing) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu sản phẩm không hợp lệ.');
  }
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const price = input.price;
  const stock = input.stock;
  const status = input.status === undefined ? existing?.status || 'active' : input.status;

  if (!name || name.length > 160) throw new HttpError(400, 'VALIDATION_ERROR', 'Tên sản phẩm là bắt buộc và không quá 160 ký tự.');
  if (!category || category.length > 80) throw new HttpError(400, 'VALIDATION_ERROR', 'Danh mục là bắt buộc và không quá 80 ký tự.');
  if (typeof price !== 'number' || !Number.isSafeInteger(price) || price <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Giá sản phẩm phải là số nguyên dương an toàn.');
  }
  if (typeof stock !== 'number' || !Number.isSafeInteger(stock) || stock < 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Tồn kho phải là số nguyên không âm.');
  if (!['active', 'inactive'].includes(status)) throw new HttpError(400, 'VALIDATION_ERROR', 'Trạng thái sản phẩm không hợp lệ.');

  return {
    name,
    category,
    price,
    stock,
    status,
    type: category,
    categories: [category],
    brand: typeof input.brand === 'string' && input.brand.trim() ? input.brand.trim() : existing?.brand || 'Khác',
    emoji: typeof input.emoji === 'string' && input.emoji.trim() ? input.emoji.trim() : existing?.emoji || '📦'
  };
}

function productSlug(name) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function nextProductVersion(product) {
  const previous = Date.parse(product.updatedAt);
  return new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString();
}

const orderTransitions = {
  'Chờ xác nhận': ['Đang xử lý', 'Đã hủy'],
  'Đang xử lý': ['Đang giao', 'Đã hủy'],
  'Đang giao': ['Đã hoàn tất'],
  'Đã hoàn tất': [],
  'Đã hủy': []
};

export async function handleAdmin(req, res, path) {
  if (!path.startsWith('/api/admin')) return false;
  const reviewMatch = path.match(/^\/api\/admin\/reviews\/([^/]+)$/);
  if (reviewMatch && req.method === 'PATCH') {
    return moderateProductReview(req, res, decodeURIComponent(reviewMatch[1]));
  }
  const { db } = await requireAdmin(req, readDb);

  if (path === '/api/admin/bootstrap' && req.method === 'GET') {
    refreshCustomerPurchaseStats(db);
    const { users, sessions, userCarts, userWishlists, userCompares, supportRequests, productReviews, ...adminData } = db;
    return sendSuccess(res, 200, adminData);
  }
  if (path === '/api/admin/summary' && req.method === 'GET') return sendSuccess(res, 200, db.summary);
  if (path === '/api/admin/products' && req.method === 'GET') return sendSuccess(res, 200, db.products);
  if (path === '/api/admin/orders' && req.method === 'GET') return sendSuccess(res, 200, db.orders);
  if (path === '/api/admin/customers' && req.method === 'GET') {
    refreshCustomerPurchaseStats(db);
    return sendSuccess(res, 200, db.customers || []);
  }
  if (path === '/api/admin/categories' && req.method === 'GET') return sendSuccess(res, 200, db.categories || []);
  if (path === '/api/admin/promotions' && req.method === 'GET') return sendSuccess(res, 200, db.promotions || []);
  if (path === '/api/admin/reviews' && req.method === 'GET') {
    return sendSuccess(res, 200, (db.productReviews || []).map(review => ({
      ...review,
      productName: db.products.find(product => product.id === review.productId)?.name || 'Sản phẩm đã xóa'
    })));
  }
  if (path === '/api/admin/support-requests' && req.method === 'GET') {
    return sendSuccess(res, 200, db.supportRequests || []);
  }
  if (path === '/api/admin/settings' && req.method === 'GET') return sendSuccess(res, 200, db.settings);

  if (path === '/api/admin/categories' && req.method === 'POST') {
    const fields = categoryInput(await readJson(req));
    const category = await updateDb(current => {
      current.categories ||= [];
      if (current.categories.some(item => item.name.toLocaleLowerCase('vi') === fields.name.toLocaleLowerCase('vi'))) {
        throw new HttpError(409, 'CATEGORY_EXISTS', 'Danh mục đã tồn tại.');
      }
      current.categories.push(fields);
      return fields;
    });
    return sendSuccess(res, 201, category);
  }
  const categoryMatch = path.match(/^\/api\/admin\/categories\/([^/]+)$/);
  if (categoryMatch && ['PATCH', 'DELETE'].includes(req.method)) {
    const categoryName = decodeURIComponent(categoryMatch[1]);
    if (req.method === 'PATCH') {
      const input = await readJson(req);
      const category = await updateDb(current => {
        current.categories ||= [];
        const existing = current.categories.find(item => item.name === categoryName);
        if (!existing) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Không tìm thấy danh mục.');
        const fields = categoryInput(input, existing);
        if (current.categories.some(item => item !== existing && item.name.toLocaleLowerCase('vi') === fields.name.toLocaleLowerCase('vi'))) {
          throw new HttpError(409, 'CATEGORY_EXISTS', 'Danh mục đã tồn tại.');
        }
        if (fields.name !== existing.name) {
          for (const product of current.products || []) {
            let changed = false;
            if (product.category === existing.name) {
              product.category = fields.name;
              changed = true;
            }
            if (Array.isArray(product.categories) && product.categories.includes(existing.name)) {
              product.categories = [...new Set(product.categories.map(name => name === existing.name ? fields.name : name))];
              changed = true;
            }
            if (product.type === existing.name) {
              product.type = fields.name;
              changed = true;
            }
            if (changed) product.updatedAt = nextProductVersion(product);
          }
        }
        Object.assign(existing, fields);
        return existing;
      });
      return sendSuccess(res, 200, category);
    }

    await updateDb(current => {
      current.categories ||= [];
      const index = current.categories.findIndex(item => item.name === categoryName);
      if (index < 0) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Không tìm thấy danh mục.');
      const used = (current.products || []).some(product =>
        product.category === categoryName || (product.categories || []).includes(categoryName)
      );
      if (used) throw new HttpError(409, 'CATEGORY_IN_USE', 'Không thể xóa danh mục đang được sản phẩm sử dụng.');
      current.categories.splice(index, 1);
      return true;
    });
    return sendSuccess(res, 200, { deleted: true });
  }

  if (path === '/api/admin/promotions' && req.method === 'POST') {
    const fields = promotionInput(await readJson(req));
    const promotion = await updateDb(current => {
      current.promotions ||= [];
      if (current.promotions.some(item => String(item.code || '').toUpperCase() === fields.code)) {
        throw new HttpError(409, 'PROMOTION_EXISTS', 'Mã khuyến mãi đã được sử dụng.');
      }
      const created = { id: randomUUID(), ...fields };
      current.promotions.unshift(created);
      return created;
    });
    return sendSuccess(res, 201, promotion);
  }
  const promotionMatch = path.match(/^\/api\/admin\/promotions\/([^/]+)$/);
  if (promotionMatch && ['PATCH', 'DELETE'].includes(req.method)) {
    const promotionId = decodeURIComponent(promotionMatch[1]);
    if (req.method === 'PATCH') {
      const input = await readJson(req);
      const promotion = await updateDb(current => {
        current.promotions ||= [];
        const existing = current.promotions.find(item => item.id === promotionId);
        if (!existing) throw new HttpError(404, 'PROMOTION_NOT_FOUND', 'Không tìm thấy chương trình khuyến mãi.');
        const fields = promotionInput(input, existing);
        if (current.promotions.some(item => item !== existing && String(item.code || '').toUpperCase() === fields.code)) {
          throw new HttpError(409, 'PROMOTION_EXISTS', 'Mã khuyến mãi đã được sử dụng.');
        }
        Object.assign(existing, fields);
        return existing;
      });
      return sendSuccess(res, 200, promotion);
    }

    await updateDb(current => {
      current.promotions ||= [];
      const index = current.promotions.findIndex(item => item.id === promotionId);
      if (index < 0) throw new HttpError(404, 'PROMOTION_NOT_FOUND', 'Không tìm thấy chương trình khuyến mãi.');
      current.promotions.splice(index, 1);
      return true;
    });
    return sendSuccess(res, 200, { deleted: true });
  }

  if (path === '/api/admin/products' && req.method === 'POST') {
    const input = await readJson(req);
    const fields = productInput(input);
    const product = await updateDb(current => {
      current.products ||= [];
      if (current.products.some(item => item.name.toLocaleLowerCase('vi') === fields.name.toLocaleLowerCase('vi'))) {
        throw new HttpError(409, 'PRODUCT_EXISTS', 'Sản phẩm đã tồn tại.');
      }
      const id = productSlug(fields.name) || `product-${Date.now()}`;
      if (current.products.some(item => item.id === id)) throw new HttpError(409, 'PRODUCT_EXISTS', 'Sản phẩm đã tồn tại.');
      const created = {
        id,
        ...fields,
        desc: 'Sản phẩm chính hãng · Bảo hành theo nhà sản xuất',
        old: fields.price,
        off: '',
        color: '#eaf5fb',
        badge: 'Mới',
        updatedAt: new Date().toISOString()
      };
      current.products.unshift(created);
      return created;
    });
    return sendSuccess(res, 201, product);
  }
  const productMatch = path.match(/^\/api\/admin\/products\/([^/]+)$/);
  if (productMatch && req.method === 'PATCH') {
    const input = await readJson(req);
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu sản phẩm không hợp lệ.');
    }
    const productId = decodeURIComponent(productMatch[1]);
    const product = await updateDb(current => {
      const existing = current.products.find(item => item.id === productId);
      if (!existing) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      if (input.updatedAt !== undefined && input.updatedAt !== (existing.updatedAt || 'legacy')) {
        throw new HttpError(409, 'PRODUCT_MODIFIED', 'Sản phẩm đã được thay đổi bởi quản trị viên khác. Tải lại dữ liệu trước khi lưu.');
      }
      const fields = productInput({ ...existing, ...input }, existing);
      if (current.products.some(item => item.id !== existing.id && item.name.toLocaleLowerCase('vi') === fields.name.toLocaleLowerCase('vi'))) {
        throw new HttpError(409, 'PRODUCT_EXISTS', 'Sản phẩm đã tồn tại.');
      }
      Object.assign(existing, fields, { old: fields.price, off: '', updatedAt: nextProductVersion(existing) });
      return existing;
    });
    return sendSuccess(res, 200, product);
  }
  const stockMatch = path.match(/^\/api\/admin\/products\/([^/]+)\/stock$/);
  if (stockMatch && req.method === 'PATCH') {
    const input = await readJson(req);
    if (typeof input?.stock !== 'number' || !Number.isSafeInteger(input.stock) || input.stock < 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Tồn kho phải là số nguyên không âm.');
    const productId = decodeURIComponent(stockMatch[1]);
    const product = await updateDb(current => {
      const existing = current.products.find(item => item.id === productId);
      if (!existing) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      if (input.updatedAt !== undefined && input.updatedAt !== (existing.updatedAt || 'legacy')) {
        throw new HttpError(409, 'PRODUCT_MODIFIED', 'Sản phẩm đã được thay đổi bởi quản trị viên khác. Tải lại dữ liệu trước khi lưu.');
      }
      existing.stock = input.stock;
      existing.updatedAt = nextProductVersion(existing);
      return existing;
    });
    return sendSuccess(res, 200, product);
  }
  const orderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)$/);
  if (orderMatch && req.method === 'PATCH') {
    const input = await readJson(req);
    if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.hasOwn(orderTransitions, input.status)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Trạng thái đơn hàng không hợp lệ.');
    }
    const orderId = decodeURIComponent(orderMatch[1]);
    const order = await updateDb(current => {
      const existing = (current.orders || []).find(item => item.id === orderId);
      if (!existing) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
      if (existing.status === input.status) return existing;
      if (!orderTransitions[existing.status]?.includes(input.status)) {
        throw new HttpError(409, 'INVALID_ORDER_TRANSITION', `Không thể chuyển đơn từ "${existing.status}" sang "${input.status}".`);
      }

      if (input.status === 'Đã hủy') {
        if (existing.paymentStatus === 'paid') {
          throw new HttpError(409, 'REFUND_REQUIRED', 'Đơn đã thanh toán cần được hoàn tiền trước khi hủy.');
        }
        if (!Array.isArray(existing.orderItems) || existing.orderItems.length === 0) {
          throw new HttpError(409, 'ORDER_ITEMS_UNAVAILABLE', 'Không thể hủy đơn vì thiếu chi tiết sản phẩm để hoàn tồn kho.');
        }
        const quantities = new Map();
        for (const item of existing.orderItems) {
          if (!item || typeof item.productId !== 'string' || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
            throw new HttpError(409, 'ORDER_ITEMS_UNAVAILABLE', 'Không thể hủy đơn vì chi tiết sản phẩm không hợp lệ.');
          }
          const quantity = (quantities.get(item.productId) || 0) + item.quantity;
          if (!Number.isSafeInteger(quantity)) {
            throw new HttpError(409, 'ORDER_ITEMS_UNAVAILABLE', 'Không thể hủy đơn vì số lượng sản phẩm không hợp lệ.');
          }
          quantities.set(item.productId, quantity);
        }

        const productsToRestock = [];
        for (const [productId, quantity] of quantities) {
          const product = (current.products || []).find(item => item.id === productId);
          if (!product || !Number.isSafeInteger(product.stock) || product.stock < 0 || !Number.isSafeInteger(product.stock + quantity)) {
            throw new HttpError(409, 'INVENTORY_UNAVAILABLE', 'Không thể hủy đơn vì không thể cập nhật tồn kho sản phẩm.');
          }
          productsToRestock.push({ product, quantity });
        }
        for (const { product, quantity } of productsToRestock) {
          product.stock += quantity;
          product.updatedAt = nextProductVersion(product);
        }
        if (existing.paymentStatus === 'pending') {
          existing.paymentStatus = 'failed';
          current.payments ||= [];
          current.payments.push({
            orderId: existing.id,
            provider: existing.paymentMethod,
            amount: existing.total,
            status: 'failed',
            transactionId: '',
            createdAt: new Date().toISOString(),
            rawResponse: { note: 'Đơn hàng đã bị hủy' }
          });
        }
      }

      existing.status = input.status;
      if (input.status === 'Đã hoàn tất' && existing.paymentMethod === 'cod' && existing.paymentStatus === 'unpaid') {
        existing.paymentStatus = 'paid';
        existing.paidAt = new Date().toISOString();
        current.payments ||= [];
        current.payments.push({
          orderId: existing.id,
          provider: 'cod',
          amount: existing.total,
          status: 'paid',
          transactionId: '',
          createdAt: existing.paidAt,
          rawResponse: { confirmedBy: 'admin', note: 'Đã hoàn tất đơn COD' }
        });
      }
      refreshCustomerPurchaseStats(current);
      return existing;
    });
    return sendSuccess(res, 200, order);
  }
  if (path === '/api/admin/settings' && req.method === 'PATCH') {
    const input = await readJson(req);
    const settings = await updateDb(current => {
      current.settings = { ...current.settings, ...input };
      return current.settings;
    });
    return sendSuccess(res, 200, settings);
  }
  return false;
}
