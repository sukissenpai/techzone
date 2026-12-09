# TechZone Backend

API Node.js cho sản phẩm, tài khoản, đơn hàng và giao diện quản trị. Backend sử dụng file JSON làm kho lưu trữ.

## Chạy API

Yêu cầu Node.js 18 trở lên. Tại thư mục `backend`, chạy:

```bash
npm start
```

API mặc định chạy tại `http://127.0.0.1:3000`. Có thể kiểm tra bằng `http://127.0.0.1:3000/api/health`.

Để tạo lại dữ liệu mẫu, sản phẩm và tài khoản quản trị:

```bash
npm run seed
```

Tài khoản quản trị mẫu: `admin@techzone.vn` / `Admin@123`.

## Các endpoint chính

- `GET /api/health`
- `GET /api/products` và `GET /api/products/:id`
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/orders`, `GET /api/orders/lookup?code=...&phone=...`
- `GET/PATCH /api/admin/*`: yêu cầu token quản trị qua header `Authorization: Bearer <token>`

Tất cả response thành công: `{ "success": true, "data": ... }`.
Lỗi: `{ "success": false, "error": { "code": "...", "message": "..." } }`.
