"use client";

// Nội dung ngăn chi tiết theo loại mục (SPEC.md mục 13.1). Một cách trình bày cho mọi loại: chuỗi cha nối bằng sợi chỉ,
// tên, vài dòng thông tin, chữ, rồi các mục nối trực tiếp.

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUpRightIcon, ExternalLinkIcon, PencilIcon, Trash2Icon, UnlinkIcon } from "lucide-react";
import { linkTaskAction, setGoalParentAction, updateGoalAction } from "@/app/actions/goals";
import { completeTask, createTaskAction, deleteTaskAction, reopenTaskAction, restoreTaskAction } from "@/app/actions/tasks";
import { ErrorNotice } from "@/components/error-notice";
import { EditNoteForm } from "@/components/knowledge/note-forms";
import { NativeSelect } from "@/components/native-select";
import { EditTaskForm } from "@/components/tasks/task-forms";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { undoToast } from "@/components/undo-toast";
import { workdayVN } from "@/lib/date";
import { PARENT_LEVEL, isGoalDone } from "@/lib/goals";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem } from "@/lib/links/open";
import { KIND_LABEL, parseRef, type LinkRow } from "@/lib/links/types";
import { LEVEL_LABEL } from "@/lib/period";
import type { Task } from "@/lib/types";
import { HabitStrip } from "./habit-strip";
import { DayLogForm, DoneTaskForm, RenameGoalForm } from "./item-forms";
import { ItemLink } from "./item-link";
import { KindIcon } from "./kind-icon";
import { LinkPicker } from "./link-picker";
import { MentionText } from "./mention-text";

type Result = { ok: true } | { ok: false; error: string };

/** Hoàn tác xoá việc. Lúc này ngăn đã đóng nên lỗi báo bằng toast. */
async function restoreTask({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, note, createdTime, goalIds }: Task) {
  const res = await restoreTaskAction({ id, title, project, status, priority, deadline, plannedOn, doneOn, topOn, note, createdTime, goalIds });
  if (!res.ok) toast.error(`Chưa hoàn tác được việc “${title}”. ${res.error}`);
}

export function ItemView({
  detail,
  editing,
  onEdit,
  onDirty,
  onDone,
  reload,
}: {
  detail: ItemDetail;
  editing: boolean;
  onEdit: () => void;
  /** Người dùng đã gõ gì đó vào form */
  onDirty: () => void;
  onDone: () => void;
  reload: () => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  /** Trạng thái xong đang chờ server, theo địa chỉ mục */
  const [checked, setChecked] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (s, [ref, on]) => ({ ...s, [ref]: on }));

  // Transition chờ cả lần đọc lại → dấu tích lạc quan không nháy về trạng thái cũ
  const run = (call: () => Promise<Result>, after?: () => void, optimistic?: [string, boolean]) =>
    start(async () => {
      if (optimistic) setChecked(optimistic);
      setError(null);
      const res = await call();
      if (!res.ok) return setError(res.error);
      after?.();
      await reload();
    });

  const { task, goal, note, habit, day } = detail;

  function toggleTask(ref: string, id: string, title: string, done: boolean, wasDoing = false) {
    const back = () => reopenTaskAction(id, wasDoing ? "Đang làm" : "Chưa làm");
    if (done) run(back, undefined, [ref, false]);
    else run(() => completeTask(id), () => undoToast(`Đã xong “${title}”.`, () => run(back, undefined, [ref, false])), [ref, true]);
  }

  const removeTask = (t: Task) =>
    start(async () => {
      setError(null);
      const res = await deleteTaskAction(t.id);
      if (!res.ok) return setError(`Chưa xoá được việc này. ${res.error}`);
      closeItem();
      undoToast(`Đã xoá “${t.title}”.`, () => void restoreTask(t));
    });

  const setTaskGoal = (taskId: string, goalId: string | null, before: string | null, message: string) =>
    run(
      () => linkTaskAction(taskId, goalId),
      () => undoToast(message, () => run(() => linkTaskAction(taskId, before))),
    );

  const done = checked[detail.ref] ?? (task ? task.status === "Xong" : goal ? isGoalDone(goal) : false);
  const canEdit = Boolean(task || note || goal || (day && day <= workdayVN()));
  const tickable = task || goal;

  return (
    <article className="flex flex-col gap-6 text-sm" aria-busy={pending}>
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}

      <header className="flex flex-col">
        <p className="mb-3 flex min-h-6 items-center gap-1.5 pr-10 text-[0.8125rem] text-ink-3">
          <KindIcon kind={detail.kind} />
          <span aria-hidden="true">{KIND_LABEL[detail.kind]}</span>
        </p>
        <Chain rows={detail.chain} />
        <div className="flex items-start gap-3">
          {tickable && (
            <Checkbox
              checked={done}
              disabled={pending}
              aria-label={`${done ? "Bỏ xong" : "Đánh dấu xong"}: ${detail.title}`}
              onCheckedChange={() => {
                if (task) toggleTask(detail.ref, task.id, detail.title, done, task.status === "Đang làm");
                else if (goal) {
                  const next = !goal.done;
                  run(
                    () => updateGoalAction(goal.id, { done: next }),
                    () => undoToast(next ? `Đã xong “${detail.title}”.` : `Đã bỏ xong “${detail.title}”.`, () => run(() => updateGoalAction(goal.id, { done: !next }))),
                    [detail.ref, next],
                  );
                }
              }}
              className="mt-1.5 size-[1.125rem] shrink-0"
            />
          )}
          <h2 className={`min-w-0 flex-1 text-xl leading-7 font-bold break-words text-pretty ${done ? "text-muted-foreground" : ""}`}>{detail.title}</h2>
        </div>
        {!editing && (
          <div className="mt-3 -ml-2.5 flex flex-wrap items-center gap-1">
            {canEdit && (
              <Button variant="ghost" size="sm" className="text-muted-foreground max-md:h-10" onClick={onEdit}>
                <PencilIcon aria-hidden="true" />
                {day ? "Sửa nhật ký" : "Sửa"}
              </Button>
            )}
            <Button variant="ghost" size="sm" className="text-muted-foreground max-md:h-10" nativeButton={false} render={<Link href={detail.pageHref} />}>
              <ArrowUpRightIcon aria-hidden="true" />
              Mở trang
            </Button>
            {task && (
              <Button variant="ghost" size="sm" disabled={pending} className="text-muted-foreground hover:bg-danger-soft hover:text-danger max-md:h-10" onClick={() => removeTask(task)}>
                <Trash2Icon aria-hidden="true" />
                Xoá
              </Button>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <div onInput={onDirty}>
          {task ? (
            task.status === "Xong" ? (
              <DoneTaskForm task={task} onClose={onDone} reload={reload} />
            ) : (
              <EditTaskForm task={task} projects={detail.options.projects} goals={detail.options.goals.map((g) => ({ ...g, open: true }))} onClose={onDone} />
            )
          ) : note ? (
            <EditNoteForm note={note} fields={detail.options.fields} others={detail.options.notes} onClose={onDone} />
          ) : goal ? (
            <RenameGoalForm goal={goal} onClose={onDone} reload={reload} />
          ) : day ? (
            <DayLogForm day={day} log={detail.log ?? null} onClose={onDone} reload={reload} />
          ) : null}
        </div>
      ) : (
        <>
          {(detail.facts.length > 0 || note?.source) && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
              {detail.facts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-ink-3">{f.label}</dt>
                  <dd className={`break-words ${f.tone === "danger" ? "font-medium text-danger" : ""}`}>{f.ref ? <ItemLink to={f.ref}>{f.value}</ItemLink> : f.value}</dd>
                </div>
              ))}
              {note?.source && (
                <div className="contents">
                  <dt className="text-ink-3">Nguồn</dt>
                  <dd className="min-w-0">
                    <a href={note.source} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-sm underline underline-offset-4">
                      <span className="truncate">{note.source.replace(/^https?:\/\/(www\.)?/, "")}</span>
                      <ExternalLinkIcon aria-label="mở tab mới" className="size-3 shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          )}

          {task && detail.chain.length === 0 && (
            <LinkPicker
              label="Nối mục tiêu"
              placeholder="Tìm mục tiêu tháng, tuần…"
              empty="Chưa có mục tiêu tháng hoặc tuần nào đang mở."
              options={detail.options.goals.map((g) => ({ id: g.id, title: g.label }))}
              disabled={pending}
              onPick={(g) => setTaskGoal(task.id, g.id, null, "Đã nối việc với mục tiêu.")}
            />
          )}
          {task && detail.chain.length > 0 && (
            <button
              type="button"
              disabled={pending}
              onClick={() => setTaskGoal(task.id, null, task.goalIds[0] ?? null, "Đã bỏ nối việc khỏi mục tiêu.")}
              className="self-start rounded-sm text-[0.8125rem] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline max-md:min-h-10"
            >
              Bỏ nối khỏi mục tiêu
            </button>
          )}

          {goal && detail.options.parents.length > 0 && (
            <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-ink-3">Thuộc mục tiêu {LEVEL_LABEL[PARENT_LEVEL[goal.level] ?? "year"].toLowerCase()}</span>
              <NativeSelect
                label="Thuộc mục tiêu"
                value={goal.parentId ?? ""}
                empty="Chưa nối"
                options={detail.options.parents.map((p) => p.id)}
                labels={Object.fromEntries(detail.options.parents.map((p) => [p.id, p.title]))}
                onChange={(v) => {
                  const before = goal.parentId;
                  run(
                    () => setGoalParentAction(goal.id, v || null),
                    () => undoToast(v ? "Đã nối với mục tiêu cha." : "Đã bỏ nối mục tiêu cha.", () => run(() => setGoalParentAction(goal.id, before))),
                  );
                }}
                className="max-w-full min-w-0 flex-1"
              />
            </label>
          )}

          {habit && <HabitStrip habit={habit} done={detail.habitDays ?? []} />}

          {detail.texts.map((t) => (
            <section key={t.label}>
              <h3 className="mb-1 font-semibold">{t.label}</h3>
              <p className="leading-relaxed break-words whitespace-pre-line text-muted-foreground">
                <MentionText text={t.text} />
              </p>
            </section>
          ))}
          {day && detail.texts.length === 0 && <p className="text-muted-foreground">Ngày này chưa có nhật ký.</p>}

          {detail.sections.map((s) => (
            <section key={s.title}>
              <h3 className="mb-1 font-semibold">{s.title}</h3>
              <ul>
                {s.rows.map((r) => (
                  <Row
                    key={r.ref + (r.href ?? "")}
                    row={r}
                    done={checked[r.ref] ?? r.done ?? false}
                    disabled={pending}
                    onToggle={(id, on) => toggleTask(r.ref, id, r.title, !on)}
                    onUnlink={goal ? (id) => goal.taskIds.includes(id) && (() => setTaskGoal(id, null, goal.id, `Đã bỏ “${r.title}” khỏi mục tiêu.`)) : undefined}
                  />
                ))}
              </ul>
            </section>
          ))}

          {goal && (
            <LinkPicker
              label="Thêm việc cho mục tiêu này"
              placeholder="Tìm việc có sẵn hoặc gõ việc mới…"
              empty="Gõ tên để tạo việc mới."
              options={detail.options.tasks}
              disabled={pending}
              onPick={(t) => setTaskGoal(t.id, goal.id, null, `Đã nối “${t.title}” vào mục tiêu.`)}
              createLabel="Tạo việc"
              onCreate={(title) =>
                run(async () => {
                  const form = new FormData();
                  form.set("title", title);
                  form.set("goal", goal.id);
                  const res = await createTaskAction({}, form);
                  return res.ok ? { ok: true } : { ok: false, error: res.message ?? "Chưa thêm được việc." };
                })
              }
            />
          )}
        </>
      )}
    </article>
  );
}

/** Chuỗi cha, xa nhất ở trên, nối xuống tên mục bằng một sợi chỉ. Không có cha thì không vẽ gì. */
function Chain({ rows }: { rows: LinkRow[] }) {
  if (rows.length === 0) return null;
  return (
    <ol aria-label="Thuộc về, từ gần tới xa" className="flex flex-col-reverse">
      {rows.map((r) => (
        <li key={r.ref} className="relative flex items-baseline gap-3 pb-2.5">
          {/* nút + đoạn chỉ chạy xuống nút dưới */}
          <span aria-hidden="true" className="relative w-[1.125rem] shrink-0 self-stretch">
            <span className="absolute top-[9px] bottom-[-14px] left-1/2 w-[1.5px] -translate-x-1/2 bg-thread" />
            <span className={`absolute top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full border-2 ${r.done ? "border-primary bg-primary" : "border-thread bg-raised"}`} />
          </span>
          <ItemLink to={r.ref} className="min-w-0 break-words">
            {r.title}
          </ItemLink>
          {r.hint && <span className="shrink-0 text-xs text-ink-3">{r.hint}</span>}
        </li>
      ))}
    </ol>
  );
}

function Row({
  row,
  done,
  disabled,
  onToggle,
  onUnlink,
}: {
  row: LinkRow;
  done: boolean;
  disabled: boolean;
  onToggle: (id: string, on: boolean) => void;
  onUnlink?: (id: string) => false | (() => void);
}) {
  const id = parseRef(row.ref)?.id ?? "";
  const unlink = row.kind === "task" && onUnlink?.(id);
  const title = `min-w-0 break-words ${done ? "text-muted-foreground" : ""}`;
  return (
    <li className="group flex min-h-9 items-start gap-3 py-1.5 max-md:min-h-11">
      {row.kind === "task" ? (
        <Checkbox checked={done} disabled={disabled} aria-label={`${done ? "Bỏ xong" : "Đánh dấu xong"}: ${row.title}`} onCheckedChange={() => onToggle(id, !done)} className="mt-0.5 size-[1.125rem] shrink-0" />
      ) : (
        <KindIcon kind={row.kind} className={`mt-0.5 ml-px ${done ? "text-primary" : ""}`} />
      )}
      <span className="min-w-0 flex-1">
        {row.href ? (
          <Link href={row.href} className={`rounded-sm underline-offset-4 decoration-thread hover:underline ${title}`}>
            {row.title}
          </Link>
        ) : (
          <ItemLink to={row.ref} className={title}>
            {row.title}
          </ItemLink>
        )}
        {row.snippet && <span className="mt-0.5 block text-[0.8125rem] text-pretty text-muted-foreground">{row.snippet}</span>}
      </span>
      {row.hint && <span className="mt-0.5 max-w-32 shrink-0 truncate text-xs text-ink-3">{row.hint}</span>}
      {unlink && (
        <Button
          variant="ghost"
          size="icon-xs"
          disabled={disabled}
          aria-label={`Bỏ nối: ${row.title}`}
          onClick={unlink}
          className="text-ink-3 transition-opacity focus-visible:opacity-100 max-md:size-10 md:opacity-0 md:group-hover:opacity-100"
        >
          <UnlinkIcon />
        </Button>
      )}
    </li>
  );
}
