"use client";

// Dòng thêm ghi chú (SPEC.md mục 5.6). Sửa ở ngăn chi tiết: components/links/note-view.tsx.

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createNoteAction, deleteNoteAction } from "@/app/actions/knowledge";
import { AddLine } from "@/components/add-line";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { MAX_NOTE_TITLE } from "@/lib/knowledge";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";

/** Dòng "Thêm ghi chú": chỉ cần một dòng; gõ rồi thì hiện thêm chỗ viết nội dung. Các trường còn lại nằm ở ngăn chi tiết. */
export function NewNoteForm({ field, onError }: { /** Lĩnh vực đang lọc, "" nếu không lọc */ field: string; /** Lỗi của Hoàn tác, xảy ra sau khi form đã xong */ onError: (message: string | null) => void }) {
  const { line, add } = useAddLine();
  const [summary, setSummary] = useState("");
  const [, startUndo] = useTransition();
  const bodyId = useId();
  const body = useRef(summary);
  useEffect(() => {
    body.current = summary;
  }, [summary]);

  const submit = () => {
    setSummary("");
    add(async (title) => {
      const form = new FormData();
      for (const [key, value] of Object.entries({ title, summary, field, source: "", learnedOn: "", related: "" })) form.set(key, value);
      const res = await reach(() => createNoteAction({}, form));
      if (!res.ok) return res.error ?? "Chưa thêm được.";
      const added = res.id;
      undoToast(
        `Đã thêm “${title}”`,
        added
          ? () =>
              startUndo(async () => {
                const undone = await reach(() => deleteNoteAction(added));
                onError(undone.ok ? null : `Chưa hoàn tác được. ${undone.error}`);
              })
          : undefined,
      );
      return null;
    }, () => {
      if (body.current.trim()) return false;
      setSummary(summary);
      return true;
    });
  };

  return (
    <AddLine label="Thêm ghi chú" {...line} onSubmit={submit} maxLength={MAX_NOTE_TITLE} onEnter={() => document.getElementById(bodyId)?.focus()}>
      <div className="min-w-0 flex-1 md:pl-3">
        <MentionTextarea id={bodyId} aria-label="Nội dung" placeholder="Nội dung" value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} maxLength={MAX_TEXT} />
      </div>
    </AddLine>
  );
}
