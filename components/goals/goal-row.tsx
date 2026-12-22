"use client";

// Một mục tiêu (SPEC.md mục 5.4): tiến độ là con số ở lề, tên lớn bên phải, rồi mục tiêu nhỏ hơn, việc, và dòng thêm việc.
// Sửa, xoá, chia nhỏ nằm sau chữ "Sửa".

import { useState } from "react";
import { CheckIcon } from "lucide-react";
import { ItemLink } from "@/components/links/item-link";
import { MarginSection } from "@/components/margin-section";
import { TaskRow } from "@/components/tasks/task-row";
import { Checkbox } from "@/components/ui/checkbox";
import { focusSoon } from "@/lib/focus";
import { isGoalDone } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { AddChild, AddTask, EditGoal } from "./goal-forms";
import { goalMark } from "./goal-mark";
import type { ChildGoal, Down, GoalActions, GoalItem, Named, Up } from "./goal-panel";

const struck = "text-muted-foreground line-through decoration-2";

/**
 * Điện thoại: con số đứng cạnh tên (cột 62px), danh sách bên dưới rộng hết màn. MarginSection xếp chồng ở cỡ này nên khối
 * nội dung được "tháo" ra (contents) để từng phần tự đứng vào lưới.
 */
const layout = "scroll-mt-4 max-md:grid-cols-[3.875rem_minmax(0,1fr)] max-md:gap-x-3.5 max-md:[&>div]:contents max-md:[&>h2]:block max-md:[&>h2]:pt-1 md:mt-2.5";

export function GoalRow({
  item: { goal, tasks, children },
  today,
  habits,
  openTasks,
  up,
  down,
  actions,
}: {
  item: GoalItem;
  today: string;
  habits: { id: string; name: string }[];
  openTasks: Named[];
  up: Up | null;
  down: Down | null;
  actions: GoalActions;
}) {
  const [editing, setEditing] = useState(false);
  const [splitting, setSplitting] = useState(false);
  /** Đóng ô nhập thì con trỏ bàn phím về lại chữ "Sửa" */
  const backToEdit = () => focusSoon(`[data-edit-goal="${goal.id}"]`);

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
      label={byHand ? undefined : `${goal.title}, ${mark?.text ?? ""}`}
      note={mark?.note && <span className="text-sm md:text-base">{mark.note}</span>}
      mark={
        byHand ? (
          <Checkbox
            checked={goal.done}
            onCheckedChange={() => actions.setDone(goal, !goal.done)}
            aria-label={`${goal.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${goal.title}`}
            className="size-8 [&_svg]:size-6! md:size-11 md:[&_svg]:size-8!"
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
      <div className="min-w-0 md:pt-2">
        {editing ? (
          <EditGoal
            goal={goal}
            habits={habits}
            up={up}
            down={down}
            onClose={() => {
              setEditing(false);
              backToEdit();
            }}
            onSave={(to) => actions.edit(goal, to)}
            onDone={goal.done || !done ? () => actions.setDone(goal, !goal.done) : undefined}
            onSplit={() => {
              setEditing(false);
              setSplitting(true);
            }}
            onRemove={() => actions.remove(goal)}
          />
        ) : (
          <>
            <div className="flex items-start gap-3">
              <ItemLink to={itemRef("goal", goal.id)} className="-my-1 min-w-0 flex-1 py-1 text-[1.3125rem] leading-tight font-semibold tracking-tight break-words no-underline! hover:text-primary md:text-[1.5625rem]">
                <span className={done ? struck : ""}>{goal.title}</span>
              </ItemLink>
              <button type="button" data-edit-goal={goal.id} onClick={() => setEditing(true)} aria-label={`Sửa mục tiêu: ${goal.title}`} className="-my-2 -mr-3 flex h-11 shrink-0 items-center rounded-sm px-3 text-[0.9375rem] text-muted-foreground hover:bg-accent-soft hover:text-foreground">
                Sửa
              </button>
            </div>
            {parent && (
              <p className="mt-1 mb-1.5 text-[0.9375rem] text-muted-foreground md:text-base">
                <ItemLink to={itemRef("goal", parent.id)} className="-my-2.5 inline-block max-w-full py-2.5 break-words">
                  {parent.period}: {parent.title}
                </ItemLink>
              </p>
            )}
          </>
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
        {splitting && down && <AddChild goal={goal} down={down} onClose={() => {
              setSplitting(false);
              backToEdit();
            }} />}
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
