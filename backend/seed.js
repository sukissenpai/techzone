import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dataDirectory = fileURLToPath(new URL('./data/', import.meta.url));
const databasePath = fileURLToPath(new URL('./data/db.json', import.meta.url));
const emptyDatabase = {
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
  categories: [],
  products: [],
  orders: [],
  customers: [],
  promotions: [],
  settings: {
    name: '',
    email: '',
    phone: '',
    address: '',
    description: ''
  }
};

await mkdir(dataDirectory, { recursive: true });
await writeFile(databasePath, `${JSON.stringify(emptyDatabase, null, 2)}\n`, 'utf8');
console.log('Created an empty TechZone backend structure in backend/data/db.json');
