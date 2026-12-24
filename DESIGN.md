---
name: Brainrot
direction: Lịch bloc
updated: 2026-12-22
source: app/globals.css
---

# DESIGN.md: "Lịch bloc"

Brainrot là tờ lịch treo tường xé từng ngày mà nhà nào ở Việt Nam cũng có: số ngày thật to, ngày âm ở dưới, Chủ nhật in đỏ, còn khoảng
giấy trắng để ghi. Mọi màn đều đi ra từ tờ lịch đó: **con số lớn dẫn mắt, việc ghi thẳng lên giấy bằng dòng kẻ**.

Màu và cỡ thật nằm ở `app/globals.css`. File này nói **khi nào dùng gì**; hai bên lệch nhau thì sửa cho khớp ngay.

## Nguyên tắc

1. **Giấy, không thẻ.** Nội dung nằm trực tiếp trên nền trang. Không khung, không thẻ, không bóng đổ, không khối nền màu bao danh sách.
   Nhóm bằng khoảng trắng, dòng kẻ và lề số.
2. **Một dòng một việc.** Dòng chỉ có ô tích, tên và một thông tin ở cột phải (hạn). Mọi thứ khác ở ngăn chi tiết, mở bằng cách bấm tên.
3. **Thêm ở ngay trong danh sách.** Dòng trống có dấu cộng (`AddLine`). Lựa chọn và nút chỉ hiện khi đã gõ chữ.
4. **Không giải thích điều nhìn là biết.** Không câu phụ dưới tên trang, không chữ mẫu "Ví dụ: …", không nhãn lặp lại điều cạnh nó.
5. **To nhỏ rõ ràng.** Số ngày 440px, tên trang 52px, việc quan trọng 23px, chữ thường 17px. Không để mọi thứ cùng cỡ.

## Màu

Hai mực trên giấy trắng. Nền tối là giấy xanh rêu đậm, mực sáng.

| Token | Sáng | Tối | Nghĩa |
|---|---|---|---|
| `background` = `surface` | #ffffff | #10201a | Giấy |
| `foreground` | #16201b | #ecf3ee | Chữ |
| `muted-foreground` | #54625a | #a5b7ac | Chữ phụ, chữ mờ trong ô |
| `line` | #cfd9d3 | #2e4338 | Dòng kẻ |
| `input-border` | #6d7d74 | #7f9488 | Viền ô nhập, ô tích (≥ 3:1) |
| `primary` | #00653c | #63cb95 | Mực xanh: đã làm, đang chọn, nút chính, con số của kỳ này |
| `accent-soft` | #e2f0e7 | #1c3529 | Rê chuột |
| `danger` | #c4161c | #ff857a | Trễ, xoá, lỗi; Chủ nhật ở gáy, tờ lịch và lịch thói quen |
| `band`, `on-band` | #00653c, #fff | #0a4a2f, #fff | Gáy lịch (thanh trên, thanh dưới điện thoại) |
| `day` | mực xanh | mực xanh | Con số của hôm nay; Chủ nhật tự thành đỏ |

- **Chủ nhật:** `data-day="cn"` trên `<html>` đổi `day` và `band` sang đỏ. Ngày Chủ nhật trong
  lịch thói quen cũng màu đỏ. Lề số ở Việc và Nhật ký thì không: ở đó đỏ chỉ có nghĩa là trễ.
- Màu không bao giờ là thông tin duy nhất: "trễ 2 ngày" có chữ, ô đã tích có dấu.
- Chữ đạt AA (4,5:1) ở cả hai theme. Không gradient, không màu thứ ba, không màu theo dự án.

## Chữ

- **Mona Sans** khép hẹp 75%, đậm 900 (`display`, `num`): khối chữ đậm, hẹp như chữ Vinamilk và số trên lịch bloc. Chỉ cho con số lớn, tên trang,
  nhãn lề. Viết hoa chữ đầu, không viết hoa cả dòng. `num` có dòng rất khít nên chỉ dùng cho chữ số. Không dùng cho tên việc, nút, câu văn.
- **Be Vietnam Pro** cho tất cả phần còn lại: 400 thường, 500 mục điều hướng, 600 nhấn. Chỉ tải ba độ đậm này.

| Vai trò | Máy tính | Điện thoại |
|---|---|---|
| Số ngày ở Hôm nay | 440, không quá 47% chiều cao màn | 164 |
| Tên trang (`PageHeader`) | 52 | 38 |
| Lề số | 76 (chữ 34) | 46 (chữ 33) |
| Tên mục tiêu, việc quan trọng, ô viết nhật ký | 23 | 20 |
| Tên việc, chữ thường, ô nhập | 17 | 17 |
| Hạn, chú thích | 15 | 15 |

- Máy tính chỉ dùng các cỡ 15, 17, 23, 34, 52, 76, 440. Cần nhấn thì đậm lên, không thêm cỡ mới.
- Không dùng `tracking-tight`: dấu móc ơ, ư dễ chạm chữ bên cạnh.
- Trang giới thiệu được dùng thêm cỡ 60 (tên trang) và 80 (câu cuối), ngoài ra theo bảng trên.

## Khung

- Gáy lịch 60px ở trên (điện thoại 50px) chứa tên web, năm mục, Tìm, tài khoản. Mục đang mở là một thẻ giấy liền với trang bên dưới.
- Điện thoại: năm mục ở thanh dưới, cùng tên và thứ tự: **Hôm nay, Việc, Thói quen, Mục tiêu, Ghi chép**. Chỉ chữ, không icon.
- **Ngăn chi tiết:** từ 1280px đứng cạnh trang, cả trang co lại 496px nên không gì bị che (`data-shell` trong `app/globals.css`); hẹp hơn thì
  phủ lên trang, phần còn lại mờ đi và bấm vào là đóng.
- Nội dung rộng tối đa 1200, canh lề trái với tên web. Hai bề rộng: 1200 cho Hôm nay, Việc,
  Thói quen, Mục tiêu; `slim` (944) cho Ghi chép và Cài đặt. Hàng có lề số dùng `lane-grid`.

## Mảnh dùng chung

| Mảnh | File | Dùng khi |
|---|---|---|
| Tờ lịch | `components/day-leaf.tsx` | Hôm nay, Đăng nhập, Đăng ký |
| Đầu trang | `components/page-header.tsx`, `period-nav.tsx` | Mọi trang khác; trang theo kỳ thì tên màn trước, kỳ đang xem (23px) nằm giữa nút lùi và tới |
| Lề số | `components/margin-section.tsx` | Nhóm theo ngày, mục tiêu với tiến độ, nhật ký |
| Dòng việc | `components/tasks/task-row.tsx` | Mọi chỗ có việc |
| Dòng thêm | `components/add-line.tsx` | Mọi chỗ thêm mới |
| Chọn một trong vài | `components/text-tabs.tsx`, `LinkTabs` | Chữ, mục đang chọn đậm và gạch chân 3px, dài đúng bằng chữ |

- Bo góc một cỡ 4px. Dòng kẻ 1px, dưới nhóm việc quan trọng 2px đậm.
- Ô tích vuông 24px (việc quan trọng 28, bảng tuần 56), viền 2px, luôn đứng bên trái và luôn nghĩa là "đã xong"; đã tích thì tô mực xanh, dấu tích, tên gạch ngang.
- Nút chính tô mực xanh, cao 44; mỗi trang hiếm khi có quá một nút tô. Nút phụ viền. Chữ bấm được
  (hành động) chỉ một kiểu: đậm 600, mực xanh, không gạch chân; link trong câu văn thì gạch chân.
- **Bấm tên là mở ngăn, sửa trong ngăn, tự lưu.** Không có form sửa trong trang, không có nút "Sửa".
- Vùng chạm từ 44px. Không có gì chỉ hiện khi rê chuột.
- Tiến độ là **con số** ("1/5"), không vòng tròn, không thanh. Thói quen theo quý, năm: tổng "244/355" xanh cạnh tên, rồi
  một hàng cột mực xanh cao theo phần làm được, vạch đứt là mức đủ, cột đang chạy nhạt hơn (`components/habits/trend.tsx`). Mọi nơi viết tiến độ là "a/b", không dùng %.
- Nút Hoàn tác trong dải báo tối màu ở dưới, 8 giây; tên dài trong câu báo thì cắt ở 40 ký tự.

## Câu chữ

- Từ đời thường, không tiếng Anh, không thuật ngữ. Ngắn nhất mà vẫn hiểu.
- Màn trống: một câu hỏi (`components/ask.tsx`) ngay trên dòng thêm, trang nào cũng vậy, không gì khác.
- Nút nói đúng việc nó làm: "Tạo tài khoản", "Dời sang mai".

## Không dùng

Thẻ bo góc có viền, bóng đổ, gradient, kính mờ, viên thuốc màu, icon trang trí, mũi tên sau chữ, nhãn nhỏ phía trên tiêu đề, câu phụ dưới
tiêu đề, vòng tiến độ, thanh tiến độ, lưới ô vuông kiểu GitHub, chuyển động trang trí. Phản hồi 120 đến 220ms, tôn trọng `prefers-reduced-motion`.
