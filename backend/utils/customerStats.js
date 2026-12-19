function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
}

function isCountablePurchase(order) {
  return order.status !== 'Đã hủy'
    && order.paymentStatus !== 'refunded'
    && (order.paymentStatus === 'paid' || (!order.paymentStatus && order.status === 'Đã hoàn tất'));
}

export function refreshCustomerPurchaseStats(db) {
  const customers = db.customers || [];
  const stats = new Map(customers.map(customer => [customer, { orders: 0, spent: 0 }]));

  for (const order of db.orders || []) {
    if (!isCountablePurchase(order)) continue;
    const phone = normalizePhone(order.recipient?.phone);
    const email = String(order.recipient?.email || '').trim().toLowerCase();
    const customer = customers.find(item =>
      (phone && normalizePhone(item.phone) === phone)
      || (email && String(item.email || '').trim().toLowerCase() === email)
    );
    if (!customer) continue;

    const total = Number(order.total);
    if (!Number.isFinite(total) || total < 0) continue;
    const customerStats = stats.get(customer);
    customerStats.orders += 1;
    customerStats.spent += total;
  }

  for (const [customer, customerStats] of stats) {
    customer.orders = customerStats.orders;
    customer.spent = customerStats.spent;
  }
}
