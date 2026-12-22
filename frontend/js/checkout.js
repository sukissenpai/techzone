import { getCartItemsForCurrentRoute, removeFromCart, toast, updateCartBadge } from './cart.js?v=cart-route-items-20261222';
import { money } from './catalog.js';
import { getAuthToken, getCurrentUser } from './auth-session.js';

const root=document.querySelector('#checkoutRoot');
const stepper=document.querySelector('#checkoutSteps');
const items=getCartItemsForCurrentRoute();
let shippingMethod='standard';
let paymentConfig={bankTransferEnabled:false,vnpayEnabled:false};
let quoteData=null;
let promotionCode='';
let submitting=false;
let quoteSequence=0;
const subtotal=items.reduce((sum,{product,quantity})=>sum+product.price*quantity,0);

function paymentName(value){return value==='bank'?'Chuyển khoản ngân hàng':value==='wallet'?'Ví điện tử / QR':'Thanh toán khi nhận hàng (COD)'}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}
function paymentStatusName(value){return ({unpaid:'Chưa thanh toán',pending:'Đang chờ thanh toán',paid:'Đã thanh toán',failed:'Thanh toán thất bại',expired:'Đã hết hạn',refunded:'Đã hoàn tiền'})[value]||value}
function shippingFee(){return (subtotal>=300000?0:30000)+(shippingMethod==='express'?30000:0)}
function savePaymentCartSnapshot(){sessionStorage.setItem('techzone-pending-payment-items',JSON.stringify(items.map(({product,quantity})=>({name:product.name,quantity}))))}
function clearPaymentCartSnapshot(){
  const snapshot=JSON.parse(sessionStorage.getItem('techzone-pending-payment-items')||'[]');
  if(snapshot.length)removePurchasedItems(snapshot);
  sessionStorage.removeItem('techzone-pending-payment-items');
  updateCartBadge();
}

async function request(path,options={}){
  const response=await fetch(`/api${path}`,{...options,signal:AbortSignal.timeout(8000)});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error?.message||'Không thể kết nối máy chủ.');
  return result.data;
}

async function refreshQuote(code=promotionCode){
  const form=root.querySelector('#checkoutForm');
  if(!form)return false;
  const sequence=++quoteSequence;
  try{
    const quote=await request('/orders/quote',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        items:items.map(({product,quantity})=>({productId:product.id,quantity})),
        shippingMethod,
        ...(code?{promotionCode:code}:{})
      })
    });
    if(sequence!==quoteSequence)return false;
    quoteData=quote;
    promotionCode=quote.promotion?.code||'';
    root.querySelector('#checkoutSubtotal').textContent=money(quoteData.subtotal);
    root.querySelector('#shippingFeeLabel').textContent=quoteData.shippingFee===0?'Miễn phí':money(quoteData.shippingFee);
    root.querySelector('#checkoutTotal').textContent=money(quoteData.total);
    root.querySelectorAll('input[name="payment"]').forEach(input=>{
      input.disabled=quoteData.total===0&&input.value!=='cod';
      if(input.disabled&&input.checked)root.querySelector('input[name="payment"][value="cod"]').checked=true;
    });
    const discountRow=root.querySelector('#checkoutDiscountRow');
    discountRow.hidden=!quoteData.discountAmount;
    if(quoteData.discountAmount){
      root.querySelector('#checkoutDiscountLabel').textContent=`Mã ${promotionCode}`;
      root.querySelector('#checkoutDiscount').textContent=`−${money(quoteData.discountAmount)}`;
    }
    root.querySelector('#promotionFeedback').textContent=promotionCode
      ?`Đã áp dụng mã ${promotionCode}.${quoteData.total===0?' Đơn 0đ cần chọn COD.':''}`
      :'';
    root.querySelector('#removePromotion').hidden=!promotionCode;
    quoteData.items.forEach(item=>{
      const line=root.querySelector(`[data-product-id="${CSS.escape(item.productId)}"]`);
      if(line)line.textContent=money(item.total);
    });
    return true;
  }catch(error){
    if(sequence!==quoteSequence)return false;
    quoteData=null;
    root.querySelector('#promotionFeedback').textContent=error.message;
    toast(`Không thể lấy báo giá từ máy chủ: ${error.message}`);
    return false;
  }
}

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

      <section class="checkout-panel"><div class="checkout-panel-head"><i>▣</i><div><h2>Phương thức thanh toán</h2><p>Thanh toán trực tuyến chỉ hiện khi đã được cấu hình trên máy chủ.</p></div></div><div id="paymentOptions" class="checkout-options"></div></section>
    </div>

    <aside class="checkout-summary"><h2>Đơn hàng của bạn <span>(${items.length} mặt hàng)</span></h2><div class="checkout-items">${items.map(({product,quantity})=>`<article class="checkout-item"><span class="checkout-item-art">${product.emoji}</span><span class="checkout-item-copy"><b>${product.name}</b><small>Số lượng: ${quantity}</small></span><span class="checkout-item-price">${money(product.price*quantity)}</span></article>`).join('')}</div><hr class="checkout-summary-divider" /><div class="checkout-promotion"><label for="promotionCodeInput">Mã khuyến mãi</label><div class="checkout-promotion-controls"><input id="promotionCodeInput" type="text" maxlength="30" autocomplete="off" placeholder="Nhập mã giảm giá" /><button id="applyPromotion" type="button">Áp dụng</button><button id="removePromotion" type="button" hidden>Gỡ</button></div><small id="promotionFeedback" role="status" aria-live="polite"></small></div><div class="checkout-total-row"><span>Tạm tính</span><b id="checkoutSubtotal">${money(subtotal)}</b></div><div class="checkout-total-row discount" id="checkoutDiscountRow" hidden><span id="checkoutDiscountLabel">Giảm giá</span><b id="checkoutDiscount"></b></div><div class="checkout-total-row shipping"><span>Phí giao hàng</span><b id="shippingFeeLabel">${shippingFee()===0?'Miễn phí':money(shippingFee())}</b></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><strong id="checkoutTotal">${money(subtotal+shippingFee())}</strong></div><small class="checkout-small-note">Mã giảm giá không áp dụng vào phí giao hàng. Đơn hàng sẽ được xác nhận theo giá và tồn kho hiện tại trên hệ thống.</small>
      <label class="checkout-terms"><input type="checkbox" name="terms" required /><span>Tôi đồng ý với <a href="returns.html">chính sách mua hàng và đổi trả</a> của TechZone.</span></label>
      <button class="checkout-submit" type="submit">Xác nhận đặt hàng <span>→</span></button><div class="checkout-secure">♧ Thông tin đơn hàng được lưu trên hệ thống TechZone</div>
    </aside>
  </form>`;

  root.querySelectorAll('input[name="shipping"]').forEach(input=>input.addEventListener('change',()=>{
    shippingMethod=input.value;
    refreshQuote();
  }));
  root.querySelector('#applyPromotion').addEventListener('click',async()=>{
    const candidate=root.querySelector('#promotionCodeInput').value.trim();
    const previous=promotionCode;
    if(await refreshQuote(candidate))return;
    const message=root.querySelector('#promotionFeedback').textContent;
    await refreshQuote(previous);
    root.querySelector('#promotionFeedback').textContent=message;
  });
  root.querySelector('#removePromotion').addEventListener('click',async()=>{
    if(await refreshQuote(''))root.querySelector('#promotionCodeInput').value='';
  });
  renderPaymentOptions();
  root.querySelector('#checkoutForm').addEventListener('submit',submitOrder);
  prefillRecipient();
  refreshQuote();
}

function renderPaymentOptions(){
  const options=root.querySelector('#paymentOptions');
  if(!options)return;
  options.innerHTML=`<label class="checkout-option"><input type="radio" name="payment" value="cod" checked /><span class="checkout-option-copy"><b>Thanh toán khi nhận hàng (COD)</b><small>Thanh toán trực tiếp cho nhân viên giao hàng.</small></span></label>
    ${paymentConfig.bankTransferEnabled?'<label class="checkout-option"><input type="radio" name="payment" value="bank" /><span class="checkout-option-copy"><b>Chuyển khoản ngân hàng</b><small>Quét QR VietQR, đơn được giữ hàng trong 15 phút.</small></span></label>':''}
    ${paymentConfig.vnpayEnabled?'<label class="checkout-option"><input type="radio" name="payment" value="vnpay" /><span class="checkout-option-copy"><b>VNPay Sandbox</b><small>Thanh toán thử nghiệm qua môi trường sandbox VNPay.</small></span></label>':''}`;
}

async function prefillRecipient(){
  const token=getAuthToken();
  if(!token)return;
  try{
    const response=await fetch('/api/auth/me',{headers:{Authorization:`Bearer ${token}`}});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error?.message||'Không thể tải thông tin tài khoản.');
    const form=root.querySelector('#checkoutForm');
    if(!form)return;
    for(const [field,value] of [['fullName',result.data.name],['phone',result.data.phone],['email',result.data.email]]){
      if(!form.elements[field].value)form.elements[field].value=value||'';
    }
  }catch(error){
    toast(`Không thể tải thông tin tài khoản: ${error.message}`);
  }
}

async function submitOrder(event){
  event.preventDefault();
  if(submitting)return;
  const form=event.currentTarget;
  if(!form.reportValidity())return;
  if(!quoteData){
    toast('Chưa lấy được giá từ máy chủ. Vui lòng thử lại.');
    await refreshQuote();
    return;
  }
  submitting=true;
  const submitButton=form.querySelector('.checkout-submit');
  submitButton.disabled=true;
  submitButton.textContent='Đang tạo đơn hàng…';
  const data=new FormData(form);
  const customerName=String(data.get('fullName')).trim();
  const payment=String(data.get('payment'));
  const token=getAuthToken();
  const headers={'Content-Type':'application/json',Authorization:`Bearer ${token}`};
  try {
    const response=await fetch('/api/orders',{
      method:'POST',
      headers,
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
        paymentMethod:payment,
        ...(promotionCode?{promotionCode}:{})
      })
    });
    const result=await response.json();
    if(!response.ok)throw new Error(result.error?.message||'Không thể tạo đơn hàng.');
    const order=result.data;
    if(order.paymentMethod==='vnpay'&&order.paymentUrl){
      savePaymentCartSnapshot();
      location.assign(order.paymentUrl);
      return;
    }
    stepper.querySelectorAll('span').forEach((step,index)=>{step.classList.toggle('complete',index<2);step.classList.toggle('active',index===2)});
    if(order.paymentMethod==='bank'){
      savePaymentCartSnapshot();
      root.innerHTML=`<section class="checkout-success"><span class="section-kicker">CHỜ THANH TOÁN</span><h1>Quét mã QR để chuyển khoản</h1><p>Đơn được giữ trong 15 phút. Chỉ thanh toán khi thông tin người nhận và số tiền đã chính xác.</p><div class="checkout-order-code">${escapeHtml(order.id)}</div><img class="payment-qr" src="${escapeHtml(order.paymentUrl)}" alt="Mã QR chuyển khoản ${escapeHtml(order.id)}" /><div class="checkout-success-details">Ngân hàng: <b>${escapeHtml(order.bankBin)}</b><br />Số tài khoản: <b>${escapeHtml(order.bankAccount)}</b><br />Chủ tài khoản: <b>${escapeHtml(order.bankAccountName)}</b><br />Số tiền: <b>${money(order.total)}</b><br />Nội dung: <b>${escapeHtml(order.id)}</b><br />Trạng thái: <b id="bankPaymentStatus">Đang chờ thanh toán</b><br />Thời hạn: <b id="paymentCountdown"></b></div><div class="checkout-success-actions"><a class="primary-button" href="account.html">Xem đơn hàng</a><a id="retryBankPayment" class="secondary-link" href="checkout.html" hidden>Đặt lại đơn hàng</a><a class="secondary-link" href="index.html">Tiếp tục mua sắm</a></div></section>`;
      startBankPaymentStatus(order);
    }else{
      items.forEach(({product})=>removeFromCart(product.name));
      updateCartBadge();
      root.innerHTML=`<section class="checkout-success"><span class="checkout-success-icon">✓</span><span class="section-kicker">ĐƠN HÀNG ĐÃ ĐƯỢC TẠO</span><h1>Cảm ơn bạn, <span id="successCustomer"></span>!</h1><p>Đơn hàng đã được lưu trên hệ thống TechZone.</p><div class="checkout-order-code">${escapeHtml(order.id)}</div><div class="checkout-success-details">Tổng thanh toán: <b>${money(order.total)}</b><br />Thanh toán: ${paymentName(order.paymentMethod)}<br />Tình trạng thanh toán: ${paymentStatusName(order.paymentStatus)}<br />Theo dõi đơn hàng trong trang tài khoản.</div><div class="checkout-success-actions"><a class="primary-button" href="account.html">Xem đơn hàng</a><a class="secondary-link" href="index.html">Tiếp tục mua sắm</a></div></section>`;
      root.querySelector('#successCustomer').textContent=customerName;
    }
    window.scrollTo({top:0,behavior:'smooth'});
  } catch(error) {
    toast(error.message);
  } finally {
    submitting=false;
    if(submitButton.isConnected){
      submitButton.disabled=false;
      submitButton.innerHTML='Xác nhận đặt hàng <span>→</span>';
    }
  }
}

function startBankPaymentStatus(order){
  const deadline=Date.parse(order.paymentExpiresAt);
  let interval;
  const updateCountdown=()=>{
    const remaining=Math.max(0,deadline-Date.now());
    const countdown=root.querySelector('#paymentCountdown');
    if(countdown)countdown.textContent=`${Math.floor(remaining/60000)}:${String(Math.floor(remaining%60000/1000)).padStart(2,'0')}`;
    if(!remaining&&interval)clearInterval(interval);
  };
  const checkStatus=async()=>{
    try{
      const state=await request(`/payments/orders/${encodeURIComponent(order.id)}`);
      const status=root.querySelector('#bankPaymentStatus');
      if(status)status.textContent=paymentStatusName(state.paymentStatus);
      if(state.paymentStatus==='paid')clearPaymentCartSnapshot();
      if(['failed','expired'].includes(state.paymentStatus)){
        const retry=root.querySelector('#retryBankPayment');
        if(retry)retry.hidden=false;
      }
      if(['paid','failed','expired','refunded'].includes(state.paymentStatus)&&interval)clearInterval(interval);
    }catch(error){
      toast(`Không thể kiểm tra thanh toán: ${error.message}`);
      if(interval)clearInterval(interval);
    }
  };
  updateCountdown();
  checkStatus();
  interval=setInterval(()=>{updateCountdown();checkStatus()},5000);
}

async function initialize(){
  try{
    const user=await getCurrentUser();
    if(!user){
      location.replace('auth.html?next=checkout');
      return;
    }
  }catch(error){
    toast(`Không thể xác minh tài khoản: ${error.message}`);
    root.innerHTML='<section class="checkout-empty"><h2>Không thể xác minh tài khoản</h2><p>Kiểm tra kết nối máy chủ rồi thử lại.</p><a class="primary-button" href="auth.html?next=checkout">Đăng nhập lại</a></section>';
    return;
  }
  render();
  try{
    paymentConfig=await request('/payments/config');
    renderPaymentOptions();
  }catch(error){
    toast(`Không tải được phương thức thanh toán: ${error.message}`);
  }
}

initialize();
