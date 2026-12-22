"use client";

// Dòng việc dùng chung cho Today và Tasks (DESIGN.md): ô tích, tên (mở ngăn chi tiết), một nhãn bên phải, nút thắt nối
// mục tiêu. Khi không có cột mục tiêu bên cạnh, nét móc từ ô tích dẫn xuống tên mục tiêu.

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
 * Ô tích xong. Có `onReopen` → việc đã xong bỏ tích được (về Chưa làm, SPEC.md mục 5.2); không có → việc đã xong khoá ô.
 */
export function TaskCheckbox({ task, onComplete, onReopen }: { task: Task; onComplete?: (t: Task) => void; onReopen?: (t: Task) => void }) {
  const done = task.status === "Xong";
  const locked = done ? !onReopen : !onComplete;
  return (
    <span className="flex h-5 shrink-0 items-center">
      <Checkbox
        checked={done}
        disabled={locked}
        onCheckedChange={() => (done ? onReopen?.(task) : onComplete?.(task))}
        aria-label={done ? (onReopen ? `Bỏ đánh dấu xong: ${task.title}` : `${task.title} đã xong`) : `Đánh dấu xong: ${task.title}`}
      />
    </span>
  );
}

/** Nét móc: từ dưới ô tích xuống giữa dòng phụ rồi rẽ sang nút thắt 6px (khung cha: tên + dòng mục tiêu). */
function Hook({ done }: { done: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute top-[23px] bottom-[8px] left-[-22px] w-[13px] rounded-bl-[7px] border-b-[1.5px] border-l-[1.5px] ${done ? "border-primary" : "border-thread"}`}
      />
      <span aria-hidden="true" className={`absolute bottom-[6px] left-[-10px] size-1.5 rounded-full ${done ? "bg-primary" : "bg-thread"}`} />
    </>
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
  threaded = false,
  showNote = false,
  onHover,
}: {
  task: Task;
  /** Mục tiêu đang nối (đã tìm sẵn); null = chưa nối */
  goal: RowGoal | null;
  goals: RowGoal[];
  onToggle: (t: Task) => void;
  onLink: (t: Task, goalId: string | null) => void;
  /** Nhãn bên phải tên */
  meta?: ReactNode;
  /** Nút phụ (sao, sửa, xoá) */
  actions?: ReactNode;
  /** true: từ 1280px mục tiêu ở cột bên cạnh, nối bằng sợi chỉ → ẩn nét móc */
  threaded?: boolean;
  showNote?: boolean;
  onHover?: (id: string | null) => void;
}) {
  const done = task.status === "Xong";
  const name = taskName(task);
  return (
    <li
      data-task-id={task.id}
      onPointerEnter={onHover && (() => onHover(task.id))}
      onPointerLeave={onHover && (() => onHover(null))}
      onFocus={onHover && (() => onHover(task.id))}
      onBlur={onHover && (() => onHover(null))}
      className={`group/row row-sep flex min-h-12 items-start gap-3 not-first:before:left-[30px]! ${threaded ? "xl:h-12" : ""}`}
    >
      <span className="flex h-12 w-[18px] shrink-0 items-center">
        <Checkbox
          checked={done}
          onCheckedChange={() => onToggle(task)}
          aria-label={done ? `Bỏ đánh dấu xong: ${name}` : `Đánh dấu xong: ${name}`}
          className="size-[18px]"
        />
      </span>
      <div className={`min-w-0 flex-1 py-3 ${threaded ? "xl:truncate" : ""}`}>
        <div className={`relative ${threaded ? "xl:truncate" : ""}`}>
          <ItemLink
            to={itemRef("task", task.id)}
            title={name}
            className={`text-[15px] leading-6 break-words transition-colors ${done ? "text-ink-3" : ""}`}
          >
            {name}
          </ItemLink>
          {goal && (
            <p className={`mt-0.5 flex min-w-0 text-[12.5px] leading-[18px] text-muted-foreground ${threaded ? "xl:hidden" : ""}`}>
              <Hook done={done} />
              <ItemLink to={itemRef("goal", goal.id)} title={goal.title} className="truncate">
                {goal.title}
              </ItemLink>
              {!goal.current && <span className="shrink-0 text-ink-3">, {goal.period.toLowerCase()}</span>}
            </p>
          )}
        </div>
        {showNote && task.note && (
          <p className="mt-0.5 line-clamp-1 text-[12.5px] leading-[18px] text-ink-3">
            <MentionText text={task.note} />
          </p>
        )}
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] leading-[18px] empty:hidden md:hidden">{meta}</div>}
      </div>
      {meta && <div className="hidden h-12 shrink-0 items-center gap-3 text-[12.5px] md:flex">{meta}</div>}
      <div className="flex h-12 shrink-0 items-center gap-1">
        {actions}
        {/* Đã nối và không có cột mục tiêu bên cạnh: nét móc đã nói đủ, nút thắt chỉ hiện khi rê / focus (chỗ vẫn giữ để nhãn thẳng hàng). Điện thoại: đổi mục tiêu trong ngăn chi tiết */}
        <GoalKnot
          task={task}
          goal={goal}
          goals={goals}
          onLink={(id) => onLink(task, id)}
          className={`${threaded ? "xl:-mr-2" : ""} ${
            goal
              ? `max-md:hidden transition-opacity opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100 ${threaded ? "xl:opacity-100" : ""}`
              : ""
          }`}
        />
      </div>
    </li>
  );
}

/** Nhãn chữ thường của dòng việc: đỏ khi quá hạn / hạn hôm nay, vàng khi trễ lịch, còn lại mờ. */
export function RowLabel({ tone = "muted", children }: { tone?: "danger" | "warning" | "muted"; children: ReactNode }) {
  const color = tone === "danger" ? "text-danger font-medium" : tone === "warning" ? "text-warning font-medium" : "text-ink-3";
  return <span className={`whitespace-nowrap tabular-nums ${color}`}>{children}</span>;
}

/** Nhãn hạn: "quá hạn 2 ngày", "hạn hôm nay", "hạn 27/12"; không có hạn → null. */
export function deadlineText(task: Task, today: string): { text: string; urgent: boolean } | null {
  if (!task.deadline || task.status === "Xong") return null;
  const left = daysBetween(today, task.deadline);
  if (left < 0) return { text: `quá hạn ${-left} ngày`, urgent: true };
  if (left === 0) return { text: "hạn hôm nay", urgent: true };
  return { text: `hạn ${formatDay(task.deadline, true)}`, urgent: false };
}
