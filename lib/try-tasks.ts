// Việc gõ thử ở trang giới thiệu, mang vào tài khoản mới (SPEC.md mục 14). Chỉ nằm trong thẻ trình duyệt đang mở, chưa gửi đi đâu.
import { MAX_TEXT } from "./quick-capture";

const KEY = "try-tasks";
export const MAX_TRY = 8;

const clean = (v: unknown): string[] =>
  Array.isArray(v)
    ? v
        .filter((t): t is string => typeof t === "string" && t.trim() !== "")
        .map((t) => t.trim().slice(0, MAX_TEXT))
        .slice(0, MAX_TRY)
    : [];

export function readTryTasks(): string[] {
  try {
    return clean(JSON.parse(sessionStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function writeTryTasks(tasks: string[]) {
  try {
    if (tasks.length) sessionStorage.setItem(KEY, JSON.stringify(clean(tasks)));
    else sessionStorage.removeItem(KEY);
  } catch {
    // bị chặn → chỉ thấy trên trang này
  }
}
