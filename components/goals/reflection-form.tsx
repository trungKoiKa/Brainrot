"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { ChevronDownIcon } from "lucide-react";
import { saveReflectionAction } from "@/app/actions/reflections";
import { Card } from "@/components/card";
import { Status, type FormStatus } from "@/components/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MentionText } from "@/components/links/mention-text";
import { MentionTextarea } from "@/components/links/mention-textarea";
import type { Level } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { MAX_MOTTO, REFLECTION_QUESTIONS, type Reflection, type ReflectionFields } from "@/lib/reflections";
import { readJson, writeJson } from "@/lib/local-store";

const EMPTY: ReflectionFields = { wentWell: "", lesson: "", grateful: "", nextFocus: "", motto: "" };

const draftKey = (level: Level, periodKey: string) => `reflection-draft:${level}:${periodKey}`;

/** Bản nháp đang gõ (SPEC.md mục 5.3): lưu trong trình duyệt theo kỳ, hỏng/tắt lưu trữ thì bỏ qua. */
const asDraft = (v: unknown): ReflectionFields | null =>
  v && typeof v === "object" && Object.keys(EMPTY).every((k) => typeof (v as Record<string, unknown>)[k] === "string") ? (v as ReflectionFields) : null;
const readDraft = (key: string) => readJson(key, asDraft);
const writeDraft = (key: string, v: ReflectionFields | null) => writeJson(key, v);
const same = (a: ReflectionFields, b: ReflectionFields) => (Object.keys(EMPTY) as (keyof ReflectionFields)[]).every((k) => a[k] === b[k]);

/** "Nhìn lại tuần này": thu gọn sau một nút, bấm mới hiện (v3). */
export function ReflectionBlock({ level, periodKey, name, initial }: { level: Level; periodKey: string; /** "tuần này", "tháng 11" */ name: string; initial: Reflection | null }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="secondary" className="self-start" aria-expanded={false} onClick={() => setOpen(true)}>
        {initial ? `Đọc lại phần nhìn lại ${name}` : `Nhìn lại ${name}`}
        <ChevronDownIcon aria-hidden="true" />
      </Button>
    );
  }
  return (
    <Card
      title={`Nhìn lại ${name}`}
      action={
        <Button variant="ghost" aria-expanded onClick={() => setOpen(false)}>
          Thu gọn
        </Button>
      }
    >
      {/* key theo bản ghi → lưu lần đầu xong thì form nạp lại từ server */}
      <ReflectionForm key={initial?.id ?? "new"} level={level} periodKey={periodKey} initial={initial} />
    </Card>
  );
}

/**
 * Hai câu, thêm châm ngôn ở cấp Năm. 1 bản ghi / kỳ: đã có thì hiện sẵn, lưu = cập nhật. `values` luôn đủ mọi trường, kể
 * cả hai câu cũ không còn hỏi, nên lưu lại không làm mất câu trả lời cũ. Lỗi thì chữ đã gõ vẫn còn.
 */
function ReflectionForm({ level, periodKey, initial }: { level: Level; periodKey: string; initial: ReflectionFields | null }) {
  const saved = initial ?? EMPTY;
  const storeKey = draftKey(level, periodKey);
  const [values, setValues] = useState<ReflectionFields>(saved);
  const [restored, setRestored] = useState(false);
  // Đã có bản lưu → xem câu trả lời, bấm "Sửa" mới mở ô nhập; lưu xong quay về chế độ xem
  // (Trung báo 11/11/2026: lưu rồi mà form vẫn mở như chưa lưu)
  const [editing, setEditing] = useState(!initial);
  // Khôi phục bản nháp sau khi vào trang (localStorage chỉ có ở trình duyệt → đọc trong effect, tránh lệch SSR)
  useEffect(() => {
    const d = readDraft(storeKey);
    if (d && !same(d, saved)) {
      // đọc kho ngoài (localStorage) một lần lúc mount — chỉ làm được sau hydrate
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValues(d);
      setRestored(true);
      setEditing(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const formId = useId();
  const [status, setStatus] = useState<FormStatus>({});
  const [pending, start] = useTransition();
  const set = (key: keyof ReflectionFields) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
    setValues((v) => {
      const next = { ...v, [key]: e.target.value };
      writeDraft(storeKey, same(next, saved) ? null : next);
      return next;
    });

  if (!editing) {
    // Câu cũ chỉ hiện khi đã có câu trả lời
    const answers = REFLECTION_QUESTIONS.filter((q) => !q.old || values[q.key].trim());
    return (
      <div className="flex flex-col items-start gap-4">
        <dl className="flex flex-col gap-4">
          {level === "year" && values.motto.trim() && (
            <div>
              <dt className="text-[0.8125rem] text-muted-foreground">Câu nhắc mình cả năm</dt>
              <dd className="mt-0.5 break-words">{values.motto}</dd>
            </div>
          )}
          {answers.map((q) => (
            <div key={q.key} className="min-w-0">
              <dt className="text-[0.8125rem] text-muted-foreground">{q.label}</dt>
              <dd className="mt-0.5 max-w-[65ch] text-[0.9375rem] break-words whitespace-pre-line">{values[q.key].trim() ? <MentionText text={values[q.key].trim()} /> : <span className="text-muted-foreground">Chưa viết</span>}</dd>
            </div>
          ))}
        </dl>
        <Button
          variant="secondary"
          onClick={() => {
            setStatus({});
            setEditing(true);
          }}
        >
          Sửa
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveReflectionAction(level, periodKey, values);
          if (res.ok) {
            writeDraft(storeKey, null);
            setRestored(false);
            setEditing(false);
            undoToast(res.message);
          }
          setStatus(res.ok ? {} : { ok: false, message: res.error });
        });
      }}
    >
      {level === "year" && (
        <label className="flex flex-col gap-1.5 text-[0.9375rem]">
          <span className="font-semibold">Câu nhắc mình cả năm</span>
          <Input value={values.motto} onChange={set("motto")} maxLength={MAX_MOTTO} placeholder="Ví dụ: Chậm mà đều" />
        </label>
      )}
      {REFLECTION_QUESTIONS.filter((q) => !q.old).map((q) => (
        // Không bọc bằng <label>: ô chữ có thêm nút "Nối với…"
        <div key={q.key} className="flex min-w-0 flex-col gap-1.5 text-[0.9375rem]">
          <label htmlFor={`${formId}-${q.key}`} className="font-semibold">
            {q.label}
          </label>
          <MentionTextarea id={`${formId}-${q.key}`} value={values[q.key]} onChange={set(q.key)} maxLength={MAX_TEXT} className="min-h-24 px-3 py-2.5 leading-relaxed" />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        {restored && !status.message && <p role="status" className="text-[0.8125rem] text-muted-foreground">Đã mở lại phần bạn viết dở.</p>}
        <Status state={status} />
        {initial && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => {
              // Huỷ: bỏ phần đang sửa, quay về bản đã lưu
              setValues(saved);
              writeDraft(storeKey, null);
              setRestored(false);
              setEditing(false);
            }}
          >
            Huỷ
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
      </div>
    </form>
  );
}
