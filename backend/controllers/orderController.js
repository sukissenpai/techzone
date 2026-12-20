import { randomBytes } from 'node:crypto';
import { readDb, updateDb } from '../utils/db.js';
import { HttpError, sendSuccess } from '../utils/http.js';
import { requireAuth } from '../utils/auth.js';
import { isBankTransferConfigured, isVnpayConfigured } from '../utils/payments.js';
import { refreshCustomerPurchaseStats } from '../utils/customerStats.js';
import { removePurchasedCartItems } from '../utils/userCart.js';
import { getPaymentDetails, paymentHoldDuration } from './paymentController.js';

function resolveItems(db, cart) {
  if (!Array.isArray(cart) || !cart.length) throw new HttpError(400, 'EMPTY_CART', 'Giỏ hàng trống.');
  if (cart.length > 50) throw new HttpError(400, 'INVALID_CART', 'Đơn hàng có quá nhiều sản phẩm.');
  const quantitiesByProduct = new Map();
  for (const item of cart) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new HttpError(400, 'INVALID_CART', 'Thông tin sản phẩm trong giỏ không hợp lệ.');
    }
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm phải từ 1 đến 99.');
    const product = (db.products || []).find(productItem => productItem.id === item.productId || productItem.id === item.id);
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', `Không tìm thấy sản phẩm: ${item.productId || item.id || ''}`);
    const combinedQuantity = (quantitiesByProduct.get(product.id) || 0) + quantity;
    if (!Number.isSafeInteger(combinedQuantity)) throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm không hợp lệ.');
    quantitiesByProduct.set(product.id, combinedQuantity);
  }

  const resolvedItems = [];
  let subtotal = 0;
  for (const [productId, quantity] of quantitiesByProduct) {
    const product = db.products.find(productItem => productItem.id === productId);
    if (!Number.isSafeInteger(Number(product.price)) || Number(product.price) <= 0) {
      throw new HttpError(409, 'INVALID_PRODUCT_PRICE', `Giá sản phẩm ${product.name} không hợp lệ.`);
    }
    if (product.status === 'inactive' || !Number.isSafeInteger(Number(product.stock)) || Number(product.stock) < quantity) {
      throw new HttpError(409, 'OUT_OF_STOCK', `Sản phẩm ${product.name} không đủ tồn kho.`);
    }
    resolvedItems.push({ productId: product.id, name: product.name, quantity, price: Number(product.price), total: Number(product.price) * quantity });
    subtotal += Number(product.price) * quantity;
    if (!Number.isSafeInteger(subtotal)) throw new HttpError(400, 'INVALID_TOTAL', 'Tổng tiền đơn hàng vượt giới hạn cho phép.');
  }
  return { resolvedItems, subtotal };
}

function calculatePromotion(db, promotionCode, subtotal) {
  if (promotionCode === undefined || promotionCode === null || promotionCode === '') {
    return { promotion: null, discountAmount: 0 };
  }
  if (typeof promotionCode !== 'string') {
    throw new HttpError(400, 'INVALID_PROMOTION', 'Mã khuyến mãi không hợp lệ.');
  }
  const code = promotionCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    throw new HttpError(400, 'INVALID_PROMOTION', 'Mã khuyến mãi không hợp lệ.');
  }
  const promotion = (db.promotions || []).find(item => String(item.code || '').toUpperCase() === code);
  if (!promotion || promotion.status !== 'active') {
    throw new HttpError(400, 'INVALID_PROMOTION', 'Mã khuyến mãi không tồn tại hoặc không còn hiệu lực.');
  }
  const expiresAt = Date.parse(`${promotion.expires}T23:59:59.999Z`);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    throw new HttpError(400, 'PROMOTION_EXPIRED', 'Mã khuyến mãi đã hết hạn.');
  }
  if (!['percent', 'fixed'].includes(promotion.discountType)
    || !Number.isSafeInteger(promotion.discountValue)
    || promotion.discountValue <= 0
    || (promotion.discountType === 'percent' && promotion.discountValue > 100)) {
    throw new HttpError(409, 'PROMOTION_NOT_CONFIGURED', 'Mã khuyến mãi chưa được cấu hình mức giảm hợp lệ.');
  }
  const calculatedDiscount = promotion.discountType === 'percent'
    ? Number((BigInt(subtotal) * BigInt(promotion.discountValue)) / 100n)
    : promotion.discountValue;
  return {
    promotion,
    discountAmount: Math.min(subtotal, calculatedDiscount)
  };
}

function calculateOrderTotals(db, subtotal, shippingMethod, promotionCode) {
  const { promotion, discountAmount } = calculatePromotion(db, promotionCode, subtotal);
  const shippingFee = (subtotal >= 300000 ? 0 : 30000) + (shippingMethod === 'express' ? 30000 : 0);
  const total = subtotal + shippingFee - discountAmount;
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new HttpError(400, 'INVALID_TOTAL', 'Tổng tiền đơn hàng vượt giới hạn cho phép.');
  }
  return { promotion, discountAmount, shippingFee, total };
}

export async function quoteOrder(req, res) {
  const input = req.body;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin giỏ hàng không hợp lệ.');
  }
  const shippingMethod = String(input.shippingMethod || 'standard').toLowerCase();
  if (!['standard', 'express'].includes(shippingMethod)) throw new HttpError(400, 'INVALID_SHIPPING_METHOD', 'Phương thức giao hàng không hợp lệ.');
  const db = await readDb();
  const { resolvedItems, subtotal } = resolveItems(db, input.items);
  const { promotion, discountAmount, shippingFee, total } = calculateOrderTotals(db, subtotal, shippingMethod, input.promotionCode);
  return sendSuccess(res, 200, {
    items: resolvedItems,
    subtotal,
    shippingFee,
    discountAmount,
    promotion: promotion ? { code: promotion.code, title: promotion.title } : null,
    total
  });
}

function nextProductVersion(product) {
  const previous = Date.parse(product.updatedAt);
  return new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString();
}

export async function createOrder(req, res) {
  const { user } = await requireAuth(req, readDb);
  const order = await updateDb(async db => {
    const input = req.body;
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Thông tin đơn hàng không hợp lệ.');
    }

    const recipient = input.recipient || input;
    const fullName = String(recipient.fullName || recipient.name || '').trim();
    const phone = String(recipient.phone || '').trim();
    const email = String(recipient.email || '').trim();
    const province = String(recipient.province || '').trim();
    const district = String(recipient.district || '').trim();
    const address = String(recipient.address || '').trim();
    if (fullName.length < 2 || !/^[0-9+ ()-]{9,16}$/.test(phone) || phone.replace(/\D/g, '').length < 9 || !province || !district || !address) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ thông tin người nhận.');
    }

    const cart = Array.isArray(input.items) ? input.items : Array.isArray(input.cart) ? input.cart : [];
    if (!cart.length) throw new HttpError(400, 'EMPTY_CART', 'Giỏ hàng trống.');
    const paymentMethod = String(input.paymentMethod || input.payment || 'cod').toLowerCase();
    if (!['cod', 'bank', 'vnpay'].includes(paymentMethod)) {
      throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'Phương thức thanh toán không hợp lệ.');
    }
    if (paymentMethod === 'bank' && !isBankTransferConfigured()) {
      throw new HttpError(503, 'PAYMENT_METHOD_UNAVAILABLE', 'Chuyển khoản ngân hàng chưa được cấu hình.');
    }
    if (paymentMethod === 'vnpay' && !isVnpayConfigured()) {
      throw new HttpError(503, 'PAYMENT_METHOD_UNAVAILABLE', 'VNPay chưa được cấu hình.');
    }
    const shippingMethod = String(input.shippingMethod || input.shipping || 'standard').toLowerCase();
    if (!['standard', 'express'].includes(shippingMethod)) {
      throw new HttpError(400, 'INVALID_SHIPPING_METHOD', 'Phương thức giao hàng không hợp lệ.');
    }
    const promotionCode = input.promotionCode;

    const requestedQuantities = new Map();
    for (const item of cart) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm không hợp lệ.');
      }
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm phải từ 1 đến 99.');
      }
      const product = db.products.find(productItem =>
        productItem.id === item.productId || productItem.id === item.id || productItem.name === item.name
      );
      if (!product) {
        throw new HttpError(404, 'PRODUCT_NOT_FOUND', `Không tìm thấy sản phẩm: ${item.name || item.productId || ''}`);
      }
      if (product.status === 'inactive') {
        throw new HttpError(409, 'OUT_OF_STOCK', `Sản phẩm ${product.name} hiện không kinh doanh.`);
      }
      const requestedQuantity = (requestedQuantities.get(product.id) || 0) + quantity;
      if (!Number.isSafeInteger(requestedQuantity) || requestedQuantity > 99) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm phải từ 1 đến 99.');
      }
      requestedQuantities.set(product.id, requestedQuantity);
    }

    const resolvedItems = [];
    let subtotal = 0;
    for (const [productId, quantity] of requestedQuantities) {
      const product = db.products.find(productItem => productItem.id === productId);
      if (!Number.isSafeInteger(Number(product.price)) || Number(product.price) <= 0) {
        throw new HttpError(409, 'INVALID_PRODUCT_PRICE', `Giá sản phẩm ${product.name} không hợp lệ.`);
      }
      if (!Number.isSafeInteger(Number(product.stock)) || Number(product.stock) < quantity) {
        throw new HttpError(409, 'OUT_OF_STOCK', `Sản phẩm ${product.name} không đủ tồn kho.`);
      }
      resolvedItems.push({
        productId: product.id,
        name: product.name,
        quantity,
        price: Number(product.price),
        total: Number(product.price) * quantity
      });
      subtotal += Number(product.price) * quantity;
      if (!Number.isSafeInteger(subtotal)) throw new HttpError(400, 'INVALID_TOTAL', 'Tổng tiền đơn hàng vượt giới hạn cho phép.');
    }

    const { promotion, discountAmount, shippingFee, total } = calculateOrderTotals(db, subtotal, shippingMethod, promotionCode);
    if (!Number.isSafeInteger(total) || (paymentMethod !== 'cod' && total > Math.floor(Number.MAX_SAFE_INTEGER / 100))) {
      throw new HttpError(400, 'INVALID_TOTAL', 'Tổng tiền đơn hàng vượt giới hạn cho phép.');
    }
    if (total === 0 && paymentMethod !== 'cod') {
      throw new HttpError(400, 'FREE_ORDER_PAYMENT_METHOD', 'Đơn hàng được giảm hết tiền hàng; vui lòng chọn COD để xác nhận.');
    }
    const now = new Date();
    const orderCode = `TZ-${Date.now().toString().slice(-8)}-${randomBytes(6).toString('hex').toUpperCase()}`;
    const isCod = paymentMethod === 'cod';
    const order = {
      id: orderCode,
      code: orderCode,
      customer: fullName,
      items: resolvedItems.map(item => `${item.name} x${item.quantity}`).join(', '),
      orderItems: resolvedItems,
      total,
      subtotal,
      shippingFee,
      discountAmount,
      promotionId: promotion?.id || null,
      promotionCode: promotion?.code || null,
      promotionDiscountType: promotion?.discountType || null,
      promotionDiscountValue: promotion?.discountValue || null,
      shippingMethod,
      paymentMethod,
      paymentStatus: isCod ? 'unpaid' : 'pending',
      status: 'Chờ xác nhận',
      date: now.toISOString(),
      customerUserId: user.id,
      paymentExpiresAt: isCod ? null : new Date(now.getTime() + paymentHoldDuration).toISOString(),
      stockReleased: false,
      recipient: { fullName, phone, email, province, district, address, note: String(recipient.note || '').trim() }
    };
    const paymentDetails = getPaymentDetails(order, req.socket?.remoteAddress?.replace(/^::ffff:/, '') || '127.0.0.1');

    for (const item of resolvedItems) {
      const product = db.products.find(productItem => productItem.id === item.productId);
      product.stock -= item.quantity;
      product.updatedAt = nextProductVersion(product);
    }

    db.orders ||= [];
    db.orders.unshift(order);
    if (isCod) removePurchasedCartItems(db, user.id, resolvedItems);
    if (!isCod) {
      db.payments ||= [];
      db.payments.push({
        orderId: order.id,
        provider: paymentMethod,
        amount: total,
        status: 'pending',
        transactionId: '',
        createdAt: order.date,
        rawResponse: {}
      });
    }
    db.customers ||= [];
    let customer = db.customers.find(item => item.phone === phone || (email && item.email === email));
    if (!customer) {
      customer = {
        id: `customer-${Date.now()}`,
        name: fullName,
        email,
        phone,
        orders: 0,
        spent: 0,
        joined: new Date().toLocaleDateString('vi-VN'),
        initials: Array.from(fullName)[0] || 'K'
      };
    }
    if (!db.customers.includes(customer)) db.customers.unshift(customer);
    refreshCustomerPurchaseStats(db);

    db.summary ||= {};
    db.summary.todayRevenue = (db.summary.todayRevenue || 0) + order.total;
    db.summary.ordersToday = (db.summary.ordersToday || 0) + 1;
    db.summary.averageOrder = db.summary.todayRevenue / db.summary.ordersToday;
    return { ...order, ...paymentDetails };
  });

  sendSuccess(res, 201, order);
}
