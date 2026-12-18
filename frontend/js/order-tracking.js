import { getAuthToken } from './auth-session.js';

const API_BASE = 'http://127.0.0.1:3000/api';
const tabs = document.querySelectorAll('[data-order-tab]');
const panels = document.querySelectorAll('[data-order-panel]');
const form = document.querySelector('#orderLookupForm');
const feedback = document.querySelector('#lookupFeedback');
const orderHistory = document.querySelector('#orderHistory');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function money(value) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`;
}

function showPanel(name) {
  tabs.forEach(tab => {
    const active = tab.dataset.orderTab === name;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  panels.forEach(panel => { panel.hidden = panel.dataset.orderPanel !== name; });
  if (name === 'history') loadOrderHistory();
}

function orderDetails(order) {
  const items = (order.orderItems || []).map(item =>
    `<li>${escapeHtml(item.name)} × ${Number(item.quantity)} <b>${money(item.total)}</b></li>`
  ).join('');
  return `<b>Đơn hàng ${escapeHtml(order.id)}</b>
    <span>Trạng thái đơn: ${escapeHtml(order.status)}</span>
    <span>Thanh toán: ${escapeHtml(order.paymentStatus || 'Chưa cập nhật')} · ${escapeHtml(order.paymentMethod)}</span>
    <span>Tổng thanh toán: ${money(order.total)}</span>
    <span>Người nhận: ${escapeHtml(order.recipient?.fullName)}</span>
    ${items ? `<ul>${items}</ul>` : ''}`;
}

function showHistoryMessage(title, message, showLogin = false) {
  orderHistory.innerHTML = `<div class="history-placeholder">
    <span>▤</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>
    ${showLogin ? '<a class="primary-button" href="auth.html?next=order-tracking">Đăng nhập tài khoản <span>→</span></a>' : ''}
  </div>`;
}

async function loadOrderHistory() {
  const token = getAuthToken();
  if (!token) {
    showHistoryMessage('Đăng nhập để xem đơn hàng', 'Lịch sử mua hàng được gắn với tài khoản đã dùng khi đặt đơn.', true);
    return;
  }
  showHistoryMessage('Đang tải lịch sử đơn hàng', 'Vui lòng đợi trong giây lát.');
  try {
    const response = await fetch(`${API_BASE}/orders/mine`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể tải lịch sử đơn hàng.');
    if (!result.data.length) {
      showHistoryMessage('Chưa có đơn hàng', 'Các đơn bạn đặt sau khi đăng nhập sẽ xuất hiện tại đây.');
      return;
    }
    orderHistory.innerHTML = `<div class="order-history-list">${result.data.map(order =>
      `<article class="order-history-card">
        <div class="order-history-heading"><b>${escapeHtml(order.id)}</b><span>${escapeHtml(order.status)}</span></div>
        <small>${escapeHtml(new Date(order.date).toLocaleString('vi-VN'))}</small>
        <ul>${(order.orderItems || []).map(item => `<li>${escapeHtml(item.name)} × ${Number(item.quantity)} <b>${money(item.total)}</b></li>`).join('')}</ul>
        <div class="order-history-total"><span>${escapeHtml(order.paymentStatus || 'Chưa cập nhật')}</span><b>${money(order.total)}</b></div>
      </article>`
    ).join('')}</div>`;
  } catch (error) {
    showHistoryMessage('Không tải được lịch sử', error.message);
  }
}

tabs.forEach(tab => tab.addEventListener('click', () => showPanel(tab.dataset.orderTab)));

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  feedback.hidden = true;
  const data = new FormData(form);
  try {
    const code = String(data.get('orderCode')).trim();
    const phone = String(data.get('phone')).trim();
    const response = await fetch(`${API_BASE}/orders/lookup?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể tra cứu đơn hàng.');
    feedback.innerHTML = orderDetails(result.data);
  } catch (error) {
    feedback.innerHTML = `<b>Không tìm thấy đơn hàng</b><span>${escapeHtml(error.message)}</span>`;
  }
  feedback.hidden = false;
});

form.addEventListener('input', () => { feedback.hidden = true; });

const requestedTab = new URLSearchParams(location.search).get('tab');
if (requestedTab === 'history') showPanel('history');
