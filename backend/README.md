# TechZone Backend

API Node.js tối giản cho giao diện quản trị. Backend dùng file JSON làm kho lưu trữ trong project; các danh sách được khởi tạo rỗng để bạn nối dữ liệu sau.

## Chạy API

Yêu cầu Node.js 18 trở lên. Tại thư mục `backend`, chạy:

```bash
npm start
```

API mặc định chạy tại `http://127.0.0.1:3000`. Có thể kiểm tra bằng `http://127.0.0.1:3000/api/health`.

Để xóa dữ liệu hiện tại và tạo lại bộ khung trống:

```bash
npm run seed
```

## Các endpoint quản trị

- `GET /api/admin/bootstrap`: tải dữ liệu khởi tạo.
- `GET /api/admin/products`, `POST /api/admin/products`.
- `PATCH /api/admin/products/:id/stock`: cập nhật tồn kho.
- `GET /api/admin/orders`, `PATCH /api/admin/orders/:id`: cập nhật trạng thái đơn hàng.
- `GET /api/admin/customers`, `/categories`, `/promotions`, `/summary`, `/settings`.
- `PATCH /api/admin/settings`: lưu cài đặt cửa hàng.

> Đây là bộ khung API, chưa có xác thực hoặc phân quyền người dùng và chưa kết nối cơ sở dữ liệu.
