import { getCartItemsForCurrentRoute, removeFromCart, setCartQuantity, toast, updateCartBadge } from './cart.js?v=cart-route-items-20261222';

const list = document.querySelector('#cartItems');
const money = value => new Intl.NumberFormat('vi-VN').format(value) + 'đ';

function renderCart() {
  const items = getCartItemsForCurrentRoute();
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  document.querySelector('#cartTitleCount').textContent = quantity ? `(${quantity} sản phẩm)` : '';
  document.querySelector('#subtotal').textContent = money(subtotal);
  document.querySelector('#total').textContent = money(subtotal);
  document.querySelector('#checkoutButton').href = `checkout.html?items=${encodeURIComponent(JSON.stringify(items.map(({ product, quantity }) => ({ productId: product.id, quantity }))))}`;
  document.querySelector('.order-summary').classList.toggle('is-empty', items.length === 0);
  list.innerHTML = items.length ? items.map(({product, quantity: count}) => `<article class="cart-item" data-product="${product.name}">
    <div class="cart-product-art" style="background:linear-gradient(145deg,#fff,${product.color})">${product.emoji}</div>
    <div class="cart-product-info"><b>${product.name}</b><small>${product.desc}</small><button class="remove-item" data-action="remove">Xóa</button></div>
    <div class="cart-unit-price">${money(product.price)}</div>
    <div class="quantity-control"><button data-action="minus" aria-label="Giảm số lượng">−</button><span>${count}</span><button data-action="plus" aria-label="Tăng số lượng">+</button></div>
    <b class="cart-line-total">${money(product.price * count)}</b>
  </article>`).join('') : '<div class="cart-empty"><div>🛍</div><h2>Giỏ hàng đang trống</h2><p>Thêm sản phẩm yêu thích để bắt đầu mua sắm nhé.</p><a class="primary-button" href="index.html#products">Khám phá sản phẩm <span>→</span></a></div>';
  updateCartBadge();
}

list.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const item = button.closest('.cart-item');
  const name = item.dataset.product;
  const current = getCartItemsForCurrentRoute().find(entry => entry.product.name === name)?.quantity || 0;
  if (button.dataset.action === 'remove') removeFromCart(name);
  if (button.dataset.action === 'plus') setCartQuantity(name, current + 1);
  if (button.dataset.action === 'minus') setCartQuantity(name, current - 1);
  renderCart();
});

function initialize() {
  document.querySelector('#checkoutButton').addEventListener('click', event => {
    if (!getCartItemsForCurrentRoute().length) {
      event.preventDefault();
      toast('Giỏ hàng đang trống.');
    }
  });
  renderCart();
}

initialize();
