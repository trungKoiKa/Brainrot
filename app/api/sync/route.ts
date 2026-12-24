import { apiJson, withUser } from "@/lib/api";
import { BAD_REQUEST } from "@/lib/db/actions-db";
import { applyOp } from "@/lib/db/sync";
import { UserError, isHopeless } from "@/lib/db/user-error";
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
        const permanent = isHopeless(e);
        if (!(e instanceof UserError)) console.error("sync failed:", op.k, permanent, e instanceof Error ? e.message : String(e));
        // Mất kết nối thì dừng ở đây, máy gửi lại từ thao tác này để giữ thứ tự. Gửi lại cũng vô ích thì báo rồi đi tiếp: một thao tác
        // hỏng không được chặn mọi việc thêm sau nó. Câu báo có tên việc để chữ người dùng gõ không mất hẳn.
        if (!permanent) break;
        const name = op.k === "add" ? `“${op.fields.title.slice(0, 200)}”` : op.k === "tick" ? `“${op.title}”` : op.k === "habit" ? `“${op.name}”` : "một thao tác";
        results.push({ n: op.n, error: `Chưa lưu được ${name}. ${e instanceof UserError ? e.message : "Dữ liệu không hợp lệ."}` });
      }
    }
    return apiJson({ at: Date.now(), results } satisfies SyncResult);
  });
}
