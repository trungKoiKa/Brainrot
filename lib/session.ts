import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_MAX_AGE, checkSession, createSessionToken, type SessionCheck } from "./auth";
import { getPasswordHash } from "./db/account";
import { getDb } from "./db/client";

/**
 * Phiên của request này, đã so với database: đổi mật khẩu hay xoá tài khoản là cookie cũ hết hiệu lực ngay (SPEC.md mục 4).
 * `cache()` gộp các lần hỏi trong một lượt vẽ trang; Server Action và route hỏi lại mỗi lần gọi.
 */
export const readSession = cache(
  async (): Promise<SessionCheck> => checkSession((await cookies()).get(SESSION_COOKIE)?.value, (userId) => getPasswordHash(getDb(), userId)),
);

/** userId của người đang đăng nhập, lấy từ cookie đã ký — KHÔNG BAO GIỜ từ form hay URL (SPEC.md mục 4). */
export async function getUserId(): Promise<string | null> {
  const session = await readSession();
  return session.ok ? session.userId : null;
}

/** Ghi cookie phiên cho `userId`, gắn với mật khẩu đang dùng; chỉ gọi sau khi đã kiểm tra mật khẩu hoặc vừa tạo tài khoản. */
export async function startSession(userId: string, passwordHash: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(userId, passwordHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/**
 * Dùng khi vẽ trang. Phiên đã bị thu hồi thì qua `app/session-ended/route.ts` chứ không về thẳng /login: trang không xoá được
 * cookie, mà cookie còn đúng chữ ký thì proxy.ts lại đẩy từ /login về /today.
 */
export async function requireUserId(): Promise<string> {
  const id = await getUserId();
  if (!id) redirect("/session-ended");
  return id;
}

/** Server Action là endpoint POST riêng → phải tự kiểm tra đăng nhập, không chỉ dựa vào proxy.ts. */
export async function isSignedIn(): Promise<boolean> {
  return (await getUserId()) !== null;
}

export const SESSION_EXPIRED = "Phiên đăng nhập đã hết, hãy đăng nhập lại.";
