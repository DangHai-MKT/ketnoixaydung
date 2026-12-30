# Nhóm doanh nghiệp và chuyên môn / dịch vụ

- Một doanh nghiệp có một nhóm đối tác chính (`partnerType`) và nhiều chuyên môn (`specialties`). Nhóm thể hiện loại đơn vị; chuyên môn thể hiện công việc khách hàng đang cần.
- Chuyên môn được chọn bằng các ô tích. Các khóa cũ như `construction`, `steel`, `industrial`, `design` được giữ để liên kết đã chia sẻ tiếp tục hoạt động.
- Danh mục có xây dựng dân dụng, công nghiệp/nhà xưởng, sửa chữa/cải tạo/bảo trì, cầu đường, thi công cọc, nền móng/tầng hầm, nhà thép tiền chế, máy móc/thiết bị và các dịch vụ liên quan.
- Bản cập nhật của doanh nghiệp vẫn qua quy trình admin duyệt. Danh sách chuyên môn đề xuất hiển thị cho người duyệt; trang công khai và tìm kiếm tiếp tục dùng bản đã duyệt cho đến khi có quyết định.
- Các lựa chọn được lưu trong JSON hồ sơ hiện có, ở `profile.specialties` dưới dạng chuỗi JSON chứa mảng khóa. Không cần thêm bảng, chạy SQL hoặc thêm biến môi trường.
- Hồ sơ cũ chưa chọn chuyên môn vẫn tìm theo nội dung `trade` và `work`; không tự ghi đè hoặc tự phân loại lại dữ liệu đã nhập. Khi doanh nghiệp đã khai báo chuyên môn, bộ lọc ưu tiên đúng các lựa chọn đã được duyệt.
- Trang tìm kiếm ưu tiên “Bạn cần làm việc gì?”; nhóm doanh nghiệp nằm trong bộ lọc bổ sung. Danh sách, chi tiết và so sánh cùng sử dụng nhãn tiếng Việt từ danh mục chung.

Kiểm tra:

```powershell
node --test tests/projects/company-search.test.mjs tests/projects/company-edit.test.mjs
node scripts/test-company-specialties.mjs
npm run typecheck
```

Kiểm tra tích hợp chỉ dùng PostgreSQL localhost `construction_marketplace_migration_test`, tạo hồ sơ và tài khoản giả. Không chạy migration, gửi email hoặc thay đổi website thật. `--preview` giữ thêm tài khoản minh họa để xem giao diện tại localhost.
