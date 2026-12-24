# Phân nhóm, lưu/so sánh và trang đối tác địa phương

- Tìm đối tác có bốn nhóm: Nhà thầu, Đội thi công, Nhà cung cấp, Tư vấn–thiết kế. Nhóm được lưu tại `partner_companies.profile.partnerType`. Hồ sơ chưa được phân nhóm được lọc theo chuyên môn khai báo, không tự cấp dấu xác minh.
- Đại diện doanh nghiệp chọn nhóm khi gửi cập nhật năng lực, vẫn qua duyệt. Admin có thể chọn tối đa 100 hồ sơ trong Danh bạ doanh nghiệp để phân nhóm. Nếu có bản cập nhật đang chờ, cần xử lý trước; mọi lần phân nhóm có audit.
- Thành viên đã xác minh email có danh sách riêng tại `/account/companies/saved`, tối đa 200 doanh nghiệp. Lưu/bỏ lưu dùng trạng thái đích, chống gửi trùng và kiểm tra quyền hiện tại.
- So sánh công khai tối đa ba hồ sơ đang công bố, tại `/find-partners/compare?ids=...`. Chọn so sánh được giữ trong phiên trình duyệt; danh sách lưu theo tài khoản. Hồ sơ bị ẩn không được trả trong kết quả so sánh. Trang lưu và so sánh có `noindex`.
- `/doi-tac` dẫn đến các trang chuyên môn–địa phương: cơ điện, PCCC, kết cấu thép, nhà xưởng. URL dùng tiếng Việt không dấu. Chỉ địa bàn có ít nhất ba hồ sơ phù hợp đang công khai mới có trang và được đưa vào sitemap. Nội dung hướng dẫn riêng theo chuyên môn; không tạo trang rỗng hàng loạt.
- Các trang địa phương có canonical, Open Graph, BreadcrumbList và CollectionPage/ItemList theo cấu hình SEO hiện có. Localhost và môi trường kiểm thử tiếp tục không lập chỉ mục.

## Triển khai

Ứng dụng tự áp dụng `0025_company_discovery.sql` khi khởi động production, sau migration doanh nghiệp 0024. Runner chỉ chấp nhận database `ketnoixaydungvn_db`, có transaction và khóa migration. Không cần biến môi trường mới.

## Kiểm tra

`node scripts/test-company-discovery.mjs` kiểm tra trên PostgreSQL cô lập theo `.env.test.local`, tạo rồi dọn fixture. `--preview` giữ hồ sơ minh họa và tạo tài khoản cục bộ để kiểm tra giao diện. Sau khi mở localhost 3103 dùng cùng database, chạy `node scripts/test-company-discovery-http.mjs`.

Các bài kiểm liên quan: `node --test tests/projects/company-search.test.mjs tests/projects/discovery.test.mjs tests/projects/company-edit.test.mjs`. Luồng nhận quyền quản lý và duyệt năng lực tiếp tục được kiểm bằng `node scripts/test-company-workspace.mjs`.
