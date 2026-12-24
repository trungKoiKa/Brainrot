// Kiểm tra dữ liệu khi thêm và sửa việc (SPEC.md mục 5.2). Hàm thuần.
import { isDay } from "./ids";
import { MAX_TEXT, type Parsed } from "./quick-capture";
import { isRepeat } from "./repeat";
import type { Priority } from "./types";

const PRIORITIES: Priority[] = ["Cao", "Vừa", "Thấp"];
/** null = để trống ô đó. */
export type TaskInput = {
  title: string;
  project: string | null;
  priority: Priority | null;
  deadline: string | null;
  /** Ngày làm (SPEC.md mục 5.2) */
  plannedOn: string | null;
  /** Lặp lại (lib/repeat.ts) */
  repeat?: string | null;
};

/** Thêm việc có thể gắn sẵn mục tiêu (SPEC.md mục 13.1). */
export type NewTask = TaskInput & { goalId?: string | null; /** Id đặt sẵn ở máy người dùng */ id?: string };

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\0/g, "").replace(/\r\n/g, "\n").trim() : ""); // Postgres không nhận ký tự NUL

/** `projects`: các lựa chọn hiện có của select "Dự án" — không cho tạo dự án mới từ web. */
export function parseTaskInput(form: FormData, projects: readonly string[]): Parsed<TaskInput> {
  const title = str(form.get("title")).replace(/\s*\n\s*/g, " ");
  if (!title) return { ok: false, error: "Tên việc đang trống." };
  if (title.length > MAX_TEXT) return { ok: false, error: `Tên việc dài quá ${MAX_TEXT} ký tự.` };

  const project = str(form.get("project")) || null;
  if (project && !projects.includes(project)) return { ok: false, error: `Dự án "${project}" không có trong danh sách dự án.` };

  const priority = str(form.get("priority")) || null;
  if (priority && !PRIORITIES.includes(priority as Priority)) return { ok: false, error: "Ưu tiên không hợp lệ." };

  const deadline = str(form.get("deadline")) || null;
  if (deadline && !isDay(deadline)) return { ok: false, error: "Hạn không hợp lệ." };

  const plannedOn = str(form.get("plannedOn")) || null;
  if (plannedOn && !isDay(plannedOn)) return { ok: false, error: "Ngày làm không hợp lệ." };

  const repeat = str(form.get("repeat")) || null;
  if (repeat && !isRepeat(repeat)) return { ok: false, error: "Cách lặp lại không hợp lệ." };

  return { ok: true, data: { title, project, priority: priority as Priority | null, deadline, plannedOn, ...(repeat && { repeat }) } };
}

/** Một vài ô của việc, từ ngăn chi tiết. Ô không gửi thì không có trong kết quả; tên dự án do `patchTask` kiểm tra. */
type Patch = { title?: string; note?: string; deadline?: string | null; project?: string | null; repeat?: string | null };
export function parseTaskPatch(raw: unknown): Parsed<Patch> {
  const bad = { ok: false, error: "Yêu cầu không hợp lệ." } as const;
  if (typeof raw !== "object" || raw === null) return bad;
  const { title, note, deadline, project, repeat } = raw as Record<string, unknown>;
  const data: Patch = {};
  if (title !== undefined) {
    if (typeof title !== "string") return bad;
    data.title = str(title).replace(/\s*\n\s*/g, " ");
    if (!data.title) return { ok: false, error: "Tên việc đang trống." };
    if (data.title.length > MAX_TEXT) return { ok: false, error: `Tên việc dài quá ${MAX_TEXT} ký tự.` };
  }
  if (note !== undefined) {
    if (typeof note !== "string") return bad;
    data.note = str(note);
    if (data.note.length > MAX_TEXT) return { ok: false, error: `Ghi chú dài quá ${MAX_TEXT} ký tự.` };
  }
  if (deadline !== undefined) {
    if (deadline !== null && !isDay(deadline)) return { ok: false, error: "Hạn không hợp lệ." };
    data.deadline = deadline;
  }
  if (project !== undefined) {
    if (project !== null && (typeof project !== "string" || !project)) return bad;
    data.project = project;
  }
  if (repeat !== undefined) {
    if (repeat !== null && !isRepeat(repeat)) return { ok: false, error: "Cách lặp lại không hợp lệ." };
    data.repeat = repeat;
  }
  return { ok: true, data };
}
