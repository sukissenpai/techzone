import { HttpError, sendSuccess } from '../utils/http.js';

const videos = new Map([
  ['7699469074333519124', 'https://www.tiktok.com/@duc.trinhhh/video/7699469074333519124'],
  ['7635991765555629319', 'https://www.tiktok.com/@mobilecitymedia/video/7635991765555629319'],
  ['7613294367641537810', 'https://www.tiktok.com/@taixaitech/video/7613294367641537810']
]);
const cache = new Map();
const CACHE_MS = 6 * 60 * 60 * 1000;

export async function handleReviews(req, res, path) {
  const match = path.match(/^\/api\/reviews\/tiktok\/([0-9]{10,25})\/thumbnail$/);
  if (!match || req.method !== 'GET') return false;
  const id = match[1];
  const videoUrl = videos.get(id);
  if (!videoUrl) throw new HttpError(404, 'REVIEW_NOT_FOUND', 'Không tìm thấy video review.');
  const cached = cache.get(id);
  if (cached && cached.expiresAt > Date.now()) return sendSuccess(res, 200, cached.data);

  const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'TechZone/1.0' },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new HttpError(502, 'TIKTOK_UNAVAILABLE', 'TikTok chưa trả về ảnh xem trước.');
  const result = await response.json();
  const thumbnailUrl = typeof result.thumbnail_url === 'string' ? result.thumbnail_url : '';
  if (!thumbnailUrl.startsWith('https://')) throw new HttpError(502, 'THUMBNAIL_UNAVAILABLE', 'Video này chưa có ảnh xem trước.');
  const data = { thumbnailUrl };
  cache.set(id, { data, expiresAt: Date.now() + CACHE_MS });
  res.setHeader('Cache-Control', 'public, max-age=21600');
  return sendSuccess(res, 200, data);
}
