import { catalogError, categories, products, productCard } from './catalog.js';
import { addToCart } from './cart.js';

const params = new URLSearchParams(location.search);
let selectedCategory = params.get('category') || 'Tất cả';
let query = params.get('q') || '';
const title = document.querySelector('#listingTitle');
const grid = document.querySelector('#listingProducts');
const searchInput = document.querySelector('#productSearch');
const sort = document.querySelector('#sortProducts');
const brandFilter = document.querySelector('#filterBrand');
const minFilter = document.querySelector('#filterMin');
const maxFilter = document.querySelector('#filterMax');
searchInput.value = query;

function brandOf(product) {
  if (product.brand) return product.brand;
  const name = product.name.toLocaleLowerCase('vi');
  if (/iphone|ipad|macbook|apple watch|airpods|airtag|apple pencil|magsafe/.test(name)) return 'Apple';
  if (/samsung|galaxy/.test(name)) return 'Samsung';
  if (/xiaomi|mijia|redmi|poco/.test(name)) return 'Xiaomi';
  if (/asus|rog|zenbook|vivobook|tuf gaming/.test(name)) return 'ASUS';
  if (/sony/.test(name)) return 'Sony';
  if (/canon/.test(name)) return 'Canon';
  if (/logitech/.test(name)) return 'Logitech';
  return 'Khác';
}

[...new Set(products.map(brandOf))].sort((a,b)=>a.localeCompare(b,'vi')).forEach(brand => {
  brandFilter.insertAdjacentHTML('beforeend', `<option value="${brand}">${brand}</option>`);
});

document.querySelector('#categoryLinks').innerHTML = `<a href="products.html?category=Tất%20cả" data-category="Tất cả">Tất cả sản phẩm</a>` + categories.map(category =>
  `<a href="products.html?category=${encodeURIComponent(category.name)}" data-category="${category.name}"><span>${category.icon}</span>${category.name}<b>›</b></a>`
).join('');

function render() {
  if (catalogError) {
    title.textContent = 'Không thể tải sản phẩm';
    document.querySelector('#listingSubtitle').textContent = 'Vui lòng kiểm tra kết nối API rồi tải lại trang.';
    document.querySelector('#resultCount').textContent = '';
    grid.innerHTML = '<div class="listing-empty"><b>Không tải được sản phẩm từ cửa hàng</b><small>Hãy kiểm tra API backend đang chạy.</small></div>';
    return;
  }
  const minPrice = Number(minFilter.value) || 0;
  const maxPrice = Number(maxFilter.value) || Infinity;
  let results = products.filter(product => (selectedCategory === 'Tất cả' || product.categories.includes(selectedCategory)) &&
    (!query || `${product.name} ${product.category} ${product.type}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))) &&
    (!brandFilter.value || brandOf(product) === brandFilter.value) && product.price >= minPrice && product.price <= maxPrice);
  if (sort.value === 'low') results.sort((a,b) => a.price-b.price);
  if (sort.value === 'high') results.sort((a,b) => b.price-a.price);
  if (sort.value === 'name') results.sort((a,b) => a.name.localeCompare(b.name,'vi'));
  const heading = selectedCategory === 'Tất cả' ? 'Tất cả sản phẩm' : selectedCategory;
  title.textContent = heading;
  document.querySelector('#listingBreadcrumb').textContent = heading;
  document.querySelector('#listingSubtitle').textContent = selectedCategory === 'Thu cũ đổi mới'
    ? 'Sản phẩm áp dụng chương trình thu cũ đổi mới (mẫu giao diện).'
    : selectedCategory === 'Khuyến mãi' ? 'Sản phẩm đang được gắn chương trình ưu đãi trong bản mẫu.' : 'Sản phẩm mẫu với tên các model thực tế từ những thương hiệu công nghệ.';
  document.querySelector('#resultCount').textContent = `${results.length} sản phẩm`;
  const filters = [];
  if (query) filters.push(`Từ khóa: “${query}”`);
  if (brandFilter.value) filters.push(brandFilter.value);
  if (minPrice) filters.push(`từ ${new Intl.NumberFormat('vi-VN').format(minPrice)}đ`);
  if (maxPrice !== Infinity) filters.push(`đến ${new Intl.NumberFormat('vi-VN').format(maxPrice)}đ`);
  document.querySelector('#activeCategory').textContent = filters.join(' · ');
  document.querySelectorAll('#categoryLinks a').forEach(link => link.classList.toggle('active', link.dataset.category === selectedCategory));
  grid.innerHTML = results.length ? results.map(productCard).join('') : '<div class="listing-empty"><span>⌕</span><b>Không tìm thấy sản phẩm phù hợp</b><small>Hãy thử từ khóa hoặc danh mục khác.</small></div>';
  document.dispatchEvent(new CustomEvent('techzone:products-rendered'));
}

grid.addEventListener('click', event => {
  const button = event.target.closest('.buy-btn');
  if (button) addToCart(button.dataset.product);
});
sort.addEventListener('change', render);
brandFilter.addEventListener('change', render);
minFilter.addEventListener('input', render);
maxFilter.addEventListener('input', render);
document.querySelector('#productFilters').addEventListener('reset', () => requestAnimationFrame(render));
searchInput.addEventListener('input', () => { query = searchInput.value.trim(); render(); });
document.querySelector('#productSearchForm').addEventListener('submit', event => { event.preventDefault(); query=searchInput.value.trim(); render(); });
render();
