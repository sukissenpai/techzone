import { money } from './catalog.js';
import { getAuthToken } from './auth-session.js';

const API_BASE = '/api/admin';
const routeNames = {dashboard:'Tổng quan',analytics:'Phân tích bán hàng',orders:'Đơn hàng',products:'Sản phẩm',categories:'Danh mục',customers:'Khách hàng',promotions:'Khuyến mãi',reviews:'Đánh giá sản phẩm',support:'Yêu cầu hỗ trợ',settings:'Cài đặt'};
let customers = [];
let orders = [];
let inventory = [];
let promotions = [];
let salesTrend = [];
let channels = [];
let bestSellers = [];
let summary = {todayRevenue:0,ordersToday:0,newCustomers:0,averageOrder:0,monthRevenue:0,monthOrders:0,conversionRate:0,cancellationRate:0};
let adminCategories = [];
let storeSettings = {name:'',email:'',phone:'',address:'',description:''};
let backendAvailable = false;
let reportRange = '7d';
let editingProductId = null;
let editingProductUpdatedAt = null;
let refreshErrorShown = false;
let toastTimer;
const orderTransitions = {'Chờ xác nhận':['Đang xử lý','Đã hủy'],'Đang xử lý':['Đang giao','Đã hủy'],'Đang giao':['Đã hoàn tất'],'Đã hoàn tất':[],'Đã hủy':[]};

function updateOrderIndicator(){
  const indicator=document.querySelector('#orderNavIndicator');
  if(!indicator)return;
  const pending=orders.filter(order=>order.status==='Chờ xác nhận').length;
  const active=orders.filter(order=>order.status==='Đang xử lý'||order.status==='Đang giao').length;
  const state=pending?'new':active?'active':'clear';
  const label=pending?`Có ${pending} đơn chờ xác nhận`:active?`Có ${active} đơn đang xử lý hoặc giao`:'Không có đơn mới';
  indicator.className=`nav-order-indicator is-${state}`;
  indicator.setAttribute('aria-label',label);
  indicator.title=label;
}
function applyDatabase(db){orders=db.orders||[];customers=db.customers||[];inventory=db.products||[];promotions=db.promotions||[];summary=db.summary||summary;salesTrend=db.salesTrend||[];channels=db.channels||[];bestSellers=db.bestSellers||[];adminCategories=db.categories||[];storeSettings=db.settings||storeSettings;updateOrderIndicator()}
async function loadAdminData(){
  const token=getAuthToken();
  if(!token){location.href='auth.html?next=admin';return}
  try{const response=await fetch(`${API_BASE}/bootstrap`,{headers:{Authorization:`Bearer ${token}`}});const result=await response.json();if(response.ok){applyDatabase(result.data||result);backendAvailable=true;renderRoute();return}toast(result.error?.message||'Không tải được dữ liệu quản trị.')}
  catch(error){toast(`Không tải được backend: ${error.message}`)}
  renderRoute()
}
async function apiRequest(path,options={}){const token=getAuthToken();const response=await fetch(`${API_BASE}${path}`,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,...options.headers}});const result=await response.json();if(!response.ok)throw new Error(result.error?.message||'Yêu cầu API thất bại');return result.data}
async function syncAdminDataAfterMutation(){
  try{
    applyDatabase(await apiRequest('/bootstrap'));
    return true;
  }catch(error){
    toast(`Đã lưu nhưng không đồng bộ được dữ liệu mới: ${error.message}`);
    return false;
  }
}
let lastFocusRefreshAt=0;
async function refreshAdminDataOnFocus(){
  if(!backendAvailable||document.hidden)return;
  if(Date.now()-lastFocusRefreshAt<1500)return;
  lastFocusRefreshAt=Date.now();
  try{
    applyDatabase(await apiRequest('/bootstrap'));
    refreshErrorShown=false;
  }catch(error){if(!refreshErrorShown){toast(`Không đồng bộ được dữ liệu quản trị: ${error.message}`);refreshErrorShown=true}}
}
function openProductForm(product=null){
  const form=document.querySelector('#productForm');
  const category=form.elements.namedItem('category');
  if(adminCategories.length)category.innerHTML=adminCategories.map(item=>`<option value="${esc(item.name)}">${esc(item.name)}</option>`).join('');
  editingProductId=product?.id||null;
  editingProductUpdatedAt=product?.updatedAt||null;
  document.querySelector('#productModal h2').textContent=product?'Sửa sản phẩm':'Thêm sản phẩm mới';
  form.elements.namedItem('name').value=product?.name||'';
  form.elements.namedItem('category').value=product?.category||adminCategories[0]?.name||'';
  form.elements.namedItem('price').value=product?.price??'';
  form.elements.namedItem('stock').value=product?.stock??10;
  form.elements.namedItem('emoji').value=product?.emoji||'📱';
  form.elements.namedItem('status').value=product?.status==='inactive'?'inactive':'active';
  form.dataset.dirty='false';
  document.querySelector('#productModal').hidden=false;
  form.elements.namedItem('name').focus();
}
function closeProductForm(){
  const form=document.querySelector('#productForm');
  document.querySelector('#productModal').hidden=true;
  form.reset();
  form.dataset.dirty='false';
  editingProductId=null;
  editingProductUpdatedAt=null;
}
function esc(value=''){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}
function toast(message){const el=document.querySelector('#adminToast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400)}
function pageHeading(eyebrow,title,description,actions=''){return `<div class="page-heading"><div><span class="page-eyebrow">${eyebrow}</span><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${actions}</div></div>`}
function itemCell(name,sub,emoji='📦'){return `<div class="item-cell"><span class="item-thumb">${esc(emoji)}</span><span><b>${esc(name)}</b><small>${esc(sub)}</small></span></div>`}
function statusClass(status){if(status==='Đã hoàn tất'||status==='Đang hoạt động')return '';if(status==='Đang giao'||status==='Đang xử lý')return 'processing';if(status==='Đã hủy'||status==='Ngừng kinh doanh'||status==='Hết hàng')return 'cancelled';return 'pending'}
function statusPill(status){return `<span class="status-pill ${statusClass(status)}">${esc(status)}</span>`}
function isRecognizedSale(order){return order.status!=='Đã hủy'&&order.paymentStatus!=='refunded'&&(order.paymentStatus==='paid'||(!order.paymentStatus&&order.status==='Đã hoàn tất'))}
function reportDateRange(range=reportRange,now=new Date()){
  const end=new Date(now);
  end.setHours(23,59,59,999);
  const start=new Date(now);
  start.setHours(0,0,0,0);
  const days=range==='today'?1:range==='30d'?30:7;
  start.setDate(start.getDate()-days+1);
  return {start,end,days};
}
function buildReport(range=reportRange,now=new Date()){
  const {start,end,days}=reportDateRange(range,now);
  const filteredOrders=orders.filter(order=>{
    const date=new Date(order.date);
    return !Number.isNaN(date.getTime())&&date>=start&&date<=end;
  });
  const paidOrders=filteredOrders.filter(isRecognizedSale);
  const revenue=paidOrders.reduce((sum,order)=>sum+(Number(order.total)||0),0);
  const cancelled=filteredOrders.filter(order=>order.status==='Đã hủy').length;
  const bucketDays=days===30?7:1;
  const bucketCount=Math.ceil(days/bucketDays);
  const trend=Array.from({length:bucketCount},(_,index)=>{
    const bucketStart=new Date(start);
    bucketStart.setDate(bucketStart.getDate()+index*bucketDays);
    const bucketEnd=new Date(bucketStart);
    bucketEnd.setDate(bucketEnd.getDate()+bucketDays-1);
    if(bucketEnd>end)bucketEnd.setTime(end.getTime());
    const label=days===1?'Hôm nay':days===30
      ?`${bucketStart.getDate()}/${bucketStart.getMonth()+1}–${Math.min(bucketEnd.getDate(),end.getDate())}/${bucketEnd.getMonth()+1}`
      :`${bucketStart.getDate()}/${bucketStart.getMonth()+1}`;
    return {start:bucketStart,end:bucketEnd,label,value:0};
  });
  for(const order of paidOrders){
    const date=new Date(order.date);
    const bucketIndex=Math.floor((date-start)/(bucketDays*24*60*60*1000));
    if(trend[bucketIndex])trend[bucketIndex].value+=Number(order.total)||0;
  }
  const statusCounts=[...new Set(filteredOrders.map(order=>order.status))].map(status=>({
    name:status,
    count:filteredOrders.filter(order=>order.status===status).length
  }));
  const soldByProduct=new Map();
  for(const order of paidOrders){
    for(const item of order.orderItems||[]){
      const key=item.productId||item.name;
      if(!key)continue;
      const product=soldByProduct.get(key)||{name:item.name||key,sold:0};
      product.sold+=Number(item.quantity)||0;
      soldByProduct.set(key,product);
    }
  }
  const bestSellingProducts=[...soldByProduct.values()].sort((left,right)=>right.sold-left.sold).slice(0,5);
  return {
    start,end,filteredOrders,paidOrders,revenue,
    averageOrder:paidOrders.length?revenue/paidOrders.length:0,
    cancellationRate:filteredOrders.length?cancelled/filteredOrders.length*100:0,
    trend,statusCounts,bestSellingProducts
  };
}
function reportRangeSelect(id){
  return `<select class="select-control" id="${id}" data-report-range aria-label="Khoảng thời gian báo cáo"><option value="today" ${reportRange==='today'?'selected':''}>Hôm nay</option><option value="7d" ${reportRange==='7d'?'selected':''}>7 ngày qua</option><option value="30d" ${reportRange==='30d'?'selected':''}>30 ngày qua</option></select>`;
}
function orderDetails(order){
  const recipient=order.recipient||{};
  const items=Array.isArray(order.orderItems)?order.orderItems:[];
  const itemRows=items.length?items.map(item=>`<div class="order-detail-item"><span>${esc(item.name)} × ${item.quantity}</span><b>${money(item.total??item.price*item.quantity)}</b></div>`).join(''):`<p>${esc(order.items||'Chi tiết sản phẩm không có sẵn.')}</p>`;
  const paymentMethods={cod:'Thanh toán khi nhận hàng',bank:'Chuyển khoản',vnpay:'VNPay'};
  const shipping={standard:'Tiêu chuẩn',express:'Hỏa tốc'};
  const paymentStatuses={pending:'Chờ thanh toán',paid:'Đã thanh toán',unpaid:'Chưa thanh toán',failed:'Thất bại',expired:'Hết hạn',refunded:'Đã hoàn tiền'};
  const paymentStatus=order.paymentStatus||'unknown';
  const paymentDeadline=order.paymentExpiresAt?new Date(order.paymentExpiresAt):null;
  const deadlineLabel=paymentDeadline&&!Number.isNaN(paymentDeadline.getTime())?paymentDeadline.toLocaleString('vi-VN'):'';
  const paymentAction=order.paymentMethod==='bank'&&paymentStatus==='pending'
    ?`<form class="payment-action-form" data-payment-action="confirm" data-order-id="${esc(order.id)}"><label>Mã giao dịch chuyển khoản<input name="transactionId" maxlength="100" placeholder="Không bắt buộc" /></label><label>Ghi chú<input name="note" maxlength="500" placeholder="Không bắt buộc" /></label><small>Chỉ xác nhận sau khi đã đối soát giao dịch ngân hàng.</small><button class="button-primary" type="submit">Xác nhận đã nhận tiền</button></form>`
    :paymentStatus==='paid'
      ?`<form class="payment-action-form" data-payment-action="refund" data-order-id="${esc(order.id)}"><small>Chỉ ghi nhận hoàn tiền sau khi đã thực hiện hoàn tiền qua ngân hàng/cổng thanh toán.</small><label>Mã giao dịch hoàn tiền<input name="transactionId" maxlength="100" required /></label><label>Lý do / ghi chú<input name="note" maxlength="500" required /></label><button class="button-secondary" type="submit">Ghi nhận đã hoàn tiền</button></form>`
      :'';
  return `<div class="order-detail-grid"><section><h3>Thông tin người nhận</h3><p><b>${esc(recipient.fullName||order.customer||'—')}</b></p><p>${esc(recipient.phone||'—')}</p><p>${esc(recipient.email||'')}</p><p>${esc([recipient.address,recipient.district,recipient.province].filter(Boolean).join(', ')||'—')}</p>${recipient.note?`<p>Ghi chú: ${esc(recipient.note)}</p>`:''}</section><section><h3>Thông tin đơn hàng</h3><p>Trạng thái: ${statusPill(order.status)}</p><p>Thời gian: ${esc(order.date||'—')}</p><p>Giao hàng: ${esc(shipping[order.shippingMethod]||order.shippingMethod||'—')}</p></section></div><section class="order-detail-products payment-detail"><h3>Thanh toán</h3><p>Phương thức: ${esc(paymentMethods[order.paymentMethod]||order.paymentMethod||'—')}</p><p>Trạng thái: ${statusPill(paymentStatuses[paymentStatus]||'Không rõ')}</p>${deadlineLabel?`<p>Hạn thanh toán: ${esc(deadlineLabel)}</p>`:''}${order.paymentTransactionId?`<p>Mã giao dịch: ${esc(order.paymentTransactionId)}</p>`:''}${order.refundTransactionId?`<p>Mã hoàn tiền: ${esc(order.refundTransactionId)}</p>`:''}${paymentAction}</section><section class="order-detail-products"><h3>Sản phẩm</h3>${itemRows}<div class="order-detail-total"><span>Tạm tính</span><b>${money(order.subtotal??order.total)}</b></div>${order.promotionCode?`<div class="order-detail-total"><span>Mã ${esc(order.promotionCode)}</span><b>−${money(order.discountAmount||0)}</b></div>`:''}<div class="order-detail-total"><span>Phí giao hàng</span><b>${money(order.shippingFee||0)}</b></div><div class="order-detail-total grand"><span>Tổng thanh toán</span><b>${money(order.total)}</b></div></section>`;
}
async function paymentRequest(orderId,action,body){
  const token=getAuthToken();
  const response=await fetch(`/api/payments/${encodeURIComponent(orderId)}/${action}`,{
    method:'POST',
    headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
    body:JSON.stringify(body)
  });
  const result=await response.json();
  if(!response.ok)throw new Error(result.error?.message||'Không cập nhật được thanh toán.');
  return result.data;
}
function showOrderModal(order){
  document.querySelector('#orderModalTitle').textContent=`Đơn hàng ${order.id}`;
  document.querySelector('#orderModalContent').innerHTML=orderDetails(order);
  document.querySelector('#orderModal').hidden=false;
  document.querySelector('#orderModalClose').focus();
}
function orderRows(list=orders.slice(0,5)){return list.length?list.map(order=>`<tr><td><b>#${esc(order.id)}</b></td><td>${esc(order.customer)}</td><td>${esc(order.items)}</td><td class="table-price">${money(order.total)}</td><td>${esc(order.date)}</td><td>${statusPill(order.status)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">Chưa có đơn hàng.</td></tr>'}
function productRows(list=inventory){return list.length?list.map((p,index)=>`<tr data-product-index="${index}"><td><input type="checkbox" aria-label="Chọn ${esc(p.name)}" /></td><td>${itemCell(p.name,p.category,p.emoji)}</td><td>${esc(p.category)}</td><td class="table-price">${money(p.price)}</td><td><b>${p.stock}</b> ${p.stock<=5?'<span class="status-pill low">Sắp hết</span>':''}</td><td>${statusPill(p.status==='inactive'?'Ngừng kinh doanh':p.stock>0?'Đang hoạt động':'Hết hàng')}</td><td><button class="row-action" data-action="edit-product" data-index="${index}" aria-label="Sửa sản phẩm">Sửa</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty-state">Chưa có sản phẩm. Hãy thêm sản phẩm để bắt đầu.</td></tr>'}
function chart(trend){
  const maximum=Math.max(0,...trend.map(item=>Number(item.value)||0));
  const scale=maximum||1;
  const points=trend.map((item,index)=>({
    x:48+index*(632/Math.max(1,trend.length-1)),
    y:151-((Number(item.value)||0)/scale)*125,
    label:item.label
  }));
  const line=points.map((point,index)=>`${index?'L':'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const area=points.length?`${line} L${points.at(-1).x.toFixed(1)} 153 L${points[0].x.toFixed(1)} 153Z`:'';
  const chartValue=value=>value>=1_000_000?`${(value/1_000_000).toLocaleString('vi-VN',{maximumFractionDigits:1})}tr`:value>=1000?`${Math.round(value/1000)}k`:String(Math.round(value));
  const ticks=[maximum,maximum*2/3,maximum/3,0];
  return `<svg class="sales-chart" viewBox="0 0 700 210" role="img" aria-label="Biểu đồ doanh thu đã thanh toán theo khoảng thời gian đã chọn"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#168cc5" stop-opacity=".2"/><stop offset="1" stop-color="#168cc5" stop-opacity="0"/></linearGradient></defs>${[25,67,109,151].map((y,index)=>`<line class="chart-grid-line" x1="42" y1="${y}" x2="686" y2="${y}"/><text class="chart-label" x="2" y="${y+3}">${chartValue(ticks[index])}</text>`).join('')}<path class="chart-area" d="${area}"/><path class="chart-line" d="${line}"/>${points.map(point=>`<circle class="chart-point" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="4"/><text class="chart-label" text-anchor="middle" x="${point.x.toFixed(1)}" y="178">${esc(point.label)}</text>`).join('')}</svg>`;
}
function productsPage(){return `${pageHeading('KHO HÀNG','Quản lý sản phẩm','Theo dõi danh mục, giá bán và số lượng tồn kho.',`<button class="button-secondary" data-action="export">⇩ Xuất danh sách</button><button class="button-primary" data-action="add-product">＋ Thêm sản phẩm</button>`)}<section class="panel table-panel"><div class="panel-head"><div><h2 class="panel-title">Tất cả sản phẩm</h2><span class="panel-subtitle">${inventory.length} sản phẩm trong kho</span></div><select class="select-control" id="productCategoryFilter"><option value="">Tất cả danh mục</option>${adminCategories.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select></div><div class="table-toolbar"><div class="table-toolbar-left"><label class="table-search"><span>⌕</span><input id="tableSearch" type="search" placeholder="Tìm theo tên sản phẩm..." /></label></div><div class="table-toolbar-right"><button class="button-secondary" data-action="export">⇩ <span>Xuất file CSV</span></button></div></div><div class="table-wrap"><table class="admin-table" id="productTable"><thead><tr><th><input type="checkbox" aria-label="Chọn tất cả" /></th><th>SẢN PHẨM</th><th>DANH MỤC</th><th>GIÁ BÁN</th><th>TỒN KHO</th><th>TRẠNG THÁI</th><th></th></tr></thead><tbody>${productRows()}</tbody></table></div><div class="table-footer"><span>Đang hiển thị ${inventory.length} sản phẩm</span><div class="pagination"><button class="active">1</button><button data-action="noop">2</button><button data-action="noop">→</button></div></div></section>`}
function ordersPage(){const counts={'Tất cả':orders.length,'Chờ xác nhận':orders.filter(x=>x.status==='Chờ xác nhận').length,'Đang xử lý':orders.filter(x=>x.status==='Đang xử lý').length,'Đang giao':orders.filter(x=>x.status==='Đang giao').length,'Đã hoàn tất':orders.filter(x=>x.status==='Đã hoàn tất').length};return `${pageHeading('BÁN HÀNG','Quản lý đơn hàng','Xem chi tiết đơn và cập nhật trạng thái xử lý.',`<button class="button-secondary" data-action="export">⇩ Xuất đơn hàng</button>`)}<div class="quick-stats"><div class="quick-stat"><small>Chờ xác nhận</small><b>${counts['Chờ xác nhận']}</b></div><div class="quick-stat"><small>Đang xử lý / giao</small><b>${counts['Đang xử lý']+counts['Đang giao']}</b></div><div class="quick-stat"><small>Đã hoàn tất</small><b>${counts['Đã hoàn tất']}</b></div></div><section class="panel table-panel"><div class="filter-tabs" id="orderFilters">${['Tất cả','Chờ xác nhận','Đang xử lý','Đang giao','Đã hoàn tất','Đã hủy'].map((name,i)=>`<button class="${i===0?'active':''}" data-filter="${esc(name)}">${name} ${name==='Tất cả'?`(${orders.length})`:''}</button>`).join('')}</div><div class="table-toolbar"><div class="table-toolbar-left"><label class="table-search"><span>⌕</span><input id="tableSearch" type="search" placeholder="Tìm mã đơn hoặc khách hàng..." /></label><select class="select-control" id="orderStatusFilter"><option value="">Mọi trạng thái</option>${Object.keys(orderTransitions).map(x=>`<option>${x}</option>`).join('')}</select></div><div class="table-toolbar-right"><button class="button-secondary" data-action="export">⇩ Xuất CSV</button></div></div><div class="table-wrap"><table class="admin-table"><thead><tr><th>MÃ ĐƠN</th><th>KHÁCH HÀNG</th><th>SẢN PHẨM</th><th>TỔNG TIỀN</th><th>THỜI GIAN</th><th>TRẠNG THÁI</th><th>CẬP NHẬT</th><th></th></tr></thead><tbody id="ordersBody">${orders.length?orders.map(order=>{const statuses=[order.status,...(orderTransitions[order.status]||[])];return `<tr data-order-row="${esc(order.id)}"><td><b>#${esc(order.id)}</b></td><td>${esc(order.customer)}</td><td>${esc(order.items)}</td><td class="table-price">${money(order.total)}</td><td>${esc(order.date)}</td><td>${statusPill(order.status)}</td><td><select class="inline-select" data-order-id="${esc(order.id)}" aria-label="Cập nhật ${esc(order.id)}" ${statuses.length<2?'disabled':''}>${statuses.map(status=>`<option ${status===order.status?'selected':''}>${status}</option>`).join('')}</select></td><td><button class="order-detail-button" data-action="view-order" data-order-id="${esc(order.id)}">Chi tiết</button></td></tr>`}).join(''):'<tr><td colspan="8" class="empty-state">Chưa có đơn hàng.</td></tr>'}</tbody></table></div><div class="table-footer"><span>${orders.length} đơn hàng</span></div></section>`}
function customersPage(){const avg=customers.length?customers.reduce((sum,c)=>sum+c.spent,0)/customers.length:0;return `${pageHeading('TỆP KHÁCH HÀNG','Khách hàng','Thông tin và lịch sử mua sắm của khách hàng.',`<button class="button-secondary" data-action="export">⇩ Xuất danh sách</button><button class="button-primary" data-action="customer-add">＋ Thêm khách hàng</button>`)}<div class="metric-grid"><article class="metric-card"><div class="metric-top">Tổng khách hàng<span class="metric-icon">♙</span></div><div class="metric-value">${customers.length}</div><div class="metric-foot">Tổng hồ sơ hiện có</div></article><article class="metric-card"><div class="metric-top">Khách hàng thân thiết<span class="metric-icon green">✦</span></div><div class="metric-value">${customers.filter(c=>c.orders>=3).length}</div><div class="metric-foot">Từ 3 đơn đã thanh toán</div></article><article class="metric-card"><div class="metric-top">Đăng ký mới tháng này<span class="metric-icon purple">＋</span></div><div class="metric-value">${summary.newCustomers}</div><div class="metric-foot">Số liệu từ backend</div></article><article class="metric-card"><div class="metric-top">Chi tiêu đã thanh toán TB<span class="metric-icon orange">₫</span></div><div class="metric-value">${money(avg)}</div><div class="metric-foot">Trên mỗi hồ sơ khách hàng</div></article></div><section class="panel table-panel"><div class="panel-head"><div><h2 class="panel-title">Khách hàng</h2><span class="panel-subtitle">Đơn và chi tiêu chỉ tính giao dịch đã thanh toán</span></div></div><div class="table-toolbar"><label class="table-search"><span>⌕</span><input id="tableSearch" type="search" placeholder="Tìm tên, email hoặc số điện thoại..." /></label><select class="select-control"><option>Tất cả khách hàng</option></select></div><div class="table-wrap"><table class="admin-table"><thead><tr><th>KHÁCH HÀNG</th><th>SỐ ĐIỆN THOẠI</th><th>ĐƠN ĐÃ THANH TOÁN</th><th>CHI TIÊU ĐÃ THANH TOÁN</th><th>NGÀY THAM GIA</th><th>PHÂN LOẠI</th></tr></thead><tbody>${customers.length?customers.map(c=>`<tr><td>${itemCell(c.name,c.email,c.initials)}</td><td>${esc(c.phone)}</td><td>${c.orders} đơn</td><td class="table-price">${money(c.spent)}</td><td>${esc(c.joined)}</td><td>${statusPill(c.orders>=4?'Thân thiết':'Thành viên')}</td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">Chưa có khách hàng.</td></tr>'}</tbody></table></div><div class="table-footer"><span>${customers.length} khách hàng</span></div></section>`}
function categoryProductCount(name){return inventory.filter(product=>product.category===name||(product.categories||[]).includes(name)).length}
function promotionDisplayStatus(promotion){
  if(promotion.status!=='active')return 'Tạm dừng';
  const expiry=Date.parse(`${promotion.expires}T23:59:59`);
  return Number.isFinite(expiry)&&expiry<Date.now()?'Đã hết hạn':'Đang diễn ra';
}
function promotionDiscountLabel(promotion){
  if(!Number.isSafeInteger(promotion.discountValue)||promotion.discountValue<=0)return 'Chưa cấu hình mức giảm';
  return promotion.discountType==='percent'?`Giảm ${promotion.discountValue}%`:`Giảm ${money(promotion.discountValue)}`;
}
function openManagementForm(kind,record=null){
  const modal=document.querySelector('#managementModal');
  const editing=Boolean(record);
  const isCategory=kind==='category';
  const heading=isCategory?'Danh mục':'Chương trình khuyến mãi';
  const formFields=isCategory
    ?`<label>Tên danh mục<input name="name" required maxlength="80" value="${esc(record?.name||'')}" placeholder="Ví dụ: Phụ kiện" /></label><label>Biểu tượng<input name="icon" maxlength="8" value="${esc(record?.icon||'▣')}" placeholder="▣" /></label>`
    :`<label>Mã khuyến mãi<input name="code" required maxlength="30" pattern="[A-Za-z0-9_-]{3,30}" value="${esc(record?.code||'')}" placeholder="TECHZONE2026" /></label><label>Tên chương trình<input name="title" required maxlength="120" value="${esc(record?.title||'')}" placeholder="Ưu đãi cuối năm" /></label><label>Mô tả<textarea name="description" maxlength="500" rows="3" placeholder="Thông tin chương trình">${esc(record?.description||'')}</textarea></label><div class="form-row"><label>Loại giảm giá<select name="discountType" data-discount-type><option value="percent" ${!record||record.discountType==='percent'?'selected':''}>Phần trăm</option><option value="fixed" ${record?.discountType==='fixed'?'selected':''}>Số tiền cố định</option></select></label><label>Mức giảm<input name="discountValue" type="number" min="1" step="1" ${!record||record.discountType==='percent'?'max="100"':''} required value="${esc(record?.discountValue??'')}" placeholder="${!record||record.discountType==='percent'?'10':'100000'}" /></label></div><div class="form-row"><label>Ngày hết hạn<input name="expires" type="date" required value="${esc(record?.expires||'')}" /></label><label>Trạng thái<select name="status"><option value="active" ${!record||record.status==='active'?'selected':''}>Đang hoạt động</option><option value="inactive" ${record?.status==='inactive'?'selected':''}>Tạm dừng</option></select></label></div>`;
  const recordKey=isCategory?record?.name:record?.id;
  modal.innerHTML=`<form class="admin-modal management-form" role="dialog" aria-modal="true" aria-labelledby="managementModalTitle" data-management-form="${kind}" data-record-key="${esc(recordKey||'')}"><div class="modal-head"><div><span class="page-eyebrow">${isCategory?'CẤU TRÚC CỬA HÀNG':'MARKETING'}</span><h2 id="managementModalTitle">${editing?'Chỉnh sửa':'Thêm'} ${heading.toLocaleLowerCase('vi')}</h2></div><button type="button" class="modal-close" data-close-management aria-label="Đóng">×</button></div>${formFields}${!isCategory?'<p class="form-note">Mã và nội dung được quản lý tại đây; chưa tự áp dụng giảm giá khi thanh toán.</p>':''}<div class="modal-actions"><button type="button" class="button-quiet" data-close-management>Hủy</button><button class="button-primary" type="submit">${editing?'Lưu thay đổi':'Tạo mới'}</button></div></form>`;
  modal.hidden=false;
  modal.querySelector('input').focus();
}
function closeManagementForm(){
  const modal=document.querySelector('#managementModal');
  modal.hidden=true;
  modal.replaceChildren();
}
function categoriesPage(){
  return `${pageHeading('CẤU TRÚC CỬA HÀNG','Danh mục sản phẩm','Thêm và quản lý các nhóm sản phẩm trên cửa hàng.',`<button class="button-primary" data-action="category-add">＋ Thêm danh mục</button>`)}
    ${adminCategories.length?`<div class="category-cards">${adminCategories.map(category=>{
      const count=categoryProductCount(category.name);
      return `<article class="category-admin-card"><span class="category-admin-icon">${esc(category.icon||'▣')}</span><span><b>${esc(category.name)}</b><small>${count} sản phẩm${count?' · Đang được sử dụng':' · Chưa có sản phẩm'}</small></span><div class="card-actions"><button class="row-action" data-action="edit-category" data-category-name="${esc(category.name)}" aria-label="Sửa danh mục ${esc(category.name)}">✎</button><button class="row-action" data-action="delete-category" data-category-name="${esc(category.name)}" aria-label="Xóa danh mục ${esc(category.name)}" title="${count?'Không thể xóa danh mục đang được sử dụng':'Xóa danh mục'}" ${count?'disabled':''}>×</button></div></article>`;
    }).join('')}</div>`:'<div class="panel empty-state"><span>☷</span>Chưa có danh mục. Hãy thêm danh mục để bắt đầu.</div>'}`;
}
function promotionsPage(){
  return `${pageHeading('MARKETING','Khuyến mãi','Quản lý mã và nội dung chương trình ưu đãi.',`<button class="button-primary" data-action="promotion-add">＋ Tạo khuyến mãi</button>`)}
    ${promotions.length?`<div class="promotion-grid">${promotions.map(promotion=>`<article class="promotion-card"><span class="promotion-code">${esc(promotion.code)}</span><div class="promotion-actions"><button class="row-action" data-action="edit-promotion" data-promotion-id="${esc(promotion.id)}" aria-label="Sửa mã ${esc(promotion.code)}">✎</button><button class="row-action" data-action="delete-promotion" data-promotion-id="${esc(promotion.id)}" aria-label="Xóa mã ${esc(promotion.code)}">×</button></div><h3>${esc(promotion.title)}</h3><p>${esc(promotion.description||'')}</p><div class="promotion-discount">${esc(promotionDiscountLabel(promotion))}</div><div class="promotion-bottom"><span>HSD: ${esc(promotion.expires)}</span><b>${esc(promotionDisplayStatus(promotion))}</b></div></article>`).join('')}</div><p class="chart-notice">Mỗi đơn dùng tối đa một mã; giảm giá chỉ áp vào tiền hàng, không áp vào phí giao hàng.</p>`:'<div class="panel empty-state"><span>％</span>Chưa có chương trình khuyến mãi.</div>'}`;
}
function dashboardFromBackend(){
  const report=buildReport();
  const statusRows=report.statusCounts.filter(item=>item.count>0);
  const recentOrders=report.filteredOrders.slice().sort((left,right)=>new Date(right.date)-new Date(left.date)).slice(0,5);
  return `${pageHeading('TỔNG QUAN','Xin chào, quản trị viên 👋','Số liệu được tính từ đơn hàng trong khoảng thời gian chọn.',`<button class="button-secondary" data-action="export">⇩ <span>Xuất báo cáo</span></button>${reportRangeSelect('dashboardDateRange')}`)}
    <div class="metric-grid">
      <article class="metric-card"><div class="metric-top">Doanh thu đã thanh toán<span class="metric-icon">₫</span></div><div class="metric-value">${money(report.revenue)}</div><div class="metric-foot">${report.paidOrders.length} đơn đã thanh toán</div></article>
      <article class="metric-card"><div class="metric-top">Tổng đơn hàng<span class="metric-icon green">▤</span></div><div class="metric-value">${report.filteredOrders.length}</div><div class="metric-foot">Đơn tạo trong khoảng đã chọn</div></article>
      <article class="metric-card"><div class="metric-top">Giá trị đơn đã thanh toán TB<span class="metric-icon purple">⌁</span></div><div class="metric-value">${money(report.averageOrder)}</div><div class="metric-foot">Chỉ tính đơn đã thanh toán</div></article>
      <article class="metric-card"><div class="metric-top">Tỷ lệ đơn bị hủy<span class="metric-icon orange">↺</span></div><div class="metric-value">${report.cancellationRate.toLocaleString('vi-VN',{maximumFractionDigits:1})}%</div><div class="metric-foot">${report.filteredOrders.filter(order=>order.status==='Đã hủy').length} / ${report.filteredOrders.length} đơn</div></article>
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Doanh thu đã thanh toán</h2><span class="panel-subtitle">Theo khoảng thời gian chọn</span></div><div class="chart-legend"><i></i>Doanh thu</div></div><div class="sales-chart-wrap">${chart(report.trend)}</div></section>
      <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Đơn hàng theo trạng thái</h2><span class="panel-subtitle">${report.filteredOrders.length} đơn trong khoảng thời gian</span></div></div><div class="channel-list">${statusRows.length?statusRows.map(item=>`<div class="channel-row"><span>${esc(item.name)}</span><b>${item.count}</b><div class="channel-track"><i style="width:${Math.round(item.count/Math.max(1,report.filteredOrders.length)*100)}%"></i></div></div>`).join(''):'<p class="empty-state">Chưa có đơn hàng trong khoảng này.</p>'}</div></section>
    </div>
    <section class="panel table-panel"><div class="panel-head"><div><h2 class="panel-title">Đơn hàng gần đây</h2><span class="panel-subtitle">Trong khoảng thời gian đã chọn</span></div><a class="button-secondary" href="#/orders">Xem tất cả →</a></div><div class="table-wrap"><table class="admin-table"><thead><tr><th>MÃ ĐƠN</th><th>KHÁCH HÀNG</th><th>SẢN PHẨM</th><th>TỔNG TIỀN</th><th>THỜI GIAN</th><th>TRẠNG THÁI</th></tr></thead><tbody>${orderRows(recentOrders)}</tbody></table></div><div class="table-footer"><span>Hiển thị ${recentOrders.length} đơn gần đây</span><a href="#/orders">Quản lý đơn hàng →</a></div></section>`;
}
function analyticsFromBackend(){
  const report=buildReport();
  const bestSellingProducts=report.bestSellingProducts;
  const maxSold=bestSellingProducts[0]?.sold||1;
  return `${pageHeading('BÁO CÁO','Phân tích bán hàng','Báo cáo được tính trực tiếp từ đơn hàng đã lưu.',`${reportRangeSelect('analyticsDateRange')}<button class="button-secondary" data-action="export">⇩ Xuất báo cáo</button>`)}
    <div class="metric-grid">
      <article class="metric-card"><div class="metric-top">Doanh thu đã thanh toán<span class="metric-icon">₫</span></div><div class="metric-value">${money(report.revenue)}</div><div class="metric-foot">${report.paidOrders.length} đơn đã thanh toán</div></article>
      <article class="metric-card"><div class="metric-top">Tổng đơn hàng<span class="metric-icon green">▤</span></div><div class="metric-value">${report.filteredOrders.length.toLocaleString('vi-VN')}</div><div class="metric-foot">Đơn tạo trong khoảng đã chọn</div></article>
      <article class="metric-card"><div class="metric-top">Giá trị đơn đã thanh toán TB<span class="metric-icon purple">⌁</span></div><div class="metric-value">${money(report.averageOrder)}</div><div class="metric-foot">Doanh thu / số đơn đã thanh toán</div></article>
      <article class="metric-card"><div class="metric-top">Tỷ lệ đơn bị hủy<span class="metric-icon orange">↺</span></div><div class="metric-value">${report.cancellationRate.toLocaleString('vi-VN',{maximumFractionDigits:1})}%</div><div class="metric-foot">${report.filteredOrders.filter(order=>order.status==='Đã hủy').length} / ${report.filteredOrders.length} đơn</div></article>
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Xu hướng doanh thu đã thanh toán</h2><span class="panel-subtitle">Theo khoảng thời gian chọn</span></div><div class="chart-legend"><i></i>Doanh thu</div></div><div class="sales-chart-wrap">${chart(report.trend)}</div></section>
      <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Sản phẩm bán chạy</h2><span class="panel-subtitle">Số lượng trong đơn đã thanh toán</span></div></div><div class="channel-list">${bestSellingProducts.length?bestSellingProducts.map((product,index)=>`<div class="channel-row"><span>${index+1}. ${esc(product.name)}</span><b>${product.sold} chiếc</b><div class="channel-track"><i style="width:${Math.round(product.sold/maxSold*100)}%"></i></div></div>`).join(''):'<p class="empty-state">Chưa có dữ liệu bán hàng đã thanh toán.</p>'}</div></section>
    </div><p class="chart-notice">Doanh thu chỉ tính đơn đã thanh toán; không gồm đơn bị hủy, thất bại, hết hạn hoặc hoàn tiền. Không hiển thị tỷ lệ chuyển đổi vì hệ thống chưa ghi nhận lượt truy cập.</p>`;
}
function settingsFromBackend(){return `${pageHeading('THIẾT LẬP','Cài đặt cửa hàng','Cập nhật thông tin cơ bản và tùy chọn hiển thị.',`<button class="button-primary" data-action="save-settings">Lưu thay đổi</button>`)}<div class="settings-layout"><nav class="settings-menu"><button class="active">Thông tin cửa hàng</button><button data-action="settings-tab">Thanh toán</button><button data-action="settings-tab">Vận chuyển</button><button data-action="settings-tab">Thông báo</button><button data-action="settings-tab">Tài khoản quản trị</button></nav><section class="settings-panel"><h2>Thông tin cửa hàng</h2><p>Thông tin này được đọc và lưu từ backend.</p><form class="settings-form" id="settingsForm"><label>Tên cửa hàng<input name="name" value="${esc(storeSettings.name)}" /></label><label>Email liên hệ<input name="email" type="email" value="${esc(storeSettings.email)}" /></label><label>Số điện thoại<input name="phone" value="${esc(storeSettings.phone)}" /></label><label>Múi giờ<select><option>Asia/Ho_Chi_Minh (GMT+7)</option></select></label><label class="form-wide">Địa chỉ cửa hàng<input name="address" value="${esc(storeSettings.address)}" /></label><label class="form-wide">Mô tả ngắn<input name="description" value="${esc(storeSettings.description)}" /></label><div class="settings-actions"><button class="button-primary">Lưu thông tin</button></div></form></section></div>`}
function moderationPage(){return `${pageHeading('NỘI DUNG','Đánh giá sản phẩm','Xem đánh giá khách hàng và ẩn nội dung không phù hợp.')}<section class="panel table-panel"><div class="table-wrap"><table class="admin-table"><thead><tr><th>SẢN PHẨM</th><th>KHÁCH HÀNG</th><th>ĐÁNH GIÁ</th><th>NỘI DUNG</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead><tbody id="adminCollectionBody"><tr><td colspan="6">Đang tải đánh giá…</td></tr></tbody></table></div></section>`}
function supportRequestsPage(){return `${pageHeading('CHĂM SÓC KHÁCH HÀNG','Yêu cầu hỗ trợ','Thông tin khách hàng được giới hạn cho quản trị viên.')}<section class="panel table-panel"><div class="table-wrap"><table class="admin-table"><thead><tr><th>THỜI GIAN</th><th>KHÁCH HÀNG</th><th>LIÊN HỆ</th><th>CHỦ ĐỀ</th><th>NỘI DUNG</th><th>TRẠNG THÁI</th></tr></thead><tbody id="adminCollectionBody"><tr><td colspan="6">Đang tải yêu cầu…</td></tr></tbody></table></div></section>`}
async function loadAdminCollection(kind){try{const items=await apiRequest(kind==='reviews'?'/reviews':'/support-requests');if((location.hash.match(/^#\/(\w+)/)||[])[1]!==kind)return;const body=document.querySelector('#adminCollectionBody');if(!body)return;if(!items.length){body.innerHTML=`<tr><td colspan="6">Chưa có ${kind==='reviews'?'đánh giá':'yêu cầu hỗ trợ'}.</td></tr>`;return}body.innerHTML=items.map(item=>kind==='reviews'?`<tr><td>${esc(item.productName)}</td><td>${esc(item.authorName)}</td><td>${'★'.repeat(Math.max(0,Math.min(5,Number(item.rating)||0)))} ${item.verified?'· Đã mua':''}</td><td class="admin-moderation-content">${esc(item.content)}</td><td>${item.status==='hidden'?'Đang ẩn':'Đang hiển thị'}</td><td><button class="button-secondary" data-review-status="${item.status==='hidden'?'visible':'hidden'}" data-review-id="${esc(item.id)}">${item.status==='hidden'?'Hiện':'Ẩn'}</button></td></tr>`:`<tr><td>${esc(new Date(item.createdAt).toLocaleString('vi-VN'))}</td><td>${esc(item.name)}</td><td>${esc(item.contact)}</td><td>${esc(item.topic)}</td><td class="admin-moderation-content">${esc(item.message)}</td><td>${esc(item.status)}</td></tr>`).join('')}catch(error){toast(`Không tải được dữ liệu: ${error.message}`)}}
const pages={dashboard:dashboardFromBackend,analytics:analyticsFromBackend,orders:ordersPage,products:productsPage,customers:customersPage,categories:categoriesPage,promotions:promotionsPage,reviews:moderationPage,support:supportRequestsPage,settings:settingsFromBackend};
function renderRoute(){const route=(location.hash.match(/^#\/(\w+)/)||[])[1]||'dashboard';const page=pages[route]?route:'dashboard';document.querySelector('#adminView').innerHTML=pages[page]();document.querySelector('#currentSection').textContent=routeNames[page];document.querySelectorAll('.admin-nav [data-route]').forEach(link=>link.classList.toggle('active',link.dataset.route===page));document.querySelector('#adminSidebar').classList.remove('open');document.title=`${routeNames[page]} | TechZone Admin`;if(page==='reviews'||page==='support')loadAdminCollection(page)}
function exportCSV(){
  let rows;
  let filename;
  const currentRoute=(location.hash.match(/^#\/(\w+)/)||[])[1]||'dashboard';
  if(currentRoute==='dashboard'||currentRoute==='analytics'){
    const report=buildReport();
    const date=value=>value.toLocaleDateString('vi-VN');
    rows=[
      ['Báo cáo bán hàng'],
      ['Khoảng thời gian',`${date(report.start)} - ${date(report.end)}`],
      ['Doanh thu đã thanh toán',report.revenue],
      ['Số đơn đã thanh toán',report.paidOrders.length],
      ['Tổng đơn hàng',report.filteredOrders.length],
      ['Tỷ lệ đơn bị hủy',`${report.cancellationRate.toLocaleString('vi-VN',{maximumFractionDigits:1})}%`],
      [],
      ['Mã đơn','Khách hàng','Sản phẩm','Tổng tiền','Ngày tạo','Trạng thái đơn','Trạng thái thanh toán'],
      ...report.filteredOrders.map(order=>[order.id,order.customer,order.items,order.total,order.date,order.status,order.paymentStatus||''])
    ];
    filename=`techzone-sales-${reportRange}.csv`;
  }else if(location.hash.includes('/orders')){
    rows=[['Mã đơn','Khách hàng','Sản phẩm','Tổng tiền','Ngày tạo','Trạng thái'],...orders.map(o=>[o.id,o.customer,o.items,o.total,o.date,o.status])];
    filename='techzone-orders.csv';
  }else if(location.hash.includes('/customers')){
    rows=[['Khách hàng','Email','Điện thoại','Đơn đã thanh toán','Chi tiêu đã thanh toán','Ngày tham gia'],...customers.map(c=>[c.name,c.email,c.phone,c.orders,c.spent,c.joined])];
    filename='techzone-customers.csv';
  }else{
    rows=[['Tên sản phẩm','Danh mục','Giá bán','Tồn kho'],...inventory.map(p=>[p.name,p.category,p.price,p.stock])];
    filename='techzone-products.csv';
  }
  const csv='\uFEFF'+rows.map(row=>row.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=filename;
  link.click();
  URL.revokeObjectURL(url);
  toast(currentRoute==='dashboard'||currentRoute==='analytics'?'Đã xuất báo cáo bán hàng CSV':'Đã xuất danh sách CSV');
}
function filterTable(query){document.querySelectorAll('.admin-table tbody tr').forEach(row=>{row.hidden=!row.innerText.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))})}

window.addEventListener('hashchange',renderRoute);
window.addEventListener('focus',refreshAdminDataOnFocus);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAdminDataOnFocus()});
loadAdminData();
document.querySelector('#sidebarToggle').addEventListener('click',()=>document.querySelector('#adminSidebar').classList.toggle('open'));
document.querySelector('#globalSearch').addEventListener('input',event=>{const search=document.querySelector('#tableSearch');if(search){search.value=event.target.value;filterTable(event.target.value)}});
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();document.querySelector('#globalSearch').focus()}if(event.key==='Escape'){closeProductForm();closeManagementForm();document.querySelector('#orderModal').hidden=true;document.querySelector('#adminSidebar').classList.remove('open')}});
document.addEventListener('input',event=>{if(event.target.id==='tableSearch')filterTable(event.target.value);const form=event.target.closest('form');if(form&&(form.id==='settingsForm'||form.id==='productForm'))form.dataset.dirty='true'});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('form[data-payment-action]');
  if(!form)return;
  event.preventDefault();
  const action=form.dataset.paymentAction;
  const orderId=form.dataset.orderId;
  const data=new FormData(form);
  const input={
    transactionId:String(data.get('transactionId')||'').trim(),
    note:String(data.get('note')||'').trim()
  };
  const confirmation=action==='refund'
    ?'Xác nhận bạn đã thực hiện hoàn tiền và muốn ghi nhận giao dịch này?'
    :'Xác nhận đã đối soát giao dịch chuyển khoản của đơn hàng?';
  if(!window.confirm(confirmation))return;
  const button=form.querySelector('button[type="submit"]');
  const originalLabel=button.textContent;
  button.disabled=true;
  button.textContent='Đang cập nhật...';
  try{
    const updated=await paymentRequest(orderId,action,input);
    const index=orders.findIndex(order=>order.id===updated.id);
    if(index>=0)orders[index]=updated;
    showOrderModal(updated);
    toast(action==='refund'?'Đã ghi nhận hoàn tiền.':'Đã xác nhận thanh toán.');
  }catch(error){
    toast(`Không cập nhật được thanh toán: ${error.message}`);
    button.disabled=false;
    button.textContent=originalLabel;
  }
});
document.addEventListener('change',async event=>{
  if(event.target.matches('[data-discount-type]')){
    const valueInput=event.target.form.elements.namedItem('discountValue');
    if(event.target.value==='percent')valueInput.max='100';
    else valueInput.removeAttribute('max');
  }
  if(event.target.matches('[data-report-range]')){
    reportRange=event.target.value;
    renderRoute();
  }
  if(event.target.id==='productCategoryFilter'){const category=event.target.value;document.querySelectorAll('#productTable tbody tr').forEach(row=>row.hidden=!!category&&!row.innerText.includes(category))}
  if(event.target.id==='orderStatusFilter'){const status=event.target.value;document.querySelectorAll('#ordersBody tr[data-order-row]').forEach(row=>{const order=orders.find(item=>item.id===row.dataset.orderRow);row.hidden=!!status&&order?.status!==status})}
  if(event.target.dataset.orderId!==undefined){
    const select=event.target;
    const order=orders.find(item=>item.id===select.dataset.orderId);
    if(!order)return;
    const status=select.value;
    if(status===order.status)return;
    if(status==='Đã hủy'&&!window.confirm('Hủy đơn hàng này và hoàn số lượng sản phẩm vào tồn kho?')){select.value=order.status;return}
    if(!backendAvailable){select.value=order.status;toast('Không có kết nối backend để cập nhật đơn hàng.');return}
    select.disabled=true;
    try{
      const updated=await apiRequest(`/orders/${encodeURIComponent(order.id)}`,{method:'PATCH',body:JSON.stringify({status})});
      const index=orders.findIndex(item=>item.id===updated.id);
      if(index>=0)orders[index]=updated;
      updateOrderIndicator();
      renderRoute();
      toast(status==='Đã hủy'?'Đã hủy đơn hàng và hoàn lại tồn kho.':'Đã cập nhật trạng thái đơn hàng');
    }catch(error){select.value=order.status;select.disabled=false;toast(`Không lưu được đơn hàng: ${error.message}`)}
  }
});
document.addEventListener('click',async event=>{
  const reviewButton=event.target.closest('[data-review-status]');
  if(reviewButton){reviewButton.disabled=true;try{await apiRequest(`/reviews/${encodeURIComponent(reviewButton.dataset.reviewId)}`,{method:'PATCH',body:JSON.stringify({status:reviewButton.dataset.reviewStatus})});toast(reviewButton.dataset.reviewStatus==='hidden'?'Đã ẩn đánh giá.':'Đã hiện đánh giá.');await loadAdminCollection('reviews')}catch(error){toast(`Không cập nhật được đánh giá: ${error.message}`);reviewButton.disabled=false}return}
  const filter=event.target.closest('#orderFilters button');if(filter){document.querySelectorAll('#orderFilters button').forEach(button=>button.classList.toggle('active',button===filter));document.querySelectorAll('#ordersBody tr[data-order-row]').forEach(row=>{const order=orders.find(item=>item.id===row.dataset.orderRow);row.hidden=filter.dataset.filter!=='Tất cả'&&!order?.status.includes(filter.dataset.filter)});return}
  const action=event.target.closest('[data-action]')?.dataset.action;if(!action)return;
  if(action==='add-product'){openProductForm()}
  if(action==='edit-product'){const index=Number(event.target.closest('[data-index]').dataset.index);openProductForm(inventory[index])}
  if(action==='view-order'){const order=orders.find(item=>item.id===event.target.closest('[data-order-id]').dataset.orderId);if(!order){toast('Không tìm thấy đơn hàng.');return}showOrderModal(order);return}
  if(action==='category-add'||action==='promotion-add'){
    if(!backendAvailable){toast('Không có kết nối backend để quản lý danh mục và khuyến mãi.');return}
    openManagementForm(action==='category-add'?'category':'promotion');
    return;
  }
  if(action==='edit-category'){
    const category=adminCategories.find(item=>item.name===event.target.closest('[data-category-name]').dataset.categoryName);
    if(category)openManagementForm('category',category);
    return;
  }
  if(action==='edit-promotion'){
    const promotion=promotions.find(item=>item.id===event.target.closest('[data-promotion-id]').dataset.promotionId);
    if(promotion)openManagementForm('promotion',promotion);
    return;
  }
  if(action==='delete-category'){
    const name=event.target.closest('[data-category-name]').dataset.categoryName;
    if(!window.confirm(`Xóa danh mục "${name}"?`))return;
    try{
      await apiRequest(`/categories/${encodeURIComponent(name)}`,{method:'DELETE'});
      closeManagementForm();
      const synced=await syncAdminDataAfterMutation();
      renderRoute();
      if(synced)toast('Đã xóa danh mục.');
    }catch(error){toast(`Không xóa được danh mục: ${error.message}`)}
    return;
  }
  if(action==='delete-promotion'){
    const promotion=promotions.find(item=>item.id===event.target.closest('[data-promotion-id]').dataset.promotionId);
    if(!promotion){toast('Không tìm thấy chương trình khuyến mãi.');return}
    if(!window.confirm(`Xóa mã khuyến mãi "${promotion.code}"?`))return;
    try{
      await apiRequest(`/promotions/${encodeURIComponent(promotion.id)}`,{method:'DELETE'});
      const synced=await syncAdminDataAfterMutation();
      renderRoute();
      if(synced)toast('Đã xóa chương trình khuyến mãi.');
    }catch(error){toast(`Không xóa được khuyến mãi: ${error.message}`)}
    return;
  }
  if(action==='export')exportCSV();
  if(action==='noop')toast('Phân trang sẽ được bổ sung sau.');
  if(action==='customer-add')toast('Chức năng thêm khách hàng sẽ cần kết nối backend.');
  if(action==='settings-tab')toast('Mục này sẽ được bổ sung sau.');
  if(action==='save-settings'){const form=document.querySelector('#settingsForm');if(form){event.preventDefault();const data=Object.fromEntries(new FormData(form));try{if(backendAvailable)storeSettings=await apiRequest('/settings',{method:'PATCH',body:JSON.stringify(data)});else storeSettings={...storeSettings,...data};form.dataset.dirty='false';toast(backendAvailable?'Đã lưu cài đặt lên backend':'Đã lưu cài đặt trong phiên demo')}catch(error){toast(`Không lưu được cài đặt: ${error.message}`)}}}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('form[data-management-form]');
  if(!form)return;
  event.preventDefault();
  if(!form.reportValidity())return;
  if(!backendAvailable){toast('Không có kết nối backend để lưu thay đổi.');return}
  const kind=form.dataset.managementForm;
  const recordKey=form.dataset.recordKey;
  const input=Object.fromEntries(new FormData(form));
  if(kind==='promotion')input.discountValue=Number(input.discountValue);
  const isEditing=Boolean(recordKey);
  const path=kind==='category'
    ?isEditing?`/categories/${encodeURIComponent(recordKey)}`:'/categories'
    :isEditing?`/promotions/${encodeURIComponent(recordKey)}`:'/promotions';
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  button.textContent='Đang lưu...';
  try{
    await apiRequest(path,{method:isEditing?'PATCH':'POST',body:JSON.stringify(input)});
    closeManagementForm();
    const synced=await syncAdminDataAfterMutation();
    renderRoute();
    if(synced)toast(kind==='category'?'Đã lưu danh mục.':'Đã lưu chương trình khuyến mãi.');
  }catch(error){
    toast(`Không lưu được thay đổi: ${error.message}`);
    button.disabled=false;
    button.textContent=isEditing?'Lưu thay đổi':'Tạo mới';
  }
});
document.querySelectorAll('[data-close-modal]').forEach(button=>button.addEventListener('click',closeProductForm));
document.querySelector('#productModal').addEventListener('click',event=>{if(event.target.id==='productModal')closeProductForm()});
document.querySelector('#orderModalClose').addEventListener('click',()=>{document.querySelector('#orderModal').hidden=true});
document.querySelector('#orderModal').addEventListener('click',event=>{if(event.target.id==='orderModal')event.currentTarget.hidden=true});
document.querySelector('#managementModal').addEventListener('click',event=>{if(event.target.id==='managementModal'||event.target.closest('[data-close-management]'))closeManagementForm()});
document.querySelector('#productForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;if(!backendAvailable){toast('Không có kết nối backend để lưu sản phẩm.');return}const data=new FormData(form);const input={name:String(data.get('name')).trim(),category:data.get('category'),price:Number(data.get('price')),stock:Number(data.get('stock')),status:data.get('status'),emoji:data.get('emoji')||'📦',...(editingProductUpdatedAt?{updatedAt:editingProductUpdatedAt}:{})};try{const product=await apiRequest(editingProductId?`/products/${encodeURIComponent(editingProductId)}`:'/products',{method:editingProductId?'PATCH':'POST',body:JSON.stringify(input)});if(editingProductId){const index=inventory.findIndex(item=>item.id===editingProductId);if(index>=0)inventory[index]=product}else inventory.unshift(product);closeProductForm();renderRoute();toast('Đã lưu sản phẩm lên cửa hàng')}catch(error){toast(`Không lưu được sản phẩm: ${error.message}`)}});
