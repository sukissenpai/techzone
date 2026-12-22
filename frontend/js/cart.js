import { products } from './catalog.js';

const CART_KEY = 'techzone-cart-v2';
const SESSION_CART_KEY = 'techzone-cart-v2-session';
const PENDING_ADD_KEY = 'techzone-pending-cart-add';
let toastTimer;

function readStoredCart() {
  const stores = [];
  try { stores.push([window.localStorage, CART_KEY]); } catch {}
  try { stores.push([window.sessionStorage, SESSION_CART_KEY]); } catch {}
  for (const [storage, key] of stores) {
    try {
      const value = JSON.parse(storage.getItem(key) || '{}');
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {}
  }
  return {};
}

function writeStoredCart(cart) {
  const stores = [];
  try { stores.push([window.localStorage, CART_KEY]); } catch {}
  try { stores.push([window.sessionStorage, SESSION_CART_KEY]); } catch {}
  for (const [storage, key] of stores) {
    try {
      storage.setItem(key, JSON.stringify(cart));
      return true;
    } catch {}
  }
  return false;
}

export function getCart() {
  return readStoredCart();
}

function saveCart(cart) {
  if (!writeStoredCart(cart)) return false;
  updateCartBadge();
  document.dispatchEvent(new CustomEvent('techzone:cart-change'));
  return true;
}

export function replaceCart(cart, { notify = false } = {}) {
  if (!writeStoredCart(cart)) return false;
  updateCartBadge();
  if (notify) document.dispatchEvent(new CustomEvent('techzone:cart-change'));
  return true;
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

export function getCartItemsForCurrentRoute() {
  const params = new URLSearchParams(window.location.search);
  const saved = getCartItems();
  const exactItems = params.get('items');
  if (exactItems) {
    try {
      const parsed = JSON.parse(exactItems);
      if (Array.isArray(parsed)) {
        const byId = new Map();
        for (const entry of parsed) {
          const product = products.find(item => item.id === entry.productId);
          const quantity = Number(entry.quantity);
          if (product && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 99) {
            byId.set(product.id, { product, quantity });
          }
        }
        if (byId.size) return [...byId.values()];
      }
    } catch {}
  }

  const productId = params.get('addProduct');
  const quantity = Number(params.get('quantity') || 1);
  const product = products.find(item => item.id === productId);
  if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return saved;
  const existing = saved.find(item => item.product.id === product.id);
  if (existing) return saved.map(item => item.product.id === product.id
    ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
    : item);
  return [...saved, { product, quantity }];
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
  if (!saveCart(cart)) {
    toast('Trình duyệt không cho phép lưu giỏ hàng. Hãy bật bộ nhớ trang web rồi thử lại.');
    return false;
  }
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
  if (!saveCart(cart)) toast('Không thể lưu thay đổi giỏ hàng trong trình duyệt này.');
}

export function removeFromCart(name) {
  const cart = getCart();
  delete cart[name];
  if (!saveCart(cart)) toast('Không thể lưu thay đổi giỏ hàng trong trình duyệt này.');
}

export function removePurchasedItems(items) {
  const cart = getCart();
  for (const { name, quantity } of items) {
    const remaining = Math.max(0, Number(cart[name] || 0) - Number(quantity || 0));
    if (remaining) cart[name] = remaining;
    else delete cart[name];
  }
  if (!saveCart(cart)) toast('Không thể lưu thay đổi giỏ hàng trong trình duyệt này.');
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
