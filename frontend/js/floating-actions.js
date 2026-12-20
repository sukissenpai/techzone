const wrapper = document.createElement('div');
wrapper.className = 'floating-actions';
wrapper.innerHTML = `<button class="floating-action floating-top" id="backToTop" type="button" aria-label="Lên đầu trang" hidden><span>Lên đầu</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/><path d="M12 8v12"/></svg></button>`;
document.body.append(wrapper);

const contactStyles = document.createElement('link');
contactStyles.rel = 'stylesheet';
contactStyles.href = new URL('../css/contact-widget.css', import.meta.url);
document.head.append(contactStyles);
import('./contact-widget.js');
import('./account-data-sync.js');

const topButton = wrapper.querySelector('#backToTop');
const updateVisibility = () => { topButton.hidden = window.scrollY <= 160; };
window.addEventListener('scroll', updateVisibility, {passive:true});
updateVisibility();
topButton.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'}));
