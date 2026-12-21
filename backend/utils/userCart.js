export function removePurchasedCartItems(db, userId, items) {
  if (!userId || !Array.isArray(db.userCarts?.[userId]) || !Array.isArray(items)) return;
  const purchased = new Map();
  for (const item of items) {
    if (typeof item?.productId === 'string' && Number.isSafeInteger(item.quantity) && item.quantity > 0) {
      purchased.set(item.productId, (purchased.get(item.productId) || 0) + item.quantity);
    }
  }
  db.userCarts[userId] = db.userCarts[userId].flatMap(item => {
    const remaining = item.quantity - (purchased.get(item.productId) || 0);
    return remaining > 0 ? [{ ...item, quantity: remaining }] : [];
  });
}
