# Tuyển dụng doanh nghiệp

## Đường vào

- Trang công khai: `/tuyen-dung`, chi tiết `/tuyen-dung/<ten-cong-viec>-<id>`.
- Tài khoản → Tin tuyển dụng của tôi: `/account/recruitment`.
- Quản trị → Duyệt tin tuyển dụng: `/admin/recruitment` (Kiểm duyệt nội dung hoặc Quản trị cấp cao).
- Hồ sơ doanh nghiệp công khai có mục “Đang tuyển dụng” khi có tin còn hiệu lực.
- Trong hồ sơ doanh nghiệp đang quản lý có liên kết “Quản lý tuyển dụng”.

## Quy tắc

Đăng miễn phí. Người đăng phải có email đã xác minh và là đại diện được cấp quyền trong `company_owners`. Hồ sơ công ty phải được công bố. Không tự tạo hoặc cấp quyền đại diện khi đăng tuyển.

Tin mới và mọi sửa đổi/gia hạn đều ở trạng thái chờ duyệt; nội dung sửa chưa duyệt không hiển thị công khai. Quản trị không được tự duyệt tin của mình. Mỗi thao tác dùng phiên bản để ngăn ghi đè hoặc duyệt bản cũ.

Admin được thông báo trong website khi có tin mới hoặc báo cáo vi phạm. Doanh nghiệp được thông báo kết quả duyệt, yêu cầu bổ sung hoặc admin dừng tin. Không gửi email tuyển dụng tự động ở giai đoạn này.

Ứng viên liên hệ bằng điện thoại, Zalo hoặc email được doanh nghiệp cung cấp. Không lưu CV hoặc nhận hồ sơ ứng viên trên máy chủ. Tin chỉ có điện thoại vẫn ứng tuyển được; email và Zalo là tùy chọn.

Hạn ứng tuyển tính đến 23:59:59 giờ Việt Nam. Tin hết hạn, đã dừng, chưa duyệt, công ty bị ẩn hoặc đại diện không còn đủ điều kiện sẽ không xuất hiện trong tìm kiếm, chi tiết và sitemap. Không cần tác vụ định kỳ. Gia hạn và tuyển lại gửi duyệt lại.

SEO gồm tiêu đề, mô tả, canonical, chia sẻ mạng xã hội, sitemap và JobPosting ở trang chi tiết đang tuyển. JobPosting không đặt trên trang danh sách và không xuất dữ liệu của tin hết hạn. Không bảo đảm Google sẽ hiển thị kết quả tuyển dụng đặc biệt.

## Triển khai Vibe Host

Không thêm thư viện hay biến môi trường mới. `scripts/apply-recruitment.mjs` chạy sau các bước nâng cấp doanh nghiệp hiện có khi ứng dụng production khởi động, không chạy trong build. Script chỉ chấp nhận `ketnoixaydungvn_db`, dùng giao dịch và khóa tư vấn, có thể chạy lại; SQL chỉ tạo bảng/index mới, không xóa dữ liệu.

Tệp SQL: `db/migrations/0026_recruitment.sql`. Khi triển khai, kiểm tra log `[recruitment-0026] APPLIED` hoặc `ALREADY_APPLIED`. Nếu nâng cấp không thành công, không bỏ qua lỗi bằng cách thay đổi tên database hoặc vô hiệu hóa kiểm tra đích.

## Kiểm tra cục bộ

`node --test tests/recruitment/model.test.mjs`

`node scripts/test-recruitment.mjs`

`npm run typecheck`

`npm run build`

Kiểm tra tích hợp chỉ dùng `.env.test.local`, bắt buộc host loopback và database `construction_marketplace_migration_test`. Dữ liệu kiểm thử được tạo với ID riêng và dọn sau khi chạy; `--preview` giữ dữ liệu minh họa ở database cục bộ để xem giao diện, thông tin đăng nhập chỉ lưu tại `tmp/recruitment/preview.json` (không đưa lên kho).

Trước khi phát hành: đăng tin bằng đại diện đã xác minh → kiểm tra thông báo admin → duyệt → xem tin/ứng tuyển → sửa và duyệt lại → dừng hoặc hết hạn → xác nhận tin không còn hiển thị công khai.
