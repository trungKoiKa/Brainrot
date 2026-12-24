// Đọc / ghi localStorage an toàn: trình duyệt chặn lưu trữ (chế độ riêng tư…) hoặc dữ liệu hỏng thì bỏ qua,
// app vẫn chạy, chỉ không nhớ được giữa các lần mở. Chỉ gọi ở trình duyệt (trong effect hoặc sự kiện).

/** Đọc JSON rồi kiểm tra dạng bằng `check` (trả null nếu không đúng dạng). */
export function readJson<T>(key: string, check: (v: unknown) => T | null): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? check(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Khoá bản nháp luôn kèm người dùng: máy dùng chung thì người sau không thấy chữ người trước viết dở. */
export const logDraftKey = (userId: string, day: string) => `daily-log-draft:${userId}:${day}`;
/** Các bản nháp nhật ký của người này còn trong máy. */
export function logDrafts(userId: string): { key: string; day: string }[] {
  const prefix = logDraftKey(userId, "");
  try {
    return Object.keys(localStorage).flatMap((key) => (key.startsWith(prefix) ? [{ key, day: key.slice(prefix.length) }] : []));
  } catch {
    return [];
  }
}
export const reflectionDraftKey = (userId: string, level: string, period: string) => `reflection-draft:${userId}:${level}:${period}`;

/** Ghi JSON; `null` = xoá khoá. */
export function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // bị chặn → chỉ nhớ trong phiên
  }
}
