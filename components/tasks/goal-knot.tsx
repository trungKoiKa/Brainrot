"use client";

// Nút thắt nối việc với mục tiêu (SPEC.md mục 13.1): đặc = đã nối, rỗng = chưa nối. Bấm để chọn mục tiêu.

import { useState } from "react";
import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fold } from "@/lib/text";
import type { Task } from "@/lib/types";
import type { RowGoal } from "./row-goal";

const RANK = { week: 0, month: 1, quarter: 2, year: 3 };

/** Mục tiêu chọn được: kỳ hiện tại, chưa xong (tuần trước, rồi tháng, quý, năm), cộng mục tiêu đang nối. */
const choices = (goals: RowGoal[], linked: string | undefined) =>
  goals.filter((g) => g.id === linked || (g.current && !g.done)).sort((a, b) => RANK[a.level] - RANK[b.level]);

export function GoalKnot({
  task,
  goal,
  goals,
  onLink,
  className = "",
}: {
  task: Task;
  goal: RowGoal | null;
  goals: RowGoal[];
  onLink: (goalId: string | null) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const all = choices(goals, goal?.id);
  const q = fold(query);
  const shown = q ? all.filter((g) => fold(g.title).includes(q)) : all;
  const name = task.title || "(Chưa đặt tên)";
  const pick = (id: string | null) => {
    setOpen(false);
    setQuery("");
    if (id !== (goal?.id ?? null)) onLink(id);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={goal ? `Đổi mục tiêu của “${name}”, đang nối “${goal.title}”` : `Nối “${name}” với mục tiêu`}
            title={goal ? `Nối với: ${goal.title}` : "Nối với mục tiêu"}
            className={`group/knot flex size-10 shrink-0 items-center justify-center rounded-full md:size-6 ${className}`}
          />
        }
      >
        <span
          data-knot={`task:${task.id}`}
          className={
            goal
              ? `size-2 rounded-full transition-transform group-hover/knot:scale-150 ${task.status === "Xong" ? "bg-primary" : "bg-thread"}`
              : "size-[6.5px] rounded-full border-[1.5px] border-thread transition-colors group-hover/knot:scale-150 group-hover/knot:border-primary"
          }
        />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 gap-1 p-1.5" aria-label="Chọn mục tiêu">
        {all.length > 6 && (
          <Input
            type="search"
            aria-label="Tìm mục tiêu"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mục tiêu…"
            autoComplete="off"
            className="mb-1"
          />
        )}
        {shown.length > 0 ? (
          <ul className="max-h-72 overflow-y-auto">
            {shown.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => pick(g.id)}
                  className="flex min-h-10 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted md:min-h-9"
                >
                  <span className="min-w-0 flex-1 break-words">{g.title}</span>
                  <span className="shrink-0 text-xs text-ink-3">{g.period}</span>
                  {g.id === goal?.id && <CheckIcon aria-label="đang nối" className="size-4 shrink-0 text-primary" />}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">
            {all.length ? "Không có mục tiêu nào khớp." : "Chưa có mục tiêu nào đang mở."}{" "}
            {!all.length && (
              <Link href="/goals?level=week" className="font-medium text-primary underline-offset-4 hover:underline">
                Đặt mục tiêu tuần
              </Link>
            )}
          </p>
        )}
        {goal && (
          <button
            type="button"
            onClick={() => pick(null)}
            className="flex min-h-10 w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-surface-muted md:min-h-9"
          >
            Bỏ nối
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
