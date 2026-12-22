"use client";

// Nội dung ngăn chi tiết theo loại mục (SPEC.md mục 13.1). Một cách trình bày cho mọi loại: tên, vài dòng thông tin, chữ,
// rồi các mục nối trực tiếp. Việc có màn riêng ở task-view.tsx vì sửa được mọi ô tại chỗ.

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { XIcon } from "lucide-react";
import { linkTaskAction, setGoalParentAction, trashGoalAction, updateGoalAction } from "@/app/actions/goals";
import { deleteNoteAction, quickNoteAction, restoreNoteAction } from "@/app/actions/knowledge";
import { completeTask, createTaskAction, reopenTaskAction } from "@/app/actions/tasks";
import { ErrorNotice } from "@/components/error-notice";
import { EditNoteForm } from "@/components/knowledge/note-forms";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { workdayVN } from "@/lib/date";
import { MAX_GOAL_TITLE, isGoalDone, type Goal } from "@/lib/goals";
import { noteFromLine } from "@/lib/journal";
import type { KnowledgeLevel } from "@/lib/knowledge";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem } from "@/lib/links/open";
import { itemRef, parseRef, type LinkRow, type RealKind } from "@/lib/links/types";
import { reach } from "@/lib/reach";
import type { Knowledge } from "@/lib/types";
import { EditableTitle, Field, GoalField, Title, undoable, useDraft, type Result } from "./item-fields";
import { DayLogForm } from "./item-forms";
import { ItemLink } from "./item-link";
import { LinkPicker } from "./link-picker";
import { MentionText } from "./mention-text";
import { RemoveButton, TaskView } from "./task-view";

const OPEN_PAGE: Partial<Record<RealKind, string>> = { project: "Mở trang Việc", field: "Mở trang Ghi chú", day: "Mở trang Nhật ký" };

const restoreNote = ({ id, title, field, level, summary, source, learnedOn, createdTime, related }: Knowledge) =>
  restoreNoteAction({ id, title, field, level: (level ?? "Mới học") as KnowledgeLevel, summary, source, learnedOn, createdTime, related });

export function ItemView({
  detail,
  editing,
  onEdit,
  onDirty,
  onDone,
  reload,
}: {
  detail: ItemDetail;
  /** Đang mở form sửa ghi chú hoặc nhật ký */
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

  const { task, goal, note, day, learned } = detail;

  function toggleTask(row: LinkRow, id: string, on: boolean) {
    if (!on) return run(() => reopenTaskAction(id), undefined, [row.ref, false]);
    run(() => completeTask(id), () => undoable(`Đã xong “${row.title}”`, () => reopenTaskAction(id)), [row.ref, true]);
  }

  const linkTask = (taskId: string, goalId: string | null, before: string | null, message: string) =>
    run(() => linkTaskAction(taskId, goalId), () => undoable(message, () => linkTaskAction(taskId, before)));

  const remove = (call: () => Promise<Result>, undo: () => Promise<Result>) =>
    run(call, () => {
      closeItem();
      undoable(`Đã xoá “${detail.title}”`, undo);
    });

  const saveLine = (line: string) =>
    start(async () => {
      setError(null);
      const made = noteFromLine(line);
      const res = await reach(() => quickNoteAction({ ...made, learnedOn: day }));
      if (!res.ok) return setError(res.error);
      if ("id" in res) undoable(`Đã lưu ghi chú “${made.title}”`, () => deleteNoteAction(res.id));
      await reload();
    });

  const sections = detail.sections.map((s) => (
    <section key={s.title} className="pt-6">
      <h3 className="pb-1 font-semibold">{s.title}</h3>
      <ul className="border-t border-line">
        {s.rows.map((r) => (
          <Row
            key={r.ref + (r.href ?? "")}
            row={r}
            done={checked[r.ref] ?? r.done ?? false}
            onToggle={(id, on) => toggleTask(r, id, on)}
            onUnlink={goal ? (id) => goal.taskIds.includes(id) && (() => linkTask(id, null, goal.id, `Đã bỏ “${r.title}” khỏi mục tiêu`)) : undefined}
          />
        ))}
      </ul>
    </section>
  ));

  const notice = error && <ErrorNotice message={error} onDismiss={() => setError(null)} />;

  if (task) {
    return (
      <>
        {notice}
        <TaskView detail={detail} task={task} reload={reload}>
          {sections}
        </TaskView>
      </>
    );
  }

  const canEdit = Boolean(note || (day && day <= workdayVN()));
  const parent = detail.chain[0];

  return (
    <article aria-busy={pending}>
      {notice}
      {goal ? (
        <GoalHeader goal={goal} done={checked[detail.ref] ?? isGoalDone(goal)} run={run} />
      ) : (
        // Form sửa ghi chú đã có ô tên
        !(editing && note) && (
          <header className="pb-5">
            <Title>{detail.title}</Title>
          </header>
        )
      )}

      {editing ? (
        <div onInput={onDirty} className={day ? "border-t border-line pt-5" : ""}>
          {note ? (
            <EditNoteForm note={note} fields={detail.options.fields} others={detail.options.notes} onClose={onDone} />
          ) : day ? (
            <DayLogForm owner={detail.owner} day={day} today={day === workdayVN()} log={detail.log ?? null} onClose={onDone} reload={reload} />
          ) : null}
        </div>
      ) : (
        <>
          <div className="border-t border-line">
            {detail.facts.map((f) => (
              <Field key={f.label} label={f.label}>
                {f.ref ? (
                  <ItemLink to={f.ref} className="py-2.5 break-words">
                    {f.value}
                  </ItemLink>
                ) : (
                  <span className="py-2 break-words">{f.value}</span>
                )}
              </Field>
            ))}
            {note?.source && (
              <Field label="Lấy từ">
                <a href={note.source} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate py-2.5 underline underline-offset-4">
                  {note.source.replace(/^https?:\/\/(www\.)?/, "")}
                  <span className="sr-only"> (mở tab mới)</span>
                </a>
              </Field>
            )}
            {goal && (parent || detail.options.parents.length > 0) && (
              <GoalField
                label="Để tới"
                pick="Chọn mục tiêu lớn hơn"
                search="Tìm mục tiêu lớn hơn"
                current={parent}
                options={detail.options.parents}
                clearLabel="Bỏ mục tiêu lớn hơn"
                onPick={(p) =>
                  run(
                    () => setGoalParentAction(goal.id, p?.id ?? null),
                    () => undoable(p ? `“${detail.title}” để tới “${p.title}”` : "Đã bỏ mục tiêu lớn hơn", () => setGoalParentAction(goal.id, goal.parentId)),
                  )
                }
              />
            )}
          </div>

          {detail.texts.map((t) => (
            <section key={t.label} className="pt-5">
              <h3 className="mb-1 text-muted-foreground">{t.label}</h3>
              <p className="leading-relaxed break-words whitespace-pre-line">
                <MentionText text={t.text} />
              </p>
            </section>
          ))}
          {learned && learned.length > 0 && (
            <section className="pt-5">
              <h3 className="mb-1 text-muted-foreground">Học được</h3>
              <ul>
                {learned.map(({ line, noteId }, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-4">
                    <span className="min-w-0 py-1 break-words">
                      <MentionText text={line} />
                    </span>
                    {noteId ? (
                      <ItemLink to={itemRef("note", noteId)} aria-label={`Xem ghi chú: ${line}`} className="flex min-h-11 items-center text-muted-foreground underline">
                        Xem ghi chú
                      </ItemLink>
                    ) : (
                      <Button variant="ghost" disabled={pending} aria-label={`Lưu thành ghi chú: ${line}`} className="-ml-3 px-3 text-primary" onClick={() => saveLine(line)}>
                        Lưu thành ghi chú
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {day && canEdit && detail.texts.length === 0 && !learned?.length && <p className="pt-5 text-muted-foreground">Chưa viết gì cho ngày này.</p>}

          {(canEdit || detail.pageHref) && (
            <div className="flex flex-wrap gap-2 pt-5">
              {canEdit && (
                <Button variant="secondary" onClick={onEdit}>
                  {note ? "Sửa" : detail.log ? "Sửa nhật ký" : "Viết nhật ký"}
                </Button>
              )}
              {detail.pageHref && (
                <Button variant={canEdit ? "ghost" : "secondary"} nativeButton={false} render={<Link href={detail.pageHref} />}>
                  {OPEN_PAGE[detail.kind]}
                </Button>
              )}
            </div>
          )}

          {sections}

          {goal && (
            <div className="pt-1">
              <LinkPicker
                add="Thêm việc"
                label="Tên việc mới hoặc việc đã có"
                empty="Chưa có việc nào để chọn."
                options={detail.options.tasks}
                onPick={(t) => linkTask(t.id, goal.id, null, `Đã thêm “${t.title}” vào mục tiêu`)}
                createLabel="Thêm việc:"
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
            </div>
          )}
          {goal && <RemoveButton onClick={() => remove(() => trashGoalAction(goal.id, true), () => trashGoalAction(goal.id, false))}>Xoá mục tiêu</RemoveButton>}
          {note && <RemoveButton onClick={() => remove(() => deleteNoteAction(note.id), () => restoreNote(note))}>Xoá ghi chú</RemoveButton>}
        </>
      )}
    </article>
  );
}

function GoalHeader({ goal, done, run }: { goal: Goal; done: boolean; run: (call: () => Promise<Result>, after?: () => void, optimistic?: [string, boolean]) => void }) {
  const title = useDraft(goal.title, (v) => updateGoalAction(goal.id, { title: v }), { revert: true });
  const name = goal.title || "(Chưa đặt tên)";
  // Mục tiêu tự xong (đủ việc, đủ thói quen) thì không bỏ xong bằng tay được, nên không có ô tích
  const auto = isGoalDone(goal) && !goal.done;
  const toggle = () => {
    const next = !goal.done;
    run(
      () => updateGoalAction(goal.id, { done: next }),
      () => undoable(next ? `Đã xong “${name}”` : `Đã bỏ đánh dấu xong “${name}”`, () => updateGoalAction(goal.id, { done: !next })),
      [itemRef("goal", goal.id), next],
    );
  };
  return (
    <>
      {title.problem && <ErrorNotice message={`Chưa lưu được tên mục tiêu. ${title.problem}`} onDismiss={title.dismiss} />}
      <header className="flex items-start gap-4 pb-5">
        {!auto && <Checkbox checked={done} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${name}`} onCheckedChange={toggle} className="mt-0.5 size-7 [&_svg]:size-5" />}
        <EditableTitle label="Tên mục tiêu" maxLength={MAX_GOAL_TITLE} done={done} field={title} saved={goal.title} />
      </header>
    </>
  );
}

/** Một mục nối tới mục đang xem, vẽ như dòng việc. */
function Row({ row, done, onToggle, onUnlink }: { row: LinkRow; done: boolean; onToggle: (id: string, on: boolean) => void; onUnlink?: (id: string) => false | (() => void) }) {
  const id = parseRef(row.ref)?.id ?? "";
  const unlink = row.kind === "task" && onUnlink?.(id);
  const title = "block py-3 break-words no-underline! hover:text-primary";
  const name = <span className={done ? "text-muted-foreground line-through decoration-2" : ""}>{row.title}</span>;
  return (
    <li className="flex min-h-12.5 items-start border-b border-line">
      {row.kind === "task" && (
        <Checkbox checked={done} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${row.title}`} onCheckedChange={() => onToggle(id, !done)} className="mt-3 mr-4" />
      )}
      <span className="min-w-0 flex-1">
        {row.href ? (
          <Link href={row.href} className={title}>
            {name}
          </Link>
        ) : (
          <ItemLink to={row.ref} className={title}>
            {name}
          </ItemLink>
        )}
        {row.snippet && <span className="-mt-2 block pb-3 text-[0.9375rem] text-pretty text-muted-foreground">{row.snippet}</span>}
      </span>
      {row.hint && <span className="mt-3 ml-3 max-w-32 shrink-0 truncate text-[0.9375rem] text-muted-foreground">{row.hint}</span>}
      {unlink && (
        <Button variant="ghost" size="icon" aria-label={`Bỏ khỏi mục tiêu: ${row.title}`} title="Bỏ khỏi mục tiêu" onClick={unlink} className="mt-0.5 -mr-3 ml-1 text-muted-foreground">
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
