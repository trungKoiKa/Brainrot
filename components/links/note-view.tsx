"use client";

// Ghi chú trong ngăn chi tiết: mở ra là sửa được ngay, mỗi ô tự lưu.

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { patchNoteAction } from "@/app/actions/knowledge";
import { DeadlineField } from "@/components/deadline-field";
import { ErrorNotice } from "@/components/error-notice";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cleanSourceUrl, MAX_NOTE_TITLE, MAX_RELATED, MAX_SOURCE_URL, noteDay } from "@/lib/knowledge";
import type { ItemDetail } from "@/lib/links/item";
import { reach } from "@/lib/reach";
import type { Knowledge } from "@/lib/types";
import { EditableTitle, Field, useDraft, useSaved, type Result } from "./item-fields";
import { LinkPicker } from "./link-picker";
import { LongText, TEXT_IDLE_MS } from "./long-text";
import { RemoveButton } from "./task-view";

/** Người dùng hay dán "vnexpress.net/…" không kèm https:// */
const withScheme = (url: string) => (url && !/^[a-z][a-z\d+.-]*:/i.test(url) ? `https://${url}` : url);

export function NoteView({
  detail,
  note: saved,
  reload,
  onRelate,
  onRemove,
  onTask,
  sections,
}: {
  detail: ItemDetail;
  note: Knowledge;
  reload: () => Promise<void>;
  onRelate: (note: { id: string; title: string }) => void;
  /** Kèm chữ đang có trong các ô: hoàn tác xoá phải trả lại cả đoạn vừa gõ */
  onRemove: (typed: Pick<Knowledge, "title" | "summary" | "source" | "field" | "learnedOn">) => void;
  /** Đổi ghi chú thành việc */
  onTask: () => void;
  /** Đã vẽ sẵn, cùng thứ tự với `detail.sections` */
  sections: ReactNode[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const showSaved = useSaved();
  const [note, patch] = useOptimistic(saved, (n, p: Partial<Knowledge>) => ({ ...n, ...p }));
  const title = useDraft(saved.title, (v) => patchNoteAction(saved.id, { title: v }), { required: true, idle: TEXT_IDLE_MS });
  const body = useDraft(saved.summary, (v) => patchNoteAction(saved.id, { summary: v }), { idle: TEXT_IDLE_MS });
  const source = useDraft(saved.source ?? "", (v) => patchNoteAction(saved.id, { source: withScheme(v) }));
  const { fields, notes } = detail.options;

  const run = (change: Partial<Knowledge>, call: () => Promise<Result>) =>
    start(async () => {
      patch(change);
      setError(null);
      const res = await reach(call);
      if (!res.ok) return setError(res.error);
      showSaved();
      await reload();
    });

  function remove() {
    const link = cleanSourceUrl(withScheme(source.draft.trim()));
    onRemove({
      title: title.draft.trim() || saved.title,
      summary: body.draft.trim(),
      source: typeof link === "string" || link === null ? link : saved.source,
      field: note.field,
      learnedOn: note.learnedOn,
    });
  }

  const relatedAt = detail.sections.findIndex((s) => s.title === "Ghi chú liên quan");
  const others = notes.filter((n) => !saved.related.includes(n.id));

  return (
    <article aria-busy={pending}>
      {(error ?? title.problem) && <ErrorNotice message={error ?? `Chưa lưu được tên ghi chú. ${title.problem}`} onDismiss={() => (setError(null), title.dismiss())} />}
      <header className="flex pb-3">
        <EditableTitle label="Tên ghi chú" maxLength={MAX_NOTE_TITLE} done={false} field={title} saved={saved.title} />
      </header>

      {/* Nội dung là phần chính của ghi chú nên đứng ngay dưới tên */}
      <LongText label="Nội dung" field={body} problem="Chưa lưu được nội dung." className="min-h-40" />

      <div className="mt-6 border-t border-line">
        {/* Chưa tạo lĩnh vực nào thì chưa có gì để chọn */}
        {(fields.length > 0 || note.field) && (
          <Field label="Lĩnh vực">
            <NativeSelect
              label="Lĩnh vực"
              value={note.field ?? ""}
              options={note.field && !fields.includes(note.field) ? [...fields, note.field] : fields}
              empty="Không có"
              onChange={(v) => run({ field: v || null }, () => patchNoteAction(saved.id, { field: v }))}
              className="min-h-11! max-w-full truncate border-0! bg-transparent pr-7! pl-0! [background-position-x:right]!"
            />
          </Field>
        )}
        <Field label="Ngày ghi">
          <DeadlineField
            name={null}
            label="Chọn ngày ghi"
            valueLabel=""
            value={noteDay(note)}
            onChange={(v) => run({ learnedOn: v || null }, () => patchNoteAction(saved.id, { learnedOn: v }))}
            triggerClass="min-h-11 rounded-sm hover:text-primary [&_svg]:hidden"
          />
        </Field>
        <Field label="Lấy từ">
          <Input
            data-autosave
            type="url"
            inputMode="url"
            aria-label="Lấy từ đường link nào"
            placeholder="Đường link"
            enterKeyHint="done"
            autoComplete="off"
            maxLength={MAX_SOURCE_URL}
            value={source.draft}
            onChange={(e) => {
              source.dismiss();
              source.setDraft(e.target.value);
            }}
            onBlur={() => void source.commit()}
            onKeyDown={(e) => {
              if (e.key === "Enter") void source.commit();
              else if (e.key === "Escape" && source.dirty) {
                e.preventDefault();
                source.setDraft(saved.source ?? "");
              }
            }}
            className="h-11 min-w-0 flex-1 basis-32 border-0 bg-transparent px-0"
          />
          {saved.source && (
            <a href={saved.source} target="_blank" rel="noopener noreferrer" className="ml-3 flex min-h-11 items-center font-semibold text-primary">
              Mở
              <span className="sr-only"> link nguồn (tab mới)</span>
            </a>
          )}
          {source.problem && (
            <p role="alert" className="w-full py-1 text-danger">
              {source.problem}
            </p>
          )}
        </Field>
      </div>

      {relatedAt >= 0 && sections[relatedAt]}
      {others.length > 0 && saved.related.length < MAX_RELATED && (
        <div className={relatedAt < 0 ? "pt-2" : ""}>
          <LinkPicker add="Nối với ghi chú khác" label="Tìm ghi chú" empty="Chưa có ghi chú nào khác." options={others} onPick={onRelate} />
        </div>
      )}
      {sections.filter((_, i) => i !== relatedAt)}
      <div className="flex flex-wrap items-center gap-x-4">
        <Button
          variant="ghost"
          className="mt-6 -ml-3 px-3 text-primary"
          onClick={async () => {
            // Chữ vừa gõ phải tới máy chủ trước
            await Promise.all([title.commit(), body.commit()]);
            onTask();
          }}
        >
          Thành việc
        </Button>
        <RemoveButton onClick={remove}>Xoá ghi chú</RemoveButton>
      </div>
    </article>
  );
}
