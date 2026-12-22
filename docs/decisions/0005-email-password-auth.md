# 0005 Đăng nhập email + mật khẩu tự viết, cookie HMAC; không dùng thư viện auth, không Google OAuth

Date: 2026-11-10

## Status

Accepted (Trung chốt 05/11/2026 để dùng một mình; chốt lại 10/11/2026 khi mở cho bạn bè: giữ nguyên, không làm Google).
Sửa 22/12/2026: mở **trang tự đăng ký** (Trung yêu cầu).

## Context

- SPEC v1.0 ban đầu định đăng nhập Google + danh sách `ALLOWED_EMAILS`. Khi mở cho nhóm ~20 bạn, Trung chọn cách ít việc
  cấu hình hơn: tự tạo tài khoản cho từng bạn.
- Dự án ưu tiên ít dependency và chi phí 0 đồng.

## Decision

- Mật khẩu băm **scrypt** lưu ở `users.password_hash` (`lib/password.ts`). Trung đặt lại mật khẩu cho ai đó
  bằng `npm run user:password -- <email> "Tên"` và tự gõ mật khẩu.
- Phiên là cookie `sb_session` = `<userId>.<hạn>.<dấu mật khẩu>.<chữ ký HMAC-SHA256>` (dấu mật khẩu thêm 22/12/2026, để đổi mật khẩu là thu hồi được phiên cũ), 30 ngày, ký bằng `AUTH_SECRET` (`lib/auth.ts`);
  `proxy.ts` chặn route khi chưa có cookie hợp lệ.
- **Chống dò mật khẩu:** sai 5 lần trong 15 phút thì email đó bị khoá tạm 15 phút (bảng `login_attempts`,
  `lib/db/login-throttle.ts`); email lạ cũng được ghi; lỗi ở bước kiểm tra thì bỏ qua để không khoá cả ứng dụng.
- **Tự đăng ký** ở `/signup` (`app/signup/`, `lib/sign-up.ts`): email và mật khẩu từ 8 ký tự, chặn mật khẩu quá phổ biến hoặc trùng email.
  Không đổi schema. Chống lạm dụng: ô bẫy cho chương trình tự điền, giới hạn số lần theo địa chỉ mạng (lưu dạng băm có khoá, không lưu địa chỉ
  thật) và theo ngày cho cả trang; vượt thì báo thử lại sau. Hằng số ở `lib/db/login-throttle.ts`.
- Tham số `next` sau đăng nhập chỉ nhận đường dẫn nội bộ (`lib/next-path.ts`).

## Consequences

- Quên mật khẩu phải nhờ Trung đặt lại; không có email khôi phục.
- Không xác minh email (chưa có dịch vụ gửi thư miễn phí được duyệt), nên ai đó có thể đăng ký bằng email không phải của mình.
- Trang đăng ký nói thẳng "Email này đã có tài khoản" để người thật khỏi bối rối; đổi lại có thể dò từng email, nên có giới hạn số lần.
- Nếu sau này cần Google (ví dụ Calendar từng người ở `SPEC.md` mục 10.3) thì đó là luồng nối dịch vụ riêng, không thay
  cách đăng nhập này.
