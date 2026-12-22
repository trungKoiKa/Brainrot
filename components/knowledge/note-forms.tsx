"use client";

// Form thêm / sửa ghi chú và ô chọn ghi chú liên quan (SPEC.md mục 5.6, 13.1).

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { createNoteAction, deleteNoteAction, updateNoteAction, type NoteFormState } from "@/app/actions/knowledge";
import { DeadlineField } from "@/components/deadline-field";
import { fieldClass } from "@/components/form-bits";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MAX_NOTE_TITLE, MAX_RELATED } from "@/lib/knowledge";
import { MAX_TEXT } from "@/lib/quick-capture";
import { fold } from "@/lib/text";
import type { Knowledge } from "@/lib/types";

const labelText = "block font-medium";
/** Ô chọn và ô ngày cao bằng ô nhập */
const tall = "min-h-10 max-md:min-h-11 max-md:text-base";

/** Ghi chú khác để nối: chỉ cần tên, nên ngăn chi tiết dùng lại form này mà không phải tải cả danh sách ghi chú. */
export type NoteOption = Pick<Knowledge, "id" | "title">;

/** Thêm nhanh: chỉ cần một dòng; "Viết thêm" mở ô nội dung. Các trường còn lại nằm ở form sửa. */
export function NewNoteForm({ field, onError }: { /** Lĩnh vực đang lọc, "" nếu không lọc */ field: string; /** Lỗi của Hoàn tác, xảy ra sau khi form đã xong */ onError: (message: string | null) => void }) {
  const id = useId();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [more, setMore] = useState(false);
  const [, start] = useTransition();
  const titleRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState(async (prev: NoteFormState, form: FormData) => {
    const next = await createNoteAction(prev, form);
    if (next.ok) {
      const added = next.id;
      setTitle("");
      setSummary("");
      setMore(false);
      requestAnimationFrame(() => titleRef.current?.focus());
      undoToast(
        `Đã thêm “${String(form.get("title")).trim()}”.`,
        added
          ? () =>
              start(async () => {
                const res = await deleteNoteAction(added);
                onError(res.ok ? null : `Chưa hoàn tác được. ${res.error}`);
              })
          : undefined,
      );
    }
    return next;
  }, {});

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (title.trim()) return;
        e.preventDefault();
        titleRef.current?.focus();
      }}
      className="space-y-2 text-[0.9375rem]"
    >
      <input type="hidden" name="field" value={field} />
      <div className="flex gap-2">
        <Input
          ref={titleRef}
          name="title"
          aria-label="Ghi chú mới"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ví dụ: cách nấu phở cho nước trong"
          maxLength={MAX_NOTE_TITLE}
          autoComplete="off"
          className="flex-1"
        />
        <Button type="submit" disabled={pending}>
          <PlusIcon aria-hidden="true" />
          Thêm
        </Button>
      </div>
      {more ? (
        <div className="space-y-1.5">
          <label htmlFor={`${id}-summary`} className={labelText}>
            Nội dung
          </label>
          <MentionTextarea id={`${id}-summary`} name="summary" autoFocus value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} maxLength={MAX_TEXT} placeholder="Viết lại theo cách của bạn…" />
        </div>
      ) : (
        <Button type="button" variant="ghost" className="-ml-3 px-3 text-primary" onClick={() => setMore(true)}>
          <PlusIcon aria-hidden="true" />
          Viết thêm
        </Button>
      )}
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

/** Sửa tại chỗ, đủ trường. Lỗi thì nội dung đã gõ vẫn còn. Mức hiểu không có ở đây nên server giữ nguyên giá trị cũ. */
export function EditNoteForm({ note, fields, others, onClose }: { note: Knowledge; fields: string[]; others: NoteOption[]; onClose: () => void }) {
  const id = useId();
  const [values, setValues] = useState({
    title: note.title,
    field: note.field ?? "",
    summary: note.summary,
    source: note.source ?? "",
    learnedOn: note.learnedOn ?? "",
  });
  const [related, setRelated] = useState<string[]>(note.related.filter((r) => others.some((o) => o.id === r)));
  const [state, action, pending] = useActionState(async (prev: NoteFormState, form: FormData) => {
    const next = await updateNoteAction(prev, form);
    if (next.ok) onClose();
    return next;
  }, {});
  const set = (key: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [key]: v }));

  return (
    <form action={action} className="space-y-4 text-[0.9375rem]" aria-label={`Sửa ghi chú: ${note.title}`}>
      <input type="hidden" name="id" value={note.id} />
      <input type="hidden" name="related" value={related.join(",")} />
      <div className="space-y-1.5">
        <label htmlFor={`${id}-title`} className={labelText}>
          Tên ghi chú
        </label>
        <Input id={`${id}-title`} autoFocus name="title" value={values.title} onChange={(e) => set("title")(e.target.value)} maxLength={MAX_NOTE_TITLE} required autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${id}-summary`} className={labelText}>
          Nội dung
        </label>
        <MentionTextarea id={`${id}-summary`} name="summary" value={values.summary} onChange={(e) => set("summary")(e.target.value)} rows={4} maxLength={MAX_TEXT} placeholder="Viết lại theo cách của bạn…" />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-4">
        {/* Chưa tạo lĩnh vực nào thì chưa có gì để chọn. Lĩnh vực đang gắn luôn có mặt, kể cả khi vừa bị xoá ở Cài đặt. */}
        {fields.length > 0 || values.field ? (
          <div className="space-y-1.5">
            <span className={labelText}>Lĩnh vực</span>
            <NativeSelect
              name="field"
              label="Lĩnh vực"
              value={values.field}
              options={values.field && !fields.includes(values.field) ? [...fields, values.field] : fields}
              empty="Không chọn"
              onChange={set("field")}
              className={tall}
            />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <span className={labelText}>Ngày học</span>
          <div>
            <DeadlineField name="learnedOn" label="Ngày học" valueLabel="" value={values.learnedOn} onChange={set("learnedOn")} triggerClass={`${fieldClass.replace("w-full", "w-auto")} ${tall}`} />
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${id}-source`} className={labelText}>
          Lấy từ đâu (đường link)
        </label>
        <Input id={`${id}-source`} name="source" type="url" value={values.source} onChange={(e) => set("source")(e.target.value)} placeholder="https://…" autoComplete="off" />
      </div>
      <RelatedPicker noteTitle={note.title} others={others} value={related} onChange={setRelated} />
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

/** Ghi chú liên quan, chọn tay: chip các ghi chú đã chọn + ô tìm không dấu để thêm. */
function RelatedPicker({ noteTitle, others, value, onChange }: { noteTitle: string; others: NoteOption[]; value: string[]; onChange: (ids: string[]) => void }) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const q = fold(query);
  const full = value.length >= MAX_RELATED;
  const matches = q === "" ? [] : others.filter((o) => !value.includes(o.id) && fold(o.title).includes(q)).slice(0, 6);
  const titleOf = new Map(others.map((o) => [o.id, o.title]));

  return (
    <div className="space-y-1.5">
      <label htmlFor={searchId} className={labelText}>
        Ghi chú liên quan
      </label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Ghi chú liên quan tới: ${noteTitle}`}>
          {value.map((id) => (
            <li key={id} className="inline-flex items-center gap-1 rounded-md bg-selected py-0.5 pr-0.5 pl-2.5 text-[0.8125rem]">
              <span className="max-w-56 truncate">{titleOf.get(id)}</span>
              <button
                type="button"
                aria-label={`Bỏ ghi chú liên quan: ${titleOf.get(id)}`}
                onClick={() => {
                  onChange(value.filter((v) => v !== id));
                  inputRef.current?.focus();
                }}
                className="inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring max-md:size-11"
              >
                <XIcon aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length === 0 ? (
        <p className="text-[0.8125rem] text-muted-foreground">Chưa có ghi chú nào khác để chọn.</p>
      ) : (
        <>
          <Input
            id={searchId}
            ref={inputRef}
            type="search"
            value={query}
            disabled={full}
            onChange={(e) => setQuery(e.target.value)}
            // Enter trong ô tìm chọn kết quả đầu, không gửi cả form
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (matches[0]) {
                onChange([...value, matches[0].id]);
                setQuery("");
              }
            }}
            placeholder={full ? `Đã đủ ${MAX_RELATED} ghi chú liên quan` : "Gõ tên ghi chú khác…"}
            autoComplete="off"
            className="max-w-sm"
          />
          {q !== "" &&
            (matches.length === 0 ? (
              <p className="text-[0.8125rem] text-muted-foreground">Không có ghi chú nào khớp “{query.trim()}”.</p>
            ) : (
              <ul className="max-w-sm overflow-clip rounded-lg bg-raised shadow-md ring-1 ring-line" aria-label="Ghi chú tìm thấy">
                {matches.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange([...value, o.id]);
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      className="flex min-h-10 w-full items-center px-3 py-1.5 text-left break-words outline-none hover:bg-surface-muted focus-visible:ring-3 focus-visible:ring-ring max-md:min-h-11"
                    >
                      {o.title}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </>
      )}
    </div>
  );
}
