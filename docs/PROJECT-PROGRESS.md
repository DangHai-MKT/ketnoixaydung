# Cập nhật tiến độ dự án

## Sử dụng

- Người bán: Dự án của tôi → Cập nhật tiến độ (chỉ dự án đang công bố và người bán còn được xác minh).
- “Vẫn ở giai đoạn này” chỉ xác nhận lại nội dung hiện hành, ghi nhận ngay và lưu dấu vết. Không cho thêm nội dung hoặc ảnh qua thao tác này.
- Đổi giai đoạn, công việc, mốc tiếp theo hoặc ảnh: gửi một đề xuất chờ duyệt. Tối đa một đề xuất chờ xử lý mỗi dự án. Có thể chuyển ngược giai đoạn, tạm dừng, khởi động lại hoặc báo hủy; không suy đoán hoàn thành theo lịch.
- Admin/người kiểm duyệt: Quản lý dự án → Duyệt cập nhật tiến độ. Xem trước/sau và ảnh; duyệt hoặc yêu cầu bổ sung có lý do. Không được tự duyệt dự án của mình.
- Khách: thấy giai đoạn đã duyệt trên thẻ, trang chi tiết, bộ lọc và timeline. Đề xuất đang chờ và lý do nội bộ không xuất hiện công khai.
- Không thay đổi phiên bản, đơn mua, giá, sổ điểm hay quyền truy cập đã cấp cho người mua. Trang xem phiên bản đã mua vẫn mô tả đúng bản đã mua.

## Thông báo và độ mới

- Có đề xuất mới: thông báo trong hệ thống cho các tài khoản hoạt động có quyền kiểm duyệt (trừ người đăng).
- Duyệt thành công: thông báo trong hệ thống cho người đăng. Không thông báo cho chính người đăng chỉ vì họ vừa gửi.
- Sau 30 ngày không xác nhận: nhắc người bán; sau 60 ngày: hiển thị nhãn cần cập nhật. Từ đó nhắc tối đa một lần cho mỗi chu kỳ 30 ngày nếu vẫn chưa xác nhận.
- Đến mốc tiếp theo (hoặc ngày khởi công có định dạng nhận diện được khi chưa có mốc riêng): nhắc xác nhận. Mốc đã được người bán xác nhận sau thời điểm đến hạn không nhắc lại.
- Hoàn thành/hủy: ngừng nhắc theo tuổi thông tin; tạm dừng vẫn cần xác nhận theo chu kỳ.
- Công việc nền chạy khi ứng dụng production hoạt động: kiểm tra lúc khởi động và mỗi giờ; chia lô 100 dự án, tiếp tục mỗi phút nếu còn. Thời gian nhắc thực tế có thể trễ đến lượt kiểm tra; hosting ngủ/tắt ứng dụng sẽ nhận nhắc sau khi chạy lại. Có khóa chống trùng bằng bảng project_progress_reminders trong cùng giao dịch ghi thông báo.
- Thời gian giao diện dùng giờ Việt Nam. Mốc chỉ có tháng/năm được hiểu là cuối kỳ, không tự giả ngày khởi công.

## Triển khai

- Migration bổ sung: `db/migrations/0023_project_progress.sql`, hai bảng project_progress và project_progress_reminders, không sửa hoặc xóa nội dung dự án hiện có.
- Khi khởi động production, next.config.mjs tự áp dụng sau các migration đã có. Kiểm tra log `[project-progress-0023] APPLIED` hoặc `ALREADY_APPLIED`.
- Mặc định chỉ chạy trên database `ketnoixaydungvn_db`. Build không cần kết nối database. Không có biến môi trường mới bắt buộc.
- Ảnh dùng cùng kho dự án đang cấu hình (PROJECT_STORAGE_DRIVER/R2). Tối đa 3 ảnh/cập nhật, 5 MB/ảnh, 10 MB/lượt; tối đa 60 ảnh và 100 MB ảnh tiến độ cho mỗi dự án. Ảnh chờ duyệt chỉ người bán đủ điều kiện và kiểm duyệt được xem. Phục vụ thumbnail WebP, không cache công khai ảnh cần kiểm tra quyền.
- Bản sửa nội dung tạo mới kế thừa giai đoạn đã được duyệt. Nếu tiến độ mới được duyệt sau khi tạo bản sửa và giai đoạn khác nhau, admin phải yêu cầu đối chiếu giai đoạn trước khi duyệt bản sửa đó.
- Đề xuất dựa trên phiên bản không còn công bố không được duyệt; admin yêu cầu bổ sung để người bán gửi lại trên bản hiện hành.

## Kiểm tra trước bàn giao

`node --test tests/projects/progress.test.mjs`

`node tests/projects/progress-integration.mjs` chỉ chạy trên PostgreSQL localhost/construction_marketplace_migration_test, có guard trước khi ghi dữ liệu.

Kiểm tra: xác nhận nhanh, đề xuất và ảnh trước/sau duyệt, chủ sở hữu khác, người bán bị khóa, không tự duyệt, hai lần gửi giống nhau, yêu cầu bổ sung, lọc theo giai đoạn đã duyệt, nhắc không trùng và phiên bản/đơn mua giữ nguyên. Cơ chế nhắc production được kiểm thử bằng gọi cùng hàm xử lý trên database thử, không cần chờ 30/60 ngày.
