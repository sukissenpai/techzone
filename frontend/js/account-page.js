import { clearAuthToken, getAuthToken, isAdminSession } from './auth-session.js';

const API = '/api';
const panels = [...document.querySelectorAll('[data-account-panel]')];
const tabs = [...document.querySelectorAll('[data-account-tab]')];
let orders = [];
let selectedFilter = 'all';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = value => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`;

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getAuthToken()}`,
      ...(options.headers || {})
    }
  });
  const result = await response.json();
  if (response.status === 401) { clearAuthToken(); location.replace('auth.html?next=account'); throw new Error('Phiên đăng nhập đã hết hạn.'); }
  if (!response.ok) throw new Error(result.error?.message || 'Không tải được dữ liệu.');
  return result.data;
}

function activate(name) {
  tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.accountTab === name));
  panels.forEach(panel => { panel.hidden = panel.dataset.accountPanel !== name; });
  if (name === 'orders') renderOrders();
}

function bucket(order) {
  const status = String(order.status || '').toLowerCase();
  if (status.includes('hủy') || status.includes('huỷ') || status.includes('cancel')) return 'cancelled';
  if (status.includes('hoàn tất') || status.includes('hoàn thành') || status.includes('giao thành công') || status === 'đã giao') return 'done';
  return 'pending';
}

function orderCard(order, index) {
  const items = (order.orderItems || []).map(item => `<li><span>${esc(item.name)} <small>× ${Number(item.quantity) || 0}</small></span><b>${money(item.total)}</b></li>`).join('');
  const date = order.date ? new Date(order.date).toLocaleString('vi-VN') : 'Chưa cập nhật';
  const payment = ({ pending: 'Chưa thanh toán', unpaid: 'Chưa thanh toán', paid: 'Đã thanh toán', failed: 'Thanh toán thất bại', refunded: 'Đã hoàn tiền' })[String(order.paymentStatus || '').toLowerCase()] || order.paymentStatus || 'Chưa cập nhật';
  const method = ({ bank: 'Chuyển khoản ngân hàng', cod: 'Thanh toán khi nhận hàng', vnpay: 'VNPAY' })[String(order.paymentMethod || '').toLowerCase()] || order.paymentMethod || 'Chưa cập nhật';
  return `<details class="account-order-card" ${index === 0 && selectedFilter === 'all' ? 'open' : ''}><summary><span class="account-order-id"><b>Đơn ${esc(order.id)}</b><small>${esc(date)}</small></span><span class="account-order-status status-${bucket(order)}">${esc(order.status || 'Đã đặt')}</span><b class="account-order-price">${money(order.total)}</b><span class="account-order-chevron">⌄</span></summary><div class="account-order-detail"><h3>Sản phẩm trong đơn</h3>${items ? `<ul>${items}</ul>` : '<p class="account-muted">Chưa có chi tiết sản phẩm.</p>'}<div class="account-order-meta"><span>Phương thức thanh toán<b>${esc(method)}</b></span><span>Trạng thái thanh toán<b>${esc(payment)}</b></span><span>Người nhận<b>${esc(order.recipient?.fullName || 'Chưa cập nhật')}</b></span><span>Số điện thoại<b>${esc(order.recipient?.phone || 'Chưa cập nhật')}</b></span></div><div class="account-order-total"><span>Tổng thanh toán</span><b>${money(order.total)}</b></div></div></details>`;
}

function renderOrders() {
  const visible = selectedFilter === 'all' ? orders : orders.filter(order => bucket(order) === selectedFilter);
  const markup = visible.length ? visible.map(orderCard).join('') : '<div class="account-empty"><span>▤</span><b>Chưa có đơn hàng ở mục này</b><p>Các đơn hàng của bạn sẽ hiển thị tại đây.</p><a href="products.html">Khám phá sản phẩm →</a></div>';
  document.querySelector('#allOrders').innerHTML = markup;
  const recent = orders.slice(0, 3);
  document.querySelector('#recentOrders').innerHTML = recent.length ? recent.map(orderCard).join('') : '<div class="account-empty compact"><b>Bạn chưa có đơn hàng</b><p>Các đơn hàng đã đặt sẽ xuất hiện ở đây.</p><a href="products.html">Bắt đầu mua sắm →</a></div>';
}

tabs.forEach(tab => tab.addEventListener('click', () => activate(tab.dataset.accountTab)));
document.querySelectorAll('[data-open-account-tab]').forEach(button => button.addEventListener('click', () => activate(button.dataset.openAccountTab)));
document.querySelectorAll('[data-order-filter]').forEach(button => button.addEventListener('click', () => {
  selectedFilter = button.dataset.orderFilter;
  document.querySelectorAll('[data-order-filter]').forEach(filter => filter.classList.toggle('active', filter === button));
  renderOrders();
}));

const profileForm = document.querySelector('#profileForm');
const profileName = document.querySelector('#profileName');
const profileEmail = document.querySelector('#profileEmail');
const profilePhone = document.querySelector('#profilePhone');
const profileOtpArea = document.querySelector('#profileOtpArea');
const profileEditActions = document.querySelector('#profileEditActions');
const profileFeedback = document.querySelector('#profileFeedback');
let savedProfile = null;
let googleAccount = false;

function setProfileEditing(editing) {
  profileName.readOnly = !editing;
  profileEmail.readOnly = googleAccount || !editing;
  profilePhone.readOnly = !editing;
  document.querySelector('#editProfileButton').hidden = editing;
  profileEditActions.hidden = !editing;
  profileOtpArea.hidden = !editing;
  document.querySelector('#profileEmailOtpRow').hidden = googleAccount;
  document.querySelector('#profileEditNote').textContent = googleAccount
    ? 'Email được quản lý bởi Google và không thể đổi tại TechZone.'
    : 'Đổi email và số điện thoại yêu cầu xác minh OTP.';
  profileFeedback.hidden = true;
  document.querySelector('#profileEmailOtp').value = '';
  document.querySelector('#profilePhoneOtp').value = '';
  if (editing) {
    savedProfile = { name: profileName.value, email: profileEmail.value, phone: profilePhone.value };
  }
}

document.querySelector('#editProfileButton').addEventListener('click', () => setProfileEditing(true));
document.querySelector('#cancelProfileEdit').addEventListener('click', () => {
  if (savedProfile) {
    profileName.value = savedProfile.name;
    profileEmail.value = savedProfile.email;
    profilePhone.value = savedProfile.phone;
  }
  setProfileEditing(false);
});

document.querySelectorAll('[data-otp-kind]').forEach(button => button.addEventListener('click', () => {
  (async () => {
    const isEmail = button.dataset.otpKind === 'email';
    const input = isEmail ? profileEmail : profilePhone;
    if (!input.reportValidity()) return;
    button.disabled = true;
    try {
      const path = isEmail ? '/auth/profile/email-otp' : '/auth/profile/phone-otp';
      const key = isEmail ? 'email' : 'phone';
      await api(path, { method: 'POST', body: JSON.stringify({ [key]: input.value.trim() }), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` } });
      profileFeedback.textContent = `Đã gửi mã OTP tới ${isEmail ? 'email' : 'số điện thoại'} mới. Mã có hiệu lực 10 phút.`;
      profileFeedback.className = 'account-note profile-feedback-success';
    } catch (error) {
      profileFeedback.textContent = error.message;
      profileFeedback.className = 'account-note profile-feedback-error';
    } finally { button.disabled = false; profileFeedback.hidden = false; }
  })();
}));

profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!profileForm.reportValidity()) return;
  const payload = { name: profileName.value.trim(), email: profileEmail.value.trim(), phone: profilePhone.value.trim(), emailOtp: document.querySelector('#profileEmailOtp').value.trim(), phoneOtp: document.querySelector('#profilePhoneOtp').value.trim() };
  const submit = profileForm.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const user = await api('/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` }, body: JSON.stringify(payload) });
    document.querySelector('#welcomeTitle').textContent = `Xin chào, ${user.name}`;
    document.querySelector('#sidebarName').textContent = user.name;
    document.querySelector('#sidebarEmail').textContent = user.email;
    document.querySelector('#accountAvatar').textContent = user.name.trim().charAt(0).toUpperCase();
    document.querySelector('#headerAccountName').textContent = user.name;
    document.querySelector('#summaryName').textContent = user.name;
    document.querySelector('#summaryContact').textContent = user.phone || user.email;
    document.querySelector('#profileEmailOtp').value = '';
    document.querySelector('#profilePhoneOtp').value = '';
    savedProfile = { name: user.name, email: user.email, phone: user.phone || '' };
    profileFeedback.textContent = 'Đã lưu thông tin cá nhân.';
    profileFeedback.className = 'account-note profile-feedback-success';
    setProfileEditing(false);
    profileFeedback.hidden = false;
  } catch (error) {
    profileFeedback.textContent = error.message;
    profileFeedback.className = 'account-note profile-feedback-error';
    profileFeedback.hidden = false;
  } finally { submit.disabled = false; }
});

document.querySelector('#logoutButton').addEventListener('click', async () => {
  try { await fetch(`${API}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${getAuthToken()}` } }); } catch {}
  clearAuthToken(); location.replace('auth.html');
});

async function initialize() {
  if (isAdminSession()) { location.replace('admin.html'); return; }
  if (!getAuthToken()) { location.replace('auth.html?next=account'); return; }
  try {
    const [user, myOrders] = await Promise.all([api('/auth/me'), api('/orders/mine')]);
    googleAccount = Boolean(user.googleId || user.provider === 'google');
    const name = user.name || 'Thành viên TechZone';
    document.querySelector('#welcomeTitle').textContent = `Xin chào, ${name}`;
    document.querySelector('#sidebarName').textContent = name;
    document.querySelector('#sidebarEmail').textContent = user.email || '';
    document.querySelector('#accountAvatar').textContent = name.trim().charAt(0).toUpperCase() || 'T';
    document.querySelector('#headerAccountName').textContent = name;
    document.querySelector('#summaryName').textContent = name;
    document.querySelector('#summaryContact').textContent = user.phone || user.email || 'Chưa cập nhật thông tin liên hệ';
    document.querySelector('#orderCount').textContent = `${myOrders.length} đơn hàng`;
    document.querySelector('#profileName').value = user.name || '';
    document.querySelector('#profileEmail').value = user.email || '';
    document.querySelector('#profilePhone').value = user.phone || '';
    document.querySelector('#profilePhone').placeholder = user.phone ? '' : 'Chưa cập nhật';
    document.querySelector('#profileId').value = user.id || '—';
    orders = Array.isArray(myOrders) ? myOrders : [];
    renderOrders();
  } catch (error) {
    document.querySelectorAll('.account-loading').forEach(node => { node.textContent = error.message; });
  }
}

initialize();
