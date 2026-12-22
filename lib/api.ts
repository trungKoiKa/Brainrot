import "server-only";
import { unstable_rethrow } from "next/navigation";
import { getDb, type Db } from "./db/client";
import { SESSION_EXPIRED, getUserId } from "./session";

// Khung chung của các route đọc /api/* (SPEC.md mục 13.1): userId chỉ lấy từ cookie, không để trình duyệt hay CDN giữ lại.

const HEADERS = { "Cache-Control": "private, no-store" };

export const apiJson = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });

export async function withUser(name: string, fn: (db: Db, userId: string) => Promise<Response>): Promise<Response> {
  try {
    const userId = await getUserId();
    if (!userId) return apiJson({ error: SESSION_EXPIRED }, 401);
    return await fn(getDb(), userId);
  } catch (e) {
    unstable_rethrow(e); // lúc build, Next thử dựng sẵn route và ngắt cookies() bằng một lỗi riêng
    console.error(`${name} failed:`, e instanceof Error ? e.message : String(e));
    return apiJson({ error: "Không lấy được dữ liệu, thử lại sau." }, 500);
  }
}
