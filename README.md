# TechZone — Website thương mại điện tử thiết bị công nghệ

TechZone là đồ án website bán lẻ thiết bị công nghệ như điện thoại, máy tính bảng, laptop, âm thanh và phụ kiện. Repository gồm giao diện cửa hàng, các trang hỗ trợ, khu vực quản trị và một bộ khung API quản trị riêng.

> **Trạng thái hiện tại:** Cửa hàng và admin dùng API Node.js cho catalog, tồn kho, tài khoản và đơn hàng. Muốn nhiều máy dùng chung dữ liệu, triển khai backend với PostgreSQL và cấu hình `DATABASE_URL`; hướng dẫn có trong [`backend/README.md`](backend/README.md).

## Mục lục

- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Chạy cửa hàng và admin](#chạy-cửa-hàng-và-admin)
- [Các trang trong frontend](#các-trang-trong-frontend)
- [Tương tác và dữ liệu demo](#tương-tác-và-dữ-liệu-demo)
- [Backend hiện có](#backend-hiện-có)
- [Giới hạn bản demo](#giới-hạn-bản-demo)

## Cấu trúc dự án

```text
TMDT_FINAL/
├── frontend/                   # Website cửa hàng và giao diện quản trị
│   ├── index.html              # Trang chủ
│   ├── products.html           # Danh sách, tìm kiếm và lọc sản phẩm
│   ├── product-detail.html     # Chi tiết và đánh giá sản phẩm
│   ├── cart.html               # Giỏ hàng
│   ├── checkout.html           # Tạo đơn và chọn phương thức thanh toán
│   ├── saved-products.html     # Yêu thích và so sánh
│   ├── account.html            # Thông tin cá nhân và lịch sử mua hàng
│   ├── auth.html                # Đăng nhập / đăng ký tài khoản
│   ├── admin.html               # Giao diện quản trị
│   ├── about.html, stores.html, customer-service.html,
│   │   buying-guide.html, shipping.html, payment.html,
│   │   returns.html, warranty.html, careers.html,
│   │   news.html, reviews.html  # Trang thông tin và nội dung
│   ├── assets/                  # Banner và ảnh giao diện
│   ├── css/                     # CSS nền, thành phần, responsive và theo trang
│   └── js/                      # Catalog và xử lý tương tác frontend
├── backend/                     # API Node.js cho khu vực quản trị
│   ├── data/db.json             # Lưu trữ local; có thể nhập sang PostgreSQL
│   ├── server.js                # REST API
│   ├── seed.js                  # Tạo lại dữ liệu khởi tạo
│   └── package.json
└── README.md
```

### Một số tệp frontend chính

- `frontend/js/catalog.js`: tải catalog từ API và dựng thẻ sản phẩm.
- `frontend/js/products-page.js`: lọc theo danh mục, thương hiệu, khoảng giá; tìm kiếm và sắp xếp.
- `frontend/js/cart.js`, `cart-page.js`: giỏ hàng lưu trong trình duyệt.
- `frontend/js/saved-products.js`: danh sách yêu thích và tối đa 4 sản phẩm để so sánh.
- `frontend/js/product-detail.js`: trang chi tiết, điều kiện đánh giá và thông tin sản phẩm.
- `frontend/js/checkout.js`: báo giá từ backend, nhập người nhận và gửi đơn.
- `frontend/js/payment-result.js`: kiểm tra kết quả thanh toán đã được backend xác nhận.

## Chạy cửa hàng và admin

Các trang cần API dùng đường dẫn cùng origin. Chạy backend để phục vụ cả frontend lẫn API:

```powershell
cd backend
npm install
npm start
```

Mở `http://127.0.0.1:3000`. Live Server có thể dùng để xem giao diện tĩnh, nhưng các chức năng gọi API cần được phục vụ cùng Node.js backend.

## Các trang trong frontend

| Trang | Tệp | Nội dung |
|---|---|---|
| Trang chủ | `frontend/index.html` | Banner, danh mục, deal, sản phẩm nổi bật, KOL review và tin công nghệ |
| Danh sách sản phẩm | `frontend/products.html` | Tìm theo tên, lọc thương hiệu và khoảng giá, sắp xếp, chọn danh mục |
| Chi tiết sản phẩm | `frontend/product-detail.html` | Giá và tồn kho từ API, thông tin cơ bản, yêu thích/so sánh và phần đánh giá |
| Giỏ hàng | `frontend/cart.html` | Thêm, xóa, tăng giảm số lượng sản phẩm; lưu trong trình duyệt |
| Thanh toán | `frontend/checkout.html` | Báo giá và tạo đơn qua API; hỗ trợ COD, VietQR và VNPay Sandbox khi đã cấu hình |
| Yêu thích và so sánh | `frontend/saved-products.html` | Danh sách yêu thích; bảng so sánh từ 2 đến 4 sản phẩm |
| Tài khoản | `frontend/account.html` | Thông tin cá nhân, lịch sử và chi tiết đơn hàng |
| Đăng nhập / đăng ký | `frontend/auth.html` | Đăng nhập và đăng ký qua API |
| Quản trị | `frontend/admin.html` | Dashboard và quản lý dữ liệu qua API |
| Cửa hàng gần bạn | `frontend/stores.html` | Danh sách địa điểm minh họa |
| Hỗ trợ | `frontend/customer-service.html` | Trung tâm hỗ trợ và biểu mẫu demo |
| Chuyện công nghệ | `frontend/news.html` | Trang bài viết công nghệ |
| KOL review | `frontend/reviews.html` | Khung video review; URL video có thể được bổ sung sau |
| Chính sách | `about.html`, `buying-guide.html`, `shipping.html`, `payment.html`, `returns.html`, `warranty.html`, `careers.html` trong `frontend/` | Các trang thông tin và hỗ trợ khách hàng |

## Tương tác và dữ liệu demo

- Danh sách sản phẩm, giá, trạng thái và tồn kho tải từ API backend; admin có thể thêm/sửa và cập nhật tồn kho.
- Giỏ hàng, yêu thích và so sánh dùng `localStorage` của trình duyệt hiện tại; các dữ liệu này chưa đồng bộ giữa thiết bị hoặc người dùng.
- Một số giá và mô tả trong dữ liệu khởi tạo vẫn là dữ liệu mẫu, cần xác nhận trước khi kinh doanh.
- Các banner hiện dùng tệp trong `frontend/assets/banners/`; ảnh nguồn được giữ trong `frontend/assets/source-images/`.
- Không nhập thông tin cá nhân hoặc thanh toán thật vào các biểu mẫu demo.

## Backend hiện có

Backend là ứng dụng Node.js trong `backend/`. Local mặc định lưu dữ liệu trong `backend/data/db.json`; khi cấu hình `DATABASE_URL`, backend dùng PostgreSQL chung cho cửa hàng và tất cả admin. Tạo đơn cần đăng nhập; VNPay Sandbox và chuyển khoản chỉ hoạt động khi được cấu hình. Yêu cầu Node.js 18 trở lên.

```powershell
cd backend
npm start
```

API và website mặc định tại `http://127.0.0.1:3000`. Có thể xem trạng thái ở `http://127.0.0.1:3000/api/health`.

Các endpoint được mô tả chi tiết trong [`backend/README.md`](backend/README.md), bao gồm dữ liệu tổng quan, sản phẩm, tồn kho, đơn hàng, khách hàng, danh mục, khuyến mãi và cài đặt.

Khi dùng PostgreSQL, chạy `npm run db:import` một lần để nhập dữ liệu JSON hiện có. Các admin cùng thao tác trên một nguồn dữ liệu; trang quản trị tự làm mới và báo xung đột khi nhiều người cùng sửa một sản phẩm. Để thêm admin, thành viên đăng ký tài khoản rồi quản trị viên hiện tại chạy `npm run admin:promote -- email`. Xem [`backend/README.md`](backend/README.md) để cấu hình database và migration.

## Giới hạn bản demo

Các luồng đặt đơn, tài khoản, tra cứu và thanh toán đã kết nối API backend. VNPay hiện dùng sandbox; đối soát chuyển khoản vẫn do admin xác nhận. Các mục dưới đây vẫn cần hoàn thiện trước khi dùng cho bán hàng thật:

- Gửi đánh giá chỉ khi đơn đã được giao cho tài khoản đã mua.

Một số tính năng đánh giá đã xác minh và các dịch vụ vận hành khác vẫn cần hoàn thiện trước khi bán hàng thật.
