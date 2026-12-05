import { renderProducts } from './catalog.js';
import { addToCart, toast } from './cart.js';

renderProducts();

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

document.querySelector('#catalogBtn').addEventListener('click', () => document.querySelector('#sideMenu').classList.toggle('open'));
document.querySelector('#mobileMenu').addEventListener('click', () => document.querySelector('#sideMenu').classList.toggle('open'));
document.querySelector('#subscribeForm').addEventListener('submit', event => {
  event.preventDefault();
  toast('Cảm ơn bạn đã đăng ký nhận ưu đãi!');
  event.currentTarget.reset();
});
