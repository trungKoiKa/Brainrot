import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { SESSION_COOKIE, type SessionCheck } from "@/lib/auth";
import { HOME_PATH } from "@/lib/next-path";
import { readSession } from "@/lib/session";

/**
 * Trang gặp phiên đã bị thu hồi thì chuyển tới đây để xoá cookie (trang không tự xoá được), rồi về đăng nhập kèm lý do.
 * Tự kiểm lại phiên trước khi xoá, nên link lạ trỏ tới đây không đăng xuất được người đang dùng bình thường.
 */
export async function GET() {
  let session: SessionCheck | null = null;
  try {
    session = await readSession();
  } catch (e) {
    unstable_rethrow(e); // lúc build, Next thử dựng sẵn route và ngắt cookies() bằng một lỗi riêng
    console.error("session-ended failed:", e instanceof Error ? e.message : String(e));
  }
  // Phiên vẫn tốt, hoặc chưa hỏi được database: giữ cookie, trang Hôm nay tự hiện nội dung hay lỗi
  if (!session || session.ok) redirect(HOME_PATH);
  (await cookies()).delete(SESSION_COOKIE);
  if (session.reason === "password-changed") redirect("/login?out=doi");
  if (session.reason === "account-gone") redirect("/login?out=xoa");
  redirect("/login");
}
