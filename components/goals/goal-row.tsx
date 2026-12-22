"use client";

// Một mục tiêu (SPEC.md mục 5.4): tiến độ là con số ở lề, tên lớn bên phải, rồi mục tiêu nhỏ hơn, việc, và dòng thêm việc.
// Sửa, xoá, chia nhỏ ở ngăn chi tiết: bấm tên.

import { CheckIcon } from "lucide-react";
import { ItemLink } from "@/components/links/item-link";
import { MarginSection } from "@/components/margin-section";
import { TaskRow } from "@/components/tasks/task-row";
import { Checkbox } from "@/components/ui/checkbox";
import { goalMark } from "@/lib/goal-mark";
import { isGoalDone } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { AddTask } from "./goal-forms";
import type { ChildGoal, GoalActions, GoalItem, Named, Up } from "./goal-panel";

const struck = "text-muted-foreground line-through decoration-2";

/**
 * Điện thoại: con số đứng cạnh tên (cột 62px), danh sách bên dưới rộng hết màn. MarginSection xếp chồng ở cỡ này nên khối
 * nội dung được "tháo" ra (contents) để từng phần tự đứng vào lưới.
 */
const layout = "scroll-mt-4 max-md:grid-cols-[3.875rem_minmax(0,1fr)] max-md:gap-x-3.5 max-md:[&>:last-child]:contents max-md:[&>:first-child]:block max-md:[&>:first-child]:pt-3 md:mt-2.5";

export function GoalRow({
  item: { goal, tasks, children },
  today,
  openTasks,
  up,
  actions,
}: {
  item: GoalItem;
  today: string;
  openTasks: Named[];
  up: Up | null;
  actions: GoalActions;
}) {
  const mark = goalMark(goal, [...children, ...tasks.map((t) => ({ done: t.status === "Xong" }))]);
  const parent = up?.options.find((p) => p.id === goal.parentId);
  const done = isGoalDone(goal);
  /** Chưa có gì để đếm thì tự tay đánh dấu xong, ngay ở chỗ con số */
  const byHand = tasks.length === 0 && children.length === 0 && !goal.habitId;
  const word = mark?.big === "Xong";

  return (
    <MarginSection
      tone="ink"
      className={layout}
      heading={false}
      label={byHand ? undefined : mark?.text}
      note={mark?.note && <span className="text-sm md:text-base">{mark.note}</span>}
      mark={
        byHand ? (
          <Checkbox
            checked={goal.done}
            onCheckedChange={() => actions.setDone(goal, !goal.done)}
            aria-label={`${goal.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${goal.title}`}
            className="size-7 [&_svg]:size-5!"
          />
        ) : (
          mark && (
            <span className={`block whitespace-nowrap ${word ? "display text-[1.625rem] md:text-[2.5rem]" : "text-[2.375rem] md:text-[3.625rem]"}`}>
              {mark.big}
              <Unit>{mark.small}</Unit>
            </span>
          )
        )
      }
    >
      <div className="min-w-0 md:pt-0.5">
        <h2 className={`text-[1.3125rem] leading-tight font-semibold tracking-[-0.01em] md:text-[1.5625rem] ${parent ? "" : "mb-1"}`}>
          <ItemLink to={itemRef("goal", goal.id)} className="flex min-h-11 items-center no-underline! hover:text-primary">
            <span className={`min-w-0 break-words ${done ? struck : ""}`}>{goal.title}</span>
          </ItemLink>
        </h2>
        {parent && (
          <ItemLink to={itemRef("goal", parent.id)} className="flex min-h-11 items-center text-[0.9375rem] text-muted-foreground md:text-base">
            <span className="min-w-0 break-words">
              {parent.period}: {parent.title}
            </span>
          </ItemLink>
        )}
      </div>

      <div role="group" aria-label={goal.title} className="min-w-0 max-md:col-span-full">
        {(children.length > 0 || tasks.length > 0) && (
          <ul>
            {children.map((c) => (
              <ChildRow key={c.id} goal={c} />
            ))}
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} onToggle={actions.toggleTask} />
            ))}
          </ul>
        )}
        {!goal.habitId && !goal.done && <AddTask openTasks={openTasks} onNew={(title) => actions.newTask(goal, title)} onPick={(t) => actions.pickTask(goal, t)} />}
      </div>
    </MarginSection>
  );
}

/** Phần nhỏ đi sau con số: "/5", "%" */
const Unit = ({ children }: { children: string }) => (children ? <span className="ml-[0.12em] font-sans text-[0.4em] font-semibold tracking-normal">{children}</span> : null);

/** Mục tiêu nhỏ hơn: con số tiến độ đứng ở cột ô tích, kỳ ở cột phải. */
function ChildRow({ goal }: { goal: ChildGoal }) {
  const { mark } = goal;
  return (
    <li className="flex min-h-12.5 items-center border-b border-line">
      <span className="num w-11 shrink-0 text-[1.1875rem] whitespace-nowrap text-primary">
        <span className="sr-only">{mark?.text ?? "chưa có việc nào"}</span>
        <span aria-hidden="true">
          {mark?.big === "Xong" ? (
            <CheckIcon className="size-6" strokeWidth={3.2} />
          ) : (
            <>
              {mark?.big ?? "0"}
              {mark?.small && <span className="ml-px font-sans text-[0.9375rem] font-semibold tracking-normal">{mark.small}</span>}
            </>
          )}
        </span>
      </span>
      <ItemLink to={itemRef("goal", goal.id)} className="min-w-0 flex-1 self-stretch py-[0.6875rem] no-underline! hover:text-primary">
        <span className={`break-words ${goal.done ? struck : ""}`}>{goal.title}</span>
      </ItemLink>
      <span className="ml-3 shrink-0 text-[0.9375rem] whitespace-nowrap text-muted-foreground md:ml-5">{goal.period}</span>
    </li>
  );
}
