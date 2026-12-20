import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = await mkdtemp(join(tmpdir(), 'techzone-account-features-'));
const databasePath = join(directory, 'db.json');
process.env.DATABASE_URL = '';
process.env.TECHZONE_DB_PATH = databasePath;
const now = Date.now();
await writeFile(databasePath, JSON.stringify({
  products: [
    { id: 'iphone-17', name: 'iPhone 17 256GB', category: 'Điện thoại, Tablet', type: 'Điện thoại', price: 28990000, stock: 5, status: 'active' },
    { id: 'inactive-phone', name: 'Ngừng bán', category: 'Điện thoại, Tablet', type: 'Điện thoại', price: 1000, stock: 0, status: 'inactive' }
  ],
  users: [
    { id: 'user-a', name: 'Nguyễn An', role: 'customer' },
    { id: 'user-b', name: 'Trần Bình', role: 'customer' },
    { id: 'admin-a', name: 'Quản trị', role: 'admin' }
  ],
  sessions: ['token-a', 'token-b', 'token-admin'].map((token, index) => ({
    token,
    userId: ['user-a', 'user-b', 'admin-a'][index],
    createdAt: now,
    remember: true,
    expiresAt: now + 86_400_000
  })),
  orders: [{
    customerUserId: 'user-a',
    status: 'Đã hoàn tất',
    orderItems: [{ productId: 'iphone-17', quantity: 1 }]
  }]
}), 'utf8');

const [{ handleUserData }, { handleProductReviews }, { generationConfigForModel, handleChat, relevantProducts, validateMessages }, { handleSupport }, { handleAdmin }] = await Promise.all([
  import('../routes/userDataRoutes.js'),
  import('../routes/productReviewRoutes.js'),
  import('../routes/chatRoutes.js'),
  import('../routes/supportRoutes.js'),
  import('../routes/adminRoutes.js')
]);

function request(method, path, body, token, address = '127.0.0.1') {
  const serialized = body === undefined ? '' : JSON.stringify(body);
  return {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    socket: { remoteAddress: address },
    urlObject: new URL(path, 'http://localhost'),
    async *[Symbol.asyncIterator]() {
      if (serialized) yield Buffer.from(serialized);
    }
  };
}

function response() {
  return {
    status: 0,
    headers: {},
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; },
    data() { return JSON.parse(this.body); }
  };
}

function streamingResponse() {
  return {
    status: 0,
    headers: {},
    body: '',
    destroyed: false,
    writableEnded: false,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    write(chunk) { this.body += chunk; return true; },
    end() { this.writableEnded = true; },
    once() {},
    removeListener() {}
  };
}

test('account data, public reviews, Gemini validation and support requests', async t => {
  t.after(async () => {
    await rm(directory, { recursive: true, force: true });
    delete process.env.TECHZONE_DB_PATH;
  });

  const cartResponse = response();
  await handleUserData(request('PUT', '/api/me/cart', { items: [{ productId: 'iphone-17', quantity: 2 }] }, 'token-a'), cartResponse, '/api/me/cart');
  assert.equal(cartResponse.status, 200);
  assert.deepEqual(cartResponse.data().data, [{ productId: 'iphone-17', quantity: 2 }]);

  const otherUserCart = response();
  await handleUserData(request('GET', '/api/me/cart', undefined, 'token-b'), otherUserCart, '/api/me/cart');
  assert.deepEqual(otherUserCart.data().data, []);
  const wishlistResponse = response();
  await handleUserData(request('PUT', '/api/me/wishlist', { items: ['iphone-17'] }, 'token-a'), wishlistResponse, '/api/me/wishlist');
  const readWishlistResponse = response();
  await handleUserData(request('GET', '/api/me/wishlist', undefined, 'token-a'), readWishlistResponse, '/api/me/wishlist');
  assert.deepEqual(readWishlistResponse.data().data, ['iphone-17']);

  await assert.rejects(
    () => handleUserData(request('PUT', '/api/me/compare', { items: ['iphone-17', 'iphone-17', 'iphone-17', 'iphone-17', 'iphone-17'] }, 'token-a'), response(), '/api/me/compare'),
    { status: 400, code: 'LIMIT_EXCEEDED' }
  );
  await assert.rejects(
    () => handleUserData(request('PUT', '/api/me/wishlist', { items: ['inactive-phone'] }, 'token-a'), response(), '/api/me/wishlist'),
    { status: 400, code: 'PRODUCT_NOT_AVAILABLE' }
  );

  const createReviewResponse = response();
  await handleProductReviews(request('POST', '/api/products/iphone-17/reviews', {
    rating: 5,
    title: '<script>title</script>',
    content: '<script>alert(1)</script> This is a review.',
    authorName: 'Tên giả mạo'
  }, 'token-a'), createReviewResponse, '/api/products/iphone-17/reviews');
  assert.equal(createReviewResponse.status, 201);
  assert.equal(createReviewResponse.data().data.review.authorName, 'Nguyễn An');
  assert.equal(createReviewResponse.data().data.review.verified, true);

  const reviewResponse = response();
  await handleProductReviews(request('GET', '/api/products/iphone-17/reviews?page=1'), reviewResponse, '/api/products/iphone-17/reviews');
  assert.equal(reviewResponse.data().data.averageRating, 5);
  assert.equal(reviewResponse.data().data.items[0].content, '<script>alert(1)</script> This is a review.');

  const ownReviewResponse = response();
  await handleProductReviews(request('GET', '/api/products/iphone-17/reviews/mine', undefined, 'token-a'), ownReviewResponse, '/api/products/iphone-17/reviews/mine');
  const reviewId = ownReviewResponse.data().data.id;
  const moderationResponse = response();
  await handleAdmin(request('PATCH', `/api/admin/reviews/${reviewId}`, { status: 'hidden' }, 'token-admin'), moderationResponse, `/api/admin/reviews/${reviewId}`);
  assert.equal(moderationResponse.data().data.status, 'hidden');

  const hiddenReviewResponse = response();
  await handleProductReviews(request('GET', '/api/products/iphone-17/reviews?page=1'), hiddenReviewResponse, '/api/products/iphone-17/reviews');
  assert.equal(hiddenReviewResponse.data().data.total, 0);
  const adminReviewsResponse = response();
  await handleAdmin(request('GET', '/api/admin/reviews', undefined, 'token-admin'), adminReviewsResponse, '/api/admin/reviews');
  assert.equal(adminReviewsResponse.data().data[0].status, 'hidden');

  const recommendationDb = {
    products: [
      { id: 'iphone-17', name: 'iPhone 17 256GB', brand: 'Apple', category: 'Điện thoại, Tablet', type: 'Điện thoại', price: 28990000, stock: 5, status: 'active' },
      { id: 'zenbook', name: 'ASUS Zenbook 14', brand: 'ASUS', category: 'Laptop', type: 'Laptop', price: 22990000, stock: 4, ram: '16GB', status: 'active' },
      { id: 'cheap-phone', name: 'Samsung Galaxy A', brand: 'Samsung', category: 'Điện thoại, Tablet', type: 'Điện thoại', price: 10000000, stock: 3, status: 'active' }
    ]
  };
  assert.equal(relevantProducts(recommendationDb, 'iPhone 17 256GB giá bao nhiêu?')[0].id, 'iphone-17');
  assert.deepEqual(relevantProducts(recommendationDb, 'ASUS laptop dưới 25 triệu').map(product => product.id), ['zenbook']);
  assert.deepEqual(relevantProducts(recommendationDb, 'iPhone dưới 15 triệu'), []);
  assert.deepEqual(generationConfigForModel('gemini-3.5-flash-lite'), {
    maxOutputTokens: 1024,
    thinkingConfig: { thinkingLevel: 'MINIMAL' }
  });
  assert.equal(validateMessages(Array.from({ length: 8 }, (_, index) => ({
    role: index === 7 ? 'user' : index % 2 ? 'assistant' : 'user',
    content: 'Nội dung tin nhắn'
  }))).length, 8);
  assert.equal(validateMessages([
    { role: 'assistant', content: 'a'.repeat(1200) },
    { role: 'user', content: 'Câu hỏi tiếp theo' }
  ]).length, 2);
  assert.throws(() => validateMessages([
    { role: 'assistant', content: 'a'.repeat(1201) },
    { role: 'user', content: 'Câu hỏi tiếp theo' }
  ]), { status: 400, code: 'INVALID_MESSAGES' });
  await assert.rejects(
    () => handleChat(request('POST', '/api/chat', {
      messages: [{ role: 'user', content: 'a'.repeat(501) }]
    }, undefined), response(), '/api/chat'),
    { status: 400, code: 'INVALID_MESSAGES' }
  );
  await assert.rejects(
    () => handleChat(request('POST', '/api/chat', {
      messages: Array.from({ length: 9 }, (_, index) => ({
        role: index === 8 ? 'user' : index % 2 ? 'assistant' : 'user',
        content: 'Nội dung tin nhắn'
      }))
    }, undefined, '127.0.0.11'), response(), '/api/chat'),
    { status: 400, code: 'INVALID_MESSAGES' }
  );

  const originalAiKey = process.env.AI_API_KEY;
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  delete process.env.AI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      () => handleChat(request('POST', '/api/chat', {
        messages: [{ role: 'user', content: 'iPhone 17 256GB giá bao nhiêu?' }]
      }, undefined, '127.0.0.9'), response(), '/api/chat'),
      { status: 503, code: 'AI_NOT_CONFIGURED' }
    );
  } finally {
    if (originalAiKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = originalAiKey;
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
  }

  const originalFetch = globalThis.fetch;
  const originalChatApiKey = process.env.AI_API_KEY;
  const originalChatModel = process.env.AI_MODEL;
  process.env.AI_API_KEY = 'test-key';
  process.env.AI_MODEL = 'gemini-3.5-flash-lite';
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /:streamGenerateContent\?alt=sse$/);
    const requestBody = JSON.parse(options.body);
    assert.equal(requestBody.generationConfig.maxOutputTokens, 1024);
    assert.equal(requestBody.generationConfig.thinkingConfig.thinkingLevel, 'MINIMAL');
    assert.equal(requestBody.generationConfig.temperature, undefined);
    assert.match(requestBody.systemInstruction.parts[0].text, /2–3 lựa chọn/);
    return new Response([
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Xin chào ' }] } }] })}\n\n`,
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'TechZone!' }] } }] })}\n\n`
    ].join(''), { headers: { 'Content-Type': 'text/event-stream' } });
  };
  try {
    const chatStreamResponse = streamingResponse();
    await handleChat(request('POST', '/api/chat', {
      messages: [{ role: 'user', content: 'iPhone 17 256GB giá bao nhiêu?' }]
    }, undefined, '127.0.0.12'), chatStreamResponse, '/api/chat');
    assert.equal(chatStreamResponse.status, 200);
    assert.match(chatStreamResponse.headers['Content-Type'], /text\/event-stream/);
    assert.match(chatStreamResponse.body, /event: delta/);
    assert.match(chatStreamResponse.body, /Xin chào /);
    assert.match(chatStreamResponse.body, /event: done/);
    assert.equal(chatStreamResponse.writableEnded, true);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalChatApiKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = originalChatApiKey;
    if (originalChatModel === undefined) delete process.env.AI_MODEL;
    else process.env.AI_MODEL = originalChatModel;
  }

  const supportResponse = response();
  await handleSupport(request('POST', '/api/support', {
    name: 'Khách hàng',
    contact: 'khach@example.com',
    topic: 'Sản phẩm',
    message: 'Tôi muốn được tư vấn về sản phẩm này.'
  }, undefined, '127.0.0.8'), supportResponse, '/api/support');
  assert.equal(supportResponse.status, 201);
  assert.equal(supportResponse.data().data.status, 'new');
  const adminSupportResponse = response();
  await handleAdmin(request('GET', '/api/admin/support-requests', undefined, 'token-admin'), adminSupportResponse, '/api/admin/support-requests');
  assert.equal(adminSupportResponse.data().data[0].contact, 'khach@example.com');
});
