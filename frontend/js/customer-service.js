import { toast } from './cart.js';

document.querySelector('#supportForm')?.addEventListener('submit',event=>{
  event.preventDefault();
  toast('Đã ghi nhận yêu cầu demo. Biểu mẫu chưa gửi lên máy chủ.');
  event.currentTarget.reset();
});
