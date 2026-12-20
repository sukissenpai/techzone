const phoneTablet = [
  ['iPhone 17 256GB','Điện thoại','📱',28990000],['iPhone 17 Pro 256GB','Điện thoại','📱',34990000],['Samsung Galaxy S26 256GB','Điện thoại','📱',23990000],['Samsung Galaxy Z Fold7 256GB','Điện thoại','📱',50990000],['Xiaomi 15T 256GB','Điện thoại','📱',14990000],['Xiaomi Pad 8 128GB','Tablet','▯',11290000]
];
const laptops = [
  ['MacBook Neo','Laptop','💻',19490000],['MacBook Air 13-inch M5','Laptop','💻',35999000],['MacBook Pro 14-inch','Laptop','💻',54999000],['ASUS Zenbook 14 OLED UM3406','Laptop','💻',27990000],['ASUS Vivobook S16 S3607','Laptop','💻',23990000],['ASUS ROG Strix SCAR 18 (2026)','Laptop','💻',89990000]
];
const audio = [
  ['Samsung Galaxy Buds4 Pro','Âm thanh','🎧',5990000],['Samsung Galaxy Buds4','Âm thanh','🎧',3990000],['Samsung Galaxy Buds3 FE','Âm thanh','🎧',2490000],['Sony WH-1000XM5','Âm thanh','🎧',6990000],['Sony WF-1000XM5','Âm thanh','🎧',5990000],['Apple AirPods Pro 3','Âm thanh','🎧',6990000]
];
const watchesCameras = [
  ['Apple Watch Series 12','Đồng hồ','⌚',11499000],['Apple Watch SE 3','Đồng hồ','⌚',6990000],['Apple Watch Ultra 4','Đồng hồ','⌚',21000000],['Samsung Galaxy Watch8','Đồng hồ','⌚',8990000],['Xiaomi Watch S4','Đồng hồ','⌚',3990000],['Canon EOS R50','Camera','📷',18990000]
];
const home = [
  ['Xiaomi Robot Vacuum 6','Gia dụng','◉',15990000],['Xiaomi Robot Vacuum H50 Pro','Gia dụng','◉',10990000],['Mijia Smart Air Purifier 6','Gia dụng','♨',5990000],['Xiaomi Smart Air Fryer 6.5L','Gia dụng','♨',2490000],['Mijia Front Load Washer Dryer 10.5kg','Gia dụng','▤',18990000],['Mijia Refrigerator Cross Door 510L','Gia dụng','▯',19990000]
];
const accessories = [
  ['Apple MagSafe Charger','Phụ kiện','🔌',1290000],['Apple AirTag (4-pack)','Phụ kiện','◉',2490000],['Apple Pencil Pro','Phụ kiện','✎',3290000],['Samsung 45W Power Adapter','Phụ kiện','🔌',990000],['Xiaomi Power Bank 20000mAh 33W','Phụ kiện','🔋',890000],['Logitech MX Master 3S','Phụ kiện','🖱',2490000]
];
const pcs = [
  ['Mac mini M4','PC, màn hình','▣',16999000],['Mac Studio M4 Max','PC, màn hình','▣',59999000],['ASUS ROG Strix G16CH','PC, màn hình','🖥',38990000],['ASUS ProArt Display 6K PA32QCV','PC, màn hình','🖥',45990000],['ASUS TUF Gaming VG279QE5A','PC, màn hình','🖥',5990000],['ASUS ZenScreen MB166C','PC, màn hình','▱',3990000]
];
const tv = [
  ['Xiaomi TV A Pro 32 2026','Tivi','📺',4190000],['Xiaomi TV S Mini LED 65 2026','Tivi','📺',16990000],['Xiaomi Smart Display S Mini LED 85 2026','Tivi','📺',35990000],['Samsung OLED S95H 65-inch','Tivi','📺',59990000],['Samsung Neo QLED QN80H 65-inch','Tivi','📺',32990000],['Samsung The Frame 65-inch','Tivi','📺',29990000]
];
const used = [
  ['iPhone 15 128GB · Hàng cũ','Điện thoại','📱',11990000],['Samsung Galaxy S24 256GB · Hàng cũ','Điện thoại','📱',15990000],['iPad Air 5 64GB · Hàng cũ','Tablet','▯',9990000],['MacBook Air M2 13-inch · Hàng cũ','Laptop','💻',16990000],['Sony WH-1000XM4 · Hàng cũ','Âm thanh','🎧',4990000],['Apple Watch Series 9 GPS 45mm · Hàng cũ','Đồng hồ','⌚',5990000]
];

const groups = [
  ['Điện thoại, Tablet', phoneTablet], ['Laptop', laptops], ['Âm thanh, tai nghe', audio],
  ['Đồng hồ, camera', watchesCameras], ['Gia dụng, làm đẹp', home], ['Phụ kiện', accessories],
  ['PC, màn hình', pcs], ['Tivi, điện máy', tv], ['Hàng cũ', used]
];

export const categories = [
  {name:'Điện thoại, Tablet',icon:'▣'}, {name:'Laptop',icon:'▱'}, {name:'Âm thanh, tai nghe',icon:'♫'},
  {name:'Đồng hồ, camera',icon:'◷'}, {name:'Gia dụng, làm đẹp',icon:'⌂'}, {name:'Phụ kiện',icon:'⌁'},
  {name:'PC, màn hình',icon:'▤'}, {name:'Tivi, điện máy',icon:'▣'}, {name:'Thu cũ đổi mới',icon:'♻'}, {name:'Hàng cũ',icon:'▣'}, {name:'Khuyến mãi',icon:'％'}
];

function makeProduct([name,type,emoji,price], group) {
  const slug = name.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const isUsed = group === 'Hàng cũ';
  return {id:slug,name,type,category:group,categories:[group],desc:isUsed?'Đã qua sử dụng · Tình trạng theo từng máy':'Sản phẩm chính hãng · Bảo hành theo nhà sản xuất',price,old:Math.round(price*1.08/10000)*10000,off:'Ưu đãi',emoji,color:'#f2edfa',badge:isUsed?'Hàng cũ':'Ưu đãi tốt'};
}

export const products = groups.flatMap(([group,items]) => items.map(item => makeProduct(item,group)));
// Các mục dịch vụ dùng sản phẩm thật đang bán trong danh mục tương ứng.
const tradeInModels = ['iPhone 17 256GB','iPhone 17 Pro 256GB','Samsung Galaxy S26 256GB','Samsung Galaxy Z Fold7 256GB','Xiaomi 15T 256GB','MacBook Neo'];
const promotionModels = ['iPhone 17 256GB','iPhone 17 Pro 256GB','MacBook Neo','Samsung Galaxy Buds4 Pro','Apple MagSafe Charger','Apple Pencil Pro'];
for (const product of products) {
  if (tradeInModels.includes(product.name)) { product.categories.push('Thu cũ đổi mới'); product.badge='Trợ giá thu cũ'; }
  if (promotionModels.includes(product.name)) { product.categories.push('Khuyến mãi'); product.badge='Khuyến mãi'; }
}

export let catalogError = null;
if (typeof window !== 'undefined') {
  try {
    const items = [];
    let page = 1;
    let totalPages = 1;
    do {
      const response = await fetch(`/api/products?page=${page}&limit=100`, { signal: AbortSignal.timeout(5000) });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.data?.items)) {
        throw new Error(result.error?.message || 'Không thể tải danh sách sản phẩm.');
      }
      items.push(...result.data.items);
      totalPages = result.data.pagination.totalPages;
      page += 1;
    } while (page <= totalPages);
    products.splice(0, products.length, ...items);
    const categoryResponse = await fetch('/api/categories', { signal: AbortSignal.timeout(5000) });
    const categoryResult = await categoryResponse.json();
    if (!categoryResponse.ok || !Array.isArray(categoryResult.data)) {
      throw new Error(categoryResult.error?.message || 'Không thể tải danh sách danh mục.');
    }
    categories.splice(0, categories.length, ...categoryResult.data);
    const categoryNames = new Set(categories.map(category => category.name));
    for (const product of products) {
      for (const name of [product.category, ...(product.categories || [])]) {
        if (name && !categoryNames.has(name)) {
          categories.push({ name, icon: '▣' });
          categoryNames.add(name);
        }
      }
    }
  } catch (error) {
    products.length = 0;
    catalogError = error;
  }
}

export const money = value => new Intl.NumberFormat('vi-VN').format(value) + 'đ';

export function productCard(product, index=0) {
  const outOfStock = Number.isFinite(Number(product.stock)) && Number(product.stock) <= 0;
  return `<article class="product-card" data-type="${product.type}">
    <div class="product-visual" style="background:linear-gradient(145deg,#fff,${product.color})"><a class="product-detail-link" href="product-detail.html?id=${encodeURIComponent(product.id)}" aria-label="Xem chi tiết ${product.name}"><span class="emoji-product">${product.emoji}</span></a><span class="badge">${product.badge}</span><button class="wish-toggle" type="button" data-wishlist="${product.id}" aria-label="Thêm ${product.name} vào yêu thích" aria-pressed="false">♡</button></div>
    <a class="product-name product-title-link" href="product-detail.html?id=${encodeURIComponent(product.id)}">${product.name}</a>
    <div class="product-desc">${product.desc}</div>
    <div class="product-rating-stars" aria-label="Chưa có đánh giá">☆☆☆☆☆</div>
    <div class="price-line"><span class="price">${money(product.price)}</span></div>
    <div><span class="old-price">${money(product.old)}</span> <span class="discount">${product.off}</span></div>
    <div class="product-card-actions"><button class="compare-toggle" type="button" data-compare="${product.id}" aria-pressed="false">⇄ So sánh</button><button class="buy-btn" data-product="${product.name}" ${outOfStock?'disabled':''}>${outOfStock?'Hết hàng':'Thêm vào giỏ hàng'}</button></div>
  </article>`;
}

export function renderProducts(filter = 'Tất cả', query = '') {
  if (catalogError) {
    const message = '<p class="empty-state">Không tải được sản phẩm từ cửa hàng. Vui lòng kiểm tra kết nối API rồi tải lại trang.</p>';
    const deals = document.querySelector('#dealProducts');
    const best = document.querySelector('#bestProducts');
    if (deals) deals.innerHTML = message;
    if (best) best.innerHTML = message;
    return;
  }
  const filtered = products.filter(product => (filter === 'Tất cả' || product.type === filter) &&
    (!query || `${product.name} ${product.category} ${product.type} ${product.desc}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))));
  const featured = filter === 'Tất cả' && !query
    ? products.filter((product,index,array) => array.findIndex(item => item.category === product.category) === index).slice(0,5)
    : filtered.slice(0,5);
  const markup = featured.map(productCard).join('') || '<p class="empty-state">Chưa tìm thấy sản phẩm phù hợp.</p>';
  const deals = document.querySelector('#dealProducts');
  const best = document.querySelector('#bestProducts');
  if (deals) deals.innerHTML = markup;
  if (best) best.innerHTML = markup;
  document.dispatchEvent(new CustomEvent('techzone:products-rendered'));
}
