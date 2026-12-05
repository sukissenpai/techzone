const revealSelector = '.hero-layout,.service-strip,.category-section,.deal-section,.brand-banner,.best-section,.review-section,.news-section,.info-hero,.info-section,.info-steps,.info-step-grid,.info-cta,.info-help,.support-hero,.support-shortcuts,.support-columns,.listing-heading,.listing-layout,.stores-heading,.store-tools,.store-layout,.auth-layout,.cart-layout,.article-grid,.article-detail,.product-card,.category-card,.info-card,.article-card,.store-card,.review-card,.job-list article';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let observer;

if ('IntersectionObserver' in window && !reducedMotion) {
  observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    observer.unobserve(entry.target);
  }), {threshold:.06,rootMargin:'0px 0px -40px 0px'});
}

function prepareReveal(root) {
  const nodes = [];
  if (root instanceof Element && root.matches(revealSelector)) nodes.push(root);
  if (root.querySelectorAll) nodes.push(...root.querySelectorAll(revealSelector));
  nodes.forEach((node,index) => {
    if (node.dataset.motionReady) return;
    node.dataset.motionReady='true';
    node.classList.add('motion-reveal');
    node.style.setProperty('--reveal-delay',`${Math.min(index%5,4)*65}ms`);
    if (observer) observer.observe(node); else node.classList.add('is-visible');
  });
}

prepareReveal(document);
new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
  if (node instanceof Element) prepareReveal(node);
}))).observe(document.body,{childList:true,subtree:true});
