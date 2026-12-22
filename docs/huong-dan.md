# Hướng dẫn sử dụng Brainrot

> Áp dụng cho **v2** (22/12/2026). Production: <https://brainrot-blue.vercel.app> (đăng nhập email + mật khẩu).
> Cài đặt, biến môi trường, database: xem [`README.md`](../README.md). Phạm vi và hành vi sản phẩm: [`SPEC.md`](../SPEC.md).
> Sơ đồ là ảnh PNG; nguồn mermaid để sửa nằm cạnh ảnh trong [`images/huong-dan/`](images/huong-dan/) (`*.mmd`).

## 1. Ý tưởng chính

**Mọi việc chỉ nằm ở một chỗ: bảng Tasks.** Thêm hay sửa việc ở trang khác cũng là ghi vào đúng bảng đó.

**Mọi thứ nối với nhau:** bấm tên một việc, mục tiêu, ghi chú, thói quen hay ngày ở bất kỳ trang nào để mở **ngăn chi tiết**
bên phải, trong đó có mọi mục liên quan để bấm đi tiếp (nút Back quay lại).

| Trang | Câu hỏi nó trả lời | Ghi gì vào database |
|---|---|---|
| **Tasks** | Tôi có những việc gì? | Tạo / sửa / xoá task |
| **Today** | Hôm nay làm gì? | Tích xong, đặt Ngày làm, tích thói quen, Daily Log, ý tưởng |
| **Goal** | Tôi đang hướng tới điều gì? | Mục tiêu, Nhìn lại, châm ngôn, thói quen, dời Ngày làm |
| **Journal** | Mấy ngày qua ra sao? | Daily Log của ngày cũ, ý tưởng (chuyển thành việc / ghi chú) |
| **Dashboard** | Tôi đang làm tốt không? | Không ghi gì (chỉ đọc) |
| **Knowledge** | Tôi đã học được gì? | Ghi chú kiến thức, liên kết giữa các ghi chú |
| **Brain** | Mọi thứ nối với nhau thế nào? | Không ghi gì (chỉ xem graph) |

Ba sợi dây nối các phần với nhau:

![Ba sợi dây: Thói quen → Goal → Task → Ngày; Daily Log ghi chú ngày](images/huong-dan/ba-soi-day.png)

Hai ngày của một task — đừng nhầm:

- **Deadline** — ngày **phải xong**. Dùng cho cảnh báo quá hạn, thẻ "Sắp đến hạn", "Deadline 14 ngày tới".
- **Ngày làm** — ngày **định làm**. Dùng để xếp việc vào Today và 7 thẻ ngày. Đổi thoải mái, không ảnh hưởng Deadline.

## 2. Nhịp dùng hằng ngày / tuần / tháng

![Nhịp dùng: Tasks → sáng Today → tối Ghi nhanh → hôm sau; hết tuần Goal Tuần; hết tháng Goal Tháng](images/huong-dan/nhip-dung.png)

### 2.1 Có việc mới → Tasks

1. Gõ tên việc ở ô "Thêm việc mới…".
2. Chọn **Dự án** và **Ưu tiên** (Cao / Vừa / Thấp).
3. Chọn **Deadline** nếu có hạn thật; chọn **Ngày làm** nếu đã biết sẽ làm hôm nào (không chắc thì để trống).
4. Bấm **Thêm** → task được tạo với Trạng thái "Chưa làm".
5. Muốn gắn vào mục tiêu: bấm chấm tròn rỗng cuối dòng rồi chọn. Chỉ hiện mục tiêu Tháng/Tuần hiện tại chưa xong. Gắn rồi thì
   tên mục tiêu hiện ngay dưới tên việc.

Ở trang bất kỳ, bấm **Ctrl+K**, gõ tên rồi chọn "Thêm việc" là xong, không cần mở Tasks.

### 2.2 Buổi sáng → Today

Khối **"Việc hôm nay"** gom mọi việc của hôm nay vào một danh sách, theo thứ tự:

1. **Việc chính** (có ☆): tối đa 3 việc giúp mình tiến gần hơn 1% hôm nay. Bấm **☆** ở một dòng để chọn, bấm lại để bỏ; đủ 3 thì
   ☆ mờ. Sang ngày mới, việc chưa xong mất sao và nằm ở nhóm trễ để chọn lại.
2. **Trễ lịch** (Ngày làm đã qua mà chưa xong) và **hạn hôm nay** chưa xếp: có nút **"Làm hôm nay"**.
3. Các việc còn lại có **Ngày làm = hôm nay**.
4. Chưa xếp gì cả → gợi ý vài việc ưu tiên cao nhất.

Trên màn rộng, cột **Tuần này** bên phải là mục tiêu tuần; **sợi chỉ** nối từng việc với mục tiêu nó phục vụ. Việc chưa nối có chấm
rỗng, bấm để chọn mục tiêu. Mục tiêu chưa có việc hôm nay có nút **"+ việc"**.

Thao tác:

- Tích ô vuông → Trạng thái = **Xong**, Ngày xong = hôm nay. Task gạch ngang tới lần tải lại.
- **Thói quen 7 ngày**: bấm vòng tròn của ngày nào là tích ngày đó, bấm lại để bỏ; vòng cam là hôm nay. Thêm thói quen mới ở
  "Thêm, sửa thói quen" ngay bên dưới. Bấm **tuần / tháng / quý / năm** để xem lâu dài: % ngày làm được, chuỗi dài nhất, và ở
  Quý / Năm là % của từng tháng.

Các phần khác chỉ để xem: dòng đếm ngược dưới lời chào và thẻ **Hạn · 14 ngày** (không lặp việc đã nằm trong danh sách hôm nay).
Thẻ **Kiến thức mới** liệt kê 5 ghi chú mới nhất (bấm tên mở ghi chú đó). Next up (Google Calendar) không có trong sản phẩm.

### 2.3 Buổi tối → Today, Ghi nhanh và Cuối ngày

1. **Ý tưởng**: gõ một dòng → Lưu → nằm chờ ở **Journal → Hộp ý tưởng**, lúc rảnh bấm "Thành việc" hoặc "Thành ghi chú".
2. **Daily Log hôm nay**: ghi Xong / Chưa xong / Học được → Lưu (đã có thì Cập nhật, mỗi ngày một bản ghi).
   Bấm **Nối với…** (hoặc gõ `[[`) để nhắc tới một việc, mục tiêu hay ghi chú: chữ đó thành liên kết hai chiều.
3. **Ngày mai làm**: tích những task định làm ngày mai → đặt Ngày làm = ngày mai. Bỏ tích = bỏ lịch.
   Danh sách gồm task đã xếp ngày mai + task chưa xếp lịch (ưu tiên cao trước).
   Bấm **☆** cạnh tối đa 3 việc để chúng là **việc chính** của ngày mai.
4. Sáng hôm sau các task đó tự lên "Việc hôm nay"; việc nào không làm kịp sẽ thành **trễ lịch**.

### 2.4 Chủ nhật → Goal, chế độ Tuần

1. Bấm **Goal** trên sidebar → chọn **Tuần** (‹ › để đổi tuần, "Hôm nay" để về tuần hiện tại).
2. **Mục tiêu tuần**: thêm 1–3 mục tiêu **Ưu tiên** cho tuần tới (quá 3 có nhắc nhẹ), còn lại để **Thường**.
   Ô **"Thuộc mục tiêu tháng"** cho biết mục tiêu tuần này phục vụ mục tiêu tháng nào (hiện dòng "↑" bên dưới;
   đổi ở menu "⋯" → "Đổi mục tiêu tháng").
3. **7 ngày trong tuần**: mỗi cột là một ngày, gồm:
   - task có **Ngày làm** ngày đó, task **đã xong** ngày đó, task có **Deadline** ngày đó (nhãn đỏ "hạn");
   - ghi chú Xong / Chưa xong của Daily Log ngày đó;
   - % ngày = task xong / tổng (ngày chưa tới hiện "0/n" thay vì % đỏ).
   Việc cần đổi ngày → menu **"Dời sang…"** chọn ngày khác hoặc "Bỏ lịch". Tích xong cũng được ngay tại đó.
4. **Nhìn lại tuần**: 4 câu (làm tốt · bài học · biết ơn · 3 điều tập trung tuần sau) → Lưu.
   Câu 4 sẽ hiện ở đầu khối mục tiêu tuần sau ("Kỳ trước bạn định tập trung: …").

Trên điện thoại 7 cột thành danh sách dọc, ngày hôm nay mở sẵn; bấm tên ngày để mở / đóng.

### 2.5 Đầu / cuối tháng → Goal, chế độ Tháng

1. **Mục tiêu tháng**: thêm như mục tiêu tuần. Menu "⋯" trên dòng mục tiêu để **gắn thói quen + ngưỡng %**
   (mặc định 80%) → mục tiêu **tự xong** khi % ngày làm thói quen trong tháng đạt ngưỡng.
2. **Chia xuống tuần**: dưới mỗi mục tiêu tháng bấm **"+ Chia cho tuần"**, chọn tuần và gõ việc cần làm tuần đó →
   thành mục tiêu tuần con. Dòng "x/y mục tiêu tuần xong" cho thấy tiến độ; mục tiêu tháng vẫn tự tích khi xong.
3. **Các tuần**: số mục tiêu xong của từng tuần trong tháng; bấm để mở tuần đó.
4. **Thói quen**: chuỗi hạt cả tháng (tích được cho hôm nay và ngày đã qua), ngày liền nhau dính thành một hạt dài;
   **Thêm, sửa thói quen** để thêm, đổi thứ tự, ngừng từ tháng sau (lịch sử cũ giữ nguyên).
5. Cuối tháng: **Nhìn lại tháng**.

### 2.6 Đầu quý / năm → Goal, chế độ Quý và Năm

- **Quý** và **Năm**: mục tiêu của kỳ, mỗi mục tiêu chia xuống cấp dưới bằng "+ Chia cho tháng / quý", kèm tiến độ các kỳ con.
- **Năm** có khối "Đường tới mục tiêu" vẽ cả chuỗi từ năm xuống tuần, và **châm ngôn năm** (ô đầu tiên của Nhìn lại năm),
  hiện ở đầu trang Goal và dưới tiêu đề Dashboard.
- Đổi cấp giữ ngữ cảnh: đang xem tháng 10 bấm **Năm** → ra năm của tháng 10.

### 2.7 Xem tổng thể → Dashboard

- Trên cùng là một câu kết luận về tuần này kèm link để sửa đúng chỗ đang yếu, rồi các số chính: việc chưa xong, việc xong
  trong kỳ, việc xếp cho tuần này đã xong, số ngày tới hạn.
- Chọn kỳ **7 / 30 / 90 ngày**; xem thử bằng **dữ liệu mẫu** khi dữ liệu thật còn ít.
- **Task theo dự án** (bấm cột → Tasks lọc dự án đó), **Mục tiêu tháng này**, **Sắp đến hạn** (14 ngày),
  **Nhịp làm & học** (việc xong và ghi chú mới mỗi tuần, 12 tuần), **Nhịp hằng ngày**, **Thói quen**.
- Khối nào chưa có dữ liệu thì gom vào khung **"Chưa đủ dữ liệu"** cuối trang kèm link tới chỗ thêm
  (không tự lấp bằng dữ liệu mẫu). Chế độ Mẫu có một dải thông báo đầu trang và nút "Về dữ liệu của tôi".

### 2.8 Học được gì → Knowledge

1. Lần đầu: vào **Cài đặt → Lĩnh vực**, thêm vài lĩnh vực (vd. Computer Vision, Nhúng, Đồ án). 4 lĩnh vực đầu có màu riêng.
2. Ở **Knowledge**, gõ tên điều vừa học, chọn **Lĩnh vực** và **Mức hiểu** (Mới học / Hiểu / Áp dụng được) → **Thêm**.
3. Bấm **✎** trên ghi chú để thêm **Tóm tắt**, **Nguồn** (link http/https), **Ngày học** và **Liên quan tới**: gõ tìm
   (không cần dấu) rồi chọn ghi chú khác; liên kết là hai chiều.
4. Lọc theo Lĩnh vực / Mức hiểu (nằm trên URL, gửi link là giữ bộ lọc), ô **Tìm** khớp tên và tóm tắt.
5. Xoá ghi chú có nút **Hoàn tác** 8 giây (khôi phục cả liên kết).

5 ghi chú mới nhất hiện ở thẻ **Kiến thức mới** trên Today; số ghi chú mỗi tuần hiện ở **Nhịp làm & học** trên Dashboard.

### 2.9 Nhìn toàn cảnh → Brain

- Graph 3D: mỗi **Lĩnh vực** và **Dự án** là một cụm có tên; ghi chú nối về lĩnh vực, việc chưa xong nối về dự án, các ghi
  chú "liên quan tới" nhau nối bằng sợi cong có hạt chạy. Lĩnh vực là nhân đặc, Dự án là nhân rỗng có khung lưới.
- Kéo để xoay, cuộn để zoom; bấm chip ở chân khung hoặc bấm cụm để bay tới.
- Phím **/** mở ô tìm (không cần dấu) → Enter để bay tới và làm nổi node cùng các node nối trực tiếp; Esc để bỏ.
- Có cả mục tiêu và thói quen; sợi màu cam là liên kết bạn tự tạo. Nút "n mục chưa nối" liệt kê những mục còn đứng một mình.
- Bấm một mục mở ngăn chi tiết của nó.
- Khung Brain luôn nền tối ở cả hai theme để các neuron phát sáng rõ.

### 2.10 Nhìn lại mấy ngày qua → Journal

- Mỗi ngày một dòng: bạn đã viết gì, và sợi chỉ nối ngày đó với việc đã xong, ghi chú đã học, thói quen đã làm.
- Quên ghi hôm qua thì bấm "Ghi nhật ký ngày này" ở đúng ngày đó. Dòng "Học được" bấm **Tạo ghi chú** là thành ghi chú Knowledge.
- **Hộp ý tưởng** ở đầu trang: chuyển thành việc, thành ghi chú, hoặc xoá; đều có Hoàn tác.

## 3. Luồng dữ liệu bên trong

### 3.1 Đọc

- Mọi truy vấn nằm trong `lib/db/` (chỉ chạy ở server) và luôn lọc theo người đang đăng nhập (`userId` lấy từ cookie
  đã ký, không bao giờ từ form hay URL).
- Không có cache dữ liệu: mỗi lần mở trang đọc thẳng Postgres, nên luôn thấy bản mới nhất.

### 3.2 Ghi

Bạn thao tác → giao diện đổi ngay (lạc quan) → Server Action ghi vào Postgres → tải lại trang. Lỗi thì giao diện trả
về như cũ và báo lỗi.

| Thao tác | Server Action | Ghi vào bảng |
|---|---|---|
| Tích task xong | `completeTask` | Tasks: Trạng thái = Xong, Ngày xong = hôm nay |
| Thêm / sửa task | `createTaskAction` / `updateTaskAction` | Tasks: các cột trong form (sửa → mở lại thì bỏ Ngày xong) |
| Làm hôm nay · Dời sang… · Ngày mai làm | `planTaskAction` | Tasks: Ngày làm (hoặc xóa); dời việc có sao thì bỏ sao |
| ☆ "3 việc" | `setTopAction` | Tasks: top_on (+ Ngày làm), tối đa 3 việc / ngày |
| Chia mục tiêu xuống · Đổi mục tiêu cha | `createGoalAction` / `setGoalParentAction` | Goals: parent_id (mục tiêu một cấp trên) |
| Tích thói quen | `toggleHabitDayAction` | habit_days: đúng một thói quen của một ngày |
| Daily Log | `saveDailyLogAction` | Daily Log hôm nay hoặc ngày đã qua: Xong · Chưa xong · Học được |
| Ý tưởng | `addIdeaAction` / `convertIdeaAction` / `deleteIdeaAction` | Ideas: thêm; chuyển thành Tasks / knowledge; xoá |
| Đổi tên một mục | (kèm thao tác đổi tên) | Các chỗ nhắc `[[tên cũ]]` đổi theo nếu tên đó không trùng mục khác |
| Mục tiêu | `createGoalAction` / `updateGoalAction` / `trashGoalAction` | Goals (xóa mềm, hoàn tác trong 8 giây) |
| Nhìn lại / châm ngôn | `saveReflectionAction` | Reflections: 1 bản ghi / kỳ (có thì cập nhật) |
| Thêm / ngừng / đổi thứ tự thói quen | `addHabitAction` / `stopHabitAction` / `moveHabitAction` | Habits |
| Ghi chú kiến thức | `createNoteAction` / `updateNoteAction` / `deleteNoteAction` / `restoreNoteAction` | knowledge, knowledge_links |
| Lĩnh vực | `createFieldAction` / `renameFieldAction` / `deleteFieldAction` | fields |

### 3.3 Mục tiêu "tự xong"

Một mục tiêu được tính là xong khi **một trong ba**:

1. Bạn **tích tay**;
2. Có gắn thói quen và **% ngày làm thói quen trong kỳ ≥ ngưỡng** (tính trên số ngày đã qua của kỳ);
3. Có task gắn (ô Goal khi sửa task) và **tất cả task đó đã Xong**.

Trường hợp 2–3 hiện chip xanh "tự xong" và chip tiến độ (vd. "Tập thể dục 72% / 80%", "2/3 task"); không ghi gì vào
database — chỉ tính lúc hiển thị.

## 4. Câu hỏi thường gặp

| Hỏi | Đáp |
|---|---|
| Không đặt Ngày làm thì task ở đâu? | Ở Tasks; lên Today khi Deadline là hôm nay hoặc khi được gợi ý lúc chưa xếp việc nào. |
| Xóa task thế nào? | Ở Tasks, bấm icon thùng rác cuối dòng (hoặc bấm tên việc rồi bấm Xoá trong ngăn chi tiết): việc biến mất ngay, có thông báo nhỏ với nút **Hoàn tác** 8 giây ở cuối màn hình (rê chuột vào thì dừng đếm; xoá nhiều việc liên tiếp thì mỗi việc một thông báo). |
| Tích nhầm ở Today? | Việc vừa tích vẫn ở nguyên chỗ, gạch ngang: bấm lại ô tích hoặc nút **Hoàn tác** trên thông báo để mở lại. |
| Planner đâu rồi? | Bỏ từ v0.5; `/planner` tự chuyển sang Goal → Tuần. Xếp việc theo ngày bằng **Ngày làm**. |
| Đổi máy / điện thoại có mất dữ liệu không? | Không — mọi dữ liệu nằm trong database (Neon), theo tài khoản. Chỉ lựa chọn giao diện (sáng/tối, Thật/Mẫu, kỳ) lưu theo trình duyệt. |

## 5. Cài đặt và tài khoản

- **Cài đặt** (mục cuối sidebar): tên hiển thị, hạn cần đếm ngược + tên của hạn, **dự án** của riêng bạn (thêm / đổi tên /
  xóa khi không còn việc), **lĩnh vực** (tương tự, xóa khi không còn ghi chú), đổi mật khẩu, xóa tài khoản (xóa **toàn bộ** dữ liệu, không hoàn tác).
- **Đăng xuất**: nút ở chân sidebar.
- Sai mật khẩu **5 lần** trong 15 phút thì email đó bị khóa tạm 15 phút.

### Dành cho Trung: tạo tài khoản cho một bạn

```bash
npm run user:password -- ban@example.com "Tên bạn"
```

Lệnh hỏi mật khẩu (không hiện khi gõ), tạo người dùng mới kèm dự án "Chung". Gửi email + mật khẩu cho bạn, nhắc đổi mật khẩu ở
Cài đặt. Quên mật khẩu: chạy lại đúng lệnh đó với email của bạn để đặt mật khẩu mới. Mỗi người chỉ thấy dữ liệu của mình.
Chống dò mật khẩu cần chạy `npm run db:migrate` một lần (migration `0003`).
