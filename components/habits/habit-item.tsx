"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, EllipsisIcon, PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MAX_HABIT_NAME, pauseDay } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import type { Habit } from "@/lib/types";
import { attempt } from "./attempt";

/** Mục tiêu đang gắn thói quen */
export type HabitGoal = { id: string; title: string };

const ITEM = "min-h-10 gap-2.5 px-3 text-[0.9375rem] max-md:min-h-11";

/** Tạm dừng / theo dõi tiếp, có Hoàn tác về đúng trạng thái cũ. */
export async function setPaused(habit: Habit, to: string | null) {
  const res = await attempt(() => setHabitEndAction(habit.id, to));
  if (res)
    undoToast(to === null ? `Theo dõi tiếp “${habit.name}”.` : `Đã tạm dừng “${habit.name}”. Lịch sử vẫn còn.`, () =>
      void attempt(() => setHabitEndAction(habit.id, habit.to)),
    );
}

/**
 * Khung một thói quen: trăng, tên, dòng phụ, menu "⋯" (đổi tên, thứ tự, tạm dừng, xoá) và phần ngày (`children`).
 * `inline`: các cột khi khối (`@container`) rộng từ 56rem, phần ngày lên cùng dòng với tên; bỏ trống thì luôn nằm dưới.
 */
export function HabitItem({
  habit,
  today,
  up,
  down,
  moon,
  note,
  goals = [],
  inline = "",
  children,
}: {
  habit: Habit;
  today: string;
  /** id thói quen liền trên / dưới trên màn hình */
  up?: string;
  down?: string;
  moon?: ReactNode;
  note: ReactNode;
  goals?: HabitGoal[];
  inline?: string;
  children?: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const rename = (name: string) =>
    start(async () => {
      if (!name || name === habit.name) return setRenaming(false);
      if (!(await attempt(() => renameHabitAction(habit.id, name)))) return;
      setRenaming(false);
      undoToast(`Đã đổi tên thành “${name}”.`, () => void attempt(() => renameHabitAction(habit.id, habit.name)));
    });

  const remove = () =>
    start(async () => {
      const res = await attempt(() => deleteHabitAction(habit.id));
      if (res) undoToast(`Đã xoá thói quen “${habit.name}”.`, () => void attempt(() => restoreHabitAction(res.snapshot)));
    });

  const move = (target: string) =>
    start(async () => {
      await attempt(() => reorderHabitAction(habit.id, target));
    });

  return (
    <div aria-busy={pending} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 ${pending ? "opacity-60" : ""} ${inline}`}>
      {renaming ? (
        <form
          className="flex min-w-0 flex-wrap gap-2 py-1"
          onSubmit={(e) => {
            e.preventDefault();
            rename((input.current?.value ?? "").trim().replace(/\s+/g, " "));
          }}
          onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
        >
          <Input ref={input} autoFocus aria-label={`Tên mới của ${habit.name}`} defaultValue={habit.name} maxLength={MAX_HABIT_NAME} className="min-w-40 flex-1" />
          <Button type="submit" disabled={pending}>
            Lưu
          </Button>
          <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>
            Huỷ
          </Button>
        </form>
      ) : (
        <div className="flex min-h-11 min-w-0 items-center gap-3">
          {moon}
          <div className="min-w-0">
            <ItemLink to={itemRef("habit", habit.id)} className="block text-base font-medium break-words">
              {habit.name}
            </ItemLink>
            <p className="text-[0.8125rem] break-words text-muted-foreground tabular-nums">
              {note}
              {goals.length > 0 && (
                <>
                  {" · Cho mục tiêu "}
                  <ItemLink to={itemRef("goal", goals[0].id)}>{goals[0].title}</ItemLink>
                  {goals.length > 1 && ` và ${goals.length - 1} mục tiêu khác`}
                </>
              )}
            </p>
          </div>
        </div>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={pending}
          render={<Button variant="ghost" size="icon" className={`size-10 self-start text-muted-foreground max-md:size-11 ${inline ? "@4xl:col-start-3 @4xl:self-center" : ""}`} aria-label={`Sửa thói quen ${habit.name}`} />}
        >
          <EllipsisIcon aria-hidden="true" className="size-5" />
        </DropdownMenuTrigger>
        {/* Chọn "Đổi tên" thì con trỏ vào ô tên, không quay về nút ⋯ */}
        <DropdownMenuContent align="end" className="w-auto min-w-48" finalFocus={() => input.current ?? true}>
          <DropdownMenuItem className={ITEM} onClick={() => setRenaming(true)}>
            <PencilIcon aria-hidden="true" />
            Đổi tên
          </DropdownMenuItem>
          {up && (
            <DropdownMenuItem className={ITEM} onClick={() => move(up)}>
              <ArrowUpIcon aria-hidden="true" />
              Đưa lên trên
            </DropdownMenuItem>
          )}
          {down && (
            <DropdownMenuItem className={ITEM} onClick={() => move(down)}>
              <ArrowDownIcon aria-hidden="true" />
              Đưa xuống dưới
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className={ITEM} onClick={() => start(() => setPaused(habit, habit.to === null ? pauseDay(today) : null))}>
            {habit.to === null ? <PauseIcon aria-hidden="true" /> : <PlayIcon aria-hidden="true" />}
            {habit.to === null ? "Tạm dừng" : "Theo dõi tiếp"}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" className={ITEM} onClick={() => setConfirming(true)}>
            <Trash2Icon aria-hidden="true" />
            Xoá
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {children && <div className={`col-span-2 min-w-0 ${inline ? "@4xl:col-span-1 @4xl:col-start-2 @4xl:row-start-1" : ""}`}>{children}</div>}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá “{habit.name}”?</AlertDialogTitle>
            <AlertDialogDescription>Mọi ngày đã tích của thói quen này cũng bị xoá. Muốn giữ lịch sử thì chọn “Tạm dừng”.</AlertDialogDescription>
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
