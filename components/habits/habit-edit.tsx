"use client";

// Mở ra khi bấm tên thói quen: đổi tên, thứ tự, tạm nghỉ, xoá và các mục tiêu đang dùng thói quen này.

import { useState, useTransition } from "react";
import { deleteHabitAction, renameHabitAction, reorderHabitAction, restoreHabitAction, setHabitEndAction } from "@/app/actions/habits";
import { ItemLink } from "@/components/links/item-link";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { isPaused, MAX_HABIT_NAME, pauseDay } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import type { Habit } from "@/lib/types";
import { attempt } from "./attempt";

/** Mục tiêu đang gắn thói quen */
export type HabitGoal = { id: string; title: string };

export type HabitEditProps = {
  habit: Habit;
  today: string;
  /** id thói quen liền trên / dưới trên màn hình */
  up?: string;
  down?: string;
  goals?: HabitGoal[];
};

const ACTION = "px-0 underline decoration-1 hover:decoration-2";

/** Tạm nghỉ / theo dõi tiếp, có Hoàn tác về đúng trạng thái cũ. */
export async function setPaused(habit: Habit, to: string | null) {
  const res = await attempt(() => setHabitEndAction(habit.id, to));
  if (res)
    undoToast(to === null ? `Theo dõi tiếp “${habit.name}”.` : `Đã tạm nghỉ “${habit.name}”. Các ngày đã làm vẫn còn.`, () =>
      void attempt(() => setHabitEndAction(habit.id, habit.to)),
    );
}

export function HabitEdit({ id, habit, today, up, down, goals = [], onClose }: HabitEditProps & { id: string; onClose: () => void }) {
  const [name, setName] = useState(habit.name);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const clean = name.trim().replace(/\s+/g, " ");
  const changed = clean !== "" && clean !== habit.name;

  const rename = () =>
    start(async () => {
      if (!(await attempt(() => renameHabitAction(habit.id, clean)))) return;
      onClose();
      undoToast(`Đã đổi tên thành “${clean}”.`, () => void attempt(() => renameHabitAction(habit.id, habit.name)));
    });

  const remove = () =>
    start(async () => {
      const res = await attempt(() => deleteHabitAction(habit.id));
      if (res) undoToast(`Đã xoá thói quen “${habit.name}”.`, () => void attempt(() => restoreHabitAction(res.snapshot)));
    });

  const pause = () =>
    start(async () => {
      await setPaused(habit, pauseDay(today));
      onClose();
    });

  const move = (target: string) =>
    start(async () => {
      await attempt(() => reorderHabitAction(habit.id, target));
    });

  return (
    <div
      id={id}
      role="group"
      aria-label={`Sửa ${habit.name}`}
      aria-busy={pending}
      onKeyDown={(e) => e.key === "Escape" && !confirming && onClose()}
      className={`flex max-w-xl flex-col gap-1 pb-5 text-base ${pending ? "opacity-60" : ""}`}
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed && !pending) rename();
        }}
      >
        <Input aria-label="Tên thói quen" value={name} maxLength={MAX_HABIT_NAME} autoComplete="off" onChange={(e) => setName(e.target.value)} className="flex-1" />
        {changed && (
          <Button type="submit" disabled={pending} className="h-12">
            Lưu
          </Button>
        )}
      </form>
      <div className="flex flex-wrap gap-x-6">
        {up && (
          <Button variant="link" className={ACTION} disabled={pending} onClick={() => move(up)}>
            Đưa lên
          </Button>
        )}
        {down && (
          <Button variant="link" className={ACTION} disabled={pending} onClick={() => move(down)}>
            Đưa xuống
          </Button>
        )}
        {!isPaused(habit, today) && (
          <Button variant="link" className={ACTION} disabled={pending} onClick={pause}>
            Tạm nghỉ
          </Button>
        )}
        <Button variant="link" className={`${ACTION} text-danger`} disabled={pending} onClick={() => setConfirming(true)}>
          Xoá
        </Button>
      </div>
      {goals.length > 0 && (
        <p className="flex flex-wrap gap-x-2 text-muted-foreground">
          <span className="py-2.5">Mục tiêu:</span>
          {goals.map((g) => (
            <ItemLink key={g.id} to={itemRef("goal", g.id)} className="py-2.5 text-foreground underline">
              {g.title}
            </ItemLink>
          ))}
        </p>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá “{habit.name}”?</AlertDialogTitle>
            <AlertDialogDescription>Mọi ngày đã tích cũng bị xoá. Muốn giữ lại thì chọn “Tạm nghỉ”.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ lại</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Xoá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
