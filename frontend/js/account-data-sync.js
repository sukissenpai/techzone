import { getAuthToken, getCachedAuthUserId, getCurrentUser } from './auth-session.js';
import { getCart, replaceCart, updateCartBadge } from './cart.js';
import { products } from './catalog.js';
import {
  clearSavedProducts,
  getCompareIds,
  getWishlistIds,
  replaceCompareIds,
  replaceWishlistIds,
  setWishlistUserId
} from './saved-products.js';

const USER_KEY = 'techzone-account-data-user';
const DIRTY_PREFIX = 'techzone-account-data-dirty:';
const RETRY_KEY = 'techzone-account-data-retry';
const cartProduct = new Map(products.map(product => [product.name, product]));
let activeSync = null;
let uploadTimer;
const pendingUploads = new Set();

function currentCartItems() {
  return Object.entries(getCart()).flatMap(([name, quantity]) => {
    const product = cartProduct.get(name);
    return product && Number.isSafeInteger(quantity) && quantity > 0
      ? [{ productId: product.id, quantity: Math.min(99, quantity) }]
      : [];
  });
}

function localItems(kind) {
  if (kind === 'cart') return currentCartItems();
  return kind === 'wishlist' ? getWishlistIds() : getCompareIds();
}

function writeLocal(kind, items) {
  if (kind === 'cart') {
    const cart = {};
    for (const item of items) {
      const product = products.find(candidate => candidate.id === item.productId);
      if (product && Number.isSafeInteger(item.quantity) && item.quantity > 0) cart[product.name] = Math.min(99, item.quantity);
    }
    replaceCart(cart);
    return;
  }
  const validIds = items.filter(id => products.some(product => product.id === id));
  if (kind === 'wishlist') replaceWishlistIds(validIds);
  else replaceCompareIds(validIds);
}

function mergeCart(localItems, serverItems) {
  const quantities = new Map();
  for (const item of [...serverItems, ...localItems]) {
    const product = products.find(candidate => candidate.id === item.productId);
    if (!product || !Number.isSafeInteger(item.quantity) || item.quantity < 1) continue;
    quantities.set(product.id, Math.min(99, (quantities.get(product.id) || 0) + item.quantity));
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
}

function mergeIds(localIds, serverIds, limit) {
  const merged = [...new Set([...serverIds, ...localIds])]
    .filter(id => products.some(product => product.id === id));
  return limit ? merged.slice(0, limit) : merged;
}

function isDirty(kind) {
  return localStorage.getItem(`${DIRTY_PREFIX}${kind}`) === '1';
}

function setDirty(kind, dirty) {
  if (dirty) localStorage.setItem(`${DIRTY_PREFIX}${kind}`, '1');
  else localStorage.removeItem(`${DIRTY_PREFIX}${kind}`);
}

async function request(kind, method, items, token) {
  const response = await fetch(`/api/me/${kind}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method === 'PUT' ? { 'Content-Type': 'application/json' } : {})
    },
    ...(method === 'PUT' ? { body: JSON.stringify({ items }) } : {}),
    signal: AbortSignal.timeout(8000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || `Không thể đồng bộ ${kind}.`);
  return result.data;
}

async function uploadKind(kind) {
  const token = getAuthToken();
  const userId = getCachedAuthUserId();
  if (!token || !userId || localStorage.getItem(USER_KEY) !== userId) return;
  const version = JSON.stringify(localItems(kind));
  setDirty(kind, true);
  try {
    await request(kind, 'PUT', JSON.parse(version), token);
    if (getAuthToken() === token && localStorage.getItem(USER_KEY) === userId
      && JSON.stringify(localItems(kind)) === version) {
      setDirty(kind, false);
      localStorage.removeItem(RETRY_KEY);
    }
  } catch (error) {
    localStorage.setItem(RETRY_KEY, '1');
    console.error(`Không thể đồng bộ ${kind}; dữ liệu đang được giữ trên thiết bị.`, error);
  }
}

async function flushUploads() {
  if (activeSync) {
    uploadTimer = setTimeout(flushUploads, 400);
    return;
  }
  const kinds = [...pendingUploads];
  pendingUploads.clear();
  await Promise.all(kinds.map(uploadKind));
  if (pendingUploads.size) {
    clearTimeout(uploadTimer);
    uploadTimer = setTimeout(flushUploads, 400);
  }
}

function scheduleUpload(kind) {
  if (!getAuthToken()) return;
  setDirty(kind, true);
  pendingUploads.add(kind);
  clearTimeout(uploadTimer);
  uploadTimer = setTimeout(flushUploads, 400);
}

async function synchronize() {
  const token = getAuthToken();
  if (!token) {
    const previousUser = localStorage.getItem(USER_KEY);
    if (previousUser) {
      replaceCart({});
      clearSavedProducts();
      for (const kind of ['cart', 'wishlist', 'compare']) setDirty(kind, false);
      pendingUploads.clear();
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(RETRY_KEY);
    }
    return;
  }
  if (activeSync) return activeSync;
  activeSync = (async () => {
    const user = await getCurrentUser();
    if (!user || getAuthToken() !== token) return;
    const userId = user.id;
    const previousUser = localStorage.getItem(USER_KEY);
    if (previousUser && previousUser !== userId) {
      replaceCart({});
      clearSavedProducts();
      for (const kind of ['cart', 'wishlist', 'compare']) setDirty(kind, false);
    }
    setWishlistUserId(userId);

    const server = await Promise.all(['cart', 'wishlist', 'compare'].map(kind => request(kind, 'GET', null, token)));
    if (getAuthToken() !== token) return;
    const newAccount = previousUser !== userId;
    const local = {
      cart: currentCartItems(),
      wishlist: getWishlistIds(),
      compare: getCompareIds()
    };
    const merged = {
      cart: newAccount && !previousUser ? mergeCart(local.cart, server[0]) : isDirty('cart') ? local.cart : server[0],
      wishlist: newAccount && !previousUser ? mergeIds(local.wishlist, server[1]) : isDirty('wishlist') ? local.wishlist : server[1],
      compare: newAccount && !previousUser ? mergeIds(local.compare, server[2], 4) : isDirty('compare') ? local.compare : server[2]
    };
    writeLocal('cart', merged.cart);
    replaceWishlistIds(merged.wishlist);
    replaceCompareIds(merged.compare);
    localStorage.setItem(USER_KEY, userId);

    const shouldUpload = ['cart', 'wishlist', 'compare'].filter((kind, index) =>
      newAccount && !previousUser
        ? JSON.stringify(merged[kind]) !== JSON.stringify(server[index])
        : isDirty(kind)
    );
    updateCartBadge();
    await Promise.all(shouldUpload.map(kind => uploadKind(kind)));
    localStorage.removeItem(RETRY_KEY);
  })().catch(error => {
    localStorage.setItem(RETRY_KEY, '1');
    console.error('Không thể tải dữ liệu tài khoản; dữ liệu hiện có trên thiết bị được giữ nguyên.', error);
  }).finally(() => {
    activeSync = null;
  });
  return activeSync;
}

document.addEventListener('techzone:cart-change', () => scheduleUpload('cart'));
document.addEventListener('techzone:saved-change', () => {
  scheduleUpload('wishlist');
  scheduleUpload('compare');
});
window.addEventListener('techzone:auth-change', event => {
  if (!getAuthToken() && event.detail?.previousUserId) {
    replaceCart({});
    clearSavedProducts();
    for (const kind of ['cart', 'wishlist', 'compare']) setDirty(kind, false);
    pendingUploads.clear();
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(RETRY_KEY);
    return;
  }
  if (event.detail?.previousUserId
    && event.detail.currentUserId
    && event.detail.previousUserId !== event.detail.currentUserId) {
    replaceCart({});
    clearSavedProducts();
    for (const kind of ['cart', 'wishlist', 'compare']) setDirty(kind, false);
    pendingUploads.clear();
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(RETRY_KEY);
  }
  synchronize();
});
window.addEventListener('storage', event => {
  if (event.key === 'techzone-auth-token' || event.key === USER_KEY || event.key === RETRY_KEY) synchronize();
});

if (getAuthToken() || localStorage.getItem(USER_KEY)) synchronize();
