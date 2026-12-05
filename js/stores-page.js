import './cart.js';

const stores = [
  {name:'TechZone Nguyễn Huệ',district:'Quận 1',address:'120 Nguyễn Huệ, Phường Bến Nghé, Quận 1',hours:'08:00 – 22:00',phone:'1800 6868',tag:'Flagship'},
  {name:'TechZone Hai Bà Trưng',district:'Quận 3',address:'245 Hai Bà Trưng, Phường Võ Thị Sáu, Quận 3',hours:'08:30 – 21:30',phone:'1800 6868',tag:'Trải nghiệm'},
  {name:'TechZone Nguyễn Thị Thập',district:'Quận 7',address:'88 Nguyễn Thị Thập, Phường Tân Hưng, Quận 7',hours:'09:00 – 22:00',phone:'1800 6868',tag:'Mở cửa'},
  {name:'TechZone Thủ Đức',district:'Thành phố Thủ Đức',address:'35 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức',hours:'09:00 – 21:30',phone:'1800 6868',tag:'Mở cửa'},
  {name:'TechZone Cầu Giấy',district:'Hà Nội',address:'18 Trần Thái Tông, Phường Dịch Vọng, Cầu Giấy',hours:'08:30 – 21:30',phone:'1800 6868',tag:'Mở cửa'},
  {name:'TechZone Hải Châu',district:'Đà Nẵng',address:'56 Nguyễn Văn Linh, Phường Nam Dương, Hải Châu',hours:'09:00 – 21:00',phone:'1800 6868',tag:'Mở cửa'}
];
const list = document.querySelector('#storeList');
const districtFilter = document.querySelector('#districtFilter');
const search = document.querySelector('#storeSearch');

function renderStores() {
  const district = districtFilter.value;
  const query = search.value.trim().toLocaleLowerCase('vi');
  const matches = stores.filter(store => (district === 'all' || store.district === district) &&
    `${store.name} ${store.district} ${store.address}`.toLocaleLowerCase('vi').includes(query));
  document.querySelector('#storeCount').textContent = String(matches.length).padStart(2, '0');
  list.innerHTML = matches.length ? matches.map((store, index) => `<article class="store-card" tabindex="0" data-store="${store.name}">
    <div class="store-card-top"><span class="store-marker">⌖</span><span class="store-tag">${store.tag}</span></div>
    <h2>${store.name}</h2><small class="store-district">${store.district}</small>
    <p>⌖ ${store.address}</p><p>◷ ${store.hours} · Hôm nay</p><p>♧ ${store.phone}</p>
    <a href="https://maps.google.com/?q=${encodeURIComponent(store.address)}" target="_blank" rel="noreferrer">Chỉ đường <b>↗</b></a>
  </article>`).join('') : '<div class="store-empty">Không tìm thấy cửa hàng trong khu vực này. Thử đổi bộ lọc nhé.</div>';
  list.querySelectorAll('.store-card').forEach(card => card.addEventListener('click', () => {
    list.querySelector('.store-card.selected')?.classList.remove('selected');
    card.classList.add('selected');
  }));
}

districtFilter.addEventListener('change', renderStores);
search.addEventListener('input', renderStores);
document.querySelector('#locateButton').addEventListener('click', () => {
  if (!navigator.geolocation) return alert('Trình duyệt này chưa hỗ trợ định vị.');
  navigator.geolocation.getCurrentPosition(() => {
    districtFilter.value = 'Quận 1';
    renderStores();
    document.querySelector('#toast').textContent = 'Đã tìm khu vực gần bạn (demo: Quận 1).';
    document.querySelector('#toast').classList.add('show');
    setTimeout(() => document.querySelector('#toast').classList.remove('show'), 2400);
  }, () => alert('Chưa thể truy cập vị trí. Bạn có thể chọn khu vực trong danh sách.'));
});

renderStores();
