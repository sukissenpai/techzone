import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrder } from '../controllers/orderController.js';

test('creating an order requires an authenticated account', async () => {
  await assert.rejects(
    () => createOrder({ headers: {}, body: {} }, {}),
    { status: 401, code: 'AUTH_REQUIRED' }
  );
});
