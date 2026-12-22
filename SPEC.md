# SPEC — Brainrot (Second Brain Web)

> **Nguồn sự thật duy nhất về phạm vi và hành vi sản phẩm.** Viết lại ngày 11/11/2026 bằng cách gộp `SPEC` v0.1 → v1.0;
> chỗ các bản cũ nói khác nhau thì lấy quyết định mới nhất của Trung. Bản cũ giữ nguyên văn ở `docs/specs/archive/`
> (comment trong code trỏ tới mục của file này, kiểu "SPEC.md mục 5.3").
> Mọi thay đổi phạm vi phải được Trung đồng ý và ghi vào file này trước khi code.
>
> **Trạng thái:** **v2 "Sợi chỉ"** (22/12/2026): mục 1–9 tả sản phẩm hiện tại, mục 13 tả phần liên kết giữa các màn.
> Mục 10 và 12 là bản ghi phạm vi v1.1, v1.2 đã xong (`docs/plans/completed/`).

## 1. Mục đích và ràng buộc

Trung (sinh viên năm 4, làm đồ án và thực tập cùng lúc) có nhiều việc song song, làm việc này thì rơi việc kia.
Brainrot gom việc, mục tiêu, thói quen (và kiến thức, ở v1.1) vào một chỗ: mở ra là biết hôm nay làm gì, tuần này ra
sao, đang hướng tới điều gì.

**Tiêu chí thành công:** Trung mở web ≥ 5 ngày/tuần trong 2 tuần liên tiếp.

| Ràng buộc | Giá trị |
|---|---|
| Người dùng | Trung + nhóm ~20 bạn; mỗi người một tài khoản, dữ liệu riêng |
| Thời gian của Trung | ≤ 2 giờ/tuần (duyệt, test, tự điền secret) |
| Chi phí | 0 đồng: Neon free, Vercel Hobby, không dùng API LLM trả phí |
| Thiết bị | Desktop-first (≥ 1280px là chuẩn); mobile không vỡ layout, vùng bấm ≥ 40px |
| Ngôn ngữ | Giao diện tiếng Việt; giữ tên màn Today / Tasks / Goal / Journal / Knowledge / Brain / Dashboard |
| Múi giờ | Asia/Ho_Chi_Minh cho mọi phép tính ngày |

**Mô hình nghiệp vụ:** một chuỗi **Goal → Task → Ngày**. Tasks là kho việc duy nhất (màn khác thêm hay sửa việc cũng là
ghi vào đúng kho đó, không có việc riêng của từng màn); Goal gồm các Task; Task xếp vào ngày bằng **Ngày làm** (ngày định làm, khác **Deadline** là ngày phải xong); thói quen
làm Goal tự xong.

## 2. Kiến trúc

```
Trình duyệt ──► Next.js trên Vercel (Server Components + Server Actions)
                   ├── proxy.ts: chưa có cookie hợp lệ → /login?next=<trang đang mở>
                   ├── lib/auth.ts, lib/session.ts: cookie phiên HMAC chứa userId
                   └── lib/db/: MỌI truy vấn, luôn lọc theo userId ──► Postgres (Neon)
```

- Stack: Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui + ReUI · Drizzle ORM + Neon Postgres ·
  Vitest · Vercel. Biểu đồ Dashboard là SVG tự vẽ (`components/dashboard/charts.tsx`, bỏ Recharts 12/11/2026).
- Không cache dữ liệu người dùng (cache dùng chung là chỗ dễ lộ dữ liệu nhất). Ghi xong gọi `refreshData()`
  (`lib/db/revalidate.ts`). Giao diện cập nhật lạc quan; lỗi thì trả về như cũ và báo lỗi.
- Một database Neon dùng chung cho dev và production. Migration ở `lib/db/migrations/`.
- Quyết định kỹ thuật lâu dài: `docs/decisions/`.
- **Tổ chức code** (dọn 12/11/2026, gom code lặp và tách file 15/11/2026):
  - `app/(app)/<màn>/page.tsx` chỉ đọc dữ liệu và ghép thẻ; thẻ / form nằm ở `components/<màn>/`, trang không
    định nghĩa helper cho nơi khác import.
  - `app/actions/` Server Actions: kiểm tra đăng nhập (`isSignedIn`) → kiểm tra đầu vào (`isId`, `isDay` ở `lib/ids.ts`)
    → `runWrite()` (`lib/db/actions-db.ts`: lấy `userId` từ cookie, đổi lỗi đã biết sang câu dễ hiểu, `refreshData()`).
  - `components/<màn>/` giao diện riêng từng màn (`today`, `tasks`, `goals`, `habits`, `journal`, `dashboard`,
    `knowledge`, `brain`, `settings`), `components/links/` là ngăn chi tiết, Ctrl+K và ô chữ nối được; file nằm thẳng trong `components/` là thứ nhiều màn dùng chung (`card`, `pill`, `readout`,
    `deadline-field`, `filter-row`, `form-bits`, `native-select`, `error-notice`, `undo-toast`, `sidebar`…);
    `components/ui/`, `components/reui/` là component thư viện; hook dùng chung ở `hooks/`.
  - `lib/db/` mọi truy vấn (server-only), mỗi màn một file đọc + ghi (`tasks`, `projects`, `daily-logs`, `habits`,
    `goals`, `knowledge`, `ideas`, `account`; `links` và `mentions` cho liên kết); `data.ts` là lớp đọc mà trang dùng. Phần còn lại của `lib/` là hàm thuần có test
    đặt cạnh (`*.test.ts`), gom thư mục khi có từ 2 file cùng chủ đề (`lib/dashboard/`, `lib/graph/`, `lib/links/`).
  - `app/api/item`, `app/api/index` chỉ đọc, cho ngăn chi tiết và Ctrl+K; `userId` lấy từ cookie như mọi chỗ khác.
  - Một file component nên dưới ~400 dòng; dài hơn thì tách component con ra file cùng thư mục.

## 3. Dữ liệu

Mọi bảng có `user_id` → `users.id` **ON DELETE CASCADE**. Ngày lưu kiểu `date` (YYYY-MM-DD, giờ Việt Nam).
Định nghĩa đầy đủ: `lib/db/schema.ts`.

| Bảng | Cột chính |
|---|---|
| `users` | email (duy nhất), name, password_hash (scrypt), target_date, target_label |
| `projects` | name (duy nhất theo user, ≤ 40 ký tự), sort |
| `tasks` | title, project_id?, status (Chưa làm / Đang làm / Xong), priority? (Cao / Vừa / Thấp), deadline?, planned_on?, done_on?, top_on? ("3 việc" của ngày đó, tối đa 3 việc / ngày), note |
| `goals` | title, level (năm / quý / tháng / tuần), start (ngày đầu kỳ; tuần = thứ Hai), type (Ưu tiên / Thường), done, habit_id?, threshold?, parent_id? (mục tiêu một cấp trên mà nó thuộc về, mục 13.2), deleted_at (xoá mềm) |
| `goal_tasks` | goal_id, task_id (mỗi việc gắn tối đa một mục tiêu) |
| `habits` | name, from_month, to_month? (trống = còn theo dõi), sort |
| `habit_days` | habit_id, day (lưu theo id nên đổi tên không mất lịch sử) |
| `daily_logs` | day (duy nhất theo user), done, dropped, learned |
| `reflections` | level, start, went_well, lesson, grateful, next_focus, motto (duy nhất theo user + level + start) |
| `ideas` | text, created_at (Hộp ý tưởng ở Journal) |
| `fields` | Lĩnh vực của ghi chú: name (duy nhất theo user, ≤ 40 ký tự), sort |
| `knowledge` | title (≤ 200 ký tự), field_id? (xoá lĩnh vực → trống), level (Mới học / Hiểu / Áp dụng được), summary, source_url? (chỉ http / https), learned_on?, created_at |
| `knowledge_links` | from_id, to_id: hai ghi chú "liên quan tới" nhau (mỗi cặp một dòng, hai chiều) |
| `login_attempts` | email, thời điểm (chống dò mật khẩu) |

Mỗi ô văn bản ≤ 2000 ký tự.

## 4. Đăng nhập và quyền

- **Email + mật khẩu** lưu trong database (Trung chốt 10/11/2026: không làm Google OAuth, không `ALLOWED_EMAILS`).
  Trung tạo tài khoản cho từng bạn bằng `npm run user:password -- <email> "Tên"`; tài khoản mới có sẵn dự án "Chung".
  Không có trang tự đăng ký.
- Đăng xuất về trang đăng nhập kèm dòng "Đã đăng xuất".
- Cookie phiên `sb_session` = `<userId>.<hạn>.<chữ ký HMAC>`, sống 30 ngày, ký bằng `AUTH_SECRET`.
- Sai mật khẩu **5 lần trong 15 phút** → email đó bị khoá tạm 15 phút; email lạ cũng được ghi nên không lộ email nào có
  tài khoản; lỗi ở bước kiểm tra thì bỏ qua để không khoá cả ứng dụng.
- Mở link khi chưa đăng nhập → đăng nhập xong quay lại đúng trang đó (`next`, chỉ nhận đường dẫn nội bộ).
- **Mọi** hàm `lib/db/` nhận `userId` lấy từ cookie trên server, không bao giờ từ form hay URL; sửa / xoá theo id luôn
  kèm `user_id`. Có test cách ly giữa hai người dùng.

## 5. Các màn

Sidebar: ô tìm **Ctrl+K**, rồi **Today · Tasks · Goal · Journal · Knowledge · Brain · Dashboard**; chân sidebar có Cài đặt,
ngày, đếm ngược, tên người dùng, đổi sáng / tối, Đăng xuất. Bấm tên một mục ở bất kỳ màn nào mở ngăn chi tiết (mục 13.1). `/` → `/today`; `/planner` → `/goals?level=week`.
Màn nào chưa có dữ liệu thì hiện một câu hướng dẫn kèm đường tới chỗ thêm, không hiện bảng trống.

### 5.1 Today — "Hôm nay làm gì?"

- **Ngày làm việc đổi lúc 4:00:** 0:00–3:59 vẫn tính là tối hôm trước cho lời chào, Daily Log, thói quen, việc hôm
  nay và Ngày xong của việc. Deadline / "quá hạn" ở các màn khác vẫn đổi lúc 0:00.
- Lời chào theo buổi + tên người dùng; đếm ngược là dòng phụ (chưa đặt hạn thì không hiện).
- **Việc hôm nay:** một danh sách, thứ tự: việc chính (có ☆) → việc trễ (Ngày làm đã qua) → việc có Deadline hôm nay mà
  chưa xếp → việc có Ngày làm hôm nay. Việc trễ và việc tới hạn có nút **Làm hôm nay**. Tích xong tại chỗ, có Hoàn tác; việc xong ở nguyên chỗ
  tới hết ngày. Chưa xếp gì thì gợi ý việc; trống hẳn thì nói rõ lý do. Luôn có ô **"Thêm việc cho hôm nay…"**.
- **3 việc chính** (Trung chốt 19/11/2026): tối đa 3 việc giúp tiến gần hơn 1% hôm nay, đầu danh sách ghi "x/3 xong".
  - Gắn / bỏ bằng nút **☆** ở mỗi dòng; gắn sao việc trễ thì Ngày làm = hôm nay. Đủ 3 thì ☆ mờ, rê vào thấy lý do;
    server chặn việc thứ 4.
  - Buổi tối chọn cho ngày mai ở **Ngày mai làm** (☆ cạnh mỗi việc: Ngày làm + việc chính = ngày mai).
  - Không tự chuyển: sang ngày mới, việc chưa xong mất sao và nằm ở nhóm trễ để chọn lại. Dời Ngày làm của việc đang có
    sao sang ngày khác (hoặc bỏ lịch) cũng mất sao; sao của ngày đã qua giữ làm lịch sử cho Dashboard.
- **Sợi chỉ việc → mục tiêu** (từ 1280px): cột "Tuần này" liệt kê mục tiêu tuần; mỗi việc đã gắn mục tiêu có một sợi nối
  tới đúng mục tiêu đó, việc xong thì sợi đổi màu. Chỉ vẽ liên kết có thật. Việc chưa nối có chấm rỗng, bấm để chọn mục
  tiêu; mục tiêu chưa có việc hôm nay có nút "+ việc". Màn hẹp hơn ghi tên mục tiêu ngay dưới tên việc.
- **Hạn · 14 ngày:** việc chưa xong có Deadline ≤ hôm nay + 14 ngày; không lặp việc đã nằm trong danh sách hôm nay.
- **Thói quen 7 ngày:** chuỗi hạt 7 ngày gần nhất, bấm vòng nào là tích ngày đó (hôm nay viền màu nhấn, ngày liền nhau dính
  thành một hạt dài). Dưới có link theo dõi theo tuần / tháng / quý / năm. Chưa có thói quen thì hiện sẵn ô thêm ngay tại đây.
- **Kiến thức mới:** các ghi chú mới nhất; bấm tên mở ngăn chi tiết. Chưa có ghi chú thì một dòng
  hướng dẫn kèm link.
- **Ghi nhanh ý tưởng** (một ô + Enter) và **Cuối ngày** (Daily Log: Xong · Chưa xong · Học được; và **Ngày mai
  làm**: tích việc để đặt Ngày làm = ngày mai) thu gọn. Từ **18:00** "Cuối ngày" đứng ngay dưới
  việc hôm nay và mở sẵn (Daily Log chỉ mở khi chưa ghi). Daily Log mỗi ngày một bản ghi, bản nháp tự lưu trong
  trình duyệt và khi khôi phục thì phần Daily Log tự mở.

### 5.2 Tasks — "Tôi có những việc gì?"

- Một câu tóm tắt đầu trang: chưa xong, quá hạn, tới hạn trong 7 ngày, đã xong 7 ngày qua.
- **Thêm việc:** Tên (bắt buộc) + Dự án + Ưu tiên + Deadline + Ngày làm; form giữ dự án / ưu tiên vừa chọn.
- Việc chưa xong **nhóm theo dự án**; lọc theo Dự án và Ưu tiên, bộ lọc nằm trong URL (`?project=&priority=`).
- **Sửa** bằng nút bút (form mở tại chỗ) hoặc trong ngăn chi tiết khi bấm tên việc: Tên, Trạng thái, Dự án, Ưu tiên, Deadline, Ngày làm, Ghi chú, Mục tiêu
  (mục tiêu Tháng / Tuần hiện tại chưa xong, cộng mục tiêu đang gắn). Esc không đóng form khi đã sửa dở. Tên mục tiêu hiện ngay dưới
  tên việc; chấm rỗng ở cuối dòng để nối mục tiêu cho việc chưa có.
- **Tích xong** → Ngày xong = hôm nay; mục "Đã xong" thu gọn ở cuối, bỏ tích được (việc về Chưa làm, xoá Ngày xong,
  giữ liên kết mục tiêu).
- **Xoá** bằng thùng rác (hoặc nút Xoá trong ngăn chi tiết): xoá ngay (xoá thật), có **Hoàn tác** chèn lại đúng id với đủ trường và liên kết mục tiêu.
  Hoàn tác chỉ còn trong phiên đang mở.
- Nhãn ưu tiên màu trung tính; đỏ chỉ dành cho quá hạn.

### 5.3 Goal — "Tôi đang hướng tới điều gì?"

- Chế độ **Năm / Quý / Tháng / Tuần**, mặc định **Tuần** (bấm Goal ở thanh bên mở tuần này); ‹ › đổi kỳ, nút "Kỳ này". URL giữ kỳ:
  `/goals?level=month&period=2026-10` (`2026`, `2026-Q4`, `2026-10`, `2026-W44`). Tuần bắt đầu thứ Hai; tuần vắt qua
  hai tháng là một bộ mục tiêu, hiện ở cả hai tháng.
- **Mục tiêu:** thêm nhanh (một dòng + chọn loại), sửa tên bằng nút bút, tích / bỏ tích, xoá (xoá mềm, có Hoàn tác);
  "Gắn thói quen" (+ ngưỡng %, mặc định 80) và "Chuyển loại" nằm trong menu "⋯". Nhóm Ưu tiên trên, Thường dưới; nhóm
  rỗng không hiện. Khuyến nghị ≤ 3 mục tiêu Ưu tiên mỗi kỳ (nhắc nhẹ, không chặn).
- **Bộ đếm:** tổng = mục tiêu có tên; % = xong / tổng, tính trên mục tiêu của chính kỳ đó (không cộng dồn kỳ con).
- **Tự xong** (chỉ tính lúc hiển thị, không ghi vào `done`): đã tích tay; **hoặc** có gắn thói quen và % thói quen
  trong kỳ ≥ ngưỡng; **hoặc** có việc gắn và mọi việc đó đã xong. Có nhãn cho biết lý do và tiến độ.
- **Chia xuống cấp dưới** (tháng → tuần chốt 19/11/2026, đủ các cấp từ 22/12/2026, mục 13.2): dưới mỗi mục tiêu là các
  mục tiêu con nối bằng sợi chỉ, dòng "x/y mục tiêu … xong" và nút **"+ Chia cho quý / tháng / tuần"** (chọn kỳ + tên; cùng
  loại với cha). Form thêm có ô **"Thuộc mục tiêu …"** (không bắt buộc); mục tiêu có cha hiện dòng "↑ tên cha", đổi ở menu
  "⋯" hoặc trong ngăn chi tiết. Cha **không** tự xong theo con.
  - Xoá mục tiêu cha (xoá mềm) thì con mất dòng "↑", Hoàn tác hiện lại. Chuyển sang kỳ sau giữ cha nếu kỳ sau còn nằm
    trong kỳ của cha, không thì bỏ. Năm có khối **Đường tới mục tiêu** vẽ cả chuỗi năm → tuần.
- **Việc dưới mục tiêu:** "Gắn việc" mở popover có ô tìm (không phân biệt dấu), gắn liên tiếp được; mỗi việc đã gắn là
  dòng việc thật (ô tích, tên mở trang Tasks, Ngày làm hoặc "chưa xếp ngày", nút bỏ gắn có Hoàn tác).
- **Kỳ con:** cột bên phải ghi số mục tiêu xong / tổng của từng kỳ con dạng thanh (Năm: các quý và tháng; Quý: các tháng;
  Tháng: các tuần), bấm để mở kỳ đó. Chỉ hiện kỳ con có mục tiêu.
- **Thói quen (mọi cấp):** ngay dưới dải **Tập trung kỳ này** (mục tiêu Ưu tiên của kỳ), trên mọi khối khác, phạm vi đúng kỳ
  đang xem. Mọi cấp vẽ cùng một kiểu **chuỗi hạt trên sợi chỉ** (không dùng lưới ô kiểu GitHub): ngày làm là một hạt, các ngày
  liền nhau dính thành một hạt dài, ngày chưa làm mà tích được là vòng rỗng (hôm nay viền màu nhấn); bên phải ghi % ·
  số ngày làm / số ngày đã qua và chuỗi dài nhất.
  - **Tuần:** 7 ngày của tuần, bấm hạt để tích hôm nay và ngày đã qua. **Tháng:** cả tháng, tích được như Tuần.
  - **Quý / Năm:** chỉ xem, dưới mỗi tháng có % của tháng đó để thấy tháng nào đều, tháng nào bỏ; link "Tích ở tuần này".
  - **Thêm, sửa thói quen** (Today và mọi cấp ở Goal, áp vào tháng hiện tại hoặc tháng đang xem): thêm, đổi thứ tự, **Ngừng theo dõi** từ tháng sau (giữ lịch sử), **Xoá hẳn** (xoá cả
    ngày đã tích, gỡ liên kết mục tiêu, có Hoàn tác). Ở Tuần, thao tác áp vào tháng có hôm nay (hoặc tháng của thứ Hai).
- **Tuần — 7 cột ngày** đứng trước mục tiêu: mỗi cột gồm việc có Ngày làm ngày đó, việc xong ngày đó, việc có Deadline
  ngày đó (nhãn "hạn"), ghi chú Daily Log; % ngày = việc xong / tổng. **Dời sang…** chỉ cho chọn từ hôm nay trở đi,
  có "Bỏ lịch" và Hoàn tác. Khay **Chưa xếp ngày** cho việc đã gắn mục tiêu tuần mà chưa có Ngày làm.
- **Chuyển kỳ:** "Chuyển N mục tiêu chưa xong sang <kỳ sau>" tạo bản sao (giữ loại, bỏ qua tên đã có), có Hoàn tác.
- **Nhìn lại:** 4 câu mỗi kỳ (làm tốt · bài học · biết ơn · ba mục tiêu cần tập trung kỳ tới), một bản ghi mỗi kỳ, bản
  nháp tự lưu; lưu xong chuyển sang chế độ đọc. Câu 4 của kỳ trước hiện ở đầu kỳ sau, mỗi dòng có "Thêm làm mục tiêu".
  **Châm ngôn năm** nhập ở Năm, hiện ở đầu Goal và dưới tiêu đề Dashboard.
- Màu trạng thái: % ngày / kỳ **trung tính cho tới khi ngày / kỳ kết thúc**; sau đó ≥ 70% xanh, dưới 70% viền trung tính.

### 5.4 Dashboard — "Tôi đang làm tốt không?"

Chỉ đọc. Bộ chọn kỳ **7 / 30 / 90 ngày** (mặc định 30) và công tắc **Thật / Mẫu** (mặc định Thật), nhớ trong
`localStorage`.

- **Thẻ "Tuần này"** (tiêu điểm): một câu kết luận xét 3 tín hiệu, mỗi cái chấm ổn / cần để ý / chậm theo ngưỡng 70% /
  40%: việc theo lịch tuần này, thói quen, ghi log (thói quen và ghi log tính từ thứ Hai tới hôm nay, chỉ ngày đã qua).
  Có việc quá hạn thì nói quá hạn trước; còn lại nói tín hiệu yếu nhất, kèm **một link sửa**. Mẫu dưới 3 ngày không
  bao giờ đỏ; thứ Hai – thứ Ba kết luận không tô màu.
- **Một hàng số viết thành câu ngắn:** việc chưa xong (và quá hạn) · việc xong trong kỳ · việc xếp cho tuần này đã xong ·
  số ngày tới hạn (đọc từ Cài đặt).
- **Khối:** Việc theo dự án (bấm cột → Tasks lọc theo dự án; chỉ một nhóm thì hiện một dòng chữ) · Mục tiêu tháng này ·
  Sắp đến hạn (quá hạn hoặc hạn ≤ 14 ngày) · Nhịp làm & học (việc xong và ghi chú mới mỗi tuần, 12 tuần) · Nhịp hằng
  ngày (từ Daily Log; thêm nhãn "3 việc: N/M ngày xong hết" — M ngày có chọn "3 việc", N ngày xong hết các việc đã
  chọn) · Thói quen.
- **Thật là thật:** chế độ Thật không lấp bằng dữ liệu mẫu; khối chưa có dữ liệu gom vào khung "Chưa có dữ liệu" cuối
  trang, mỗi khối một dòng + link. Chế độ Mẫu (`lib/dashboard/sample.ts`, cố định theo ngày) có một dải thông báo đầu
  trang kèm nút "Về dữ liệu thật".

### 5.5 Cài đặt

Tên hiển thị · hạn + tên hạn cho thẻ đếm ngược (trống thì ẩn thẻ) · **Dự án** (thêm, đổi tên, xoá khi không còn việc)
· **Lĩnh vực** (cùng mẫu với Dự án; xoá khi không còn ghi chú) · đổi mật khẩu · **Xoá tài khoản** (gõ lại email + mật
khẩu; xoá toàn bộ dữ liệu, không hoàn tác).

### 5.6 Knowledge — "Tôi đã học được gì?"

- Một câu tóm tắt đầu trang: ghi chú 7 ngày qua, số ghi chú đã nối.
- **Thêm nhanh:** Tên + Lĩnh vực + Mức hiểu (mặc định "Mới học"). Lĩnh vực chọn từ danh sách ở Cài đặt, không gõ tự do.
- **Danh sách** mới nhất trước (theo Ngày học, không có thì ngày tạo). **Sửa tại chỗ:** thêm Tóm tắt, Nguồn (link
  http / https), Ngày học, **Liên quan tới** (chọn ghi chú khác bằng ô tìm không dấu, tối đa 20; liên kết hai chiều).
- **Lọc** theo Lĩnh vực (kể cả "Không có lĩnh vực") và Mức hiểu, nằm trong URL (`?field=&level=`); ô tìm không dấu
  khớp tên hoặc tóm tắt.
- **Xoá** có Hoàn tác (chèn lại ghi chú và các liên kết của nó).

### 5.7 Brain — "Mọi thứ nối với nhau thế nào?"

- Graph 3D (`react-force-graph-3d`, dynamic import `ssr: false`; chỉ trang này tải three.js). Chưa có ghi chú hay việc
  chưa xong thì không tải graph, chỉ hiện một dòng hướng dẫn.
- **Node:** Lĩnh vực (có ghi chú), Dự án (có việc chưa xong), ghi chú, việc chưa xong, mục tiêu, thói quen. **Link:** ghi chú → lĩnh
  vực, việc → dự án; liên kết do người dùng tạo (ghi chú ↔ ghi chú, việc → mục tiêu, mục tiêu → cha, thói quen → mục tiêu)
  vẽ bằng sợi màu nhấn. Nút "n mục chưa nối" liệt kê các mục chưa có liên kết nào. Quy tắc dựng: `lib/graph/build.ts`.
- Màu theo thứ tự lĩnh vực / dự án của từng người (4 màu + xám); việc vẽ nhạt hơn dự án của nó. Hai nhóm dùng chung 4
  màu nên nhãn và chip **Lĩnh vực chấm đặc, Dự án chấm rỗng**.
- **Kiểu neuron** (three.js): mỗi node là một nhân cầu bóng tự phát sáng có quầng sáng quanh; Lĩnh vực nhân đặc, Dự án
  nhân rỗng có khung lưới; ghi chú to và sáng hơn việc. Link "liên quan tới" uốn cong, có hạt chạy như tín hiệu; nền có
  lớp bụi mờ tạo chiều sâu; camera tự xoay rất chậm tới khi người dùng chạm vào. Bật "giảm chuyển động" ở hệ điều hành
  thì không xoay, không hạt chạy.
- **Nền "Tinh vân":** khung graph luôn tối ở cả hai theme (ba vệt màu mờ tím, xanh ngọc, hồng trên nền đen xanh); ô tìm
  và chip chú thích trong khung cũng dùng màu theme tối.
- Xoay, zoom, ô tìm không dấu (phím `/`; chọn kết quả thì bay tới và làm nổi các node nối trực tiếp), chip chú thích
  theo cụm (bấm để bay tới). Bấm một node mở ngăn chi tiết của mục đó.

## 6. Quy tắc chung

- **Hoàn tác:** mọi thao tác xoá / dời / tích xong / bỏ gắn hiện toast có nút Hoàn tác **8 giây**, dừng đếm khi rê
  chuột hoặc có focus bàn phím (`sonner`, `useAutoDismiss`).
- **Giao diện** theo `DESIGN.md` (hướng "Sợi chỉ"): dùng component trong `components/ui/`, `components/reui/`,
  khung `components/card.tsx`, nhãn `components/pill.tsx`; màu qua CSS variables cho cả hai theme.
- **Màu dự án và lĩnh vực:** 4 màu đầu theo thứ tự trong danh sách của từng người, còn lại xám
  (`docs/decisions/0003-field-colors.md`).
- **Theme:** mặc định theo hệ điều hành, nhớ lựa chọn, không nhấp nháy khi tải.
- **Tiếp cận:** vòng focus rõ, tương phản đạt AA, tôn trọng `prefers-reduced-motion`, không tràn ngang ở 320–768px.
- **Lỗi đọc database:** trang báo "Không lấy được dữ liệu" kèm nút Thử lại (`app/(app)/error.tsx`); không hiện dữ liệu cũ.

## 7. Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `DATABASE_URL` | ✓ | Chuỗi kết nối Neon (bí mật) |
| `AUTH_SECRET` | ✓ | ≥ 32 ký tự, ký cookie (bí mật) |
| `THESIS_DEADLINE` | | Hạn mặc định cho người dùng đầu tiên khi chưa đặt hạn ở Cài đặt |

`GOOGLE_*`, `NOTION_*` và `APP_PASSWORD` đã bỏ: không trang nào đọc (Calendar ngoài phạm vi, mục 9).

## 8. Kiểm thử và bằng chứng hoàn thành

- `npm run lint`, `npm test` (vitest; truy vấn chạy trên PGlite, có test cách ly giữa hai người dùng), `npm run build`.
- Mọi thay đổi giao diện: ảnh thật 1440×900 ở cả hai theme trên tài khoản demo (`npm run demo:seed`).
- Trung test tay theo danh sách cuối mỗi bước.

## 9. Ngoài phạm vi

Chia sẻ / việc nhóm giữa các tài khoản · thông báo, nhắc nhở · app điện thoại · thu phí · đa ngôn ngữ · nhập dữ liệu
từ Notion · trang tự đăng ký · đăng nhập Google · việc lặp lại · kéo thả việc giữa các ngày, khối giờ trong ngày ·
kéo thả sắp xếp mục tiêu, mục tiêu dạng số đo · export báo cáo, khoảng ngày tuỳ ý ở Dashboard · LLM (chờ ngân sách) ·
Google Calendar và thẻ Next up trên Today (Trung bỏ 12/11/2026; code đọc lịch cũ đã xoá khỏi repo cùng ngày, còn trong
lịch sử git: `lib/calendar/google.ts`, `lib/next-up.ts`).

## 10. v1.1 — Knowledge, Brain (Trung duyệt 11/11/2026)

> **Xong 12/11/2026, tag `v1.1.0`.** Knowledge và Brain lên production; Calendar bỏ khỏi v1.1. Mục này chỉ còn là bản
> ghi; hành vi hiện tại đọc ở mục 1–9.

### 10.1, 10.2 Knowledge và Brain — đã làm xong

Mô tả đã chuyển lên mục 3 (bảng), 5.1, 5.4, 5.5, **5.6 (Knowledge)** và **5.7 (Brain)**.

### 10.3 Calendar — bỏ khỏi v1.1 (Trung, 12/11/2026)

Không làm thẻ Next up / nối Google Calendar trong v1.1; ghi ở mục 9. Đề xuất cũ (OAuth `calendar.readonly` từng người,
token mã hoá AES-GCM) còn trong lịch sử git của file này nếu sau này làm lại.

### 10.4 Tiêu chí hoàn thành v1.1

1. Thêm ghi chú có liên kết → thấy trên Brain; hai tài khoản không thấy ghi chú của nhau (test cách ly).
2. Brain chạy ở cả hai theme, không làm nặng các trang khác.
3. Lint, test, build sạch; ảnh hai theme; README, hướng dẫn, PRODUCT khớp sản phẩm.

### 10.5 Đã chốt (11/11/2026)

1. **Liên kết giữa ghi chú:** chọn tay ở ô "Liên quan tới". (Từ v2 có thêm `[[Tên]]` trong mọi ô chữ dài, mục 13.1.)
2. **Lĩnh vực:** danh sách riêng từng người ở Cài đặt (không gõ tự do).
3. **Calendar:** bỏ khỏi v1.1 (Trung chốt lại 12/11/2026, thay "làm, có đường lui" của 11/11).
4. **"Đã xong" ở Tasks:** giữ như hiện nay, tải hết (không giới hạn 30 ngày).
5. **Tên menu:** giữ Dashboard / Today / Tasks / Goal (chưa có yêu cầu Việt hoá).

## 11. Nhật ký quyết định

| Ngày | Quyết định | Chi tiết ở |
|---|---|---|
| 22/10/2026 | v0.1: Today / Tasks / Brain đọc Notion. v0.2: Planner, Ghi nhanh, sửa task, tìm trên Brain, Next up | `archive/SPEC-v0.1.md`, `SPEC-v0.2.md` |
| 26/10/2026 | v0.3 Dashboard · v0.4 Mục tiêu, Thói quen, Nhìn lại · v0.5 một kho việc, bỏ Planner, thêm Ngày làm | `archive/SPEC-v0.3.md` – `SPEC-v0.5.md` |
| 27/10/2026 | v1.0: Postgres thay Notion, nhiều người dùng, không chuyển dữ liệu Notion cũ, làm 2 đợt | `archive/SPEC-v1.0.md` |
| 05/11/2026 | Lên production; đăng nhập email + mật khẩu; xoá task trên web | như trên |
| 06–10/11/2026 | Các đợt critique Today, Tasks, Goal, Dashboard (bố cục, hoàn tác 8 giây, ngày đổi lúc 4:00, "Thật là thật") | như trên, phần ghi chú đầu file |
| 10/11/2026 | Bước 5: giữ email + mật khẩu (bỏ Google), Cài đặt, dự án riêng, chống dò mật khẩu, xoá tài khoản | như trên |
| 10/11/2026 | Redesign "Nhật ký kỹ thuật"; xoá task có Hoàn tác (thay "xoá hẳn, không hoàn tác") | `DESIGN.md`, `docs/audits/2026-11-audit.md` |
| 11/11/2026 | Xoá hẳn thói quen có Hoàn tác; thẻ quý có dòng "+N mục tiêu ở các tháng"; bộ lọc Tasks trong URL | file này |
| 11/11/2026 | Duyệt v1.1: liên kết ghi chú chọn tay, Lĩnh vực ở Cài đặt, làm Calendar có đường lui, "Đã xong" tải hết | mục 10.5 |
| 11/11/2026 | Gộp SPEC thành một file; Trung muốn hoàn thành cả v1.1 trong tuần 11–18/11 | file này, `docs/plans/completed/v1.1.md` |
| 12/11/2026 | Chốt v1.1, tag `v1.1.0` (Knowledge, Brain, giao diện bản mềm, dọn code) | `docs/plans/completed/v1.1.md` |
| 12/11/2026 | Bỏ Calendar / Next up khỏi v1.1 | mục 9, 10.3 |
| 12/11/2026 | Font cả app đổi sang Manrope (thay Plus Jakarta Sans); nền khung Brain là "Tinh vân", luôn tối | `DESIGN.md`, mục 5.7 |
| 12/11/2026 | Daily Log đổi nhãn "Rơi / chưa xong" thành "Chưa xong"; Brain vẽ node kiểu neuron phát sáng | mục 5.1, 5.7 |
| 12/11/2026 | Giao diện "bản mềm": khung bo 12px, control bo 8px, bỏ chữ mono, hàng chỉ số thành ô rời | `DESIGN.md` |
| 12/11/2026 | Knowledge và Brain xong; trên Brain nhãn Dự án dùng chấm rỗng, Lĩnh vực chấm đặc (hai nhóm chung 4 màu) | mục 5.6, 5.7 |
| 19/11/2026 | Goal mặc định mở cấp Tuần (thay Tháng); bảng thói quen thành phần chính, luôn ở trên cùng Goal ở mọi cấp | mục 5.3 |
| 19/11/2026 | Thói quen ở Goal theo đúng kỳ: Tuần 7 ngày, Tháng cả tháng, Quý / Năm lưới kiểu GitHub chỉ xem; quản lý ở Tuần và Tháng | mục 5.3 |
| 19/11/2026 | v1.2: "3 việc hôm nay" (☆, tối đa 3, chọn từ tối hôm trước, không tự chuyển) và chia mục tiêu tháng xuống tuần (chỉ chip x/y, không tự xong) | mục 3, 5.1, 5.3, 5.4, 12 |
| 22/12/2026 | v2 "Sợi chỉ": ngăn chi tiết, `[[Tên]]`, Ctrl+K, chuỗi mục tiêu đủ cấp, Journal và hộp ý tưởng; Ngày xong đổi lúc 4:00 | mục 13 |
| 22/12/2026 | Thói quen vẽ bằng chuỗi hạt ở mọi cấp (bỏ lưới kiểu GitHub); giao diện mới thay "Nhật ký kỹ thuật" | mục 5.1, 5.3, `DESIGN.md` |
| 22/12/2026 | Thói quen phải theo dõi được lâu dài theo tuần / tháng / quý / năm: thêm %, % từng tháng, tích 7 ngày và thêm thói quen ngay trên Today | mục 5.1, 5.3 |

## 12. v1.2 — "3 việc hôm nay" và chia mục tiêu tháng xuống tuần (Trung duyệt 19/11/2026)

Đã gộp vào mục 3, 5.1, 5.3, 5.4. Lý do (Trung): app cho một đích đến rồi chia nhỏ ra — năm muốn trở thành ai → tháng xây
điều gì → tuần tập trung đâu → hôm nay 3 việc để tiến gần hơn 1%. Chưa làm: chuỗi đích đến ở đầu Today, mục tiêu chính
tháng, câu "năm nay muốn trở thành ai". Plan: `docs/plans/completed/v1.2.md`.

## 13. v2 — "Sợi chỉ": các màn nối với nhau (Trung yêu cầu 22/12/2026)

Trung: "nó không linking với nhau, giao diện cũng chả đẹp lắm, phần daily giống GitHub"; giao agent research và tự làm.
Plan: `docs/plans/completed/v2.md`. Không đổi schema.

### 13.1 Mở đúng mục từ mọi nơi

- **Ngăn chi tiết** (bên phải, toàn màn hình trên điện thoại) cho việc, mục tiêu, ghi chú, thói quen, dự án, lĩnh vực, ngày.
  Địa chỉ `?xem=<loại>:<id>` nên Back, tải lại và gửi link đều chạy. Bấm tên ở bất kỳ màn nào mở đúng mục đó.
- Ngăn có: sửa nhanh, chuỗi mục tiêu cha, các mục nối trực tiếp, và **Được nhắc trong**. Phần trống thì không hiện.
- **`[[Tên]]`** trong Ghi chú việc, Tóm tắt, Daily Log, Nhìn lại là liên kết. Nút **"Nối với…"** (hoặc gõ `[[`) chọn từ danh
  sách nên không phải nhớ cú pháp. So tên không phân biệt hoa thường, có phân biệt dấu. Trùng tên thì lấy theo thứ tự: ghi
  chú, mục tiêu (kỳ mới nhất), việc chưa xong, việc đã xong, thói quen, dự án, lĩnh vực.
- Đổi tên một mục thì các chỗ nhắc `[[tên cũ]]` của người đó đổi theo, chỉ khi tên cũ không trùng với mục khác. Xoá mục thì
  giữ nguyên chữ; bấm vào báo "chưa có mục nào tên này" và cho tạo ghi chú.
- **Ctrl+K**: tìm mọi mục (không dấu), mở trang, thêm việc hoặc ý tưởng từ bất kỳ màn nào.

### 13.2 Chuỗi mục tiêu đủ cấp

Mục tiêu tuần thuộc tháng, tháng thuộc quý, quý thuộc năm (cùng `goals.parent_id`): cha đúng một cấp trên và kỳ của cha phải
chứa kỳ của con (tuần: tháng mà tuần chạm tới). Cha không tự xong theo con.

### 13.3 Journal — "Mấy ngày qua ra sao?"

- Dòng ngày mới nhất trước: Daily Log, việc xong, thói quen đã làm, ghi chú học ngày đó. Ngày trống liền nhau gộp một dòng.
- Sửa được Daily Log của ngày đã qua. Một dòng "Học được" chuyển thành ghi chú bằng một nút.
- **Hộp ý tưởng**: ý tưởng ghi nhanh nằm chờ ở đây, chuyển thành việc hoặc ghi chú, hoặc xoá; đều có Hoàn tác.
- Ngày xong của việc đổi lúc 4:00 như Daily Log, để việc làm xong lúc 1 giờ sáng nằm cùng ngày với nhật ký đêm đó.
