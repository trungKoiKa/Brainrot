# SPEC — Brainrot (Second Brain Web)

> **Nguồn sự thật duy nhất về phạm vi và hành vi sản phẩm.** Viết lại ngày 11/11/2026 bằng cách gộp `SPEC` v0.1 → v1.0;
> chỗ các bản cũ nói khác nhau thì lấy quyết định mới nhất của Trung. Bản cũ giữ nguyên văn ở `docs/specs/archive/`
> (comment trong code trỏ tới mục của file này, kiểu "SPEC.md mục 5.3").
> Mọi thay đổi phạm vi phải được Trung đồng ý và ghi vào file này trước khi code.
>
> **Trạng thái:** **v3 "Dễ dùng"** (22/12/2026): mục 1–9 tả sản phẩm hiện tại, mục 13 tả phần liên kết giữa các màn, mục 14 nói v3 bỏ và gộp gì.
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
| Thiết bị | Máy tính và điện thoại đều dùng đủ; vùng bấm trên điện thoại ≥ 44px |
| Ngôn ngữ | Giao diện tiếng Việt đời thường, kể cả tên màn |
| Múi giờ | Asia/Ho_Chi_Minh cho mọi phép tính ngày |

**Mô hình nghiệp vụ:** một chuỗi **Mục tiêu → Việc → Ngày**. Có một kho việc duy nhất (màn khác thêm hay sửa việc cũng là ghi vào đúng
kho đó); mục tiêu gồm các việc; việc xếp vào ngày bằng **Làm ngày nào** (khác **Hạn chót** là ngày phải xong); thói quen làm mục tiêu tự xong.

## 2. Kiến trúc

```
Trình duyệt ──► Next.js trên Vercel (Server Components + Server Actions)
                   ├── proxy.ts: chưa có cookie hợp lệ → /login?next=<trang đang mở>
                   ├── lib/auth.ts, lib/session.ts: cookie phiên HMAC chứa userId
                   └── lib/db/: MỌI truy vấn, luôn lọc theo userId ──► Postgres (Neon)
```

- Stack: Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui + ReUI · Drizzle ORM + Neon Postgres ·
  Vitest · Vercel. Tiến độ vẽ bằng một component SVG (`components/moon.tsx`), không dùng thư viện biểu đồ.
- Không cache dữ liệu người dùng (cache dùng chung là chỗ dễ lộ dữ liệu nhất). Ghi xong gọi `refreshData()`
  (`lib/db/revalidate.ts`). Giao diện cập nhật lạc quan; lỗi thì trả về như cũ và báo lỗi.
- Một database Neon dùng chung cho dev và production. Migration ở `lib/db/migrations/`.
- Quyết định kỹ thuật lâu dài: `docs/decisions/`.
- **Tổ chức code** (dọn 12/11/2026, gom code lặp và tách file 15/11/2026):
  - `app/(app)/<màn>/page.tsx` chỉ đọc dữ liệu và ghép thẻ; thẻ / form nằm ở `components/<màn>/`, trang không
    định nghĩa helper cho nơi khác import.
  - `app/actions/` Server Actions: kiểm tra đăng nhập (`isSignedIn`) → kiểm tra đầu vào (`isId`, `isDay` ở `lib/ids.ts`)
    → `runWrite()` (`lib/db/actions-db.ts`: lấy `userId` từ cookie, đổi lỗi đã biết sang câu dễ hiểu, `refreshData()`).
  - `components/<màn>/` giao diện riêng từng màn (`today`, `tasks`, `goals`, `habits`, `journal`,
    `knowledge`, `settings`), `components/links/` là ngăn chi tiết, Ctrl+K và ô chữ nối được; file nằm thẳng trong `components/` là thứ nhiều màn dùng chung (`card`, `moon`, `pill`,
    `deadline-field`, `filter-row`, `form-bits`, `native-select`, `error-notice`, `undo-toast`, `sidebar`…);
    `components/ui/`, `components/reui/` là component thư viện; hook dùng chung ở `hooks/`.
  - `lib/db/` mọi truy vấn (server-only), mỗi màn một file đọc + ghi (`tasks`, `projects`, `daily-logs`, `habits`,
    `goals`, `knowledge`, `ideas`, `account`; `links` và `mentions` cho liên kết); `data.ts` là lớp đọc mà trang dùng. Phần còn lại của `lib/` là hàm thuần có test
    đặt cạnh (`*.test.ts`), gom thư mục khi có từ 2 file cùng chủ đề (`lib/links/`).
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

Thanh bên (máy tính) và thanh dưới (điện thoại) cùng năm mục: **Hôm nay · Việc · Thói quen · Mục tiêu · Ghi chép**. Thanh bên có ô
tìm **Ctrl+K**, chân có Cài đặt, ngày, tên, đổi sáng / tối, Đăng xuất. Bấm tên một mục ở bất kỳ màn nào mở ngăn chi tiết (mục 13.1).
`/` → `/today`; `/planner` → `/tasks`; `/dashboard` → `/today`; `/brain` → `/knowledge`.
Mỗi màn trả lời một câu hỏi, tối đa ba khối. Màn trống có một câu nói mục này để làm gì và một nút làm ngay.

### 5.1 Hôm nay — "Giờ làm gì?"

- **Ngày làm việc đổi lúc 4:00:** 0:00–3:59 vẫn tính là tối hôm trước cho lời chào, nhật ký, thói quen, việc hôm nay và ngày xong của
  việc. Hạn chót / "quá hạn" vẫn đổi lúc 0:00.
- **3 bước đầu:** tài khoản chưa có việc, thói quen, mục tiêu nào thì thay các khối bằng ba câu hỏi, từng câu một, bỏ qua được: hôm nay
  cần làm gì → muốn giữ thói quen nào (có gợi ý bấm nhanh) → tuần này muốn đạt điều gì, kèm ô "Việc ‘…’ giúp mục tiêu này".
- **Đầu trang:** trăng, lời chào theo buổi, "Đã xong x trên y việc hôm nay", đếm ngược nếu có đặt.
- **Việc hôm nay:** ô thêm trên cùng; thứ tự: việc quan trọng (☆) → việc từ hôm trước → việc có hạn chót hôm nay → việc xếp cho hôm nay.
  Tích tại chỗ, có Hoàn tác; việc xong ở nguyên chỗ tới hết ngày. Dưới tên việc ghi "Cho mục tiêu X" hoặc nút "+ Mục tiêu"; bảng chọn
  cho tạo mục tiêu tuần ngay tại đó.
- **☆ việc quan trọng:** tối đa 3 việc mỗi ngày (server chặn việc thứ 4). Nút sao chỉ hiện khi có từ 4 việc. Không tự chuyển sang
  hôm sau; dời ngày thì mất sao.
- **Thói quen hôm nay:** mỗi thói quen 7 ngày gần nhất, bấm vòng nào tích ngày đó; thêm được ngay tại đây.
- **Mục tiêu tuần này:** mỗi mục tiêu một trăng nhỏ và số việc đã xong.
- **Cuối ngày** (từ 18:00): nhật ký và chọn việc cho ngày mai. Ban ngày chỉ là một dòng link. Mỗi ngày một bản ghi, bản nháp tự lưu trong
  trình duyệt.

### 5.2 Việc — "Còn những gì?"

- **Thêm việc:** tên + làm ngày nào (Hôm nay / Mai / Chọn ngày / Để sau, mặc định Hôm nay). Hạn chót và dự án đặt khi sửa việc.
- **Danh sách:** việc chưa xong nhóm theo Trễ, Hôm nay, Sắp tới, Để sau; lọc dự án (ô chọn, chỉ hiện khi có từ hai dự án) nằm trong URL.
- **Theo tuần** (`?view=week`): 7 ngày, dời việc sang ngày khác hoặc "Để sau", có Hoàn tác.
- **Sửa** tại chỗ hoặc trong ngăn chi tiết. Mức ưu tiên và trạng thái "Đang làm" không còn trên giao diện, giá trị cũ giữ nguyên khi lưu.
- **Tích xong** → ngày xong = hôm nay; mục "Đã xong" thu gọn, bỏ tích được. **Xoá** ngay, có Hoàn tác chèn lại đúng như cũ.

### 5.3 Thói quen — "Tôi có đều không?"

- Địa chỉ `/habits?level=week|month|quarter|year&period=…`, mặc định tuần. Trên cùng một câu kết: thói quen nào đều nhất, bao nhiêu ngày.
- **Tuần:** 7 vòng tròn, bấm để tích hôm nay và ngày đã qua. **Tháng:** lịch từng thói quen, chạm ngày để tích. **Quý:** 3 trăng.
  **Năm:** 12 trăng kèm số ngày; bấm một trăng mở tháng đó. Không dùng lưới ô kiểu GitHub.
- **Cách tính:** % = số ngày làm / số ngày đã qua kể từ ngày tạo (hoặc ngày tích bù sớm nhất). Hôm nay chưa tích thì chưa tính là lỡ.
- Mỗi thói quen: đổi tên (giữ lịch sử, vì lưu theo id), sắp thứ tự, **tạm dừng** ngay hôm nay (giữ ngày đã tích, theo dõi tiếp được), **xoá hẳn** (có Hoàn tác).
- Thói quen đang gắn mục tiêu thì ghi "Cho mục tiêu X".

### 5.4 Mục tiêu — "Tôi đang hướng tới đâu?"

- Thẻ **Tuần / Tháng / Quý / Năm**, mặc định Tuần, ‹ › đổi kỳ. URL giữ kỳ: `/goals?level=month&period=2026-10` (`2026`, `2026-Q4`,
  `2026-10`, `2026-W44`). Tuần bắt đầu thứ Hai.
- **Một danh sách:** mỗi mục tiêu có trăng, tên, "Để tới" mục tiêu lớn hơn, các việc và mục tiêu nhỏ hơn bên dưới, nút thêm việc.
- **Tự xong** (chỉ tính lúc hiển thị): đã tích tay; hoặc thói quen gắn kèm đạt ngưỡng (mặc định 80%: hết kỳ
  thì xét %, chưa hết kỳ thì phải làm đủ số ngày của cả kỳ); hoặc mọi việc gắn kèm đã xong.
  Mục tiêu lớn **không** tự xong theo mục tiêu nhỏ.
- **Chia nhỏ** xuống cấp dưới và "Để tới" mục tiêu cấp trên: mục 13.2. Gắn thói quen và ngưỡng % nằm trong "⋯".
- **Chuyển sang kỳ sau** chỉ hiện khi kỳ đã hết: tạo bản sao các mục tiêu chưa xong, có Hoàn tác.
- **Nhìn lại** thu gọn sau một nút, một bản ghi mỗi kỳ, bản nháp tự lưu. Loại Ưu tiên / Thường không còn trên giao diện, giá trị cũ giữ nguyên.

### 5.5 Cài đặt

Tên hiển thị · đếm ngược tới một ngày · Dự án và Lĩnh vực (thu gọn sẵn; xoá khi không còn dùng) · đổi mật khẩu · đăng xuất, sáng / tối ·
**Xoá tài khoản** (gõ lại email + mật khẩu; xoá toàn bộ dữ liệu, không hoàn tác).

### 5.6 Ghi chép — "Đã qua thế nào, học được gì?"

Một đầu trang chung, ba thẻ:
- **Nhật ký** `/journal`: ô "Hôm nay thế nào?", rồi các ngày cũ (nhật ký, việc xong, thói quen đã làm). Mục 13.3.
- **Ghi chú** `/knowledge`: thêm bằng một ô; sửa tại chỗ để viết thêm, đặt lĩnh vực, nguồn, ngày học, ghi chú liên quan (hai chiều, tối đa 20).
  Lọc theo lĩnh vực, tìm không dấu. Mức hiểu không còn trên giao diện, giá trị cũ giữ nguyên.
- **Ý tưởng** `/journal?tab=ideas`: ghi nhanh, sau đó chuyển thành việc hoặc ghi chú, hoặc xoá.

## 6. Quy tắc chung

- **Hoàn tác:** mọi thao tác xoá / dời / tích xong / bỏ gắn hiện toast có nút Hoàn tác **8 giây**, dừng đếm khi rê
  chuột hoặc có focus bàn phím (`sonner`, `useAutoDismiss`).
- **Giao diện** theo `DESIGN.md` (hướng "Trăng tròn dần"): dùng component trong `components/ui/`, `components/reui/`,
  khung `components/card.tsx`, nhãn `components/pill.tsx`; màu qua CSS variables cho cả hai theme.
- **Theme:** mặc định theo hệ điều hành, nhớ lựa chọn, không nhấp nháy khi tải.
- **Tiếp cận:** vòng focus rõ, tương phản đạt AA, tôn trọng `prefers-reduced-motion`, không tràn ngang ở 320–768px.
- **Lỗi đọc database:** trang báo "Chưa tải được dữ liệu" kèm nút Thử lại (`app/(app)/error.tsx`); không hiện dữ liệu cũ.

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
kéo thả sắp xếp mục tiêu, mục tiêu dạng số đo · bảng thống kê riêng, export báo cáo · đồ thị 3D · LLM (chờ ngân sách) ·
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
| 22/12/2026 | v3 "Dễ dùng": năm mục tiếng Việt, thói quen có màn riêng (thay "luôn đứng đầu Goal" 19/11), bỏ Dashboard và Brain, 3 bước đầu cho người mới, giao diện "Trăng tròn dần" thay "Sợi chỉ" | mục 5, 14, `DESIGN.md` |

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
- **`[[Tên]]`** trong ghi thêm của việc, ghi chú, nhật ký, nhìn lại là liên kết. Nút **"Nhắc tới việc, mục tiêu…"** (hoặc gõ `[[`) chọn từ danh
  sách nên không phải nhớ cú pháp. So tên không phân biệt hoa thường, có phân biệt dấu. Trùng tên thì lấy theo thứ tự: ghi
  chú, mục tiêu (kỳ mới nhất), việc chưa xong, việc đã xong, thói quen, dự án, lĩnh vực.
- Đổi tên một mục thì các chỗ nhắc `[[tên cũ]]` của người đó đổi theo, chỉ khi tên cũ không trùng với mục khác. Xoá mục thì
  giữ nguyên chữ; bấm vào báo "chưa có mục nào tên này" và cho tạo ghi chú.
- **Ctrl+K**: tìm mọi mục (không dấu), mở trang, thêm việc hoặc ý tưởng từ bất kỳ màn nào.

### 13.2 Chuỗi mục tiêu đủ cấp

Mục tiêu tuần thuộc tháng, tháng thuộc quý, quý thuộc năm (cùng `goals.parent_id`): cha đúng một cấp trên và kỳ của cha phải
chứa kỳ của con (tuần: tháng mà tuần chạm tới). Cha không tự xong theo con.

### 13.3 Nhật ký — "Mấy ngày qua ra sao?"

- Dòng ngày mới nhất trước: Daily Log, việc xong, thói quen đã làm, ghi chú học ngày đó. Ngày trống liền nhau gộp một dòng.
- Sửa được Daily Log của ngày đã qua. Một dòng "Học được" chuyển thành ghi chú bằng một nút.
- **Hộp ý tưởng**: ý tưởng ghi nhanh nằm chờ ở đây, chuyển thành việc hoặc ghi chú, hoặc xoá; đều có Hoàn tác.
- Ngày xong của việc đổi lúc 4:00 như Daily Log, để việc làm xong lúc 1 giờ sáng nằm cùng ngày với nhật ký đêm đó.

## 14. v3 — "Dễ dùng" (Trung yêu cầu 22/12/2026)

Trung: mở web như người mới thì không biết tương tác thế nào, quá nhiều thứ, rối mắt, không thấy các thứ liên kết với mình ra sao; thứ gì
kìm sản phẩm lại thì xoá, bất kể phần nào; mọi người phải dùng được. Plan: `docs/plans/completed/v3.md`. Không đổi schema, không xoá dữ liệu.

- **Bỏ hẳn:** Dashboard, Brain 3D, đường cong nối việc với mục tiêu, khối Kiến thức mới / Hạn 14 ngày / Ghi nhanh ở Hôm nay; ở Mục tiêu: dải
  Tập trung, Đường tới mục tiêu, thanh và thẻ các kỳ con, "kỳ trước định tập trung".
- **Không còn trên giao diện, dữ liệu cũ giữ nguyên:** mức ưu tiên và "Đang làm" của việc, loại mục tiêu, mức hiểu của ghi chú, hai trong
  bốn câu nhìn lại.
- **Gộp:** nhật ký, ghi chú, ý tưởng vào Ghi chép; 7 ngày trong tuần từ Goal sang Việc.
- **Tách:** thói quen thành màn riêng.
