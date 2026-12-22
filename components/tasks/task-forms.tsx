"use client";

// Thêm và sửa việc (SPEC.md mục 5.2). Mức ưu tiên và "Đang làm" không còn trên giao diện (v3) nhưng giá trị cũ giữ nguyên.

import { useActionState, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTaskAction, deleteTaskAction, updateTaskAction, type TaskFormState } from "@/app/actions/tasks";
import { DeadlineField } from "@/components/deadline-field";
import { Status, fieldClass } from "@/components/form-bits";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { addDays, formatDay } from "@/lib/date";
import { MAX_TEXT } from "@/lib/quick-capture";
import { taskFormValues } from "@/lib/task-form";
import type { Task } from "@/lib/types";

// Ô ngày hẹp hơn ô tên; giữ cùng kiểu viền với fieldClass
const compactField = fieldClass.replace("w-full", "w-auto");

/** id ô "Thêm việc" để nút ở khối trống đưa con trỏ tới */
export const NEW_TASK_ID = "viec-moi";

const chip = (on: boolean) =>
  `min-h-10 rounded-full px-3.5 transition-colors max-md:min-h-11 max-md:px-3 ${on ? "bg-selected font-semibold text-primary" : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"}`;

/** Ô thêm việc: tên và "Làm ngày nào". Lỗi thì chữ đã gõ vẫn còn; thêm xong giữ ngày vừa chọn để gõ tiếp. */
export function NewTaskForm({ today, project = "" }: { today: string; /** Đang lọc dự án nào thì việc mới vào dự án đó */ project?: string }) {
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(today); // "" = để sau
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const tomorrow = addDays(today, 1);
  const picked = day !== "" && day !== today && day !== tomorrow;

  function submit() {
    input.current?.focus();
    const text = title.trim();
    if (!text || pending) return;
    const form = new FormData();
    form.set("title", text);
    form.set("project", project);
    form.set("plannedOn", day);
    start(async () => {
      setError(null);
      const res = await createTaskAction({}, form);
      if (!res.ok) return setError(res.message ?? "Chưa thêm được việc.");
      setTitle("");
      const when = day === today ? "hôm nay" : day === tomorrow ? "ngày mai" : day ? `ngày ${formatDay(day, true)}` : "để sau";
      const id = res.id;
      undoToast(
        `Đã thêm “${text}”, ${when}`,
        id
          ? async () => {
              const undo = await deleteTaskAction(id);
              if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
            }
          : undefined,
      );
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex gap-2">
        <Input ref={input} id={NEW_TASK_ID} aria-label="Việc mới" value={title} maxLength={MAX_TEXT} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: Gọi điện cho mẹ" autoComplete="off" />
        <Button type="submit" disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </div>
      <div role="group" aria-label="Làm ngày nào" className="flex flex-wrap items-center gap-1 text-[0.9375rem]">
        <button type="button" aria-pressed={day === today} className={chip(day === today)} onClick={() => setDay(today)}>
          Hôm nay
        </button>
        <button type="button" aria-pressed={day === tomorrow} className={chip(day === tomorrow)} onClick={() => setDay(tomorrow)}>
          Mai
        </button>
        <DeadlineField name={null} label="Chọn ngày" valueLabel="" value={picked ? day : ""} onChange={setDay} triggerClass={`${chip(picked)} max-md:[&_svg]:hidden`} />
        <button type="button" aria-pressed={day === ""} className={chip(day === "")} onClick={() => setDay("")}>
          Để sau
        </button>
      </div>
      {error && <Status state={{ ok: false, message: error }} />}
    </form>
  );
}

/** Mục tiêu chọn được khi sửa task (SPEC.md mục 5.2); `open: false` = chỉ hiện khi việc đang nối với nó. */
export type GoalOption = { id: string; label: string; open?: boolean };

/** Form sửa mở tại chỗ thay cho dòng việc, và trong ngăn chi tiết. Lưu thành công → đóng. `goals` null = ẩn ô Mục tiêu. */
export function EditTaskForm({
  task,
  projects,
  goals,
  onClose,
}: {
  task: Task;
  projects: string[];
  goals: GoalOption[] | null;
  onClose: () => void;
}) {
  const [initial] = useState(() => taskFormValues(task));
  const [values, setValues] = useState(initial);
  // Chỉ mục tiêu đang mở + mục tiêu task đang gắn (để mở form không làm mất liên kết cũ)
  const goalOptions = goals?.filter((g) => g.open !== false || task.goalIds.includes(g.id)) ?? [];
  const [state, action, pending] = useActionState(async (prev: TaskFormState, form: FormData) => {
    const next = await updateTaskAction(prev, form);
    if (next.ok) onClose();
    return next;
  }, {});
  const set = (key: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [key]: v }));

  return (
    <div>
      <form
        action={action}
        className="flex flex-col gap-3"
        onKeyDown={(e) => {
          // Esc đóng lịch / popover bên trong thì không đóng cả form (sự kiện bàn phím nổi lên qua portal)
          if (e.key !== "Escape" || e.defaultPrevented || (e.target as HTMLElement).closest("[data-slot=popover-content]")) return;
          if (JSON.stringify(values) !== JSON.stringify(initial)) return; // đã sửa dở thì Esc không bỏ: dùng nút Huỷ
          onClose();
        }}
      >
        <input type="hidden" name="id" value={task.id} />
        {/* Không còn ô chọn, nhưng server ghi đủ mọi cột → gửi lại đúng giá trị đang có */}
        <input type="hidden" name="status" value={values.status} />
        <input type="hidden" name="priority" value={values.priority} />
        <Input name="title" aria-label="Tên việc" value={values.title} maxLength={MAX_TEXT} onChange={(e) => set("title")(e.target.value)} autoFocus autoComplete="off" />
        <div className="flex flex-wrap gap-2">
          <DeadlineField name="plannedOn" label="Làm ngày nào" valueLabel="Làm ngày" value={values.plannedOn} onChange={set("plannedOn")} triggerClass={compactField} />
          <DeadlineField value={values.deadline} onChange={set("deadline")} triggerClass={compactField} />
          {projects.length > 0 ? (
            <NativeSelect name="project" label="Dự án" value={values.project} options={projects} empty="Không có dự án" onChange={set("project")} />
          ) : (
            <input type="hidden" name="project" value={values.project} />
          )}
          {goals && (
            <NativeSelect
              // Chỉ gửi khi đã đổi: không gửi thì server giữ nguyên mọi mục tiêu việc đang gắn
              name={values.goal !== initial.goal ? "goal" : undefined}
              label="Mục tiêu"
              value={values.goal}
              options={goalOptions.map((g) => g.id)}
              labels={Object.fromEntries(goalOptions.map((g) => [g.id, g.label]))}
              empty="Chưa chọn mục tiêu"
              onChange={set("goal")}
              className="max-w-full"
            />
          )}
        </div>
        <MentionTextarea
          name="note"
          aria-label="Ghi chú"
          rows={2}
          value={values.note}
          onChange={(e) => set("note")(e.target.value)}
          placeholder="Ghi chú"
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Status state={state} />
          <Button type="button" variant="ghost" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={pending || !values.title.trim()}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </div>
      </form>
    </div>
  );
}
