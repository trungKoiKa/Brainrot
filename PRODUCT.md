# Product

<!-- impeccable:product-schema 1 -->

> Bản ghi sản phẩm cho Impeccable (skill thiết kế). Nguồn sự thật về phạm vi là `SPEC.md` (một file hiện hành);
> file này chỉ tóm phần cần cho quyết định thiết kế. Lệch nhau thì SPEC thắng.

## Platform

web

## Users

- **Bất kỳ ai tự đăng ký**, chưa từng nghe tới Brainrot, mở bằng máy tính hoặc điện thoại. Hầu hết thử trong một phút rồi quyết định ở lại hay
  không: vào là phải ghi được việc đầu tiên mà không cần đọc gì.
- **Trung** (chủ dự án) và nhóm bạn của Trung, dùng hằng ngày, có nhiều việc song song.

## Product Purpose

Gom việc, mục tiêu, thói quen và ghi chú kiến thức vào một chỗ, để mở ra là biết hôm nay làm gì, việc nào
sắp tới hạn, đang đi đúng hướng mục tiêu không.

**Thành công:** Trung mở web ≥ 5 ngày/tuần trong 2 tuần liên tiếp (`SPEC.md` mục 1, Trung giữ nguyên 06/11/2026).

## Positioning

**Một chuỗi duy nhất Mục tiêu → Việc → Ngày.** Một kho việc duy nhất; mục tiêu xếp tầng Năm → Quý → Tháng → Tuần và gồm
các việc; việc được xếp vào ngày; thói quen làm mục tiêu tự xong. Notion hay Todoist để người dùng tự
nối các mảnh này; Brainrot nối sẵn. Lý do và phương án đã cân nhắc: `docs/specs/archive/SPEC-v0.5.md`.

## Operating Context

- Mở hằng ngày trên máy tính và điện thoại; cả hai đều dùng đủ.
- Các màn và câu hỏi mỗi màn trả lời: **Hôm nay** (giờ làm gì?) · **Việc** (còn những gì?) · **Thói quen** (tôi có đều không?) ·
  **Mục tiêu** (tôi đang hướng tới đâu?) · **Ghi chép** (đã qua thế nào, học được gì?). Chi tiết: `SPEC.md` mục 5.
- Agent tự quyết và làm tới lúc lên web; Trung xem kết quả (`AGENTS.md` → Quyền tự quyết).

## Capabilities and Constraints

- Dữ liệu ở Postgres (Neon), mỗi người dùng chỉ thấy dữ liệu của mình. Tự đăng ký bằng email + mật khẩu.
- Chi phí 0 đồng: chỉ gói miễn phí (Neon, Vercel Hobby), không dùng API LLM trả phí.
- Ngày giờ theo múi Asia/Ho_Chi_Minh.
- Xoá task là xoá thật nhưng có nút Hoàn tác 8 giây chèn lại đúng như cũ; xoá mục tiêu là xoá mềm (`SPEC.md` mục 5.2, 5.3).
- Bỏ một tính năng thì chỉ bỏ giao diện, giữ dữ liệu cũ.

## Brand Commitments

- Tên: **Brainrot** (Second Brain Web).
- Giao diện tiếng Việt đời thường, kể cả tên màn.
- Có cả theme sáng và tối, mặc định theo hệ điều hành, ghi nhớ lựa chọn.
- Hướng nhìn **Lịch bloc** (22/12/2026): tờ lịch treo tường xé từng ngày của Việt Nam. Số ngày thật to, mực xanh lá, Chủ nhật đỏ, ngày âm;
  không thẻ, không vòng tiến độ, không trang trí. Chi tiết ở `DESIGN.md`.
- Giọng chữ: ngắn, thẳng, đời thường; không văn quảng cáo.

## Evidence on Hand

- Tài khoản demo để chụp ảnh. Dữ liệu thật của người dùng không dùng để minh hoạ.
- Không có lời chứng thực, khách hàng, số liệu người dùng hay báo chí. Không bịa những thứ này.

## Product Principles

1. **Mở ra là biết làm gì.** Mỗi màn trả lời đúng một câu hỏi; câu trả lời nằm ở màn hình đầu, không phải tự lọc.
2. **Một nơi cho mỗi thứ.** Một kho việc; mỗi khái niệm có đúng một màn.
3. **Nối sẵn, không bắt người dùng tự nối.** Mục tiêu, việc, ngày, thói quen liên kết với nhau.
4. **Ít mà dùng hằng ngày.** Ưu tiên điều làm người ta mở web mỗi ngày hơn tính năng mới.

## Accessibility & Inclusion

- Dưới 768px năm mục nằm ở thanh dưới.
- Cả hai theme phải đủ tương phản (AA); màu luôn đi kèm chữ hoặc số.
