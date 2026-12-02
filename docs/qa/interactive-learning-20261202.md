# Interactive learning · 02/12/2026

Checkpoint từ `ba34486`: sửa lỗi audit và triển khai Phase 3. Phase 4–7 chưa triển khai. Không đổi schema DB, dependency hoặc cơ chế cách ly runner.

| Nội dung | Trước | Sau |
|---|---:|---:|
| Bài học tương tác |0|30|
| Câu Việt–Anh |500|500|
| C# gồm 30 debug / SQL |80 / 60|80 / 60|
| Review / design / project / preset |40 / 30 / 25 / 25|40 / 30 / 25 / 25|

`/bai-hoc` liên kết từ menu, lộ trình, cây kỹ năng và concept. Học mới giải thích cơ chế và công việc; ôn nhanh yêu cầu tự nhớ trước đối chiếu; đào sâu thêm cách kiểm chứng và nguồn; tự kiểm tra chỉ nhận metadata/câu riêng, không nhận nội dung giảng hoặc lời giải ví dụ. Lập luận thử ghi rõ chưa lưu. Không ghi sự kiện hoàn thành bài học hoặc tăng mastery khi đọc. Lượt tự kiểm tra dùng `StudySessions`, chấm câu hỏi, trợ giúp, transfer và lịch ôn hiện có. Materials quản lý draft, publish và lịch sử phiên bản.

Hai lỗi P1 đã sửa: lập luận tình huống được tách khỏi đáp án repository; touch drag chặn thao tác pan khi nắm khối SVG bằng listener không passive, giữ pan trên vùng trống. Thêm lọc/phân trang 9 bài cho Coding/SQL, tìm không dấu và giữ query khi quay lại. Nút bắt đầu mock xuất hiện sớm trên mobile. Heading, tiêu đề trang con, kích thước chữ phụ và header/sidebar khi chữ 200% đã chỉnh.

| Kiểm tra trong checkpoint | Kết quả |
|---|---|
| React/TypeScript production build, ESLint |Đạt|
| .NET Release build |Đạt, 0 cảnh báo/lỗi|
| .NET recall, timezone, runner contract/progress |Đạt|
| Repository import: ZIP, phạm vi, đường dẫn, bí mật, fingerprint |Đạt|
| 30 lesson schema, reference/version, DAG, hash manifest |Đạt|
| Chrome UI với API fixture |Đạt: bốn chế độ, 6 chiều rộng × 2 theme × 5 màn hình, 60 ảnh; không có lỗi JS hoặc document overflow|
| Hai lỗi P1 và UX audit với API fixture |Đạt: không mất lập luận; touch từ chữ và rect tới đúng tọa độ; keyboard/reload; pan vùng trống; tìm/lọc/quay lại; mock mobile; chữ 200%|
| Hồi quy SQL/API live mới |Đạt: CI `46858350766`, 13 journey + 19 upgrade; gồm hai lỗi P1 và toàn bộ nhóm lesson|
| Content harness .NET/SQL Server |Đạt: 546 ca thực thi, 500 câu; 0 lỗi/bỏ qua; còn cảnh báo CS8629 trong mã sinh|
| Kiểm định nguồn HTTP và 140 reference Docker |Không chạy lại; dùng bằng chứng versioned của checkpoint trước|
| Impeccable detector trên file UI đã đổi |Đạt, `[]`|

CI lần đầu (`46856345729`) đã qua 546 ca nội dung, 13 journey và 18 upgrade; lesson dừng ở selector chủ đề bị trùng tên truy cập với option trong ô chế độ. Đã gắn nhãn riêng cho hai select và dùng kiểm tra exact. [CI `46858350766`](https://github.com/tungnguyen2k5vp/Interview-Practice/actions/runs/46858350766) trên `2dabaa7` sau đó đạt toàn bộ 19 nhóm upgrade. Không bỏ qua hoặc làm yếu kiểm tra nghiệp vụ. Host QA local không chạy vì quyền ngoài sandbox bị từ chối; kết quả tích hợp đến từ SQL Server cô lập trên CI.

Ảnh bàn giao ghi rõ nguồn. Ảnh fixture dùng seed thật để kiểm frontend; ảnh CI dùng SQL/API và tài khoản QA thật trong database cô lập:

- [Bài học desktop · CI](lessons-desktop.png)
- [Đào sâu SQL mobile tối · CI](lessons-live-mobile.png)
- [Đào sâu DI mobile tối, toàn trang · fixture](lessons-mobile.png)
- [Tự kiểm tra mobile · CI](lessons-check-mobile.png)
- [Bộ lọc bài tập · fixture](exercise-catalog.png)
- [Kéo sơ đồ cảm ứng · CI](diagram-touch.png)

Review UI được thay bằng lượt rà trong luồng chính vì công cụ agent lỗi model. Ảnh desktop/mobile giữ font Lexend, palette xanh, controls và token hiện có; nội dung đọc có measure giới hạn, mode wrap, code cuộn trong khung. Detector không có finding. Thiết bị vật lý, screen reader và provider AI thật chưa được nghiệm thu thêm.

Gate tích hợp trong `web/checks/lessons.mjs` và `web/checks/quality.mjs`, chạy qua `web/checks/upgrade.mjs`. Kiểm mới xác nhận đọc không tăng mastery/activity; response blind không có bài giảng; nộp sai tạo lịch ôn; version cũ bất biến; owner/guest; tạo session lặp; admin JSON/tiên quyết/reference không hợp lệ. **Phase 3 đạt gate; điểm tiếp tục là Phase 4 với 10 mini project**.

Review hoàn tất: `disposition: ship` cho phạm vi UI đã chụp, theo lượt rà thay thế trong luồng chính. Persistence: PRODUCT/DESIGN và token giữ nguyên. Fidelity: font, mặt nền và controls khớp hệ thống hiện có; bố cục đọc giới hạn dòng, mode wrap và code cuộn là thích nghi mobile. Ceiling: đạt yêu cầu Operate/Read cho checkpoint. Material fixes: không còn trong phạm vi ảnh đã kiểm; giữ giới hạn chưa kiểm vật lý/screen reader. Keep: đọc không tạo bằng chứng và tự kiểm tra dùng luồng nộp thật.
