import { products, productCard, money } from './catalog.js';
import { toast } from './cart.js';
import { getAuthToken, getCachedAuthUserId, getCurrentUser } from './auth-session.js';

const WISHLIST_KEY = 'techzone-wishlist-v1';
const WISHLIST_PREFIX = `${WISHLIST_KEY}:`;
const COMPARE_KEY = 'techzone-compare-v1';
const read = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const savedProducts = ids => ids.map(id => products.find(product => product.id === id)).filter(Boolean);
let wishlistUserId = getCachedAuthUserId();
let resolvingWishlistUser = null;

async function ensureWishlistUser() {
  if (wishlistUserId) return wishlistUserId;
  if (!getAuthToken()) return '';
  if (!resolvingWishlistUser) {
    const token = getAuthToken();
    resolvingWishlistUser = getCurrentUser().then(user => {
      if (getAuthToken() === token) wishlistUserId = user?.id || '';
      return wishlistUserId;
    });
  }
  const request = resolvingWishlistUser;
  try {
    return await request;
  } finally {
    if (resolvingWishlistUser === request) resolvingWishlistUser = null;
  }
}

function readWishlist() {
  if (!wishlistUserId) return [];
  const key = `${WISHLIST_PREFIX}${wishlistUserId}`;
  if (localStorage.getItem(key) === null && localStorage.getItem(WISHLIST_KEY) !== null) {
    write(key, read(WISHLIST_KEY));
    localStorage.removeItem(WISHLIST_KEY);
  }
  return read(key);
}

function writeWishlist(ids) {
  if (!wishlistUserId) return;
  write(`${WISHLIST_PREFIX}${wishlistUserId}`, ids);
}

export function setWishlistUserId(userId) {
  wishlistUserId = userId || '';
}

export function getWishlistIds() {
  return [...readWishlist()];
}

export function replaceWishlistIds(ids, { notify = false } = {}) {
  writeWishlist([...new Set(ids)]);
  syncButtons();
  if (notify) document.dispatchEvent(new CustomEvent('techzone:saved-change'));
}

export function getCompareIds() {
  return [...read(COMPARE_KEY)];
}

export function replaceCompareIds(ids, { notify = false } = {}) {
  write(COMPARE_KEY, [...new Set(ids)].slice(0, 4));
  syncButtons();
  if (notify) document.dispatchEvent(new CustomEvent('techzone:saved-change'));
}

export function clearSavedProducts() {
  for (const key of Object.keys(localStorage)) {
    if (key === WISHLIST_KEY || key === COMPARE_KEY) localStorage.removeItem(key);
  }
  wishlistUserId = '';
  syncButtons();
}

function renderCompareTray(ids) {
  let tray = document.querySelector('#compareTray');
  if (!ids.length) { tray?.remove(); return; }
  if (!tray) {
    document.body.insertAdjacentHTML('beforeend', '<aside class="compare-tray" id="compareTray" aria-live="polite"></aside>');
    tray = document.querySelector('#compareTray');
  }
  const chosen = savedProducts(ids);
  const signature = ids.join('|');
  if (tray.dataset.signature === signature) return;
  tray.dataset.signature = signature;
  tray.innerHTML = `<div class="compare-tray-copy"><b>Đang chọn ${chosen.length}/4 sản phẩm</b><span>${chosen.map(product=>product.name).join(' · ')}</span></div><div class="compare-tray-actions"><button type="button" data-clear-compare>Làm mới</button>${chosen.length >= 2 ? '<a class="compare-tray-cta" href="saved-products.html?tab=compare">So sánh ngay →</a>' : '<span class="compare-tray-hint">Chọn thêm 1 sản phẩm</span>'}</div>`;
}

function syncButtons() {
  const wishlist = readWishlist(), compare = read(COMPARE_KEY);
  document.querySelectorAll('[data-wishlist]').forEach(button => {
    const active = wishlist.includes(button.dataset.wishlist);
    button.classList.toggle('is-active', active);
    const pressed = String(active);
    const label = `${active ? 'Xóa' : 'Thêm'} ${products.find(p=>p.id===button.dataset.wishlist)?.name || 'sản phẩm'} ${active ? 'khỏi' : 'vào'} yêu thích`;
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    if (button.textContent !== (active ? '♥' : '♡')) button.textContent = active ? '♥' : '♡';
  });
  document.querySelectorAll('[data-compare]').forEach(button => {
    const active = compare.includes(button.dataset.compare);
    button.classList.toggle('is-active', active);
    const pressed = String(active);
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    const label = active ? '✓ Đã chọn' : '⇄ So sánh';
    if (!button.classList.contains('compare-remove') && button.textContent !== label) button.textContent = label;
  });
  const savedCount = String(new Set([...wishlist, ...compare]).size);
  document.querySelectorAll('.saved-count').forEach(count => {
    if (count.textContent !== savedCount) count.textContent = savedCount;
    count.hidden = savedCount === '0';
  });
  renderCompareTray(compare);
}

document.addEventListener('click', async event => {
  if (event.target.closest('[data-clear-compare]')) {
    write(COMPARE_KEY, []);
    syncButtons();
    document.dispatchEvent(new CustomEvent('techzone:saved-change'));
    toast('Đã xóa danh sách so sánh.');
    return;
  }
  const favorite = event.target.closest('[data-wishlist]');
  const comparison = event.target.closest('[data-compare]');
  if (!favorite && !comparison) return;
  event.preventDefault();
  event.stopPropagation();
  if (favorite) {
    if (!getAuthToken()) {
      toast('Vui lòng đăng nhập để thêm sản phẩm vào yêu thích.');
      location.href = 'auth.html?next=favorites';
      return;
    }
    try {
      if (!await ensureWishlistUser()) {
        toast('Không thể xác định tài khoản để lưu yêu thích. Vui lòng đăng nhập lại.');
        location.href = 'auth.html?next=favorites';
        return;
      }
    } catch (error) {
      toast(`Không thể xác minh tài khoản: ${error.message}`);
      location.href = 'auth.html?next=favorites';
      return;
    }
    const id = favorite.dataset.wishlist, ids = readWishlist(), exists = ids.includes(id);
    writeWishlist(exists ? ids.filter(item => item !== id) : [...ids, id]);
    toast(exists ? 'Đã xóa khỏi danh sách yêu thích.' : 'Đã thêm vào danh sách yêu thích.');
  } else {
    const id = comparison.dataset.compare, ids = read(COMPARE_KEY), exists = ids.includes(id);
    if (exists) write(COMPARE_KEY, ids.filter(item => item !== id));
    else if (ids.length >= 4) return toast('Bạn chỉ có thể so sánh tối đa 4 sản phẩm.');
    else write(COMPARE_KEY, [...ids, id]);
    toast(exists ? 'Đã bỏ sản phẩm khỏi so sánh.' : 'Đã thêm sản phẩm vào so sánh.');
  }
  syncButtons();
  document.dispatchEvent(new CustomEvent('techzone:saved-change'));
});

const nav = document.querySelector('.quick-nav');
if (nav && !nav.querySelector('[href="saved-products.html"]')) nav.insertAdjacentHTML('beforeend', '<a href="saved-products.html">♡ Yêu thích &amp; so sánh <span id="savedNavCount" class="saved-count"></span></a>');

const savedRoot = document.querySelector('#savedProductsRoot');
if (savedRoot) {
  let activeTab = new URLSearchParams(location.search).get('tab') === 'compare' ? 'compare' : 'favorites';
  function renderSaved() {
    const favorites = savedProducts(readWishlist());
    const compared = savedProducts(read(COMPARE_KEY));
    const tabs = `<div class="saved-tabs" role="tablist"><button type="button" data-saved-tab="favorites" class="${activeTab==='favorites'?'active':''}">Yêu thích <span>${favorites.length}</span></button><button type="button" data-saved-tab="compare" class="${activeTab==='compare'?'active':''}">So sánh <span>${compared.length}</span></button></div>`;
    if (activeTab === 'favorites') {
      const emptyFavorites = getAuthToken()
        ? '<div class="saved-empty"><span>♡</span><h2>Danh sách yêu thích đang trống</h2><p>Nhấn biểu tượng trái tim trên sản phẩm để lưu sản phẩm bạn quan tâm.</p><a class="primary-button" href="products.html?category=Tất%20cả">Xem sản phẩm</a></div>'
        : '<div class="saved-empty"><span>♡</span><h2>Đăng nhập để xem danh sách yêu thích</h2><p>Chỉ tài khoản đã đăng nhập mới có thể lưu và yêu thích sản phẩm.</p><a class="primary-button" href="auth.html?next=favorites">Đăng nhập</a></div>';
      savedRoot.innerHTML = `${tabs}<div class="saved-toolbar"><b>${favorites.length} sản phẩm yêu thích</b><a href="products.html?category=Tất%20cả">Khám phá sản phẩm →</a></div>${favorites.length ? `<div class="product-grid saved-grid">${favorites.map(productCard).join('')}</div>` : emptyFavorites}`;
    } else if (compared.length < 2) {
      savedRoot.innerHTML = `${tabs}<div class="saved-empty"><span>⇄</span><h2>Chọn ít nhất 2 sản phẩm để so sánh</h2><p>Thêm sản phẩm vào danh sách so sánh từ thẻ sản phẩm. Có thể chọn tối đa 4 sản phẩm.</p><a class="primary-button" href="products.html?category=Tất%20cả">Chọn sản phẩm</a></div>`;
    } else {
      const rows = [
        ['Sản phẩm', p => `<a href="product-detail.html?id=${encodeURIComponent(p.id)}">${p.emoji} ${p.name}</a>`],
        ['Danh mục', p => p.category], ['Loại', p => p.type], ['Giá', p => money(p.price)],
        ['Giá tham khảo cũ', p => money(p.old)], ['Tình trạng', p => p.categories.includes('Hàng cũ') ? 'Hàng cũ' : 'Mới'], ['Mô tả', p => p.desc]
      ];
      savedRoot.innerHTML = `${tabs}<div class="saved-toolbar"><b>Đang so sánh ${compared.length} sản phẩm</b><span>Chọn sản phẩm trên danh sách để thêm/bỏ so sánh.</span></div><div class="compare-table-wrap"><table class="compare-table"><thead><tr><th>Tiêu chí</th>${compared.map(p=>`<th><button type="button" class="compare-remove" data-compare="${p.id}" aria-label="Bỏ ${p.name} khỏi so sánh">×</button></th>`).join('')}</tr></thead><tbody>${rows.map(([label, value])=>`<tr><th>${label}</th>${compared.map(p=>`<td>${value(p)}</td>`).join('')}</tr>`).join('')}<tr><th></th>${compared.map(p=>`<td><button class="buy-btn" type="button" data-product="${p.name}">Thêm vào giỏ</button></td>`).join('')}</tr></tbody></table></div>`;
    }
    savedRoot.querySelectorAll('[data-saved-tab]').forEach(button => button.addEventListener('click', () => { activeTab = button.dataset.savedTab; renderSaved(); }));
    syncButtons();
  }
  document.addEventListener('techzone:saved-change', renderSaved);
  savedRoot.addEventListener('click', event => {
    const buy = event.target.closest('.buy-btn');
    if (buy) import('./cart.js').then(({addToCart})=>addToCart(buy.dataset.product));
  });
  renderSaved();
}

window.addEventListener('storage', event => {
  if (event.key === 'techzone-auth-token') {
    wishlistUserId = '';
    resolvingWishlistUser = null;
    ensureWishlistUser().then(() => {
      syncButtons();
      document.dispatchEvent(new CustomEvent('techzone:saved-change'));
    }).catch(error => console.error('Không thể xác minh tài khoản yêu thích.', error));
    return;
  }
  syncButtons();
  document.dispatchEvent(new CustomEvent('techzone:saved-change'));
});
window.addEventListener('techzone:auth-change', () => {
  wishlistUserId = getCachedAuthUserId();
  resolvingWishlistUser = null;
  ensureWishlistUser().then(() => {
    syncButtons();
    document.dispatchEvent(new CustomEvent('techzone:saved-change'));
  }).catch(error => console.error('Không thể xác minh tài khoản yêu thích.', error));
});
document.addEventListener('techzone:products-rendered', syncButtons);
syncButtons();
ensureWishlistUser().then(() => {
  syncButtons();
  document.dispatchEvent(new CustomEvent('techzone:saved-change'));
}).catch(error => console.error('Không thể xác minh tài khoản yêu thích.', error));
