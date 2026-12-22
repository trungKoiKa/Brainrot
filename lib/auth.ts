// Ký/kiểm tra cookie đăng nhập bằng HMAC-SHA256 (Web Crypto có sẵn, không cần thư viện).
// Dùng được cả trong proxy.ts lẫn Server Action.

import { isId } from "./ids";
import { isMarkedHash } from "./password";

export const SESSION_COOKIE = "sb_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 ngày (giây)

const encoder = new TextEncoder();

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET chưa đặt hoặc ngắn hơn 32 ký tự");
  }
  return secret;
}

function toBase64Url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

/** So sánh không phụ thuộc thời gian, tránh đoán dần từng ký tự. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Dấu ngắn của mật khẩu đang dùng: HMAC của hash trong database, nên không suy ngược ra hash được.
 * Đổi mật khẩu thì hash đổi, dấu đổi, và mọi cookie mang dấu cũ hết hiệu lực.
 */
export async function passwordMark(userId: string, passwordHash: string): Promise<string> {
  return (await hmac(`password:${userId}:${passwordHash}`)).slice(0, 22);
}

/** Cookie đúng chữ ký, còn hạn. `mark` null = cookie kiểu cũ (trước 22/12/2026), chưa mang dấu mật khẩu. */
export type SessionToken = { userId: string; mark: string | null };

/** Token dạng `<userId>.<hạn (ms)>.<dấu mật khẩu>.<chữ ký>`; chữ ký phủ mọi phần trước nó nên không sửa được phần nào. */
export async function createSessionToken(userId: string, passwordHash: string, now = Date.now()): Promise<string> {
  const payload = `${userId}.${now + SESSION_MAX_AGE * 1000}.${await passwordMark(userId, passwordHash)}`;
  return `${payload}.${await hmac(payload)}`;
}

/**
 * Chỉ kiểm chữ ký và hạn, không hỏi database: đủ cho proxy.ts, KHÔNG đủ để đọc hay ghi dữ liệu
 * (mật khẩu có thể đã đổi, tài khoản có thể đã xoá) — việc đó là của `lib/session.ts`.
 */
export async function readSessionToken(token: string | undefined): Promise<SessionToken | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 && parts.length !== 4) return null;
  const signature = parts.pop()!;
  const [userId, expires, mark = null] = parts;
  if (!isId(userId) || !/^\d+$/.test(expires) || mark === "") return null;
  if (Number(expires) < Date.now()) return null;
  try {
    return safeEqual(signature, await hmac(parts.join("."))) ? { userId, mark } : null;
  } catch {
    return null; // thiếu AUTH_SECRET → coi như chưa đăng nhập
  }
}

export const verifySessionToken = async (token: string | undefined) => (await readSessionToken(token)) !== null;

export type SessionCheck =
  | { ok: true; userId: string }
  /** signed-out: không có cookie hợp lệ; password-changed, account-gone: cookie thật nhưng đã bị thu hồi */
  | { ok: false; reason: "signed-out" | "password-changed" | "account-gone" };

/**
 * So cookie với mật khẩu đang lưu. `getHash` trả null khi tài khoản không còn; lỗi database thì ném ra ngoài,
 * không coi là hết phiên (không đăng xuất người dùng chỉ vì mất kết nối).
 */
export async function checkSession(token: string | undefined, getHash: (userId: string) => Promise<string | null>): Promise<SessionCheck> {
  const session = await readSessionToken(token);
  if (!session) return { ok: false, reason: "signed-out" };
  const { userId, mark } = session;
  const hash = await getHash(userId);
  if (!hash) return { ok: false, reason: "account-gone" };
  // Cookie kiểu cũ còn dùng được tới hết hạn của nó, miễn là từ khi có dấu này mật khẩu chưa đổi lần nào.
  // Từ 22/01/2027 không còn cookie kiểu cũ nào sống: bỏ nhánh này và `isMarkedHash` được.
  const valid = mark === null ? !isMarkedHash(hash) : safeEqual(mark, await passwordMark(userId, hash));
  return valid ? { ok: true, userId } : { ok: false, reason: "password-changed" };
}
