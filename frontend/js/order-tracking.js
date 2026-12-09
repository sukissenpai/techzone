const tabs = document.querySelectorAll('[data-order-tab]');
const panels = document.querySelectorAll('[data-order-panel]');
const form = document.querySelector('#orderLookupForm');
const feedback = document.querySelector('#lookupFeedback');

tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(item => {
    const active = item === tab;
    item.classList.toggle('active', active);
    item.setAttribute('aria-selected', String(active));
  });
  panels.forEach(panel => { panel.hidden = panel.dataset.orderPanel !== tab.dataset.orderTab; });
}));

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  try {
    const code = String(data.get('orderCode')).trim();
    const phone = String(data.get('phone')).trim();
    const response = await fetch(`http://127.0.0.1:3000/api/orders/lookup?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể tra cứu đơn hàng.');
    const order = result.data;
    feedback.innerHTML = `<b>Đơn hàng ${order.id}</b>Trạng thái: ${order.status}<br />Tổng thanh toán: ${new Intl.NumberFormat('vi-VN').format(order.total)}đ<br />Người nhận: ${order.recipient.fullName}`;
  } catch (error) {
    feedback.innerHTML = `<b>Không tìm thấy đơn hàng</b>${error.message}`;
  }
  feedback.hidden = false;
});

form.addEventListener('input', () => { feedback.hidden = true; });
