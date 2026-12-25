# SPEC — Brainrot (Second Brain Web)

> **Nguồn sự thật duy nhất về phạm vi và hành vi sản phẩm.** Viết lại ngày 11/11/2026 bằng cách gộp `SPEC` v0.1 → v1.0;
> chỗ các bản cũ nói khác nhau thì lấy quyết định mới nhất của Trung. Bản cũ giữ nguyên văn ở `docs/specs/archive/`
> (comment trong code trỏ tới mục của file này, kiểu "SPEC.md mục 5.3").
> Agent được tự đổi phạm vi (`AGENTS.md` → Quyền tự quyết), miễn là sửa file này cho khớp trong cùng PR.
>
> **Trạng thái:** **v8** (25/12/2026): mục 1–9 tả sản phẩm hiện tại, mục 13 tả phần liên kết giữa các màn, mục 14, 15, 16 nói v3, v4, v5 đổi gì.
> Mục 10 và 12 là bản ghi phạm vi v1.1, v1.2 đã xong (`docs/plans/completed/`).

## 1. Mục đích và ràng buộc

Người có nhiều việc song song thì làm việc này rơi việc kia.
Brainrot gom việc, mục tiêu, thói quen và ghi chép vào một chỗ: mở ra là biết hôm nay làm gì, tuần này ra
sao, đang hướng tới điều gì.

**Tiêu chí thành công:** một người lạ tự đăng ký và ghi được việc đầu tiên trong một phút, không cần ai chỉ; Trung mở web ≥ 5 ngày/tuần trong 2
tuần liên tiếp.

| Ràng buộc | Giá trị |
|---|---|
| Người dùng | Bất kỳ ai tự đăng ký; mỗi người một tài khoản, dữ liệu riêng |
| Chi phí | 0 đồng: Neon free, Vercel Hobby, không dùng API LLM trả phí |
| Thiết bị | Máy tính và điện thoại đều dùng đủ; vùng bấm trên điện thoại ≥ 44px |
| Ngôn ngữ | Giao diện tiếng Việt đời thường, kể cả tên màn |
| Múi giờ | Asia/Ho_Chi_Minh cho mọi phép tính ngày |

**Mô hình nghiệp vụ:** một chuỗi **Mục tiêu → Việc → Ngày**. Có một kho việc duy nhất (màn khác thêm hay sửa việc cũng là ghi vào đúng
kho đó); mục tiêu gồm các việc; việc xếp vào ngày bằng **Làm ngày nào** (khác **Hạn** là ngày phải xong); thói quen làm mục tiêu tự xong.

## 2. Kiến trúc

```
Trình duyệt ──► Next.js trên Vercel (Server Components + Server Actions)
                   ├── proxy.ts: chưa có cookie hợp lệ → /login?next=<trang đang mở>
                   ├── lib/auth.ts, lib/session.ts: cookie phiên HMAC chứa userId, so lại với mật khẩu trong database
                   └── lib/db/: MỌI truy vấn, luôn lọc theo userId ──► Postgres (Neon)
```

- Stack: Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui + ReUI · Drizzle ORM + Neon Postgres ·
  Vitest · Vercel. Không dùng thư viện biểu đồ: tiến độ là con số.
- Không cache dữ liệu người dùng (cache dùng chung là chỗ dễ lộ dữ liệu nhất). Ghi xong gọi `refreshData()`
  (`lib/db/revalidate.ts`). Giao diện cập nhật lạc quan; lỗi thì trả về như cũ và báo lỗi.
- Một database Neon (Singapore) dùng chung cho dev và production. Migration ở `lib/db/migrations/`. `vercel.json` đặt máy chủ chạy ở Singapore
  (`sin1`), cạnh database: mỗi trang có nhiều truy vấn, chạy ở Mỹ thì lượt nào cũng đi nửa vòng trái đất.
- Quyết định kỹ thuật lâu dài: `docs/decisions/`.
- **Tổ chức code** (dọn 12/11/2026, gom code lặp và tách file 15/11/2026):
  - `app/(app)/<màn>/page.tsx` chỉ đọc dữ liệu và ghép thẻ; thẻ / form nằm ở `components/<màn>/`, trang không
    định nghĩa helper cho nơi khác import.
  - `app/actions/` Server Actions: kiểm tra đăng nhập (`isSignedIn`) → kiểm tra đầu vào (`isId`, `isDay` ở `lib/ids.ts`)
    → `runWrite()` (`lib/db/actions-db.ts`: lấy `userId` từ cookie, đổi lỗi đã biết sang câu dễ hiểu, `refreshData()`).
  - `components/<màn>/` giao diện riêng từng màn (`today`, `tasks`, `goals`, `habits`, `journal`,
    `knowledge`, `settings`), `components/links/` là ngăn chi tiết, Ctrl+K và ô chữ nối được; file nằm thẳng trong `components/` là thứ nhiều màn dùng chung (bảng ở `DESIGN.md` → Mảnh dùng chung);
    `components/ui/`, `components/reui/` là component thư viện; hook dùng chung ở `hooks/`.
  - `lib/db/` mọi truy vấn (server-only), mỗi màn một file đọc + ghi (`tasks`, `projects`, `daily-logs`, `habits`,
    `goals`, `knowledge`, `ideas`, `account`; `links` và `mentions` cho liên kết); `data.ts` là lớp đọc mà trang dùng. Phần còn lại của `lib/` là hàm thuần có test
    đặt cạnh (`*.test.ts`), gom thư mục khi có từ 2 file cùng chủ đề (`lib/links/`).
  - `app/api/item`, `app/api/index` chỉ đọc, cho ngăn chi tiết và Ctrl+K; `app/api/export` cho nút tải dữ liệu; `userId` lấy từ cookie như mọi chỗ khác.
  - Một file component nên dưới ~400 dòng; dài hơn thì tách component con ra file cùng thư mục.

## 3. Dữ liệu

Mọi bảng có `user_id` → `users.id` **ON DELETE CASCADE**. Ngày lưu kiểu `date` (YYYY-MM-DD, giờ Việt Nam).
Định nghĩa đầy đủ: `lib/db/schema.ts`.

| Bảng | Cột chính |
|---|---|
| `users` | email (duy nhất), name, password_hash (scrypt), target_date, target_label |
| `projects` | name (duy nhất theo user, ≤ 40 ký tự), sort |
| `tasks` | title, project_id?, status (Chưa làm / Đang làm / Xong), priority? (Cao / Vừa / Thấp), deadline?, planned_on?, done_on?, top_on? ("3 việc" của ngày đó, tối đa 3 việc / ngày), repeat? (cách lặp lại), repeat_of? (là lần kế tiếp của việc nào; mỗi việc một lần kế tiếp), note |
| `goals` | title, level (năm / quý / tháng / tuần), start (ngày đầu kỳ; tuần = thứ Hai), type (Ưu tiên / Thường), done, habit_id?, threshold?, parent_id? (mục tiêu một cấp trên mà nó thuộc về, mục 13.2), deleted_at (xoá mềm) |
| `goal_tasks` | goal_id, task_id (mỗi việc gắn tối đa một mục tiêu) |
| `habits` | name, from_month, to_month? (trống = còn theo dõi), per_week? (1–6 ngày mỗi tuần, trống = mỗi ngày), sort |
| `habit_days` | habit_id, day (lưu theo id nên đổi tên không mất lịch sử) |
| `habit_pauses` | habit_id, from_day, to_day: các lần tạm nghỉ đã xong, từ `from_day` tới trước `to_day`; lần đang nghỉ nằm ở `habits.to_month` |
| `daily_logs` | day (duy nhất theo user), done, dropped, learned |
| `reflections` | level, start, went_well, lesson, grateful, next_focus, motto (duy nhất theo user + level + start) |
| `ideas` | text, created_at (Hộp ý tưởng ở Journal) |
| `fields` | Lĩnh vực của ghi chú: name (duy nhất theo user, ≤ 40 ký tự), sort |
| `knowledge` | title (≤ 200 ký tự), field_id? (xoá lĩnh vực → trống), level (Mới học / Hiểu / Áp dụng được), summary, source_url? (chỉ http / https), learned_on?, created_at |
| `knowledge_links` | from_id, to_id: hai ghi chú "liên quan tới" nhau (mỗi cặp một dòng, hai chiều) |
| `login_attempts` | email, thời điểm (chống dò mật khẩu) |
| `push_devices` | máy đã bật nhắc: endpoint (địa chỉ do trình duyệt cấp, không trùng, không đưa ra ngoài), hour (5–23), sent_on (ngày nhắc gần nhất) |

Mỗi ô văn bản ≤ 2000 ký tự; mỗi ô nhật ký ≤ 10.000.

## 4. Đăng nhập và quyền

- **Tự đăng ký** ở `/signup`: chỉ hỏi email và mật khẩu (từ 8 ký tự, chặn mật khẩu quá phổ biến), tạo xong vào thẳng app. Tên đặt sau ở Cài đặt.
  Email đã có tài khoản thì báo ngay dưới ô và mời đăng nhập. Không gửi thư xác minh. Có giới hạn số lần đăng ký theo địa chỉ mạng và theo ngày
  (`lib/db/login-throttle.ts`).
- **Đăng nhập** bằng email + mật khẩu ở `/login`. Không có Google.
- **Quên mật khẩu** (`/forgot`): email + **mã lấy lại mật khẩu** + mật khẩu mới → vào luôn, các máy khác bị đăng xuất. Mã 16 ký tự hiện một lần sau khi
  tạo tài khoản, xem lại ở Cài đặt (phải nhập mật khẩu). Mã tính từ `AUTH_SECRET` và hash mật khẩu (`lib/recovery.ts`), không lưu trong database; đổi
  mật khẩu hay đổi `AUTH_SECRET` thì mã cũ hết dùng và app đưa mã mới. Giới hạn lượt sai như đăng nhập, đếm riêng. Màn đưa mã hiện lại email vừa đăng ký và nhắc một lần nếu chưa tải hay chép. Mất cả mã thì
  viết cho `CONTACT_EMAIL` (`lib/site.ts`, trống thì không hiện), Trung đặt lại bằng `npm run user:password`.
- Đăng xuất về trang đăng nhập kèm dòng "Bạn đã đăng xuất."
- Cookie phiên `sb_session` = `<userId>.<hạn>.<dấu mật khẩu>.<chữ ký HMAC>`, sống 30 ngày, ký bằng `AUTH_SECRET`. Dấu mật khẩu là HMAC của hash
  đang lưu, không để lộ hash.
- **Đổi mật khẩu hoặc xoá tài khoản thì mọi máy khác bị đăng xuất ngay** (cả khi Trung đặt lại bằng `npm run user:password`); máy đang đổi được cấp
  cookie mới nên ở lại. `proxy.ts` chỉ xem chữ ký; `lib/session.ts` so dấu với database ở mọi lần đọc và ghi, mỗi lượt vẽ trang hỏi một lần.
  - Trang: qua `/session-ended` để xoá cookie rồi về `/login` kèm lý do. Route này tự kiểm lại phiên, nên link lạ không đăng xuất được ai.
  - `/api/*`: 401. Server Action: trả câu "Phiên đăng nhập đã hết", không chuyển trang, nên chữ đang gõ còn nguyên.
  - Không hỏi được database thì báo lỗi như thường, không đăng xuất.
- Cookie kiểu cũ (cấp trước 22/12/2026, không có dấu) dùng tiếp tới hết hạn, nhưng hết hiệu lực ngay khi tài khoản đổi mật khẩu hay bị xoá. Biết được
  nhờ hash tạo từ bản này có đuôi `$2`. Từ 22/01/2027 không còn cookie kiểu cũ nào sống, bỏ nhánh này trong `lib/auth.ts` được.
- Sai mật khẩu **5 lần trong 15 phút** từ một mạng → email đó bị khoá tạm 15 phút **ở mạng đó**, nên người lạ biết email không khoá được chủ tài
  khoản. Cộng mọi mạng thì tối đa 20 lần. Hỏi lại mật khẩu trong Cài đặt cũng giới hạn 5 lần; email lạ cũng được ghi nên không lộ email nào có
  tài khoản; lỗi ở bước kiểm tra thì bỏ qua để không khoá cả ứng dụng.
- Mở link khi chưa đăng nhập → đăng nhập xong quay lại đúng trang đó (`next`, chỉ nhận đường dẫn nội bộ).
- **Hạn mức mỗi tài khoản** (`lib/db/quota.ts`): 20.000 việc (1.000 mỗi ngày), 5.000 ghi chú, 5.000 mục tiêu, 200 thói quen, để một tài khoản không
  làm đầy database dùng chung.
- Header: không trang nào nhúng được Brainrot vào khung (`next.config.ts`).
- **Mọi** hàm `lib/db/` nhận `userId` lấy từ cookie trên server, không bao giờ từ form hay URL; sửa / xoá theo id luôn
  kèm `user_id`. Có test cách ly giữa hai người dùng.

## 5. Các màn

Năm mục: **Hôm nay · Việc · Thói quen · Mục tiêu · Ghi chép**, nằm trên băng xanh ở đầu trang (máy tính) hoặc cạnh dưới (điện thoại). Bên phải
băng có **Tìm** (Ctrl+K) và menu tài khoản: Cài đặt, sáng / tối, Đăng xuất. Bấm tên một mục ở bất kỳ màn nào mở ngăn chi tiết (mục 13.1).
`/` là trang giới thiệu, đã đăng nhập thì → `/today`; `/planner` → `/tasks`; `/dashboard` → `/today`; `/brain` → `/knowledge`; `/tasks?view=week` → `/tasks`.
Mỗi màn trả lời một câu hỏi. Màn nào thêm được thứ gì thì có một dòng "+ Thêm …"; các lựa chọn chỉ hiện khi đã gõ chữ.

### 5.0 Trang giới thiệu, tạo tài khoản và đăng nhập

- `/`: tờ lịch hôm nay và một danh sách việc **gõ thử được ngay**, chưa cần tài khoản. Việc gõ thử chỉ nằm trong thẻ trình duyệt đang mở; tạo tài
  khoản xong thì vào thẳng tài khoản mới, bỏ qua câu hỏi đầu. Bên dưới mỗi điều app làm được đi kèm chính thứ đó, không ảnh chụp, không lời khen.
- `/privacy`: lưu gì, ở đâu, không làm gì, cách lấy lại và xoá. Chỉ ghi điều code đang làm thật; đổi nơi lưu hay thêm công cụ đo đếm thì sửa trang này.

- `/signup`: email + mật khẩu (ít nhất 8 ký tự), không hỏi tên. Tạo xong hiện mã lấy lại mật khẩu (tải về hoặc chép), bấm tiếp thì tới trang đang định mở, không thì Hôm nay. Email đã có thì báo và
  có lối sang Đăng nhập. `/login` có lối sang Tạo tài khoản; hai trang giữ `?next=` cho nhau.
- Chưa xác minh email (cần dịch vụ gửi thư).

### 5.1 Hôm nay — "Giờ làm gì?"

- **Ngày làm việc đổi lúc 4:00:** 0:00–3:59 vẫn tính là tối hôm trước cho nhật ký, thói quen, việc hôm nay và ngày xong của việc. Hạn và
  "trễ" vẫn đổi lúc 0:00.
- **3 bước đầu:** tài khoản chưa có việc, thói quen, mục tiêu nào thì cạnh tờ lịch chỉ có từng câu hỏi một, bỏ qua được: hôm nay cần làm gì →
  giữ thói quen nào (có gợi ý) → tuần này muốn đạt điều gì, kèm ô "Việc ‘…’ giúp mục tiêu này".
- **Tờ lịch:** ngày, thứ, tháng, ngày âm lịch, và đếm ngược nếu có đặt.
- **Việc:** tối đa 3 việc quan trọng chữ lớn (kèm tên mục tiêu), rồi việc từ hôm trước ("từ hôm qua"), việc tới hạn, việc xếp cho hôm nay. Tích
  tại chỗ, có Hoàn tác; việc xong ở nguyên chỗ tới hết ngày. Việc nào quan trọng thì chọn trong ngăn chi tiết; server chặn việc thứ 4; dời ngày
  thì hết quan trọng.
- **Thói quen:** mỗi thói quen một ô vuông của hôm nay. Ngày khác tích ở màn Thói quen.
- **Nhiều việc tồn:** trên 4 việc từ hôm trước thì gập thành một dòng "14 việc từ hôm trước"; mở ra có **Dời … việc sang hôm nay** và **Để sau hết**,
  Hoàn tác được cả lượt. Nhóm Trễ ở màn Việc cũng có hai nút này. Việc quá hạn thì không dời theo lượt, phải đổi hạn.
- Hôm nay chưa có việc nào mà sắp tới có thì hiện luôn, ví dụ "Ngày mai: Mua sữa".
- **Từ 18:00** có thêm "Viết nhật ký" và "Việc cho mai" mở ngay tại chỗ; ban ngày chỉ là link. Chọn cho mai: mỗi việc một
  nút "Để mai", bấm lại thì về ngày cũ. Việc còn dở hiện đủ; việc đã xếp sẵn cho mai chỉ là một dòng đếm.

### 5.2 Việc — "Còn những gì?"

- **Thêm việc:** gõ tên rồi chọn Hôm nay / Mai / Để sau / Ngày khác, mặc định Hôm nay. Hạn, dự án, mục tiêu đặt trong ngăn chi tiết.
- **Viết ngày ngay trong câu** (`lib/quick-date.ts`), ở mọi chỗ thêm việc kể cả Ctrl+K: "mai", "thứ 6 tuần sau", "3 ngày nữa", "cuối tháng", "25/12" ở đầu
  hoặc cuối câu thành ngày làm; có "hạn" hay "trước" đứng trước thì thành hạn. Gõ không dấu cũng được. Ngày đọc được hiện ngay dưới ô, bấm "Giữ
  nguyên chữ" thì thôi. Giờ viết sau ngày ("mai 9h") thì ở lại trong tên. Phân vân thì không đọc: "sinh nhật chị Mai", "đọc 1/2 chương", "lần thứ 2",
  "28/12 đến 30/12", và ngày vừa qua trong 60 ngày đều giữ nguyên.
- **Lặp lại** (`lib/repeat.ts`): mỗi ngày, thứ Hai tới thứ Sáu, mỗi thứ …, ngày … mỗi tháng. Đặt trong ngăn chi tiết hoặc viết trong câu ("đổ rác mỗi
  thứ 6"). Tích xong thì lần kế tiếp tự hiện ở ngày của nó; lần đã lỡ thì bỏ qua, không dồn. Dời một lần không làm lệch các lần sau. Bỏ tích thì
  lần kế tiếp mất, trừ khi đã sửa hoặc đã dời ngày. Mục tiêu đã hết kỳ thì lần kế tiếp không thuộc mục tiêu đó nữa. Muốn dừng thì chọn "Không" hoặc xoá việc.
- **Danh sách:** nhóm theo Trễ, từng ngày, Để sau, số ngày nằm ở lề. Lọc dự án chỉ hiện khi có từ hai dự án, nằm trong URL.
- **Tích xong** → ngày xong = hôm nay; dòng gạch ngang đứng yên 2,5 giây rồi mới rời danh sách, để chạm đúp không tích nhầm việc kế bên; mục "Đã xong" thu gọn, bỏ tích được,
  có sẵn 30 ngày gần nhất, cũ hơn thì bấm "Xem thêm" (`?done=all`). Hôm nay và Mục tiêu cũng chỉ tải việc cần tới. **Xoá** ngay, có Hoàn tác chèn lại đúng như cũ.
- Mức ưu tiên và trạng thái "Đang làm" không còn trên giao diện, giá trị cũ giữ nguyên.

### 5.3 Thói quen — "Tôi có đều không?"

- Địa chỉ `/habits?level=week|month|quarter|year&period=…`, mặc định tuần.
- **Tuần:** mỗi thói quen bảy ô vuông, bấm để tích hôm nay và ngày đã qua. **Tháng:** tờ lịch của thói quen đang chọn, chạm ngày để tích.
  **Quý, Năm** (`components/habits/trend.tsx`): mỗi thói quen một hàng cột, Năm là 12 tháng, Quý là các tuần. Cột cao theo phần đã làm trên phần cần
  làm, chạm vạch ngang là đủ, số trên cột là số ngày; cột đang chạy vẽ nhạt và chỉ tính tới hôm nay, nên không trông như tụt. Bấm cột để mở tháng
  hay tuần đó. Không dùng lưới ô kiểu GitHub.
- Kỳ hiện tại là kỳ cuối, không lật sang kỳ chưa tới. Ngày trước hôm tạo thói quen vẽ nét đứt: ghi bù được, không phải đã lỡ.
- **Cần làm:** mỗi ngày (mặc định) hoặc 1–6 ngày mỗi tuần, chọn lúc thêm hay trong ngăn chi tiết; viết "3 buổi/tuần" trong tên cũng được. Vài ngày
  mỗi tuần thì hiện "1/3 tuần này", ngày nghỉ không bị tính là lỡ, không đếm ngày liền, và tổng của kỳ là **số tuần đủ** ("21/51 tuần đủ") để tuần làm dư không bù cho tuần bỏ.
- **Cách tính:** số ngày làm trên số ngày đã qua kể từ ngày tạo (hoặc ngày tích bù sớm nhất). Hôm nay chưa tích thì chưa tính là lỡ.
- Bấm tên một thói quen để đổi tên (giữ lịch sử, vì lưu theo id), sắp thứ tự, **tạm nghỉ** (giữ ngày đã tích, theo dõi tiếp được; những ngày
  nghỉ vẽ nét đứt, không bị tính là lỡ, không làm đứt chuỗi và mục tiêu gắn kèm không đòi), **xoá hẳn**
  (có Hoàn tác) và thấy mục tiêu nó đang giúp.

### 5.4 Mục tiêu — "Tôi đang hướng tới đâu?"

- **Tuần / Tháng**, mặc định Tuần, ‹ › đổi kỳ. **Quý / Năm** chỉ bày ra khi đã có mục tiêu ở đó; chưa có thì trang Tháng có link tới. URL giữ kỳ: `/goals?level=month&period=2026-10` (`2026`, `2026-Q4`,
  `2026-10`, `2026-W44`). Tuần bắt đầu thứ Hai.
- **Một danh sách:** tiến độ nằm ở lề ("1/5" việc, hoặc "14/25 ngày" đã làm trên số ngày cả kỳ cần làm nếu gắn thói quen, hoặc một ô tích lớn nếu chưa có gì để
  đếm), bên phải là tên, các việc và mục tiêu nhỏ hơn, dòng thêm việc. Mục tiêu nhỏ hơn chưa có gì để đếm thì tích xong ngay tại đó.
- **Tự xong** (chỉ tính lúc hiển thị): đã tích tay; hoặc thói quen gắn kèm đạt ngưỡng (mặc định 80%: hết kỳ
  thì xét %, chưa hết kỳ thì phải làm đủ số ngày của cả kỳ); hoặc mọi việc gắn kèm đã xong.
  Mục tiêu lớn **không** tự xong theo mục tiêu nhỏ. Mục tiêu theo thói quen có luôn dòng thói quen kèm ô tích hôm nay; ngưỡng gõ bằng **số ngày**
  ("10 trên 14 ngày"), database vẫn giữ số %.
- **Bấm tên** mở ngăn chi tiết, sửa và tự lưu ở đó: tên, để tới mục tiêu lớn hơn, gắn thói quen và ngưỡng %, đánh dấu xong, chia nhỏ (mục 13.2), xoá.
- **Thêm việc dưới mục tiêu** cũng chọn được Hôm nay / Mai / Để sau (mặc định Để sau) và câu báo nói rõ ngày.
- **Kỳ trước còn dở** thì đầu kỳ này nhắc tên các mục tiêu đó, "Đưa sang tuần này" hoặc "Bỏ qua".
- **Chuyển sang kỳ sau** (kỳ sau cũng đã qua thì sang kỳ hiện tại) chỉ hiện khi kỳ đã hết và còn mục tiêu chưa có ở kỳ sau: tạo bản sao các mục tiêu chưa xong, giữ thói quen và số % cần
  đạt, không kèm việc; có Hoàn tác.
- Một tuần chỉ có một tên: "Tuần này" hoặc khoảng ngày "Tuần 14–20/12", không dùng số thứ tự tuần.
- **Nhìn lại** thu gọn cuối trang, một bản ghi mỗi kỳ, bản nháp tự lưu. Loại Ưu tiên / Thường không còn trên giao diện, giá trị cũ giữ nguyên.

### 5.5 Cài đặt

- **Nhắc mỗi ngày:** chọn giờ, bật **thông báo** trên máy này: còn việc gì hôm nay, thói quen nào chưa tích; bấm vào thì mở Hôm nay. Mỗi máy một giờ
  riêng, mỗi ngày tối đa một lần, tới trong khoảng 15 phút đầu của giờ đó. Vercel Schedules gọi `/api/remind/send` mỗi giờ (`vercel.json`); app chỉ gửi
  một tín hiệu **rỗng** qua dịch vụ thông báo của trình duyệt (Google, Apple, Mozilla, Microsoft), máy tự hỏi app nội dung (`/api/remind`). Đăng xuất
  thì thôi nhắc. iPhone, iPad phải thêm vào màn hình chính trước. Vẫn có cách cũ: thêm sự kiện có chuông vào ứng dụng Lịch.
- **Cài lên máy này:** chỉ hiện khi trình duyệt cài được (iPhone thì chỉ cách bấm).
- **Mất mạng vẫn dùng được:** xem năm mục và Ghi chú (bản tuần, danh sách đang mở): app tự lưu bản mới nhất vào máy (`lib/offline.ts`, `public/sw.js`), hiện dải
  báo kèm giờ của bản lưu, có mạng lại thì tự lấy bản mới. Về trang đăng nhập là bản lưu bị xoá.
  **Thêm việc, tích việc, tích thói quen** lúc đó nằm trong máy (`lib/outbox.ts`), dòng việc ghi "chờ có mạng để gửi", mở lại Brainrot khi có mạng thì tự
  gửi theo đúng thứ tự qua `/api/sync`; gửi lại không ra hai việc vì id do máy đặt sẵn. Ngày xong là ngày bấm. Việc đã xoá ở máy khác thì báo. Thao tác
  database chắc chắn không nhận thì báo kèm tên việc rồi gửi tiếp cái sau, không chặn cả hàng. Hết
  phiên thì giữ tới khi đúng người đó đăng nhập lại. Mọi thao tác khác (sửa, dời ngày, xoá, nhật ký, mục tiêu, ghi chú) vẫn cần mạng.
- **Tải dữ liệu về:** một trang HTML đọc và in được, hoặc JSON.

Dự án sửa ở cuối màn Việc, Lĩnh vực ở cuối màn Ghi chú (thu gọn; xoá khi không còn dùng).

Còn lại: tên · sáng / tối · đếm ngược tới một ngày · đổi mật khẩu · mã lấy lại mật khẩu · đăng xuất ·
**Xoá tài khoản** (gõ lại email + mật khẩu; xoá toàn bộ dữ liệu, không hoàn tác).

### 5.6 Ghi chép — "Đã qua thế nào, học được gì?"

Hai chữ lớn trên cùng, mỗi chữ một trang:
- **Nhật ký** `/journal`: ô "Hôm nay thế nào?", rồi các ngày cũ. Mục 13.3.
- **Ghi chú** `/knowledge`: thêm bằng một dòng; bấm tên mở ngăn để viết thêm, đặt lĩnh vực, ngày ghi, link nguồn, nối với ghi chú khác (hai chiều,
  tối đa 20); mỗi ô tự lưu.
  Lọc theo lĩnh vực, tìm không dấu. Mức hiểu không còn trên giao diện, giá trị cũ giữ nguyên.
- Ghi chú có nút **Thành việc** (có Hoàn tác). Đang viết dở mà tải lại trang thì chữ còn nguyên.
- **Ý tưởng** gộp vào Ghi chú từ v8: `/journal?tab=ideas` → `/knowledge`; ý tưởng cũ còn nguyên ở cuối trang Ghi chú, chuyển thành việc, ghi chú
  hoặc xoá được. Bảng `ideas` giữ nguyên.

## 6. Quy tắc chung

- **Hoàn tác:** mọi thao tác xoá / dời / tích xong / bỏ gắn hiện toast có nút Hoàn tác **8 giây**, ở lại
  khi đang rê chuột hoặc có focus bàn phím (`components/undo-toast.ts`).
- **Dòng thêm:** Enter là ô trống ngay để gõ mục kế, các lần thêm lưu lần lượt đúng thứ tự gõ. Lưu lỗi thì chữ quay lại ô; ô đã có chữ khác hoặc
  đã rời trang thì câu báo giữ nó, kèm nút "Thử lại", tới khi lưu được hoặc bấm đóng.
- **Trang mở qua đêm** tự lấy bản mới khi quay lại, lúc sang ngày (0:00, 4:00) và tới tối (18:00) (`components/day-watch.tsx`).
- **Ô tên** cũng tự lưu khi ngừng gõ; lưu lỗi thì giữ chữ vừa gõ, không quay về tên cũ.
- **Mất mạng** không làm mất chữ đang gõ và không báo "đã xong" khi chưa lưu được; đóng ngăn lúc chưa lưu được thì câu báo có nút "Thử lại".
- **Giao diện** theo `DESIGN.md` (hướng "Lịch bloc"): dùng mảnh dùng chung ở đó; màu qua CSS variables cho cả hai theme.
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
- Mọi thay đổi giao diện: xem bằng mắt ở 1440×900 và 375px, cả hai theme, tài khoản demo đầy và trống (`npm run demo:seed`, `-- --empty`), bấm thử thật.

## 9. Ngoài phạm vi

Chia sẻ / việc nhóm giữa các tài khoản · app trên App Store, Google Play · thu phí · đa ngôn ngữ · nhập dữ liệu
từ Notion · thư xác minh email (cần dịch vụ gửi thư) · sửa, dời ngày, viết nhật ký khi mất mạng · đăng nhập Google · kéo thả việc giữa các ngày, khối giờ trong ngày ·
kéo thả sắp xếp mục tiêu, mục tiêu dạng số đo · bảng thống kê riêng · đồ thị 3D · LLM (chờ ngân sách) ·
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
| 22/12/2026 | v4 "Lịch bloc": tự đăng ký, giao diện mới thay "Trăng tròn dần", bỏ chữ mẫu và câu phụ, sửa mọi thứ trong ngăn chi tiết; agent tự quyết phạm vi | mục 4, 5, 15, `DESIGN.md` |
| 22/12/2026 | v5: font Mona Sans + Be Vietnam Pro, viết ngày trong câu, trang giới thiệu gõ thử được, cài như ứng dụng, nhắc qua Lịch, tải dữ liệu, máy chủ về Singapore | mục 5, 16, `DESIGN.md` |
| 22/12/2026 | Đổi mật khẩu hoặc xoá tài khoản thì đăng xuất các máy khác, bằng dấu mật khẩu trong cookie; không đổi schema, không bắt ai đăng nhập lại | mục 4 |
| 22/12/2026 | Việc lặp lại; thói quen 1–6 ngày mỗi tuần (trước đó chỉ có mỗi ngày) | mục 5.2, 5.3 |
| 22/12/2026 | Tự lấy lại mật khẩu bằng mã (không cần dịch vụ thư, không đổi schema); mất mạng vẫn xem được các trang chính | mục 4, 5.0, 5.5 |
| 23/12/2026 | Nhắc mỗi ngày bằng thông báo của máy, tín hiệu rỗng nên không dịch vụ nào thấy tên việc; thêm bảng `push_devices` | mục 3, 5.5 |
| 23/12/2026 | Mất mạng vẫn thêm việc, tích việc và thói quen; giữ trong máy rồi tự gửi, không đổi schema | mục 5.5 |
| 25/12/2026 | v8: năm agent rà soát cả sản phẩm; nhật ký tự lưu và ghép chữ hai máy, trang qua đêm tự mới, chống chạm đúp | `docs/plans/completed/v8.md` |
| 25/12/2026 | Tạm nghỉ rồi theo dõi tiếp thì những ngày nghỉ không còn bị tính là lỡ; thêm bảng `habit_pauses` (Trung đồng ý) | mục 5.3 |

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
- **Việc** mở ra là sửa được, ô nào đổi thì lưu ô đó: tên, ngày làm, hạn, mục tiêu, dự án, việc quan trọng, ghi chú. Các loại khác có nút sửa
  hoặc xoá tương ứng, các mục nối trực tiếp, và "Được nhắc tới ở". Phần trống thì không hiện.
- **`[[Tên]]`** trong ghi chú của việc, ghi chú, nhật ký, nhìn lại là liên kết; gõ `[[` thì hiện danh sách để chọn. So tên không phân biệt hoa
  thường, có phân biệt dấu. Trùng tên thì lấy theo thứ tự: ghi chú, mục tiêu (kỳ mới nhất), việc chưa xong, việc đã xong, thói quen, dự án,
  lĩnh vực.
- Đổi tên một mục thì các chỗ nhắc `[[tên cũ]]` của người đó đổi theo, chỉ khi tên cũ không trùng với mục khác. Xoá mục thì
  giữ nguyên chữ; bấm vào báo chưa có mục nào tên này và cho tạo ghi chú.
- **Tìm (Ctrl+K)**: tìm mọi mục (không dấu), thêm việc hoặc ý tưởng từ bất kỳ màn nào.

### 13.2 Chuỗi mục tiêu đủ cấp

Mục tiêu tuần thuộc tháng, tháng thuộc quý, quý thuộc năm (cùng `goals.parent_id`): cha đúng một cấp trên và kỳ của cha phải
chứa kỳ của con (tuần: tháng mà tuần chạm tới). Cha không tự xong theo con.

### 13.3 Nhật ký — "Mấy ngày qua ra sao?"

- Ngày mới nhất trước, số ngày ở lề: nhật ký, rồi một dòng gộp việc xong, thói quen, ghi chú của ngày đó. Ngày không viết gì và không xong việc
  nào thì không chiếm chỗ, nằm trong "Viết bù cho ngày đã qua".
- **Tự lưu** khi ngừng gõ hoặc rời ô (`components/journal/use-log.ts`), không có nút Lưu. Chữ chưa tới được máy chủ thì nằm trong máy kèm bản gốc
  lúc bắt đầu gõ, mở lại Brainrot ở bất kỳ màn nào là tự gửi, kể cả đã sang ngày khác. Hai máy cùng viết một ngày thì **ghép, không đè**
  (`lib/merge-text.ts`); Nhìn lại cũng vậy.
- Sửa được nhật ký của ngày đã qua, xoá trắng cũng được. Một dòng "Học được" chuyển thành ghi chú bằng một nút.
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

## 15. v4 — "Lịch bloc" (Trung yêu cầu 22/12/2026)

Trung: giao diện vẫn còn "hơi AI quá"; làm trang đăng ký; bỏ các chữ "ví dụ" cho đỡ rối mắt; bỏ rào cản không cần thiết. Không đổi schema, không
xoá dữ liệu.

- **Diện mạo mới** lấy từ tờ lịch bloc treo tường: giấy trắng, một màu xanh lá, số ngày in thật to, đỏ cho Chủ nhật và việc trễ, dòng kẻ thay cho
  thẻ. Vầng trăng, thẻ bo góc, thanh bên, chữ mẫu trong ô nhập đều bỏ. Hệ giao diện: `DESIGN.md`.
- **Trang Tạo tài khoản riêng** (mục 5.0).
- **Bỏ:** xem Việc theo tuần (danh sách đã nhóm theo ngày), khối mục tiêu tuần ở Hôm nay (tên mục tiêu nằm dưới việc), mọi form sửa trong trang
  (việc, mục tiêu, thói quen, ghi chú sửa trong ngăn chi tiết, tự lưu), nút "Nhắc tới…" (gõ `[[`).
- **Agent tự quyết** thay đổi sản phẩm và giao diện (`AGENTS.md`, mục "Quyền tự quyết").

## 16. v5 (Trung yêu cầu 22/12/2026)

Trung: chưa ưng font, thích font của Vinamilk; nâng web lên hàng đầu so với các trang cùng loại. Plan: `docs/plans/completed/v5.md`.

- **Font:** font Vinamilk (VNM) là font đặt riêng, không có bản để mua hay dùng. Chọn Mona Sans khép hẹp, đậm nhất: gần chất chữ đó nhất trong các
  font miễn phí có tiếng Việt. Chữ đọc là Be Vietnam Pro.
- **Lấy từ các app đứng đầu:** viết ngày trong câu (Todoist), đếm ngày làm được thay vì chuỗi (đã có từ v3), dữ liệu mang đi được, cài như ứng dụng, việc lặp lại tự sinh lần sau, thói quen vài ngày mỗi tuần.
