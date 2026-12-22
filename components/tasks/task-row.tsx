"use client";

// Dòng việc dùng chung cho Hôm nay và Việc (DESIGN.md → Dòng danh sách): vòng tròn tích, tên (mở ngăn chi tiết),
// một dòng phụ gồm nhãn hạn và mục tiêu mà việc này giúp.

import type { ReactNode } from "react";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { Checkbox } from "@/components/ui/checkbox";
import { daysBetween, formatDay } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import type { Task } from "@/lib/types";
import { GoalKnot } from "./goal-knot";
import type { RowGoal } from "./row-goal";

export const taskName = (t: Pick<Task, "title">) => t.title || "(Chưa đặt tên)";

/**
 * Vòng tròn tích xong, vùng chạm 48×44. Có `onReopen` → việc đã xong bỏ tích được (về Chưa làm, SPEC.md mục 5.2);
 * không có → việc đã xong khoá ô.
 */
export function TaskCheckbox({ task, onComplete, onReopen }: { task: Task; onComplete?: (t: Task) => void; onReopen?: (t: Task) => void }) {
  const done = task.status === "Xong";
  const name = taskName(task);
  const locked = done ? !onReopen : !onComplete;
  return (
    <Checkbox
      checked={done}
      disabled={locked}
      onCheckedChange={() => (done ? onReopen?.(task) : onComplete?.(task))}
      aria-label={done ? (onReopen ? `Bỏ đánh dấu xong: ${name}` : `${name} đã xong`) : `Đánh dấu xong: ${name}`}
      className="after:-inset-y-2.5"
    />
  );
}

export function TaskRow({
  task,
  goal,
  goals,
  onToggle,
  onLink,
  meta,
  actions,
  showNote = false,
}: {
  task: Task;
  /** Mục tiêu đang gắn (đã tìm sẵn); null = chưa gắn */
  goal: RowGoal | null;
  goals: RowGoal[];
  onToggle: (t: Task) => void;
  onLink: (t: Task, goalId: string | null) => void;
  /** Nhãn đứng đầu dòng phụ (`RowLabel`): trễ, hạn chót… Tối đa một ý, vì mục tiêu đã là ý thứ hai */
  meta?: ReactNode;
  /** Nút bên phải (sao, sửa, xoá) */
  actions?: ReactNode;
  showNote?: boolean;
}) {
  const done = task.status === "Xong";
  const name = taskName(task);
  return (
    <li data-task-id={task.id} className="group/row -mx-2 flex min-h-14 items-start gap-3 rounded-lg px-2 transition-colors hover:bg-surface-muted">
      <span className="flex h-14 shrink-0 items-center">
        <TaskCheckbox task={task} onComplete={onToggle} onReopen={onToggle} />
      </span>
      <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2">
        <div className="text-base leading-6 break-words">
          <ItemLink to={itemRef("task", task.id)} title={name} className={`block transition-colors ${done ? "text-muted-foreground" : ""}`}>
            {name}
          </ItemLink>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground empty:hidden max-md:min-h-8">
          {meta}
          {(goal || !done) && <GoalKnot task={task} goal={goal} goals={goals} onLink={(id) => onLink(task, id)} />}
        </div>
        {showNote && task.note && (
          <p className="line-clamp-1 text-[0.8125rem] leading-5 text-muted-foreground">
            <MentionText text={task.note} />
          </p>
        )}
      </div>
      {actions && <div className="flex h-14 shrink-0 items-center gap-1">{actions}</div>}
    </li>
  );
}

/** Nhãn ở dòng phụ: đỏ khi trễ hoặc hạn hôm nay, còn lại chữ dịu. ("warning" cũ cũng là đỏ: không dùng chữ vàng.) */
export function RowLabel({ tone = "muted", children }: { tone?: "danger" | "warning" | "muted"; children: ReactNode }) {
  return <span className={`whitespace-nowrap tabular-nums ${tone === "muted" ? "" : "font-medium text-danger"}`}>{children}</span>;
}

/** Nhãn hạn chót: "quá hạn 2 ngày", "hạn hôm nay", "hạn 27/12"; không có hạn → null. */
export function deadlineText(task: Task, today: string): { text: string; urgent: boolean } | null {
  if (!task.deadline || task.status === "Xong") return null;
  const left = daysBetween(today, task.deadline);
  if (left < 0) return { text: `quá hạn ${-left} ngày`, urgent: true };
  if (left === 0) return { text: "hạn hôm nay", urgent: true };
  return { text: `hạn ${formatDay(task.deadline, true)}`, urgent: false };
}
