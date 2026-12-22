import { apiJson, withUser } from "@/lib/api";
import { BAD_REQUEST } from "@/lib/db/actions-db";
import { applyOp } from "@/lib/db/sync";
import { MAX_OPS, readOp } from "@/lib/sync";

export type SyncResult = { /** Giờ server lúc ghi xong */ at: number; /** Theo thứ tự đã gửi; thiếu = chưa tới lượt, gửi lại sau */ results: { n: string; error?: string }[] };

/**
 * Nhận các thao tác làm lúc mất mạng (lib/outbox.ts), ghi lần lượt. Là route chứ không phải Server Action: địa chỉ không đổi sau mỗi lần
 * đưa bản mới lên, nên trang lưu trong máy từ hôm trước vẫn gửi được.
 */
export async function POST(request: Request) {
  return withUser("POST /api/sync", async (db, userId) => {
    // Form của trang lạ không gửi được kiểu này
    if (!request.headers.get("content-type")?.startsWith("application/json")) return apiJson({ error: BAD_REQUEST }, 415);
    const body = (await request.json().catch(() => null)) as { owner?: unknown; ops?: unknown } | null;
    if (!Array.isArray(body?.ops) || body.ops.length > MAX_OPS) return apiJson({ error: BAD_REQUEST }, 400);
    // Máy đã đổi người đăng nhập: không ghi việc của người này vào tài khoản người kia
    if (body.owner !== userId) return apiJson({ error: BAD_REQUEST }, 409);

    const results: SyncResult["results"] = [];
    for (const raw of body.ops) {
      const op = readOp(raw);
      if (!op) {
        results.push({ n: String((raw as { n?: unknown } | null)?.n), error: "Có một thao tác lúc mất mạng không lưu được." });
        continue;
      }
      try {
        const error = await applyOp(db, userId, op);
        results.push({ n: op.n, ...(error && { error }) });
      } catch (e) {
        // Giữ thứ tự: dừng ở đây, máy gửi lại từ thao tác này
        console.error("sync failed:", op.k, e instanceof Error ? e.message : String(e));
        break;
      }
    }
    return apiJson({ at: Date.now(), results } satisfies SyncResult);
  });
}
