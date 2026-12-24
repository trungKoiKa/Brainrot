"use client";

// Việc trong ngăn chi tiết: mở ra là sửa được ngay, mỗi ô tự lưu. Danh sách việc không có nút trên dòng nên đây là chỗ
// duy nhất để đổi ngày, hạn, mục tiêu, dự án, ghi chú và xoá.

import { useMemo, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { createGoalForTaskAction, linkTaskAction, trashGoalAction } from "@/app/actions/goals";
import { deleteTaskAction, patchTaskAction, planTaskAction, restoreTaskAction, setTopAction } from "@/app/actions/tasks";
import { DeadlineField } from "@/components/deadline-field";
import { ErrorNotice } from "@/components/error-notice";
import { NativeSelect } from "@/components/native-select";
import { doneText } from "@/components/tasks/done-text";
import { tickTask, untickTask } from "@/components/tasks/write-task";
import { TextTabs, textTab } from "@/components/text-tabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { addDays, daysBetween, workdayVN } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import { sayDay } from "@/lib/quick-date";
import { useOutbox } from "@/lib/outbox";
import { reach } from "@/lib/reach";
import { withTaskOps } from "@/lib/sync";
import { firstRepeat, repeatChoices, sayRepeat } from "@/lib/repeat";
import type { Task } from "@/lib/types";
import { EditableTitle, Field, PickField, PLAIN_SELECT, undoable, useDraft, useSaved, type Result } from "./item-fields";
import { ItemLink } from "./item-link";
import { LongText, TEXT_IDLE_MS } from "./long-text";

const upperFirst = (s: string) => s[0].toUpperCase() + s.slice(1);

const restore = ({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, repeat, note, createdTime, goalIds }: Task) =>
  restoreTaskAction({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, repeat, note, createdTime, goalIds });

export function TaskView({ detail, task: server, reload, children }: { detail: ItemDetail; task: Task; reload: () => Promise<void>; /** Các mục nhắc tới việc này */ children: ReactNode }) {
  const ops = useOutbox();
  const saved = useMemo(() => withTaskOps([server], ops)[0] ?? server, [server, ops]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const showSaved = useSaved();
  const [task, patch] = useOptimistic(saved, (t, p: Partial<Task>) => ({ ...t, ...p }));
  const title = useDraft(saved.title, (v) => patchTaskAction(saved.id, { title: v }), { required: true, idle: TEXT_IDLE_MS });
  const note = useDraft(saved.note, (v) => patchTaskAction(saved.id, { note: v }), { idle: TEXT_IDLE_MS });

  const today = workdayVN();
  const tomorrow = addDays(today, 1);
  const done = task.status === "Xong";
  const name = saved.title || "(Chưa đặt tên)";
  const goalId = task.goalIds[0] ?? null;
  const { goals, projects } = detail.options;
  const goal = goals.find((g) => g.id === goalId);
  const picked = task.plannedOn !== null && task.plannedOn !== today && task.plannedOn !== tomorrow;
  /** Ngày làm từ hôm nay trở đi: đánh dấu được là việc quan trọng của ngày đó */
  const day = task.plannedOn !== null && task.plannedOn >= today ? task.plannedOn : null;
  const late = task.deadline === null ? 0 : daysBetween(task.deadline, today);

  // Transition chờ cả lần đọc lại → giá trị vừa chọn không nháy về giá trị cũ; lỗi thì tự quay về
  const run = (change: Partial<Task>, call: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      patch(change);
      setError(null);
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      showSaved();
      after?.();
      await reload();
    });

  function toggle() {
    const back = () => untickTask(saved, saved.status === "Đang làm" ? "Đang làm" : "Chưa làm");
    if (done) run({ status: "Chưa làm", doneOn: null }, back);
    else run({ status: "Xong", doneOn: today }, () => tickTask(saved), () => undoable(doneText(saved), back));
  }

  // Dời sang ngày khác thì không còn là việc quan trọng của ngày cũ, giống server
  const plan = (to: string | null) => {
    const { plannedOn: from, topOn } = saved;
    if (to === task.plannedOn) return;
    run(
      { plannedOn: to, ...(task.topOn && task.topOn >= today && task.topOn !== to && { topOn: null }) },
      () => planTaskAction(saved.id, to),
      () => undoable(`“${name}”: ${to ? sayDay(to, today) : "để sau"}`, () => (topOn && topOn === from ? setTopAction(saved.id, topOn) : planTaskAction(saved.id, from))),
    );
  };
  const setDeadline = (to: string | null) => {
    const from = saved.deadline;
    if (to === from) return;
    run({ deadline: to }, () => patchTaskAction(saved.id, { deadline: to }), () => undoable(`“${name}”: ${to ? `hạn ${sayDay(to, today)}` : "bỏ hạn"}`, () => patchTaskAction(saved.id, { deadline: from })));
  };

  const choices = repeatChoices(task.plannedOn ?? task.deadline ?? today, task.repeat);
  // Việc "Để sau" đặt lặp lại thì có ngày bắt đầu, giống server
  const setRepeat = (repeat: string | null) =>
    run({ repeat, ...(repeat && !task.plannedOn && !task.deadline && { plannedOn: firstRepeat(repeat, today) }) }, () => patchTaskAction(saved.id, { repeat }));

  const link = (to: string | null, message: string) => run({ goalIds: to ? [to] : [] }, () => linkTaskAction(saved.id, to), () => undoable(message, () => linkTaskAction(saved.id, goalId)));

  /** Đặt mục tiêu tuần này rồi gắn việc vào, một lần ghi. Hoàn tác: trả việc về mục tiêu cũ, bỏ mục tiêu vừa đặt. */
  const newGoal = (text: string) =>
    start(async () => {
      setError(null);
      const res = await reach(() => createGoalForTaskAction(saved.id, text));
      if (!res.ok) return setError(res.error);
      showSaved();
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
      const closed = closeItem(detail.ref);
      undoable(`Đã xoá “${name}”`, () => restore(snapshot));
      if (closed) focusUndo();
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
                <DeadlineField name={null} label="Chọn ngày" valueLabel="" value={picked ? task.plannedOn! : ""} marked={task.plannedOn ?? ""} onChange={(v) => plan(v || null)} triggerClass={`${textTab(picked)} max-md:text-base [&_svg]:hidden`} />
              </div>
            </Field>
            <Field label="Hạn">
              <DeadlineField
                name={null}
                label="Chọn hạn"
                valueLabel=""
                value={task.deadline ?? ""}
                onChange={(v) => setDeadline(v || null)}
                triggerClass={`min-h-11 rounded-sm hover:text-primary [&_svg]:hidden ${task.deadline ? "" : "font-semibold text-primary"}`}
              />
              {task.deadline && late >= 0 && <span className={`ml-4 font-semibold ${late > 0 ? "text-danger" : ""}`}>{late > 0 ? `trễ ${late} ngày` : "hạn hôm nay"}</span>}
            </Field>
            <Field label="Lặp lại">
              <NativeSelect
                label="Lặp lại"
                value={task.repeat ?? ""}
                options={choices}
                labels={Object.fromEntries(choices.map((c) => [c, upperFirst(sayRepeat(c))]))}
                empty="Không"
                onChange={(v) => setRepeat(v || null)}
                className={PLAIN_SELECT}
              />
            </Field>
          </>
        )}
        <PickField
          label="Mục tiêu"
          pick="Chọn mục tiêu"
          search="Tìm hoặc đặt mục tiêu mới"
          change="Đổi mục tiêu"
          empty="Chưa có mục tiêu nào đang chạy."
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
              className={PLAIN_SELECT}
            />
          </Field>
        )}
        {!done && day && (
          <label className="flex min-h-13 cursor-pointer items-center gap-5 border-b border-line">
            <Checkbox
              checked={task.topOn === day}
              onCheckedChange={(on) => run({ topOn: on ? day : null }, () => setTopAction(saved.id, on ? day : null))}
            />
            Việc quan trọng
          </label>
        )}
      </div>

      <LongText label="Ghi chú" field={note} problem="Chưa lưu được ghi chú." className="min-h-24" />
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
