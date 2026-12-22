"use client";

// Việc này giúp mục tiêu nào: nút chữ "+ Mục tiêu", hoặc "Cho mục tiêu X" kèm "Đổi". Bảng chọn cho gõ tên để đặt luôn
// một mục tiêu tuần mới, không phải sang trang Mục tiêu.

import { useState, useTransition } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";
import { createGoalForTaskAction, linkTaskAction, trashGoalAction } from "@/app/actions/goals";
import { ItemLink } from "@/components/links/item-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { undoToast } from "@/components/undo-toast";
import { MAX_GOAL_TITLE } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { fold } from "@/lib/text";
import type { Task } from "@/lib/types";
import type { RowGoal } from "./row-goal";
import { toast } from "sonner";

const RANK = { week: 0, month: 1, quarter: 2, year: 3 };
const NOW = { week: "tuần này", month: "tháng này", quarter: "quý này", year: "năm nay" };

/** Mục tiêu chọn được: đang trong kỳ và chưa xong (tuần trước, rồi tháng, quý, năm), cộng mục tiêu đang gắn. */
const choices = (goals: RowGoal[], linked: string | undefined) =>
  goals.filter((g) => g.id === linked || (g.current && !g.done)).sort((a, b) => RANK[a.level] - RANK[b.level]);

const same = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

const textButton =
  "inline-flex shrink-0 items-center gap-1 rounded-sm font-medium underline-offset-4 hover:text-primary hover:underline aria-expanded:text-primary max-md:-my-1.5 max-md:min-h-11 max-md:min-w-11";

export function GoalKnot({
  task,
  goal,
  goals,
  onLink,
}: {
  task: Task;
  goal: RowGoal | null;
  goals: RowGoal[];
  onLink: (goalId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = task.title || "(Chưa đặt tên)";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {goal ? (
        <span className="flex max-w-full min-w-0 items-center gap-x-2">
          <span className="min-w-0 truncate">
            Cho mục tiêu{" "}
            <ItemLink to={itemRef("goal", goal.id)} title={goal.title}>
              {goal.title}
            </ItemLink>
          </span>
          {task.status !== "Xong" && (
            <PopoverTrigger render={<button type="button" aria-label={`Đổi mục tiêu của “${name}”`} className={textButton} />}>Đổi</PopoverTrigger>
          )}
        </span>
      ) : (
        <PopoverTrigger render={<button type="button" aria-label={`Chọn mục tiêu cho “${name}”`} className={textButton} />}>
          <PlusIcon aria-hidden="true" className="size-3.5" />
          Mục tiêu
        </PopoverTrigger>
      )}
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] gap-2 p-3">
        <GoalPicker task={task} goal={goal} goals={goals} onLink={onLink} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function GoalPicker({
  task,
  goal,
  goals,
  onLink,
  onClose,
}: {
  task: Task;
  goal: RowGoal | null;
  goals: RowGoal[];
  onLink: (goalId: string | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const all = choices(goals, goal?.id);
  const q = fold(query.trim());
  const shown = q ? all.filter((g) => fold(g.title).includes(q)) : all;

  const pick = (id: string | null) => {
    onClose();
    if (id !== (goal?.id ?? null)) onLink(id);
  };

  /** Đặt mục tiêu tuần này rồi gắn việc vào, một lần ghi. Hoàn tác: trả việc về mục tiêu cũ, bỏ mục tiêu vừa đặt. */
  function create() {
    const title = query.trim();
    if (!title) return;
    const exact = all.find((g) => same(g.title, title));
    if (exact) return pick(exact.id);
    const before = goal?.id ?? null;
    setProblem(null);
    start(async () => {
      const res = await createGoalForTaskAction(task.id, title);
      if (!res.ok) return setProblem(res.error);
      onClose();
      undoToast(`Đã đặt mục tiêu tuần này: “${title}”`, async () => {
        const back = await linkTaskAction(task.id, before);
        const gone = back.ok ? await trashGoalAction(res.id, true) : back;
        if (!gone.ok) toast.error(`Chưa hoàn tác được. ${gone.error}`);
      });
    });
  }

  return (
    <>
      <PopoverTitle className="text-[0.9375rem] font-semibold">Việc này giúp mục tiêu nào?</PopoverTitle>
      {all.length === 0 && <p className="text-[0.8125rem] text-muted-foreground">Bạn chưa có mục tiêu nào. Gõ một điều muốn đạt được trong tuần này.</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          create();
        }}
        className="flex flex-col gap-2"
      >
        <Input
          aria-label="Tìm hoặc đặt mục tiêu tuần này"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setProblem(null);
          }}
          maxLength={MAX_GOAL_TITLE}
          placeholder={all.length ? "Tìm, hoặc gõ mục tiêu mới" : "Ví dụ: Dọn xong phòng"}
          autoComplete="off"
        />
        {query.trim() && !all.some((g) => same(g.title, query)) && (
          <Button type="submit" variant="secondary" disabled={pending} className="h-auto min-h-10 w-full justify-start py-2 text-left whitespace-normal">
            <PlusIcon aria-hidden="true" />
            <span className="min-w-0 break-words">{pending ? "Đang đặt mục tiêu…" : `Đặt mục tiêu tuần này: “${query.trim()}”`}</span>
          </Button>
        )}
      </form>
      {problem && (
        <p role="alert" className="text-[0.8125rem] text-danger">
          {problem}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="-mx-1 max-h-64 overflow-y-auto">
          {shown.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => pick(g.id)}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-[0.9375rem] hover:bg-surface-muted"
              >
                <span className="min-w-0 flex-1 break-words">{g.title}</span>
                <span className="shrink-0 text-[0.8125rem] text-muted-foreground">{g.current ? NOW[g.level] : g.period}</span>
                {g.id === goal?.id && <CheckIcon aria-label="đang chọn" className="size-4 shrink-0 text-primary" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {goal && (
        <Button type="button" variant="ghost" disabled={pending} className="justify-start px-2 text-muted-foreground" onClick={() => pick(null)}>
          Không gắn mục tiêu nào
        </Button>
      )}
    </>
  );
}
