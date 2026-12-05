const slides = [
  {src:'assets/banners/apple-sale.png',alt:'Banner Apple sale off, giảm giá đến 50%',href:'products.html?category=Khuyến%20mãi',background:'#142d9c'},
  {src:'assets/banners/honor-pad-x9b-max-sale.png',alt:'Banner HONOR Pad X9b Max sale off',href:'products.html?category=Điện%20thoại%2C%20Tablet',background:'#f0d9ff'}
];
const banner = document.querySelector('#heroBanner');
const image = document.querySelector('#heroImage');
const imageLink = document.querySelector('#heroImageLink');
const dots = document.querySelector('#heroDots');
let current = 0;
let timer;

function showSlide(index) {
  current = (index + slides.length) % slides.length;
  const slide = slides[current];
  banner.classList.add('is-switching');
  image.src = slide.src;
  image.alt = slide.alt;
  imageLink.href = slide.href;
  banner.style.backgroundColor = slide.background;
  image.onload = () => banner.classList.remove('is-switching');
  window.setTimeout(() => banner.classList.remove('is-switching'),320);
  dots.querySelectorAll('button').forEach((dot, dotIndex) => {
    dot.classList.toggle('active', dotIndex === current);
    dot.setAttribute('aria-current', dotIndex === current ? 'true' : 'false');
  });
}

slides.forEach((_, index) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-label', `Hiện banner ${index + 1}`);
  dot.addEventListener('click', () => { showSlide(index); restart(); });
  dots.append(dot);
});

function restart() {
  clearInterval(timer);
  timer = setInterval(() => showSlide(current + 1), 6500);
}

document.querySelector('#heroPrev').addEventListener('click', () => { showSlide(current - 1); restart(); });
document.querySelector('#heroNext').addEventListener('click', () => { showSlide(current + 1); restart(); });
banner.addEventListener('mouseenter', () => clearInterval(timer));
banner.addEventListener('mouseleave', restart);
showSlide(0);
restart();
