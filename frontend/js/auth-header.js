import { getAuthToken, getCachedAuthName, getCurrentUser, isAdminSession } from './auth-session.js';

const accountLink = document.querySelector('.header-main a.head-link[href="auth.html"]');
const accountLabel = accountLink?.querySelector('span:last-child');
const ordersLink = document.querySelector('.topline-inner a[href="account.html"]');

if (accountLabel) {
  function renderAccount(name = '', isAdmin = false) {
    if (ordersLink) ordersLink.hidden = isAdmin;
    if (isAdmin) {
      accountLabel.replaceChildren(
        document.createTextNode('Đăng nhập'),
        document.createElement('br')
      );
      const accountName = document.createElement('b');
      accountName.textContent = 'Tài khoản';
      accountLabel.append(accountName);
      accountLink.removeAttribute('aria-label');
      accountLink.href = 'auth.html?logout=1';
      return;
    }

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

    if (ordersLink) ordersLink.hidden = false;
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

    if (isAdminSession()) {
      renderAccount('', true);
      return;
    }

    const cachedName = getCachedAuthName();
    if (cachedName) {
      renderAccount(cachedName);
      return;
    }

    try {
      const user = await getCurrentUser();
      renderAccount(user?.name || '', user?.role === 'admin');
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
