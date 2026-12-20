import { getAuthToken } from './auth-session.js';

const CHAT_KEY = 'techzone-chat-session-v1';
const root = document.createElement('div');
root.className = 'contact-widget';
root.innerHTML = `
  <button class="contact-widget-trigger" type="button" aria-label="Mở hỗ trợ TechZone" aria-expanded="false">☏</button>
  <section class="contact-widget-panel" aria-label="Hỗ trợ TechZone" hidden>
    <header class="contact-widget-head"><div><strong>TechZone hỗ trợ</strong><small>Chúng tôi sẵn sàng giúp bạn</small></div><button class="contact-widget-close" type="button" aria-label="Đóng">×</button></header>
    <div class="contact-widget-content">
      <div class="contact-widget-home">
        <p>Bạn muốn được hỗ trợ theo cách nào?</p>
        <div class="contact-widget-choices">
          <button class="contact-widget-choice" type="button" data-open-view="questions"><span class="contact-widget-choice-icon">?</span><span><b>Câu hỏi thường gặp & gửi nhân viên</b><small>Tra cứu nhanh hoặc để lại lời nhắn</small></span></button>
          <button class="contact-widget-choice" type="button" data-open-view="chat"><span class="contact-widget-choice-icon">✦</span><span><b>Chat với AI Gemini</b><small>Tư vấn sản phẩm và chính sách TechZone</small></span></button>
        </div>
      </div>
      <section class="contact-widget-view" data-widget-view="questions" hidden>
        <button class="contact-widget-back" type="button">← Tùy chọn hỗ trợ</button>
        <div class="contact-widget-faq">
          <details><summary>Làm sao xem trạng thái đơn hàng?</summary><p>Mở Tài khoản → Đơn hàng của tôi. Nếu cần hỗ trợ, gửi mã đơn và số điện thoại đặt hàng cho nhân viên.</p></details>
          <details><summary>Chính sách giao hàng tính thế nào?</summary><p>Phí và thời gian phụ thuộc địa chỉ, giá trị đơn và phương thức giao hàng. Xem <a href="shipping.html">chính sách giao hàng</a>.</p></details>
          <details><summary>Tôi cần chuẩn bị gì khi bảo hành?</summary><p>Chuẩn bị hóa đơn, serial/IMEI và mô tả tình trạng. Không gửi mật khẩu tài khoản cá nhân.</p></details>
          <details><summary>Đổi trả trong bao lâu?</summary><p>Điều kiện cụ thể cần được nhân viên xác nhận. Xem <a href="returns.html">chính sách đổi trả</a>.</p></details>
        </div>
        <form class="contact-widget-form" data-support-form>
          <b>Gửi câu hỏi cho nhân viên</b>
          <label>Họ tên<input name="name" required minlength="2" maxlength="100" autocomplete="name" /></label>
          <label>Email hoặc số điện thoại<input name="contact" required minlength="5" maxlength="254" autocomplete="email" /></label>
          <label>Chủ đề<select name="topic"><option>Đơn hàng và giao hàng</option><option>Sản phẩm và tư vấn</option><option>Bảo hành, đổi trả</option><option>Thanh toán</option><option>Khác</option></select></label>
          <label>Nội dung<textarea name="message" required minlength="10" maxlength="2000" rows="3"></textarea></label>
          <button class="contact-widget-submit" type="submit">Gửi yêu cầu</button>
          <p class="contact-widget-status" role="status" aria-live="polite"></p>
        </form>
      </section>
      <section class="contact-widget-view contact-widget-chat-view" data-widget-view="chat" hidden>
        <button class="contact-widget-back" type="button">← Tùy chọn hỗ trợ</button>
        <div class="contact-widget-messages" aria-live="polite"></div>
        <div class="contact-widget-suggestions">
          <button type="button">Điện thoại dưới 15 triệu</button>
          <button type="button">iPhone 17 256GB giá bao nhiêu?</button>
          <button type="button">Chính sách đổi trả</button>
        </div>
        <form class="contact-widget-chat-form">
          <textarea class="contact-widget-chat-input" name="message" rows="1" maxlength="500" placeholder="Hỏi về sản phẩm hoặc chính sách…" aria-label="Tin nhắn cho Gemini" required></textarea>
          <button class="contact-widget-chat-send" type="submit" aria-label="Gửi tin nhắn">➤</button>
        </form>
        <p class="contact-widget-note">Trả lời tự động bởi AI, có thể chưa chính xác. <a href="customer-service.html">Gửi câu hỏi cho nhân viên</a>.</p>
      </section>
    </div>
  </section>`;
document.body.append(root);

const trigger = root.querySelector('.contact-widget-trigger');
const panel = root.querySelector('.contact-widget-panel');
const home = root.querySelector('.contact-widget-home');
const messagesElement = root.querySelector('.contact-widget-messages');
let conversation = readConversation();
let sending = false;

function readConversation() {
  try {
    const value = JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]');
    return Array.isArray(value)
      ? value.filter(item => ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-20)
      : [];
  } catch {
    return [];
  }
}

function saveConversation() {
  conversation = conversation.slice(-20);
  sessionStorage.setItem(CHAT_KEY, JSON.stringify(conversation));
}

function appendMessage(role, content, extraClass = '') {
  const message = document.createElement('div');
  message.className = `contact-widget-message ${role}${extraClass ? ` ${extraClass}` : ''}`;
  message.textContent = content;
  messagesElement.append(message);
  messagesElement.scrollTop = messagesElement.scrollHeight;
  return message;
}

function renderConversation() {
  messagesElement.replaceChildren();
  appendMessage('assistant', 'Xin chào! Mình có thể giúp bạn tìm hiểu sản phẩm và chính sách của TechZone.');
  for (const message of conversation) appendMessage(message.role, message.content);
}

function openWidget(open) {
  panel.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
  if (open) trigger.focus({ preventScroll: true });
}

function showView(name) {
  home.hidden = true;
  root.querySelectorAll('[data-widget-view]').forEach(view => {
    view.hidden = view.dataset.widgetView !== name;
  });
  if (name === 'chat') {
    renderConversation();
    root.querySelector('.contact-widget-chat-input').focus();
  }
}

trigger.addEventListener('click', () => openWidget(panel.hidden));
root.querySelector('.contact-widget-close').addEventListener('click', () => openWidget(false));
root.querySelectorAll('[data-open-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.openView)));
root.querySelectorAll('.contact-widget-back').forEach(button => button.addEventListener('click', () => {
  root.querySelectorAll('[data-widget-view]').forEach(view => { view.hidden = true; });
  home.hidden = false;
}));

root.querySelector('[data-support-form]').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.contact-widget-status');
  button.disabled = true;
  status.textContent = 'Đang gửi yêu cầu…';
  const data = new FormData(form);
  try {
    const response = await fetch('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(data)),
      signal: AbortSignal.timeout(8000)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Chưa gửi được yêu cầu.');
    status.textContent = 'Đã ghi nhận yêu cầu. Nhân viên TechZone sẽ liên hệ theo thông tin bạn cung cấp.';
    form.reset();
  } catch (error) {
    status.textContent = error.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.';
  } finally {
    button.disabled = false;
  }
});

async function consumeChatStream(response, onText) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Gemini không trả về luồng trả lời.');
  const decoder = new TextDecoder();
  let buffer = '';
  let completed = false;

  function dispatch(block) {
    let eventName = 'message';
    const data = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
    }
    if (!data.length) return;
    let payload;
    try {
      payload = JSON.parse(data.join('\n'));
    } catch {
      throw new Error('Gemini trả về luồng dữ liệu không hợp lệ.');
    }
    if (eventName === 'error') throw new Error(payload.message || 'Luồng trả lời bị gián đoạn.');
    if (eventName === 'delta' && typeof payload.text === 'string') onText(payload.text);
    if (eventName === 'done') completed = true;
  }

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary;
    while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
      dispatch(buffer.slice(0, boundary.index));
      buffer = buffer.slice(boundary.index + boundary[0].length);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) dispatch(buffer);
  if (!completed) throw new Error('Luồng trả lời kết thúc trước khi hoàn tất.');
}

async function sendMessage(value) {
  const content = value.trim();
  if (!content || sending) return;
  conversation.push({ role: 'user', content });
  appendMessage('user', content);
  saveConversation();
  const typing = appendMessage('assistant', 'Gemini đang trả lời…', 'typing');
  const form = root.querySelector('.contact-widget-chat-form');
  const input = form.elements.message;
  const button = form.querySelector('button[type="submit"]');
  sending = true;
  input.disabled = true;
  button.disabled = true;
  let answer = '';
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: conversation.slice(-8).map(message => ({
          ...message,
          content: message.role === 'assistant' ? message.content.slice(0, 1200) : message.content
        }))
      }),
      signal: AbortSignal.timeout(40000)
    });
    if (!response.ok) {
      let result = {};
      try { result = await response.json(); } catch {}
      throw new Error(result.error?.message || 'Chưa kết nối được Gemini.');
    }
    await consumeChatStream(response, text => {
      answer += text;
      typing.classList.remove('typing');
      typing.textContent = answer;
      messagesElement.scrollTop = messagesElement.scrollHeight;
    });
    if (!answer.trim()) throw new Error('Gemini chưa tạo được câu trả lời.');
    conversation.push({ role: 'assistant', content: answer });
    saveConversation();
  } catch (error) {
    if (answer) {
      typing.classList.remove('typing');
      conversation.push({ role: 'assistant', content: answer });
      saveConversation();
    } else {
      typing.remove();
    }
    const friendly = error.name === 'TimeoutError'
      ? 'Gemini phản hồi chậm. Vui lòng thử lại hoặc gửi câu hỏi cho nhân viên.'
      : error.message || 'Chưa kết nối được Gemini. Vui lòng gửi câu hỏi cho nhân viên.';
    appendMessage('assistant', friendly);
  } finally {
    sending = false;
    input.disabled = false;
    button.disabled = false;
    input.focus();
  }
}

root.querySelector('.contact-widget-chat-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = event.currentTarget.elements.message;
  const content = input.value;
  input.value = '';
  sendMessage(content);
});
root.querySelector('.contact-widget-chat-input').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    root.querySelector('.contact-widget-chat-form').requestSubmit();
  }
});
root.querySelectorAll('.contact-widget-suggestions button').forEach(button => button.addEventListener('click', () => {
  sendMessage(button.textContent);
}));

window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) openWidget(false);
});

window.addEventListener('techzone:auth-change', () => {
  if (!getAuthToken()) {
    conversation = [];
    sessionStorage.removeItem(CHAT_KEY);
    renderConversation();
  }
});

if (getAuthToken()) {
  const userName = localStorage.getItem('techzone-auth-user-name') || sessionStorage.getItem('techzone-auth-user-name') || '';
  const nameInput = root.querySelector('[data-support-form] [name="name"]');
  if (nameInput && userName) nameInput.value = userName;
}
