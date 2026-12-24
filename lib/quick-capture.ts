// Kiểm tra dữ liệu nhật ký và ý tưởng (SPEC.md mục 5.1). Hàm thuần, không gọi database → test được.

/** Độ dài tối đa của mọi ô chữ dài. */
export const MAX_TEXT = 2000;
/** Riêng nhật ký: viết cả ngày, và có thể là chữ của hai máy ghép lại. */
export const MAX_LOG = 10_000;

export type DailyLogInput = { done: string; dropped: string; learned: string };

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const FIELD_LABELS: Record<keyof DailyLogInput, string> = {
  done: "Hôm nay thế nào?",
  dropped: "Còn gì dở dang?",
  learned: "Học được gì?",
};

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

/** Ba ô nhật ký; để trống được, đó là cách xoá những gì đã viết. */
export function parseDailyLog(input: unknown): Parsed<DailyLogInput> {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, FormDataEntryValue | null>;
  const data: DailyLogInput = { done: text(raw.done), dropped: text(raw.dropped), learned: text(raw.learned) };
  for (const [key, label] of Object.entries(FIELD_LABELS) as [keyof DailyLogInput, string][]) {
    if (data[key].length > MAX_LOG) return { ok: false, error: `"${label}" dài quá ${MAX_LOG} ký tự.` };
  }
  return { ok: true, data };
}

export function parseIdea(form: FormData): Parsed<string> {
  const idea = text(form.get("idea")).replace(/\s*\n\s*/g, " ");
  if (!idea) return { ok: false, error: "Ý tưởng đang trống." };
  if (idea.length > MAX_TEXT) return { ok: false, error: `Ý tưởng dài quá ${MAX_TEXT} ký tự.` };
  return { ok: true, data: idea };
}
