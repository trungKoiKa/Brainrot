// Luật của ô email và mật khẩu khi tạo tài khoản (SPEC.md mục 4). Hàm thuần, dùng ở Server Action.
import { MIN_PASSWORD_LENGTH } from "./password";

export const MAX_EMAIL = 200;
/** Chặn chuỗi quá dài vì mỗi lần băm mật khẩu tốn CPU */
export const MAX_PASSWORD = 200;

/** Bỏ cả ký tự không nhìn thấy (dán từ nơi khác) để lần sau gõ tay vẫn khớp. */
export const cleanEmail = (raw: unknown) => String(raw ?? "").normalize("NFKC").replace(/\p{Cf}/gu, "").trim().toLowerCase();

// Các mật khẩu bị đoán đầu tiên; so sau khi bỏ hoa thường
const COMMON = new Set([
  "12345678", "123456789", "1234567890", "11111111", "00000000", "88888888", "66668888", "12341234", "123123123", "87654321",
  "password", "password1", "password123", "matkhau123", "qwertyui", "qwerty123", "qwertyuiop", "1q2w3e4r", "abc12345", "abcd1234",
  "anhyeuem", "emyeuanh", "iloveyou", "vietnam123", "khongbiet", "asdfghjkl",
]);

/** Câu báo lỗi cho ô email; null = dùng được. */
export function emailProblem(email: string): string | null {
  if (!email) return "Nhập email của bạn.";
  return email.length <= MAX_EMAIL && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? null : "Email chưa đúng.";
}

/** Câu báo lỗi cho ô mật khẩu; null = dùng được. Chỉ đòi đủ dài và không dễ đoán, không bắt chữ hoa hay ký tự lạ. */
export function passwordProblem(password: string, email: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`;
  if (password.length > MAX_PASSWORD) return `Mật khẩu tối đa ${MAX_PASSWORD} ký tự.`;
  const p = password.toLowerCase();
  if (COMMON.has(p) || new Set(p).size === 1 || p === email || p === email.split("@")[0]) return "Mật khẩu này dễ đoán quá, chọn cái khác nhé.";
  return null;
}
