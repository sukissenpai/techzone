import { clearAuthToken, getAuthToken, storeAuthToken } from './auth-session.js';
import { addToCart, consumePendingCartAdd, toast } from './cart.js';

const API_BASE = '/api';
const tabs = document.querySelectorAll('[data-auth-tab]');
const loginForm = document.querySelector('#loginForm');
const registerForm = document.querySelector('#registerForm');
const accountState = document.querySelector('#accountState');
const googleSignIn = document.querySelector('#googleSignIn');
const googleStatus = document.querySelector('#googleStatus');
const query = new URLSearchParams(location.search);
const nextPage = query.get('next');

if (query.get('logout') === '1') clearAuthToken();

function showForms(activeTab = 'login') {
  accountState.hidden = true;
  document.querySelector('.auth-tabs').hidden = false;
  tabs.forEach(tab => {
    const active = tab.dataset.authTab === activeTab;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  loginForm.hidden = activeTab !== 'login';
  registerForm.hidden = activeTab !== 'register';
}

function showAccount(user) {
  document.querySelector('.auth-tabs').hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  accountState.hidden = false;
  accountState.querySelector('#accountGreeting').textContent = `Xin chào ${user.name}.`;
  accountState.querySelector('#accountEmail').textContent = user.email;
  const adminLink = accountState.querySelector('#adminAccountLink');
  adminLink.hidden = user.role !== 'admin';
}

function redirectAfterLogin(user) {
  if (user.role === 'admin') {
    location.href = 'admin.html';
    return true;
  }
  const destinations = {
    cart: 'cart.html',
    checkout: 'checkout.html',
    'order-tracking': 'order-tracking.html?tab=history',
    favorites: 'saved-products.html?tab=favorites'
  };
  if (destinations[nextPage]) {
    location.href = destinations[nextPage];
    return true;
  }
  return false;
}

function completeLogin(user) {
  const pendingAdd = consumePendingCartAdd();
  if (pendingAdd) addToCart(pendingAdd.name, pendingAdd.quantity);
  if (redirectAfterLogin(user)) return;
  showAccount(user);
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Yêu cầu không thành công.');
  return result.data;
}

function showGoogleError(message) {
  googleStatus.textContent = message;
  googleStatus.hidden = false;
}

async function initializeGoogleSignIn() {
  try {
    const { clientId } = await request('/auth/google/config');
    if (!clientId) {
      googleSignIn.hidden = false;
      googleSignIn.innerHTML = '<button class="google-signin-unavailable" type="button" disabled>G&nbsp;&nbsp;Tiếp tục với Google</button>';
      showGoogleError('Cần cấu hình GOOGLE_CLIENT_ID để bật đăng nhập Google.');
      return;
    }

    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Không tải được dịch vụ đăng nhập Google.'));
      document.head.append(script);
    });
    if (!window.google?.accounts?.id) throw new Error('Dịch vụ đăng nhập Google chưa sẵn sàng.');

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async response => {
        try {
          const result = await request('/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential })
          });
          storeAuthToken(result.token);
          sessionStorage.setItem('techzone-admin-session', result.user.role === 'admin' ? '1' : '0');
          completeLogin(result.user);
          toast(`Đăng nhập thành công. Xin chào ${result.user.name}.`);
        } catch (error) {
          toast(error.message);
        }
      }
    });
    window.google.accounts.id.renderButton(googleSignIn, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      locale: 'vi',
      width: 320
    });
  } catch (error) {
    showGoogleError(error.message);
  }
}

tabs.forEach(tab => tab.addEventListener('click', () => showForms(tab.dataset.authTab)));

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  const data = new FormData(loginForm);
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identity: String(data.get('identity')).trim(),
        password: String(data.get('password'))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Đăng nhập không thành công.');
    storeAuthToken(result.token, data.get('remember') === 'on');
    sessionStorage.setItem('techzone-admin-session', result.user.role === 'admin' ? '1' : '0');
    completeLogin(result.user);
    toast(`Đăng nhập thành công. Xin chào ${result.user.name}.`);
  } catch (error) {
    toast(error.message);
  }
});

registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!registerForm.reportValidity()) return;
  const data = new FormData(registerForm);
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(data.get('name')).trim(),
        phone: String(data.get('phone')).trim(),
        email: String(data.get('email')).trim(),
        password: String(data.get('password'))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Đăng ký không thành công.');
    storeAuthToken(result.token);
    sessionStorage.setItem('techzone-admin-session', '0');
    completeLogin(result.user);
    registerForm.reset();
    toast('Tạo tài khoản thành công và đã đăng nhập.');
  } catch (error) {
    toast(error.message);
  }
});

document.querySelector('#logoutButton').addEventListener('click', async () => {
  const token = getAuthToken();
  try {
    if (token) {
      await request('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
    }
    clearAuthToken();
    showForms();
    toast('Bạn đã đăng xuất.');
  } catch (error) {
    toast(`Không thể đăng xuất: ${error.message}`);
  }
});

document.querySelector('#forgotPassword').addEventListener('click', () => toast('Khôi phục mật khẩu chưa được tích hợp; vui lòng liên hệ hỗ trợ.'));

async function restoreSession() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const user = await request('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    sessionStorage.setItem('techzone-admin-session', user.role === 'admin' ? '1' : '0');
    completeLogin(user);
  } catch (error) {
    if (/phiên đăng nhập|token|tài khoản/i.test(error.message)) clearAuthToken();
    else toast(`Không thể xác minh phiên đăng nhập: ${error.message}`);
  }
}

showForms();
restoreSession();
initializeGoogleSignIn();
