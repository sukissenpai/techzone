import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError } from './http.js';

const VNPAY_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

export function isVnpayConfigured() {
  return Boolean(process.env.VNPAY_TMN_CODE && process.env.VNPAY_HASH_SECRET && process.env.VNPAY_RETURN_URL);
}

export function isBankTransferConfigured() {
  return Boolean(process.env.BANK_BIN && process.env.BANK_ACCOUNT && process.env.BANK_ACCOUNT_NAME);
}

function sortedEncodedParams(params) {
  return Object.keys(params).sort().reduce((result, key) => {
    result[key] = encodeURIComponent(String(params[key])).replace(/%20/g, '+');
    return result;
  }, {});
}

function signatureFor(params) {
  if (!process.env.VNPAY_HASH_SECRET) {
    throw new HttpError(503, 'VNPAY_NOT_CONFIGURED', 'Thanh toán VNPay chưa được cấu hình.');
  }
  const sorted = sortedEncodedParams(params);
  const signingData = Object.entries(sorted).map(([key, value]) => `${key}=${value}`).join('&');
  return createHmac('sha512', process.env.VNPAY_HASH_SECRET).update(signingData, 'utf8').digest('hex');
}

export function verifyVnpaySignature(params, receivedHash) {
  if (typeof receivedHash !== 'string' || !/^[a-f\d]{128}$/i.test(receivedHash)) return false;
  const expected = signatureFor(params);
  const received = Buffer.from(receivedHash, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return received.length === expectedBuffer.length && timingSafeEqual(received, expectedBuffer);
}

function vietnamDate(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

export function createVnpayUrl(order, ipAddress, now = new Date()) {
  if (!isVnpayConfigured()) {
    throw new HttpError(503, 'VNPAY_NOT_CONFIGURED', 'Thanh toán VNPay chưa được cấu hình.');
  }
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: process.env.VNPAY_TMN_CODE,
    vnp_Amount: String(order.total * 100),
    vnp_CurrCode: 'VND',
    vnp_TxnRef: order.id,
    vnp_OrderInfo: `Thanh toan don ${order.id}`,
    vnp_OrderType: 'other',
    vnp_Locale: 'vn',
    vnp_ReturnUrl: process.env.VNPAY_RETURN_URL,
    vnp_IpAddr: ipAddress || '127.0.0.1',
    vnp_CreateDate: vietnamDate(now),
    vnp_ExpireDate: vietnamDate(new Date(now.getTime() + 15 * 60 * 1000))
  };
  const sorted = sortedEncodedParams(params);
  const query = Object.entries(sorted).map(([key, value]) => `${key}=${value}`).join('&');
  return `${process.env.VNPAY_URL || VNPAY_URL}?${query}&vnp_SecureHash=${signatureFor(params)}`;
}

export function createBankQrUrl(order) {
  if (!isBankTransferConfigured()) {
    throw new HttpError(503, 'BANK_TRANSFER_NOT_CONFIGURED', 'Chuyển khoản ngân hàng chưa được cấu hình.');
  }
  const params = new URLSearchParams({
    amount: String(order.total),
    addInfo: order.id,
    accountName: process.env.BANK_ACCOUNT_NAME
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(process.env.BANK_BIN)}-${encodeURIComponent(process.env.BANK_ACCOUNT)}-compact2.png?${params}`;
}
