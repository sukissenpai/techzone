import { readDb } from '../utils/db.js';
import { HttpError, sendSuccess } from '../utils/http.js';

export async function listCategories(req, res) {
  const db = await readDb();
  return sendSuccess(res, 200, (db.categories || []).map(category => ({
    name: category.name,
    icon: category.icon || '▣'
  })));
}

export async function listProducts(req, res) {
  const db = await readDb();
  const url = req.urlObject;
  const category = url.searchParams.get('category');
  const brand = url.searchParams.get('brand');
  const minPrice = Number(url.searchParams.get('minPrice') || url.searchParams.get('min') || 0);
  const maxPrice = Number(url.searchParams.get('maxPrice') || url.searchParams.get('max') || Infinity);
  const query = (url.searchParams.get('search') || url.searchParams.get('q') || '').trim().toLowerCase();
  const sort = url.searchParams.get('sort');
  let items = db.products.filter(item => item.status !== 'inactive');
  if (category && category !== 'Tất cả') items = items.filter(item => item.category === category || (item.categories || []).includes(category));
  if (brand) items = items.filter(item => String(item.brand || '').toLowerCase() === brand.toLowerCase());
  if (Number.isFinite(minPrice) && minPrice > 0) items = items.filter(item => item.price >= minPrice);
  if (Number.isFinite(maxPrice)) items = items.filter(item => item.price <= maxPrice);
  if (query) items = items.filter(item => `${item.name} ${item.category} ${item.type} ${item.desc}`.toLowerCase().includes(query));
  if (sort === 'priceAsc' || sort === 'asc') items.sort((a, b) => a.price - b.price);
  if (sort === 'priceDesc' || sort === 'desc') items.sort((a, b) => b.price - a.price);
  if (sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || items.length || 1)));
  const start = (page - 1) * limit;
  sendSuccess(res, 200, {
    items: items.slice(start, start + limit),
    pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) }
  });
}

export async function getProduct(req, res, id) {
  const db = await readDb();
  const product = db.products.find(item => item.id === decodeURIComponent(id) && item.status !== 'inactive');
  if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
  sendSuccess(res, 200, product);
}
