"use client";

// Nội dung ngăn chi tiết theo loại mục (SPEC.md mục 13.1). Một cách trình bày cho mọi loại: tên, vài dòng thông tin, chữ,
// rồi các mục nối trực tiếp. Việc, mục tiêu, thói quen, ghi chú có màn riêng (…-view.tsx) vì sửa được tại chỗ.

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { XIcon } from "lucide-react";
import { linkTaskAction, trashGoalAction } from "@/app/actions/goals";
import { deleteTaskAction } from "@/app/actions/tasks";
import { deleteNoteAction, noteToTaskAction, quickNoteAction, relateNoteAction, restoreNoteAction } from "@/app/actions/knowledge";
import { tickTask, untickTask } from "@/components/tasks/write-task";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { workdayVN } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { isGoalDone } from "@/lib/goals";
import { noteFromLine } from "@/lib/journal";
import type { KnowledgeLevel } from "@/lib/knowledge";
import type { ItemDetail } from "@/lib/links/item";
import { closeItem, openItem } from "@/lib/links/open";
import { itemRef, parseRef, type LinkRow, type RealKind } from "@/lib/links/types";
import { useOutbox } from "@/lib/outbox";
import { reach } from "@/lib/reach";
import type { Knowledge } from "@/lib/types";
import { HabitView } from "./habit-view";
import { GoalView } from "./goal-view";
import { Field, Title, undoable, useSaved, type Result } from "./item-fields";
import { DayLogForm } from "./item-forms";
import { ItemLink } from "./item-link";
import { MentionText } from "./mention-text";
import { NoteView } from "./note-view";
import { TaskView } from "./task-view";

const OPEN_PAGE: Partial<Record<RealKind, string>> = { project: "Mở trang Việc", field: "Mở trang Ghi chú", day: "Mở trang Nhật ký" };

const restoreNote = ({ id, title, field, level, summary, source, learnedOn, createdTime, related }: Knowledge) =>
  restoreNoteAction({ id, title, field, level: (level ?? "Mới học") as KnowledgeLevel, summary, source, learnedOn, createdTime, related });

export function ItemView({
  detail,
  editing,
  onEdit,
  onDone,
  reload,
}: {
  detail: ItemDetail;
  /** Đang mở form nhật ký */
  editing: boolean;
  onEdit: () => void;
  onDone: () => void;
  reload: () => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const saved = useSaved();
  /** Trạng thái xong đang chờ server, theo địa chỉ mục */
  const ops = useOutbox();
  const kept = useMemo(() => Object.fromEntries(ops.flatMap((o) => (o.k === "tick" ? [[itemRef("task", o.id), o.on]] : []))), [ops]);
  const [checked, setChecked] = useOptimistic<Record<string, boolean>, [string, boolean]>(kept, (s, [ref, on]) => ({ ...s, [ref]: on }));

  // Transition chờ cả lần đọc lại → dấu tích lạc quan không nháy về trạng thái cũ
  const run = (call: () => Promise<Result>, after?: () => void, optimistic?: [string, boolean]) =>
    start(async () => {
      if (optimistic) setChecked(optimistic);
      setError(null);
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      saved();
      after?.();
      await reload();
    });

  const { task, goal, note, day, learned } = detail;

  function toggleTask(row: LinkRow, id: string, on: boolean) {
    const t = { id, title: row.title };
    if (!on) return run(() => untickTask(t), undefined, [row.ref, false]);
    run(() => tickTask(t), () => undoable(`Đã xong “${row.title}”`, () => untickTask(t)), [row.ref, true]);
  }

  const linkTask = (taskId: string, goalId: string | null, before: string | null, message: string) =>
    run(() => linkTaskAction(taskId, goalId), () => undoable(message, () => linkTaskAction(taskId, before)));

  const relate = (id: string, other: string, on: boolean, message: string) => run(() => relateNoteAction(id, other, on), () => undoable(message, () => relateNoteAction(id, other, !on)));

  /** Nút bỏ nối ở cuối dòng: việc khỏi mục tiêu, ghi chú khỏi ghi chú. Chỉ cho dòng nối thẳng, không cho dòng "Được nhắc tới". */
  function unlink(row: LinkRow, section: string): Unlink | undefined {
    const id = parseRef(row.ref)?.id ?? "";
    if (goal && row.kind === "task" && goal.taskIds.includes(id)) {
      return { label: "Bỏ khỏi mục tiêu", act: () => linkTask(id, null, goal.id, `Đã bỏ “${row.title}” khỏi mục tiêu`) };
    }
    if (note && section === "Ghi chú liên quan") {
      return { label: "Bỏ nối", act: () => relate(note.id, id, false, `Đã bỏ nối với “${row.title}”`) };
    }
  }

  const remove = (call: () => Promise<Result>, undo: () => Promise<Result>) =>
    run(call, () => {
      const closed = closeItem(detail.ref);
      undoable(`Đã xoá “${detail.title}”`, undo);
      if (closed) focusUndo();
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
            unlink={unlink(r, s.title)}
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

  if (detail.habit) {
    return (
      <>
        {notice}
        <HabitView detail={detail} habit={detail.habit} reload={reload}>
          {sections}
        </HabitView>
      </>
    );
  }

  if (goal) {
    return (
      <>
        {notice}
        <GoalView
          detail={detail}
          goal={goal}
          done={checked[detail.ref] ?? isGoalDone(goal)}
          pending={pending}
          run={run}
          reload={reload}
          onPickTask={(t) => linkTask(t.id, goal.id, null, `Đã thêm “${t.title}” vào mục tiêu`)}
          onRemove={() => remove(() => trashGoalAction(goal.id, true), () => trashGoalAction(goal.id, false))}
          sections={sections}
        />
      </>
    );
  }

  if (note) {
    return (
      <>
        {notice}
        <NoteView
          detail={detail}
          note={note}
          reload={reload}
          onRelate={(n) => relate(note.id, n.id, true, `Đã nối với “${n.title}”`)}
          onRemove={(typed) => remove(() => deleteNoteAction(note.id), () => restoreNote({ ...note, ...typed }))}
          onTask={() =>
            start(async () => {
              const res = await reach(() => noteToTaskAction(note.id));
              if (!res.ok) return setError(res.error);
              undoable("Ghi chú đã thành việc", async () => {
                const back = await restoreNote({ ...note, title: res.title, summary: res.summary });
                return back.ok ? deleteTaskAction(res.id) : back;
              });
              openItem(itemRef("task", res.id));
            })
          }
          sections={sections}
        />
      </>
    );
  }

  const canEdit = Boolean(day && day <= workdayVN());

  return (
    <article aria-busy={pending}>
      {notice}
      <header className="pb-5">
        <Title>{detail.title}</Title>
      </header>

      {editing && day && detail.owner ? (
        <div className="border-t border-line pt-5">
          <DayLogForm owner={detail.owner} day={day} today={day === workdayVN()} log={detail.log ?? null} onClose={onDone} />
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
                      <ItemLink to={itemRef("note", noteId)} aria-label={`Xem ghi chú: ${line}`} className="flex min-h-11 items-center font-semibold text-primary no-underline!">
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
            <div className="-ml-3 flex flex-wrap pt-3">
              {canEdit && (
                <Button variant="ghost" className="px-3 text-primary" onClick={onEdit}>
                  {detail.log ? "Sửa nhật ký" : "Viết nhật ký"}
                </Button>
              )}
              {detail.pageHref && (
                <Button variant="ghost" className="px-3 text-primary" nativeButton={false} render={<Link href={detail.pageHref} />}>
                  {OPEN_PAGE[detail.kind]}
                </Button>
              )}
            </div>
          )}

          {sections}
        </>
      )}
    </article>
  );
}

type Unlink = { label: string; act: () => void };

/** Một mục nối tới mục đang xem, vẽ như dòng việc. */
function Row({ row, done, onToggle, unlink }: { row: LinkRow; done: boolean; onToggle: (id: string, on: boolean) => void; unlink?: Unlink }) {
  const id = parseRef(row.ref)?.id ?? "";
  const title = "block py-3 break-words no-underline! hover:text-primary";
  const name = <span className={done ? "text-muted-foreground line-through decoration-2" : ""}>{row.title}</span>;
  return (
    <li className="flex min-h-12.5 items-start border-b border-line">
      {row.kind === "task" && (
        <Checkbox checked={done} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${row.title}`} onCheckedChange={() => onToggle(id, !done)} className="mt-3 mr-5" />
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
        <Button variant="ghost" size="icon" aria-label={`${unlink.label}: ${row.title}`} title={unlink.label} onClick={unlink.act} className="mt-0.5 -mr-3 ml-1 text-muted-foreground">
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
