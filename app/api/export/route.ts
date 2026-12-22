import type { NextRequest } from "next/server";
import { apiJson, withUser } from "@/lib/api";
import { todayVN } from "@/lib/date";
import { loadExport } from "@/lib/db/export";
import { exportHtml } from "@/lib/export";

/** Tải toàn bộ dữ liệu của người đang đăng nhập: `?type=json`, mặc định là trang HTML đọc được. */
export async function GET(request: NextRequest) {
  const json = request.nextUrl.searchParams.get("type") === "json";
  return withUser("GET /api/export", async (db, userId) => {
    const data = await loadExport(db, userId);
    if (!data) return apiJson({ error: "Không tìm thấy tài khoản." }, 404);
    return new Response(json ? JSON.stringify(data, null, 2) : exportHtml(data), {
      headers: {
        "Content-Type": json ? "application/json; charset=utf-8" : "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="brainrot-${todayVN()}.${json ? "json" : "html"}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
