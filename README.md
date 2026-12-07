# TechZone

Website thương mại điện tử thiết bị công nghệ, gồm giao diện cửa hàng và giao diện quản trị.

## Cấu trúc

```text
TMDT_FINAL/
├── backend/
│   ├── data/db.json       # Kho lưu dữ liệu, khởi tạo rỗng
│   ├── server.js          # REST API Node.js
│   ├── seed.js            # Khởi tạo cấu trúc dữ liệu trống
│   └── package.json
├── frontend/
│   ├── admin.html         # Trang quản trị
│   ├── auth.html          # Đăng nhập khách hàng và quản trị
│   ├── index.html         # Trang chủ cửa hàng
│   ├── products.html      # Danh sách sản phẩm
│   ├── product-detail.html # Chi tiết sản phẩm
│   ├── assets/            # Banner và ảnh nguồn giao diện
│   ├── css/
│   └── js/
```

## Chạy dự án

1. Mở thư mục gốc `TMDT_FINAL` bằng Live Server để xem cửa hàng.
2. Mở `http://127.0.0.1:5500/frontend/auth.html?next=admin`, nhập email `admin@techzone.vn` và mật khẩu tối thiểu 6 ký tự để vào trang quản trị. Đây là luồng minh họa phía trình duyệt, chưa xác thực tài khoản thật.
3. Để trang quản trị gọi API và lưu dữ liệu, mở terminal thứ hai tại thư mục `backend` rồi chạy:

   ```bash
   npm start
   ```

   API chạy tại `http://127.0.0.1:3000`. Khi backend chưa chạy, trang admin vẫn mở nhưng chỉ hiển thị khung và các trạng thái rỗng; các thao tác lưu cần API.

4. Muốn xóa dữ liệu backend và tạo lại bộ khung trống:

   ```bash
   npm run seed
   ```

## Trang quản trị

Sau khi đăng nhập, thanh điều hướng bên trái có các màn hình tổng quan, phân tích, đơn hàng, sản phẩm, danh mục, khách hàng, khuyến mãi và cài đặt.

Backend dùng Node.js built-in HTTP và file JSON, không cần cài thư viện ngoài. Dữ liệu được khởi tạo rỗng; trang storefront vẫn giữ catalog sản phẩm riêng. Phần đăng nhập quản trị chỉ là luồng demo phía trình duyệt, chưa có xác thực/phân quyền bảo mật hoặc database.
