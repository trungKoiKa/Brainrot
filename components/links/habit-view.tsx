"use client";

// Thói quen trong ngăn chi tiết: chỗ duy nhất để đổi tên, đổi thứ tự, tạm nghỉ và xoá. Tên tự lưu như ngăn việc.

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { deleteHabitAction, renameHabitAction, reorderHabitAction, restoreHabitAction, setHabitEndAction, setHabitPerWeekAction } from "@/app/actions/habits";
import { ErrorNotice } from "@/components/error-notice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { todayVN } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { isPaused, MAX_HABIT_NAME, pauseDay, sayPerWeek } from "@/lib/habits";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem } from "@/lib/links/open";
import { reach } from "@/lib/reach";
import type { Habit } from "@/lib/types";
import { EditableTitle, Field, PLAIN_SELECT, undoable, useDraft, useSaved, type Result } from "./item-fields";
import { RemoveButton } from "./task-view";

const PER_WEEK = ["6", "5", "4", "3", "2", "1"];
const PER_WEEK_LABELS = Object.fromEntries(PER_WEEK.map((n) => [n, sayPerWeek(Number(n))]));

export function HabitView({ detail, habit, reload, children }: { detail: ItemDetail; habit: Habit; reload: () => Promise<void>; /** Mục tiêu đang giúp, các mục nhắc tới */ children: ReactNode }) {
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const title = useDraft(habit.name, (v) => renameHabitAction(habit.id, v), { required: true });
  const showSaved = useSaved();
  const [perWeek, showPerWeek] = useOptimistic(habit.perWeek ?? null);

  const today = todayVN();
  const paused = isPaused(habit, today);
  const { up, down } = detail.order ?? {};

  const run = (call: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      setError(null);
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      showSaved();
      after?.();
      await reload();
    });

  const setPerWeek = (n: number | null) =>
    start(async () => {
      showPerWeek(n);
      setError(null);
      const res = await reach(() => setHabitPerWeekAction(habit.id, n));
      if (!res.ok) return setError(res.error);
      showSaved();
      await reload();
    });

  const setEnd = (to: string | null) =>
    run(
      () => setHabitEndAction(habit.id, to),
      () => undoable(to === null ? `Theo dõi tiếp “${habit.name}”` : `“${habit.name}” đang tạm nghỉ`, () => setHabitEndAction(habit.id, habit.to)),
    );

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await reach(() => deleteHabitAction(habit.id));
      if (!res.ok) return setError(`Chưa xoá được thói quen này. ${res.error}`);
      const closed = closeItem(detail.ref);
      if (!("snapshot" in res)) return;
      undoable(`Đã xoá “${habit.name}”`, () => restoreHabitAction(res.snapshot));
      if (closed) focusUndo();
    });

  const action = (label: string, onClick: () => void) => (
    <Button variant="ghost" disabled={pending} className="px-3 text-primary" onClick={onClick}>
      {label}
    </Button>
  );

  return (
    <article aria-busy={pending}>
      {(error ?? title.problem) && <ErrorNotice message={error ?? `Chưa lưu được tên thói quen. ${title.problem}`} onDismiss={() => (setError(null), title.dismiss())} />}

      <header className="flex pb-5">
        <EditableTitle label="Tên thói quen" maxLength={MAX_HABIT_NAME} done={false} field={title} saved={habit.name} />
      </header>

      <div className="border-t border-line">
        <Field label="Cần làm">
          <NativeSelect label="Cần làm" value={perWeek ? String(perWeek) : ""} options={PER_WEEK} labels={PER_WEEK_LABELS} empty={sayPerWeek(null)} onChange={(v) => setPerWeek(v ? Number(v) : null)} className={`${PLAIN_SELECT} text-foreground!`} />
        </Field>
        {detail.facts.map((f) => (
          <Field key={f.label} label={f.label}>
            {f.value}
          </Field>
        ))}
      </div>

      <div className="-ml-3 flex flex-wrap pt-2">
        {paused ? action("Theo dõi tiếp", () => setEnd(null)) : action("Tạm nghỉ", () => setEnd(pauseDay(today)))}
        {up && action("Đưa lên", () => run(() => reorderHabitAction(habit.id, up)))}
        {down && action("Đưa xuống", () => run(() => reorderHabitAction(habit.id, down)))}
      </div>

      {children}

      <RemoveButton onClick={() => setConfirming(true)}>Xoá thói quen</RemoveButton>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá “{habit.name}”?</AlertDialogTitle>
            <AlertDialogDescription>{paused ? "Mọi ngày đã tích cũng bị xoá." : "Mọi ngày đã tích cũng bị xoá. Muốn giữ lại thì chọn “Tạm nghỉ”."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ lại</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Xoá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
