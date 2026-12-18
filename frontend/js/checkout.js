import { getCartItems, removeFromCart, toast, updateCartBadge } from './cart.js';
import { money } from './catalog.js';

const root=document.querySelector('#checkoutRoot');
const stepper=document.querySelector('#checkoutSteps');
const items=getCartItems();
const subtotal=items.reduce((sum,item)=>sum+item.product.price*item.quantity,0);
let shippingMethod='standard';

function shippingFee(){
  const base=subtotal>=300000?0:30000;
  return base+(shippingMethod==='express'?30000:0);
}
function paymentName(value){return value==='bank'?'Chuyển khoản (demo)':value==='wallet'?'Ví điện tử / QR (demo)':'Thanh toán khi nhận hàng'}

function render(){
  if(!items.length){
    root.innerHTML='<section class="checkout-empty"><span>🛍</span><h2>Giỏ hàng đang trống</h2><p>Thêm sản phẩm vào giỏ trước khi tiến hành thanh toán.</p><a class="primary-button" href="products.html?category=Tất%20cả">Tiếp tục mua sắm <b>→</b></a></section>';
    return;
  }
  root.innerHTML=`<form class="checkout-layout" id="checkoutForm" novalidate>
    <div class="checkout-main">
      <section class="checkout-panel"><div class="checkout-panel-head"><i>♙</i><div><h2>Thông tin người nhận</h2><p>Nhập thông tin để cửa hàng liên hệ và giao đơn.</p></div></div><div class="checkout-fields">
        <label class="checkout-field">Họ và tên *<input name="fullName" autocomplete="name" required minlength="2" placeholder="Nguyễn Văn A" /></label>
        <label class="checkout-field">Số điện thoại *<input name="phone" type="tel" autocomplete="tel" inputmode="tel" pattern="[0-9+ ()-]{9,16}" required placeholder="09xx xxx xxx" /></label>
        <label class="checkout-field">Email (không bắt buộc)<input name="email" type="email" autocomplete="email" placeholder="ban@email.com" /></label>
        <label class="checkout-field">Tỉnh / thành phố *<select name="province" autocomplete="address-level1" required><option value="">Chọn tỉnh / thành</option><option>TP. Hồ Chí Minh</option><option>Hà Nội</option><option>Đà Nẵng</option><option>Cần Thơ</option><option>Hải Phòng</option><option>Tỉnh / thành khác</option></select></label>
        <label class="checkout-field">Quận / huyện *<input name="district" autocomplete="address-level2" required placeholder="Nhập quận / huyện" /></label>
        <label class="checkout-field full">Địa chỉ cụ thể *<input name="address" autocomplete="street-address" required placeholder="Số nhà, tên đường, phường / xã" /></label>
        <label class="checkout-field full">Ghi chú giao hàng (không bắt buộc)<textarea name="note" placeholder="Ví dụ: giao giờ hành chính, gọi trước khi giao..."></textarea></label>
      </div></section>

      <section class="checkout-panel"><div class="checkout-panel-head"><i>⌖</i><div><h2>Phương thức giao hàng</h2><p>Thời gian và phí giao hiển thị ở đây là mức minh họa.</p></div></div><div class="checkout-options">
        <label class="checkout-option"><input type="radio" name="shipping" value="standard" checked /><span class="checkout-option-copy"><b>Giao hàng tiêu chuẩn</b><small>Dự kiến 2–4 ngày làm việc</small></span><span class="checkout-option-price" id="standardShippingLabel">Miễn phí</span></label>
        <label class="checkout-option"><input type="radio" name="shipping" value="express" /><span class="checkout-option-copy"><b>Giao hàng nhanh</b><small>Dự kiến 1–2 ngày làm việc</small></span><span class="checkout-option-price">+30.000đ</span></label>
      </div></section>

      <section class="checkout-panel"><div class="checkout-panel-head"><i>▣</i><div><h2>Phương thức thanh toán</h2><p>Chọn cách thanh toán bạn muốn dùng.</p></div></div><div class="checkout-options">
        <label class="checkout-option"><input type="radio" name="payment" value="cod" checked /><span class="checkout-option-copy"><b>Thanh toán khi nhận hàng (COD)</b><small>Thanh toán trực tiếp cho nhân viên giao hàng.</small></span></label>
        <label class="checkout-option"><input type="radio" name="payment" value="bank" /><span class="checkout-option-copy"><b>Chuyển khoản ngân hàng</b><small>Thông tin tài khoản sẽ được cung cấp khi tích hợp thanh toán.</small></span></label>
        <div class="payment-extra" data-payment-extra="bank" hidden><b>Chưa thực hiện chuyển khoản.</b> Lựa chọn này chỉ mô phỏng giao diện; trang chưa kết nối ngân hàng hoặc cổng thanh toán.</div>
        <label class="checkout-option"><input type="radio" name="payment" value="wallet" /><span class="checkout-option-copy"><b>Ví điện tử / QR</b><small>Ví dụ: VNPay, MoMo. Chưa kết nối thanh toán thật.</small></span></label>
        <div class="payment-extra" data-payment-extra="wallet" hidden><b>Thanh toán demo.</b> Đơn hàng không phát sinh giao dịch hay trừ tiền.</div>
      </div></section>
    </div>

    <aside class="checkout-summary"><h2>Đơn hàng của bạn <span>(${items.length} mặt hàng)</span></h2><div class="checkout-items">${items.map(({product,quantity})=>`<article class="checkout-item"><span class="checkout-item-art">${product.emoji}</span><span class="checkout-item-copy"><b>${product.name}</b><small>Số lượng: ${quantity}</small></span><span class="checkout-item-price">${money(product.price*quantity)}</span></article>`).join('')}</div><hr class="checkout-summary-divider" /><div class="checkout-total-row"><span>Tạm tính</span><b>${money(subtotal)}</b></div><div class="checkout-total-row shipping"><span>Phí giao hàng</span><b id="shippingFeeLabel">${shippingFee()===0?'Miễn phí':money(shippingFee())}</b></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><strong id="checkoutTotal">${money(subtotal+shippingFee())}</strong></div><small class="checkout-small-note">Đơn hàng sẽ được xác nhận theo giá và tồn kho hiện tại trên hệ thống.</small>
      <label class="checkout-terms"><input type="checkbox" name="terms" required /><span>Tôi đồng ý với <a href="returns.html">chính sách mua hàng và đổi trả</a> của TechZone.</span></label>
      <button class="checkout-submit" type="submit">Xác nhận đặt hàng <span>→</span></button><div class="checkout-secure">♧ Thông tin chỉ dùng cho bước xác nhận demo</div>
    </aside>
  </form>`;

  root.querySelectorAll('input[name="shipping"]').forEach(input=>input.addEventListener('change',()=>{
    shippingMethod=input.value;
    const fee=shippingFee();
    root.querySelector('#shippingFeeLabel').textContent=fee===0?'Miễn phí':money(fee);
    root.querySelector('#checkoutTotal').textContent=money(subtotal+fee);
  }));
  root.querySelectorAll('input[name="payment"]').forEach(input=>input.addEventListener('change',()=>{
    root.querySelectorAll('[data-payment-extra]').forEach(note=>{note.hidden=note.dataset.paymentExtra!==input.value});
  }));
  root.querySelector('#checkoutForm').addEventListener('submit',submitOrder);
}

async function submitOrder(event){
  event.preventDefault();
  const form=event.currentTarget;
  if(!form.reportValidity())return;
  const data=new FormData(form);
  const customerName=String(data.get('fullName')).trim();
  const payment=String(data.get('payment'));
  if(payment==='wallet'){
    toast('Hiện chỉ hỗ trợ thanh toán COD hoặc chuyển khoản.');
    return;
  }
  try {
    const response=await fetch('/api/orders',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        recipient:{
          fullName:customerName,
          phone:String(data.get('phone')).trim(),
          email:String(data.get('email')).trim(),
          province:String(data.get('province')).trim(),
          district:String(data.get('district')).trim(),
          address:String(data.get('address')).trim(),
          note:String(data.get('note')).trim()
        },
        items:items.map(({product,quantity})=>({productId:product.id,name:product.name,quantity:Number(quantity)})),
        shippingMethod:shippingMethod,
        paymentMethod:payment
      })
    });
    const result=await response.json();
    if(!response.ok)throw new Error(result.error?.message||'Không thể tạo đơn hàng.');
    const order=result.data;
    items.forEach(({product})=>removeFromCart(product.name));
    updateCartBadge();
    stepper.querySelectorAll('span').forEach((step,index)=>{step.classList.toggle('complete',index<2);step.classList.toggle('active',index===2)});
    root.innerHTML=`<section class="checkout-success"><span class="checkout-success-icon">✓</span><span class="section-kicker">ĐƠN HÀNG ĐÃ ĐƯỢC TẠO</span><h1>Cảm ơn bạn, <span id="successCustomer"></span>!</h1><p>Đơn hàng đã được lưu trên hệ thống TechZone.</p><div class="checkout-order-code">${order.id}</div><div class="checkout-success-details">Tổng thanh toán: <b>${money(order.total)}</b><br />Thanh toán: ${paymentName(order.paymentMethod)}<br />Bạn có thể tra cứu đơn bằng mã và số điện thoại.</div><div class="checkout-success-actions"><a class="primary-button" href="index.html">Tiếp tục mua sắm</a><a class="secondary-link" href="order-tracking.html">Tra cứu đơn hàng</a></div></section>`;
    root.querySelector('#successCustomer').textContent=customerName;
    window.scrollTo({top:0,behavior:'smooth'});
  } catch(error) {
    toast(error.message);
  }
}

render();
