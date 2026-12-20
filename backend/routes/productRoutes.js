import { listCategories, listProducts, getProduct } from '../controllers/productController.js';

export async function handleProducts(req, res, path) {
  if (path === '/api/categories' && req.method === 'GET') return listCategories(req, res);
  if (path === '/api/products' && req.method === 'GET') return listProducts(req, res);
  const match = path.match(/^\/api\/products\/([^/]+)$/);
  if (match && req.method === 'GET') return getProduct(req, res, match[1]);
  return false;
}
