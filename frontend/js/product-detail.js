import { catalogError, categories, money, productCard, products } from './catalog.js';
import { getCart, setCartQuantity, toast } from './cart.js';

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
  return `<div class="detail-tab-panel customer-reviews-panel" role="tabpanel" data-detail-panel="reviews" hidden><div class="review-summary"><div><span class="section-kicker">ĐÁNH GIÁ NGƯỜI DÙNG</span><h2>Đánh giá sản phẩm</h2><p>Chỉ khách đã mua sản phẩm mới đủ điều kiện gửi đánh giá.</p></div><div class="review-score"><strong>—</strong><span>☆☆☆☆☆</span><small>Chưa có đánh giá xác thực</small></div></div><div class="review-eligibility"><span class="review-lock-icon">♙</span><div><b>Đánh giá dành cho khách hàng đã mua</b><p>Bạn cần đăng nhập bằng tài khoản đã đặt và nhận sản phẩm này. Hệ thống hiện chưa kết nối xác minh đơn hàng, vì vậy chức năng gửi đánh giá đang khóa.</p><a href="auth.html">Đăng nhập tài khoản <span>→</span></a></div></div></div>`;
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
      <div class="detail-buy-row"><div class="detail-quantity" aria-label="Chọn số lượng"><button type="button" data-quantity="minus" aria-label="Giảm số lượng">−</button><input id="quantityInput" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Số lượng" /><button type="button" data-quantity="plus" aria-label="Tăng số lượng">＋</button></div><button class="detail-add-button" type="button" data-detail-action="add" ${product.stock <= 0?'disabled':''}>${product.stock <= 0?'Hết hàng':'＋ Thêm vào giỏ'}</button><button class="detail-buy-button" type="button" data-detail-action="buy" ${product.stock <= 0?'disabled':''}>Mua ngay →</button></div><div class="detail-saved-actions"><button type="button" class="compare-toggle" data-compare="${product.id}" aria-pressed="false">⇄ So sánh sản phẩm</button><button type="button" class="compare-toggle" data-wishlist="${product.id}" aria-pressed="false">♡ Thêm vào yêu thích</button><a href="saved-products.html">Mở danh sách yêu thích và so sánh →</a></div>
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
  }));
  root.querySelector('#quantityInput').addEventListener('change',event=>{event.target.value=Math.max(1,Math.min(99,Number(event.target.value)||1))});
  root.addEventListener('click',event=>{
    const relatedBuy=event.target.closest('.buy-btn');
    if(relatedBuy){setCartQuantity(relatedBuy.dataset.product,(getCart()[relatedBuy.dataset.product]||0)+1);toast(`Đã thêm ${relatedBuy.dataset.product} vào giỏ hàng`);return}
    const action=event.target.closest('[data-detail-action]')?.dataset.detailAction;
    if(!action)return;
    const quantity=Number(root.querySelector('#quantityInput').value)||1;
    setCartQuantity(product.name,(getCart()[product.name]||0)+quantity);
    toast(`Đã thêm ${quantity} sản phẩm vào giỏ hàng`);
    if(action==='buy')location.href='cart.html';
  });
}

render();
