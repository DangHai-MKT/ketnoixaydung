# Xem trước khi chia sẻ link

- Trang chủ và trang không có ảnh riêng dùng `/brand/social-card-v1.jpg`: JPG 1200×630, khoảng 60 KB, màu và logo của sàn.
- Metadata có tiêu đề, mô tả, URL canonical, tên website, ảnh HTTPS, mô tả ảnh, định dạng và kích thước của ảnh mặc định; Twitter dùng summary_large_image.
- Trang dự án dùng ảnh công khai của phiên bản đã duyệt nếu có; doanh nghiệp có tên, chuyên môn và địa bàn riêng trong tiêu đề/mô tả. Không lấy ảnh hoặc dữ liệu cần mua quyền truy cập.
- Crawler Zalo/Telegram/Viber/LinkedIn được nhận metadata đầy đủ trong HTML ban đầu cùng các bot đã hỗ trợ. Không cần người nhận chạy JavaScript để có tiêu đề và ảnh.
- Ảnh JPG được lưu sẵn trong mã nguồn, không cần gọi dịch vụ tạo ảnh hoặc truy cập database khi tải ảnh mặc định.

## Kiểm tra sau triển khai

1. `SITE_URL` giữ giá trị `https://ketnoixaydung.vn`. Không cần biến mới.
2. Mở `https://ketnoixaydung.vn/brand/social-card-v1.jpg` trong cửa sổ chưa đăng nhập; phải tải được ảnh.
3. Chia sẻ một tin nhắn mới chứa link trang chủ, một dự án công khai và một doanh nghiệp. Kiểm tra đúng tiêu đề, mô tả và ảnh.
4. Thẻ xem trước và thời gian giữ bản cũ do từng nền tảng quyết định. Tin nhắn cũ có thể tiếp tục hiển thị dữ liệu đã lưu; không cam kết nội dung cũ đổi ngay khi triển khai. Kiểm tra lại bằng lượt chia sẻ mới hoặc công cụ làm mới dữ liệu chia sẻ của nền tảng nếu có.
5. Nếu ảnh vẫn thiếu, kiểm tra phản hồi HTTP cho cả trang và URL og:image, chặn bot ở hosting/CDN, và cấu hình HTTPS. Không tắt toàn bộ bảo vệ để xử lý preview.

Tạo lại ảnh từ bố cục vector khi cần: `node scripts/create-social-card.mjs`. Thao tác này chỉ cần chạy khi thay đổi thiết kế, không cần đưa vào bước build trên hosting. Khi thay đổi ảnh sau này, tạo tên phiên bản ảnh mới và cập nhật lib/site/seo.ts để tránh dùng lại URL ảnh cũ.

Tài liệu: https://ogp.me/ và https://developers.zalo.me/docs/social/share
