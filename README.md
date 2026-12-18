# TechZone — Website thương mại điện tử thiết bị công nghệ

TechZone là đồ án website bán lẻ thiết bị công nghệ như điện thoại, máy tính bảng, laptop, âm thanh và phụ kiện. Repository gồm giao diện cửa hàng, các trang hỗ trợ, khu vực quản trị và một bộ khung API quản trị riêng.

> **Trạng thái hiện tại:** Frontend có thể chạy độc lập bằng Live Server; đăng ký / đăng nhập, đăng nhập Google, đặt hàng và tra cứu đơn cần backend tại cổng 3000. VNPay sandbox và chuyển khoản VietQR hoạt động khi được cấu hình thông tin môi trường.

## Mục lục

- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Chạy giao diện frontend](#chạy-giao-diện-frontend)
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
│   ├── order-tracking.html     # Tra cứu đơn và lịch sử mua hàng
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
│   ├── data/db.json             # Dữ liệu JSON khởi tạo rỗng
│   ├── server.js                # REST API
│   ├── seed.js                  # Tạo lại dữ liệu khởi tạo
│   └── package.json
└── README.md
```

### Một số tệp frontend chính

- `frontend/js/catalog.js`: catalog sản phẩm mẫu và hàm dựng thẻ sản phẩm.
- `frontend/js/products-page.js`: lọc theo danh mục, thương hiệu, khoảng giá; tìm kiếm và sắp xếp.
- `frontend/js/cart.js`, `cart-page.js`: giỏ hàng lưu trong trình duyệt.
- `frontend/js/saved-products.js`: danh sách yêu thích và tối đa 4 sản phẩm để so sánh.
- `frontend/js/product-detail.js`: trang chi tiết, điều kiện đánh giá và thông tin sản phẩm.
- `frontend/js/checkout.js`: báo giá từ backend, nhập người nhận và gửi đơn.
- `frontend/js/payment-result.js`: kiểm tra kết quả thanh toán đã được backend xác nhận.

## Chạy giao diện frontend

Frontend là HTML, CSS và JavaScript modules, không cần cài thư viện npm để xem cửa hàng.

1. Cài **Visual Studio Code** và extension **Live Server** nếu máy chưa có.
2. Mở thư mục `TMDT_FINAL` bằng VS Code.
3. Trong Explorer, mở thư mục `frontend` rồi nhấn chuột phải vào `index.html`.
4. Chọn **Open with Live Server**.
5. Trang chủ sẽ mở ở địa chỉ tương tự `http://127.0.0.1:5500/frontend/index.html`.

Hãy mở `frontend/index.html`, không mở thư mục gốc trên trình duyệt. Nếu trình duyệt hiện danh sách thư mục, truy cập trực tiếp đường dẫn `/frontend/index.html`.

Các trang khác có thể mở bằng cách chọn liên kết trên giao diện hoặc truy cập trực tiếp, ví dụ:

- `http://127.0.0.1:5500/frontend/products.html`
- `http://127.0.0.1:5500/frontend/product-detail.html?id=iphone-17-256gb`
- `http://127.0.0.1:5500/frontend/cart.html`
- `http://127.0.0.1:5500/frontend/order-tracking.html`

> Nếu Live Server dùng cổng khác, giữ nguyên đường dẫn `/frontend/...` và thay số cổng theo URL hiển thị.

## Các trang trong frontend

| Trang | Tệp | Nội dung |
|---|---|---|
| Trang chủ | `frontend/index.html` | Banner, danh mục, deal, sản phẩm nổi bật, KOL review và tin công nghệ |
| Danh sách sản phẩm | `frontend/products.html` | Tìm theo tên, lọc thương hiệu và khoảng giá, sắp xếp, chọn danh mục |
| Chi tiết sản phẩm | `frontend/product-detail.html` | Giá mẫu, thông tin cơ bản, yêu thích/so sánh và phần đánh giá |
| Giỏ hàng | `frontend/cart.html` | Thêm, xóa, tăng giảm số lượng sản phẩm |
| Thanh toán | `frontend/checkout.html` | Báo giá từ backend, tạo đơn, VietQR và VNPay sandbox khi đã cấu hình |
| Yêu thích và so sánh | `frontend/saved-products.html` | Danh sách yêu thích; bảng so sánh từ 2 đến 4 sản phẩm |
| Tra cứu đơn hàng | `frontend/order-tracking.html` | Tra cứu đơn bằng mã + số điện thoại; xem lịch sử đơn khi đăng nhập |
| Tài khoản | `frontend/auth.html` | Đăng ký, đăng nhập bằng email hoặc số điện thoại, duy trì phiên và đăng xuất |
| Quản trị | `frontend/admin.html` | Dashboard quản trị; có thể đọc/ghi API khi backend đang chạy |
| Cửa hàng gần bạn | `frontend/stores.html` | Danh sách địa điểm minh họa |
| Hỗ trợ | `frontend/customer-service.html` | Trung tâm hỗ trợ và biểu mẫu demo |
| Chuyện công nghệ | `frontend/news.html` | Trang bài viết công nghệ |
| KOL review | `frontend/reviews.html` | Khung video review; URL video có thể được bổ sung sau |
| Chính sách | `about.html`, `buying-guide.html`, `shipping.html`, `payment.html`, `returns.html`, `warranty.html`, `careers.html` trong `frontend/` | Các trang thông tin và hỗ trợ khách hàng |

## Tương tác và dữ liệu demo

- Tìm kiếm, lọc, sắp xếp, giỏ hàng, yêu thích và so sánh chạy ở phía trình duyệt.
- Giỏ hàng, yêu thích và so sánh dùng `localStorage` của trình duyệt hiện tại; dữ liệu không đồng bộ giữa thiết bị hoặc người dùng.
- Tên model trong catalog là các dòng sản phẩm thực tế. Giá, giảm giá, tồn kho, hình minh họa bằng emoji và các con số hiển thị trong catalog là dữ liệu mẫu, cần xác nhận trước khi kinh doanh.
- Các banner hiện dùng tệp trong `frontend/assets/banners/`; ảnh nguồn được giữ trong `frontend/assets/source-images/`.
- Không nhập thông tin cá nhân hoặc thanh toán thật vào các biểu mẫu demo.

## Backend hiện có

Backend là dự án Node.js độc lập trong `backend/`. Nó dùng HTTP module có sẵn của Node và tệp JSON, không cần cài package ngoài. Yêu cầu Node.js 18 trở lên.

Tạo cấu hình cục bộ từ `backend/.env.example` thành `backend/.env` (đặt `ADMIN_EMAIL` và `ADMIN_PASSWORD` nếu cần chạy seed) rồi chạy:

```powershell
cd backend
npm start
```

API mặc định tại `http://127.0.0.1:3000`. Có thể xem trạng thái ở `http://127.0.0.1:3000/api/health`. Google OAuth yêu cầu `GOOGLE_CLIENT_ID`; VNPay sandbox cần `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL`; VietQR cần cấu hình tài khoản ngân hàng. Không đưa `.env` lên Git.

Các endpoint được mô tả chi tiết trong [`backend/README.md`](backend/README.md), bao gồm dữ liệu tổng quan, sản phẩm, tồn kho, đơn hàng, khách hàng, danh mục, khuyến mãi và cài đặt.

> Lệnh `npm run seed` khởi tạo lại `backend/data/db.json` về dữ liệu rỗng và có thể xóa dữ liệu API đã nhập. Chỉ dùng khi muốn reset dữ liệu.

## Giới hạn bản demo

Các luồng đặt đơn, tài khoản và tra cứu hiện kết nối API backend. Các mục dưới đây vẫn cần tích hợp thêm trước khi dùng cho bán hàng thật:

- Cấu hình credential sandbox và kiểm tra callback VNPay theo thông tin sandbox của cửa hàng trước khi thử; hoàn tiền cần được xử lý ở cổng/ngân hàng trước khi admin ghi nhận đối soát.
- Xác minh email / số điện thoại và đặt lại mật khẩu.
- Đồng bộ danh mục, giá và khuyến mãi đang hiển thị trên cửa hàng với backend; dữ liệu giá và phí giao trên giao diện vẫn là dữ liệu mẫu.
- Gửi đánh giá chỉ khi đơn đã được giao cho tài khoản đã mua.
- Thay kho JSON bằng cơ sở dữ liệu phù hợp cho nhiều người dùng và triển khai thật.

Chỉ dùng credential sandbox khi phát triển; không nhập thông tin thanh toán thật vào các biểu mẫu. Dữ liệu JSON phù hợp cho đồ án cục bộ, không phải kho dữ liệu triển khai nhiều người dùng.
