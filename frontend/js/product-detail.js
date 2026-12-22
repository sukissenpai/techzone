import { catalogError, categories, money, productCard, products } from './catalog.js';
import { addToCart, getCart, setCartQuantity, toast } from './cart.js?v=cart-route-items-20261222';
import { getAuthToken } from './auth-session.js';

const root = document.querySelector('#productDetailRoot');
const params = new URLSearchParams(location.search);
const requestedId = params.get('id');
const requestedName = params.get('name');
const product = products.find(item => item.id === requestedId)
  || products.find(item => item.name === requestedName);

function brandName(name){
  if(/^(iphone|ipad|airpods|apple watch|macbook|mac mini|mac studio)/i.test(name))return 'Apple';
  const brands=['Samsung','Xiaomi','Apple','ASUS','Sony','Canon','Logitech','Mijia','MacBook'];
  const brand=brands.find(item=>name.toLocaleLowerCase('vi').startsWith(item.toLocaleLowerCase('vi')));
  if(brand==='Mijia')return 'Xiaomi · Mijia';
  if(brand==='MacBook')return 'Apple';
  return brand||'Đang cập nhật';
}

function unavailable(){
  document.title='Không tìm thấy sản phẩm | TechZone';
  root.innerHTML='<section class="product-not-found"><span class="section-kicker">TECHZONE STORE</span><h1>Không tìm thấy sản phẩm</h1><p>Đường dẫn có thể không còn hợp lệ. Bạn có thể quay lại danh sách để chọn sản phẩm khác.</p><a class="primary-button detail-back-link" href="products.html?category=Tất%20cả">Xem tất cả sản phẩm <span>→</span></a></section>';
}

function specificationPanel(item){
  const condition=item.categories.includes('Hàng cũ')?'Hàng đã qua sử dụng':'Sản phẩm mới';
  return `<h2>Thông tin cơ bản</h2><table class="detail-spec-table"><tbody><tr><th>Tên sản phẩm</th><td>${item.name}</td></tr><tr><th>Thương hiệu</th><td>${brandName(item.name)}</td></tr><tr><th>Danh mục</th><td>${item.category}</td></tr><tr><th>Tình trạng</th><td>${condition}</td></tr><tr><th>Bảo hành</th><td>${item.desc}</td></tr></tbody></table><p class="detail-data-note">Thông số kỹ thuật chi tiết như chip, màn hình, dung lượng và màu sắc chưa có trong catalog frontend nên chưa hiển thị ở đây.</p>`;
}

function reviewPanel(){
  return `<div class="detail-tab-panel customer-reviews-panel" role="tabpanel" data-detail-panel="reviews" hidden>
    <div class="review-summary"><div><span class="section-kicker">ĐÁNH GIÁ NGƯỜI DÙNG</span><h2>Đánh giá sản phẩm</h2><p>Khách hàng đã đăng nhập có thể chia sẻ trải nghiệm. Đơn đã hoàn tất sẽ có nhãn “Đã mua hàng”.</p></div><div class="review-score"><strong data-review-average>0.0</strong><span data-review-stars>☆☆☆☆☆</span><small data-review-count>Chưa có đánh giá</small></div></div>
    <div class="review-breakdown" data-review-breakdown></div>
    <div class="review-form-root" data-review-form-root></div>
    <div class="review-list" data-review-list aria-live="polite"></div>
    <button class="review-more" type="button" data-review-more hidden>Xem thêm đánh giá</button>
  </div>`;
}

function addTextElement(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

async function requestReviews(path, options = {}) {
  const response = await fetch(path, { ...options, signal: AbortSignal.timeout(8000) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Không thể tải đánh giá.');
  return result.data;
}

function renderReviewSummary(summary) {
  const panel = root.querySelector('[data-detail-panel="reviews"]');
  panel.querySelector('[data-review-average]').textContent = Number(summary.averageRating || 0).toFixed(1);
  const rounded = Math.round(Number(summary.averageRating || 0));
  panel.querySelector('[data-review-stars]').textContent = `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
  panel.querySelector('[data-review-count]').textContent = `${summary.total || 0} đánh giá`;
  const breakdown = panel.querySelector('[data-review-breakdown]');
  breakdown.replaceChildren();
  for (let rating = 5; rating >= 1; rating -= 1) {
    const row = document.createElement('div');
    row.className = 'review-breakdown-row';
    addTextElement(row, 'span', '', `${rating} sao`);
    const track = document.createElement('span');
    track.className = 'review-breakdown-track';
    const fill = document.createElement('span');
    fill.style.width = `${summary.total ? Math.min(100, (summary.counts?.[rating] || 0) / summary.total * 100) : 0}%`;
    track.append(fill);
    row.append(track);
    addTextElement(row, 'span', '', String(summary.counts?.[rating] || 0));
    breakdown.append(row);
  }
}

function createReviewElement(review) {
  const article = document.createElement('article');
  article.className = 'product-review';
  const header = document.createElement('div');
  header.className = 'product-review-header';
  const author = document.createElement('b');
  author.textContent = review.authorName || 'Khách hàng';
  header.append(author);
  if (review.verified) addTextElement(header, 'span', 'verified-review', '✓ Đã mua hàng');
  addTextElement(header, 'span', 'product-review-date', new Date(review.createdAt).toLocaleDateString('vi-VN'));
  article.append(header);
  addTextElement(article, 'div', 'product-review-stars', `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`);
  if (review.title) addTextElement(article, 'h3', 'product-review-title', review.title);
  addTextElement(article, 'p', 'product-review-content', review.content);
  return article;
}

function renderReviewList(items, append = false) {
  const list = root.querySelector('[data-review-list]');
  if (!append) list.replaceChildren();
  if (!append && !items.length) {
    addTextElement(list, 'p', 'review-empty', 'Chưa có đánh giá. Hãy là người đầu tiên chia sẻ trải nghiệm.');
    return;
  }
  for (const review of items) list.append(createReviewElement(review));
}

function renderReviewForm(userReview) {
  const formRoot = root.querySelector('[data-review-form-root]');
  formRoot.replaceChildren();
  if (!getAuthToken()) {
    const prompt = document.createElement('div');
    prompt.className = 'review-login-prompt';
    addTextElement(prompt, 'p', '', 'Đăng nhập để gửi đánh giá hoặc chia sẻ trải nghiệm của bạn.');
    const link = document.createElement('a');
    link.className = 'primary-button';
    link.href = `auth.html?next=product-review&productId=${encodeURIComponent(product.id)}`;
    link.textContent = 'Đăng nhập để viết đánh giá →';
    prompt.append(link);
    formRoot.append(prompt);
    return;
  }

  const form = document.createElement('form');
  form.className = 'product-review-form';
  form.dataset.reviewForm = 'true';
  addTextElement(form, 'h3', '', userReview ? 'Sửa đánh giá của bạn' : 'Viết đánh giá');
  const ratingLabel = document.createElement('label');
  ratingLabel.className = 'review-field-label';
  ratingLabel.textContent = 'Đánh giá của bạn';
  const rating = document.createElement('select');
  rating.name = 'rating';
  rating.required = true;
  for (let value = 5; value >= 1; value -= 1) {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = `${value} sao`;
    rating.append(option);
  }
  ratingLabel.append(rating);
  form.append(ratingLabel);
  const titleLabel = document.createElement('label');
  titleLabel.className = 'review-field-label';
  titleLabel.textContent = 'Tiêu đề (không bắt buộc)';
  const title = document.createElement('input');
  title.name = 'title';
  title.maxLength = 120;
  title.value = userReview?.title || '';
  titleLabel.append(title);
  form.append(titleLabel);
  const contentLabel = document.createElement('label');
  contentLabel.className = 'review-field-label';
  contentLabel.textContent = 'Nội dung đánh giá';
  const content = document.createElement('textarea');
  content.name = 'content';
  content.required = true;
  content.minLength = 10;
  content.maxLength = 1000;
  content.value = userReview?.content || '';
  content.placeholder = 'Chia sẻ trải nghiệm của bạn (10–1000 ký tự)';
  contentLabel.append(content);
  form.append(contentLabel);
  const actions = document.createElement('div');
  actions.className = 'review-form-actions';
  const submit = document.createElement('button');
  submit.className = 'primary-button';
  submit.type = 'submit';
  submit.textContent = userReview ? 'Cập nhật đánh giá' : 'Gửi đánh giá';
  actions.append(submit);
  if (userReview) {
    const remove = document.createElement('button');
    remove.className = 'review-delete';
    remove.type = 'button';
    remove.textContent = 'Xóa đánh giá';
    remove.addEventListener('click', async () => {
      if (!confirm('Bạn có chắc muốn xóa đánh giá này?')) return;
      try {
        const summary = await requestReviews(`/api/products/${encodeURIComponent(product.id)}/reviews/mine`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${getAuthToken()}` }
        });
        renderReviewSummary(summary);
        await loadReviews();
        toast('Đã xóa đánh giá.');
      } catch (error) {
        toast(error.message);
      }
    });
    actions.append(remove);
  }
  form.append(actions);
  const status = addTextElement(form, 'p', 'review-form-status', '');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    submit.disabled = true;
    status.textContent = 'Đang gửi đánh giá…';
    const data = new FormData(form);
    const endpoint = userReview
      ? `/api/products/${encodeURIComponent(product.id)}/reviews/mine`
      : `/api/products/${encodeURIComponent(product.id)}/reviews`;
    try {
      const result = await requestReviews(endpoint, {
        method: userReview ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: Number(data.get('rating')),
          title: String(data.get('title') || ''),
          content: String(data.get('content') || '')
        })
      });
      renderReviewSummary(result.summary);
      await loadReviews();
      toast(userReview ? 'Đã cập nhật đánh giá.' : 'Cảm ơn bạn đã gửi đánh giá.');
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    }
  });
  formRoot.append(form);
  if (userReview) rating.value = String(userReview.rating);
}

async function loadReviews(page = 1, append = false) {
  const list = root.querySelector('[data-review-list]');
  if (!list) return;
  try {
    const summary = await requestReviews(`/api/products/${encodeURIComponent(product.id)}/reviews?page=${page}`);
    renderReviewSummary(summary);
    renderReviewList(summary.items || [], append);
    const more = root.querySelector('[data-review-more]');
    more.hidden = page >= summary.pagination.totalPages;
    more.onclick = () => loadReviews(page + 1, true);

    if (getAuthToken()) {
      try {
        const mine = await requestReviews(`/api/products/${encodeURIComponent(product.id)}/reviews/mine`, {
          headers: { Authorization: `Bearer ${getAuthToken()}` }
        });
        renderReviewForm(mine);
      } catch (error) {
        renderReviewForm(null);
        toast(`Không thể tải đánh giá của bạn: ${error.message}`);
      }
    } else {
      renderReviewForm(null);
    }
  } catch (error) {
    list.replaceChildren();
    addTextElement(list, 'p', 'review-empty', `Không thể tải đánh giá: ${error.message}`);
  }
}

function render(){
  if(catalogError){
    document.title='Không thể tải sản phẩm | TechZone';
    root.innerHTML='<section class="product-not-found"><span class="section-kicker">TECHZONE STORE</span><h1>Không thể tải sản phẩm</h1><p>Vui lòng kiểm tra kết nối API rồi tải lại trang.</p><a class="primary-button detail-back-link" href="products.html?category=Tất%20cả">Quay lại cửa hàng <span>→</span></a></section>';
    return;
  }
  if(!product){unavailable();return}
  document.title=`${product.name} | TechZone`;
  const category=categories.find(item=>item.name===product.category);
  const categoryHref=`products.html?category=${encodeURIComponent(product.category)}`;
  const oldPrice=Number(product.old)||0;
  const saving=oldPrice>product.price?Math.round((oldPrice-product.price)/oldPrice*100):0;
  const description=product.desc||'Thông tin sản phẩm đang được cập nhật.';
  document.querySelector('#productBreadcrumb').innerHTML=`<a href="index.html">Trang chủ</a><span>›</span><a href="${categoryHref}">${category?.name||'Sản phẩm'}</a><span>›</span><b>${product.name}</b>`;
  const related=products.filter(item=>item.id!==product.id&&(item.category===product.category||item.type===product.type)).slice(0,4);

  root.innerHTML=`<section class="product-detail-top">
    <div class="detail-gallery"><div class="detail-main-visual" style="--product-tint:${product.color||'#eaf5fb'}"><span class="detail-product-badge">${product.badge||'TechZone'}</span><div class="detail-product-emoji" aria-label="Hình minh họa ${product.name}">${product.emoji||'▣'}</div><small class="detail-art-caption">Hình minh họa · Ảnh sản phẩm đang được cập nhật</small></div><div class="detail-gallery-foot"><span><i></i> Cửa hàng TechZone</span><a href="${categoryHref}">Xem thêm ${category?.name||'sản phẩm'} →</a></div></div>
    <section class="detail-summary"><span class="detail-category">${category?.icon||'▣'} ${product.category}</span><h1>${product.name}</h1><div class="detail-meta"><span>${brandName(product.name)}</span><span class="detail-rating-stars" aria-label="Chưa có đánh giá">☆☆☆☆☆</span><span>Mã: ${product.id}</span></div>
      <div class="detail-price-box"><div class="detail-price-line"><strong class="detail-price">${money(product.price)}</strong>${oldPrice>product.price?`<span class="detail-old-price">${money(oldPrice)}</span><span class="detail-saving">-${saving}%</span>`:''}</div><small class="detail-price-note">Giá bán hiện tại từ hệ thống cửa hàng.</small></div>
      <div class="detail-stock-row"><span class="detail-stock-dot"></span>${product.stock > 0 ? `Còn ${product.stock} sản phẩm` : 'Hết hàng'}</div>
      <div class="detail-benefits"><div class="detail-benefit"><span>✓</span><div><b>Thông tin bảo hành</b>${description}</div></div><div class="detail-benefit"><span>⌖</span><div><b>Giao hàng</b><a href="shipping.html">Xem chính sách giao hàng</a></div></div></div>
      <div class="detail-buy-row"><div class="detail-quantity" aria-label="Chọn số lượng"><button type="button" data-quantity="minus" aria-label="Giảm số lượng">−</button><input id="quantityInput" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Số lượng" /><button type="button" data-quantity="plus" aria-label="Tăng số lượng">＋</button></div><a class="detail-add-button" href="cart.html?addProduct=${encodeURIComponent(product.id)}&amp;quantity=1" role="button" data-detail-action="add" ${product.stock <= 0?'aria-disabled="true"':''}>${product.stock <= 0?'Hết hàng':'＋ Thêm vào giỏ'}</a><a class="detail-buy-button" href="checkout.html?items=${encodeURIComponent(JSON.stringify([{productId:product.id,quantity:1}]))}" role="button" data-detail-action="buy" ${product.stock <= 0?'aria-disabled="true"':''}>Mua ngay →</a></div><div class="detail-saved-actions"><button type="button" class="compare-toggle" data-compare="${product.id}" aria-pressed="false">⇄ So sánh sản phẩm</button><button type="button" class="compare-toggle" data-wishlist="${product.id}" aria-pressed="false">♡ Thêm vào yêu thích</button><a href="saved-products.html">Mở danh sách yêu thích và so sánh →</a></div>
      <p class="detail-payment-note">Tồn kho và giá bán được lấy từ hệ thống cửa hàng.</p>
    </section>
  </section>
  <section class="product-information" id="productReviews"><div class="detail-tabs" role="tablist" aria-label="Thông tin sản phẩm"><button class="active" type="button" role="tab" aria-selected="true" data-detail-tab="overview">Mô tả sản phẩm</button><button type="button" role="tab" aria-selected="false" data-detail-tab="specifications">Thông tin cơ bản</button><button type="button" role="tab" aria-selected="false" data-detail-tab="reviews">Đánh giá</button></div><div class="detail-tab-panel" role="tabpanel" data-detail-panel="overview"><h2>${product.name}</h2><p>${description}</p><p>Danh mục: <a href="${categoryHref}">${product.category}</a>. Thông tin chi tiết sẽ được bổ sung trong catalog sản phẩm.</p></div><div class="detail-tab-panel" role="tabpanel" data-detail-panel="specifications" hidden>${specificationPanel(product)}</div>${reviewPanel()}</section>
  ${related.length?`<section class="related-products"><div class="section-heading"><div><span class="section-kicker">CÓ THỂ BẠN CŨNG QUAN TÂM</span><h2>Sản phẩm liên quan</h2></div><a class="see-all" href="${categoryHref}">Xem danh mục <b>→</b></a></div><div class="product-grid">${related.map(productCard).join('')}</div></section>`:''}`;

  root.querySelectorAll('[data-detail-tab]').forEach(tab=>tab.addEventListener('click',()=>{
    root.querySelectorAll('[data-detail-tab]').forEach(item=>{const active=item===tab;item.classList.toggle('active',active);item.setAttribute('aria-selected',String(active))});
    root.querySelectorAll('[data-detail-panel]').forEach(panel=>{panel.hidden=panel.dataset.detailPanel!==tab.dataset.detailTab});
  }));
  root.querySelector('[data-open-reviews]')?.addEventListener('click',event=>{
    event.preventDefault();
    root.querySelector('[data-detail-tab="reviews"]').click();
    document.querySelector('#productReviews').scrollIntoView({behavior:'smooth',block:'start'});
  });
  if(location.hash==='#productReviews'){
    root.querySelector('[data-detail-tab="reviews"]').click();
    requestAnimationFrame(()=>document.querySelector('#productReviews').scrollIntoView({behavior:'smooth',block:'start'}));
  }
  root.querySelectorAll('[data-quantity]').forEach(button=>button.addEventListener('click',()=>{
    const input=root.querySelector('#quantityInput');
    const next=Number(input.value||1)+(button.dataset.quantity==='plus'?1:-1);
    input.value=Math.max(1,Math.min(99,next));
    updatePurchaseLinks();
  }));
  function updatePurchaseLinks() {
    const quantity = Math.max(1, Math.min(99, Number(root.querySelector('#quantityInput').value) || 1));
    root.querySelector('[data-detail-action="add"]').href = `cart.html?addProduct=${encodeURIComponent(product.id)}&quantity=${quantity}`;
    root.querySelector('[data-detail-action="buy"]').href = `checkout.html?items=${encodeURIComponent(JSON.stringify([{ productId: product.id, quantity }]))}`;
  }
  root.querySelector('#quantityInput').addEventListener('change',event=>{event.target.value=Math.max(1,Math.min(99,Number(event.target.value)||1));updatePurchaseLinks()});
  function addAndNavigate(button, name, quantity, destination, event) {
    if (button.getAttribute('aria-disabled') === 'true' || button.disabled) {
      event?.preventDefault();
      return;
    }
    button.setAttribute('aria-busy', 'true');
    try {
      const added = addToCart(name, quantity);
      if (added) {
        if (button.tagName !== 'A') window.location.assign(destination);
        return;
      }
    } catch (error) {
      console.error('Không thể thêm sản phẩm vào giỏ hàng.', error);
      toast(`Không thể thêm vào giỏ: ${error?.message || 'Lỗi trình duyệt không xác định.'}`);
    }
    button.removeAttribute('aria-busy');
  }

  root.querySelectorAll('[data-detail-action]').forEach(button => {
    button.addEventListener('click', event => {
      if (button.tagName === 'A') return;
      const quantityInput = root.querySelector('#quantityInput');
      const quantity = Math.max(1, Math.min(99, Number(quantityInput?.value) || 1));
      quantityInput.value = String(quantity);
      const destination = button.dataset.detailAction === 'buy' ? 'checkout.html' : 'cart.html';
      addAndNavigate(button, product.name, quantity, destination, event);
    });
  });

  root.querySelectorAll('.buy-btn').forEach(button => {
    button.addEventListener('click', event => {
      addAndNavigate(button, button.dataset.product, 1, 'cart.html', event);
    });
  });
  loadReviews();
}

render();
