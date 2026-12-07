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

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  feedback.innerHTML = '<b>Chưa thể tra cứu đơn hàng</b>Trang này hiện mới có giao diện frontend. Hệ thống chưa kết nối dữ liệu đơn hàng nên không thể xác nhận trạng thái. Thông tin bạn vừa nhập không được lưu hoặc gửi đi.';
  feedback.hidden = false;
});

form.addEventListener('input', () => { feedback.hidden = true; });
