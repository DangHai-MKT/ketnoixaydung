# Kết Nối Xây Dựng — ERD and Drizzle migration package v1.1

## Tên miền vận hành

Tên miền chính thức là `https://ketnoixaydung.vn`. Sau khi trỏ DNS và kích hoạt HTTPS, dùng [cấu hình mẫu](config/production.env.example) để đặt `SITE_URL` cho canonical, sitemap và robots, cùng `BETTER_AUTH_URL` cho đăng nhập và liên kết xác minh. Nếu dùng `www`, chuyển hướng về tên miền chính tại máy chủ.

Giữ URL localhost ở môi trường phát triển và kiểm thử. Nếu đổi địa chỉ gửi email sang tên miền mới, xác minh tên miền trong Resend trước khi cập nhật người gửi trong quản trị.

## Contents
- `docs/ERD.md`: ERD, relationships and integrity rules.
- `docs/MIGRATION-REVIEW.md`: change log and validation status.
- `db/schema/index.ts`: Drizzle schema including payout accounts and idempotency fields.
- `db/migrations/0000_initial.sql`: initial PostgreSQL schema.
- `db/migrations/0001_hardening.sql`: additive hardening migration.
- `db/migrations/meta/_journal.json`: migration journal.
- `tests/smoke.sql`: PostgreSQL smoke test for ledger balancing and immutability.
- `scripts/verify-migration.sh`: applies migrations and smoke test on a disposable DB.

## Important
1. Use a new, separate database. Do not apply to Chợ Miền Quê production.
2. `0000_initial.sql` is retained as baseline; `0001_hardening.sql` adds changes.
3. SQL execution has **not** been run in this environment because PostgreSQL is unavailable. Run the smoke test before acceptance. Schema parity was reviewed statically; a full Drizzle Kit check/generate run remains required. TypeScript checking also requires installing the project's pinned `drizzle-orm` dependencies.
4. Keep custom triggers in reviewed SQL migrations. Inspect generated SQL before applying future migrations.
5. Encrypt payout account numbers at application level; keep encryption keys outside source control.
6. Top-up rate, fee, hold period and seller withdrawal conversion require approved legal/commercial policy before live payments.
7. Do not use `drizzle-kit push` as a production migration strategy.

## Suggested commands
```bash
export DATABASE_URL_TEST='postgresql://...'
./scripts/verify-migration.sh
npx drizzle-kit check
npx drizzle-kit generate
```
The Drizzle Kit commands depend on pinned package versions and a complete migration snapshot. Review generated SQL; do not blindly apply to production.


## URL công khai tiếng Việt — 0018

Trang chi tiết công khai dùng `/du-an/<ten-du-an>` và `/doanh-nghiep/<ten-doanh-nghiep>`.
Tên đường dẫn không dấu, tách từ bằng dấu gạch ngang; trùng tên được thêm số thứ tự.
URL được cấp khi công bố và giữ nguyên khi sửa tên. UUID và các URL của API/đơn mua không thay đổi.
URL chi tiết cũ chuyển hướng HTTP 308 sang URL mới, giữ lại tham số tìm kiếm.

Khi khởi động production, `next.config.mjs` tự chạy `scripts/apply-public-slugs.mjs` trên
`ketnoixaydungvn_db`. Migration `0018_public_slugs.sql` thêm hai cột `public_slug`, chỉ mục,
ràng buộc và trigger; cấp URL cho nội dung đã công khai. Không xóa dữ liệu hoặc sửa UUID/slug cũ.
Không cần thêm biến môi trường. Chỉ khởi động website khi bước này hoàn tất; log mong đợi:
`[public-urls-0018] APPLIED` hoặc `ALREADY_APPLIED`. Lỗi sẽ rollback và chặn khởi động để tránh
website chạy với schema URL chưa đầy đủ. Bộ dữ liệu thử dùng `applyPublicSlugs(client, expectedDatabase)`
với tên cơ sở dữ liệu thử đã xác nhận, không dùng hàm chạy production để thay đích tùy ý.

### Dự án miễn phí (0 POINT)

Người bán có thể chọn Miễn phí hoặc nhập giá 0. Khách đăng nhập nhận quyền xem đúng phiên bản đã duyệt và dùng lại trang Dự án đã mua/hội thoại. Không cần ví có điểm; không tạo bút toán, phí nền tảng hoặc khoản thu người bán. Các đơn trả phí trước đây không thay đổi.

Khi khởi động production, ứng dụng tự áp dụng 0019_free_projects.sql trong transaction với kiểm tra đúng database ketnoixaydungvn_db. Log thành công: [free-projects-0019] APPLIED hoặc ALREADY_APPLIED. Không cần biến môi trường mới. Kiểm thử cơ sở dữ liệu localhost: node tests/finance/free-project-integration.mjs (chỉ cho phép construction_marketplace_migration_test).

### Email xác nhận duyệt người bán

Khi duyệt hồ sơ tại Quản trị người bán hoặc xác thực thủ công vai trò người bán, ứng dụng tạo thông báo seller.approval.confirmed ngay trong transaction phê duyệt. Sau khi transaction hoàn tất, route dùng after để xử lý email; tiến trình production cũng kiểm tra lại hàng đợi mỗi phút. Email này là thông báo kết quả hồ sơ, không phụ thuộc tùy chọn email cập nhật dự án/hồ sơ. Không gửi bù cho các quyết định cũ.

Dùng cấu hình Resend hiện có trong Cấu hình hệ thống (hoặc RESEND_API_KEY/AUTH_EMAIL_FROM) và SITE_URL là tên miền HTTPS chính thức. Email gồm bản văn bản và HTML với nút vào /login?next=%2Fseller. Không gửi mail thật trên localhost/môi trường auth test. Không cần bật NOTIFICATION_EMAIL_ENABLED hay NOTIFICATION_EMAIL_SEND_LIVE cho email xác nhận duyệt này.

Startup production tự tạo các bảng delivery/preferences còn thiếu từ 0020_seller_approval_email.sql; không thay đổi dữ liệu hiện có. Log: [seller-approval-email-0020] APPLIED/ALREADY_APPLIED và [seller-approval-email] ENABLED. Mỗi thông báo dùng một delivery duy nhất, gửi lại với cùng Idempotency-Key, tối đa 4 lần trong cửa sổ 12 giờ. CONFIGURATION_REQUIRED nghĩa là cần kiểm tra cấu hình email hoặc SITE_URL; RETRY_PENDING là chưa xử lý được hàng đợi. accepted là nhà cung cấp nhận yêu cầu, không khẳng định thư đã vào hộp thư đến.

Kiểm thử không gửi email thật: node --test tests/account/notification-email.test.mjs; node tests/account/seller-approval-email-integration.mjs (chỉ PostgreSQL localhost construction_marketplace_migration_test).

### Thông báo admin khi thành viên xác minh email

Migration 0021_verified_member_admin_email.sql thêm trigger ghi thông báo user.registration.verified cùng transaction chuyển users.email_verified từ false sang true. Một audit marker theo user chống gửi lại nếu liên kết được mở lại hoặc email bị chuyển về chưa xác minh rồi xác minh lại. Không gửi bù cho các tài khoản đã xác minh trước khi triển khai. Thao tác xác minh thủ công có chuyển cờ email_verified cũng đi qua cùng cơ chế.

Mỗi tài khoản super_admin đang hoạt động (trừ chính thành viên vừa xác minh) nhận một thông báo. Email có họ tên, email và thời điểm xác minh, cùng nút vào trang quản lý thành viên; tên thành viên được escape khi dựng HTML. Trước khi gửi, worker kiểm tra lại quyền super_admin và trạng thái admin. Dùng hàng đợi/email Resend, SITE_URL và cơ chế thử lại hiện có, không cần thêm biến môi trường. Worker nghiệp vụ xử lý cả email duyệt người bán và email thành viên đã xác minh; log chung hiện là [account-email].

Kiểm thử giả lập: node tests/account/verified-member-admin-email-integration.mjs. Chỉ chạy trên PostgreSQL localhost construction_marketplace_migration_test; không gửi thư thật.

### Kết nối đơn vị tham gia dự án với danh bạ doanh nghiệp

Tại bước Thông tin để bán, người bán đã xác minh tìm doanh nghiệp theo tên, MST hoặc tỉnh/thành (có hỗ trợ không dấu), chọn vai trò và nhập hạng mục. Tối đa 8 đơn vị; vẫn cho nhập tay. companyId chỉ nhận UUID, được kiểm tra với doanh nghiệp công khai tại máy chủ; tên đơn vị được lấy từ bản ghi thực tế. Mối liên hệ được lưu trong project_private_data của từng phiên bản, không đưa vào projection công khai hoặc JSON-LD. Khi một doanh nghiệp tạm ẩn, liên kết cũ trong bản nháp được giữ để người đăng sửa hoặc chuyển sang nhập tay.

Thẻ đơn vị trong nội dung được cấp quyền có nút xem hồ sơ doanh nghiệp và nhãn Do người đăng khai báo. Việc chọn danh bạ không xác minh doanh nghiệp tham gia dự án. Trang doanh nghiệp có mục Các dự án bạn được quyền xem: người mua chỉ thấy snapshot của đơn completed; chủ dự án và người có quyền kiểm duyệt thấy phiên bản công bố được phép xem. Không trả tên dự án, vai trò, hạng mục hay số lượng quan hệ cho khách không có quyền. Danh bạ/liên hệ doanh nghiệp vẫn miễn phí như trước.

Migration 0022_project_company_links.sql chỉ thêm GIN index cho truy vấn companyId trong participants; tự áp dụng production và không đổi dữ liệu hoặc thu phí. Không cần thêm biến môi trường. Log: [project-company-links-0022] APPLIED/ALREADY_APPLIED.

Kiểm thử: node --test tests/projects/company-participants.test.mjs; node tests/projects/company-participants-integration.mjs (chỉ localhost construction_marketplace_migration_test). --seed-ui tạo tài khoản/dữ liệu giả lập và ghi session vào tmp/company-participants-ui, không đưa file này lên Git.
