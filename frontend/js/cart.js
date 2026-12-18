import { products } from './catalog.js';

const CART_KEY = 'techzone-cart-v2';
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

export function addToCart(name) {
  const cart = getCart();
  cart[name] = (cart[name] || 0) + 1;
  saveCart(cart);
  document.dispatchEvent(new CustomEvent('techzone:cart-add', { detail: { product: name } }));
  toast(`Đã thêm ${name} vào giỏ hàng`);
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

export function toast(message) {
  const element = document.querySelector('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 2200);
}

updateCartBadge();
