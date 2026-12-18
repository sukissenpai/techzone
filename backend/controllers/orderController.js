import { randomBytes } from 'node:crypto';
import { updateDb } from '../utils/db.js';
import { HttpError, sendSuccess } from '../utils/http.js';

function nextProductVersion(product) {
  const previous = Date.parse(product.updatedAt);
  return new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString();
}

export async function createOrder(req, res) {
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
    if (fullName.length < 2 || phone.length < 9 || !province || !district || !address) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ thông tin người nhận.');
    }

    const cart = Array.isArray(input.items) ? input.items : Array.isArray(input.cart) ? input.cart : [];
    if (!cart.length) throw new HttpError(400, 'EMPTY_CART', 'Giỏ hàng trống.');
    const paymentMethod = String(input.paymentMethod || input.payment || 'cod').toLowerCase();
    if (!['cod', 'bank'].includes(paymentMethod)) {
      throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'Phương thức thanh toán không hợp lệ.');
    }
    const shippingMethod = String(input.shippingMethod || input.shipping || 'standard').toLowerCase();
    if (!['standard', 'express'].includes(shippingMethod)) {
      throw new HttpError(400, 'INVALID_SHIPPING_METHOD', 'Phương thức giao hàng không hợp lệ.');
    }

    const requestedQuantities = new Map();
    for (const item of cart) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm không hợp lệ.');
      }
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm không hợp lệ.');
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
      if (!Number.isSafeInteger(requestedQuantity)) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng sản phẩm không hợp lệ.');
      }
      requestedQuantities.set(product.id, requestedQuantity);
    }

    const resolvedItems = [];
    let subtotal = 0;
    for (const [productId, quantity] of requestedQuantities) {
      const product = db.products.find(productItem => productItem.id === productId);
      if (product.stock < quantity) throw new HttpError(409, 'OUT_OF_STOCK', `Sản phẩm ${product.name} không đủ tồn kho.`);
      resolvedItems.push({
        productId: product.id,
        name: product.name,
        quantity,
        price: product.price,
        total: product.price * quantity
      });
      subtotal += product.price * quantity;
    }

    for (const item of resolvedItems) {
      const product = db.products.find(productItem => productItem.id === item.productId);
      product.stock -= item.quantity;
      product.updatedAt = nextProductVersion(product);
    }

    const shippingFee = (subtotal >= 300000 ? 0 : 30000) + (shippingMethod === 'express' ? 30000 : 0);
    const orderCode = `TZ-${Date.now().toString().slice(-8)}-${randomBytes(2).toString('hex').toUpperCase()}`;
    const order = {
      id: orderCode,
      code: orderCode,
      customer: fullName,
      items: resolvedItems.map(item => `${item.name} x${item.quantity}`).join(', '),
      orderItems: resolvedItems,
      total: subtotal + shippingFee,
      subtotal,
      shippingFee,
      shippingMethod,
      paymentMethod,
      status: 'Chờ xác nhận',
      date: new Date().toISOString(),
      recipient: { fullName, phone, email, province, district, address, note: String(recipient.note || '').trim() }
    };

    db.orders ||= [];
    db.orders.unshift(order);
    db.customers ||= [];
    let customer = db.customers.find(item => item.phone === phone || (email && item.email === email));
    if (!customer) {
      customer = {
        id: `customer-${Date.now()}`,
        name: fullName,
        email,
        phone,
        orders: 1,
        spent: order.total,
        joined: new Date().toLocaleDateString('vi-VN'),
        initials: Array.from(fullName)[0] || 'K'
      };
    } else {
      customer.orders += 1;
      customer.spent += order.total;
    }
    if (!db.customers.includes(customer)) db.customers.unshift(customer);

    db.summary ||= {};
    db.summary.todayRevenue = (db.summary.todayRevenue || 0) + order.total;
    db.summary.ordersToday = (db.summary.ordersToday || 0) + 1;
    db.summary.averageOrder = db.summary.todayRevenue / db.summary.ordersToday;
    return order;
  });

  sendSuccess(res, 201, order);
}
