# TechZone Backend

API Node.js phục vụ cửa hàng và giao diện quản trị. Khi chạy local, backend lưu dữ liệu ở `data/db.json`. Khi cấu hình `DATABASE_URL`, PostgreSQL là nguồn dữ liệu dùng chung cho tất cả máy quản trị và cửa hàng.

## Chạy local

Yêu cầu Node.js 18 trở lên. Tại thư mục `backend`, cài dependencies và chạy:

```bash
npm install
npm start
```

Mở `http://127.0.0.1:3000`. Cửa hàng và admin được phục vụ cùng origin với API, nên frontend dùng chung backend dù người dùng truy cập từ máy khác.

Sao chép `backend/.env.example` thành `backend/.env` nếu cần cấu hình local. Đặt `DATABASE_URL` cho Neon và `AI_API_KEY` (hoặc `GEMINI_API_KEY`) cho Gemini ở backend; không commit `.env` và không gửi các khóa này qua chat. `AI_MODEL` mặc định là `gemini-3.5-flash-lite`, model Flash-Lite có độ trễ thấp.

Để gửi OTP email cho xác minh hồ sơ và quên mật khẩu, cấu hình `SMTP_USER` và `SMTP_PASS` (Gmail cần App Password); có thể đặt thêm `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`. Để bật Google login, đặt `GOOGLE_CLIENT_ID`. Để gửi OTP SMS, cấu hình `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` và `TWILIO_VERIFY_SERVICE_SID`. Tài khoản Twilio trial có thể yêu cầu xác minh số nhận.

Tạo lại dữ liệu mẫu local:

```bash
npm run seed
```

Local seed ghi đè toàn bộ `data/db.json`; không chạy khi cần giữ dữ liệu hiện có.

Để tạo dữ liệu mẫu, đặt `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong `backend/.env` trước khi chạy seed. Lệnh seed chỉ khởi tạo database PostgreSQL khi database còn trống; với local JSON, lệnh sẽ ghi đè dữ liệu hiện có.

## Dùng chung dữ liệu với PostgreSQL

Tạo một PostgreSQL database được host (ví dụ Supabase hoặc Neon), sau đó cấu hình `DATABASE_URL` trên máy chủ triển khai Node.js. Không đưa URL này vào source code hoặc commit lên Git. Khi chạy ở `NODE_ENV=production`, backend từ chối khởi động nếu chưa có `DATABASE_URL`, để tránh ghi nhầm vào ổ đĩa local của máy chủ.

Với Neon, `neon init` tạo `.env.local` trong thư mục gốc repo. Backend tải connection string từ file này khi chạy local; `.env.local` đã được Git ignore. Trên hosting, cấu hình `DATABASE_URL` trực tiếp trong environment variables của dịch vụ.

Nhập dữ liệu hiện có trong `data/db.json` một lần (nếu chưa nhập):

```powershell
$env:NODE_ENV = "production"
npm run db:import
npm start
```

Khi chạy các lệnh từ thư mục `backend`, `.env.local` ở thư mục gốc được tải tự động. Nếu chạy trên máy chủ, lệnh import cần có `DATABASE_URL` trong environment.

Lệnh nhập mặc định không ghi đè database đã có dữ liệu. Chỉ dùng `npm run db:import -- --replace` khi đã sao lưu và thực sự muốn thay toàn bộ dữ liệu trên PostgreSQL. `npm run seed` chỉ khởi tạo PostgreSQL khi database còn trống; nếu đã khởi tạo, lệnh sẽ từ chối ghi đè.

Backend dùng bảng PostgreSQL `techzone_app_state` để giữ dữ liệu trong một JSONB document. Giỏ hàng, yêu thích, so sánh, đánh giá và yêu cầu hỗ trợ được lưu trong cùng document, nhờ đó dùng chung transaction/khóa hàng hiện có mà không cần tạo bảng rời. Mọi thay đổi được thực hiện trong transaction có khóa hàng, tránh hai admin hoặc đơn hàng ghi đè tồn kho của nhau. Nếu hai admin cùng sửa một sản phẩm, admin lưu sau sẽ nhận lỗi xung đột và cần tải lại dữ liệu. Trang quản trị tự làm mới dữ liệu sản phẩm và đơn hàng mỗi 15 giây.

## Triển khai lên Render với Neon

Repository có sẵn `render.yaml` để triển khai thành một Node Web Service. Service này phục vụ cả frontend và API cùng origin; không tạo Static Site riêng. Vì filesystem của web service không phải nơi lưu dữ liệu lâu dài, production bắt buộc dùng PostgreSQL qua `DATABASE_URL`. Backend sẽ từ chối khởi động nếu thiếu biến này.

1. Tạo PostgreSQL database trên Neon và chuẩn bị dữ liệu ban đầu bằng một trong hai cách: nhập dữ liệu hiện có (`npm run db:import`) hoặc tạo dữ liệu mẫu (`npm run seed`). Chạy lệnh một lần từ `backend` trước khi mở website cho người dùng.
2. Tạo Blueprint trên Render từ repository. Khi được hỏi `DATABASE_URL`, nhập connection string Neon dạng pooled (hostname thường có `-pooler`) để backend dùng cho traffic của ứng dụng.
3. Giữ `NODE_ENV=production` như khai báo trong Blueprint; nhập `AI_API_KEY` khi bật Blueprint trên Render. Kiểm tra `/api/health`; trường `storage` cần hiển thị `postgresql`.

Không commit connection string vào repository hoặc frontend. Nếu nhập/migrate dữ liệu bằng công cụ cần kết nối trực tiếp, dùng connection string direct của Neon cho thao tác đó; không thay connection string pooled của ứng dụng trên Render. Mỗi môi trường Render phải trỏ tới đúng database/branch cần dùng. Khi các máy truy cập cùng website, chúng dùng chung API và database đó; token đăng nhập vẫn nằm riêng trong trình duyệt của từng máy.

Để cấp quyền cho một thành viên khác, họ đăng ký tài khoản trước; sau đó chạy lệnh dưới đây với cùng cấu hình `DATABASE_URL` của backend:

```powershell
npm run admin:promote -- admin2@techzone.vn
```

Thành viên cần đăng nhập lại để vào trang quản trị. Không có endpoint công khai nào cho phép người dùng tự cấp quyền admin.

## API chính

- `GET /api/health`
- `GET /api/categories`
- `GET /api/products` và `GET /api/products/:id`
- `POST /api/admin/products`, `PATCH /api/admin/products/:id`, `PATCH /api/admin/products/:id/stock`
- `GET/POST /api/admin/categories`, `PATCH/DELETE /api/admin/categories/:name`: đổi tên sẽ cập nhật danh mục trên sản phẩm; không thể xóa danh mục đang được sử dụng.
- `GET/POST /api/admin/promotions`, `PATCH/DELETE /api/admin/promotions/:id`: quản lý mã, hạn dùng và mức giảm phần trăm hoặc số tiền cố định.
- `POST /api/orders/quote` và `POST /api/orders`: kiểm tra mã còn hiệu lực và tính giảm giá trên tiền hàng. Mỗi đơn áp dụng một mã; không giảm vào phí ship và không giới hạn lượt sử dụng.
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Mật khẩu đăng ký và đặt lại phải dài 12–128 ký tự. Sau 5 lần đăng nhập sai trong 15 phút, tài khoản bị giới hạn đăng nhập 15 phút; tài khoản hiện hữu vẫn có thể đăng nhập bằng mật khẩu cũ. Phiên đăng nhập mặc định hết hạn sau 24 giờ; chọn “Ghi nhớ đăng nhập” sẽ giữ phiên 30 ngày. Email chưa đăng ký được báo tại bước yêu cầu OTP; tài khoản Google-only dùng Google login.
- `POST /api/auth/password-reset/request`: yêu cầu OTP khôi phục mật khẩu qua email. OTP hết hạn sau 10 phút.
- `POST /api/auth/password-reset`: xác nhận `{ "email": "...", "otp": "123456", "password": "...", "passwordConfirm": "..." }`, đổi mật khẩu và thu hồi các phiên đăng nhập cũ.
- `POST /api/orders`, `GET /api/orders/lookup?code=...&phone=...`
- `GET /api/payments/config`, `GET /api/payments/orders/:id`
- `GET /api/payments/vnpay/ipn`, `GET /api/payments/vnpay/return`
- `POST /api/payments/:id/confirm` and `POST /api/payments/:id/refund`: admin only
- `PATCH /api/admin/orders/:id`: chuyển trạng thái theo luồng `Chờ xác nhận` → `Đang xử lý` → `Đang giao` → `Đã hoàn tất`; đơn `Chờ xác nhận` hoặc `Đang xử lý` có thể chuyển sang `Đã hủy`. Hủy đơn hoàn tồn kho đúng một lần; đơn đã giao/hoàn tất hoặc thiếu chi tiết sản phẩm không thể hủy.
- `GET/PATCH /api/admin/*`: yêu cầu token qua header `Authorization: Bearer <token>`
- `GET/PUT /api/me/cart`, `/api/me/wishlist`, `/api/me/compare`: yêu cầu đăng nhập; giỏ cộng số lượng khi gộp, mỗi sản phẩm tối đa 99, so sánh tối đa 4.
- `GET /api/products/:id/reviews?page=1`: công khai; trả điểm trung bình, số sao và danh sách phân trang.
- `POST /api/products/:id/reviews`, `GET/PUT/DELETE /api/products/:id/reviews/mine`: tạo, đọc, sửa hoặc xóa đánh giá của tài khoản. Người đăng nhập được đánh giá; server tự xác định nhãn “Đã mua hàng”.
- `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id`: admin xem và ẩn/hiện đánh giá.
- `POST /api/chat`: nhận tối đa 8 tin nhắn gần nhất, trả câu trả lời Gemini theo SSE để hiển thị từng phần; ngữ cảnh chỉ gồm tối đa 6 sản phẩm khớp câu hỏi, rate-limit 20 tin/phút mỗi địa chỉ kết nối; không lưu lịch sử chat trên server.
- `POST /api/support`: lưu yêu cầu liên hệ; `GET /api/admin/support-requests` chỉ admin truy cập.

Đặt hàng yêu cầu tài khoản đã đăng nhập. COD hoạt động mặc định; VNPay sandbox và chuyển khoản VietQR chỉ được bật khi thông tin tương ứng đã cấu hình trong environment. Callback VNPay xác minh chữ ký trước khi cập nhật trạng thái thanh toán.

Response thành công: `{ "success": true, "data": ... }`.
Response lỗi: `{ "success": false, "error": { "code": "...", "message": "..." } }`.

`/api/health` trả thêm `storage: "postgresql"` hoặc `"json"` để xác nhận backend đang dùng Neon hay lưu local. Dữ liệu giỏ/yêu thích/so sánh trên tài khoản được kéo về khi đăng nhập và thử đồng bộ lại khi mạng phục hồi. Khi khách đặt COD hoặc thanh toán được xác nhận, số lượng đã mua được trừ khỏi giỏ phía server.

Gemini dùng `AI_API_KEY` (hoặc `GEMINI_API_KEY`) và `AI_MODEL`. Với Gemini 3.x, backend đặt `thinkingLevel: MINIMAL` và không gửi tham số lấy mẫu đã lỗi thời. Nếu chưa đặt key, API trả lỗi cấu hình rõ ràng để widget hướng khách sang gửi câu hỏi cho nhân viên. Chat history chỉ được lưu trong `sessionStorage` của tab.

Chạy kiểm thử API sản phẩm, xác thực, thanh toán, đồng bộ dữ liệu, đánh giá, chat và liên hệ bằng `npm test`.
