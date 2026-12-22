"use client";

// Một mục tiêu (SPEC.md mục 5.3): trăng + tên + "Để tới…", bên dưới là việc và mục tiêu nhỏ hơn. Cột trái rộng 40px cho
// cả trăng lẫn vòng tròn tích, nên mọi tên thẳng một hàng.

import { useState } from "react";
import { ArrowUpIcon, CheckIcon, EllipsisIcon, PencilIcon, PlusIcon, RepeatIcon, SplitIcon, Trash2Icon } from "lucide-react";
import { ItemLink } from "@/components/links/item-link";
import { Moon } from "@/components/moon";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { goalProgress, goalProgressText, isGoalDone, MAX_GOAL_TITLE } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { plannedNote } from "@/lib/week-days";
import { AddTask, LinkHabit, ParentSelect, SplitForm } from "./goal-forms";
import type { Down, GoalActions, GoalItem, LinkedTask, Up } from "./goal-panel";

const slot = "flex w-10 shrink-0 justify-center";
const line = "flex min-h-11 items-center gap-3 rounded-lg transition-colors hover:bg-surface-muted";
const menuItem = "min-h-10 gap-2.5 px-2.5 text-[0.9375rem] max-md:min-h-11";

type Panel = "task" | "title" | "habit" | "parent" | "split";

export function GoalRow({
  item: { goal, tasks, children },
  today,
  future,
  habits,
  openTasks,
  up,
  down,
  actions,
}: {
  item: GoalItem;
  today: string;
  future: boolean;
  habits: { id: string; name: string }[];
  openTasks: { id: string; title: string }[];
  up: Up | null;
  down: Down | null;
  actions: GoalActions;
}) {
  /** Mỗi lúc chỉ mở một form của dòng này */
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState(goal.title);
  const close = () => setPanel(null);

  const value = goalProgress(goal, tasks, children);
  const text = goalProgressText(goal, tasks, children, `mục tiêu ${down?.word ?? ""}`);
  const parent = up?.options.find((p) => p.id === goal.parentId);
  const done = isGoalDone(goal);
  const canAttachParent = up !== null && up.options.length > 0;
  /** Chưa gắn gì thì trăng không tự đầy được → nút "Đánh dấu xong" ra ngoài; còn lại nằm trong ⋯ */
  const bare = tasks.length === 0 && children.length === 0 && !goal.habitId;

  function saveTitle() {
    close();
    const title = draft.trim();
    if (title && title !== goal.title) actions.rename(goal, title);
  }

  return (
    <li id={`goal-${goal.id}`} className="scroll-mt-20">
      <div className="flex min-h-14 items-center gap-3">
        <Moon value={value} size={40} future={future && value === 0} />
        <div className="min-w-0 flex-1">
          {panel === "title" ? (
            <Input
              autoFocus
              aria-label="Tên mục tiêu"
              value={draft}
              maxLength={MAX_GOAL_TITLE}
              autoComplete="off"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") saveTitle();
                if (e.key === "Escape") {
                  setDraft(goal.title);
                  close();
                }
              }}
            />
          ) : (
            <>
              <div className="text-base leading-6 font-semibold break-words">
                <ItemLink to={itemRef("goal", goal.id)} className="block">{goal.title}</ItemLink>
              </div>
              {(text || parent) && (
                <p className="flex flex-wrap gap-x-3 text-[0.8125rem] leading-5 text-muted-foreground">
                  {text && <span className="tabular-nums">{text}</span>}
                  {parent && (
                    <span className="min-w-0 break-words">
                      Để tới: <ItemLink to={itemRef("goal", parent.id)}>{parent.title}</ItemLink>
                    </span>
                  )}
                </p>
              )}
            </>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10 text-muted-foreground max-md:size-11" aria-label={`Tuỳ chọn: ${goal.title}`} />}>
            <EllipsisIcon aria-hidden="true" className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem
              className={menuItem}
              onClick={() => {
                setDraft(goal.title);
                setPanel("title");
              }}
            >
              <PencilIcon aria-hidden="true" /> Đổi tên
            </DropdownMenuItem>
            {(goal.done || !done) && (
              <DropdownMenuItem className={menuItem} onClick={() => actions.setDone(goal, !goal.done)}>
                <CheckIcon aria-hidden="true" /> {goal.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}
              </DropdownMenuItem>
            )}
            {canAttachParent && (
              <DropdownMenuItem className={menuItem} onClick={() => setPanel("parent")}>
                <ArrowUpIcon aria-hidden="true" /> Để tới mục tiêu {up.word} nào?
              </DropdownMenuItem>
            )}
            {down && (
              <DropdownMenuItem className={menuItem} onClick={() => setPanel("split")}>
                <SplitIcon aria-hidden="true" /> Chia thành mục tiêu {down.word}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className={menuItem} onClick={() => setPanel("habit")}>
              <RepeatIcon aria-hidden="true" /> {goal.habitId ? "Đổi thói quen" : "Gắn thói quen"}
            </DropdownMenuItem>
            <DropdownMenuItem className={menuItem} variant="destructive" onClick={() => actions.remove(goal)}>
              <Trash2Icon aria-hidden="true" /> Xoá
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {children.length > 0 && (
        <ul aria-label={`Mục tiêu nhỏ hơn của: ${goal.title}`}>
          {children.map((c) => (
            <li key={c.id} className={line}>
              <span className={slot}>
                <Moon value={c.value} size={24} label={c.done ? "Đã xong" : `Xong ${Math.round(c.value * 100)}%`} />
              </span>
              <span className={`min-w-0 flex-1 py-2 text-[0.9375rem] break-words ${c.done ? "text-muted-foreground" : ""}`}>
                <ItemLink to={itemRef("goal", c.id)} className="block">{c.title}</ItemLink>
              </span>
              <span className="shrink-0 pr-3 text-[0.8125rem] text-muted-foreground tabular-nums">{c.period}</span>
            </li>
          ))}
        </ul>
      )}
      {tasks.length > 0 && (
        <ul aria-label={`Việc của mục tiêu: ${goal.title}`}>
          {tasks.map((t) => (
            <TaskLine key={t.id} task={t} today={today} onToggle={() => actions.toggleTask(t)} />
          ))}
        </ul>
      )}

      <div className="pl-13">
        {panel === "task" ? (
          <AddTask goalTitle={goal.title} openTasks={openTasks} onNew={(title) => actions.newTask(goal, title)} onPick={(t) => actions.pickTask(goal, t)} onClose={close} />
        ) : panel === "habit" ? (
          <LinkHabit goal={goal} habits={habits} onSave={(h, t) => actions.setHabit(goal, h, t)} onClose={close} />
        ) : panel === "split" && down ? (
          <SplitForm goal={goal} down={down} onClose={close} onError={actions.setError} />
        ) : panel === "parent" && up ? (
          <div className="flex flex-wrap items-center gap-2 py-1 text-[0.9375rem]">
            <span className="text-muted-foreground">Để tới</span>
            <ParentSelect
              up={up}
              value={parent?.id ?? ""}
              onChange={(v) => {
                close();
                actions.setParent(goal, v || null);
              }}
            />
            <Button variant="ghost" onClick={close}>
              Đóng
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-x-5">
            <Button variant="link" className="px-0" onClick={() => setPanel("task")} aria-label={`Thêm việc cho: ${goal.title}`}>
              <PlusIcon aria-hidden="true" /> Thêm việc
            </Button>
            {bare && !done && (
              <Button variant="link" className="px-0" onClick={() => actions.setDone(goal, true)} aria-label={`Đánh dấu xong: ${goal.title}`}>
                <CheckIcon aria-hidden="true" /> Đánh dấu xong
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function TaskLine({ task, today, onToggle }: { task: LinkedTask; today: string; onToggle: () => void }) {
  const name = task.title || "(Chưa đặt tên)";
  const note = !task.done && task.plannedOn ? plannedNote(task.plannedOn, today) : null;
  return (
    <li className={line}>
      <span className={slot}>
        <Checkbox checked={task.done} onCheckedChange={onToggle} aria-label={`${task.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${name}`} />
      </span>
      <span className={`min-w-0 flex-1 py-2 text-[0.9375rem] break-words ${task.done ? "text-muted-foreground" : ""}`}>
        <ItemLink to={itemRef("task", task.id)} className="block">{name}</ItemLink>
      </span>
      {note && <span className={`shrink-0 pr-3 text-[0.8125rem] tabular-nums ${note.urgent ? "font-medium text-danger" : "text-muted-foreground"}`}>{note.text}</span>}
    </li>
  );
}
