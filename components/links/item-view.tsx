"use client";

// Nội dung ngăn chi tiết theo loại mục (SPEC.md mục 13.1). Một cách trình bày cho mọi loại: tên, việc làm được, mục tiêu
// mà nó hướng tới cùng vài dòng thông tin, chữ, rồi các mục nối trực tiếp.

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUpRightIcon, ExternalLinkIcon, PencilIcon, Trash2Icon, XIcon } from "lucide-react";
import { linkTaskAction, setGoalParentAction, updateGoalAction } from "@/app/actions/goals";
import { completeTask, createTaskAction, deleteTaskAction, reopenTaskAction, restoreTaskAction } from "@/app/actions/tasks";
import { ErrorNotice } from "@/components/error-notice";
import { EditNoteForm } from "@/components/knowledge/note-forms";
import { Moon } from "@/components/moon";
import { EditTaskForm } from "@/components/tasks/task-forms";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { undoToast } from "@/components/undo-toast";
import { workdayVN } from "@/lib/date";
import { PARENT_LEVEL, isGoalDone } from "@/lib/goals";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem } from "@/lib/links/open";
import { KIND_LABEL, parseRef, type LinkRow, type RealKind } from "@/lib/links/types";
import { LEVEL_LABEL } from "@/lib/period";
import type { Task } from "@/lib/types";
import { DayLogForm, DoneTaskForm, RenameGoalForm } from "./item-forms";
import { ItemLink } from "./item-link";
import { KindIcon } from "./kind-icon";
import { LinkPicker } from "./link-picker";
import { MentionText } from "./mention-text";
import { reach } from "@/lib/reach";

const OPEN_PAGE: Record<RealKind, string> = {
  task: "Mở trang Việc",
  goal: "Mở trang Mục tiêu",
  note: "Mở trang Ghi chú",
  habit: "Mở trang Thói quen",
  project: "Xem các việc",
  field: "Xem các ghi chú",
  day: "Mở trang Nhật ký",
};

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
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      after?.();
      await reload();
    });

  const { task, goal, note, day } = detail;

  function toggleTask(ref: string, id: string, title: string, done: boolean, wasDoing = false) {
    const back = () => reopenTaskAction(id, wasDoing ? "Đang làm" : "Chưa làm");
    if (done) run(back, undefined, [ref, false]);
    else run(() => completeTask(id), () => undoToast(`Đã xong “${title}”.`, () => run(back, undefined, [ref, false])), [ref, true]);
  }

  const removeTask = (t: Task) =>
    start(async () => {
      setError(null);
      const res = await reach(() => deleteTaskAction(t.id));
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
  // Mục tiêu tự xong (đủ việc, đủ thói quen) thì không bỏ xong bằng tay được, nên không có ô tích
  const tickable = task || (goal && !(isGoalDone(goal) && !goal.done));
  const setParent = (goalId: string, parentId: string | null, before: string | null, message: string) =>
    run(
      () => setGoalParentAction(goalId, parentId),
      () => undoToast(message, () => run(() => setGoalParentAction(goalId, before))),
    );

  return (
    <article className="flex flex-col gap-6 text-[0.9375rem]" aria-busy={pending}>
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}

      <header className="flex flex-col">
        <p className="mb-2 flex min-h-6 items-center gap-1.5 pr-12 text-[0.8125rem] text-ink-3">
          <KindIcon kind={detail.kind} />
          <span aria-hidden="true">{KIND_LABEL[detail.kind]}</span>
        </p>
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
              className="mt-0.5"
            />
          )}
          <h2 className={`min-w-0 flex-1 text-xl leading-7 font-semibold break-words text-pretty ${done ? "text-muted-foreground" : ""}`}>{detail.title}</h2>
        </div>
        {detail.progress && (
          <p className="mt-3 flex items-center gap-3">
            <Moon value={detail.progress.value} size={40} />
            <span className="font-medium tabular-nums">{detail.progress.text}</span>
          </p>
        )}
        {!editing && (
          <div className="mt-4 flex flex-wrap items-center gap-1">
            {canEdit && (
              <Button variant="secondary" onClick={onEdit}>
                <PencilIcon aria-hidden="true" />
                {day ? (detail.log ? "Sửa nhật ký" : "Viết nhật ký") : "Sửa"}
              </Button>
            )}
            <Button variant="ghost" className="px-3 text-primary" nativeButton={false} render={<Link href={detail.pageHref} />}>
              <ArrowUpRightIcon aria-hidden="true" />
              {OPEN_PAGE[detail.kind]}
            </Button>
            {task && (
              <Button variant="ghost" disabled={pending} className="px-3 text-muted-foreground hover:bg-danger-soft hover:text-danger" onClick={() => removeTask(task)}>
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
            <DayLogForm day={day} today={day === workdayVN()} log={detail.log ?? null} onClose={onDone} reload={reload} />
          ) : null}
        </div>
      ) : (
        <>
          {(detail.chain.length > 0 || detail.facts.length > 0 || note?.source) && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 max-md:gap-y-0 max-md:[&_dd]:py-2.5 max-md:[&_dt]:py-2.5">
              {detail.chain.map((r, i) => (
                <div key={r.ref} className="contents">
                  <dt className="text-ink-3">{task && i === 0 ? "Cho mục tiêu" : "Để tới"}</dt>
                  <dd className="break-words">
                    <ItemLink to={r.ref} className="font-medium">
                      {r.title}
                    </ItemLink>
                    {r.hint && <span className="ml-2 text-[0.8125rem] whitespace-nowrap text-ink-3">{r.hint}</span>}
                  </dd>
                </div>
              ))}
              {detail.facts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-ink-3">{f.label}</dt>
                  <dd className={`break-words ${f.tone === "danger" ? "font-medium text-danger" : ""}`}>{f.ref ? <ItemLink to={f.ref}>{f.value}</ItemLink> : f.value}</dd>
                </div>
              ))}
              {note?.source && (
                <div className="contents">
                  <dt className="text-ink-3">Lấy từ</dt>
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
              label="Chọn mục tiêu cho việc này"
              placeholder="Gõ tên mục tiêu…"
              empty="Tuần này và tháng này chưa có mục tiêu nào. Đặt một mục tiêu ở trang Mục tiêu trước."
              options={detail.options.goals.map((g) => ({ id: g.id, title: g.label }))}
              disabled={pending}
              onPick={(g) => setTaskGoal(task.id, g.id, null, "Đã gắn việc vào mục tiêu.")}
            />
          )}
          {task && detail.chain.length > 0 && (
            <Remove disabled={pending} onClick={() => setTaskGoal(task.id, null, task.goalIds[0] ?? null, "Đã bỏ việc khỏi mục tiêu.")}>
              Bỏ khỏi mục tiêu
            </Remove>
          )}

          {goal && !goal.parentId && detail.options.parents.length > 0 && (
            <LinkPicker
              label={`Chọn mục tiêu ${LEVEL_LABEL[PARENT_LEVEL[goal.level] ?? "year"].toLowerCase()} để hướng tới`}
              placeholder="Gõ tên mục tiêu…"
              empty="Chưa có mục tiêu nào để chọn."
              options={detail.options.parents}
              disabled={pending}
              onPick={(p) => setParent(goal.id, p.id, null, `Đã đặt “${detail.title}” hướng tới “${p.title}”.`)}
            />
          )}
          {goal?.parentId && detail.chain.length > 0 && (
            <Remove disabled={pending} onClick={() => setParent(goal.id, null, goal.parentId, "Đã bỏ khỏi mục tiêu lớn hơn.")}>
              Bỏ khỏi mục tiêu lớn hơn
            </Remove>
          )}

          {detail.texts.map((t) => (
            <section key={t.label}>
              <h3 className="mb-1 font-semibold">{t.label}</h3>
              <p className="leading-relaxed break-words whitespace-pre-line text-muted-foreground">
                <MentionText text={t.text} />
              </p>
            </section>
          ))}
          {day && detail.texts.length === 0 && <p className="text-muted-foreground">Bạn chưa viết gì cho ngày này.</p>}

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
              placeholder="Gõ việc mới, hoặc tìm việc đã có…"
              empty="Gõ tên để tạo việc mới."
              options={detail.options.tasks}
              disabled={pending}
              onPick={(t) => setTaskGoal(t.id, goal.id, null, `Đã thêm “${t.title}” vào mục tiêu.`)}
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

/** Nút chữ để gỡ một mối nối; có Hoàn tác nên không hỏi lại. */
function Remove({ disabled, onClick, children }: { disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="ghost" disabled={disabled} className="-mt-4 -ml-3 self-start px-3 text-muted-foreground" onClick={onClick}>
      <XIcon aria-hidden="true" />
      {children}
    </Button>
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
  const title = `block py-2 break-words max-md:py-2.5 ${done ? "text-muted-foreground" : ""}`;
  return (
    <li className="-mx-2 flex min-h-10 items-start gap-3 rounded-lg px-2 hover:bg-surface-muted max-md:min-h-11">
      {row.kind === "task" ? (
        <Checkbox checked={done} disabled={disabled} aria-label={`${done ? "Bỏ xong" : "Đánh dấu xong"}: ${row.title}`} onCheckedChange={() => onToggle(id, !done)} className="mt-2 max-md:mt-2.5" />
      ) : (
        <KindIcon kind={row.kind} className="mx-1 mt-3 max-md:mt-3.5" />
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
        {row.snippet && <span className="-mt-1.5 block pb-2 text-[0.8125rem] text-pretty text-muted-foreground">{row.snippet}</span>}
      </span>
      {row.hint && <span className="mt-2.5 max-w-32 shrink-0 truncate text-[0.8125rem] text-ink-3 max-md:mt-3">{row.hint}</span>}
      {unlink && (
        <Button variant="ghost" size="icon" disabled={disabled} aria-label={`Bỏ khỏi mục tiêu: ${row.title}`} title="Bỏ khỏi mục tiêu" onClick={unlink} className="size-10 text-ink-3 max-md:size-11">
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
