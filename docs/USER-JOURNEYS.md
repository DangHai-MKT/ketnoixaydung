# Rà soát hành trình người dùng

## Các điểm đứt đã sửa

| Hành trình | Vấn đề | Cách tiếp tục sau cập nhật |
|---|---|---|
| Nhận doanh nghiệp | Layout tài khoản chuyển về đăng nhập/xác minh nhưng làm mất công ty đang chọn | Giữ đường dẫn đầy đủ qua đăng nhập, đăng ký và xác minh email |
| Tìm công ty của mình | Phải mở hồ sơ rồi tự tìm nút nhận doanh nghiệp | Chế độ tìm doanh nghiệp của tôi có hướng dẫn và nút nhận ngay trong danh sách; giữ chế độ khi lọc |
| Đăng ký để nhận doanh nghiệp | Phải chọn giữa mua/bán dù mục tiêu là quản lý công ty | Hiển thị đúng hành trình công ty và bỏ lựa chọn mua/bán trong trường hợp này |
| Gửi xác minh | Về danh sách chung, không rõ đã gửi hay phải làm tiếp | Chuyển đến trang theo dõi riêng, báo gửi thành công, tự kiểm tra trạng thái khi đang chờ |
| Mở lại yêu cầu | Có thể thấy lại form gửi yêu cầu dù đã gửi hoặc đã được duyệt | Yêu cầu chờ dẫn về trạng thái hiện có; đã có quyền dẫn thẳng đến quản lý |
| Bổ sung hồ sơ | Phản hồi không có nút sửa và phải nhập lại | Nút bổ sung trực tiếp; giữ vị trí, điện thoại và căn cứ đã gửi để chỉnh sửa |
| Duyệt doanh nghiệp | Thông báo trỏ về danh sách chung | Thông báo duyệt mở đúng công ty; phản hồi mở đúng hồ sơ xác minh |
| Quản lý công ty | Khó tìm nơi quản lý và bước tiếp theo | Một trang “Doanh nghiệp của tôi”, các nút quản lý hồ sơ và đăng tuyển theo từng công ty |
| Đăng tuyển | Chưa có quyền đại diện thì quay lại danh bạ không có hướng dẫn | Đi theo cùng luồng thiết lập công ty; nếu đã gửi xác minh thì mở hồ sơ đang chờ |
| Đăng tuyển từ công ty | Phải chọn lại công ty | Chọn trước đúng công ty đã xác minh, backend vẫn kiểm tra quyền sở hữu |
| Đăng dự án | Chưa có quyền bán có thể bị đưa tới trang từ chối | Hướng dẫn qua đăng ký/theo dõi hồ sơ nhà cung cấp; API vẫn kiểm tra quyền seller |
| Gửi nhu cầu hợp tác | Có thể mất mã công ty sau đăng nhập hoặc mở URL thiếu tham số | Giữ công ty qua xác thực; thiếu công ty thì có hướng dẫn chọn đơn vị |
| Mua dự án → nạp điểm | Sau nạp chỉ thấy ví, mất đường về dự án | Giữ đường dẫn dự án trong quá trình tạo đơn và có nút quay lại trong thông báo nạp thành công |
| Tìm việc → ứng tuyển | Đã có gọi/Zalo/email trực tiếp | Giữ cách liên hệ trực tiếp; không bắt tạo hồ sơ ứng viên hoặc tài khoản bán thông tin |

## Nguyên tắc bảo vệ quyền

- Proxy chỉ truyền đường dẫn yêu cầu, ghi đè header cùng tên từ bên ngoài, không tự cấp quyền.
- `pageReturnTo` giới hạn phạm vi đường về; xác thực và quyền vẫn được kiểm tra trên server cho từng trang/dịch vụ.
- Hồ sơ xác minh chỉ chủ hồ sơ được xem. Link UUID không tạo quyền truy cập.
- Chức năng doanh nghiệp vẫn đòi hỏi email đã xác minh như dịch vụ hiện hành; phê duyệt truy cập tài khoản thủ công không thay email đã xác minh của các chức năng này.
- Không tự cấp vai trò bán thông tin khi được quản lý doanh nghiệp.
- Các thay đổi nạp điểm chỉ là liên kết điều hướng. Không thay giá, tỷ giá, số dư, xác nhận thanh toán, chi trả hoặc bút toán.
- Đường quay lại từ nạp điểm chỉ nhận trang chi tiết dự án nội bộ, không nhận website ngoài hoặc trang quản trị.
- Trang cá nhân, yêu cầu xác minh và dữ liệu theo dõi vẫn `noindex`.

## Kiểm tra

- `node --test tests/auth/policy.test.mjs tests/recruitment/model.test.mjs tests/projects/site-seo.test.mjs`
- `node scripts/test-company-workspace.mjs`
- Khởi động môi trường kiểm thử qua `node scripts/test-auth-integration.mjs --serve`, sau đó `node scripts/test-user-journeys.mjs` (HTTP localhost:3102).
- `npm run typecheck` và `npm run build`.

Các script cơ sở dữ liệu chỉ chấp nhận host loopback và `construction_marketplace_migration_test`. `--preview` giữ các tài khoản minh họa cục bộ để kiểm tra giao diện, không đưa `tmp/` hoặc thông tin đăng nhập lên kho.

Phạm vi đợt này tập trung các luồng chính nêu trên. Không thay quy trình xét duyệt, xử lý tranh chấp, chi trả/rút tiền hoặc xây hệ thống quản lý hồ sơ ứng viên.

## Triển khai

Không có migration hoặc biến môi trường mới. Cần đưa `proxy.ts` cùng các tệp thay đổi lên kho để bảo toàn đường dẫn qua layout. Thư mục `tmp/` và các dữ liệu minh họa không thuộc bản triển khai.
