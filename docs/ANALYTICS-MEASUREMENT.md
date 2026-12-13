# Đo lường tự động trên trang công khai

Google Analytics tự tải trên tên miền chính thức và những đường dẫn công khai đã cho phép khi khách chưa có lựa chọn. Không mở popup yêu cầu khách bấm xác nhận lúc vào trang.

- Khách chưa chọn: Consent Mode đặt `analytics_storage: denied`, gửi đo lường không lưu cookie Analytics.
- Khách từng tắt đo lường: không tải thẻ, không gửi lượt xem.
- Khách đã cho phép cookie: giữ lựa chọn, đặt `analytics_storage: granted`.
- Luôn từ chối các mục đồng ý quảng cáo. Không gửi ID tài khoản, email, số điện thoại, query string hay nội dung biểu mẫu bằng mã tích hợp này.
- Giữ nút **Tùy chọn đo lường** ở chân trang để khách tắt đo lường hoặc cho phép cookie.
- Trang quản trị, ví, đăng nhập và các trang ngoài danh sách cho phép không gửi page_view. Localhost và môi trường kiểm thử luôn tắt.

Cần bật cấu hình GA4 trong Quản trị → Cấu hình → Google Analytics và tiếp tục tắt Enhanced Measurement của luồng GA4. Không cần biến môi trường hay migration mới.

Consent Mode không đồng nghĩa với ẩn danh hoàn toàn: Google vẫn nhận các tín hiệu đo lường và thông tin kết nối. Báo cáo có thể hạn chế khi không có cookie. Việc mô hình hóa phụ thuộc điều kiện của Google, không được bảo đảm chỉ bằng thay đổi này.

Tài liệu Google: https://developers.google.com/tag-platform/security/guides/consent
