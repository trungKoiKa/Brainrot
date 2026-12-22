"use client";

// Dòng việc dùng chung cho Hôm nay, Việc, Mục tiêu (DESIGN.md → Dòng việc): ô tích, tên (bấm mở ngăn chi tiết), hạn ở cột phải.
// Mọi thứ khác (đổi ngày, mục tiêu, dự án, xoá) nằm trong ngăn, để danh sách chỉ là danh sách.

import type { ReactNode } from "react";
import { RepeatIcon } from "lucide-react";
import { ItemLink } from "@/components/links/item-link";
import { Checkbox } from "@/components/ui/checkbox";
import { daysBetween, formatDay } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import { sayRepeat } from "@/lib/repeat";
import type { Task } from "@/lib/types";

export const taskName = (t: Pick<Task, "title">) => t.title || "(Chưa đặt tên)";

export function TaskRow({
  task,
  today,
  onToggle,
  big = false,
  note,
  right,
  className = "",
}: {
  task: Task;
  today: string;
  onToggle: (t: Task) => void;
  /** Việc quan trọng hôm nay: chữ lớn hơn */
  big?: boolean;
  /** Dòng nhỏ dưới tên; chỉ dùng cho việc quan trọng (tên mục tiêu) */
  note?: string;
  /** Thay cho hạn ở cột phải (nút "Làm hôm nay"…) */
  right?: ReactNode;
  className?: string;
}) {
  const done = task.status === "Xong";
  const name = taskName(task);
  return (
    <li data-task-id={task.id} className={`flex flex-wrap items-center border-b border-line ${big ? "min-h-16.5" : "min-h-12.5"} ${className}`}>
      <Checkbox
        checked={done}
        onCheckedChange={() => onToggle(task)}
        aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${name}`}
        className={big ? "mr-4 size-7 [&_svg]:size-5" : "mr-5"}
      />
      <ItemLink to={itemRef("task", task.id)} title={name} className={`flex min-w-[min(9rem,45vw)] flex-1 flex-col justify-center self-stretch no-underline! hover:text-primary ${big ? "py-3" : "py-[0.6875rem]"}`}>
        <span className={`break-words ${big ? "text-xl leading-tight font-semibold tracking-[-0.01em] md:text-[1.4375rem]" : ""} ${done ? "text-muted-foreground line-through decoration-2" : ""}`}>
          {name}
          {task.repeat && !done && (
            <>
              <RepeatIcon aria-hidden="true" strokeWidth={2.4} className="ml-2 inline size-4 align-[-0.125em] text-muted-foreground" />
              <span className="sr-only">, lặp lại {sayRepeat(task.repeat)}</span>
            </>
          )}
        </span>
        {(note || task.unsent) && <span className="mt-0.5 block text-[0.9375rem] text-muted-foreground">{[note, task.unsent && "chờ có mạng để gửi"].filter(Boolean).join(", ")}</span>}
      </ItemLink>
      {right ?? <DueText task={task} today={today} />}
    </li>
  );
}

/** Hạn chót: "trễ 2 ngày" đỏ, "hạn hôm nay" đậm, "hạn 27/12" nhạt. Không có hạn hoặc đã xong thì không hiện gì. */
export function DueText({ task, today }: { task: Task; today: string }) {
  if (!task.deadline || task.status === "Xong") return null;
  const left = daysBetween(today, task.deadline);
  const tone = left < 0 ? "font-semibold text-danger" : left === 0 ? "font-semibold" : "text-muted-foreground";
  return <span className={`ml-auto shrink-0 pl-3 text-[0.9375rem] whitespace-nowrap md:pl-5 ${tone}`}>{left < 0 ? `trễ ${-left} ngày` : left === 0 ? "hạn hôm nay" : `hạn ${formatDay(task.deadline, true)}`}</span>;
}
