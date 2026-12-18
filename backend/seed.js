import { loadEnv } from './utils/env.js';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { categories, products } from '../frontend/js/catalog.js';
import { hashPassword } from './utils/auth.js';
import { initializeDb, usesPostgres, writeDb } from './utils/db.js';

const dataDirectory = fileURLToPath(new URL('./data/', import.meta.url));

await loadEnv();

function brandOf(name) {
  for (const brand of ['Apple','Samsung','Xiaomi','Sony','Canon','ASUS','Logitech','Mac','Mijia']) {
    if (name.toLowerCase().includes(brand.toLowerCase()) || (brand === 'Apple' && /^(iPhone|iPad|Apple)/.test(name))) return brand;
  }
  return 'Khác';
}

const seededProducts = products.map(product => ({
  ...product,
  brand: brandOf(product.name),
  stock: product.category === 'Hàng cũ' ? 3 : 20,
  status: 'active',
  updatedAt: new Date().toISOString()
}));

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  throw new Error('Hãy đặt ADMIN_EMAIL và ADMIN_PASSWORD trong backend/.env trước khi tạo dữ liệu mẫu.');
}
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = await hashPassword(process.env.ADMIN_PASSWORD);
const database = {
  summary: {
    todayRevenue: 0,
    ordersToday: 0,
    newCustomers: 0,
    averageOrder: 0,
    monthRevenue: 0,
    monthOrders: 0,
    conversionRate: 0,
    cancellationRate: 0
  },
  salesTrend: [],
  channels: [],
  bestSellers: [],
  categories,
  products: seededProducts,
  orders: [],
  customers: [],
  promotions: [],
  settings: {
    name: 'TechZone',
    email: 'support@techzone.vn',
    phone: '1900 6868',
    address: 'TP. Hồ Chí Minh',
    description: 'Công nghệ tốt hơn mỗi ngày'
  },
  users: [{
    id: 'admin-1',
    name: 'Quản trị viên TechZone',
    email: adminEmail,
    phone: '0900000000',
    role: 'admin',
    passwordHash: adminPassword.hash,
    passwordSalt: adminPassword.salt,
    createdAt: new Date().toISOString()
  }],
  sessions: []
};

await mkdir(dataDirectory, { recursive: true });
if (usesPostgres()) {
  if (!await initializeDb(database)) throw new Error('Shared database is already initialized. Refusing to overwrite it.');
} else {
  await writeDb(database);
}
console.log(`Đã tạo dữ liệu mẫu: ${seededProducts.length} sản phẩm và tài khoản admin.`);
