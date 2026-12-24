"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/password";
import { safeNextPath } from "@/lib/next-path";
import { startSession } from "@/lib/session";
import { MAX_FAILURES_PER_NETWORK, WINDOW_MINUTES, clearLoginTurns, clientIp, loginKey, recentFailures, recordFailure, takeLoginTurn } from "@/lib/db/login-throttle";
import { cleanEmail } from "@/lib/sign-up";

/** `email` trả lại để ô email không bị xoá khi sai (rà soát A2). */
export type LoginState = { error?: string; email?: string };

// Hash giả để người dùng không tồn tại cũng tốn cùng thời gian băm → không dò được email nào có tài khoản
const DUMMY_HASH = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = cleanEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");

  const secret = process.env.AUTH_SECRET;
  if (!isDbConfigured() || !secret) {
    console.error("login: thiếu biến môi trường DATABASE_URL hoặc AUTH_SECRET");
    return { email, error: "Trang web chưa sẵn sàng. Bạn báo người quản lý giúp nhé." };
  }

  let account: { id: string; hash: string } | null = null;
  const db = getDb();
  // Khoá tạm sau nhiều lần sai (SPEC.md mục 4C). Lỗi bảng/kết nối ở bước này thì bỏ qua (mở) để không khoá cả ứng dụng.
  // Lượt này được ghi trước khi kiểm mật khẩu, đúng thì xoá, nên gửi nhiều yêu cầu cùng lúc cũng không lách được.
  let locked = false;
  const ip = clientIp(await headers());
  const network = loginKey(ip, secret);
  if (email) {
    try {
      locked = (await recentFailures(db, network)) >= MAX_FAILURES_PER_NETWORK || !(await takeLoginTurn(db, email, ip, secret));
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
    if (user?.hash && ok) account = { id: user.id, hash: user.hash };
  } catch (e) {
    console.error("login failed:", e instanceof Error ? e.message : e);
    return { email, error: "Chưa tải được dữ liệu, thử lại sau ít phút." };
  }

  if (!account) {
    if (email) {
      try {
        await recordFailure(db, network);
      } catch (e) {
        console.error("record failure failed:", e instanceof Error ? e.message : e);
      }
    }
    // Chậm lại một chút để việc thử mật khẩu hàng loạt tốn thời gian hơn
    await new Promise((r) => setTimeout(r, 800));
    return { email, error: "Email hoặc mật khẩu chưa đúng." };
  }

  try {
    await clearLoginTurns(db, email, ip, secret);
  } catch {
    // bỏ qua: chỉ là dọn lịch sử
  }

  await startSession(account.id, account.hash);
  redirect(safeNextPath(formData.get("next")));
}
