/** Lỗi nói thẳng được với người dùng (không phải lỗi hệ thống): `runWrite` và `/api/sync` trả nguyên câu, không ghi log. */
export class UserError extends Error {}

/** Mã lỗi Postgres (SQLSTATE), kể cả khi Drizzle bọc lỗi gốc trong `cause`. */
function sqlState(e: unknown): string | null {
  for (let at = e as { code?: unknown; cause?: unknown } | null | undefined, depth = 0; at && depth < 4; at = at.cause as typeof at, depth++)
    if (typeof at.code === "string" && /^[0-9A-Z]{5}$/.test(at.code)) return at.code;
  return null;
}

/**
 * Chắc chắn gửi lại bao nhiêu lần cũng hỏng: database không nhận dữ liệu (22xxx, 23xxx) hoặc app đã từ chối. Mất kết nối, quá tải, và mọi lỗi
 * không rõ đều coi là gửi lại được: thà gửi thừa còn hơn bỏ mất thao tác của người dùng.
 */
export function isHopeless(e: unknown): boolean {
  if (e instanceof UserError) return true;
  const code = sqlState(e);
  return code !== null && (code.startsWith("22") || code.startsWith("23"));
}
