import { apiJson, withUser } from "@/lib/api";
import { loadIndex } from "@/lib/db/links";

/** Tên mọi mục của người đang đăng nhập, cho Ctrl+K và "Nối với…". */
export async function GET() {
  return withUser("GET /api/index", async (db, userId) => apiJson(await loadIndex(db, userId)));
}
