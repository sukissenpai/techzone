import { getAuthToken, getCachedAuthName, getCurrentUser } from './auth-session.js';

const accountLink = document.querySelector('.header-main a.head-link[href="auth.html"]');
const accountLabel = accountLink?.querySelector('span:last-child');

if (accountLabel) {
  function renderAccount(name = '') {
    if (name) {
      const userName = document.createElement('b');
      userName.textContent = name;
      accountLabel.replaceChildren(
        document.createTextNode('Chào mừng'),
        document.createElement('br'),
        userName
      );
      accountLink.setAttribute('aria-label', `Tài khoản của ${name}`);
      accountLink.href = 'account.html';
      return;
    }

    accountLabel.replaceChildren(
      document.createTextNode('Đăng nhập'),
      document.createElement('br')
    );
    const accountName = document.createElement('b');
    accountName.textContent = 'Tài khoản';
    accountLabel.append(accountName);
    accountLink.removeAttribute('aria-label');
    accountLink.href = 'auth.html';
  }

  async function updateAccountLabel() {
    const token = getAuthToken();
    if (!token) {
      renderAccount();
      return;
    }

    const cachedName = getCachedAuthName();
    renderAccount(cachedName);
    if (cachedName) return;

    try {
      const user = await getCurrentUser();
      renderAccount(user?.name || '');
    } catch (error) {
      console.error('Không thể xác minh tài khoản trên thanh điều hướng.', error);
    }
  }

  window.addEventListener('techzone:auth-change', updateAccountLabel);
  window.addEventListener('storage', event => {
    if (event.key === 'techzone-auth-token') updateAccountLabel();
  });
  updateAccountLabel();
}
