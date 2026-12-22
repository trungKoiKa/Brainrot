// Mã lấy lại mật khẩu (SPEC.md mục 4). Tính ra từ AUTH_SECRET và hash mật khẩu đang dùng, không lưu ở đâu: lộ database vẫn không
// suy ra được mã, và đổi mật khẩu thì mã cũ hết hiệu lực. Chỉ cho xem khi người dùng vừa nhập đúng mật khẩu hoặc mã.
import { createHmac, timingSafeEqual } from "node:crypto";

/** Bỏ I, L, O, U để chép tay không nhầm (Crockford base32). */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** 16 ký tự × 5 bit = 80 bit */
const LENGTH = 16;

function compute(userId: string, passwordHash: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET chưa đặt hoặc ngắn hơn 32 ký tự");
  const bytes = createHmac("sha256", secret).update(`recovery:${userId}:${passwordHash}`).digest();
  return Array.from(bytes.subarray(0, LENGTH), (b) => LETTERS[b & 31]).join("");
}

/** Dạng cho người đọc: `ABCD-EFGH-JKMN-PQRS` */
export const recoveryCode = (userId: string, passwordHash: string) => compute(userId, passwordHash).match(/.{4}/g)!.join("-");

/** Người dùng gõ thường, thiếu gạch, nhầm O với 0 hay I, L với 1 vẫn nhận. */
export const cleanCode = (raw: unknown) =>
  String(raw ?? "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");

/** `typed` đã qua `cleanCode`. */
export function isRecoveryCode(typed: string, userId: string, passwordHash: string): boolean {
  const right = Buffer.from(compute(userId, passwordHash));
  const got = Buffer.from(typed);
  return got.length === right.length && timingSafeEqual(got, right);
}
