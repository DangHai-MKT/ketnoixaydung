# Nạp POINT trải nghiệm từ 10,000 VND

- Đơn nạp mới theo tỷ giá 100,000 VND = 1,000 POINT được phép nạp từ 10,000 VND; 10,000 VND nhận 100 POINT.
- Giới hạn trên vẫn là 10,000,000 VND; bước nạp 100 VND, hạn đơn 24 giờ.
- Trang nạp có nút chọn nhanh 10,000 VND và chọn sẵn mức tối thiểu đang áp dụng.
- Máy chủ chỉ nâng mức tối thiểu cho **đơn mới** sau khi xác minh cấu hình lưu trong DB khớp chính sách đã biết. Cấu hình cũ có mức tối thiểu 100,000 VND, đúng tỷ giá hiện tại và các giới hạn còn lại được nhận diện để áp dụng chính sách trải nghiệm mới. Cấu hình khác hoặc chồng lấn vẫn bị từ chối.
- Sự nâng cấp này áp dụng cho chuyển khoản nhận qua SePay Live và mô phỏng SePay Test. Không cần SQL hoặc biến môi trường mới. Lần lưu cấu hình ngân hàng/chính sách tiếp theo ghi phiên bản mới theo mức tối thiểu mới và lưu nhật ký như trước.
- Đơn cũ giữ snapshot tỷ giá, giới hạn và POINT ban đầu; đối soát vẫn đọc snapshot đó. Tỷ giá lịch sử 100,000 VND = 100 POINT tiếp tục được xử lý theo chính sách lịch sử.
- Tạo đơn chưa cộng POINT. Chỉ xác nhận khoản tiền hợp lệ mới ghi sổ; chống cộng trùng và kiểm tra quyền được giữ nguyên.

Kiểm tra:

```powershell
node --test tests/finance/topup.test.mjs tests/finance/purchase.test.mjs tests/number-input.test.mjs
node scripts/test-trial-topup.mjs
npm run typecheck
```

Kiểm tra tích hợp chỉ dùng PostgreSQL localhost `construction_marketplace_migration_test` và tài khoản nhận giả không thể chuyển tiền. Không gọi ngân hàng hoặc chuyển tiền thật.
