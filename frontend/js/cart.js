import { products } from './catalog.js';

const CART_KEY = 'techzone-cart-v2';
const PENDING_ADD_KEY = 'techzone-pending-cart-add';
let toastTimer;

export function getCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '{}'); }
  catch { return {}; }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
  document.dispatchEvent(new CustomEvent('techzone:cart-change'));
}

export function replaceCart(cart, { notify = false } = {}) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
  if (notify) document.dispatchEvent(new CustomEvent('techzone:cart-change'));
}

export function updateCartBadge() {
  const badge = document.querySelector('#cartCount');
  if (!badge) return;
  const count = Object.values(getCart()).reduce((sum, quantity) => sum + quantity, 0);
  badge.textContent = count;
  badge.hidden = count === 0;
}

export function getCartItems() {
  const cart = getCart();
  return Object.entries(cart).map(([name, quantity]) => ({
    product: products.find(product => product.name === name), quantity
  })).filter(item => item.product);
}

export function addToCart(name, quantity = 1) {
  const count = Number(quantity);
  if (!products.some(product => product.name === name) || !Number.isSafeInteger(count) || count < 1 || count > 99) {
    toast('Sản phẩm hoặc số lượng không hợp lệ.');
    return false;
  }
  const cart = getCart();
  const total = (cart[name] || 0) + count;
  if (total > 99) {
    toast('Số lượng mỗi sản phẩm không được vượt quá 99.');
    return false;
  }
  cart[name] = total;
  saveCart(cart);
  document.dispatchEvent(new CustomEvent('techzone:cart-add', {
    detail: { product: name, quantity: count }
  }));
  toast(`Đã thêm ${count > 1 ? `${count} sản phẩm` : name} vào giỏ hàng`);
  return true;
}

export function consumePendingCartAdd() {
  const pending = sessionStorage.getItem(PENDING_ADD_KEY);
  sessionStorage.removeItem(PENDING_ADD_KEY);
  if (!pending) return null;
  try {
    const action = JSON.parse(pending);
    if (typeof action.name === 'string' && Number.isSafeInteger(action.quantity)) return action;
  } catch {
    return null;
  }
  return null;
}

export function setCartQuantity(name, quantity) {
  const cart = getCart();
  const count = Number(quantity);
  if (!Number.isSafeInteger(count) || count > 99) {
    toast('Số lượng mỗi sản phẩm phải từ 1 đến 99.');
    return;
  }
  if (count <= 0) delete cart[name];
  else cart[name] = count;
  saveCart(cart);
}

export function removeFromCart(name) {
  const cart = getCart();
  delete cart[name];
  saveCart(cart);
}

export function removePurchasedItems(items) {
  const cart = getCart();
  for (const { name, quantity } of items) {
    const remaining = Math.max(0, Number(cart[name] || 0) - Number(quantity || 0));
    if (remaining) cart[name] = remaining;
    else delete cart[name];
  }
  saveCart(cart);
}

export function toast(message) {
  const element = document.querySelector('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 2200);
}

updateCartBadge();
