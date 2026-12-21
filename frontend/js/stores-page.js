import './cart.js';

const stores = [
  {name:'TechZone Nguyễn Huệ',district:'Quận 1',address:'120 Nguyễn Huệ, Phường Bến Nghé, Quận 1',hours:'08:00 – 22:00',phone:'1800 6868',tag:'Flagship',latitude:10.7742,longitude:106.7041},
  {name:'TechZone Hai Bà Trưng',district:'Quận 3',address:'245 Hai Bà Trưng, Phường Võ Thị Sáu, Quận 3',hours:'08:30 – 21:30',phone:'1800 6868',tag:'Trải nghiệm',latitude:10.7821,longitude:106.6953},
  {name:'TechZone Nguyễn Thị Thập',district:'Quận 7',address:'88 Nguyễn Thị Thập, Phường Tân Hưng, Quận 7',hours:'09:00 – 22:00',phone:'1800 6868',tag:'Mở cửa',latitude:10.7382,longitude:106.7211},
  {name:'TechZone Thủ Đức',district:'Thành phố Thủ Đức',address:'35 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức',hours:'09:00 – 21:30',phone:'1800 6868',tag:'Mở cửa',latitude:10.8504,longitude:106.7721},
  {name:'TechZone Cầu Giấy',district:'Hà Nội',address:'18 Trần Thái Tông, Phường Dịch Vọng, Cầu Giấy',hours:'08:30 – 21:30',phone:'1800 6868',tag:'Mở cửa',latitude:21.0362,longitude:105.7898},
  {name:'TechZone Hải Châu',district:'Đà Nẵng',address:'56 Nguyễn Văn Linh, Phường Nam Dương, Hải Châu',hours:'09:00 – 21:00',phone:'1800 6868',tag:'Mở cửa',latitude:16.0614,longitude:108.2208}
];
const list = document.querySelector('#storeList');
const districtFilter = document.querySelector('#districtFilter');
const search = document.querySelector('#storeSearch');
const locateButton = document.querySelector('#locateButton');
const toast = document.querySelector('#toast');
let userLocation = null;
const mapCaptionTitle = document.querySelector('#mapCaptionTitle');
const mapCaptionText = document.querySelector('#mapCaptionText');
const storeMap = window.L?.map('storeMap', { zoomControl: false }).setView([10.78, 106.70], 11) || null;
const storeMarkers = new Map();
let userMarker = null;
let fallbackMapFrame = null;

function updateFallbackMap(points, markerPoint) {
  if (!fallbackMapFrame || !points.length) return;
  const latitudes = points.map(point => point.latitude);
  const longitudes = points.map(point => point.longitude);
  const span = Math.max(Math.max(...latitudes) - Math.min(...latitudes), Math.max(...longitudes) - Math.min(...longitudes), 0.012);
  const padding = span * 0.22;
  const west = Math.min(...longitudes) - padding;
  const south = Math.min(...latitudes) - padding;
  const east = Math.max(...longitudes) + padding;
  const north = Math.max(...latitudes) + padding;
  fallbackMapFrame.src = `https://www.openstreetmap.org/export/embed.html?bbox=${west},${south},${east},${north}&layer=mapnik&marker=${markerPoint.latitude},${markerPoint.longitude}`;
}

if (storeMap) {
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
  }).addTo(storeMap);
  const storeIcon = window.L.divIcon({
    className: 'store-leaflet-marker',
    html: '<span class="store-leaflet-marker-inner"><span>T</span></span>',
    iconSize: [34, 40],
    iconAnchor: [17, 38]
  });
  stores.forEach(store => {
    const marker = window.L.marker([store.latitude, store.longitude], { title: store.name, icon: storeIcon })
      .addTo(storeMap)
      .bindPopup(`<strong>${store.name}</strong><br>${store.address}<br><a href="https://www.google.com/maps/dir/?api=1${userLocation ? `&origin=${userLocation.latitude},${userLocation.longitude}` : ''}&destination=${encodeURIComponent(store.address)}" target="_blank" rel="noreferrer">Chỉ đường ↗</a>`);
    storeMarkers.set(store.name, marker);
  });
} else {
  document.querySelector('.map-panel').classList.add('is-embed-map');
  fallbackMapFrame = document.createElement('iframe');
  fallbackMapFrame.className = 'store-osm-embed';
  fallbackMapFrame.title = 'Bản đồ OpenStreetMap và vị trí cửa hàng TechZone';
  fallbackMapFrame.loading = 'eager';
  document.querySelector('#storeMap').replaceChildren(fallbackMapFrame);
  const cityStores = stores.filter(store => store.district !== 'Hà Nội' && store.district !== 'Đà Nẵng');
  updateFallbackMap(cityStores, cityStores[0]);
}

document.querySelector('#mapZoomIn').addEventListener('click', () => storeMap?.zoomIn());
document.querySelector('#mapZoomOut').addEventListener('click', () => storeMap?.zoomOut());

function distanceKm(from, to) {
  const radians = degrees => degrees * Math.PI / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const latitude1 = radians(from.latitude);
  const latitude2 = radians(to.latitude);
  const value = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function renderStores() {
  const district = districtFilter.value;
  const query = search.value.trim().toLocaleLowerCase('vi');
  const matches = stores.filter(store => (district === 'all' || store.district === district) &&
    `${store.name} ${store.district} ${store.address}`.toLocaleLowerCase('vi').includes(query));
  if (userLocation) matches.sort((a, b) => distanceKm(userLocation, a) - distanceKm(userLocation, b));
  document.querySelector('#storeCount').textContent = String(matches.length).padStart(2, '0');
  list.innerHTML = matches.length ? matches.map((store, index) => `<article class="store-card" tabindex="0" data-store="${store.name}">
    <div class="store-card-top"><span class="store-marker">⌖</span><span class="store-tag">${store.tag}</span></div>
    <h2>${store.name}</h2><small class="store-district">${store.district}</small>
    ${userLocation ? `<small class="store-distance">Cách bạn khoảng ${distanceKm(userLocation, store).toFixed(1)} km${index === 0 ? ' · Gần nhất' : ''}</small>` : ''}
    <p>⌖ ${store.address}</p><p>◷ ${store.hours} · Hôm nay</p><p>♧ ${store.phone}</p>
    <a href="https://www.google.com/maps/dir/?api=1${userLocation ? `&origin=${userLocation.latitude},${userLocation.longitude}` : ''}&destination=${encodeURIComponent(store.address)}" target="_blank" rel="noreferrer">Chỉ đường <b>↗</b></a>
  </article>`).join('') : '<div class="store-empty">Không tìm thấy cửa hàng trong khu vực này. Thử đổi bộ lọc nhé.</div>';
  list.querySelectorAll('.store-card').forEach(card => card.addEventListener('click', () => {
    list.querySelector('.store-card.selected')?.classList.remove('selected');
    card.classList.add('selected');
    const store = stores.find(item => item.name === card.dataset.store);
    const marker = storeMarkers.get(card.dataset.store);
    if (store && marker && storeMap) {
      mapCaptionTitle.textContent = store.name;
      mapCaptionText.textContent = store.address;
      storeMap.flyTo([store.latitude, store.longitude], Math.max(storeMap.getZoom(), 14));
      marker.openPopup();
    } else if (store && fallbackMapFrame) {
      updateFallbackMap([store], store);
      mapCaptionTitle.textContent = store.name;
      mapCaptionText.textContent = store.address;
    }
  }));
}

districtFilter.addEventListener('change', renderStores);
search.addEventListener('input', renderStores);
locateButton.addEventListener('click', () => {
  if (!navigator.geolocation) return showToast('Trình duyệt này chưa hỗ trợ định vị.');
  if (!window.isSecureContext) return showToast('Định vị cần HTTPS hoặc localhost. Hãy mở trang từ backend trên localhost.');
  locateButton.disabled = true;
  locateButton.textContent = 'Đang xác định vị trí…';
  navigator.geolocation.getCurrentPosition(position => {
    userLocation = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    districtFilter.value = 'all';
    search.value = '';
    renderStores();
    list.querySelector('.store-card')?.classList.add('selected');
    const nearestStore = stores.slice().sort((a, b) => distanceKm(userLocation, a) - distanceKm(userLocation, b))[0];
    if (storeMap) {
      stores.forEach(store => {
        const marker = storeMarkers.get(store.name);
        marker?.setPopupContent(`<strong>${store.name}</strong><br>${store.address}<br><a href="https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${encodeURIComponent(store.address)}" target="_blank" rel="noreferrer">Chỉ đường ↗</a>`);
      });
      if (!userMarker) {
        userMarker = window.L.circleMarker([userLocation.latitude, userLocation.longitude], {
          radius: 8,
          color: '#fff',
          weight: 3,
          fillColor: '#178fc2',
          fillOpacity: 1
        }).addTo(storeMap);
      } else userMarker.setLatLng([userLocation.latitude, userLocation.longitude]);
      userMarker.bindPopup('Vị trí hiện tại của bạn');
      storeMap.fitBounds([
        [userLocation.latitude, userLocation.longitude],
        [nearestStore.latitude, nearestStore.longitude]
      ], { padding: [42, 42], maxZoom: 13 });
    } else {
      updateFallbackMap([userLocation, nearestStore], userLocation);
    }
    mapCaptionTitle.textContent = nearestStore.name;
    mapCaptionText.textContent = `Cửa hàng gần nhất · ${distanceKm(userLocation, nearestStore).toFixed(1)} km`;
    locateButton.textContent = '✓ Đã dùng vị trí hiện tại';
    showToast(`Đã xác định vị trí. Cửa hàng gần nhất: ${nearestStore.name}.`);
    locateButton.disabled = false;
  }, error => {
    const message = error.code === error.PERMISSION_DENIED
      ? 'Bạn chưa cấp quyền vị trí. Hãy cho phép Location trong cài đặt trình duyệt rồi thử lại.'
      : error.code === error.TIMEOUT
        ? 'Không lấy được vị trí kịp thời. Hãy thử lại.'
        : 'Thiết bị chưa xác định được vị trí. Hãy bật dịch vụ vị trí rồi thử lại.';
    showToast(message);
    locateButton.textContent = '⌖ Dùng vị trí của tôi';
    locateButton.disabled = false;
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
});

renderStores();
