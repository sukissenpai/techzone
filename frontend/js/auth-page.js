import { clearAuthToken, getAuthToken, isGuestPreview, storeAuthToken, storeAuthUser } from './auth-session.js';
import { addToCart, consumePendingCartAdd, toast } from './cart.js';

// VS Code Live Server hosts static files on 5500, while TechZone's API runs on 3000.
const API_BASE = location.port === '5500'
  ? `${location.protocol}//${location.hostname}:3000/api`
  : '/api';
const tabs = document.querySelectorAll('[data-auth-tab]');
const loginForm = document.querySelector('#loginForm');
const registerForm = document.querySelector('#registerForm');
const passwordResetForm = document.querySelector('#passwordResetForm');
const accountState = document.querySelector('#accountState');
const googleSignIn = document.querySelector('#googleSignIn');
const googleStatus = document.querySelector('#googleStatus');
const rememberLabel = loginForm.querySelector('input[name="remember"]')?.closest('label');
const query = new URLSearchParams(location.search);
const nextPage = query.get('next');

if (isGuestPreview() && rememberLabel) {
  rememberLabel.lastChild.textContent = ' Ghi nhớ trong tab này';
}

if (query.get('logout') === '1') clearAuthToken();

function showForms(activeTab = 'login') {
  accountState.hidden = true;
  document.querySelector('.auth-tabs').hidden = false;
  passwordResetForm.hidden = true;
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
  passwordResetForm.hidden = true;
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
    account: 'account.html',
    cart: 'cart.html',
    checkout: 'checkout.html',
    'order-tracking': 'account.html',
    favorites: 'saved-products.html?tab=favorites',
    'product-review': `product-detail.html?id=${encodeURIComponent(query.get('productId') || '')}#productReviews`
  };
  if (destinations[nextPage]) {
    location.href = destinations[nextPage];
    return true;
  }
  location.href = 'account.html';
  return true;
}

function completeLogin(user, shouldRedirect = true) {
  const pendingAdd = consumePendingCartAdd();
  if (pendingAdd) addToCart(pendingAdd.name, pendingAdd.quantity);
  if (shouldRedirect && redirectAfterLogin(user)) return;
  showAccount(user);
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error('Không kết nối được backend TechZone. Hãy khởi động backend và thử lại.');
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Backend trả về dữ liệu không hợp lệ. Hãy mở trang bằng backend TechZone rồi thử lại.');
  }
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
          storeAuthToken(result.token, false, result.user);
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
    const result = await request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identity: String(data.get('identity')).trim(),
        password: String(data.get('password')),
        remember: data.get('remember') === 'on' && !isGuestPreview()
      })
    });
    const remember = data.get('remember') === 'on' && !isGuestPreview();
    storeAuthToken(result.token, remember, result.user);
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
    const result = await request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(data.get('name')).trim(),
        phone: String(data.get('phone')).trim(),
        email: String(data.get('email')).trim(),
        password: String(data.get('password'))
      })
    });
    storeAuthToken(result.token, false, result.user);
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

document.querySelector('#forgotPassword').addEventListener('click', () => {
  document.querySelector('.auth-tabs').hidden = true;
  loginForm.hidden = true;
  registerForm.hidden = true;
  passwordResetForm.hidden = false;
  document.querySelector('#resetFeedback').hidden = true;
  const identity = loginForm.elements.identity.value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity)) passwordResetForm.elements.email.value = identity;
  else passwordResetForm.elements.email.focus();
});

document.querySelector('#backToLogin').addEventListener('click', () => showForms('login'));

document.querySelector('#sendResetOtp').addEventListener('click', async event => {
  const emailInput = passwordResetForm.elements.email;
  if (!emailInput.reportValidity()) return;
  const button = event.currentTarget;
  const feedback = document.querySelector('#resetFeedback');
  feedback.hidden = true;
  feedback.classList.remove('is-error');
  button.disabled = true;
  try {
    await request('/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.value.trim() })
    });
    feedback.textContent = 'Mã OTP đã được gửi tới email tài khoản. Vui lòng kiểm tra hộp thư đến và thư rác; mã có hiệu lực trong 10 phút.';
    feedback.hidden = false;
    toast('Đã gửi mã OTP tới email tài khoản.');
  } catch (error) {
    feedback.textContent = error.message;
    feedback.classList.add('is-error');
    feedback.hidden = false;
    toast(error.message);
  } finally {
    button.disabled = false;
  }
});

passwordResetForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!passwordResetForm.reportValidity()) return;
  const data = new FormData(passwordResetForm);
  try {
    await request('/auth/password-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(data.get('email')).trim(),
        otp: String(data.get('otp')).trim(),
        password: String(data.get('password')),
        passwordConfirm: String(data.get('passwordConfirm'))
      })
    });
    loginForm.elements.identity.value = String(data.get('email')).trim();
    loginForm.elements.password.value = '';
    passwordResetForm.reset();
    showForms('login');
    toast('Đổi mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.');
  } catch (error) {
    toast(error.message);
  }
});

document.querySelectorAll('[data-password-toggle]').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    button.setAttribute('aria-pressed', String(show));
    button.classList.toggle('is-visible', show);
  });
});

async function restoreSession() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const user = await request('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    storeAuthUser(user);
    completeLogin(user);
  } catch (error) {
    if (/phiên đăng nhập|token|tài khoản/i.test(error.message)) clearAuthToken();
    else toast(`Không thể xác minh phiên đăng nhập: ${error.message}`);
  }
}

showForms();
restoreSession();
initializeGoogleSignIn();
