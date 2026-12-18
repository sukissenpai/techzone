import { removePurchasedItems } from './cart.js';

const params=new URLSearchParams(location.search);
const orderId=params.get('orderId')||'';
const heading=document.querySelector('#paymentHeading');
const message=document.querySelector('#paymentMessage');
const statusElement=document.querySelector('#paymentStatus');
document.querySelector('#paymentOrderId').textContent=orderId;

const labels={unpaid:'Chưa thanh toán',pending:'Đang chờ xác nhận thanh toán',paid:'Đã thanh toán thành công',failed:'Thanh toán thất bại',expired:'Giao dịch đã hết hạn',refunded:'Đã hoàn tiền'};
const retryLink=document.querySelector('#retryPayment');
let timer;

async function checkStatus(){
  if(!orderId){
    heading.textContent='Thiếu mã đơn hàng';
    message.textContent='Không thể xác định giao dịch cần tra cứu.';
    statusElement.textContent='';
    return;
  }
  try{
    const response=await fetch(`http://127.0.0.1:3000/api/payments/orders/${encodeURIComponent(orderId)}`);
    const result=await response.json();
    if(!response.ok)throw new Error(result.error?.message||'Không thể tra cứu giao dịch.');
    const state=result.data;
    statusElement.textContent=labels[state.paymentStatus]||state.paymentStatus;
    if(['paid','failed','expired','refunded'].includes(state.paymentStatus)){
      heading.textContent=state.paymentStatus==='paid'?'Thanh toán thành công':labels[state.paymentStatus];
      message.textContent=state.paymentStatus==='paid'?'Giao dịch đã được VNPay xác nhận.':'Bạn có thể kiểm tra đơn hàng hoặc liên hệ bộ phận hỗ trợ.';
      if(state.paymentStatus==='paid'){
        const snapshot=JSON.parse(sessionStorage.getItem('techzone-pending-payment-items')||'[]');
        if(snapshot.length)removePurchasedItems(snapshot);
        sessionStorage.removeItem('techzone-pending-payment-items');
      }
      if(['failed','expired'].includes(state.paymentStatus))retryLink.hidden=false;
      clearInterval(timer);
    }else{
      heading.textContent='Đang chờ xác nhận thanh toán';
      message.textContent='Trang kết quả của cổng thanh toán chưa xác nhận giao dịch. Trạng thái chỉ đổi sau khi máy chủ nhận IPN hợp lệ.';
    }
  }catch(error){
    statusElement.textContent=error.message;
    heading.textContent='Chưa thể xác nhận giao dịch';
    message.textContent='Hệ thống sẽ thử tra cứu lại trong vài giây.';
  }
}

checkStatus();
timer=setInterval(checkStatus,5000);
