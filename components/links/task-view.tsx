"use client";

// Việc trong ngăn chi tiết: mở ra là sửa được ngay, mỗi ô tự lưu. Danh sách việc không có nút trên dòng nên đây là chỗ
// duy nhất để đổi ngày, hạn, mục tiêu, dự án, ghi chú và xoá.

import { useId, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { createGoalForTaskAction, linkTaskAction, trashGoalAction } from "@/app/actions/goals";
import { completeTask, deleteTaskAction, patchTaskAction, planTaskAction, reopenTaskAction, restoreTaskAction, setTopAction } from "@/app/actions/tasks";
import { DeadlineField } from "@/components/deadline-field";
import { ErrorNotice } from "@/components/error-notice";
import { NativeSelect } from "@/components/native-select";
import { TextTabs, textTab } from "@/components/text-tabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { addDays, daysBetween, workdayVN } from "@/lib/date";
import type { ItemDetail } from "@/lib/links/item";
import { splitMentions } from "@/lib/links/mentions";
import { closeItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";
import type { Task } from "@/lib/types";
import { EditableTitle, Field, GoalField, undoable, useDraft, type Result } from "./item-fields";
import { ItemLink } from "./item-link";
import { MentionTextarea } from "./mention-textarea";

const NOTE_IDLE_MS = 1500;

const restore = ({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, note, createdTime, goalIds }: Task) =>
  restoreTaskAction({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, note, createdTime, goalIds });

/** Việc đang nằm ở màn Hôm nay: hẹn hôm nay, trễ từ hôm trước, hoặc tới hạn. */
const isToday = (t: Task, today: string) => (t.plannedOn !== null && t.plannedOn <= today) || (t.deadline !== null && t.deadline <= today);

export function TaskView({ detail, task: saved, reload, children }: { detail: ItemDetail; task: Task; reload: () => Promise<void>; /** Các mục nhắc tới việc này */ children: ReactNode }) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [task, patch] = useOptimistic(saved, (t, p: Partial<Task>) => ({ ...t, ...p }));
  const title = useDraft(saved.title, (v) => patchTaskAction(saved.id, { title: v }), { revert: true });
  const note = useDraft(saved.note, (v) => patchTaskAction(saved.id, { note: v }), { idle: NOTE_IDLE_MS });

  const today = workdayVN();
  const tomorrow = addDays(today, 1);
  const done = task.status === "Xong";
  const name = saved.title || "(Chưa đặt tên)";
  const goalId = task.goalIds[0] ?? null;
  const { goals, projects } = detail.options;
  const goal = goals.find((g) => g.id === goalId);
  const picked = task.plannedOn !== null && task.plannedOn !== today && task.plannedOn !== tomorrow;
  const late = task.deadline === null ? 0 : daysBetween(task.deadline, today);
  const mentions = [...new Set(splitMentions(note.draft).flatMap((p) => p.mention ?? []))];

  // Transition chờ cả lần đọc lại → giá trị vừa chọn không nháy về giá trị cũ; lỗi thì tự quay về
  const run = (change: Partial<Task>, call: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      patch(change);
      setError(null);
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      after?.();
      await reload();
    });

  function toggle() {
    const back = () => reopenTaskAction(saved.id, saved.status === "Đang làm" ? "Đang làm" : "Chưa làm");
    if (done) run({ status: "Chưa làm", doneOn: null }, back);
    else run({ status: "Xong", doneOn: today }, () => completeTask(saved.id), () => undoable(`Đã xong “${name}”`, back));
  }

  // Dời sang ngày khác thì không còn là việc quan trọng của ngày cũ, giống server
  const plan = (day: string | null) =>
    day !== task.plannedOn && run({ plannedOn: day, ...(task.topOn && task.topOn !== day && { topOn: null }) }, () => planTaskAction(saved.id, day));

  const link = (to: string | null, message: string) => run({ goalIds: to ? [to] : [] }, () => linkTaskAction(saved.id, to), () => undoable(message, () => linkTaskAction(saved.id, goalId)));

  /** Đặt mục tiêu tuần này rồi gắn việc vào, một lần ghi. Hoàn tác: trả việc về mục tiêu cũ, bỏ mục tiêu vừa đặt. */
  const newGoal = (text: string) =>
    start(async () => {
      setError(null);
      const res = await reach(() => createGoalForTaskAction(saved.id, text));
      if (!res.ok) return setError(res.error);
      if ("id" in res) {
        undoable(`Đã đặt mục tiêu tuần này: “${text}”`, async () => {
          const back = await linkTaskAction(saved.id, goalId);
          return back.ok ? trashGoalAction(res.id, true) : back;
        });
      }
      await reload();
    });

  const remove = () =>
    start(async () => {
      setError(null);
      const snapshot = { ...task, title: title.draft.trim() || saved.title, note: note.draft.trim() };
      const res = await reach(() => deleteTaskAction(saved.id));
      if (!res.ok) return setError(`Chưa xoá được việc này. ${res.error}`);
      closeItem();
      undoable(`Đã xoá “${name}”`, () => restore(snapshot));
    });

  return (
    <article aria-busy={pending}>
      {(error ?? title.problem) && <ErrorNotice message={error ?? `Chưa lưu được tên việc. ${title.problem}`} onDismiss={() => (setError(null), title.dismiss())} />}

      <header className="flex items-start gap-4 pb-5">
        <Checkbox checked={done} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${name}`} onCheckedChange={toggle} className="mt-0.5 size-7 [&_svg]:size-5" />
        <EditableTitle label="Tên việc" maxLength={MAX_TEXT} done={done} field={title} saved={saved.title} />
      </header>

      <div className="border-t border-line">
        {done ? (
          detail.facts.map((f) => (
            <Field key={f.label} label={f.label}>
              {f.ref ? (
                <ItemLink to={f.ref} className="py-2.5">
                  {f.value}
                </ItemLink>
              ) : (
                f.value
              )}
            </Field>
          ))
        ) : (
          <>
            <Field label="Làm" wide>
              <div className="-ml-3 flex flex-wrap items-center">
                <TextTabs
                  label="Làm ngày nào"
                  className="max-md:text-base"
                  value={picked ? "" : task.plannedOn === today ? "today" : task.plannedOn === tomorrow ? "tomorrow" : "later"}
                  options={[
                    { value: "today", label: "Hôm nay" },
                    { value: "tomorrow", label: "Mai" },
                    { value: "later", label: "Để sau" },
                  ]}
                  onChange={(v) => plan(v === "today" ? today : v === "tomorrow" ? tomorrow : null)}
                />
                <DeadlineField name={null} label="Chọn ngày" valueLabel="" value={picked ? task.plannedOn! : ""} onChange={(v) => plan(v || null)} triggerClass={`${textTab(picked)} max-md:text-base [&_svg]:hidden`} />
              </div>
            </Field>
            <Field label="Hạn">
              <DeadlineField
                name={null}
                label="Chọn hạn"
                valueLabel=""
                value={task.deadline ?? ""}
                onChange={(v) => run({ deadline: v || null }, () => patchTaskAction(saved.id, { deadline: v || null }))}
                triggerClass="min-h-11 rounded-sm hover:text-primary [&_svg]:hidden"
              />
              {task.deadline && late >= 0 && <span className={`ml-4 font-semibold ${late > 0 ? "text-danger" : ""}`}>{late > 0 ? `trễ ${late} ngày` : "hạn hôm nay"}</span>}
            </Field>
          </>
        )}
        <GoalField
          label="Mục tiêu"
          pick="Chọn mục tiêu"
          search="Tìm hoặc đặt mục tiêu mới"
          current={goal && { ref: itemRef("goal", goal.id), kind: "goal", title: goal.title }}
          options={goals}
          clearLabel="Bỏ khỏi mục tiêu"
          onPick={(g) => link(g?.id ?? null, g ? `Đã gắn “${name}” vào mục tiêu “${g.title}”` : `“${name}” không còn gắn mục tiêu nào`)}
          onCreate={newGoal}
        />
        {(projects.length > 0 || task.project) && (
          <Field label="Dự án">
            <NativeSelect
              label="Dự án"
              value={task.project ?? ""}
              options={task.project && !projects.includes(task.project) ? [...projects, task.project] : projects}
              empty="Không có"
              onChange={(v) => run({ project: v || null }, () => patchTaskAction(saved.id, { project: v || null }))}
              className="min-h-11! max-w-full truncate border-0! bg-transparent pr-7! pl-0! [background-position-x:right]!"
            />
          </Field>
        )}
        {!done && isToday(task, today) && (
          <label className="flex min-h-13 cursor-pointer items-center gap-4 border-b border-line">
            <Checkbox
              checked={task.topOn === today}
              onCheckedChange={(on) => run(on ? { topOn: today, plannedOn: today } : { topOn: null }, () => setTopAction(saved.id, on ? today : null))}
            />
            Việc quan trọng hôm nay
          </label>
        )}
      </div>

      <div className="pt-5">
        <label htmlFor={`${id}-note`} className="mb-2 block text-muted-foreground">
          Ghi chú
        </label>
        <MentionTextarea data-autosave id={`${id}-note`} rows={3} maxLength={MAX_TEXT} value={note.draft} onChange={(e) => note.setDraft(e.target.value)} onBlur={() => void note.commit()} className="min-h-24" />
        {note.problem && (
          <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-3 text-danger">
            Chưa lưu được ghi chú. {note.problem}
            <Button variant="ghost" className="px-3" onClick={() => void note.commit()}>
              Thử lại
            </Button>
          </p>
        )}
        {mentions.length > 0 && (
          <ul aria-label="Mục được nhắc trong ghi chú" className="flex flex-wrap gap-x-5">
            {mentions.map((m) => (
              <li key={m} className="min-w-0">
                <ItemLink to={itemRef("name", m)} className="flex min-h-11 items-center break-words underline">
                  {m}
                </ItemLink>
              </li>
            ))}
          </ul>
        )}
      </div>
      {children}
      <RemoveButton onClick={remove}>Xoá việc</RemoveButton>
    </article>
  );
}

export const RemoveButton = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <Button variant="ghost" className="mt-6 -ml-3 px-3 text-danger hover:bg-danger-soft" onClick={onClick}>
    {children}
  </Button>
);
