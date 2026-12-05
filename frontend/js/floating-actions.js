const wrapper = document.createElement('div');
wrapper.className = 'floating-actions';
wrapper.innerHTML = `<button class="floating-action floating-top" id="backToTop" type="button" aria-label="Lên đầu trang" hidden><span>Lên đầu</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/><path d="M12 8v12"/></svg></button><a class="floating-action floating-contact" href="customer-service.html"><span>Liên hệ</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><path d="M4 13h3v6H6a2 2 0 0 1-2-2zM20 13h-3v6h1a2 2 0 0 0 2-2z"/><path d="M17 19a5 5 0 0 1-5 3h-1"/></svg></a>`;
document.body.append(wrapper);

const topButton = wrapper.querySelector('#backToTop');
const updateVisibility = () => { topButton.hidden = window.scrollY <= 160; };
window.addEventListener('scroll', updateVisibility, {passive:true});
updateVisibility();
topButton.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'}));
