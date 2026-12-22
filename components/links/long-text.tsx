"use client";

import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { MAX_TEXT } from "@/lib/quick-capture";
import type { useDraft } from "./item-fields";
import { MentionText } from "./mention-text";
import { MentionTextarea } from "./mention-textarea";

/** Ngừng gõ chừng này thì lưu */
export const TEXT_IDLE_MS = 1500;

/** Ô chữ dài tự lưu trong ngăn chi tiết. Không gõ thì là chữ thường, `[[Tên]]` thành link; bấm vào chữ là gõ tiếp. */
export function LongText({ label, field, problem, className }: { label: string; field: ReturnType<typeof useDraft>; /** Câu mở đầu khi lưu lỗi */ problem: string; /** Chiều cao tối thiểu */ className: string }) {
  const id = useId();
  const [writing, setWriting] = useState(false);

  /** Vẽ ô nhập rồi đưa con trỏ vào ngay trong cú bấm: iPhone chỉ mở bàn phím khi làm vậy */
  function write() {
    flushSync(() => setWriting(true));
    const box = document.getElementById(id);
    if (!(box instanceof HTMLTextAreaElement)) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }

  return (
    <div className="pt-5">
      <label htmlFor={id} className="mb-2 block text-muted-foreground">
        {label}
      </label>
      {writing || !field.draft.trim() ? (
        <MentionTextarea
          data-autosave
          id={id}
          maxLength={MAX_TEXT}
          value={field.draft}
          onChange={(e) => {
            field.dismiss();
            field.setDraft(e.target.value);
          }}
          onFocus={() => setWriting(true)}
          onBlur={() => {
            void field.commit();
            // Chỉ chuyển sang cửa sổ khác thì vẫn đang viết
            if (document.hasFocus()) setWriting(false);
          }}
          className={className}
        />
      ) : (
        // Nút nằm dưới chữ và phủ hết ô: bấm đâu cũng là sửa, riêng link vẫn bấm được
        <div className={`relative rounded-lg border-2 border-input bg-surface px-3 py-2 text-[1.0625rem] leading-relaxed ${className}`}>
          <button id={id} type="button" aria-label={`Sửa ${label.toLowerCase()}`} onClick={write} className="absolute inset-0 cursor-text rounded-md" />
          <p className="pointer-events-none relative break-words whitespace-pre-wrap [&_a]:pointer-events-auto">
            <MentionText text={field.draft} />
          </p>
        </div>
      )}
      {field.problem && (
        <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-3 text-danger">
          {problem} {field.problem}
          <Button variant="ghost" className="px-3 text-primary" onClick={() => void field.commit()}>
            Thử lại
          </Button>
        </p>
      )}
    </div>
  );
}
