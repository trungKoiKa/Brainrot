// Kiểm tra dữ liệu form nhật ký và ý tưởng (SPEC.md mục 5.1). Hàm thuần, không gọi database → test được.

/** Độ dài tối đa của mọi ô chữ dài. */
export const MAX_TEXT = 2000;

export type DailyLogInput = {
  done: string;
  dropped: string;
  learned: string;
  /** null = form không có ô này (thẻ Thói quen lo phần đó, SPEC.md mục 5.1) → không đụng tới thói quen */
  exercised: boolean | null;
};

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const FIELD_LABELS: Record<Exclude<keyof DailyLogInput, "exercised">, string> = {
  done: "Hôm nay thế nào?",
  dropped: "Còn gì dở dang?",
  learned: "Học được gì?",
};

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

export function parseDailyLog(form: FormData): Parsed<DailyLogInput> {
  const data: DailyLogInput = {
    done: text(form.get("done")),
    dropped: text(form.get("dropped")),
    learned: text(form.get("learned")),
    // checkbox bỏ tích thì không gửi gì → dùng ô ẩn "exerciseField" để biết form có ô này hay không
    exercised: form.has("exerciseField") ? form.get("exercised") === "on" : null,
  };
  for (const [key, label] of Object.entries(FIELD_LABELS) as [keyof typeof FIELD_LABELS, string][]) {
    if (data[key].length > MAX_TEXT) return { ok: false, error: `"${label}" dài quá ${MAX_TEXT} ký tự.` };
  }
  // Form sửa một ngày (có ô `day`) được để trống: đó là cách xoá những gì đã viết
  if (!form.has("day") && !data.done && !data.dropped && !data.learned && !data.exercised) {
    return { ok: false, error: "Chưa có gì để lưu." };
  }
  return { ok: true, data };
}

export function parseIdea(form: FormData): Parsed<string> {
  const idea = text(form.get("idea")).replace(/\s*\n\s*/g, " ");
  if (!idea) return { ok: false, error: "Ý tưởng đang trống." };
  if (idea.length > MAX_TEXT) return { ok: false, error: `Ý tưởng dài quá ${MAX_TEXT} ký tự.` };
  return { ok: true, data: idea };
}
