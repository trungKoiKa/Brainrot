"use client";

// Mục tiêu trong ngăn chi tiết: chỗ duy nhất để đổi tên, mục tiêu lớn hơn, cách đo, chia nhỏ và xoá. Mỗi ô tự lưu.

import { useState, type ReactNode } from "react";
import { createGoalAction, setGoalParentAction, trashGoalAction, updateGoalAction } from "@/app/actions/goals";
import { newTask } from "@/components/tasks/new-task";
import { createTaskAction } from "@/app/actions/tasks";
import { AddLine } from "@/components/add-line";
import { ErrorNotice } from "@/components/error-notice";
import { NativeSelect } from "@/components/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAddLine } from "@/components/use-add-line";
import { workdayVN } from "@/lib/date";
import { DEFAULT_THRESHOLD, MAX_GOAL_TITLE, isGoalDone, percentFor, type Goal } from "@/lib/goals";
import type { ItemDetail } from "@/lib/links/item";
import { itemRef } from "@/lib/links/types";
import { reach } from "@/lib/reach";
import { EditableTitle, Field, PickField, undoable, useDraft, useSaved, type Result } from "./item-fields";
import { TEXT_IDLE_MS } from "./long-text";
import { LinkPicker } from "./link-picker";
import { RemoveButton } from "./task-view";

type Run = (call: () => Promise<Result>, after?: () => void, optimistic?: [string, boolean]) => void;

export function GoalView({
  detail,
  goal,
  done,
  pending,
  run,
  reload,
  onPickTask,
  onRemove,
  sections,
}: {
  detail: ItemDetail;
  goal: Goal;
  /** Gồm cả dấu tích đang chờ server */
  done: boolean;
  pending: boolean;
  run: Run;
  reload: () => Promise<void>;
  onPickTask: (task: { id: string; title: string }) => void;
  onRemove: () => void;
  /** Đã vẽ sẵn, cùng thứ tự với `detail.sections` */
  sections: ReactNode[];
}) {
  const title = useDraft(goal.title, (v) => updateGoalAction(goal.id, { title: v }), { required: true, idle: TEXT_IDLE_MS });
  const name = goal.title || "(Chưa đặt tên)";
  const parent = detail.chain[0];
  const { parents, habits, tasks } = detail.options;
  const habit = habits.find((h) => h.id === goal.habitId);
  // Mục tiêu tự xong (đủ việc, đủ thói quen) thì không bỏ xong bằng tay được, nên không có ô tích
  const auto = isGoalDone(goal) && !goal.done;

  const toggle = () => {
    const next = !goal.done;
    run(
      () => updateGoalAction(goal.id, { done: next }),
      () => undoable(next ? `Đã xong “${name}”` : `Đã bỏ đánh dấu xong “${name}”`, () => updateGoalAction(goal.id, { done: !next })),
      [detail.ref, next],
    );
  };

  /** Gắn, đổi hay bỏ thói quen; hoàn tác trả lại cả số phần trăm cũ */
  const measure = (to: { id: string; title: string } | null) =>
    run(
      () => updateGoalAction(goal.id, to ? { habitId: to.id, threshold: goal.threshold ?? DEFAULT_THRESHOLD } : { habitId: null, threshold: null }),
      () => undoable(to ? `“${name}” tính theo “${to.title}”` : `“${name}” không còn tính theo thói quen`, () => updateGoalAction(goal.id, { habitId: goal.habitId, threshold: goal.threshold })),
    );

  const smallerAt = detail.sections.findIndex((s) => s.title === "Mục tiêu nhỏ hơn");
  const tasksAt = detail.sections.findIndex((s) => s.title === "Việc của mục tiêu này");
  // Chưa chia nhỏ thì đứng dưới phần việc. Giữ chỗ tới khi đóng ngăn: đổi chỗ giữa chừng là mất chữ đang gõ
  const [splitFirst] = useState(smallerAt >= 0);
  const split = (
    <div key="split">
      {smallerAt >= 0 ? sections[smallerAt] : null}
      {detail.smaller && <AddSmaller goal={goal} down={detail.smaller} reload={reload} />}
    </div>
  );

  return (
    <article aria-busy={pending}>
      {title.problem && <ErrorNotice message={`Chưa lưu được tên mục tiêu. ${title.problem}`} onDismiss={title.dismiss} />}
      <header className="flex items-start gap-4 pb-5">
        {!auto && <Checkbox checked={done} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${name}`} onCheckedChange={toggle} className="mt-0.5 size-7 [&_svg]:size-5" />}
        <EditableTitle label="Tên mục tiêu" maxLength={MAX_GOAL_TITLE} done={done} field={title} saved={goal.title} />
      </header>

      <div className="border-t border-line">
        {detail.facts.map((f) => (
          <Field key={f.label} label={f.label}>
            {f.value}
          </Field>
        ))}
        {(parent || parents.length > 0) && (
          <PickField
            label="Để tới"
            pick="Chọn mục tiêu lớn hơn"
            search="Tìm mục tiêu lớn hơn"
            change="Đổi mục tiêu lớn hơn"
            empty="Chưa có mục tiêu lớn hơn nào khác."
            current={parent}
            options={parents}
            clearLabel="Bỏ mục tiêu lớn hơn"
            onPick={(p) =>
              run(
                () => setGoalParentAction(goal.id, p?.id ?? null),
                () => undoable(p ? `“${name}” để tới “${p.title}”` : "Đã bỏ mục tiêu lớn hơn", () => setGoalParentAction(goal.id, goal.parentId)),
              )
            }
          />
        )}
        {habits.length > 0 && (
          <PickField
            label="Thói quen"
            pick="Chọn thói quen"
            search="Tìm thói quen"
            change="Đổi thói quen"
            empty="Chưa có thói quen nào khác."
            current={habit && { ref: itemRef("habit", habit.id), kind: "habit", title: habit.title }}
            options={habits}
            clearLabel="Không tính theo thói quen"
            onPick={measure}
          />
        )}
        {habit && <Threshold key={habit.id} goal={goal} reload={reload} />}
      </div>

      {splitFirst && split}
      {sections[tasksAt]}
      <div className={tasksAt < 0 ? "pt-4" : ""}>
        <LinkPicker
          add="Thêm việc"
          label="Tên việc mới hoặc việc đã có"
          empty="Chưa có việc nào để chọn."
          options={tasks}
          onPick={onPickTask}
          createLabel="Thêm việc:"
          onCreate={(text) =>
            run(async () => {
              const { form } = newTask(text, { today: workdayVN(), goal: goal.id });
              const res = await createTaskAction({}, form);
              return res.ok ? { ok: true } : { ok: false, error: res.message ?? "Chưa thêm được việc." };
            })
          }
        />
      </div>
      {!splitFirst && split}
      {sections.filter((_, i) => i !== smallerAt && i !== tasksAt)}
      <RemoveButton onClick={onRemove}>Xoá mục tiêu</RemoveButton>
    </article>
  );
}

/** Số ngày phải làm được để mục tiêu tự xong. Rời ô hoặc Enter là lưu. */
function Threshold({ goal, reload }: { goal: Goal; reload: () => Promise<void> }) {
  const habit = goal.auto?.find((a) => a.kind === "habit");
  const most = habit?.most ?? 0;
  const saved = habit ? String(habit.need) : "";
  const { draft, setDraft, dirty, problem, commit, dismiss } = useDraft(
    saved,
    async (v) => {
      const threshold = percentFor(Number(v), most);
      if (threshold === null) return { ok: false, error: `Số ngày phải từ 1 đến ${most}.` };
      const res = await updateGoalAction(goal.id, { threshold });
      if (res.ok) void reload();
      return res;
    },
    { required: true },
  );
  if (!habit) return null;
  return (
    <Field label="Cần đạt">
      <Input
        data-autosave
        aria-label={`Số ngày cần làm, nhiều nhất ${most}`}
        inputMode="numeric"
        enterKeyHint="done"
        autoComplete="off"
        maxLength={3}
        value={draft}
        onChange={(e) => {
          dismiss();
          setDraft(e.target.value.replace(/\D/g, ""));
        }}
        onBlur={() => (draft ? void commit() : setDraft(saved))}
        onKeyDown={(e) => {
          if (e.key === "Enter") void commit();
          else if (e.key === "Escape" && dirty) {
            e.preventDefault();
            setDraft(saved);
          }
        }}
        className="mr-2 h-11 w-16 text-center"
      />
      trên {most} ngày
      {problem && (
        <p role="alert" className="w-full py-1 text-danger">
          {problem}
        </p>
      )}
    </Field>
  );
}

/** Chia nhỏ: thêm một mục tiêu ở kỳ dưới. Giữ loại của mục tiêu lớn để thứ tự cũ không đổi. */
function AddSmaller({ goal, down, reload }: { goal: Goal; down: NonNullable<ItemDetail["smaller"]>; reload: () => Promise<void> }) {
  const [key, setKey] = useState(down.defaultKey);
  const { line, add } = useAddLine();
  const saved = useSaved();

  const submit = () =>
    add(async (text) => {
      const res = await reach(() => createGoalAction(down.level, key, text, goal.type, goal.id));
      if (!res.ok) return res.error;
      saved();
      undoable(`Đã thêm “${text}”`, () => trashGoalAction(res.id, true));
      await reload();
      return null;
    });

  return (
    <AddLine label={`Thêm mục tiêu ${down.word} nhỏ hơn`} {...line} onSubmit={submit} maxLength={MAX_GOAL_TITLE}>
      <NativeSelect
        label={`Chọn ${down.word}`}
        value={key}
        options={down.periods.map((p) => p.key)}
        labels={Object.fromEntries(down.periods.map((p) => [p.key, p.label]))}
        onChange={setKey}
        className="max-w-full md:ml-3"
      />
    </AddLine>
  );
}
