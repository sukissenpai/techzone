import { products, money } from './catalog.js';
import { reviewSlots } from './reviews-data.js';

const platformClass = platform => platform === 'TikTok' ? 'platform-tiktok' : platform === 'Facebook Reels' ? 'platform-facebook' : 'platform-youtube';
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6z"/></svg>';

export function renderReviewCards(container, limit = reviewSlots.length) {
  if (!container) return;
  container.innerHTML = reviewSlots.slice(0,limit).map(slot => {
    const product = products.find(item => item.name === slot.productName);
    if (!product) return '';
    return `<button class="review-card" type="button" data-review-id="${slot.id}" aria-label="Phát video review ${product.name}">
      <span class="review-cover ${slot.theme}"><span class="review-channel"><b>TZ</b><span>${slot.creator}<small>${slot.platform}</small></span></span><span class="review-placeholder">${product.emoji}</span><span class="review-play">${playIcon}</span><span class="review-platform ${platformClass(slot.platform)}">${slot.platform}</span></span>
      <span class="review-product"><span class="review-product-icon">${product.emoji}</span><span><b>${product.name}</b><small>${money(product.price)} · Giá tham khảo</small></span><span class="review-open">↗</span></span>
    </button>`;
  }).join('');
}

function makeEmbedUrl(platform, videoUrl) {
  let url;
  try { url = new URL(videoUrl); } catch { return ''; }
  if (platform === 'YouTube Shorts' && /(youtube\.com|youtu\.be)$/.test(url.hostname.replace(/^www\./,''))) {
    const id = url.pathname.match(/\/shorts\/([^/?]+)/)?.[1] || (url.hostname.includes('youtu.be') ? url.pathname.slice(1).split('/')[0] : url.searchParams.get('v'));
    return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1` : '';
  }
  if (platform === 'TikTok' && url.hostname.endsWith('tiktok.com')) {
    const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
    return id ? `https://www.tiktok.com/player/v1/${id}?autoplay=1` : '';
  }
  if (platform === 'Facebook Reels' && (url.hostname.endsWith('facebook.com') || url.hostname.endsWith('fb.watch'))) {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(videoUrl)}&show_text=0&autoplay=1`;
  }
  return '';
}

export function initReviews(container, limit = reviewSlots.length) {
  if (!container) return;
  renderReviewCards(container,limit);
  const modal = document.querySelector('#reviewModal');
  if (!modal) return;
  const frame = modal.querySelector('iframe');
  const fallback = modal.querySelector('.review-modal-fallback');
  const title = modal.querySelector('.review-modal-title');
  const platformLabel = modal.querySelector('.review-modal-platform');
  const external = modal.querySelector('.review-external');
  const close = () => { modal.hidden=true; frame.src=''; document.body.classList.remove('modal-open'); };

  container.addEventListener('click',event => {
    const card=event.target.closest('[data-review-id]');
    if (!card) return;
    const slot=reviewSlots.find(item=>item.id===card.dataset.reviewId);
    const product=products.find(item=>item.name===slot?.productName);
    if (!slot || !product) return;
    title.textContent=product.name;
    platformLabel.textContent=slot.platform;
    const embed=slot.videoUrl ? makeEmbedUrl(slot.platform,slot.videoUrl) : '';
    fallback.hidden=Boolean(embed);
    frame.hidden=!embed;
    external.hidden=!slot.videoUrl;
    if (slot.videoUrl) { external.href=slot.videoUrl; }
    if (embed) frame.src=embed;
    modal.hidden=false;
    document.body.classList.add('modal-open');
  });
  modal.querySelectorAll('[data-close-review]').forEach(button=>button.addEventListener('click',close));
  modal.addEventListener('click',event=>{if(event.target===modal)close();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.hidden)close();});
}
