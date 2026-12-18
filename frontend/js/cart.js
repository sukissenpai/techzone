import { products } from './catalog.js';
import { getAuthToken } from './auth-session.js';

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

export function addToCart(name, quantity = 1, next = 'cart') {
  const count = Number(quantity);
  if (!products.some(product => product.name === name) || !Number.isSafeInteger(count) || count < 1 || count > 99) {
    toast('Sản phẩm hoặc số lượng không hợp lệ.');
    return false;
  }
  if (!getAuthToken()) {
    sessionStorage.setItem(PENDING_ADD_KEY, JSON.stringify({ name, quantity: count }));
    location.href = `auth.html?next=${encodeURIComponent(next)}`;
    return false;
  }
  const cart = getCart();
  cart[name] = (cart[name] || 0) + count;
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
  if (quantity <= 0) delete cart[name];
  else cart[name] = quantity;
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
