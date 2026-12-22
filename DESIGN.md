---
name: Brainrot
direction: Trăng tròn dần
updated: 2026-12-22
source: app/globals.css
---

# DESIGN.md: "Trăng tròn dần"

Người mới mở web phải biết bấm vào đâu trong 10 giây. Mỗi màn trả lời một câu hỏi, gồm tối đa ba khối. Nét riêng duy nhất là
**vầng trăng đầy dần**: mọi tiến độ (việc hôm nay, thói quen, mục tiêu) đều vẽ bằng một kiểu, nhìn là biết còn thiếu bao nhiêu.

Màu và cỡ thật nằm ở `app/globals.css`. File này nói **khi nào dùng gì**; hai bên lệch nhau thì sửa cho khớp ngay.

## Màu

Ba màu, mỗi màu một nghĩa. Màu không bao giờ là thông tin duy nhất: luôn có chữ hoặc số đi kèm.

| Nghĩa | Token | Sáng | Tối |
|---|---|---|---|
| **Bấm được** | `primary` | #2b4c94 | #a9c2ff |
| **Đã làm xong** | `moon`, viền `moon-edge` | #ffc94d, #946000 | #ffd166 |
| **Trễ, hạn hôm nay, xoá** | `danger` | #b3261e | #ffa39b |

| Token nền và chữ | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `background`, `sidebar-bg` | #edf1f7 | #111828 | Nền trang, thanh bên |
| `surface` | #ffffff | #1a2336 | Khối, ô nhập |
| `surface-muted` | #f4f6fa | #222d43 | Rê chuột, khung chờ |
| `selected`, `accent-soft` | #dbe4f5, #e3eaf8 | #26365c | Mục đang chọn, nút phụ |
| `foreground` | #1b2440 | #edf1fa | Chữ chính |
| `muted-foreground` | #4c5673 | #b3bdd3 | Chữ phụ |
| `line` | #dce2ec | #2d3950 | Viền khối |
| `input-border` | #77829c | #7886a3 | Viền ô nhập, vòng tích (≥ 3:1) |
| `moon-empty` | #dfe5ef | #35425e | Phần trăng chưa sáng |

- Không có chữ màu vàng. Dấu tích trên nền trăng dùng `moon-ink`.
- Theme sáng: trăng bắt buộc có viền `moon-edge` 1,5px, vì vàng trên trắng không đủ tương phản.
- Chữ đạt AA (4,5:1) ở cả hai theme.

## Chữ

Tiêu đề Lexend 600. Chữ đọc Be Vietnam Pro 400, 500, 600 (dấu tiếng Việt rõ). Số trong cột dùng `tabular-nums`.

| Vai trò | Cỡ / dòng |
|---|---|
| Tiêu đề trang | 28 / 36, điện thoại 24 / 32 |
| Tiêu đề khối | 18 / 26 |
| Tên việc, thói quen, mục tiêu | 16 / 24 |
| Chữ thường, nút, ô nhập | 15 / 22 (ô nhập trên điện thoại 16 để không tự phóng to) |
| Chú thích | 13 / 18, nhỏ nhất |

Viết hoa kiểu câu. Đoạn văn tối đa 60 ký tự một dòng.

## Khối và khoảng cách

- Nền trang xám xanh nhạt, nội dung nằm trong khối trắng (`Card`): viền 1px, bo 16, không bóng, đệm 24 (điện thoại 16). Khối cách
  khối 24. Không lồng khối trong khối.
- Bề ngang nội dung tối đa 1080.
- Bo góc: 6 nhãn, 10 nút và ô nhập, 14 lớp nổi, 16 khối, tròn cho ô tích và thẻ chọn.
- Dòng danh sách cao từ 56, không kẻ vạch giữa các dòng, rê vào có nền `surface-muted`. Dòng phụ tối đa hai ý.
- Bóng đổ chỉ cho lớp nổi. Không cuộn ngang từ 320px.

## Nút

- Cao 40, điện thoại 44. Mỗi khối tối đa một nút `default`; phụ dùng `secondary`; nút chữ màu `primary`, đậm, kèm icon.
- Nút Thêm không mờ khi ô trống: bấm vào thì đưa con trỏ tới ô nhập.
- Không có nút chỉ hiện khi rê chuột mà điện thoại không thấy.

## Trăng

`components/moon.tsx`, phần sáng tỉ lệ đúng với giá trị. Luôn cạnh con số ("6/30 ngày", "3 trên 8 việc").

| Chỗ | Cỡ |
|---|---|
| Đầu trang Hôm nay | 72 |
| Mục tiêu | 40 (ở Hôm nay nhỏ hơn) |
| Thói quen theo quý, theo năm | 72, 44 |

- Kỳ chưa tới: vòng nét đứt (`future`). Chưa có gì để tính thì không vẽ trăng, không ghi 0%.
- Tích từng ngày dùng vòng tròn: rỗng là chưa làm và bấm được, vàng có dấu tích là đã làm.

## Điều hướng

Năm mục, cùng tên và thứ tự ở thanh bên (máy tính) và thanh dưới (điện thoại): **Hôm nay, Việc, Thói quen, Mục tiêu, Ghi chép**.
Cài đặt ở chân thanh bên, trên điện thoại là nút ở góc phải trên. `Ctrl K` tìm và thêm nhanh.

## Câu chữ

- Từ đời thường, không tiếng Anh, không thuật ngữ. "Hạn chót", "Làm ngày nào", "từ hôm qua".
- Màn trống: một câu nói mục này để làm gì và một nút làm ngay. Không cảnh báo, không trách.
- Ví dụ trong ô nhập hợp với mọi người: "Gọi điện cho mẹ".

## Không dùng

- Lưới ô vuông kiểu GitHub, thanh tiến độ, ô số liệu, biểu đồ nhiều màu.
- Màu nhấn thứ hai, chấm màu theo dự án, mã màu viết thẳng trong component, gradient.
- Nét vẽ nối giữa các cột. Liên kết viết thành chữ: "Cho mục tiêu X".
- Chuyển động trang trí. Phản hồi 150 đến 200ms, tôn trọng `prefers-reduced-motion`.
