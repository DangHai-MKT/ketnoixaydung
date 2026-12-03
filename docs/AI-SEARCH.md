# AI Search: nền tảng và kiểm tra sau triển khai

## Phạm vi

- Tóm tắt doanh nghiệp dùng tên, chuyên môn, địa bàn và khu vực nhận việc đang có; không tự tạo chứng chỉ hay xếp hạng.
- Dữ liệu Organization dùng cùng các dữ kiện công khai, có chuyên môn và địa bàn; không lấy thông tin bảo vệ của dự án.
- Dự án thiếu mô tả được tóm tắt từ hợp đồng dữ liệu công khai. Không lấy privateData làm nội dung cho bot.
- Ngày công bố là ngày công bố, không phải ngày kiểm chứng. Chưa có trường ngày kiểm chứng; không tự gán ngày hiện tại để làm mới hồ sơ.
- Trang hướng dẫn kiểm tra thông tin được liên kết từ hồ sơ và có trong sitemap qua danh sách trang biên tập.
- Quy tắc cho OAI-SearchBot, Googlebot, Bingbot giữ nguyên giới hạn API và khu vực tài khoản. Không thay đổi chính sách GPTBot.

## Kiểm tra website đang chạy

Chạy `node scripts/check-ai-search.mjs https://ketnoixaydung.vn /doanh-nghiep/SLUG-THAT /du-an/SLUG-THAT` (thay bằng hai trang đang công bố).

Kiểm tra robots, sitemap, trang danh sách và hai trang chi tiết trả 200; HTML có H1, canonical và JSON-LD phù hợp; trang công khai không noindex; không có trang xác minh bot thay cho nội dung. Script chỉ ghi trạng thái, không ghi nội dung hồ sơ hoặc khóa bí mật.

Việc giả user-agent không chứng minh IP thật của crawler được phép qua tường lửa. Dùng kiểm tra URL trực tiếp trong Google Search Console/Bing Webmaster Tools và nhật ký truy cập của hosting để xác nhận. Không tắt tường lửa toàn bộ để cho bot truy cập. Đối chiếu IP bot theo tài liệu chính thức nếu cần cấu hình.

## Đo lường

1. Xác nhận quyền sở hữu tên miền trong Search Console và Bing Webmaster Tools, gửi sitemap.xml.
2. Kiểm tra GA4 đang nhận page_view và nguồn truy cập; theo dõi nguồn chatgpt.com/utm_source=chatgpt.com và các nguồn AI thực tế khác.
3. Theo dõi lượt vào trang doanh nghiệp/dự án, liên hệ và đăng ký. Không gửi số điện thoại, email hoặc nội dung riêng tư làm tham số sự kiện.
4. Xem báo cáo AI Performance nếu tài khoản Bing có hỗ trợ. Ghi kết quả theo tháng, không cam kết có trích dẫn ngay sau triển khai.

## Kết quả kiểm tra ngày 03/12/2026

Website đang chạy (trước khi triển khai thay đổi này): robots.txt, sitemap.xml, /find-partners và hai trang mẫu bên dưới đều trả HTTP 200 cho user-agent trình duyệt, OAI-SearchBot, Googlebot và bingbot. Không thấy trang challenge trong phản hồi. Ba trang HTML có H1, canonical, JSON-LD và không có noindex trong meta robots.

- /doanh-nghiep/thi-cong-nha-tron-goi-hk-cons-cong-ty-tnhh-xay-dung-hk-cons-bac-ninh
- /du-an/du-an-duoc-pham-cua-cong-ty-tavada-pharma-tay-ninh

Đây là thử phản hồi HTTP với tên bot, chưa xác nhận quyền sở hữu Search Console/Bing hoặc truy cập từ IP thật của crawler. Cần chạy lại sau triển khai; chưa có số liệu trích dẫn AI hoặc chuyển đổi khách hàng.

## Nội dung tiếp theo

Ưu tiên hoàn thiện chuyên môn, địa bàn, năng lực và bằng chứng của hồ sơ thật. Chỉ mở trang tổng hợp chuyên môn/địa phương khi đủ dữ liệu có ích; không lập chỉ mục hàng loạt tổ hợp bộ lọc. Chứng chỉ, dự án tiêu biểu và ngày kiểm chứng cần quy trình xác minh trước khi gắn nhãn.

## Tài liệu chính thức

- https://developers.google.com/search/docs/appearance/ai-features
- https://developers.openai.com/api/docs/bots
- https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c
