---
name: Brainrot (Second Brain Web)
direction: Sợi chỉ
updated: 2026-12-22
source: app/globals.css
---

# DESIGN.md: "Sợi chỉ"

Trang này là sổ tay của một người, không phải bảng điều khiển của một công ty. Thứ đáng nhìn nhất là **việc này phục vụ
mục tiêu nào**. Vì vậy trang gần như chỉ có chữ, khoảng trắng và vạch mảnh; nét vẽ duy nhất nổi lên là sợi chỉ nối việc
với mục tiêu và chuỗi hạt của thói quen.

Màu và cỡ thật nằm ở `app/globals.css`. File này nói **khi nào dùng gì**; hai bên lệch nhau thì sửa cho khớp ngay.

## Màu

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `background` | #ffffff | #191817 | Nền trang |
| `sidebar-bg` | #f5f4f2 | #121110 | Thanh bên |
| `selected` | #eae8e4 | #2c2a27 | Mục đang chọn, dòng đang mở |
| `raised` | #ffffff | #211f1e | Lớp nổi: popover, menu, hộp thoại, toast |
| `surface-muted` | #f3f2ef | #22211f | Rê chuột, khung chờ tải |
| `foreground` | #1d1b19 | #ecebe8 | Chữ chính |
| `muted-foreground` | #5c5852 | #b0aca5 | Chữ phụ |
| `ink-3` | #6f6a63 | #969189 | Chữ nhỏ bên phải dòng, việc đã xong |
| `line` | #ebe9e5 | #2a2826 | Vạch ngăn dòng, mép thanh bên |
| `track` | #dedad4 | #38352f | Rãnh chuỗi hạt, nền thanh tiến độ, viền nút phụ |
| `thread` | #8a847b | #7d776f | Sợi chỉ và nút của nó khi chưa xong |
| `input-border` | #8a847b | #7d776f | Viền ô nhập, ô tích (≥ 3:1) |
| `primary` | #b8430f | #ff9152 | Màu nhấn duy nhất |
| `danger` | #a81e44 | #ff8fa3 | Quá hạn, hạn hôm nay, lỗi, xoá |
| `warning` | #855600 | #e8b35a | Trễ so với ngày đã xếp |

**Màu nhấn chỉ có năm chỗ:** đã xong, hôm nay, focus, nút chính (kèm link hành động), icon của mục đang chọn ở thanh bên.
Chỗ khác cần nổi thì dùng độ đậm chữ. `field-1..4` chỉ dùng trong đồ thị Brain, nơi màu là cách phân nhóm.

Chữ phải đạt AA (4.5:1) ở cả hai theme. Trạng thái luôn có chữ đi kèm, không chỉ có màu.

## Chữ

Một font: Manrope (400, 500, 600, 700). Số trong cột hoặc bảng dùng `tabular-nums`.

| Vai trò | Cỡ / dòng | Độ đậm |
|---|---|---|
| Tiêu đề trang, câu kết luận Dashboard | 28 / 36 | 700 |
| Khối chính của trang | 20 / 28 | 700 |
| Tiêu đề khối | 16 / 24 | 700 |
| Tên việc, tên mục tiêu | 15 / 22 | 500 |
| Chữ thường, ô nhập, nút | 14 / 22 | 400 đến 600 |
| Nhãn phải, chú thích | 12.5 đến 13 / 18 | 400 |

Viết hoa kiểu câu. Đoạn văn dài tối đa 68 ký tự một dòng.

## Khoảng cách và khung

- Khối cách khối 40px trở lên (`gap-10`, `space-y-12`); khoảng trắng là thứ chia khối, không phải viền.
- Dòng danh sách 48px, ngăn bằng `row-sep`. Dòng phụ ở cột hẹp 44px. Mobile: vùng chạm ≥ 40px.
- Bo góc: 4 ô tích và nhãn, 6 control, 10 lớp nổi. Không có mức khác ngoài hình tròn.
- Bóng đổ chỉ cho lớp nổi.
- Thanh bên 232px, icon lucide 16px, thứ tự Today, Tasks, Goal, Journal, Knowledge, Brain, Dashboard; Cài đặt, ngày,
  tên, đổi theme và đăng xuất ở chân. `Ctrl K` mở tìm và thêm nhanh, `Ctrl B` thu gọn.
- Desktop không có thanh trên. Mobile có thanh 48px: menu, tên trang, tìm.
- Không cuộn ngang từ 320px.

## Sợi chỉ

**Một sợi được vẽ ra luôn là một liên kết có thật trong database.** Không vẽ chỉ để trang trí, để dẫn mắt hay để đoán.

Today từ 1280px: máng 92px giữa cột việc và cột mục tiêu tuần.

- Nút việc: chấm đặc 8px. Nút mục tiêu: vòng 10px, nét 2px. Giữa là đường cong bezier.
- Chưa xong: 1.5px màu `thread`. Xong: 2px màu `primary`, chuyển trong 200ms; người dùng tắt chuyển động thì đổi ngay.
- Việc chưa nối: chấm rỗng 6.5px, bấm vào để chọn mục tiêu.
- Quá 8 sợi: chỉ vẽ sợi của dòng đang rê chuột hoặc đang focus.
- Dưới 1280px và ở màn khác: dòng việc cao 64px, dòng thứ hai ghi tên mục tiêu với một móc ngắn phía trước.
- Khối "Liên kết" trong bảng chi tiết dùng cùng cái móc đó. Không kẻ đường chấm dọc suốt danh sách.

Tên của một việc, mục tiêu, ghi chú, thói quen, dự án ở bất kỳ đâu đều là `ItemLink`: bấm là mở bảng chi tiết.

## Chuỗi hạt thói quen

Mỗi thói quen là một rãnh 1px (`track`), ngày làm là một hạt `primary`; các ngày liền nhau dính thành một thanh.

| Chế độ | Bước / hạt / cao dòng (px) | Mobile |
|---|---|---|
| Today, 7 ngày | 34 / 18 / 36 | cả bề ngang / 28 |
| Tuần | 44 / 20 / 40 | 49 / 24 |
| Tháng | 15 / 11 / 40 | 11.4 / 9, chỉ xem |
| Quý | 8.5 / 8 / 30 | chỉ xem |
| Năm | 2.4 / 10 / 30 | chỉ xem |

- Chỗ nào tích được thì ngày chưa làm là vòng rỗng viền `thread`, hôm nay viền `primary`: nhìn là biết bấm vào đâu. Chỗ chỉ xem
  (Quý, Năm) để trống. Ngày tương lai chỉ có rãnh.
- Cột phải ghi "36% · 8/22 ngày" và chuỗi dài nhất; Quý và Năm ghi thêm % dưới từng tháng. Tích được ở Today, Tuần, Tháng.

## Dòng việc

- Một nhãn bên phải, ưu tiên theo thứ tự: quá hạn, hạn hôm nay, tên dự án.
- Xong: tên chuyển `ink-3`, ô tích màu nhấn. Không gạch ngang.
- Nhãn có nền chỉ dành cho quá hạn, hạn hôm nay và trễ lịch (`StatusPill`). Dự án, lĩnh vực, ưu tiên là chữ thường (`Pill`).

## Thành phần dùng chung

| Cần | Dùng |
|---|---|
| Một khối của trang | `Card`: tiêu đề + nội dung, không khung (`focal` cho khối chính) |
| Đầu trang | `PageHeader` |
| Vài con số đầu trang | `Readouts`: một dòng chữ |
| Lọc, đổi kỳ | `FilterRow`, `TextTabs`: tab chữ, mục đang chọn đậm và gạch chân |
| Nút, ô nhập, menu, hộp thoại | `components/ui/*`, không tự viết lại |

Mỗi khối tối đa một nút màu nhấn; nút "Thêm" cạnh ô nhập ở Cài đặt dùng `outline`.

Focus luôn thấy được: vòng `ring` 3px. Chuyển động chỉ cho phản hồi (150 đến 200ms), tôn trọng `prefers-reduced-motion`.

## Số liệu và biểu đồ

- Mở đầu bằng một câu kết luận và link để sửa, rồi mới tới số, rồi tới biểu đồ.
- Mẫu nhỏ thì ghi số đếm ("8/30 ngày"). Chỉ ghi % khi chính mục tiêu đặt ngưỡng theo %.
- Biểu đồ: không khung, không lưới, một trục; cam là đã xong hoặc đang làm, còn lại trung tính. Số ghi thẳng lên cột cao
  nhất và cột cuối, chi tiết ở tooltip. Hai đại lượng khác nhau là hai biểu đồ.
- Trục tối thiểu tới 4 để một việc không trông như đỉnh điểm. Ngày không ghi nhật ký là chấm nhỏ, khác với số 0.
- Thiếu dữ liệu thì nói thiếu gì và chỉ chỗ thêm; không lấp bằng dữ liệu mẫu.

## Không dùng

- Khung, hộp, thẻ bọc nội dung; ô số liệu (stat tile).
- Font mono, nhãn VIẾT HOA nhỏ, đánh số 01 / 02, nền giấy kẻ ô.
- Lưới ô vuông kiểu GitHub cho thói quen.
- Nhãn dự án có màu, chấm màu trước tên dự án.
- Sợi chỉ hoặc chấm nối không ứng với liên kết thật.
- Màu nhấn thứ hai, mã màu viết thẳng trong component, gradient.
