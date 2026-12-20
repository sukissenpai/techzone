import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import test, { after, before } from 'node:test';

const backendDirectory = fileURLToPath(new URL('../', import.meta.url));
const token = 'integration-test-admin-token';
const customerToken = 'integration-test-customer-token';
const legacyToken = 'integration-test-legacy-token';
let baseUrl;
let databaseDirectory;
let databasePath;
let serverProcess;
let serverOutput = '';

async function unusedPort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function request(path, { method = 'GET', body, authenticated = true, authToken = token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(authenticated ? { Authorization: `Bearer ${authToken}` } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  return { response, result: await response.json() };
}

before(async () => {
  databaseDirectory = await mkdtemp(join(tmpdir(), 'techzone-product-api-'));
  databasePath = join(databaseDirectory, 'db.json');
  await writeFile(databasePath, JSON.stringify({
    summary: {},
    products: [],
    orders: [],
    customers: [],
    categories: [],
    promotions: [],
    settings: {},
    users: [
      { id: 'admin-test', role: 'admin' },
      { id: 'customer-test', role: 'customer' },
      { id: 'google-only-test', role: 'customer', email: 'google-only@example.test', provider: 'google' }
    ],
    sessions: [
      { token, userId: 'admin-test', createdAt: Date.now(), remember: false, expiresAt: Date.now() + 60_000 },
      { token: customerToken, userId: 'customer-test', createdAt: Date.now(), remember: false, expiresAt: Date.now() + 60_000 },
      { token: legacyToken, userId: 'admin-test', expiresAt: Date.now() + 5 * 24 * 60 * 60 * 1000 }
    ]
  }));
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: backendDirectory,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: '',
      BANK_BIN: '',
      BANK_ACCOUNT: '',
      BANK_ACCOUNT_NAME: '',
      VNPAY_TMN_CODE: '',
      VNPAY_HASH_SECRET: '',
      PORT: String(port),
      TECHZONE_DB_PATH: databasePath
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  serverProcess.stdout.on('data', chunk => { serverOutput += chunk; });
  serverProcess.stderr.on('data', chunk => { serverOutput += chunk; });

  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error(`Test API exited early: ${serverOutput}`);
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Test API did not start: ${serverOutput}`);
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
    await once(serverProcess, 'exit');
  }
  if (databaseDirectory) await rm(databaseDirectory, { recursive: true, force: true });
});

test('a registered staff member can be granted shared admin access', async () => {
  const legacySession = await request('/api/auth/me', { authToken: legacyToken });
  assert.equal(legacySession.response.status, 401);

  const email = 'admin-two@example.test';
  for (const [invalidEmail, invalidPhone, password] of [
    ['weak-password@example.test', '0909876542', 'short-pass1'],
    ['long-password@example.test', '0909876541', 'x'.repeat(129)]
  ]) {
    const invalidRegistration = await request('/api/auth/register', {
      method: 'POST',
      authenticated: false,
      body: { name: 'Tài khoản kiểm thử', email: invalidEmail, phone: invalidPhone, password }
    });
    assert.equal(invalidRegistration.response.status, 400);
    assert.equal(invalidRegistration.result.error.code, 'VALIDATION_ERROR');
  }

  const registered = await request('/api/auth/register', {
    method: 'POST',
    authenticated: false,
    body: { name: 'Quản trị viên hai', email, phone: '0909876543', password: 'Password@123' }
  });
  assert.equal(registered.response.status, 201);

  const promotion = spawnSync(process.execPath, ['scripts/promote-admin.js', email], {
    cwd: backendDirectory,
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: '', TECHZONE_DB_PATH: databasePath },
    encoding: 'utf8'
  });
  assert.equal(promotion.status, 0, promotion.stderr);

  const login = await request('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { email, password: 'Password@123' }
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.result.data.user.role, 'admin');
  let testDb = JSON.parse(await readFile(databasePath, 'utf8'));
  let loginSession = testDb.sessions.find(session => session.token === login.result.data.token);
  assert.ok(loginSession.expiresAt - Date.now() > 23 * 60 * 60 * 1000);
  assert.ok(loginSession.expiresAt - Date.now() <= 24 * 60 * 60 * 1000);
  const adminProducts = await request('/api/admin/products', { authToken: login.result.data.token });
  assert.equal(adminProducts.response.status, 200);

  const rememberedLogin = await request('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { email, password: 'Password@123', remember: true }
  });
  assert.equal(rememberedLogin.response.status, 200);
  testDb = JSON.parse(await readFile(databasePath, 'utf8'));
  loginSession = testDb.sessions.find(session => session.token === rememberedLogin.result.data.token);
  assert.equal(loginSession.remember, true);
  assert.ok(loginSession.expiresAt - Date.now() > 29 * 24 * 60 * 60 * 1000);
  assert.ok(loginSession.expiresAt - Date.now() <= 30 * 24 * 60 * 60 * 1000);

  for (let attempt = 0; attempt < 5; attempt++) {
    const failedLogin = await request('/api/auth/login', {
      method: 'POST',
      authenticated: false,
      body: { email, password: 'incorrect-password' }
    });
    assert.equal(failedLogin.response.status, 401);
  }
  const lockedEmailLogin = await request('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { email, password: 'Password@123' }
  });
  assert.equal(lockedEmailLogin.response.status, 429);
  assert.equal(lockedEmailLogin.result.error.code, 'LOGIN_RATE_LIMITED');
  const lockedPhoneLogin = await request('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { identity: '0909876543', password: 'Password@123' }
  });
  assert.equal(lockedPhoneLogin.response.status, 429);
});

test('password login rejects Google-only accounts without stored passwords', async () => {
  const login = await request('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { email: 'google-only@example.test', password: 'some-password' }
  });
  assert.equal(login.response.status, 401);
  assert.equal(login.result.error.code, 'INVALID_CREDENTIALS');
});

test('product edits and order lifecycle preserve inventory across cancellation and concurrent checkout', async () => {
  const created = await request('/api/admin/products', {
    method: 'POST',
    body: { name: 'Sản phẩm kiểm thử API', category: 'Laptop', price: 25000000, stock: 5, status: 'active' }
  });
  assert.equal(created.response.status, 201);
  const product = created.result.data;
  assert.equal(product.stock, 5);
  const unavailablePayment = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: {
      recipient: { fullName: 'Khách kiểm thử', phone: '0901234567', province: 'Hà Nội', district: 'Ba Đình', address: '1 phố mẫu' },
      items: [{ productId: product.id, quantity: 1 }],
      paymentMethod: 'bank'
    }
  });
  assert.equal(unavailablePayment.response.status, 503);
  assert.equal(unavailablePayment.result.error.code, 'PAYMENT_METHOD_UNAVAILABLE');
  assert.equal(product.status, 'active');

  for (const invalidProduct of [
    { name: 'Giá sai', category: 'Laptop', price: 0, stock: 1 },
    { name: 'Giá lẻ', category: 'Laptop', price: 1000.5, stock: 1 },
    { name: 'Giá quá lớn', category: 'Laptop', price: Number.MAX_SAFE_INTEGER + 1, stock: 1 },
    { name: 'Kho sai', category: 'Laptop', price: 1000, stock: 1.5 }
  ]) {
    const invalid = await request('/api/admin/products', { method: 'POST', body: invalidProduct });
    assert.equal(invalid.response.status, 400);
    assert.equal(invalid.result.error.code, 'VALIDATION_ERROR');
  }
  const invalidPriceUpdate = await request(`/api/admin/products/${encodeURIComponent(product.id)}`, {
    method: 'PATCH',
    body: { price: 1000.5 }
  });
  assert.equal(invalidPriceUpdate.response.status, 400);
  assert.equal(invalidPriceUpdate.result.error.code, 'VALIDATION_ERROR');
  const unchangedAfterInvalidPrice = await request('/api/admin/products');
  assert.equal(unchangedAfterInvalidPrice.result.data.find(item => item.id === product.id).price, product.price);

  const listed = await request('/api/products?search=ki%E1%BB%83m%20th%E1%BB%AD%20api');
  assert.equal(listed.result.data.items.some(item => item.id === product.id), true);

  const edited = await request(`/api/admin/products/${encodeURIComponent(product.id)}`, {
    method: 'PATCH',
    body: { name: 'Sản phẩm API đã sửa', category: 'PC, màn hình', price: 27000000, stock: 5, status: 'active' }
  });
  assert.equal(edited.response.status, 200);
  assert.equal(edited.result.data.name, 'Sản phẩm API đã sửa');
  assert.equal(edited.result.data.price, 27000000);
  assert.equal(edited.result.data.category, 'PC, màn hình');

  const stockUpdate = await request(`/api/admin/products/${encodeURIComponent(product.id)}/stock`, {
    method: 'PATCH',
    body: { stock: 4 }
  });
  assert.equal(stockUpdate.response.status, 200);
  assert.equal(stockUpdate.result.data.stock, 4);
  assert.notEqual(stockUpdate.result.data.updatedAt, edited.result.data.updatedAt);

  const staleEdit = await request(`/api/admin/products/${encodeURIComponent(product.id)}`, {
    method: 'PATCH',
    body: { price: 28000000, updatedAt: edited.result.data.updatedAt }
  });
  assert.equal(staleEdit.response.status, 409);
  assert.equal(staleEdit.result.error.code, 'PRODUCT_MODIFIED');

  const invalidStock = await request(`/api/admin/products/${encodeURIComponent(product.id)}/stock`, {
    method: 'PATCH',
    body: { stock: -1 }
  });
  assert.equal(invalidStock.response.status, 400);
  assert.equal(invalidStock.result.error.code, 'VALIDATION_ERROR');

  const recipient = { fullName: 'Khách kiểm thử', phone: '0901234567', province: 'Hà Nội', district: 'Ba Đình', address: '1 phố mẫu' };
  const rejectedOrder = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: { recipient, items: [{ productId: product.id, quantity: 2 }, { productId: product.id, quantity: 3 }] }
  });
  assert.equal(rejectedOrder.response.status, 409);

  const order = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: { recipient, items: [{ productId: product.id, quantity: 2 }] }
  });
  assert.equal(order.response.status, 201);
  assert.equal(order.result.data.orderItems[0].quantity, 2);

  const adminProducts = await request('/api/admin/products');
  assert.equal(adminProducts.result.data.find(item => item.id === product.id).stock, 2);

  const processing = await request(`/api/admin/orders/${encodeURIComponent(order.result.data.id)}`, {
    method: 'PATCH',
    body: { status: 'Đang xử lý' }
  });
  assert.equal(processing.response.status, 200);

  const cancelled = await request(`/api/admin/orders/${encodeURIComponent(order.result.data.id)}`, {
    method: 'PATCH',
    body: { status: 'Đã hủy' }
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.result.data.status, 'Đã hủy');

  const customerLookup = await request(`/api/orders/lookup?code=${encodeURIComponent(order.result.data.id)}&phone=${encodeURIComponent(recipient.phone)}`, { authenticated: false });
  assert.equal(customerLookup.response.status, 200);
  assert.equal(customerLookup.result.data.status, 'Đã hủy');

  const afterCancellation = await request('/api/admin/products');
  assert.equal(afterCancellation.result.data.find(item => item.id === product.id).stock, 4);

  const repeatedCancellation = await request(`/api/admin/orders/${encodeURIComponent(order.result.data.id)}`, {
    method: 'PATCH',
    body: { status: 'Đã hủy' }
  });
  assert.equal(repeatedCancellation.response.status, 200);
  const afterRepeatedCancellation = await request('/api/admin/products');
  assert.equal(afterRepeatedCancellation.result.data.find(item => item.id === product.id).stock, 4);

  const invalidTransition = await request(`/api/admin/orders/${encodeURIComponent(order.result.data.id)}`, {
    method: 'PATCH',
    body: { status: 'Đang xử lý' }
  });
  assert.equal(invalidTransition.response.status, 409);
  assert.equal(invalidTransition.result.error.code, 'INVALID_ORDER_TRANSITION');

  const concurrentOrders = await Promise.all([1, 2].map(() => request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: { recipient, items: [{ productId: product.id, quantity: 3 }] }
  })));
  assert.deepEqual(concurrentOrders.map(item => item.response.status).sort(), [201, 409]);
  const afterConcurrentOrders = await request('/api/admin/products');
  assert.equal(afterConcurrentOrders.result.data.find(item => item.id === product.id).stock, 1);

  const shippedOrder = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: { recipient, items: [{ productId: product.id, quantity: 1 }] }
  });
  assert.equal(shippedOrder.response.status, 201);
  for (const status of ['Đang xử lý', 'Đang giao']) {
    const updated = await request(`/api/admin/orders/${encodeURIComponent(shippedOrder.result.data.id)}`, {
      method: 'PATCH',
      body: { status }
    });
    assert.equal(updated.response.status, 200);
  }
  const shippedCancellation = await request(`/api/admin/orders/${encodeURIComponent(shippedOrder.result.data.id)}`, {
    method: 'PATCH',
    body: { status: 'Đã hủy' }
  });
  assert.equal(shippedCancellation.response.status, 409);
  assert.equal(shippedCancellation.result.error.code, 'INVALID_ORDER_TRANSITION');
  const afterShippedCancellation = await request('/api/admin/products');
  assert.equal(afterShippedCancellation.result.data.find(item => item.id === product.id).stock, 0);

  const disabled = await request(`/api/admin/products/${encodeURIComponent(product.id)}`, {
    method: 'PATCH',
    body: { status: 'inactive' }
  });
  assert.equal(disabled.result.data.status, 'inactive');
  const hidden = await request(`/api/products/${encodeURIComponent(product.id)}`, { authenticated: false });
  assert.equal(hidden.response.status, 404);
});

test('admin can manage categories and promotions with validation and product-reference safety', async () => {
  const unauthenticatedCategories = await request('/api/admin/categories', { authenticated: false });
  assert.equal(unauthenticatedCategories.response.status, 401);
  const customerPromotions = await request('/api/admin/promotions', { authToken: customerToken });
  assert.equal(customerPromotions.response.status, 403);

  const createdCategory = await request('/api/admin/categories', {
    method: 'POST',
    body: { name: 'Danh mục kiểm thử', icon: '🧪' }
  });
  assert.equal(createdCategory.response.status, 201);
  const category = createdCategory.result.data;

  const publicCategories = await request('/api/categories', { authenticated: false });
  assert.equal(publicCategories.response.status, 200);
  assert.equal(publicCategories.result.data.some(item => item.name === category.name), true);

  const duplicateCategory = await request('/api/admin/categories', {
    method: 'POST',
    body: { name: category.name.toLocaleUpperCase('vi') }
  });
  assert.equal(duplicateCategory.response.status, 409);
  assert.equal(duplicateCategory.result.error.code, 'CATEGORY_EXISTS');

  const createdProduct = await request('/api/admin/products', {
    method: 'POST',
    body: { name: 'Sản phẩm danh mục test', category: category.name, price: 100000, stock: 2, status: 'active' }
  });
  assert.equal(createdProduct.response.status, 201);

  const renamedCategory = await request(`/api/admin/categories/${encodeURIComponent(category.name)}`, {
    method: 'PATCH',
    body: { name: 'Danh mục đã đổi tên', icon: '📦' }
  });
  assert.equal(renamedCategory.response.status, 200);
  const productsAfterRename = await request('/api/admin/products');
  const renamedProduct = productsAfterRename.result.data.find(item => item.id === createdProduct.result.data.id);
  assert.equal(renamedProduct.category, 'Danh mục đã đổi tên');
  assert.equal(renamedProduct.categories.includes('Danh mục đã đổi tên'), true);

  const deleteUsedCategory = await request(`/api/admin/categories/${encodeURIComponent(renamedCategory.result.data.name)}`, { method: 'DELETE' });
  assert.equal(deleteUsedCategory.response.status, 409);
  assert.equal(deleteUsedCategory.result.error.code, 'CATEGORY_IN_USE');

  const unusedCategory = await request('/api/admin/categories', {
    method: 'POST',
    body: { name: 'Danh mục chưa dùng' }
  });
  const deletedCategory = await request(`/api/admin/categories/${encodeURIComponent(unusedCategory.result.data.name)}`, { method: 'DELETE' });
  assert.equal(deletedCategory.response.status, 200);
  assert.equal(deletedCategory.result.data.deleted, true);

  const createdPromotion = await request('/api/admin/promotions', {
    method: 'POST',
    body: {
      code: 'tech-sale',
      title: 'Ưu đãi kiểm thử',
      description: 'Chương trình kiểm thử',
      expires: '2099-12-31',
      discountType: 'percent',
      discountValue: 10,
      status: 'active'
    }
  });
  assert.equal(createdPromotion.response.status, 201);
  const promotion = createdPromotion.result.data;
  assert.equal(promotion.code, 'TECH-SALE');

  const duplicatePromotion = await request('/api/admin/promotions', {
    method: 'POST',
    body: {
      code: 'TECH-SALE',
      title: 'Mã bị trùng',
      expires: '2099-12-31',
      discountType: 'percent',
      discountValue: 10
    }
  });
  assert.equal(duplicatePromotion.response.status, 409);
  assert.equal(duplicatePromotion.result.error.code, 'PROMOTION_EXISTS');

  const invalidPromotion = await request('/api/admin/promotions', {
    method: 'POST',
    body: { code: 'BAD-DATE', title: 'Ngày sai', expires: '2026-02-31', discountType: 'percent', discountValue: 10 }
  });
  assert.equal(invalidPromotion.response.status, 400);
  assert.equal(invalidPromotion.result.error.code, 'VALIDATION_ERROR');
  const invalidDiscount = await request('/api/admin/promotions', {
    method: 'POST',
    body: { code: 'BAD-RATE', title: 'Mức giảm sai', expires: '2099-12-31', discountType: 'percent', discountValue: 101 }
  });
  assert.equal(invalidDiscount.response.status, 400);
  assert.equal(invalidDiscount.result.error.code, 'VALIDATION_ERROR');

  const editedPromotion = await request(`/api/admin/promotions/${encodeURIComponent(promotion.id)}`, {
    method: 'PATCH',
    body: { status: 'inactive', description: 'Đã tạm dừng' }
  });
  assert.equal(editedPromotion.response.status, 200);
  assert.equal(editedPromotion.result.data.status, 'inactive');

  const deletedPromotion = await request(`/api/admin/promotions/${encodeURIComponent(promotion.id)}`, { method: 'DELETE' });
  assert.equal(deletedPromotion.response.status, 200);
  assert.equal((await request('/api/admin/promotions')).result.data.some(item => item.id === promotion.id), false);
});

test('promotion discounts are server-calculated for quotes and persisted orders', async () => {
  const product = await request('/api/admin/products', {
    method: 'POST',
    body: { name: 'Sản phẩm áp mã test', category: 'Laptop', price: 200000, stock: 5, status: 'active' }
  });
  assert.equal(product.response.status, 201);

  const promotion = await request('/api/admin/promotions', {
    method: 'POST',
    body: {
      code: 'SAVE10',
      title: 'Giảm mười phần trăm',
      description: '',
      expires: '2099-12-31',
      discountType: 'percent',
      discountValue: 10,
      status: 'active'
    }
  });
  assert.equal(promotion.response.status, 201);

  const quote = await request('/api/orders/quote', {
    authenticated: false,
    method: 'POST',
    body: { items: [{ productId: product.result.data.id, quantity: 2 }], shippingMethod: 'standard', promotionCode: 'save10' }
  });
  assert.equal(quote.response.status, 200);
  assert.equal(quote.result.data.subtotal, 400000);
  assert.equal(quote.result.data.shippingFee, 0);
  assert.equal(quote.result.data.discountAmount, 40000);
  assert.equal(quote.result.data.total, 360000);
  assert.equal(quote.result.data.promotion.code, 'SAVE10');

  const invalidQuote = await request('/api/orders/quote', {
    authenticated: false,
    method: 'POST',
    body: { items: [{ productId: product.result.data.id, quantity: 1 }], shippingMethod: 'standard', promotionCode: 'NOT-A-CODE' }
  });
  assert.equal(invalidQuote.response.status, 400);
  assert.equal(invalidQuote.result.error.code, 'INVALID_PROMOTION');

  const order = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: {
      recipient: {
        fullName: 'Khách áp mã',
        phone: '0905554321',
        email: 'promotion-order@example.test',
        province: 'Hà Nội',
        district: 'Ba Đình',
        address: '2 phố mẫu'
      },
      items: [{ productId: product.result.data.id, quantity: 1 }],
      shippingMethod: 'standard',
      paymentMethod: 'cod',
      promotionCode: 'SAVE10'
    }
  });
  assert.equal(order.response.status, 201);
  assert.equal(order.result.data.subtotal, 200000);
  assert.equal(order.result.data.shippingFee, 30000);
  assert.equal(order.result.data.discountAmount, 20000);
  assert.equal(order.result.data.total, 210000);
  assert.equal(order.result.data.promotionCode, 'SAVE10');
  assert.equal(order.result.data.promotionId, promotion.result.data.id);

  const fixedPromotion = await request(`/api/admin/promotions/${encodeURIComponent(promotion.result.data.id)}`, {
    method: 'PATCH',
    body: { discountType: 'fixed', discountValue: 25000 }
  });
  assert.equal(fixedPromotion.response.status, 200);
  const fixedQuote = await request('/api/orders/quote', {
    authenticated: false,
    method: 'POST',
    body: { items: [{ productId: product.result.data.id, quantity: 1 }], shippingMethod: 'standard', promotionCode: 'SAVE10' }
  });
  assert.equal(fixedQuote.response.status, 200);
  assert.equal(fixedQuote.result.data.discountAmount, 25000);
  assert.equal(fixedQuote.result.data.total, 205000);

  const invalidOrder = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: {
      recipient: {
        fullName: 'Khách áp mã',
        phone: '0905554321',
        province: 'Hà Nội',
        district: 'Ba Đình',
        address: '2 phố mẫu'
      },
      items: [{ productId: product.result.data.id, quantity: 1 }],
      paymentMethod: 'cod',
      promotionCode: 'NOT-A-CODE'
    }
  });
  assert.equal(invalidOrder.response.status, 400);
  const currentProduct = (await request('/api/admin/products')).result.data.find(item => item.id === product.result.data.id);
  assert.equal(currentProduct.stock, 4);
});

test('customer purchase stats count completed COD sales and exclude refunded orders', async () => {
  const productResponse = await request('/api/admin/products', {
    method: 'POST',
    body: { name: 'Sản phẩm thống kê khách hàng', category: 'Laptop', price: 250000, stock: 3, status: 'active' }
  });
  assert.equal(productResponse.response.status, 201);

  const recipient = {
    fullName: 'Khách thống kê',
    phone: '0905551234',
    email: 'customer-stats@example.test',
    province: 'Hà Nội',
    district: 'Ba Đình',
    address: '1 phố mẫu'
  };
  const createdOrder = await request('/api/orders', {
    method: 'POST',
    authToken: customerToken,
    body: {
      recipient,
      items: [{ productId: productResponse.result.data.id, quantity: 1 }],
      paymentMethod: 'cod'
    }
  });
  assert.equal(createdOrder.response.status, 201);

  let customer = (await request('/api/admin/customers')).result.data.find(item => item.phone === recipient.phone);
  assert.equal(customer.orders, 0);
  assert.equal(customer.spent, 0);

  for (const status of ['Đang xử lý', 'Đang giao', 'Đã hoàn tất']) {
    const updated = await request(`/api/admin/orders/${encodeURIComponent(createdOrder.result.data.id)}`, {
      method: 'PATCH',
      body: { status }
    });
    assert.equal(updated.response.status, 200);
  }
  customer = (await request('/api/admin/bootstrap')).result.data.customers.find(item => item.phone === recipient.phone);
  assert.equal(customer.orders, 1);
  assert.equal(customer.spent, createdOrder.result.data.total);

  const refund = await request(`/api/payments/${encodeURIComponent(createdOrder.result.data.id)}/refund`, {
    method: 'POST',
    body: { transactionId: 'REFUND-TEST-1', note: 'Hoàn tiền kiểm thử' }
  });
  assert.equal(refund.response.status, 200);
  customer = (await request('/api/admin/customers')).result.data.find(item => item.phone === recipient.phone);
  assert.equal(customer.orders, 0);
  assert.equal(customer.spent, 0);
});
