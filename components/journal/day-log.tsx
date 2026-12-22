"use client";

// Daily Log của một ngày trên Journal (SPEC.md mục 13.3): đọc, sửa tại chỗ, biến một dòng "Học được" thành ghi chú.

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { saveDailyLogAction, type CaptureState } from "@/app/actions/capture";
import { deleteNoteAction, quickNoteAction } from "@/app/actions/knowledge";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { formatDay } from "@/lib/date";
import { focusSoon } from "@/lib/focus";
import { learnedLines, noteFromLine, type LogText } from "@/lib/journal";
import { itemRef } from "@/lib/links/types";
import { readJson, writeJson } from "@/lib/local-store";

const FIELDS = [
  { key: "done", label: "Xong", placeholder: "Việc đã xong…" },
  { key: "dropped", label: "Chưa xong", placeholder: "Định làm mà chưa xong, vì sao…" },
  { key: "learned", label: "Học được", placeholder: "Một điều mới hiểu ra…" },
] as const;

const EMPTY: LogText = { done: "", dropped: "", learned: "" };
const editButton = (day: string) => `[data-edit-day="${day}"]`;

export function DayLog({ day, log, notes }: { day: string; log: LogText | null; /** Tên ghi chú đã chuẩn hoá → id */ notes: Record<string, string> }) {
  const [editing, setEditing] = useState(false);
  // Đóng form xong mới trả con trỏ về nút Sửa: lúc lưu, React chỉ vẽ lại sau khi action kết thúc
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) focusSoon(editButton(day));
    wasEditing.current = editing;
  }, [editing, day]);
  if (editing) return <LogForm day={day} log={log ?? EMPTY} onClose={() => setEditing(false)} />;
  const edit = (
    <Button data-edit-day={day} variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground max-md:h-10" aria-label={`${log ? "Sửa" : "Ghi"} nhật ký ngày ${formatDay(day, true)}`} onClick={() => setEditing(true)}>
      {log ? "Sửa" : "Ghi nhật ký ngày này"}
    </Button>
  );
  if (!log) return <div className="md:-mt-1.5">{edit}</div>;
  return (
    <div>
      <dl className="space-y-3">
        {FIELDS.filter((f) => log[f.key]).map((f) => (
          <div key={f.key}>
            <dt className="text-xs text-ink-3">{f.label}</dt>
            <dd className="mt-0.5 max-w-prose text-[0.9375rem] leading-relaxed text-pretty break-words whitespace-pre-line">
              {f.key === "learned" ? <Learned day={day} text={log.learned} notes={notes} /> : <MentionText text={log[f.key]} />}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-1">{edit}</div>
    </div>
  );
}

function Learned({ day, text, notes }: { day: string; text: string; notes: Record<string, string> }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toNote = (line: string) =>
    start(async () => {
      setError(null);
      const note = noteFromLine(line);
      const res = await quickNoteAction({ ...note, learnedOn: day });
      if (!res.ok) return setError(res.error);
      undoToast(`Đã tạo ghi chú “${note.title}”`, () =>
        start(async () => {
          const undone = await deleteNoteAction(res.id);
          if (!undone.ok) setError(undone.error);
        }),
      );
    });

  return (
    <>
      <ul className="space-y-1">
        {learnedLines(text, notes).map(({ line, noteId }, i) => (
          <li key={i} className="flex flex-wrap items-baseline gap-x-3">
            <span className="min-w-0">
              <MentionText text={line} />
            </span>
            {noteId ? (
              <ItemLink to={itemRef("note", noteId)} className="text-xs text-muted-foreground" aria-label={`Mở ghi chú: ${line}`}>
                Đã có ghi chú
              </ItemLink>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => toNote(line)}
                aria-label={`Tạo ghi chú từ: ${line}`}
                className="rounded-sm text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50 max-md:min-h-10"
              >
                Tạo ghi chú
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}

const asLog = (v: unknown): LogText | null => {
  const d = v as Partial<LogText> | null;
  return d && typeof d.done === "string" && typeof d.dropped === "string" && typeof d.learned === "string"
    ? { done: d.done, dropped: d.dropped, learned: d.learned }
    : null;
};

function LogForm({ day, log, onClose }: { day: string; log: LogText; onClose: () => void }) {
  // Bản nháp dùng chung khoá với Daily Log ở Today (components/today/quick-capture.tsx), nên gõ dở bên nào cũng còn
  const draftKey = `daily-log-draft:${day}`;
  const [values, setValues] = useState<LogText>(log);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const draft = readJson(draftKey, asLog);
    if (!draft || FIELDS.every((f) => draft[f.key] === log[f.key])) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(draft);
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const change = (key: keyof LogText, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    writeJson(draftKey, FIELDS.every((f) => next[f.key] === log[f.key]) ? null : { ...next, exercised: false });
  };
  const [state, action, pending] = useActionState(async (prev: CaptureState, form: FormData) => {
    const next = await saveDailyLogAction(prev, form);
    if (next.ok) {
      writeJson(draftKey, null);
      onClose();
    }
    return next;
  }, {});
  const cancel = () => {
    writeJson(draftKey, null);
    onClose();
  };

  return (
    <form action={action} className="max-w-prose space-y-3" aria-label={`Nhật ký ngày ${formatDay(day)}`}>
      <input type="hidden" name="day" value={day} />
      {FIELDS.map((f, i) => (
        <label key={f.key} className="block space-y-1 text-sm">
          <span className="text-muted-foreground">{f.label}</span>
          <MentionTextarea
            autoFocus={i === 0}
            name={f.key}
            value={values[f.key]}
            onChange={(e) => change(f.key, e.target.value)}
            placeholder={f.placeholder}
            maxLength={2000}
            className="min-h-16"
          />
        </label>
      ))}
      {restored && <p className="text-sm text-muted-foreground">Đã khôi phục phần gõ dở chưa lưu.</p>}
      {state.message && !state.ok && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-md:h-10">
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
        <Button type="button" variant="ghost" className="max-md:h-10" onClick={cancel}>
          Bỏ thay đổi
        </Button>
      </div>
    </form>
  );
}
