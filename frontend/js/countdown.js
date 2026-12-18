(() => {
  const hoursNode = document.querySelector('[data-countdown-hours]');
  const minutesNode = document.querySelector('[data-countdown-minutes]');
  const secondsNode = document.querySelector('[data-countdown-seconds]');
  if (!hoursNode || !minutesNode || !secondsNode) return;

  const cycleMs = 6 * 60 * 60 * 1000;
  const storageKey = 'techzone-flash-sale-deadline';

  const saveDeadline = value => {
    try {
      window.localStorage.setItem(storageKey, String(value));
    } catch {
      // Timer vẫn chạy trong phiên hiện tại nếu trình duyệt chặn localStorage.
    }
  };

  const initialDeadline = () => {
    const now = Date.now();
    try {
      const saved = Number(window.localStorage.getItem(storageKey));
      if (Number.isFinite(saved) && saved > now) return saved;
    } catch {
      // Dùng thời hạn tạm trong bộ nhớ khi không thể đọc localStorage.
    }
    const next = now + cycleMs;
    saveDeadline(next);
    return next;
  };

  let deadline = initialDeadline();
  const format = value => String(value).padStart(2, '0');

  const update = () => {
    const now = Date.now();
    if (now >= deadline) {
      deadline = now + cycleMs;
      saveDeadline(deadline);
    }

    const remainingSeconds = Math.max(0, Math.ceil((deadline - now) / 1000));
    hoursNode.textContent = format(Math.floor(remainingSeconds / 3600));
    minutesNode.textContent = format(Math.floor((remainingSeconds % 3600) / 60));
    secondsNode.textContent = format(remainingSeconds % 60);
  };

  update();
  window.setInterval(update, 1000);
})();
