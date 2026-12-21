# Đề xuất v2 "mọi thứ nối với nhau" — gom từ 5 báo cáo research (22/12/2026)

Trung (22/12/2026): các màn không nối với nhau, giao diện không đẹp, phần thói quen theo ngày giống GitHub.
5 agent research (app ghi chú có liên kết · app kế hoạch ngày · thói quen và nhật ký · mục tiêu / life OS · thiết kế hình ảnh),
sau đó 3 agent chấm chéo. Nguồn là trang hướng dẫn và bài viết của từng app, không ai dùng thử app thật.

## App đã xem và điều đáng lấy

| Nhóm | App | Điều đáng lấy | Nguồn |
|---|---|---|---|
| Ghi chú có liên kết | Obsidian | Backlinks kèm ngữ cảnh, bảng lệnh Ctrl+P | https://obsidian.md/help/plugins/backlinks |
| | Capacities | Ngày là một trang; "Backlinks" cuối mỗi trang | https://docs.capacities.io/reference/dates-and-daily-notes |
| | Tana | Thứ nào cũng có trang và mục "References" | https://outliner.tana.inc/learn/features/nodes-and-references |
| | Anytype, Notion | Gõ `@` hoặc `[[` để nối ngay lúc viết | https://doc.anytype.io/anytype/create/links |
| Kế hoạch ngày | Sunsama | Mục tiêu tuần nằm cạnh việc hôm nay, mờ đi khi hôm nay chưa có việc nào cho nó | https://help.sunsama.com/docs/usage-guides/weekly-objectives |
| | Things 3 | Một danh sách, nhiều khoảng thở, ít khung | https://culturedcode.com/things/support/articles/4001304/ |
| | Todoist | Bấm tên việc mở khung chi tiết tại chỗ | https://www.todoist.com/help/articles/plan-your-day-with-the-todoist-today-view-UVUXaiSs |
| | Akiflow | Nghi thức đầu ngày / cuối ngày, thanh lệnh | https://akiflow.com/features/command-bar/ |
| Thói quen, nhật ký | Streaks | Vòng tròn mỗi ngày, đủ hết thì khác hẳn | https://streaks.app/ |
| | Loop | Bỏ một ngày chỉ giảm nhẹ, không về 0 | https://github.com/iSoron/uhabits/discussions/689 |
| | (Not Boring) Habits | Không phạt, không chuỗi | https://notbor.ing/product/habits |
| | Day One | "Ngày này" năm trước / tháng trước | https://dayoneapp.com/guides/tips-and-tutorials/on-this-day/ |
| Mục tiêu | Griply | Trang của một mục tiêu gom việc, thói quen, mục tiêu con | https://griply.app/help/features/goals |
| | NotePlan | Chuỗi năm → quý → tháng → tuần → ngày | https://noteplan.co/periodic-notes |
| Hình ảnh | Linear | Sidebar chìm, viền nhạt, xám ấm, ít đường kẻ | https://linear.app/now/behind-the-latest-design-refresh |

## Đề xuất (L = nối, N = ngày, H = thói quen, G = mục tiêu, V = hình ảnh)

- L1. Khung chi tiết mở từ mọi nơi (`?xem=task:ID`): việc, mục tiêu, ghi chú, dự án, lĩnh vực, thói quen, ngày. Có mục "Liên kết".
- L2. Nhắc tới nhau bằng `[[Tên]]` trong ghi chú của việc, tóm tắt kiến thức, Daily Log, Nhìn lại; bên kia tự hiện "Được nhắc trong" kèm câu.
- L3. Ctrl+K: tìm mọi thứ, nhảy trang / ngày, thêm việc / ghi chú / ý tưởng.
- L4. Dòng "↑ mục tiêu tuần · mục tiêu tháng" trên mọi dòng việc.
- L5. "Gợi ý nối": thứ có tên xuất hiện trong chữ mà chưa nối, bấm một lần để nối.
- L6. Ý tưởng ghi nhanh có chỗ xem lại và biến thành việc / ghi chú (hiện ghi xong là mất hút).
- L7. "Học được" trong Daily Log lưu thẳng thành ghi chú Knowledge.
- L8. Brain có thêm mục tiêu và thói quen; bấm node mở đúng thứ đó, không mở cả danh sách.
- L9. Graph nhỏ (2D) trong khung chi tiết.
- L10. Bảng `links` chung cho mọi loại (cần migration).
- N1. Màn Journal: mỗi ngày một mục, gộp việc xong, thói quen, Daily Log, kiến thức, ý tưởng.
- N2. Bỏ 4 ô số ở Today; tiêu đề là ngày + một dòng tóm tắt.
- N3. Gộp "3 việc" và "Hôm nay làm" vào một danh sách có mục con.
- N4. Cột "Tuần này" cạnh việc hôm nay: mục tiêu tuần, x/y việc, mờ khi hôm nay chưa có việc nào cho nó, "+ việc".
- N5. Cuối ngày tự liệt kê việc đã xong, không phải gõ lại.
- N6. Xử lý việc trễ hàng loạt ("Dời hết sang hôm nay").
- N7. "Ngày này" 1 tuần / 1 tháng / 1 năm trước ở Journal.
- N8. Ngày trống liên tiếp gộp thành một dòng.
- H1. Bỏ hai lưới kiểu GitHub (Quý, Năm).
- H2. Tuần: hạt trên sợi chỉ, ngày liền nhau dính thành thanh, ngày bỏ không vẽ gì.
- H3. Quý: lịch tháng, mỗi ngày một con dấu tròn chia theo số thói quen, bấm mở ngày đó.
- H4. Năm: sổ đếm theo tháng (nét gạch từng 5), không có mẫu số.
- H5. Today: chỉ thói quen hôm nay, mỗi dòng kèm 7 chấm nhỏ.
- H6. Số lần thay cho % thấp ("3 lần · gần nhất T2").
- H7. "Ngày ngủ sớm xong trung bình bao nhiêu việc" khi đủ ≥ 10 ngày mỗi bên.
- G1. Nối cha con đủ chuỗi tháng → quý → năm (cột `parent_id` đã có).
- G2. Cảnh báo "mục tiêu tuần chưa xếp việc nào".
- G3. "Nhìn lại" có sẵn dữ liệu của kỳ phía trên 4 câu hỏi.
- G4. Mục tiêu đứng trước thói quen ở màn Goal.
- G5. Check-in mục tiêu hằng tuần (cần bảng mới).
- V1. Bỏ giấy kẻ ô, số thứ tự 01–07, nhãn IN HOA, mã T-06 / D-26, `BRAINROT/v1`.
- V2. Bớt khung: danh sách nằm thẳng trên nền, khung chỉ cho thứ nổi.
- V3. Bảng màu xám ấm, một màu cam, sidebar chìm có icon.
- V4. Thang chữ rõ hơn (28 / 16 / 15 / 14 / 12,5).
- V5. Dòng việc: tối đa một nhãn trạng thái; nút sửa / xoá chỉ hiện khi rê chuột hoặc focus.
- V6. Tuần: 7 cột bằng nhau trên một hàng.
- V7. Dashboard: ít khối hơn, bỏ biểu đồ toàn số 0, cột thay vùng bo cong.

## Vòng 2 — ba agent phản biện (22/12/2026)

Ba vai: sản phẩm (hoài nghi), code (tìm chỗ hỏng), mỹ thuật (dựng thử rồi chấm). Điểm: lợi ích / công, thang 5.

| Kết luận | Đề xuất |
|---|---|
| Làm ngay | L1 5/4 · L2 4/4 · L4 5/2 · L6 3/2 · L8 4/2 · N1 4/3 · N2 3/1 · N3 3/2 · N4 4/2 · N5 3/2 · N8 2/1 · H1 4/1 · H2 3/2 · H3 4/3 · H5 3/2 · H6 2/1 · G1 4/3 · G2 2/1 · V1 4/1 · V2 4/3 · V3 4/2 · V4 2/1 · V5 4/2 · V6 3/2 |
| Còn thời gian thì làm | L3 3/3 · L7 3/2 · N6 2/1 · H4 2/2 · G3 3/2 · V7 3/3 |
| Bỏ | L5 (tên tiếng Việt ngắn dễ khớp nhầm) · L9 (trùng Brain) · L10, G5 (cần đổi schema) · N7 (chưa đủ lịch sử) · H7 (mẫu quá nhỏ) · G4 (Trung đã chốt thói quen đứng đầu Goal) |

**Thay đổi lớn sau phản biện**

- Nguyên nhân gốc của "không linking": link cũ mở *danh sách* (`/tasks`, `/knowledge`), không mở *đúng mục*.
- Không ai tự gõ `[[ ]]`: phải có nút "Nối với…" chèn hộ.
- Bỏ "con dấu tháng" và "vạch đếm năm" cho thói quen (vẫn là lưới, chỉ đổi hình). Dùng **một** cách vẽ cho mọi cấp: hạt
  trên sợi chỉ, ngày liền nhau dính thành thanh.
- Bảng màu trắng + xám ấm + cam mà không có gì gánh thì chỉ là bản sao Notion. Nét riêng: **sợi chỉ đỏ**, chỉ vẽ khi có
  liên kết thật trong dữ liệu, không bao giờ để trang trí.
- Lỗi có sẵn tìm được khi soát code: tích thói quen ở một nơi có thể xoá mất tích ở nơi khác (`use-habit-days`); hoàn tác
  xoá việc làm mất sao "3 việc"; ghi chú tạo lúc 0:00–6:59 bị xếp vào hôm trước.
