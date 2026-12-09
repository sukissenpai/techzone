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

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(loginForm);
  try {
    const response = await fetch('http://127.0.0.1:3000/api/auth/login', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ identity: String(data.get('identity')).trim(), password: String(data.get('password')) })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể đăng nhập.');
    sessionStorage.setItem('techzone-auth-token', result.data.token);
    sessionStorage.setItem('techzone-admin-session', result.data.user.role === 'admin' ? '1' : '0');
    if (result.data.user.role === 'admin') location.href = 'admin.html';
    else toast(`Đăng nhập thành công. Xin chào ${result.data.user.name}.`);
  } catch (error) {
    toast(error.message);
  }
});

registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(registerForm);
  try {
    const response = await fetch('http://127.0.0.1:3000/api/auth/register', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        name: String(data.get('name')).trim(),
        phone: String(data.get('phone')).trim(),
        email: String(data.get('email')).trim(),
        password: String(data.get('password'))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể tạo tài khoản.');
    toast('Tạo tài khoản thành công. Bạn có thể đăng nhập.');
    registerForm.reset();
  } catch (error) {
    toast(error.message);
  }
});

document.querySelector('#forgotPassword').addEventListener('click', () => toast('Vui lòng liên hệ hỗ trợ để khôi phục mật khẩu.'));
document.querySelector('#socialLogin').addEventListener('click', () => toast('Đăng nhập Google sẽ khả dụng khi tích hợp dịch vụ xác thực.'));
