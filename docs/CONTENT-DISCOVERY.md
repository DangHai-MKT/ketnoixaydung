# Liên kết chéo và khám phá nội dung

- Trang `/kham-pha`: đầu mối công khai dẫn đến dự án, doanh nghiệp, chuyên môn, địa bàn và hướng dẫn. Có canonical, metadata, breadcrumb và trong sitemap. Không hiển thị số liệu giao dịch/thống kê thấp.
- Trang chủ, danh sách dự án/danh bạ và footer dẫn đến trang Khám phá.
- Dự án: giữ các tin cùng lĩnh vực; thêm hồ sơ doanh nghiệp công khai theo chuyên môn/địa bàn và các bước tìm hiểu tiếp. Không lấy đơn vị trong privateData để tạo liên kết công khai.
- Doanh nghiệp: đề xuất hồ sơ khác cùng chuyên môn/địa bàn, cơ hội dự án công khai, bộ lọc chuyên môn và hướng dẫn kiểm tra. Gợi ý không phải bằng chứng doanh nghiệp tham gia dự án; phần liên kết dự án theo quyền mua đang có giữ nguyên kiểm tra quyền.
- Tin tức: thêm tối đa bốn bài đã công bố cùng chuyên mục (loại chính bài đang xem), rồi dẫn sang dự án, đối tác và hướng dẫn. Dùng chuyên mục đã công bố của bài, không lấy bản nháp CMS.
- Trang thông tin và hướng dẫn: gắn các bước khám phá nội dung thực tế.
- Các thẻ là liên kết HTML dựng trên máy chủ, tên có nghĩa, không tự chèn link vào từng từ trong nội dung người đăng. Không tạo hàng loạt trang địa phương mỏng; bộ lọc vẫn tuân theo canonical/noindex hiện tại.
- Tối đa bốn gợi ý doanh nghiệp/dự án mỗi nhóm và tám liên kết chủ đề; tự ẩn nhóm không có kết quả. Không prefetch hàng loạt trang gợi ý. Loại liên kết trùng, tự trỏ và đích ngoài không an toàn trong nhóm.
- Sắp xếp dự án thiếu ngày công bố dùng ngày duyệt làm mốc thay thế; không để NULL nổi lên trước dự án mới.
- Không có migration hoặc biến môi trường mới.

## Kiểm tra

- `node --test tests/projects/discovery.test.mjs`: chuyên môn, địa bàn, bộ lọc, giới hạn và đích liên kết an toàn.
- `node tests/projects/discovery-integration.mjs`: chỉ chạy trên database thử localhost; kiểm tra hồ sơ ẩn, bản nháp, nội dung bảo vệ, chủ tin bị khóa và điều kiện gợi ý.
- `node tests/projects/discovery-html.mjs`: kiểm tra localhost đang chạy, HTML có liên kết khi không chạy JavaScript, truy cập trang đích công khai.
- Kiểm tra bố cục máy tính và điện thoại 390 px, tên dài xuống dòng và không tràn màn hình.

Hiệu quả cần theo dõi sau triển khai bằng lượt sang trang tiếp theo, liên hệ/đăng ký và khả năng thu thập trong công cụ quản trị tìm kiếm. Việc thêm liên kết không bảo đảm thứ hạng.
