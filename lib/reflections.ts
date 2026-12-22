// Nhìn lại theo kỳ (SPEC.md mục 5.3). Hàm thuần.
import { MAX_TEXT, type Parsed } from "./quick-capture";
import type { Level, Period } from "./period";

export type ReflectionFields = { wentWell: string; lesson: string; grateful: string; nextFocus: string; motto: string };
export type Reflection = ReflectionFields & { id: string; level: Level; start: string };

export const MAX_MOTTO = 300;

/**
 * Các câu của Nhìn lại. `old`: câu của bản trước v3, không hỏi nữa nhưng câu trả lời cũ vẫn giữ nguyên khi lưu và vẫn
 * đọc được ở chế độ xem.
 */
export const REFLECTION_QUESTIONS: { key: Exclude<keyof ReflectionFields, "motto">; label: string; old?: true }[] = [
  { key: "wentWell", label: "Điều gì đã làm tốt?" },
  { key: "lesson", label: "Bài học lớn nhất là gì?" },
  { key: "grateful", label: "Tôi biết ơn về điều gì?", old: true },
  { key: "nextFocus", label: "Tiếp theo cần tập trung vào gì?", old: true },
];

export const reflectionOf = (list: Reflection[], p: Period) => list.find((r) => r.level === p.level && r.start === p.start) ?? null;

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

/** Kiểm tra dữ liệu form; châm ngôn chỉ cho cấp Năm. Ô trống được phép (xóa nội dung). */
export function parseReflection(input: Partial<Record<keyof ReflectionFields, unknown>>, level: Level): Parsed<ReflectionFields> {
  const data: ReflectionFields = {
    wentWell: text(input.wentWell),
    lesson: text(input.lesson),
    grateful: text(input.grateful),
    nextFocus: text(input.nextFocus),
    motto: level === "year" ? text(input.motto).replace(/\s*\n\s*/g, " ") : "",
  };
  for (const q of REFLECTION_QUESTIONS) {
    if (data[q.key].length > MAX_TEXT) return { ok: false, error: `"${q.label}" dài quá ${MAX_TEXT} ký tự.` };
  }
  if (data.motto.length > MAX_MOTTO) return { ok: false, error: `Châm ngôn tối đa ${MAX_MOTTO} ký tự.` };
  return { ok: true, data };
}
