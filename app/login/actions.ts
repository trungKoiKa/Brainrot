"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/password";
import { safeNextPath } from "@/lib/next-path";
import { WINDOW_MINUTES, clearFailures, isLocked, recentFailures, recordFailure } from "@/lib/db/login-throttle";

/** `email` trả lại để ô email không bị xoá khi sai (rà soát A2). */
export type LoginState = { error?: string; email?: string };

// Hash giả để người dùng không tồn tại cũng tốn cùng thời gian băm → không dò được email nào có tài khoản
const DUMMY_HASH = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!isDbConfigured() || !process.env.AUTH_SECRET) {
    console.error("login: thiếu biến môi trường DATABASE_URL hoặc AUTH_SECRET");
    return { email, error: "Trang web chưa sẵn sàng. Bạn báo người quản lý giúp nhé." };
  }

  let userId: string | null = null;
  const db = getDb();
  // Khoá tạm sau nhiều lần sai (SPEC.md mục 4C). Lỗi bảng/kết nối ở bước này thì bỏ qua (mở) để không khoá cả ứng dụng.
  let locked = false;
  if (email) {
    try {
      locked = isLocked(await recentFailures(db, email));
    } catch (e) {
      console.error("throttle check failed:", e instanceof Error ? e.message : e);
    }
  }
  if (locked) {
    await new Promise((r) => setTimeout(r, 800));
    return { email, error: `Bạn đã nhập sai nhiều lần. Thử lại sau ${WINDOW_MINUTES} phút.` };
  }

  try {
    const [user] = email ? await db.select({ id: users.id, hash: users.passwordHash }).from(users).where(eq(users.email, email)) : [];
    const ok = await verifyPassword(password, user?.hash ?? DUMMY_HASH);
    if (user && ok) userId = user.id;
  } catch (e) {
    console.error("login failed:", e instanceof Error ? e.message : e);
    return { email, error: "Chưa tải được dữ liệu, thử lại sau ít phút." };
  }

  if (!userId) {
    if (email) {
      try {
        await recordFailure(db, email);
      } catch (e) {
        console.error("record failure failed:", e instanceof Error ? e.message : e);
      }
    }
    // Chậm lại một chút để việc thử mật khẩu hàng loạt tốn thời gian hơn
    await new Promise((r) => setTimeout(r, 800));
    return { email, error: "Email hoặc mật khẩu chưa đúng." };
  }

  try {
    await clearFailures(db, email);
  } catch {
    // bỏ qua: chỉ là dọn lịch sử
  }

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  redirect(safeNextPath(formData.get("next")));
}
