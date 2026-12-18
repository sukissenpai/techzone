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

Trước khi chạy, đặt `ADMIN_PASSWORD` (và tùy chọn `ADMIN_EMAIL`) trong `backend/.env`. Mật khẩu không được lưu trong mã nguồn hay hiển thị trên trang web.

## Cấu hình tùy chọn

Sao chép `.env.example` thành `.env` trong thư mục `backend` rồi nhập thông tin OAuth Google, VNPay sandbox và ngân hàng của bạn. Không commit `.env`.

| Nhóm | Biến môi trường |
|---|---|
| Google Identity Services | `GOOGLE_CLIENT_ID` |
| VNPay sandbox | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL` |
| Chuyển khoản VietQR | `BANK_BIN`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` |
| Địa chỉ giao diện sau thanh toán | `FRONTEND_URL` |
| CORS cho domain triển khai | `ALLOWED_ORIGINS` (nhiều origin cách nhau bằng dấu phẩy) |

Để bật Google Sign-In, tạo OAuth Client ID kiểu Web application trong Google Cloud Console, thêm JavaScript origin `http://127.0.0.1:5500`, rồi đặt `GOOGLE_CLIENT_ID=<Client ID>` trong `backend/.env` và khởi động lại backend. Client ID là bắt buộc; khi chưa cấu hình, trang đăng nhập sẽ hiển thị lựa chọn Google ở trạng thái chưa khả dụng. Khi deploy, khai báo origin chính xác trong `ALLOWED_ORIGINS`. VNPay cần gọi được `VNPAY_RETURN_URL` và `/api/payments/vnpay/ipn` từ môi trường sandbox.

## Các endpoint chính

- `GET /api/health`
- `GET /api/products` và `GET /api/products/:id`
- `POST /api/auth/register`, `POST /api/auth/login` (email hoặc điện thoại), `POST /api/auth/google`, `GET /api/auth/google/config`, `GET /api/auth/me`, `POST /api/auth/logout`
- `POST /api/orders/quote` (báo giá từ backend), `POST /api/orders` (khách hoặc tài khoản), `GET /api/orders/mine` (yêu cầu đăng nhập)
- `GET /api/orders/lookup?code=...&phone=...`
- `GET /api/payments/config`, `GET /api/payments/orders/:id`
- `GET /api/payments/vnpay/ipn` (VNPay IPN), `GET /api/payments/vnpay/return` (chỉ điều hướng về giao diện)
- `POST /api/payments/:orderId/confirm` (xác nhận chuyển khoản, chỉ admin)
- `POST /api/payments/:orderId/refund` (ghi nhận giao dịch hoàn tiền đã thực hiện ngoài cổng/ngân hàng, chỉ admin)
- `GET/PATCH /api/admin/*`: yêu cầu token quản trị qua header `Authorization: Bearer <token>`

Tất cả response thành công: `{ "success": true, "data": ... }`.
Lỗi: `{ "success": false, "error": { "code": "...", "message": "..." } }`.

Đơn hàng được định giá và kiểm tra tồn kho từ dữ liệu backend. Thanh toán trực tuyến cần cấu hình sandbox; hàng được giữ tối đa 15 phút và tự hoàn kho khi giao dịch hết hạn hoặc thất bại. COD được ghi nhận `unpaid` cho tới khi admin hoàn tất đơn. Trước khi ghi nhận hoàn tiền, admin phải hoàn tiền thật tại nhà cung cấp/ngân hàng và nhập mã giao dịch đối soát. Google Identity Services yêu cầu cấu hình Client ID.
