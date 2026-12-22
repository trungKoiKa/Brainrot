"use client";

// Nhật ký của một ngày (SPEC.md mục 13.3): đọc, viết, sửa tại chỗ, lưu một dòng "Học được" thành ghi chú.

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FilePlusIcon, PencilIcon } from "lucide-react";
import { toast } from "sonner";
import { saveDailyLogAction, type CaptureState } from "@/app/actions/capture";
import { deleteNoteAction, quickNoteAction } from "@/app/actions/knowledge";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { formatDay } from "@/lib/date";
import { focusSoon } from "@/lib/focus";
import { learnedLines, noteFromLine, type LogText } from "@/lib/journal";
import { itemRef } from "@/lib/links/types";
import { readJson, writeJson } from "@/lib/local-store";
import { LOG_LABEL, LogFields, isBlank } from "./log-fields";

const EMPTY: LogText = { done: "", dropped: "", learned: "" };
const KEYS = ["done", "dropped", "learned"] as const;
const editButton = (day: string) => `[data-edit-day="${day}"]`;

export function DayLog({ day, log, notes, today = false }: { day: string; log: LogText | null; /** Tên ghi chú đã chuẩn hoá → id */ notes: Record<string, string>; /** Hôm nay: chưa viết thì bày sẵn ô viết */ today?: boolean }) {
  const [editing, setEditing] = useState(false);
  const writing = editing || (today && !log);
  // Đóng form xong mới trả con trỏ về nút Sửa: lúc lưu, React chỉ vẽ lại sau khi action kết thúc
  const wasWriting = useRef(false);
  useEffect(() => {
    if (wasWriting.current && !writing) focusSoon(editButton(day));
    wasWriting.current = writing;
  }, [writing, day]);
  if (writing) return <LogForm day={day} log={log ?? EMPTY} today={today} onClose={() => setEditing(false)} onCancel={editing ? () => setEditing(false) : undefined} />;
  const edit = (
    <Button data-edit-day={day} variant="ghost" className="-ml-3 px-3 text-primary" aria-label={`${log ? "Sửa" : "Viết"} nhật ký ngày ${formatDay(day, true)}`} onClick={() => setEditing(true)}>
      <PencilIcon aria-hidden="true" />
      {log ? "Sửa" : "Viết cho ngày này"}
    </Button>
  );
  if (!log) return edit;
  return (
    <div>
      <div className="space-y-3">
        {KEYS.filter((k) => log[k]).map((k) => (
          <div key={k}>
            {LOG_LABEL[k] && <p className="text-[0.8125rem] text-muted-foreground">{LOG_LABEL[k]}</p>}
            <div className="max-w-prose text-[0.9375rem] leading-relaxed text-pretty break-words whitespace-pre-line">
              {k === "learned" ? <Learned day={day} text={log.learned} notes={notes} /> : <MentionText text={log[k]} />}
            </div>
          </div>
        ))}
      </div>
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
      undoToast(`Đã lưu ghi chú “${note.title}”.`, () =>
        start(async () => {
          const undone = await deleteNoteAction(res.id);
          if (!undone.ok) setError(undone.error);
        }),
      );
    });

  return (
    <>
      <ul>
        {learnedLines(text, notes).map(({ line, noteId }, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-3">
            <span className="min-w-0">
              <MentionText text={line} />
            </span>
            {noteId ? (
              <ItemLink to={itemRef("note", noteId)} className="inline-flex min-h-8 items-center text-[0.8125rem] text-muted-foreground max-md:min-h-11" aria-label={`Mở ghi chú: ${line}`}>
                Xem ghi chú
              </ItemLink>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => toNote(line)}
                aria-label={`Lưu thành ghi chú: ${line}`}
                className="inline-flex min-h-8 items-center gap-1 rounded-sm text-[0.8125rem] font-semibold text-primary underline-offset-4 hover:underline disabled:opacity-50 max-md:min-h-11"
              >
                <FilePlusIcon aria-hidden="true" className="size-3.5" />
                Lưu thành ghi chú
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

function LogForm({ day, log, today, onClose, onCancel }: { day: string; log: LogText; today: boolean; onClose: () => void; /** Không có khi đây là ô viết bày sẵn của hôm nay */ onCancel?: () => void }) {
  // Bản nháp dùng chung khoá với ô nhật ký ở Hôm nay, nên gõ dở bên nào cũng còn
  const draftKey = `daily-log-draft:${day}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<LogText>(log);
  const [restored, setRestored] = useState(false);
  const same = (a: LogText) => KEYS.every((k) => a[k] === log[k]);
  useEffect(() => {
    const draft = readJson(draftKey, asLog);
    if (!draft || same(draft)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(draft);
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const change = (key: keyof LogText, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    writeJson(draftKey, same(next) ? null : { ...next, exercised: false });
  };
  const [state, action, pending] = useActionState(async (prev: CaptureState, form: FormData) => {
    const next = await saveDailyLogAction(prev, form);
    if (next.ok) {
      writeJson(draftKey, null);
      toast("Đã lưu nhật ký.");
      onClose();
    }
    return next;
  }, {});

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        // Xoá hết chữ của ngày đã viết là muốn xoá nhật ký ngày đó: vẫn lưu
        if (!isBlank(values) || !isBlank(log)) return;
        e.preventDefault();
        formRef.current?.querySelector("textarea")?.focus();
      }}
      className="max-w-prose space-y-4 text-[0.9375rem]"
      aria-label={`Nhật ký ngày ${formatDay(day)}`}
    >
      <input type="hidden" name="day" value={day} />
      <LogFields values={values} onChange={change} question={today ? "Hôm nay thế nào?" : "Hôm đó thế nào?"} hideQuestion={today} autoFocus={Boolean(onCancel)} />
      {restored && (
        <p role="status" className="text-[0.8125rem] text-muted-foreground">
          Đã lấy lại phần bạn viết dở lần trước.
        </p>
      )}
      {state.message && !state.ok && (
        <p role="alert" className="text-danger">
          {state.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              writeJson(draftKey, null);
              onCancel();
            }}
          >
            Bỏ thay đổi
          </Button>
        )}
      </div>
    </form>
  );
}
