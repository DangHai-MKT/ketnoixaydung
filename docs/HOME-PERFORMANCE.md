# Tối ưu trang chủ theo PageSpeed Insights — 10/12/2026

## Thay đổi

- Banner dùng `picture/srcset`, ảnh riêng cho điện thoại, `fetchPriority="high"` và tải ngay. React tạo preload responsive tương ứng trong HTML; không khai báo thêm preload trùng.
- Bỏ preload ảnh banner cũ không còn hiển thị. Các banner phụ dùng ảnh 960px đã nén.
- Tách banner khỏi phần chờ PostgreSQL bằng Suspense. Tiêu đề và form tìm kiếm vẫn được render từ máy chủ; dữ liệu dự án tiếp tục tải phía dưới.
- Không ưu tiên ảnh thẻ dự án phía dưới banner cùng lúc với ảnh LCP.
- CSS quản trị, tài khoản, tài chính, đăng nhập, thông báo và chat được nhập tại thành phần sử dụng, thay vì mọi trang.
- Nén atlas ảnh minh họa từ 1536×1024 xuống 1200×800, giữ tỉ lệ và vị trí các ô ảnh.

## Số đo

Đối chiếu HTML/CSS production đang công khai với bản production localhost. Kết quả không phải phép đo Lighthouse cùng môi trường:

| Tài nguyên | Trước | Sau |
| --- | ---: | ---: |
| CSS trang chủ (chưa nén) | 245.638 byte | 151.984 byte |
| CSS gzip ước tính bằng Node zlib | 49.411 byte | 31.522 byte |
| Banner hiển thị gốc | 225.530 byte | Desktop 33.530–119.304 byte; mobile 21.610–35.200 byte |
| Atlas minh họa | 467.738 byte | 158.748 byte |

Trước đây trang còn preload riêng banner cũ 238.870 byte. Bản mới không tham chiếu preload đó. CSS trang chủ sau thay đổi không chứa `.dash-shell` hoặc `.dash-admin`.

## Kiểm tra và triển khai

- Đã kiểm tra TypeScript và build production với cơ sở dữ liệu thử nghiệm cục bộ.
- Kiểm tra trực quan banner desktop/mobile và trang đăng nhập. Ở viewport nhỏ, trình duyệt chọn ảnh mobile, không có cuộn ngang.
- Dùng `node scripts/audit-home-assets.mjs <origin>` để đọc HTML, danh sách CSS và preload. Gzip trong kết quả chỉ là ước tính, không phải dung lượng truyền thực tế của hosting.
- Không thêm biến môi trường hoặc migration. Cần triển khai lại ứng dụng rồi đo PageSpeed Insights cả di động và máy tính, tốt nhất chạy vài lượt cùng điều kiện. Không bảo đảm điểm số cụ thể; các khuyến cáo CSS và JavaScript có thể còn tồn tại.
- Tạo lại ảnh bằng `node scripts/create-home-hero-assets.mjs` nếu ảnh nguồn thay đổi.
