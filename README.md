# TechZone — Website thương mại điện tử thiết bị công nghệ

TechZone là đồ án thương mại điện tử bán điện thoại, laptop, máy tính bảng, thiết bị âm thanh và phụ kiện. Dự án gồm website cửa hàng, API Node.js và giao diện quản trị.

## Tính năng

- Trang chủ, danh mục, tìm kiếm, lọc và sắp xếp sản phẩm.
- Chi tiết sản phẩm, đánh giá, yêu thích và so sánh.
- Giỏ hàng, thanh toán COD, VietQR và VNPay Sandbox khi đã cấu hình.
- Đăng ký, đăng nhập bằng email/mật khẩu hoặc Google; tài khoản admin đăng nhập qua cùng trang và được chuyển tới trang quản trị.
- Quên mật khẩu bằng OTP email; đổi email hồ sơ bằng OTP email và đổi số điện thoại bằng OTP SMS khi Twilio được cấu hình.
- Tài khoản cá nhân, lịch sử và chi tiết đơn hàng.
- Trang cửa hàng gần bạn dùng định vị trình duyệt, sắp xếp theo khoảng cách và hiển thị bản đồ OpenStreetMap tương tác.
- KOL review video gắn với sản phẩm trong danh mục; trung tâm hỗ trợ, tin công nghệ và trang chính sách.
- Quản trị sản phẩm, danh mục, đơn hàng, khuyến mãi, đánh giá và yêu cầu hỗ trợ.

## Cấu trúc thư mục

```text
TMDT_FINAL/
├── frontend/                  # HTML, CSS, JavaScript và ảnh giao diện
│   ├── assets/                # Banner, ảnh sản phẩm và tài nguyên frontend
│   ├── css/                   # Styles dùng chung và theo từng trang
│   └── js/                    # Tương tác giao diện và gọi API
├── backend/                   # Node.js REST API và logic nghiệp vụ
│   ├── controllers/           # Xử lý xác thực, OTP, đơn hàng, thanh toán...
│   ├── routes/                # Định tuyến API
│   ├── utils/                 # Database, xác thực và tiện ích dùng chung
│   ├── data/db.json           # Cơ sở dữ liệu local mặc định
│   ├── .env.example           # Mẫu biến môi trường
│   └── README.md              # Hướng dẫn API và triển khai backend
└── README.md
```

## Yêu cầu

- Node.js 18 trở lên.
- npm.
- Kết nối internet để tải font, bản đồ OpenStreetMap, video nhúng và các dịch vụ bên ngoài.

## Chạy local

Mở terminal tại thư mục dự án:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm start
```

Mở website tại <http://127.0.0.1:3000>. Backend phục vụ cả frontend và API cùng origin. Dùng địa chỉ này để kiểm tra đầy đủ chức năng đăng nhập, tài khoản, giỏ hàng, đặt hàng và quản trị. Trạng thái API xem tại <http://127.0.0.1:3000/api/health>.

Không chạy `npm run seed` nếu muốn giữ dữ liệu local hiện có: lệnh này ghi đè `backend/data/db.json` khi đang dùng JSON local.

## Cấu hình dịch vụ tùy chọn

Điền giá trị vào `backend/.env`. Không commit file `.env`, mật khẩu ứng dụng, token hoặc connection string.

| Biến | Dùng cho |
|---|---|
| `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` | OTP xác minh email và quên mật khẩu. Với Gmail, dùng App Password. |
| `GOOGLE_CLIENT_ID` | Đăng nhập bằng Google. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | OTP SMS bằng Twilio Verify. Tài khoản Twilio trial có thể chỉ gửi đến số đã xác minh. |
| `DATABASE_URL` | PostgreSQL dùng chung. Nếu bỏ trống khi chạy local, backend lưu ở `backend/data/db.json`. Production yêu cầu biến này. |
| `AI_API_KEY` hoặc `GEMINI_API_KEY`, `AI_MODEL` | Chat hỗ trợ Gemini. |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL`, `VNPAY_URL` | VNPay Sandbox. |
| `BANK_BIN`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` | Thông tin tạo VietQR. |

Nếu SMTP chưa cấu hình, giao diện gửi OTP sẽ nhận lỗi cấu hình từ backend. Email chưa đăng ký sẽ được báo ngay khi yêu cầu OTP quên mật khẩu; tài khoản chỉ dùng Google cần đăng nhập bằng Google.

## Trang chính

| Trang | Tệp | Nội dung |
|---|---|---|
| Trang chủ | `frontend/index.html` | Banner, danh mục, ưu đãi, sản phẩm và KOL review |
| Danh sách sản phẩm | `frontend/products.html` | Tìm kiếm, lọc thương hiệu/giá và sắp xếp |
| Chi tiết sản phẩm | `frontend/product-detail.html` | Thông tin, đánh giá, yêu thích và so sánh |
| Giỏ hàng | `frontend/cart.html` | Chỉnh số lượng và xem tổng tiền |
| Thanh toán | `frontend/checkout.html` | Thông tin người nhận, tạo đơn và phương thức thanh toán |
| Tài khoản | `frontend/account.html` | Thông tin cá nhân, OTP và lịch sử mua hàng |
| Đăng nhập | `frontend/auth.html` | Đăng nhập/đăng ký, Google và quên mật khẩu bằng OTP email |
| Cửa hàng gần bạn | `frontend/stores.html` | Định vị, danh sách cửa hàng, bản đồ và chỉ đường |
| Yêu thích/so sánh | `frontend/saved-products.html` | Danh sách đã lưu và bảng so sánh sản phẩm |
| KOL review | `frontend/reviews.html` | Video YouTube Shorts nhúng trong trang |
| Quản trị | `frontend/admin.html` | Quản lý dữ liệu cửa hàng; đăng nhập bằng trang tài khoản chung |

Các trang thông tin như hướng dẫn mua hàng, giao hàng, thanh toán, đổi trả, bảo hành và chăm sóc khách hàng nằm trong `frontend/`.

## Dữ liệu và giới hạn demo

- Local mặc định dùng JSON tại `backend/data/db.json`; không đưa file này vào commit nếu chứa dữ liệu cá nhân hoặc dữ liệu thử nghiệm riêng.
- Khi cấu hình `DATABASE_URL`, backend dùng PostgreSQL. Hướng dẫn nhập dữ liệu và triển khai xem tại [`backend/README.md`](backend/README.md).
- Danh sách cửa hàng và tọa độ bản đồ hiện là dữ liệu minh họa, không phải vị trí chi nhánh đã xác nhận.
- Một số sản phẩm, giá và chính sách là dữ liệu mẫu; cần xác nhận trước khi dùng kinh doanh thật.
- Google, SMTP, Twilio, Gemini và cổng thanh toán cần cấu hình riêng. VNPay đang hướng tới Sandbox; đối soát chuyển khoản có thể cần admin xác nhận.
- Không gửi mật khẩu, OTP hoặc thông tin thẻ cho chatbot. Không dùng thông tin thanh toán thật trong môi trường demo.

## Backend và API

Backend Node.js nằm trong `backend/`. Tệp [`backend/README.md`](backend/README.md) có hướng dẫn API, PostgreSQL, Render và quản trị viên. API health trả loại lưu trữ hiện tại (`json` hoặc `postgresql`).

Các lệnh backend:

```powershell
npm start                 # Chạy API và phục vụ frontend
npm run dev               # Chạy với Node watch
npm test                  # Chạy kiểm thử backend
npm run db:import         # Nhập dữ liệu JSON sang PostgreSQL
npm run admin:promote -- admin@example.com
```

Chạy các lệnh trên từ thư mục `backend`. Trước khi import dữ liệu hoặc chạy seed trên database dùng chung, hãy đọc kỹ hướng dẫn trong `backend/README.md`.
