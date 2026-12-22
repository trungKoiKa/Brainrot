# Product

<!-- impeccable:product-schema 1 -->

> Bản ghi sản phẩm cho Impeccable (skill thiết kế). Nguồn sự thật về phạm vi là `SPEC.md` (một file hiện hành);
> file này chỉ tóm phần cần cho quyết định thiết kế. Lệch nhau thì SPEC thắng.

## Platform

web

## Users

- **Chính: Trung**, sinh viên năm 4 PTIT (IoT/Nhúng), làm đồ án (hạn 06/12/2026) và thực tập cùng lúc. Có nhiều việc
  song song, làm việc này thì rơi việc kia. Mở web trên máy tính để biết hôm nay làm gì, tuần này ra sao, đang hướng tới
  mục tiêu nào. (Trung xác nhận 06/11/2026.)
- **Nhóm ~20 bạn** của Trung, mỗi người một tài khoản email + mật khẩu do Trung tạo, dữ liệu riêng (mở từ 10/11/2026).
  Từ v3, thiết kế ưu tiên **người mới**: mở ra 10 giây phải biết làm gì, có 3 bước đầu.

## Product Purpose

Gom việc, mục tiêu, thói quen và ghi chú kiến thức vào một chỗ, để mở ra là biết hôm nay làm 3 việc gì, deadline nào
sắp tới, đang đi đúng hướng mục tiêu không.

**Thành công:** Trung mở web ≥ 5 ngày/tuần trong 2 tuần liên tiếp (`SPEC.md` mục 1, Trung giữ nguyên 06/11/2026).

## Positioning

**Một chuỗi duy nhất Mục tiêu → Việc → Ngày.** Một kho việc duy nhất; mục tiêu xếp tầng Năm → Quý → Tháng → Tuần và gồm
các việc; việc được xếp vào ngày; thói quen làm mục tiêu tự xong. Notion hay Todoist để người dùng tự
nối các mảnh này; Brainrot nối sẵn. Lý do và phương án đã cân nhắc: `docs/specs/archive/SPEC-v0.5.md`.

## Operating Context

- Mở hằng ngày trên máy tính và điện thoại; cả hai đều dùng đủ.
- Các màn và câu hỏi mỗi màn trả lời: **Hôm nay** (giờ làm gì?) · **Việc** (còn những gì?) · **Thói quen** (tôi có đều không?) ·
  **Mục tiêu** (tôi đang hướng tới đâu?) · **Ghi chép** (đã qua thế nào, học được gì?). Chi tiết: `SPEC.md` mục 5.
- Trung dành ≤ 2 giờ/tuần cho dự án; agent viết code, Trung review và test.

## Capabilities and Constraints

- Dữ liệu ở Postgres (Neon), mỗi người dùng chỉ thấy dữ liệu của mình. Đăng nhập bằng email + mật khẩu (không Google).
- Chi phí 0 đồng: chỉ gói miễn phí (Neon, Vercel Hobby), không dùng API LLM trả phí.
- Ngày giờ theo múi Asia/Ho_Chi_Minh.
- Xoá task là xoá thật nhưng có nút Hoàn tác 8 giây chèn lại đúng như cũ; xoá mục tiêu là xoá mềm (`SPEC.md` mục 5.2, 5.3).
- v3 bỏ Dashboard và Brain 3D (`SPEC.md` mục 14).
- Không tự thêm tính năng ngoài SPEC; yêu cầu mới ghi vào Follow-ups của plan đang chạy.

## Brand Commitments

- Tên: **Brainrot** (Second Brain Web).
- Giao diện tiếng Việt đời thường, kể cả tên màn.
- Có cả theme sáng và tối, mặc định theo hệ điều hành, ghi nhớ lựa chọn.
- Hướng nhìn **Trăng tròn dần** (22/12/2026, thay "Sợi chỉ"): khối trắng trên nền xám xanh, ba màu ba nghĩa, tiến độ là vầng trăng đầy dần. Chi tiết ở `DESIGN.md`.
- Giọng chữ: ngắn, thẳng, đời thường; không văn quảng cáo.

## Evidence on Hand

- Dữ liệu thật của Trung trên production; tài khoản demo để chụp ảnh.
- Không có lời chứng thực, khách hàng, số liệu người dùng hay báo chí. Không bịa những thứ này.

## Product Principles

1. **Mở ra là biết làm gì.** Mỗi màn trả lời đúng một câu hỏi; câu trả lời nằm ở màn hình đầu, không phải tự lọc.
2. **Một nơi cho mỗi thứ.** Một kho việc; mỗi khái niệm có đúng một màn.
3. **Nối sẵn, không bắt người dùng tự nối.** Mục tiêu, việc, ngày, thói quen liên kết với nhau.
4. **Ít mà dùng hằng ngày.** Ưu tiên điều làm Trung mở web mỗi ngày hơn tính năng mới.

## Accessibility & Inclusion

- Dưới 768px thanh bên thành thanh dưới năm mục.
- Cả hai theme phải đủ tương phản (AA); màu luôn đi kèm chữ hoặc số.
