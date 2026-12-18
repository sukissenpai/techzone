import test from 'node:test';
import assert from 'node:assert/strict';
import { createVnpayUrl, createBankQrUrl, verifyVnpaySignature } from '../utils/payments.js';

const originalEnv = {
  VNPAY_TMN_CODE: process.env.VNPAY_TMN_CODE,
  VNPAY_HASH_SECRET: process.env.VNPAY_HASH_SECRET,
  VNPAY_RETURN_URL: process.env.VNPAY_RETURN_URL,
  VNPAY_URL: process.env.VNPAY_URL,
  BANK_BIN: process.env.BANK_BIN,
  BANK_ACCOUNT: process.env.BANK_ACCOUNT,
  BANK_ACCOUNT_NAME: process.env.BANK_ACCOUNT_NAME
};

test.after(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('VNPay URL signs the complete transaction payload and exposes an expiry time', () => {
  process.env.VNPAY_TMN_CODE = 'TEST1234';
  process.env.VNPAY_HASH_SECRET = 'sandbox-secret-for-tests';
  process.env.VNPAY_RETURN_URL = 'http://127.0.0.1:3000/api/payments/vnpay/return';
  process.env.VNPAY_URL = 'https://sandbox.example.test/pay';
  const paymentUrl = new URL(createVnpayUrl(
    { id: 'TZ-12345678-ABCD', total: 345000 },
    '127.0.0.1',
    new Date('2026-01-02T03:04:05.000Z')
  ));
  const params = Object.fromEntries(paymentUrl.searchParams);
  const signature = params.vnp_SecureHash;
  delete params.vnp_SecureHash;

  assert.equal(paymentUrl.origin, 'https://sandbox.example.test');
  assert.equal(params.vnp_Amount, '34500000');
  assert.equal(params.vnp_ExpireDate, '20260102101905');
  assert.equal(verifyVnpaySignature(params, signature), true);
  assert.equal(verifyVnpaySignature({ ...params, vnp_Amount: '1' }, signature), false);
});

test('VietQR payload uses the server-calculated amount and order reference', () => {
  process.env.BANK_BIN = '970436';
  process.env.BANK_ACCOUNT = '123456789';
  process.env.BANK_ACCOUNT_NAME = 'TECHZONE TEST';
  const qrUrl = new URL(createBankQrUrl({ id: 'TZ-87654321-ABCD', total: 450000 }));

  assert.match(qrUrl.pathname, /970436-123456789-compact2\.png$/);
  assert.equal(qrUrl.searchParams.get('amount'), '450000');
  assert.equal(qrUrl.searchParams.get('addInfo'), 'TZ-87654321-ABCD');
  assert.equal(qrUrl.searchParams.get('accountName'), 'TECHZONE TEST');
});
