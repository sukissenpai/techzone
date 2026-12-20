import { toast } from './cart.js';

const supportForm=document.querySelector('#supportForm');
const supportNotice=supportForm?.parentElement.querySelector('p');
if(supportNotice)supportNotice.textContent='Điền thông tin bên dưới để nhân viên TechZone tiếp nhận yêu cầu của bạn.';

supportForm?.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(!form.reportValidity())return;
  const button=form.querySelector('button');
  button.disabled=true;
  try{
    const data=new FormData(form);
    const response=await fetch('/api/support',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(Object.fromEntries(data)),
      signal:AbortSignal.timeout(8000)
    });
    const result=await response.json();
    if(!response.ok)throw new Error(result.error?.message||'Không thể gửi yêu cầu.');
    if(supportNotice)supportNotice.textContent='Đã ghi nhận yêu cầu. Nhân viên TechZone sẽ liên hệ với bạn.';
    toast('Đã ghi nhận yêu cầu. Nhân viên TechZone sẽ liên hệ với bạn.');
    form.reset();
  }catch(error){
    const message=error.message||'Không thể gửi yêu cầu. Vui lòng thử lại.';
    if(supportNotice)supportNotice.textContent=message;
    toast(message);
  }finally{
    button.disabled=false;
  }
});
