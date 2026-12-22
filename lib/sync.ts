// Thêm và tích lúc mất mạng (SPEC.md mục 5.5): dạng của một thao tác chờ gửi, cách kiểm tra, và cách hiện nó lên danh sách đang có.
// Hàm thuần, trình duyệt và server dùng chung. Kho trong máy: lib/outbox.ts; ghi vào database: lib/db/sync.ts.
import { toggleHabit } from "./habits";
import { isDay, isId } from "./ids";
import { parseTaskInput, type TaskInput } from "./task-form";
import type { Priority, Task } from "./types";

/** Mỗi lần gửi tối đa chừng này thao tác, còn lại đi lượt sau */
export const MAX_OPS = 50;

type Open = "Chưa làm" | "Đang làm";
export type Change =
  /** `id` do máy đặt sẵn, nên gửi lại bao nhiêu lần cũng chỉ ra một việc. `fields`: như form thêm việc */
  | { k: "add"; id: string; fields: Record<string, string> }
  /** `day`: ngày bấm. Bỏ tích thì việc về `status`. `title` chỉ để báo khi việc không còn */
  | { k: "tick"; id: string; title: string; on: boolean; day: string; status: Open }
  /** Hoàn tác thêm */
  | { k: "drop"; id: string }
  | { k: "habit"; id: string; name: string; day: string; on: boolean };
/** `n`: tên riêng của thao tác, để biết server đã nhận cái nào */
export type Op = Change & { n: string };

const FIELDS = ["title", "project", "priority", "deadline", "plannedOn", "repeat", "goal"];
const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 4000;

/** Đọc một thao tác từ JSON; sai dạng thì null. */
export function readOp(raw: unknown): Op | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const { n, id } = o;
  if (!isId(n) || !isId(id)) return null;
  if (o.k === "drop") return { k: "drop", n, id };
  if (o.k === "add") {
    if (typeof o.fields !== "object" || o.fields === null) return null;
    const fields = Object.fromEntries(Object.entries(o.fields).filter((e): e is [string, string] => FIELDS.includes(e[0]) && isText(e[1])));
    return readFields(fields) ? { k: "add", n, id, fields } : null;
  }
  if (!isDay(o.day) || typeof o.on !== "boolean") return null;
  if (o.k === "tick" && isText(o.title) && (o.status === "Chưa làm" || o.status === "Đang làm")) return { k: "tick", n, id, title: o.title, on: o.on, day: o.day, status: o.status };
  if (o.k === "habit" && isText(o.name)) return { k: "habit", n, id, name: o.name, day: o.day, on: o.on };
  return null;
}

/** Các ô của việc thêm lúc mất mạng, cùng luật với form thêm việc. Dự án thì server tra lại, không còn thì để trống. */
export function readFields(fields: Record<string, string>): (TaskInput & { goalId: string | null }) | null {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const parsed = parseTaskInput(form, fields.project ? [fields.project.trim()] : []);
  return parsed.ok ? { ...parsed.data, goalId: isId(fields.goal) ? fields.goal : null } : null;
}

/** `sent`: server đã nhận, chỉ chờ trang tải lại */
type Shown = Op & { sent?: number; at?: number };

/** Danh sách việc sau các thao tác đang chờ. Làm lại trên dữ liệu đã có chúng thì không đổi gì. */
export function withTaskOps(tasks: Task[], ops: readonly Shown[]): Task[] {
  let list = tasks;
  for (const o of ops) {
    const unsent = !o.sent;
    if (o.k === "drop") list = list.filter((t) => t.id !== o.id);
    else if (o.k === "add" && !list.some((t) => t.id === o.id)) {
      const f = readFields(o.fields);
      if (!f) continue;
      list = [
        ...list,
        {
          id: o.id,
          title: f.title,
          project: f.project,
          status: "Chưa làm",
          priority: f.priority as Priority | null,
          deadline: f.deadline,
          note: "",
          plannedOn: f.plannedOn,
          doneOn: null,
          topOn: null,
          repeat: f.repeat ?? null,
          createdTime: new Date(o.at ?? 0).toISOString(),
          goalIds: f.goalId ? [f.goalId] : [],
          unsent,
        },
      ];
    } else if (o.k === "tick") list = list.map((t) => (t.id === o.id ? { ...t, status: o.on ? "Xong" : o.status, doneOn: o.on ? o.day : null, unsent: unsent || t.unsent } : t));
  }
  return list;
}

/** Thói quen đã làm theo ngày, sau các thao tác đang chờ. */
export function withHabitOps(days: Record<string, string[]>, ops: readonly Shown[]): Record<string, string[]> {
  let out = days;
  for (const o of ops) if (o.k === "habit") out = { ...out, [o.day]: toggleHabit(out[o.day] ?? [], o.name, o.on) };
  return out;
}
