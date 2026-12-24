// Chống dò mật khẩu (SPEC.md mục 4C): khoá tạm một email sau nhiều lần đăng nhập sai trong cửa sổ trượt.
// Các hàm nhận `db` như phần còn lại của lib/db; nơi gọi tự quyết định "mở" hay "đóng" khi bảng chưa có / lỗi kết nối.

import { createHmac } from "node:crypto";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Db } from "./client";
import { loginAttempts } from "./schema";

/** Sai mật khẩu của một email từ một mạng. Đếm theo cặp: người lạ gõ sai không khoá được chủ tài khoản ở mạng khác. */
export const MAX_FAILURES = 5;
/** Sai của một email từ mọi mạng cộng lại, chặn việc dò bằng nhiều mạng */
export const MAX_FAILURES_PER_EMAIL = 20;
export const WINDOW_MINUTES = 15;

const since = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** Số lần sai của `email` trong cửa sổ gần nhất. */
export async function recentFailures(db: Db, email: string, minutes = WINDOW_MINUTES): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email), gte(loginAttempts.createdAt, since(minutes))));
  return Number(row.n);
}

export const isLocked = (failures: number) => failures >= MAX_FAILURES;

/**
 * Ghi một lượt của `key` rồi mới đếm lại, để nhiều yêu cầu gửi cùng lúc không cùng lọt qua. Trả false nếu đã quá `max`
 * lượt trong `minutes` phút; đang bị chặn thì không ghi thêm, nên thử lại không kéo dài thời gian chờ.
 */
export async function takeTurn(db: Db, key: string, max: number, minutes = WINDOW_MINUTES): Promise<boolean> {
  if ((await recentFailures(db, key, minutes)) >= max) return false;
  await recordFailure(db, key);
  return (await recentFailures(db, key, minutes)) <= max;
}

/** Ghi một lần sai; dọn luôn các bản ghi quá 1 ngày để bảng không phình. */
export async function recordFailure(db: Db, email: string): Promise<void> {
  await db.insert(loginAttempts).values({ email: email.slice(0, 200) });
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, since(24 * 60)));
}

/** Đăng nhập đúng → xoá lịch sử sai của email đó. */
export async function clearFailures(db: Db, email: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}

// Đăng ký (SPEC.md mục 4): dùng chung bảng này, khoá là địa chỉ mạng đã băm (không lưu IP thật).
export const MAX_SIGN_UPS_PER_HOUR = 10;
/** Của một mạng trong 24 giờ */
export const MAX_SIGN_UPS_PER_NETWORK_DAY = 30;
/** Của cả trang trong 24 giờ */
export const MAX_SIGN_UPS_PER_DAY = 300;
/** Số lần đăng nhập sai của một mạng trong 15 phút, dù thử bao nhiêu email */
export const MAX_FAILURES_PER_NETWORK = 30;

const keyOf = (what: string) => (who: string, secret: string) => `${what}:${createHmac("sha256", secret).update(who).digest("base64url").slice(0, 32)}`;
export const signUpKey = keyOf("signup");
export const loginKey = keyOf("login");
/** Theo email, tách khỏi lượt đăng nhập: gõ sai mật khẩu 5 lần xong vẫn lấy lại được mật khẩu */
export const recoverKey = keyOf("recover");

const pairKey = keyOf("pair");

/**
 * Một lượt thử cho `account` (email, hoặc khoá suy từ email) từ mạng `ip`. false = đã quá lượt. Xem cặp trước: cặp đã bị chặn thì không cộng
 * thêm vào số chung của email. `clear` xoá cả hai khi đúng.
 */
export async function takeLoginTurn(db: Db, account: string, ip: string, secret: string): Promise<boolean> {
  return (await takeTurn(db, pairKey(`${account}|${ip}`, secret), MAX_FAILURES)) && (await takeTurn(db, account, MAX_FAILURES_PER_EMAIL));
}
export const clearLoginTurns = (db: Db, account: string, ip: string, secret: string) => Promise.all([clearFailures(db, account), clearFailures(db, pairKey(`${account}|${ip}`, secret))]);

/** Địa chỉ mạng của người gửi, do Vercel điền. */
export const clientIp = (h: Headers) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
