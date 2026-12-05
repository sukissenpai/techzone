import { categories, products, productCard } from './catalog.js';
import { addToCart } from './cart.js';

const params = new URLSearchParams(location.search);
let selectedCategory = params.get('category') || 'Tất cả';
let query = params.get('q') || '';
const title = document.querySelector('#listingTitle');
const grid = document.querySelector('#listingProducts');
const searchInput = document.querySelector('#productSearch');
const sort = document.querySelector('#sortProducts');
searchInput.value = query;

document.querySelector('#categoryLinks').innerHTML = `<a href="products.html?category=Tất%20cả" data-category="Tất cả">Tất cả sản phẩm</a>` + categories.map(category =>
  `<a href="products.html?category=${encodeURIComponent(category.name)}" data-category="${category.name}"><span>${category.icon}</span>${category.name}<b>›</b></a>`
).join('');

function render() {
  let results = products.filter(product => (selectedCategory === 'Tất cả' || product.categories.includes(selectedCategory)) &&
    (!query || `${product.name} ${product.category} ${product.type}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))));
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
  document.querySelector('#activeCategory').textContent = query ? `Từ khóa: “${query}”` : '';
  document.querySelectorAll('#categoryLinks a').forEach(link => link.classList.toggle('active', link.dataset.category === selectedCategory));
  grid.innerHTML = results.length ? results.map(productCard).join('') : '<div class="listing-empty"><span>⌕</span><b>Không tìm thấy sản phẩm phù hợp</b><small>Hãy thử từ khóa hoặc danh mục khác.</small></div>';
}

grid.addEventListener('click', event => {
  const button = event.target.closest('.buy-btn');
  if (button) addToCart(button.dataset.product);
});
sort.addEventListener('change', render);
searchInput.addEventListener('input', () => { query = searchInput.value.trim(); render(); });
document.querySelector('#productSearchForm').addEventListener('submit', event => { event.preventDefault(); query=searchInput.value.trim(); render(); });
render();
