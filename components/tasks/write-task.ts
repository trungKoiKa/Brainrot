// Thêm, tích, hoàn tác thêm một việc: mất mạng thì cất vào máy, có mạng lại tự gửi (lib/outbox.ts). Mọi màn dùng chung.
import { completeTask, createTaskAction, deleteTaskAction, reopenTaskAction } from "@/app/actions/tasks";
import { workdayVN } from "@/lib/date";
import { writeOrKeep } from "@/lib/outbox";
import { OFFLINE } from "@/lib/reach";
import { readFields } from "@/lib/sync";
import type { Task } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

/** Thêm việc từ form của `newTask`; trả id để hoàn tác. */
export async function addTask(form: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const id = crypto.randomUUID();
  const fields = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string"));
  form.set("id", id);
  // Chữ không hợp lệ (quá dài…) thì để server trả lời, không cất vào máy rồi mới báo hỏng
  const res = readFields(fields) ? await writeOrKeep({ k: "add", id, fields }, () => createTaskAction({}, form)) : await createTaskAction({}, form).catch(() => ({ ok: false, message: OFFLINE }));
  return res.ok ? { ok: true, id } : { ok: false, error: ("message" in res && res.message) || "Chưa thêm được việc." };
}

export const undoAddTask = (id: string): Promise<Result> => writeOrKeep({ k: "drop", id }, () => deleteTaskAction(id));

type Ticked = Pick<Task, "id" | "title">;
export const tickTask = (t: Ticked): Promise<Result> => writeOrKeep({ k: "tick", id: t.id, title: t.title, on: true, day: workdayVN(), status: "Chưa làm" }, () => completeTask(t.id));
export const untickTask = (t: Ticked, status: "Chưa làm" | "Đang làm" = "Chưa làm"): Promise<Result> =>
  writeOrKeep({ k: "tick", id: t.id, title: t.title, on: false, day: workdayVN(), status }, () => reopenTaskAction(t.id, status));
