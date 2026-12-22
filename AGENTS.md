# Agent Instructions

<!-- HARNESS:BEGIN -->
## Harness

Start with the requested outcome and use the repository as the system of record.
Find the relevant code, interfaces, commands, tests, and evidence through the
repository map in `docs/README.md`. `docs/WORKFLOW.md` describes repository
understanding, missing capabilities, authority, and trust.

- Respect the requested scope. Inspection does not authorize edits or operation.
- Prefer source references over duplicate summaries. Preserve product intent
  and rationale that code and tests do not express.
- Identify missing capabilities needed to act, observe, or verify. Report what
  is unavailable or unproven instead of inventing commands or claiming success.
- Before changing externally observable policy, establish repository authority.
  Stop at material unresolved choices; configurable defaults are not authority.
- Preserve user-owned state and use the repository's native safety and validation
  checks. Explain observed results and their limits.
- Only invoke a Harness skill when the user explicitly requests it.

Consumer repositories own their task workflow and planning. Harness provides
context and optional tools, without a task database or orchestration lifecycle.
<!-- HARNESS:END -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Second Brain Web (repo Brainrot)

> File này là **nguồn hướng dẫn duy nhất** cho mọi agent. `CLAUDE.md` chỉ import file này.
> Sửa quy tắc dự án ở đây, **bên ngoài** cặp marker `HARNESS:BEGIN/END`
> (phần trong marker do `harness update` quản lý).

Đọc `SPEC.md` trước khi sửa hành vi sản phẩm. SPEC tả sản phẩm **đang có** và những ràng buộc thật; nó không phải danh sách việc được phép làm.

> **Trạng thái:** đang chạy ở https://brainrot-blue.vercel.app. Plan đang chạy nằm trong `docs/plans/active/`, plan đã xong ở
> `docs/plans/completed/`. SPEC cũ (v0.1 → v1.0) là lịch sử ở `docs/specs/archive/`.

## Quyền tự quyết (Trung yêu cầu 22/12/2026)

Trung muốn sản phẩm tốt nhất cho mọi người dùng, không muốn đọc đề xuất hay duyệt từng bước.

- **Tự quyết, không hỏi:** giao diện, chữ, bố cục, cách dùng, thêm, gộp hoặc bỏ tính năng để dễ dùng hơn, sửa lỗi, dọn code, tổ chức lại
  tài liệu. Làm xong thì sửa `SPEC.md` cho khớp sản phẩm trong cùng PR. Quyết định cũ trong SPEC, DESIGN hay code không phải lý do để
  giữ một thứ làm sản phẩm kém đi.
- **Phải hỏi trước:** việc tốn tiền; xoá hoặc làm mất dữ liệu người dùng; đổi schema (dev và production chung một database, Trung tự chạy
  `npm run db:migrate`); nới lỏng bảo mật; đổi repo sang công khai; gửi dữ liệu ra dịch vụ ngoài.
- Bỏ một tính năng thì chỉ bỏ giao diện và code, giữ dữ liệu cũ; địa chỉ cũ chuyển hướng về chỗ mới.

## Thứ tự ưu tiên khi hướng dẫn mâu thuẫn

1. Yêu cầu của Trung trong chat.
2. `SPEC.md` (phạm vi, hành vi sản phẩm).
3. Các mục bên dưới của file này (quy tắc dự án).
4. Khối Harness ở trên và `docs/WORKFLOW.md` (cách làm việc chung).

Harness tự nói repo sở hữu quy trình riêng, nên khi lệch nhau thì quy tắc dự án thắng. Ví dụ: Harness bảo dừng ở lựa chọn sản phẩm chưa chốt;
ở đây mục "Quyền tự quyết" cho phép tự chọn.

## Harness trong dự án này

- **Sản phẩm:** nguồn sự thật là `SPEC.md` ở gốc repo (một file hiện hành). Không tách SPEC ra `docs/product/`.
- **Quyết định thiết kế/sản phẩm** → sửa thẳng đoạn tương ứng trong `SPEC.md`, thêm một dòng vào mục 11 "Nhật ký quyết định".
  `docs/decisions/` chỉ dùng cho quyết định kỹ thuật lâu dài (ví dụ cách tổ chức database), dùng template `docs/templates/decision.md`.
- **Plan:** việc kéo dài nhiều bước thì có plan ở `docs/plans/active/` (cập nhật sau mỗi bước); xong thì chuyển sang `docs/plans/completed/`.
  Mục "Active Plans" trong `docs/plans/README.md` là chữ mặc định của Harness, không phản ánh repo này.
- **Bằng chứng hoàn thành (proof):** `npm run lint` + `npm test` (vitest) + `npm run build` không lỗi; mọi
  thay đổi giao diện phải được **xem bằng mắt** ở 1440×900 và 375px, cả hai theme, với tài khoản demo đầy và tài khoản trống
  (`npm run demo:seed -- --empty`), và bấm thử thật trên tài khoản demo.
- **Git:** Trung cho phép agent tự tạo nhánh, commit, push, mở PR và **tự merge PR** vào `main`
  sau khi bước đó build/lint sạch. Không đổi CI hay branch protection nếu Trung chưa yêu cầu.
  **Giữ nhánh sau khi merge** (Trung yêu cầu 26/10/2026): `gh pr merge --merge`, **không** `--delete-branch`.
- **Skill Harness** (`.agents/skills/`) chỉ chạy khi Trung gọi tên rõ ràng.
- `docs/README.md` là file của Harness, có nhắc `ARCHITECTURE.md`, `HARNESS.md`, `crates/`…
  của repo gốc Harness. Các file đó **không tồn tại** ở đây; bỏ qua.
- Không sửa file Harness quản lý (`docs/WORKFLOW.md`, `docs/README.md`, `docs/templates/`, `.agents/`, `.harness-core/`)
  trừ khi Trung yêu cầu; cập nhật bằng `scripts/bin/harness update`.
- Khi scaffold Next.js (`create-next-app`): không để nó ghi đè `AGENTS.md`, `CLAUDE.md`, `.gitignore`, `docs/`.

## Về người dùng

**Trung** (chủ dự án) không viết code ở dự án này: agent làm từ đầu tới lúc lên web, Trung xem kết quả.

**Người dùng sản phẩm** là bất kỳ ai tự đăng ký, chưa từng nghe tới Brainrot, mở bằng máy tính hoặc điện thoại. Khi phân vân, chọn cách mà người
này hiểu ngay không cần giải thích.

## Cách giao tiếp

- Trả lời bằng tiếng Việt, ngắn gọn, thẳng thắn, đi vào trọng tâm.
- Thuật ngữ tiếng Anh / khái niệm mới → giải thích ngắn trong ngoặc. Ví dụ: "middleware (đoạn code chạy trước mỗi request để kiểm tra đăng nhập)".
- Không bịa thông tin. Không chắc về API/thư viện → kiểm tra docs hoặc source, nói rõ là chưa chắc.
- Nói kết quả trước, không kể quá trình. Chỉ hỏi khi rơi vào phần "Phải hỏi trước".

## Stack

Next.js 16 (App Router) + TypeScript (strict) · Tailwind CSS v4 · shadcn/ui + ReUI · Drizzle ORM + Neon Postgres ·
Vitest · Vercel. Hình tiến độ tự vẽ bằng SVG, không dùng thư viện biểu đồ.

## Quy tắc code

- Mọi truy vấn database nằm trong `lib/db/` (server-only). Component không gọi database trực tiếp.
- Mọi hàm `lib/db/` nhận `userId` (lấy từ cookie đã ký, không bao giờ từ form/URL) và lọc theo nó; sửa schema thì
  `npm run db:generate` rồi commit migration.
- Đọc secret (`DATABASE_URL`, `AUTH_SECRET`…) từ biến môi trường; không hard-code.
- Không cache dữ liệu dùng chung; sau khi ghi thì `refreshData()` (`lib/db/revalidate.ts`).
- Màu dùng CSS variables cho cả theme sáng và tối; không hard-code màu trong component.
- Giao diện theo `DESIGN.md`: dùng component trong `components/ui/`, `components/reui/` và các file dùng chung thẳng trong `components/`;
  không tự viết lại nút, ô nhập, dải hoàn tác. Hướng nhìn không tốt thì được đổi, nhưng đổi cả hệ và sửa `DESIGN.md`, không vá từng màn.
- Không dùng chữ "Ví dụ: …" trong ô nhập, không câu phụ giải thích điều nhìn là biết.
- Ngày giờ tính theo múi giờ Asia/Ho_Chi_Minh.
- Ưu tiên đơn giản, ít dependency. Không thêm auth library hay state library; thêm dependency mới phải nêu lý do trong PR.

## Bảo mật

- Không bao giờ commit `.env.local`, token, mật khẩu. Kiểm tra `.gitignore` trước mỗi commit.
- Không in token/secret ra log hay ra màn hình.
- Trung tự điền biến môi trường trên Vercel và tự gõ mật khẩu khi đặt lại cho ai đó (`npm run user:password`); agent chỉ hướng dẫn.

## Quy trình

- Làm từng bước nhỏ; mỗi bước chạy được (`npm run build`, `npm run lint`, `npm test` không lỗi) rồi mới commit.
- Commit message ngắn, tiếng Anh, dạng `feat: ...`, `fix: ...`.
- Làm liền tới khi xong và lên production; cuối cùng tóm tắt vài dòng: người dùng thấy gì khác, còn giới hạn gì.

## Lệnh

```
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
npm test                      # vitest (truy vấn chạy trên PGlite)
npm run db:generate           # sau khi sửa lib/db/schema.ts → commit migration
npm run demo:seed             # làm mới tài khoản demo để chụp ảnh / rà soát
scripts/bin/harness doctor    # kiểm tra Harness còn nguyên vẹn
```
