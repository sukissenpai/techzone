import { toast } from './cart.js';

const tabs = document.querySelectorAll('[data-auth-tab]');
const loginForm = document.querySelector('#loginForm');
const registerForm = document.querySelector('#registerForm');
const query = new URLSearchParams(location.search);

if (query.get('logout') === '1') sessionStorage.removeItem('techzone-admin-session');

tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(item => item.classList.toggle('active', item === tab));
  const showRegister = tab.dataset.authTab === 'register';
  loginForm.hidden = showRegister;
  registerForm.hidden = !showRegister;
}));

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  const identity = new FormData(loginForm).get('identity').trim().toLocaleLowerCase('vi');
  if (identity === 'admin@techzone.vn') {
    sessionStorage.setItem('techzone-admin-session', '1');
    location.href = 'admin.html';
    return;
  }
  if (query.get('next') === 'admin') {
    toast('Để vào trang quản trị, hãy dùng email admin@techzone.vn.');
    return;
  }
  toast('Đăng nhập demo thành công. Hệ thống chưa kết nối máy chủ.');
});

registerForm.addEventListener('submit', event => {
  event.preventDefault();
  toast('Đã nhận thông tin đăng ký demo.');
  registerForm.reset();
});

document.querySelector('#forgotPassword').addEventListener('click', () => toast('Vui lòng liên hệ hỗ trợ để khôi phục mật khẩu.'));
document.querySelector('#socialLogin').addEventListener('click', () => toast('Đăng nhập Google sẽ khả dụng khi tích hợp dịch vụ xác thực.'));
