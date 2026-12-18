import { categories, products, renderProducts } from './catalog.js';
import { addToCart, toast } from './cart.js';
import { getCurrentUser } from './auth-session.js';

renderProducts();

async function showSignedInUser() {
  const accountLabel = document.querySelector('#headerAccountLabel');
  if (!accountLabel) return;

  try {
    const user = await getCurrentUser();
    if (!user) return;

    const userName = document.createElement('b');
    userName.textContent = user.name;
    accountLabel.replaceChildren(
      document.createTextNode('Chào mừng'),
      document.createElement('br'),
      userName
    );
    accountLabel.parentElement.setAttribute('aria-label', `Tài khoản của ${user.name}`);
  } catch (error) {
    toast(`Không thể xác minh phiên đăng nhập: ${error.message}`);
  }
}

showSignedInUser();

function currentFilter() {
  return document.querySelector('.deal-pills button.active')?.dataset.filter || 'Tất cả';
}

document.querySelector('#dealProducts').addEventListener('click', event => {
  const button = event.target.closest('.buy-btn');
  if (button) addToCart(button.dataset.product);
});
document.querySelector('#bestProducts').addEventListener('click', event => {
  const button = event.target.closest('.buy-btn');
  if (button) addToCart(button.dataset.product);
});

document.querySelectorAll('.deal-pills button').forEach(button => button.addEventListener('click', () => {
  document.querySelector('.deal-pills button.active')?.classList.remove('active');
  button.classList.add('active');
  renderProducts(button.dataset.filter, document.querySelector('#searchInput').value.trim());
}));

document.querySelector('#searchForm').addEventListener('submit', event => {
  event.preventDefault();
  const query = document.querySelector('#searchInput').value.trim();
  location.href = query ? `products.html?q=${encodeURIComponent(query)}` : 'products.html?category=Tất%20cả';
});
document.querySelector('#searchInput').addEventListener('input', event => {
  const query = event.target.value.trim();
  if (query.length > 1 || !query) renderProducts(currentFilter(), query);
});

const megaMenu = document.querySelector('#megaMenu');
const megaCategories = document.querySelector('#megaCategories');
const megaContent = document.querySelector('#megaContent');
const menuItems = [
  {name:'Deal sốc mỗi ngày',icon:'⚡',kind:'category',category:'Khuyến mãi'},
  ...categories.map(category => ({...category,kind:'category'})),
  {name:'Tin công nghệ',icon:'▤',kind:'news'}
];
const newsItems = [
  ['Top thiết bị đáng nâng cấp nhất mùa này','top-thiet-bi'],['Chọn laptop phù hợp với nhu cầu học tập','chon-laptop'],
  ['Hệ sinh thái thiết bị thông minh có gì hay?','he-sinh-thai'],['Thói quen nhỏ giúp pin thiết bị bền hơn','bao-ve-pin'],
  ['Mẹo chụp ảnh đẹp hơn bằng điện thoại','chup-anh-dep'],['Chọn tai nghe cho học tập và làm việc','chon-tai-nghe']
];

function productUrl(name) {
  const product = products.find(item => item.name === name);
  return product ? `product-detail.html?id=${encodeURIComponent(product.id)}` : `products.html?q=${encodeURIComponent(name)}`;
}
function categoryUrl(name) { return `products.html?category=${encodeURIComponent(name)}`; }

function renderMegaContent(item) {
  megaCategories.querySelectorAll('button').forEach(button => {
    const active = button.dataset.menuName === item.name;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current','true'); else button.removeAttribute('aria-current');
  });

  if (item.kind === 'news') {
    megaContent.innerHTML = `<div class="mega-heading"><span>TECHZONE JOURNAL</span><h2>Chuyện công nghệ</h2><p>Tin tức, hướng dẫn và mẹo chọn thiết bị.</p></div><div class="mega-news-grid">${newsItems.map(([name,id],index) => `<a href="news.html?id=${id}"><span>0${index+1}</span><b>${name}</b><i>↗</i></a>`).join('')}</div><div class="mega-footer"><span>Khám phá góc nhìn công nghệ mới nhất</span><a href="news.html">Xem tất cả bài viết →</a></div>`;
    return;
  }

  const matching = products.filter(product => product.categories.includes(item.category));
  const isDeals = item.name === 'Deal sốc mỗi ngày';
  const brands = [...new Set(matching.map(product => product.name.split(' ')[0]))];
  const types = [...new Set(matching.map(product => product.type))];
  const brandMarkup = brands.map(brand => `<a href="${productUrl(brand)}">${brand}</a>`).join('');
  const productGroups = types.map(type => {
    const inGroup = matching.filter(product => product.type === type);
    return `<section class="mega-product-group"><h3>${type}<span>⚡</span></h3><div>${inGroup.map(product => `<a href="${productUrl(product.name)}">${product.name}<b>›</b></a>`).join('')}</div></section>`;
  }).join('');

  megaContent.innerHTML = `<div class="mega-heading"><span>${isDeals ? 'ƯU ĐÃI ĐANG DIỄN RA' : 'KHÁM PHÁ DANH MỤC'}</span><h2>${item.name}</h2><p>${isDeals ? 'Chọn nhanh những sản phẩm đang có khuyến mãi trong bản mẫu.' : `Thương hiệu và sản phẩm ${item.name.toLocaleLowerCase('vi')} đang có trên TechZone.`}</p></div><div class="mega-columns"><section class="mega-brand-group"><h3>Thương hiệu</h3><div class="mega-brand-grid">${brandMarkup || '<span>Đang cập nhật</span>'}</div>${item.category === 'Điện thoại, Tablet' ? '<h3>Mức giá tham khảo</h3><div class="mega-price-list"><a href="products.html?category=Điện%20thoại%2C%20Tablet">Dưới 5 triệu</a><a href="products.html?category=Điện%20thoại%2C%20Tablet">Từ 5 – 15 triệu</a><a href="products.html?category=Điện%20thoại%2C%20Tablet">Từ 15 – 30 triệu</a><a href="products.html?category=Điện%20thoại%2C%20Tablet">Trên 30 triệu</a></div>' : ''}</section><section class="mega-hot-group"><h3>Sản phẩm nổi bật <span>⚡</span></h3>${productGroups || '<p>Đang cập nhật sản phẩm.</p>'}</section></div><div class="mega-footer"><span>${matching.length} sản phẩm trong danh mục</span><a href="${categoryUrl(item.category)}">Xem tất cả ${item.name} →</a></div>`;
}

megaCategories.innerHTML = menuItems.map(item => `<button type="button" data-menu-name="${item.name}" data-menu-kind="${item.kind}" data-category="${item.category || ''}"><span>${item.icon}</span><b>${item.name}</b><i>›</i></button>`).join('');
megaCategories.querySelectorAll('button').forEach((button,index) => {
  const item = menuItems[index];
  button.addEventListener('mouseenter', () => renderMegaContent(item));
  button.addEventListener('focus', () => renderMegaContent(item));
  button.addEventListener('click', () => renderMegaContent(item));
});

function setMenuOpen(open) {
  megaMenu.hidden = !open;
  document.body.classList.toggle('menu-open',open);
  if (open) {
    const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
    document.body.style.setProperty('--menu-backdrop-top',`${Math.max(0,headerBottom)}px`);
  } else {
    document.body.style.removeProperty('--menu-backdrop-top');
  }
  document.querySelector('#catalogBtn').setAttribute('aria-expanded',String(open));
  document.querySelector('#mobileMenu').setAttribute('aria-expanded',String(open));
  if (open) renderMegaContent(menuItems[0]);
}
document.querySelector('#catalogBtn').addEventListener('click', () => setMenuOpen(megaMenu.hidden));
document.querySelector('#mobileMenu').addEventListener('click', () => setMenuOpen(megaMenu.hidden));
document.addEventListener('click', event => {
  if (!megaMenu.hidden && !megaMenu.contains(event.target) && !event.target.closest('#catalogBtn, #mobileMenu')) setMenuOpen(false);
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') setMenuOpen(false); });
megaContent.addEventListener('click', event => { if (event.target.closest('a')) setMenuOpen(false); });
document.querySelector('#subscribeForm').addEventListener('submit', event => {
  event.preventDefault();
  toast('Cảm ơn bạn đã đăng ký nhận ưu đãi!');
  event.currentTarget.reset();
});
