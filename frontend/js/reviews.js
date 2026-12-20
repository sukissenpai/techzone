import { products, money } from './catalog.js';
import { reviewSlots } from './reviews-data.js';

const platformClass = platform => platform === 'TikTok' ? 'platform-tiktok' : platform === 'Facebook Reels' ? 'platform-facebook' : 'platform-youtube';
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6z"/></svg>';

function thumbnailUrl(platform, videoUrl) {
  try {
    const url = new URL(videoUrl);
    if (platform === 'YouTube Shorts') {
      const id = url.pathname.match(/\/shorts\/([^/?]+)/)?.[1];
      return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/maxresdefault.jpg` : '';
    }
  } catch {}
  return '';
}

export function renderReviewCards(container, limit = reviewSlots.length) {
  if (!container) return;
  const selectedPlatform = container.dataset.platform || 'all';
  const visibleSlots = reviewSlots.filter(slot => selectedPlatform === 'all' || slot.platform === selectedPlatform).slice(0, limit);
  container.innerHTML = visibleSlots.map(slot => {
    const product = products.find(item => item.name === slot.productName);
    if (!product) return '';
    return `<article class="review-card" data-review-id="${slot.id}">
      <span class="review-cover ${slot.theme}" data-platform="${slot.platform}">${thumbnailUrl(slot.platform, slot.videoUrl) ? `<img class="review-thumbnail" src="${thumbnailUrl(slot.platform, slot.videoUrl)}" alt="Cảnh trong video review ${product.name}" loading="lazy" />` : `<span class="review-placeholder">${product.emoji}</span>`}<span class="review-channel"><b>TZ</b><span>${slot.creator}<small>${slot.platform}</small></span></span>${slot.platform === 'TikTok' ? '' : `<button class="review-play" type="button" aria-label="Phát video review ${product.name}">${playIcon}</button>`}<span class="review-platform ${platformClass(slot.platform)}">${slot.platform}</span></span>
      <span class="review-product"><span class="review-product-icon">${product.emoji}</span><span><b>${product.name}</b><small>${money(product.price)} · Giá tham khảo</small></span><span class="review-open">↗</span></span>
    </article>`;
  }).join('');
  container.querySelectorAll('.review-card[data-review-id]').forEach(card => {
    const slot = reviewSlots.find(item => item.id === card.dataset.reviewId);
    if (slot?.platform !== 'TikTok' || !slot.videoUrl) return;
    const videoId = slot.videoUrl.match(/\/video\/(\d+)/)?.[1];
    if (!videoId) return;
    fetch(`/api/reviews/tiktok/${videoId}/thumbnail`)
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const cover = card.querySelector('.review-cover');
        if (!data?.data?.thumbnailUrl || !cover || cover.querySelector('iframe')) return;
        const image = document.createElement('img');
        image.className = 'review-thumbnail';
        image.src = data.data.thumbnailUrl.replace(/\/\d+x\d+[^/]*$/, '/720x1280/');
        image.alt = `Cảnh trong video review ${slot.productName}`;
        image.loading = 'lazy';
        cover.querySelector('.review-placeholder')?.remove();
        cover.prepend(image);
      }).catch(() => {});
  });
}

function makeEmbedUrl(platform, videoUrl) {
  let url;
  try { url = new URL(videoUrl); } catch { return ''; }
  if (platform === 'YouTube Shorts' && /(youtube\.com|youtu\.be)$/.test(url.hostname.replace(/^www\./,''))) {
    const id = url.pathname.match(/\/shorts\/([^/?]+)/)?.[1] || (url.hostname.includes('youtu.be') ? url.pathname.slice(1).split('/')[0] : url.searchParams.get('v'));
    return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&vq=hd1080` : '';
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
  const filterBar = document.querySelector('#reviewPlatformFilters');

  filterBar?.addEventListener('click', event => {
    const button = event.target.closest('[data-review-platform]');
    if (!button) return;
    filterBar.querySelectorAll('button').forEach(item => item.classList.toggle('active', item === button));
    container.dataset.platform = button.dataset.reviewPlatform;
    renderReviewCards(container);
  });

  container.addEventListener('click',event => {
    const card=event.target.closest('[data-review-id]');
    if (!card) return;
    const slot=reviewSlots.find(item=>item.id===card.dataset.reviewId);
    const product=products.find(item=>item.name===slot?.productName);
    if (!slot || !product) return;
    if (slot.platform !== 'TikTok' && !event.target.closest('.review-play')) return;
    const embed=slot.videoUrl ? makeEmbedUrl(slot.platform,slot.videoUrl) : '';
    if (!embed || card.querySelector('iframe')) return;
    const frame=document.createElement('iframe');
    frame.title=`Video review ${product.name}`;
    frame.allow='autoplay; encrypted-media; picture-in-picture; web-share';
    frame.allowFullscreen=true;
    frame.src=embed;
    card.querySelector('.review-cover').replaceChildren(frame);
  });
}
